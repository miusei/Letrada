/**
 * Letrada — multijogador online.
 *
 * Liga os aparelhos pelo servidor de salas próprio (salas.js, quando ROOMS.url
 * está preenchido em config.js) ou, sem ele, pelo PeerJS (WebRTC, ligação direta).
 * Os dois têm a mesma cara (Peer e DataConnection), então o resto não muda.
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

const PEERJS_URLS = [
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
];
const RECONNECT_WINDOW_MS = 30000;
const RETRY_INTERVAL_MS = 2500;
const SILENCE_LIMIT_MS = 9000;
const ROOM_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem I, L, O, 0 e 1, que se confundem
/** Identificador da sala no servidor do PeerJS. */
const roomPeerId = code => 'palpite-jogo-' + code;

let peer = null;          // conexão PeerJS deste aparelho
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

/** Cria o "Peer": servidor de salas próprio, se configurado, ou PeerJS. */
const makePeer = id => (roomServerOn() ? new RoomServerPeer(id) : new Peer(id));

/** Carrega o que a sala precisa (o PeerJS vem de fora; o servidor próprio não precisa de nada). */
const loadRoomTransport = () => (roomServerOn() ? Promise.resolve() : loadPeerJs());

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
  if (isHost()) sendMessage({ t: 'state', G: stateForGuest() });
}

/** O estado que vai para o convidado. A resposta só vai quando a partida acaba:
    antes disso, quem mexesse no navegador do convidado poderia ler a palavra. */
function stateForGuest() {
  if (game.over) return game;
  const hide = a => a && { w: '', n: '', ...(a.ctx ? { ctx: a.ctx } : {}) };
  return { ...game, ans: hide(game.ans), ...(game.xa ? { xa: game.xa.map(hide) } : {}) };
}

/** Mostra um aviso nos dois aparelhos. */
function announce(text) {
  toast(text);
  if (isHost()) sendMessage({ t: 'msg', text });
}

/** Mostra ao outro jogador o que está sendo digitado. */
function sendTyping() {
  if (isOnline()) sendMessage({ t: 'cur', cur: game.cur, pos: cursorIndex() });
}

/* =====================================================================
   SALAS
   ===================================================================== */

/** Carrega o PeerJS só quando alguém abre o modo online. */
function loadPeerJs() {
  if (window.Peer) return Promise.resolve();
  return PEERJS_URLS.reduce((attempt, url) => attempt.catch(() => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  })), Promise.reject());
}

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
/** Mensagem para um erro de conexão do PeerJS. */
const peerErrorMessage = error => PEER_ERRORS[error && error.type]
  || 'Não foi possível conectar. O modo online precisa do jogo publicado (GitHub Pages) e de internet.';

/** Texto de situação na janela de sala. */
function setRoomStatus(text) {
  const el = $('#cst');
  if (el) el.textContent = text;
}

/** Cria uma sala e espera o convidado. */
async function hostRoom(kind) {
  setRoomStatus('Criando sala…');
  hostingMode = kind;
  try { await loadRoomTransport(); } catch (e) { return setRoomStatus('Sem internet para carregar o modo online.'); }
  leaveOnline(true);
  const code = Array.from({ length: 5 }, () => randomItem([...ROOM_CODE_CHARS])).join('');
  try { peer = makePeer(roomPeerId(code)); } catch (e) { return setRoomStatus(peerErrorMessage()); }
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
  peer.on('error', e => (e.type === 'unavailable-id' ? hostRoom(kind) : isOnline() ? null : setRoomStatus(peerErrorMessage(e))));
  peer.on('connection', incoming => {
    // o mesmo convidado voltando substitui a conexão antiga; outra pessoa encontra a sala cheia
    if (connection?.open && !isReconnecting() && incoming.peer !== connection.peer) {
      incoming.on('open', () => { incoming.send({ t: 'err', msg: 'Sala cheia' }); setTimeout(() => incoming.close(), 300); });
      return;
    }
    const previous = connection;
    connection = incoming;
    myIndex = 0;
    bindConnection(incoming);
    if (previous && previous !== incoming) try { previous.close(); } catch (e) { /* já fechada */ }
  });
}

/** Entra na sala de outra pessoa pelo código. */
async function joinRoom(typedCode) {
  const code = typedCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 5) return setRoomStatus('O código tem 5 letras ou números.');
  setRoomStatus('Conectando…');
  try { await loadRoomTransport(); } catch (e) { return setRoomStatus('Sem internet para carregar o modo online.'); }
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

/** Desiste da partida online e volta ao Clássico. */
function abandonOnlineGame(message) {
  reconnectDeadline = 0;
  renderConnectionBanner();
  toast(message, 2800);
  if (isSoloMode(mode)) return;
  closeModal();
  leaveOnline(true);
  mode = 'classic';
  store.set('mode', mode);
  game = null;
  newGame('classic');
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

/** Nome mostrado para o outro jogador: o digitado ou, se ficou o padrão, o apelido da conta. */
function onlineDisplayName() {
  const typed = (coopRules.me || '').trim();
  const nick = typeof profile !== 'undefined' && profile && profile.nome_escolhido && profile.nome;
  return typed && typed !== 'Jogador' ? typed : nick || typed || 'Jogador';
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
    toast('O outro jogador saiu', 2600);
    setTimeout(() => { leaving = false; abandonOnlineGame('Partida encerrada'); }, 50);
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
    const rules = hostingMode === 'versus' ? versusRules : coopRules;
    // tema de cada um, para o outro ver no placar (só o nome; as cores do tabuleiro não mudam)
    const players = { type: 'online', names: [rules.me, guestName], looks: [myLook(), knownLook(m.look)], turn: 0, room: roomCode };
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
    if (isReconnecting()) onReconnected();
    const previous = game && game.coop && game.mode === m.G.mode ? game : null;
    const previousTurn = previous ? previous.coop.turn : -1;
    if (!previous) pauseCurrentGame();    // convidado: guarda a partida solo antes de entrar
    game = m.G;
    mode = game.mode;
    if (!previous) { closeModal(); toast(`Conectado com ${playerName(0)}`); }
    if (previous && previous.over && !game.over) closeModal();   // começou outra rodada
    animating = game.anim >= 0;
    render();
    if (!game.over && game.coop.turn === myIndex && previousTurn !== myIndex && previous) vibrate([30, 50, 30]);
    // mostra o fim só uma vez, depois que a animação terminou no anfitrião
    if (game.over && game.anim < 0 && !(previous && previous.over && previous.anim < 0)) finishGame();
  },

  msg(m) { toast(String(m.text || '').slice(0, 80)); },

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

  new() {
    if (myIndex !== 0) return;
    closeModal();
    newGame(game.mode);
    announce(game.mode === 'versus' ? 'Revanche!' : 'Nova partida');
  },

  next() {
    if (myIndex === 0 && game.vs && game.vs.roundOver && !game.vs.matchOver) { closeModal(); nextRound(); }
  },

  err(m) { rejectGuess(String(m.msg || '')); },
};
