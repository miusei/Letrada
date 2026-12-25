/**
 * Letrada — chamar amigos para jogar online.
 *
 * Dois caminhos, que se completam:
 *   1. Link: ao criar a sala, "Enviar link" abre o compartilhar do aparelho
 *      com …/?sala=CODIGO&modo=versus. Quem toca no link entra direto.
 *   2. No jogo: chamando um amigo da lista, o convite fica no servidor por
 *      3 minutos. Se ele estiver com o jogo aberto, aparece uma janela para
 *      entrar. Quem ligou "Amigos: pedidos e convites" recebe também a
 *      notificação (notificacoes.js), que, com o jogo aberto, mostra o
 *      convite na hora.
 *
 * Busca leve (cada busca é uma chamada ao Supabase): só com conta, com amigos
 * na lista, com a aba visível e fora de uma sala; de minuto em minuto com a
 * pessoa ativa e, parada (sem tecla, toque ou clique há 3 min), cada vez mais
 * espaçada, até 5 min. Voltar à aba ou mexer depois de parada confere na hora
 * (no máximo uma vez a cada 15 s) e volta ao minuto.
 *
 * Depende de: util.js, online.js (joinRoom, hostingMode), servidor.js (rpc, signedIn), janelas.js,
 * notificacoes.js (pushAlertNotify)
 */

const INVITE_POLL_MS = 60 * 1000;          // com a pessoa ativa
const INVITE_IDLE_MS = 3 * 60 * 1000;      // sem tecla, toque ou clique há mais que isso: parada
const INVITE_POLL_MAX_MS = 5 * 60 * 1000;  // parada: o intervalo dobra a cada busca até aqui
const INVITE_MIN_GAP_MS = 15 * 1000;       // conferir na hora (volta à aba, interação): no máximo uma vez nesse tempo
const INVITE_FIRST_MS = 3000;              // primeira busca depois de entrar na conta
const INVITE_LIFE_MS = 3 * 60 * 1000;      // igual ao servidor (privado.convites)
const ONLINE_TICK_MS = 30 * 1000;          // de quanto em quanto tempo vê se já é hora do "online agora" (sem rede)
const INVITE_KINDS = { coop: 'Jogar junto', versus: 'Versus' };
const ONLINE_PING_MS = 2 * 60 * 1000;      // "online agora": avisa o servidor no máximo a cada 2 minutos
const ONLINE_WINDOW_MS = 3 * 60 * 1000;    // visto há menos que isso = online
let lastOnlinePing = 0;

let inviteTarget = null;       // amigo que vai ser chamado quando a sala ficar pronta: {codigo, nome, at}
const INVITE_TARGET_MS = 3 * 60 * 1000;   // escolheu o amigo e desistiu: depois disso a escolha é esquecida

/** O amigo escolhido para chamar, se a escolha ainda é recente. */
function currentInviteTarget() {
  if (inviteTarget && Date.now() - inviteTarget.at > INVITE_TARGET_MS) inviteTarget = null;
  return inviteTarget;
}
/** Estado da busca de convites: o próximo passo, o intervalo atual, a última busca e a última interação. */
const invitePoll = { on: false, timer: null, onlineTimer: null, delay: INVITE_POLL_MS, lastCheck: 0, lastActivity: Date.now() };
const seenInvites = new Set();

/** Link que abre o jogo já entrando na sala. */
const roomLink = (code, kind) => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?sala=${code}&modo=${kind}`;

/** Escolher como jogar com o amigo (junto ou versus); depois cria a sala e chama. */
function showInviteChooser(codigo, nome) {
  openModal(`<button class="backb" data-inv-back>${svgIcon('<path d="M15 6l-6 6 6 6"/>')} Amigos</button>
    <h2>Chamar ${escapeHtml(nome)}</h2>
    <p class="note">Você cria a sala e ${escapeHtml(nome)} recebe o convite no jogo (vale 3 minutos). Dá para mandar o link também.</p>
    <div class="inv-kinds">
      <button class="inv-kind" data-inv-kind="coop"><span aria-hidden="true">🤝</span><b>Jogar junto</b><small>Os dois tentam a mesma palavra</small></button>
      <button class="inv-kind" data-inv-kind="versus"><span aria-hidden="true">⚔️</span><b>Versus</b><small>Um contra o outro, por pontos</small></button>
    </div>`, true);
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if ('invBack' in button.dataset) return showFriends();
    if (button.dataset.invKind) {
      inviteTarget = { codigo, nome, at: Date.now() };
      showOnlineSetup(button.dataset.invKind);
    }
  };
}

/** A sala ficou pronta: manda o convite para o amigo escolhido (se houver). */
async function sendPendingInvite(code) {
  const target = currentInviteTarget();
  inviteTarget = null;
  if (!target || !signedIn()) return;
  let r;
  try { r = await rpc('convidar', { codigo: target.codigo, sala: code, modo: hostingMode === 'versus' ? 'versus' : 'coop' }); } catch (e) { r = null; }
  const status = $('#cst');
  const text = r && r.ok ? `${target.nome} foi chamado(a) no jogo. Se não estiver com ele aberto, mande o link.`
    : 'Não deu para chamar no jogo agora. Mande o link.';
  if (status) status.textContent = text;
  else toast(text, 3000);
  if (r && r.ok) pushAlertNotify('convite', target.codigo);   // a notificação, para quem ligou (o servidor confere o convite)
}

/** Abre o compartilhar do aparelho com o link da sala (ou copia, onde não houver). */
async function shareRoomLink(code) {
  const kind = hostingMode === 'versus' ? 'versus' : 'coop';
  const url = roomLink(code, kind);
  const text = `Bora jogar ${kind === 'versus' ? 'um versus' : 'junto'} no Letrada? Sala ${code}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Letrada', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  copyText(url, 'Link da sala copiado');
}

/** Entra numa sala pelo convite (link ou janela do convite). */
function joinFromInvite(code, kind) {
  closeModal();
  showOnlineSetup(kind === 'versus' ? 'versus' : 'coop');
  const input = $('#jcode');
  if (input) input.value = code;
  saveMyName(coopRules.me || versusRules.me || (profile && profile.nome) || '');
  joinRoom(code);
}

const LINK_JOIN_DELAY_MS = 600;            // o link de sala espera o jogo abrir
const LINK_PROFILE_WAIT_MS = 3000;         // com conta salva: quanto espera o apelido chegar

/**
 * Abriu o jogo por um link de sala (?sala=ABC12): tira o código do endereço e entra. Com conta,
 * entra direto com o apelido; sem conta, escolhe o nome numa janela curta antes (o outro
 * jogador nunca vê um "Jogador" genérico).
 */
function openRoomFromLink() {
  const params = new URLSearchParams(location.search);
  const code = (params.get('sala') || '').toUpperCase();
  if (!code) return;
  history.replaceState(null, '', location.pathname);
  if (!/^[A-Z0-9]{5}$/.test(code)) return toast('Esse link de sala não vale', 2600);
  const kind = params.get('modo') === 'versus' ? 'versus' : 'coop';
  setTimeout(async () => {
    await waitForSavedSession(LINK_PROFILE_WAIT_MS);
    const until = Date.now() + LINK_PROFILE_WAIT_MS;
    while (signedIn() && !profile && Date.now() < until) await new Promise(r => setTimeout(r, 120));
    if (accountNick()) joinFromInvite(code, kind);
    else showLinkJoinName(code, kind);
  }, LINK_JOIN_DELAY_MS);
}

/**
 * Janela curta do link de sala, para quem entra sem conta: o nome (o último usado já vem
 * escrito) e "Entrar". Enter também entra.
 * @param {string} code código da sala
 * @param {'coop'|'versus'} kind
 */
function showLinkJoinName(code, kind) {
  const saved = (coopRules.me || versusRules.me || '').trim();
  openModal(`<h2>Entrar na sala ${escapeHtml(code)}</h2>
    <p class="sub">${INVITE_KINDS[kind]} · a outra pessoa vê o seu nome</p>
    <label class="field-label u-mt16" for="linkName">Seu nome</label>
    <input class="in" id="linkName" maxlength="14" autocomplete="nickname" enterkeyhint="go" value="${escapeHtml(saved)}" placeholder="Seu nome" aria-describedby="linkNameErr">
    <p class="field-err" id="linkNameErr" role="alert"></p>
    <div class="btns"><button class="btn" data-keep>Agora não</button><button class="btn pri" data-link-join>Entrar</button></div>`);
  const input = $('#linkName');
  const go = () => {
    const name = input.value.trim();
    if (!name) {
      return setFieldError(input, $('#linkNameErr'), 'Escreva um nome para entrar');
    }
    saveMyName(name);
    joinFromInvite(code, kind);
  };
  input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); go(); } });
  input.addEventListener('input', () => setFieldError(input, $('#linkNameErr'), ''));
  $('#md').onclick = event => { if (event.target.closest('[data-link-join]')) go(); };
  input.focus();
  input.select();
}

/* ---------- convites dentro do jogo ---------- */

/**
 * Próximo intervalo da busca: um minuto com a pessoa ativa; parada, o dobro do anterior, até 5 min.
 * @param {number} previous intervalo atual (ms)
 * @param {number} idleMs há quanto tempo não há tecla, toque ou clique
 */
function nextInvitePollDelay(previous, idleMs) {
  if (idleMs < INVITE_IDLE_MS) return INVITE_POLL_MS;
  return Math.min(INVITE_POLL_MAX_MS, Math.max(INVITE_POLL_MS, previous) * 2);
}

/** Marca a próxima busca daqui a `wait` ms; `delay` é o intervalo que conta para espaçar a seguinte. */
function scheduleInvitePoll(wait, delay = wait) {
  clearTimeout(invitePoll.timer);
  invitePoll.delay = delay;
  invitePoll.timer = setTimeout(runInvitePoll, wait);
}

/** Para a busca (saiu da conta). */
function stopInvitePolling() {
  invitePoll.on = false;
  clearTimeout(invitePoll.timer);
  clearInterval(invitePoll.onlineTimer);
  invitePoll.timer = invitePoll.onlineTimer = null;
}

/** Um passo da busca: procura e marca o próximo. Com a aba escondida, para até ela voltar. */
function runInvitePoll() {
  invitePoll.timer = null;
  if (!signedIn()) return stopInvitePolling();
  if (document.hidden) return;
  checkInvites();
  scheduleInvitePoll(nextInvitePollDelay(invitePoll.delay, Date.now() - invitePoll.lastActivity));
}

/** Começa a procurar convites (com conta). Para sozinho ao sair da conta. */
function startInvitePolling() {
  invitePoll.on = true;
  invitePoll.lastActivity = Date.now();
  scheduleInvitePoll(INVITE_FIRST_MS, INVITE_POLL_MS);
  // o "online agora" segue a regra de sempre (no máximo a cada 2 min, com a aba visível), mesmo com a busca espaçada
  clearInterval(invitePoll.onlineTimer);
  invitePoll.onlineTimer = setInterval(() => { if (signedIn() && !document.hidden) pingOnline(); }, ONLINE_TICK_MS);
}

/**
 * Confere agora, se a última busca não foi há menos de 15 s (senão, só garante a próxima em até um
 * minuto), e volta ao intervalo de um minuto. `force` ignora os 15 s (chegou a notificação de convite).
 */
function wakeInvitePoll(force = false) {
  if (!invitePoll.on || document.hidden) return;
  const since = Date.now() - invitePoll.lastCheck;
  if (force || since >= INVITE_MIN_GAP_MS) {
    checkInvites();
    scheduleInvitePoll(INVITE_POLL_MS);
  } else {
    scheduleInvitePoll(Math.max(0, INVITE_POLL_MS - since), INVITE_POLL_MS);
  }
}

/** Tecla, toque ou clique. Só confere na hora quem estava parado (quem joga não gera busca a cada tecla). */
function noteInviteActivity() {
  const now = Date.now();
  const wasIdle = now - invitePoll.lastActivity >= INVITE_IDLE_MS || invitePoll.delay > INVITE_POLL_MS;
  invitePoll.lastActivity = now;
  if (wasIdle) wakeInvitePoll();
}
['keydown', 'pointerdown'].forEach(type => document.addEventListener(type, noteInviteActivity, { capture: true, passive: true }));

// voltou para a aba do jogo: confere na hora (convites e "online"); escondida, a busca para
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(invitePoll.timer);
    invitePoll.timer = null;
    return;
  }
  invitePoll.lastActivity = Date.now();
  wakeInvitePoll();
});

/** Chegou a notificação de convite (ou tocaram nela) com o jogo aberto: mostra o convite já. */
function checkInvitesNow() {
  invitePoll.lastActivity = Date.now();
  wakeInvitePoll(true);
}

/** Procura convites e avisa que está online, só quando faz sentido (economiza o servidor). */
async function checkInvites() {
  if (!signedIn()) { stopInvitePolling(); return; }
  if (document.hidden) return;
  pingOnline();
  if (!friendCount || isOnline()) return;
  invitePoll.lastCheck = Date.now();
  let list;
  try { list = await rpc('meus_convites'); } catch (e) { return; }
  if (!Array.isArray(list)) return;
  // chamar de novo atualiza o mesmo convite no servidor (mesmo id, hora nova): conta como outro
  const key = c => `${c.id}:${c.criado}`;
  const fresh = list.find(c => !seenInvites.has(key(c)) && Date.now() - new Date(c.criado).getTime() < INVITE_LIFE_MS);
  if (fresh) { seenInvites.add(key(fresh)); showInviteWhenFree(fresh); }
}

/* ---------- online agora ---------- */

/** Avisa o servidor que o jogo está aberto (só com amigos e com a opção ligada). */
function pingOnline() {
  if (!friendCount || (profile && profile.mostrar_online === false)) return;
  if (Date.now() - lastOnlinePing < ONLINE_PING_MS) return;
  lastOnlinePing = Date.now();
  rpc('estou_online').catch(() => { lastOnlinePing = 0; });
}

/** "🟢 online", "visto há 20 min", "visto há 3 h"… (nada depois de uma semana ou sem permissão). */
function friendStatusHtml(seen) {
  if (!seen) return '';
  const ago = Date.now() - new Date(seen).getTime();
  if (ago < ONLINE_WINDOW_MS) return '<b class="on-now"><i aria-hidden="true"></i>online</b> ';
  const min = Math.round(ago / 60000), hours = Math.round(ago / 3600000), days = Math.round(ago / 86400000);
  if (days > 7) return '';
  const text = min < 60 ? `${min} min` : hours < 24 ? `${hours} h` : days === 1 ? '1 dia' : `${days} dias`;
  return `<span class="seen">visto há ${text}</span> · `;
}

/** Quem está online aparece primeiro; o resto segue em ordem de nome. */
const sortByOnline = list => [...list].sort((a, b) => {
  const on = p => (p.visto && Date.now() - new Date(p.visto).getTime() < ONLINE_WINDOW_MS ? 1 : 0);
  return on(b) - on(a);
});

/** Liga ou desliga o "Mostrar quando estou online" (Configurações). */
async function toggleOnlineStatus(button) {
  const on = button.getAttribute('aria-checked') !== 'true';
  button.setAttribute('aria-checked', String(on));
  try {
    const r = await rpc('mostrar_online', { liga: on });
    if (!r || !r.ok) throw new Error('falhou');
    if (profile) profile.mostrar_online = on;
    lastOnlinePing = 0;
    toast(on ? 'Seus amigos veem quando você está online' : 'Você ficou invisível para os amigos', 2400);
  } catch (e) {
    button.setAttribute('aria-checked', String(!on));
    toast('Sem conexão. Tente de novo', 2200);
  }
}

/** Mostra o convite assim que nenhuma outra janela estiver aberta (desiste quando ele vence). */
function showInviteWhenFree(invite) {
  const expired = () => Date.now() - new Date(invite.criado).getTime() >= INVITE_LIFE_MS;
  if (expired()) return;
  if (isModalOpen()) { setTimeout(() => showInviteWhenFree(invite), 1500); return; }
  vibrate([30, 60, 30]);
  playSound('win');
  openModal(`<div class="inv-card"><span class="inv-ic" aria-hidden="true">${invite.modo === 'versus' ? '⚔️' : '🤝'}</span>
      <h2>${escapeHtml(invite.nome)} te chamou!</h2>
      <p>Para uma partida de <b>${INVITE_KINDS[invite.modo] || 'Jogar junto'}</b> online.</p>
      <p class="sub">Sala ${escapeHtml(invite.sala)} · o convite vale 3 minutos</p></div>
    <div class="btns"><button class="btn" data-inv-no>Agora não</button><button class="btn pri" data-inv-yes>Entrar</button></div>`);
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (!('invYes' in button.dataset) && !('invNo' in button.dataset)) return;
    rpc('responder_convite', { id: invite.id }).catch(() => {});
    if ('invNo' in button.dataset) return closeModal();
    if (expired()) { closeModal(); return toast('Esse convite já venceu', 2400); }
    joinFromInvite(invite.sala, invite.modo);
  };
}
