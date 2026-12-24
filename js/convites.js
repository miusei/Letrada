/**
 * Letrada — chamar amigos para jogar online.
 *
 * Dois caminhos, que se completam:
 *   1. Link: ao criar a sala, "Enviar link" abre o compartilhar do aparelho
 *      com …/?sala=CODIGO&modo=versus. Quem toca no link entra direto.
 *   2. No jogo: chamando um amigo da lista, o convite fica no servidor por
 *      2 minutos. Se ele estiver com o jogo aberto, aparece uma janela para
 *      entrar. O jogo procura convites a cada 30 s, só com conta, com
 *      amigos na lista, com a aba visível e fora de uma sala.
 *
 * Depende de: util.js, online.js (joinRoom, hostingMode), servidor.js (rpc, signedIn), janelas.js
 */

const INVITE_POLL_MS = 30000;
const INVITE_LIFE_MS = 2 * 60 * 1000;      // igual ao servidor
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
let invitePollTimer = null;
const seenInvites = new Set();

/** Link que abre o jogo já entrando na sala. */
const roomLink = (code, kind) => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?sala=${code}&modo=${kind}`;

/** Escolher como jogar com o amigo (junto ou versus); depois cria a sala e chama. */
function showInviteChooser(codigo, nome) {
  openModal(`<button class="backb" data-inv-back>${svgIcon('<path d="M15 6l-6 6 6 6"/>')} Amigos</button>
    <h2>Chamar ${escapeHtml(nome)}</h2>
    <p class="note">Você cria a sala e ${escapeHtml(nome)} recebe o convite no jogo, se estiver com ele aberto (vale 2 minutos). Dá para mandar o link também.</p>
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

/** Começa a procurar convites (com conta). Para sozinho ao sair da conta. */
function startInvitePolling() {
  clearInterval(invitePollTimer);
  invitePollTimer = setInterval(checkInvites, INVITE_POLL_MS);
  setTimeout(checkInvites, 3000);
}
// voltou para a aba do jogo: confere na hora (convites e "online")
document.addEventListener('visibilitychange', () => { if (!document.hidden && invitePollTimer) checkInvites(); });

/** Procura convites e avisa que está online, só quando faz sentido (economiza o servidor). */
async function checkInvites() {
  if (!signedIn()) { clearInterval(invitePollTimer); return; }
  if (document.hidden) return;
  pingOnline();
  if (!friendCount || isOnline()) return;
  let list;
  try { list = await rpc('meus_convites'); } catch (e) { return; }
  if (!Array.isArray(list)) return;
  const fresh = list.find(c => !seenInvites.has(c.id) && Date.now() - new Date(c.criado).getTime() < INVITE_LIFE_MS);
  if (fresh) { seenInvites.add(fresh.id); showInviteWhenFree(fresh); }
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
      <p class="sub">Sala ${escapeHtml(invite.sala)} · o convite vale 2 minutos</p></div>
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
