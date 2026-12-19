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
import { abrir, mensagem, fechar, lerPedido, contaComoAtividade, verificar, definirPerfil, VERIFICAR_MS, SAIDA_MS } from './regras.js';

/**
 * Confere a sessão do Supabase pedindo o próprio perfil com o token do jogador.
 * Uma consulta por conexão; o servidor de salas não guarda nenhuma chave secreta.
 */
async function perfilDaConta(env, token) {
  if (!token || typeof token !== 'string' || token.length > 4000 || !env.SUPABASE_URL || !env.SUPABASE_CHAVE) return null;
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/meu_perfil`, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_CHAVE, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!r.ok) return null;
    const p = await r.json();
    return p && p.nome_escolhido && p.codigo ? { nome: p.nome, codigo: p.codigo } : null;
  } catch (e) {
    return null;
  }
}

export class Sala {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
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
    const mudou = abrir(this.amb, servidor, pedido);
    // relógio da sala: quando foi criada e a última jogada (guardados, porque a sala hiberna)
    const agora = Date.now();
    const novaSala = this.ctx.getWebSockets().length === 1 || !(await this.ctx.storage.get('criada'));
    if (novaSala) await this.ctx.storage.put({ criada: agora, ativa: agora });
    else if (pedido.papel === 'anfitriao') await this.ctx.storage.put('ativa', agora);
    if (mudou === 'convidado-entrou') await this.ctx.storage.delete('sozinhoDesde');   // voltou ou chegou alguém
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(agora + VERIFICAR_MS);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  async webSocketMessage(ws, texto) {
    texto = typeof texto === 'string' ? texto : '';
    if (texto.startsWith('{"_":"conta"')) {         // a sessão do jogador: confere no Supabase
      let token = '';
      try { token = JSON.parse(texto).token; } catch (e) { /* ignora */ }
      definirPerfil(this.amb, ws, await perfilDaConta(this.env, token));
      return;
    }
    mensagem(this.amb, ws, texto);
    // grava a atividade no máximo a cada 30 s (cada gravação conta no plano)
    if (contaComoAtividade(texto) && Date.now() - (this.gravouEm || 0) > 30000) {
      this.gravouEm = Date.now();
      await this.ctx.storage.put('ativa', this.gravouEm);
    }
  }

  async alarm() {
    const { criada, ativa, sozinhoDesde } = Object.fromEntries(await this.ctx.storage.get(['criada', 'ativa', 'sozinhoDesde']));
    const continua = verificar(this.amb, { agora: Date.now(), criada: criada || Date.now(), ativa: ativa || Date.now(), sozinhoDesde });
    if (continua) await this.ctx.storage.setAlarm(Date.now() + VERIFICAR_MS);
    else await this.ctx.storage.deleteAll();   // sala vazia ou encerrada: o código fica livre de novo
  }

  webSocketClose(ws) { return this.saiu(ws); }

  webSocketError(ws) { return this.saiu(ws); }

  /** Alguém saiu: sala vazia some na hora; anfitrião sozinho espera SAIDA_MS pela volta. */
  async saiu(ws) {
    const mudou = fechar(this.amb, ws);
    if (mudou === 'vazia') {
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();       // o código fica livre de novo
    } else if (mudou === 'sozinho') {
      const agora = Date.now();
      await this.ctx.storage.put('sozinhoDesde', agora);
      await this.ctx.storage.setAlarm(agora + SAIDA_MS + 1000);
    }
  }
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
