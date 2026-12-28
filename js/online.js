/**
 * Letrada — multijogador online.
 *
 * Liga os aparelhos pelo servidor de salas próprio (salas.js, endereço em ROOMS.url
 * de config.js). A conexão tem a cara de Peer e DataConnection, como a antiga
 * ligação direta (PeerJS, já retirada), então o resto não depende de como ela é feita.
 * Quem cria a sala é o anfitrião (myIndex 0) e decide tudo: avalia palpites,
 * conta o tempo e envia o estado completo da partida ao convidado (myIndex 1).
 * O convidado só envia ações: digitação, palpite, dica, nova rodada.
 *
 * Se a conexão cair, os dois esperam até 30 s, o relógio pausa e a partida
 * continua de onde parou quando o convidado reconecta.
 *
 * Mensagens trocadas ({t: tipo, …}):
 *   hi      convidado entrando (name, back = reconexão)
 *   state   estado completo da partida (anfitrião → convidado)
 *   cur     letras e casa selecionada da linha em edição
 *   submit  palpite do convidado          hint   dica pedida pelo convidado
 *   new     pedido de nova partida         next   pedido de próxima rodada
 *   msg     aviso para mostrar             err    erro para mostrar
 *   ping    sinal de vida                  bye    saída intencional
 *
 * Depende de: util.js, jogo.js
 */

const RECONNECT_WINDOW_MS = 30000;
const RETRY_INTERVAL_MS = 2500;
const SILENCE_LIMIT_MS = 9000;
const ROOM_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem I, L, O, 0 e 1, que se confundem
/** Identificador da sala no servidor de salas (o código fica no fim). */
const roomPeerId = code => 'palpite-jogo-' + code;

let peer = null;          // conexão deste aparelho com o servidor de salas
let connection = null;    // canal de dados com o outro jogador
let myIndex = 0;          // 0 = anfitrião, 1 = convidado
let roomCode = '';
let hostingMode = 'coop'; // 'coop' ou 'versus': o que o anfitrião vai iniciar
let reconnectDeadline = 0; // >0 enquanto espera reconectar (instante limite)
let lastHeard = 0;        // última mensagem recebida
let leaving = false;      // saída intencional em andamento: não tentar reconectar
let retryTimer = null;
let joinTimer = null;     // desiste de entrar numa sala que não responde
const JOIN_WAIT = { ms: 20000 };   // objeto: os testes encurtam o prazo

/** Cria a conexão com o servidor de salas (salas.js). */
const makePeer = (id, extra) => new RoomServerPeer(id, null, extra);

/** Dá para abrir sala aberta (pública)? Só com conta. */
const canOpenPublicRoom = () => roomServerOn() && !!accountNick();

/** Resumo das regras para a lista de salas abertas ("Clássico · 5 letras · 2 palavras"). */
function publicRoomInfo(kind) {
  const r = kind === 'versus' ? versusRules : coopRules;
  const parts = [WORD_SOURCES[r.src] ? WORD_SOURCES[r.src].name : '', r.len === 'auto' ? 'qualquer tamanho' : `${r.len} letras`];
  if (r.words > 1) parts.push(`${r.words} palavras`);
  if (r.custom && (r.timer && r.timer !== 'off')) parts.push('com tempo');
  return parts.filter(Boolean).join(' · ');
}

/** O modo online precisa do endereço do servidor de salas (ROOMS.url). */
const loadRoomTransport = () => (roomServerOn() ? Promise.resolve() : Promise.reject(new Error('sem servidor de salas')));

const isOnline = () => !!(game && game.coop && game.coop.type === 'online');
const isHost = () => isOnline() && myIndex === 0;
const isGuest = () => isOnline() && myIndex === 1;
const isReconnecting = () => reconnectDeadline > 0;

/* =====================================================================
   ENVIO
   ===================================================================== */

/** Manda uma mensagem para o outro jogador (se a conexão estiver aberta). */
function sendMessage(message) {
  if (!connection?.open) return;
  try { connection.send(message); } catch (e) { /* conexão caindo: o batimento cuida */ }
}

/** Anfitrião envia a partida inteira ao convidado. */
function syncState() {
  if (!isHost()) return;
  if (!game.over) rematchVotes = [false, false];     // começou outra partida: pedidos de revanche zeram
  // servidor de salas: a palavra é sorteada lá no começo e só volta no fim
  if (usesArbiter() && !game.over && !game.arbTried && !game.g.length) { game.arbTried = true; arbitrateNewGame(); }
  if (game.over && game.arb && !game.revealed && !game.revealing) revealArbitrated();
  sendMessage({ t: 'state', G: stateForGuest() });
  saveOnlineSession();
}

/* =====================================================================
   REAÇÕES RÁPIDAS
   Emojis fixos (sem texto livre: nada para moderar). Uma a cada 1,5 s.
   ===================================================================== */
const REACTIONS = ['👏', '😂', '😅', '🤔', '🔥', 'GG'];
const REACTION_GAP_MS = 1500;
let lastReactionSent = 0, lastReactionShown = 0;

/** Abre ou fecha o menu de reações (na linha de informações). */
function toggleReactionMenu() {
  const open = $('#reacts');
  const button = $('#info [data-react-open]');
  if (open) { open.remove(); button?.setAttribute('aria-expanded', 'false'); return; }
  const menu = document.createElement('div');
  menu.id = 'reacts';
  menu.className = 'reacts';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = REACTIONS.map((r, i) => `<button role="menuitem" data-react="${i}" aria-label="Reagir com ${r}">${r}</button>`).join('');
  $('#info').append(menu);
  button?.setAttribute('aria-expanded', 'true');
}

/** Manda uma reação (e mostra a própria, para dar retorno). */
function sendReaction(index) {
  $('#reacts')?.remove();
  if (!isOnline() || !REACTIONS[index]) return;
  if (performance.now() - lastReactionSent < REACTION_GAP_MS) return;
  lastReactionSent = performance.now();
  sendMessage({ t: 'react', e: index });
  showReaction(index, myIndex);
}

/** Um balão com a reação sobre o tabuleiro, com o nome de quem mandou. */
function showReaction(index, who) {
  const reaction = REACTIONS[index];
  if (!reaction) return;
  const bubble = document.createElement('div');
  bubble.className = `react-pop p${who}${who === myIndex ? ' mine' : ''}`;
  bubble.innerHTML = `<span class="rx">${reaction}</span><small>${escapeHtml(who === myIndex ? 'Você' : playerName(who))}</small>`;
  bubble.setAttribute('role', 'status');
  placeToasts();
  $('#toasts').append(bubble);
  setTimeout(() => bubble.remove(), 1800);
}

/* =====================================================================
   REVANCHE E PLACAR DA SALA
   No online, "Nova partida"/"Revanche" é um pedido: começa quando os dois
   pedem. O placar entre os dois fica em game.coop.tally (o anfitrião conta,
   e ele segue de uma partida para a outra porque game.coop é reaproveitado).
   ===================================================================== */
let rematchVotes = [false, false];

/** Anfitrião: conta o resultado da partida que acabou (uma vez por partida). */
function countRoomResult() {
  if (!isHost() || !game.coop || game.tallied) return;
  game.tallied = true;
  const t = game.coop.tally || (game.coop.tally = { n: 0, ok: 0, w: [0, 0] });
  t.n++;
  if (game.vs) { if (game.vs.champ >= 0) t.w[game.vs.champ]++; }
  else if (game.won) t.ok++;
}

/** Linha do placar da sala para as janelas de fim. */
function roomTallyHtml() {
  const t = isOnline() && game.coop.tally;
  if (!t || !t.n) return '';
  const text = game.vs
    ? `Nesta sala: ${escapeHtml(playerName(0))} <b>${t.w[0]} × ${t.w[1]}</b> ${escapeHtml(playerName(1))}`
    : `Nesta sala: <b>${t.ok}</b> de ${t.n} ${t.n === 1 ? 'palavra acertada' : 'acertadas'} juntos`;
  return `<p class="note u-center room-tally">${text}</p>`;
}

/** Pede para jogar de novo (o outro precisa aceitar). */
function requestRematch() {
  rematchVotes[myIndex] = true;
  if (isGuest()) sendMessage({ t: 'again' });
  else if (rematchVotes[1]) return startRematch();
  else sendMessage({ t: 'again', votes: rematchVotes });
  updateRematchUI();
}

/** Anfitrião: os dois pediram, começa a próxima. */
function startRematch() {
  rematchVotes = [false, false];
  closeModal();
  newGame(game.mode);
  announce(game.mode === 'versus' ? 'Revanche!' : 'Nova partida');
}

/** Mostra no botão de fim quem já pediu. */
function updateRematchUI() {
  const button = $('#md [data-new]');
  const other = 1 - myIndex, name = escapeHtml(playerName(other));
  $('#md .rematch-note')?.remove();
  if (!button) {
    if (rematchVotes[other] && !rematchVotes[myIndex]) toast(`${playerName(other)} quer jogar de novo`, 2400);
    return;
  }
  button.disabled = rematchVotes[myIndex] && !rematchVotes[other];
  button.textContent = rematchVotes[myIndex] ? `Esperando ${playerName(other)}…`
    : rematchVotes[other] ? (game.vs ? 'Aceitar revanche' : 'Jogar de novo') : (game.vs ? 'Revanche' : 'Nova partida');
  if (rematchVotes[other] && !rematchVotes[myIndex]) button.closest('.btns')?.insertAdjacentHTML('beforebegin', `<p class="note u-center rematch-note"><b>${name}</b> quer jogar de novo</p>`);
}

/* =====================================================================
   SUA VEZ (com a aba em segundo plano)
   ===================================================================== */
const PAGE_TITLE = document.title;
let titleBlink = null;

/**
 * Chegou a sua vez: vibra e, se a aba não está à vista, o título pisca
 * "Sua vez!" e toca um aviso curto (só com os sons ligados). Para ao voltar à aba.
 */
function notifyMyTurn() {
  vibrate([30, 50, 30]);
  if (!document.hidden) return;
  playSound('turn');
  stopTitleBlink();
  let on = false;
  titleBlink = setInterval(() => { document.title = (on = !on) ? 'Sua vez! · Letrada' : PAGE_TITLE; }, 1000);
  document.title = 'Sua vez! · Letrada';
}

function stopTitleBlink() {
  clearInterval(titleBlink);
  titleBlink = null;
  document.title = PAGE_TITLE;
}

document.addEventListener('visibilitychange', () => { if (!document.hidden && titleBlink) stopTitleBlink(); });

/* =====================================================================
   PALAVRA PROTEGIDA (árbitro do servidor de salas: salas/src/arbitro.js)
   O anfitrião não sabe a palavra: o servidor sorteia (game.arb = id da partida
   lá), confere cada palpite, dá as dicas de letra e de eliminar e só revela no
   fim. Sem resposta do servidor ao sortear, a partida segue com a palavra
   sorteada no aparelho, como antes.
   ===================================================================== */
const usesArbiter = () => isHost() && roomServerOn() && !!peer && typeof peer.ask === 'function';

/** Começo da partida: troca a palavra sorteada aqui pela do servidor (sem trazê-la). */
async function arbitrateNewGame() {
  const g = game;
  animating = true;
  let r = null;
  try { r = await peer.ask({ p: 'sortear', src: g.src, len: g.L, words: boardCount() }); } catch (e) { /* segue sem árbitro */ }
  if (game !== g) return;
  if (r && !r.erro && r.L === g.L) {
    const hidden = ctx => ({ w: '', n: '', ...(ctx ? { ctx } : {}) });
    g.arb = r.id;
    g.ans = hidden(r.ctx[0]);
    if (g.xa) g.xa = g.xa.map((_, i) => hidden(r.ctx[i + 1]));
  }
  animating = false;
  render();
  syncState();
}

/** Palpite conferido no servidor: só as cores voltam. */
async function arbitratedGuess(player, boards, fromRemote) {
  const g = game, guess = g.cur, open = [...Array(boards).keys()].filter(b => !isSolved(b));
  animating = true;
  $('#board').classList.add('wait');
  let r = null;
  try { r = await peer.ask({ p: 'conferir', id: g.arb, g: guess, b: open }); } catch (e) { /* sem resposta */ }
  $('#board').classList.remove('wait');
  animating = false;
  if (game !== g || g.over) return;
  if (!r || r.erro || !Array.isArray(r.r) || r.r.length !== open.length) {
    const message = 'Sem resposta do servidor de salas. Tente de novo.';
    return fromRemote ? sendMessage({ t: 'err', msg: message }) : toast(message, 2400);
  }
  g.cur = guess;
  applyGuessResults(player, boards, [...Array(boards).keys()].map(b => (open.includes(b) ? r.r[open.indexOf(b)] : null)));
}

/** Dica de letra ou de eliminar letras, vinda do servidor. */
async function arbitratedHint(kind, fromRemote, player, prefix, before) {
  const g = game;
  const reply = message => (fromRemote ? sendMessage({ t: 'err', msg: message }) : toast(message));
  let effect = '';
  animating = true;
  try {
    if (kind === 'letter') {
      const known = knownPositions();
      const free = [...Array(g.L).keys()].filter(i => !known.has(i));
      if (!free.length) { animating = false; return reply('Todas as posições já são conhecidas'); }
      const r = await peer.ask({ p: 'letra', id: g.arb, livres: free });
      if (game !== g || !r || r.erro) throw new Error();
      g.rev[r.i] = r.n;
      g.log.push(`${prefix}${r.i + 1}ª letra: ${r.w}`);
      effect = `${r.i + 1}ª letra: ${r.w}`;
    } else {
      const states = keyboardStates();
      const r = await peer.ask({ p: 'eliminar', id: g.arb, cinzas: Object.keys(states).filter(ch => states[ch] === 'a') });
      if (game !== g || !r || r.erro) throw new Error();
      if (!r.letras.length) { animating = false; return reply('Não há mais letras para eliminar'); }
      g.elim.push(...r.letras);
      g.log.push(`${prefix ? prefix + 'sem' : 'Sem'} ${r.letras.join(', ')}`);
      effect = `Sem ${r.letras.join(', ')}`;
      flashKeys(r.letras);
    }
  } catch (e) {
    animating = false;
    return reply('Sem resposta do servidor de salas. Tente de novo.');
  }
  animating = false;
  completeHint(effect, player, prefix, before);
}

/** Fim da partida: a palavra vem do servidor (e a partida fecha lá). */
async function revealArbitrated() {
  const g = game;
  g.revealing = true;
  try {
    const r = await peer.ask({ p: 'revelar', id: g.arb });
    if (r && Array.isArray(r.respostas)) {
      g.ans = { ...g.ans, ...r.respostas[0] };
      if (g.xa) g.xa = g.xa.map((x, i) => ({ ...x, ...(r.respostas[i + 1] || {}) }));
      g.revealed = true;
    }
  } catch (e) { /* sem resposta: a janela de fim fica sem a palavra */ }
  delete g.revealing;
  if (game !== g) return;
  refreshEndWindow();
  syncState();
}

/** Janela de fim aberta sem a palavra: redesenha quando ela chega. */
function refreshEndWindow() {
  if (!game || !game.over || !isModalOpen()) return;
  if (game.vs ? $('#md [data-next], #md [data-new]') : $('#md .end-btns')) {
    if (game.vs) showRoundEnd(); else showGameEnd();
  }
}

/* =====================================================================
   VOLTAR À SALA DEPOIS DE RECARREGAR
   No celular, trocar de app pode descarregar a página. A sala, o papel, o id
   deste aparelho no servidor e a partida ficam na sessionStorage (só desta aba)
   e, ao abrir de novo dentro do prazo, o jogo volta sozinho para a mesma sala.
   ===================================================================== */
const SESSION_KEY = 'palpite:sala';
const RESUME_WINDOW_MS = 28000;          // o outro lado espera 30 s

/** Guarda onde este aparelho está jogando (só com o servidor de salas próprio). */
function saveOnlineSession() {
  if (!isOnline() || !roomServerOn() || !peer || !peer.clientId) return;
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code: roomCode || game.coop.room, me: myIndex, id: peer.clientId, kind: hostingMode, at: Date.now(), G: game }));
  } catch (e) { /* sem espaço ou sessionStorage bloqueado: só não volta sozinho */ }
}

function clearOnlineSession() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* nada a fazer */ }
}

/** Ao abrir o jogo: se a aba estava numa sala há pouco, volta para ela. Devolve true se voltou. */
function resumeOnlineSession() {
  let s = null;
  try { s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { /* sessão estragada */ }
  clearOnlineSession();
  if (!s || !s.G || !s.code || !roomServerOn() || Date.now() - s.at > RESUME_WINDOW_MS) return false;
  pauseCurrentGame();
  closeModal();
  game = { ...s.G, anim: -1 };
  mode = game.mode;
  myIndex = s.me === 0 ? 0 : 1;
  roomCode = s.code;
  hostingMode = s.kind || game.mode;
  animating = false;
  peer = new RoomServerPeer(myIndex === 0 ? roomPeerId(roomCode) : null, s.id);
  bindPeerEvents(peer);
  reconnectDeadline = performance.now() + RECONNECT_WINDOW_MS;
  renderConnectionBanner();
  if (myIndex === 0) {
    bindHostConnections(peer);
    peer.on('error', e => { if (e.type === 'unavailable-id') abandonOnlineGame('A sala não estava mais disponível'); });
  } else {
    peer.on('open', () => retryConnection());
  }
  render();
  saveOnlineSession();
  return true;
}

// a página pode ser descarregada a qualquer momento depois de sair de vista: guarda o mais recente
document.addEventListener('visibilitychange', () => { if (document.hidden) saveOnlineSession(); });
addEventListener('pagehide', () => saveOnlineSession());

/** O estado que vai para o convidado. A resposta só vai quando a partida acaba:
    antes disso, quem mexesse no navegador do convidado poderia ler a palavra. */
function stateForGuest() {
  if (game.over) return game;
  const hide = a => a && { w: '', n: '', ...(a.ctx ? { ctx: a.ctx } : {}) };
  return { ...game, ans: hide(game.ans), ...(game.xa ? { xa: game.xa.map(hide) } : {}) };
}

/** Mostra um aviso nos dois aparelhos. */
function announce(text, player) {
  const scored = player === 0 || player === 1;
  if (scored) scoreNotice(text, player);
  else toast(text);
  if (isHost()) sendMessage(scored ? { t: 'msg', text, p: player } : { t: 'msg', text });   // versão antiga ignora "p" e mostra o aviso comum
}

/** Mostra ao outro jogador o que está sendo digitado. */
function sendTyping() {
  if (isOnline()) sendMessage({ t: 'cur', cur: game.cur, pos: cursorIndex() });
}

/* =====================================================================
   SALAS
   ===================================================================== */

const PEER_ERRORS = {
  'peer-unavailable': 'Sala não encontrada. Confira o código.',
  'unavailable-id': 'Código em uso, tente de novo.',
  'network': 'Sem conexão com o servidor de salas.',
  'server-error': 'Servidor de salas indisponível.',
  'browser-incompatible': 'Este navegador não suporta o modo online.',
  'cheia': 'Sala cheia.',
  'sala-inativa': 'Sala encerrada: ninguém jogou por 10 minutos.',
  'sala-tempo': 'Sala encerrada: cada sala dura no máximo 30 minutos.',
  'sala-saiu': 'Sala encerrada: o outro jogador saiu.',
};
/** O servidor fechou a sala de vez (não adianta tentar reconectar). */
const ROOM_CLOSED_ERRORS = ['sala-inativa', 'sala-tempo', 'sala-saiu'];
/** Mensagem para um erro de conexão com o servidor de salas. */
const peerErrorMessage = error => PEER_ERRORS[error && error.type]
  || 'Não foi possível conectar ao servidor de salas. Confira a internet e tente de novo.';

/** Texto de situação na janela de sala. */
function setRoomStatus(text) {
  const el = $('#cst');
  if (el) el.textContent = text;
}

/** Linha da tela do online quando o aparelho está sem conexão (ou vazio). */
const OFFLINE_ROOM_NOTE = 'Partidas online precisam de internet';
const onlineOfflineNote = () => (navigator.onLine ? '' : OFFLINE_ROOM_NOTE);

/** A conexão caiu ou voltou com a tela do online aberta: põe ou tira a linha de aviso. */
function syncOnlineOfflineNote() {
  const status = $('#cst');
  if (!status) return;
  if (!navigator.onLine) status.textContent = OFFLINE_ROOM_NOTE;
  else if (status.textContent === OFFLINE_ROOM_NOTE) status.textContent = '';
}

/** Sem internet: avisa na tela do online e devolve true (não tenta conectar). */
function offlineForRooms() {
  if (navigator.onLine) return false;
  setRoomStatus(OFFLINE_ROOM_NOTE);
  return true;
}

/** Sem conta e sem nome escrito: o outro jogador veria um nome genérico. Pede o nome e devolve true. */
function missingOnlineName() {
  if (accountNick() || (coopRules.me || '').trim()) return false;
  setRoomStatus('Escreva seu nome: é ele que o outro jogador vê.');
  const field = document.querySelector('#md [data-in=me]');
  if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  return true;
}

/** Cria uma sala e espera o convidado. publica: aparece em "Salas abertas" (precisa de conta). */
async function hostRoom(kind, { publica = false } = {}) {
  if (offlineForRooms() || missingOnlineName()) return;
  setRoomStatus('Criando sala…');
  hostingMode = kind;
  try { await loadRoomTransport(); } catch (e) { return setRoomStatus('O modo online está indisponível no momento.'); }
  leaveOnline(true);
  const code = Array.from({ length: 5 }, () => randomItem([...ROOM_CODE_CHARS])).join('');
  const extra = publica && canOpenPublicRoom() ? { publica: kind, info: publicRoomInfo(kind) } : null;
  try { peer = makePeer(roomPeerId(code), extra); } catch (e) { return setRoomStatus(peerErrorMessage()); }
  // sem resposta do servidor (rede que bloqueia, servidor fora do ar): não fica em "Criando sala…" para sempre
  const creatingPeer = peer;
  joinTimer = setTimeout(() => {
    if (peer !== creatingPeer || roomCode === code) return;
    leaveOnline(true);
    setRoomStatus('Não deu para criar a sala agora. Confira a internet e tente de novo.');
  }, JOIN_WAIT.ms);
  bindPeerEvents(peer);
  peer.on('open', () => {
    clearTimeout(joinTimer);
    roomCode = code;
    showRoomCode(code);
    setRoomStatus('');
  });
  peer.on('error', e => (e.type === 'unavailable-id' ? hostRoom(kind, { publica }) : isOnline() ? null : setRoomStatus(peerErrorMessage(e))));
  if (extra) peer.on('open', () => setRoomStatus(`Sala aberta ${code}: esperando alguém entrar…`));
  bindHostConnections(peer);
}

/* =====================================================================
   SALAS ABERTAS E PARTIDA RÁPIDA
   A lista vem do saguão do servidor de salas (salas/src/saguao.js). Ela só é
   lida com a janela à vista, de 6 em 6 segundos, para não pesar no servidor.
   ===================================================================== */
const LOBBY_REFRESH_MS = 6000;
let lobbyTimer = null;

/** Desenha a lista de salas abertas na janela (e agenda a próxima leitura). */
async function refreshLobby(kind) {
  clearTimeout(lobbyTimer);
  const box = $('#lobby');
  if (!box) return;                                 // a janela fechou: para de ler
  if (!document.hidden) {
    const rooms = (await fetchOpenRooms(kind)).filter(r => r.codigo !== roomCode);
    if (!$('#lobby')) return;
    box.innerHTML = rooms.length
      ? rooms.map(r => `<button class="lobby-room" data-join-open="${escapeHtml(r.codigo)}"><b>${escapeHtml(r.nome)}</b><small>${escapeHtml(r.info || '')}</small><span>Entrar</span></button>`).join('')
      : '<p class="note">Nenhuma sala aberta agora.</p>';
  }
  lobbyTimer = setTimeout(() => refreshLobby(kind), LOBBY_REFRESH_MS);
}

/** Partida rápida: entra na sala aberta mais antiga; sem nenhuma, abre uma (com conta) e espera. */
async function quickMatch(kind) {
  if (offlineForRooms() || missingOnlineName()) return;
  setRoomStatus('Procurando uma partida…');
  const rooms = (await fetchOpenRooms(kind)).filter(r => r.codigo !== roomCode);
  if (rooms.length) return joinRoom(rooms[0].codigo);
  if (canOpenPublicRoom()) return hostRoom(kind, { publica: true });
  setRoomStatus('Nenhuma sala aberta agora. Com sua conta, a partida rápida abre uma e espera alguém; sem conta, crie uma sala e mande o código.');
}

/** Anfitrião: recebe o convidado (o mesmo voltando substitui a conexão; outra pessoa encontra a sala cheia). */
function bindHostConnections(p) {
  p.on('connection', incoming => {
    if (connection?.open && !isReconnecting() && incoming.peer !== connection.peer) {
      incoming.on('open', () => { incoming.send({ t: 'err', msg: 'Sala cheia' }); setTimeout(() => incoming.close(), 300); });
      return;
    }
    const previous = connection;
    connection = incoming;
    myIndex = 0;
    bindConnection(incoming);
    if (previous && previous !== incoming) try { previous.close(); } catch (e) { /* já fechada */ }
    // o anfitrião voltou ao servidor e o convidado continuava lá: retoma sem esperar o "hi"
    if (isOnline() && isReconnecting()) {
      const resume = () => { if (connection === incoming && isReconnecting()) { onReconnected(); syncState(); } };
      if (incoming.open) setTimeout(resume, 0); else incoming.on('open', resume);
    }
  });
}

/** Entra na sala de outra pessoa pelo código. */
async function joinRoom(typedCode) {
  const code = typedCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 5) return setRoomStatus('O código tem 5 letras ou números.');
  if (offlineForRooms() || missingOnlineName()) return;
  setRoomStatus('Conectando…');
  try { await loadRoomTransport(); } catch (e) { return setRoomStatus('O modo online está indisponível no momento.'); }
  leaveOnline(true);
  try { peer = makePeer(); } catch (e) { return setRoomStatus(peerErrorMessage()); }
  // sem resposta (código errado, sala fechada ou rede que bloqueia a ligação direta): não fica em "Conectando…" para sempre
  const tryingPeer = peer;
  joinTimer = setTimeout(() => {
    if (peer !== tryingPeer || (connection && connection.open)) return;
    leaveOnline(true);
    setRoomStatus('Não deu para conectar. Confira o código com quem criou a sala ou tente em outra rede (Wi-Fi ou dados).');
  }, JOIN_WAIT.ms);
  bindPeerEvents(peer);
  peer.on('error', e => { if (!isReconnecting() && !isOnline()) setRoomStatus(peerErrorMessage(e)); });
  peer.on('open', () => {
    if (connection) return;
    const outgoing = peer.connect(roomPeerId(code), { reliable: true });
    connection = outgoing;
    myIndex = 1;
    roomCode = code;
    bindConnection(outgoing);
    outgoing.on('open', () => outgoing.send({ t: 'hi', name: onlineDisplayName(), v: appVersion && appVersion.versao, look: myLook() }));
  });
}

/** Sai da sala. `silent` evita o aviso (usado ao trocar de sala ou de modo). */
function leaveOnline(silent) {
  leaving = true;
  sendMessage({ t: 'bye' });
  const oldConnection = connection, oldPeer = peer;
  connection = null; peer = null; roomCode = '';
  opponentProfile = null;
  clearOnlineSession();
  reconnectDeadline = 0;
  clearTimeout(retryTimer);
  clearTimeout(joinTimer);
  renderConnectionBanner();
  // espera o "bye" sair antes de fechar
  setTimeout(() => {
    try { oldConnection?.close(); } catch (e) { /* já fechada */ }
    try { oldPeer?.destroy(); } catch (e) { /* já destruído */ }
    leaving = false;
  }, 150);
  if (!silent) toast('Você saiu da sala');
}

/** Placar final da sala (versus: o da disputa; coop: as palavras acertadas juntos), para a janela de saída. */
function roomFinalScoreHtml() {
  if (!isOnline()) return '';
  const v = game.vs;
  if (!v) return roomTallyHtml();
  const byPoints = v.cfg.fmt === 'points';
  const row = i => `<div class="rs p${i}"><i></i><span>${escapeHtml(playerName(i))}</span>`
    + `<b>${byPoints ? v.score[i] + (v.roundOver ? 0 : v.rp[i]) : v.wins[i]}</b></div>`;
  return `<h3>Placar final · ${byPoints ? 'pontos' : 'rodadas'}</h3><div class="rsl">${row(0)}${row(1)}</div>${roomTallyHtml()}`;
}

/**
 * Desiste da partida online e volta ao Clássico. Se a partida acabou por causa do outro
 * jogador (saiu ou a sala fechou), a janela diz o que houve, com o placar final e
 * "Voltar ao Clássico", e não oferece mais rodada nem revanche.
 * @param {string} message o motivo (também o título, quando o outro não saiu de propósito)
 * @param {boolean} [opponentLeft] o outro jogador saiu da sala (mensagem "bye")
 */
function abandonOnlineGame(message, opponentLeft = false) {
  reconnectDeadline = 0;
  renderConnectionBanner();
  if (isSoloMode(mode)) return toast(message, 2800);
  const other = isOnline() ? playerName(1 - myIndex) : '';
  const summary = roomFinalScoreHtml();
  closeModal();
  leaveOnline(true);
  mode = 'classic';
  store.set('mode', mode);
  game = null;
  newGame('classic');
  if (!other) return toast(message, 2800);
  const title = opponentLeft ? `${escapeHtml(other)} saiu da sala` : escapeHtml(message);
  messageDialog({
    title, button: 'Voltar ao Clássico', attrs: 'data-keep', body: summary ? `<div class="cf-extra">${summary}</div>` : '',
    text: opponentLeft ? 'A partida terminou aqui.' : `A partida com ${escapeHtml(other)} terminou.`,
  });
}

/* =====================================================================
   RECONEXÃO
   ===================================================================== */

/** A conexão caiu: tenta voltar por alguns segundos antes de desistir. */
function onConnectionLost() {
  if (leaving || !isOnline() || isReconnecting()) return;
  connection = null;
  reconnectDeadline = performance.now() + RECONNECT_WINDOW_MS;
  renderConnectionBanner();
  vibrate([60, 40, 60]);
  if (myIndex === 1) retryConnection();   // quem tenta voltar é o convidado
}

/** Tenta reconectar à sala. */
function retryConnection() {
  clearTimeout(retryTimer);
  if (!isReconnecting()) return;
  if (connection) { const stale = connection; connection = null; try { stale.close(); } catch (e) { /* já fechada */ } }
  if (peer && peer.disconnected && !peer.destroyed) try { peer.reconnect(); } catch (e) { /* tenta na próxima */ }
  if (peer && !peer.disconnected && roomCode) {
    const attempt = peer.connect(roomPeerId(roomCode), { reliable: true });
    attempt.on('open', () => {
      if (connection?.open || !isReconnecting()) return attempt.close();
      connection = attempt;
      bindConnection(attempt);
      attempt.send({ t: 'hi', name: onlineDisplayName(), back: 1 });
    });
  }
  retryTimer = setTimeout(retryConnection, RETRY_INTERVAL_MS);
}

/** A conexão voltou: sincroniza a partida. */
function onReconnected() {
  reconnectDeadline = 0;
  lastHeard = performance.now();
  renderConnectionBanner();
  toast('Conexão restabelecida');
}

/** Liga os eventos de uma conexão com o outro jogador. */
function bindConnection(conn) {
  conn.on('data', message => { lastHeard = performance.now(); onMessage(message); });
  conn.on('profile', perfil => onOpponentProfile(conn, perfil));
  if (conn.profile) setTimeout(() => onOpponentProfile(conn, conn.profile), 0);
  conn.on('close', () => { if (connection !== conn) return; connection = null; if (!leaving) onConnectionLost(); });
  conn.on('error', () => { if (connection === conn && !leaving) onConnectionLost(); });
}

/** Se o aparelho perder o servidor de salas, tenta voltar sozinho. */
function bindPeerEvents(p) {
  p.on('disconnected', () => {
    if (p === peer && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch (e) { /* tenta de novo depois */ } }, 1000);
  });
  // o servidor fechou a sala (parada demais ou longa demais): sai sem tentar reconectar
  p.on('error', e => {
    if (p !== peer || !ROOM_CLOSED_ERRORS.includes(e && e.type)) return;
    if (isOnline()) return abandonOnlineGame(PEER_ERRORS[e.type]);
    leaveOnline(true);
    setRoomStatus(PEER_ERRORS[e.type]);
  });
}

/** Apelido da conta (com nome escolhido), ou ''. */
const accountNick = () => (typeof profile !== 'undefined' && profile && profile.nome_escolhido && profile.nome) || '';

/** Nome na sala: com conta, sempre o apelido da conta; sem conta, o nome digitado. */
function onlineDisplayName() {
  return accountNick() || (coopRules.me || '').trim() || 'Convidado';   // sem nome não entra (missingOnlineName); só versões antigas chegam aqui
}

/**
 * Conta do outro jogador, conferida pelo servidor de salas ({ nome, codigo }), ou null.
 * Com ela, o nome dele no placar abre o cartão (e o botão de amizade).
 */
let opponentProfile = null;

/** O servidor apresentou a conta do outro jogador. */
function onOpponentProfile(conn, perfil) {
  if (conn !== connection || !perfil || !perfil.codigo) return;
  opponentProfile = { nome: String(perfil.nome || '').slice(0, 24), codigo: String(perfil.codigo) };
  if (isHost() && game && game.coop) {
    game.coop.names[1] = opponentProfile.nome;      // o anfitrião manda os nomes: o do convidado passa a ser o da conta
    syncState();
  }
  if (game && game.coop) renderBar();
}

/** Nome de um jogador na tela; o do outro jogador (com conta) vira botão que abre o cartão. */
function playerNameHtml(i) {
  const name = escapeHtml(playerName(i));
  if (!isOnline() || i === myIndex || !opponentProfile) return name;
  return `<button class="pname" data-opp-card title="Ver o perfil de ${name}">${name}</button>`;
}

/**
 * Batimento: a cada segundo manda sinal de vida e percebe quedas que o
 * celular não avisa. Também encerra a espera quando o prazo de reconexão acaba.
 */
function heartbeat() {
  if (isReconnecting()) {
    if (performance.now() > reconnectDeadline) return abandonOnlineGame('Não foi possível reconectar');
    renderConnectionBanner();
    return;
  }
  if (!isOnline() || !connection?.open) return;
  sendMessage({ t: 'ping' });
  if (lastHeard && performance.now() - lastHeard > SILENCE_LIMIT_MS) {
    const silent = connection;
    connection = null;
    try { silent.close(); } catch (e) { /* já fechada */ }
    onConnectionLost();
  }
}

/* =====================================================================
   MENSAGENS RECEBIDAS
   ===================================================================== */

/** Deixa só letras (e espaços de casas vazias) no tamanho da palavra. */
const sanitizeRow = text => String(text || '').replace(/[^A-Z ]/g, '').slice(0, game.L);

/** Trata cada mensagem recebida do outro jogador. */
function onMessage(message) {
  if (!message || typeof message !== 'object') return;
  const handler = MESSAGE_HANDLERS[message.t];
  if (handler) handler(message);
}

const MESSAGE_HANDLERS = {
  ping() { /* só atualiza lastHeard */ },

  bye() {
    leaving = true;
    setTimeout(() => { leaving = false; abandonOnlineGame('Partida encerrada', true); }, 50);
  },

  /** Anfitrião: convidado entrou ou voltou. */
  hi(m) {
    if (myIndex !== 0) return;
    const guestName = String(m.name || 'Jogador 2').slice(0, 14);
    if (isOnline() && (isReconnecting() || m.back)) {
      onReconnected();
      syncState();
      announce(`${guestName} voltou`);
      return;
    }
    // tema de cada um, para o outro ver no placar (só o nome; as cores do tabuleiro não mudam)
    const players = { type: 'online', names: [onlineDisplayName(), opponentProfile ? opponentProfile.nome : guestName], looks: [myLook(), knownLook(m.look)], turn: 0, room: roomCode };
    pauseCurrentGame();                   // guarda a partida solo para voltar depois
    mode = hostingMode;
    store.set('mode', mode);
    closeModal();
    lastHeard = performance.now();
    if (hostingMode === 'versus') startMatch(players);
    else newGame('coop', players);
    toast(`${guestName} entrou na sala`);
    const mine = appVersion && appVersion.versao;
    if (m.v && mine && m.v !== mine) {
      setTimeout(() => announce(`Vocês estão em versões diferentes do jogo (${mine} e ${m.v}). Atualizem depois desta partida.`), 1500);
    }
  },

  /** Convidado: novo estado da partida. */
  state(m) {
    if (myIndex !== 1 || !m.G || !m.G.ans) return;
    sanitizeIncomingGame(m.G);
    if (isReconnecting()) onReconnected();
    const previous = game && game.coop && game.mode === m.G.mode ? game : null;
    const previousTurn = previous ? previous.coop.turn : -1;
    if (!previous) pauseCurrentGame();    // convidado: guarda a partida solo antes de entrar
    game = m.G;
    mode = game.mode;
    if (!game.over) rematchVotes = [false, false];
    saveOnlineSession();
    if (!previous) { closeModal(); toast(`Conectado com ${playerName(0)}`); }
    if (previous && previous.over && !game.over) closeModal();   // começou outra rodada
    animating = game.anim >= 0;
    render();
    if (previous && previous.over && game.over && !previous.ans.n && game.ans.n) refreshEndWindow();   // a palavra chegou do servidor
    if (!game.over && game.coop.turn === myIndex && previousTurn !== myIndex && previous) notifyMyTurn();
    // mostra o fim só uma vez, depois que a animação terminou no anfitrião
    if (game.over && game.anim < 0 && !(previous && previous.over && previous.anim < 0)) finishGame();
  },

  msg(m) {
    const text = String(m.text || '').slice(0, 80);
    if (m.p === 0 || m.p === 1) scoreNotice(text, m.p);
    else toast(text);
  },

  /** Reação do outro jogador (no máximo uma a cada 0,7 s chega à tela). */
  react(m) {
    if (!isOnline() || performance.now() - lastReactionShown < 700) return;
    lastReactionShown = performance.now();
    showReaction(+m.e | 0, 1 - myIndex);
  },

  /** Digitação do outro jogador. */
  cur(m) {
    if (!game || !game.coop || game.coop.turn === myIndex) return;
    game.cur = sanitizeRow(m.cur);
    game.pos = Math.min(Math.max(+m.pos | 0, 0), game.L - 1);
    renderBoard();
  },

  submit(m) {
    if (myIndex !== 0) return;
    game.cur = sanitizeRow(m.cur);
    submitGuess(true);
  },

  hint(m) { if (myIndex === 0) useHint(m.kind, true); },

  /** Pedido de jogar de novo do outro lado (versões antigas mandam "new"). */
  again(m) {
    if (myIndex === 0) {
      if (!game.over) return;
      rematchVotes[1] = true;
      if (rematchVotes[0]) return startRematch();
      updateRematchUI();
    } else if (Array.isArray(m.votes)) {
      rematchVotes = [!!m.votes[0], !!m.votes[1]];
      updateRematchUI();
    }
  },
  new(m) { MESSAGE_HANDLERS.again(m); },

  next() {
    if (myIndex === 0 && game.vs && game.vs.roundOver && !game.vs.matchOver) { closeModal(); nextRound(); }
  },

  err(m) { rejectGuess(String(m.msg || '')); },
};
