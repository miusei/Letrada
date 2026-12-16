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
 * Depende de: util.js, online.js (joinRoom, hostingMode), servidor.js (rpc, signedIn), interface.js (janelas)
 */

const INVITE_POLL_MS = 30000;
const INVITE_LIFE_MS = 2 * 60 * 1000;      // igual ao servidor
const INVITE_KINDS = { coop: 'Jogar junto', versus: 'Versus' };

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

/** Abriu o jogo por um link de sala (?sala=ABC12): tira o código do endereço e entra. */
function openRoomFromLink() {
  const params = new URLSearchParams(location.search);
  const code = (params.get('sala') || '').toUpperCase();
  if (!code) return;
  history.replaceState(null, '', location.pathname);
  if (!/^[A-Z0-9]{5}$/.test(code)) return toast('Esse link de sala não vale.', 2600);
  const kind = params.get('modo') === 'versus' ? 'versus' : 'coop';
  setTimeout(() => joinFromInvite(code, kind), 600);     // depois do jogo abrir
}

/* ---------- convites dentro do jogo ---------- */

/** Começa a procurar convites (com conta). Para sozinho ao sair da conta. */
function startInvitePolling() {
  clearInterval(invitePollTimer);
  invitePollTimer = setInterval(checkInvites, INVITE_POLL_MS);
  setTimeout(checkInvites, 3000);
}

/** Procura convites, só quando faz sentido (economiza o servidor). */
async function checkInvites() {
  if (!signedIn()) { clearInterval(invitePollTimer); return; }
  if (document.hidden || !friendCount || isOnline()) return;
  let list;
  try { list = await rpc('meus_convites'); } catch (e) { return; }
  if (!Array.isArray(list)) return;
  const fresh = list.find(c => !seenInvites.has(c.id) && Date.now() - new Date(c.criado).getTime() < INVITE_LIFE_MS);
  if (fresh) { seenInvites.add(fresh.id); showInviteWhenFree(fresh); }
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
    if (expired()) { closeModal(); return toast('Esse convite já venceu.', 2400); }
    joinFromInvite(invite.sala, invite.modo);
  };
}
