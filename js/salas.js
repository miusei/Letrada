/**
 * Letrada — salas no servidor próprio (Cloudflare; código em salas/).
 *
 * Imita a parte do PeerJS que online.js usa (Peer e DataConnection), mas
 * por WebSocket: o servidor repassa as mensagens entre os aparelhos, então
 * a sala conecta em qualquer rede (4G, Wi-Fi de empresa…), sem depender da
 * ligação direta entre os aparelhos.
 * Só entra em uso quando ROOMS.url está preenchido em config.js.
 *
 * Depende de: config.js (ROOMS)
 */

/** O jogo usa o servidor de salas próprio? */
const roomServerOn = () => !!(typeof ROOMS !== 'undefined' && ROOMS.url);

/** Id aleatório deste aparelho na sala (letras minúsculas e números). */
const randomRoomId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

/** Endereço do WebSocket de uma sala (extra: sala aberta, { publica, info }). */
const roomSocketUrl = (code, role, id, extra) => `${ROOMS.url.replace(/\/$/, '')}/sala/${code}?papel=${role}&id=${id}`
  + (extra && extra.publica ? `&publica=${extra.publica}&info=${encodeURIComponent(extra.info || '')}` : '');

/** Endereço comum (https) do servidor de salas, para ler o saguão. */
const roomServerHttp = () => ROOMS.url.replace(/^ws/, 'http').replace(/\/$/, '');

/** Salas abertas esperando alguém (de um modo): [{ codigo, modo, nome, info, desde }]. */
async function fetchOpenRooms(kind) {
  if (!roomServerOn()) return [];
  try {
    const r = await fetch(`${roomServerHttp()}/salas?modo=${kind}`, { cache: 'no-store' });
    const list = r.ok ? await r.json() : [];
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

/** O código da sala sai do fim do id usado no PeerJS ("palpite-jogo-ABC12"). */
const roomCodeFromPeerId = id => String(id).slice(-5);

/** Eventos no estilo do PeerJS (on/emit). */
class RoomEvents {
  constructor() { this.handlers = {}; }
  on(name, fn) { (this.handlers[name] = this.handlers[name] || []).push(fn); }
  emit(name, ...args) { (this.handlers[name] || []).forEach(fn => { try { fn(...args); } catch (e) { console.error(e); } }); }
}

/** Manda a sessão da conta (se houver) para o servidor conferir e mostrar o apelido ao outro jogador. */
async function sendRoomAccount(ws) {
  const token = typeof accessToken === 'function' ? await accessToken() : '';
  if (token && ws.readyState === 1) try { ws.send(JSON.stringify({ _: 'conta', token })); } catch (e) { /* caindo */ }
}

/** Abre um WebSocket e entrega as mensagens já lidas como JSON. */
function openRoomSocket(url, onData, onClose) {
  const ws = new WebSocket(url);
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } onData(m); };
  ws.onclose = () => onClose();
  ws.onerror = () => { /* o onclose vem em seguida */ };
  return ws;
}

/**
 * Conexão com o outro jogador.
 * No anfitrião é virtual (passa pelo socket da sala); no convidado tem o próprio socket.
 */
class RoomServerConnection extends RoomEvents {
  constructor(peerId, send, close) {
    super();
    this.peer = peerId;
    this.open = false;
    this.sendRaw = send;
    this.closeRaw = close;
  }
  send(data) { if (this.open) this.sendRaw(data); }
  /** Ficou pronta para conversar. */
  markOpen() { if (this.open || this.dropped) return; this.open = true; this.emit('open'); }
  /** Caiu ou foi fechada: avisa uma vez só. */
  drop() { if (this.dropped) return; this.dropped = true; const was = this.open; this.open = false; if (was) this.emit('close'); }
  close() { this.closeRaw(); this.drop(); }
}

/**
 * O "Peer" do servidor de salas. Com id ("palpite-jogo-ABC12") é o anfitrião
 * da sala ABC12; sem id, é um convidado que entra com connect().
 */
class RoomServerPeer extends RoomEvents {
  constructor(id, clientId, extra) {
    super();
    this.isHost = !!id;
    this.extra = extra || null;            // sala aberta (só o anfitrião, com conta)
    this.id = id || randomRoomId();
    // o mesmo nas reconexões (e depois de recarregar a página): o servidor reconhece quem volta
    this.clientId = clientId || randomRoomId();
    this.disconnected = false;
    this.destroyed = false;
    this.guests = new Map();
    if (this.isHost) this.openHost();
    else setTimeout(() => !this.destroyed && this.emit('open', this.id), 0);
  }

  /** Anfitrião: liga o socket da sala. */
  openHost() {
    const code = roomCodeFromPeerId(this.id);
    let refused = false;
    const ws = openRoomSocket(roomSocketUrl(code, 'anfitriao', this.clientId, this.extra), m => {
      if (m._ === 'aberta') {
        this.disconnected = false;
        sendRoomAccount(ws);
        if (!this.announced) { this.announced = true; this.emit('open', this.id); }
      } else if (m._ === 'erro') {
        refused = true;
        this.emit('error', { type: m.tipo });
      } else if (m._ === 'entrou') {
        this.guests.get(m.de)?.drop();
        const conn = new RoomServerConnection(m.de, d => this.sendHost({ para: m.de, d }), () => this.sendHost({ fechar: m.de }));
        this.guests.set(m.de, conn);
        this.emit('connection', conn);
        setTimeout(() => conn.markOpen(), 0);
      } else if (m._ === 'saiu') {
        const conn = this.guests.get(m.de);
        if (conn) { this.guests.delete(m.de); conn.drop(); }
      } else if (m._ === 'dados') {
        this.guests.get(m.de)?.emit('data', m.d);
      } else if (m._ === 'arbitro') {
        const done = this.asks && this.asks.get(m.q);
        if (done) { this.asks.delete(m.q); done(m); }
      } else if (m._ === 'perfil') {
        const conn = this.guests.get(m.de);
        if (conn) { conn.profile = m.perfil; conn.emit('profile', m.perfil); }
      }
    }, () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.guests.forEach(conn => conn.drop());
      this.guests.clear();
      if (this.destroyed || refused) return;
      // nunca abriu: servidor fora do ar; se já tinha aberto, caiu e online.js chama reconnect()
      if (!this.announced) { this.emit('error', { type: 'network' }); return; }
      this.disconnected = true;
      this.emit('disconnected');
    });
    this.ws = ws;
  }

  /**
   * Anfitrião: pede algo ao árbitro do servidor (sortear, conferir, letra, eliminar, revelar).
   * Devolve a resposta; sem resposta em 6 s, falha (quem pediu decide o que fazer).
   */
  ask(request) {
    this.asks = this.asks || new Map();
    const q = (this.askSeq = (this.askSeq || 0) + 1);
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== 1) return reject(new Error('sem conexão'));
      const timer = setTimeout(() => { this.asks.delete(q); reject(new Error('sem resposta')); }, 6000);
      this.asks.set(q, answer => { clearTimeout(timer); resolve(answer); });
      this.sendHost({ _: 'arbitro', q, ...request });
    });
  }

  sendHost(obj) {
    if (this.ws && this.ws.readyState === 1) try { this.ws.send(JSON.stringify(obj)); } catch (e) { /* caindo */ }
  }

  /** Anfitrião que caiu volta para a mesma sala. */
  reconnect() {
    if (this.isHost && !this.destroyed && !this.ws) this.openHost();
  }

  /** Convidado: abre a conexão com a sala. */
  connect(peerId) {
    const code = roomCodeFromPeerId(peerId);
    let conn = null, refused = false;
    const ws = openRoomSocket(roomSocketUrl(code, 'convidado', this.clientId), m => {
      if (m._ === 'aberta') { conn.markOpen(); sendRoomAccount(ws); }
      else if (m._ === 'dados') conn.emit('data', m.d);
      else if (m._ === 'perfil') { conn.profile = m.perfil; conn.emit('profile', m.perfil); }
      else if (m._ === 'erro') { refused = true; this.emit('error', { type: m.tipo }); }
    }, () => {
      const never = !conn.open && !conn.dropped;
      conn.drop();
      // nunca abriu e o servidor não explicou: está fora do ar ou sem internet
      if (never && !refused && !this.destroyed && !conn.closedByMe) this.emit('error', { type: 'network' });
    });
    conn = new RoomServerConnection(code, d => {
      if (ws.readyState === 1) try { ws.send(JSON.stringify({ d })); } catch (e) { /* caindo */ }
    }, () => { conn.closedByMe = true; try { ws.close(); } catch (e) { /* já fechado */ } });
    conn.socket = ws;
    this.guestConnections = [...(this.guestConnections || []).filter(c => !c.dropped), conn];
    return conn;
  }

  destroy() {
    this.destroyed = true;
    if (this.ws) { const ws = this.ws; this.ws = null; try { ws.close(); } catch (e) { /* já fechado */ } }
    this.guests.forEach(conn => conn.drop());
    (this.guestConnections || []).forEach(conn => conn.close());
  }
}
