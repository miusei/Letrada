/**
 * Letrada — servidor de salas online (Cloudflare Workers + Durable Objects).
 *
 * O Worker recebe /sala/CODIGO e manda a conexão para o Durable Object
 * daquela sala (um por código). As regras ficam em regras.js.
 * Usa a API de hibernação: a sala dorme entre uma mensagem e outra e só
 * gasta processamento quando alguém joga.
 *
 * Publicação e configuração: salas/LEIAME.md.
 */
import { abrir, mensagem, fechar, lerPedido } from './regras.js';

export class Sala {
  constructor(ctx) {
    this.ctx = ctx;
    this.amb = {
      sockets: () => this.ctx.getWebSockets().filter(s => s.readyState === 1),
      info: s => s.deserializeAttachment(),
      marcar: (s, info) => s.serializeAttachment(info),
      enviar: (s, obj) => { try { s.send(JSON.stringify(obj)); } catch (e) { /* já fechou */ } },
      fechar: (s, codigo, motivo) => { try { s.close(codigo, motivo); } catch (e) { /* já fechou */ } },
    };
  }

  async fetch(request) {
    const pedido = lerPedido(new URL(request.url));
    if (!pedido) return new Response('pedido inválido', { status: 400 });
    const [cliente, servidor] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(servidor);
    abrir(this.amb, servidor, pedido);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  webSocketMessage(ws, texto) { mensagem(this.amb, ws, typeof texto === 'string' ? texto : ''); }

  webSocketClose(ws) { fechar(this.amb, ws); }

  webSocketError(ws) { fechar(this.amb, ws); }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('Letrada: servidor de salas no ar');
    const pedido = lerPedido(url);
    if (!pedido) return new Response('não encontrado', { status: 404 });
    // só o próprio jogo abre salas (o navegador sempre manda a origem)
    const origens = String(env.ORIGENS || '').split(',').map(s => s.trim()).filter(Boolean);
    const origem = request.headers.get('Origin') || '';
    if (origens.length && !origens.includes(origem)) return new Response('origem não permitida', { status: 403 });
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('use WebSocket', { status: 426 });
    const sala = env.SALAS.get(env.SALAS.idFromName(pedido.codigo));
    return sala.fetch(request);
  },
};
