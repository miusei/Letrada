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
import { abrir, mensagem, fechar, lerPedido, contaComoAtividade, verificar, definirPerfil, esperando, VERIFICAR_MS, SAIDA_MS } from './regras.js';
import { entradaValida, listar } from './saguao.js';
import { pedido as pedidoAoArbitro } from './arbitro.js';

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
    const voltando = !!(await this.ctx.storage.get('vaziaDesde'));   // alguém voltou dentro do prazo
    if (voltando) await this.ctx.storage.delete('vaziaDesde');
    const novaSala = !(await this.ctx.storage.get('criada')) || (!voltando && this.ctx.getWebSockets().length === 1);
    if (novaSala) await this.ctx.storage.put({ criada: agora, ativa: agora, codigo: pedido.codigo });
    else if (pedido.papel === 'anfitriao') await this.ctx.storage.put('ativa', agora);
    if (pedido.papel === 'anfitriao') {
      if (pedido.publica) await this.ctx.storage.put('publica', { modo: pedido.publica, info: pedido.info });
      else if (novaSala) await this.ctx.storage.delete('publica');
    }
    if (mudou === 'convidado-entrou') {
      await this.ctx.storage.delete('sozinhoDesde');   // voltou ou chegou alguém
      await this.atualizarSaguao();                     // sala cheia sai da lista
    }
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(agora + VERIFICAR_MS);
    return new Response(null, { status: 101, webSocket: cliente });
  }

  /**
   * Sala aberta: aparece no saguão enquanto o anfitrião (com conta) espera alguém; sai quando
   * enche ou fecha. Um aviso ao saguão só quando isso muda (não a cada mensagem).
   */
  async atualizarSaguao(fechando = false) {
    const [publica, codigo, criada] = await Promise.all(['publica', 'codigo', 'criada'].map(k => this.ctx.storage.get(k)));
    if (!publica || !codigo || !this.env.SAGUAO) return;
    const perfil = fechando ? null : esperando(this.amb);
    const chave = perfil ? `+${perfil.nome}` : '-';
    if (chave === this.noSaguao) return;
    this.noSaguao = chave;
    const saguao = this.env.SAGUAO.get(this.env.SAGUAO.idFromName('saguao'));
    const corpo = perfil ? { codigo, modo: publica.modo, nome: perfil.nome, info: publica.info, desde: criada } : { codigo };
    try {
      await saguao.fetch(`https://saguao/${perfil ? 'registrar' : 'remover'}`, { method: 'POST', body: JSON.stringify(corpo) });
    } catch (e) { /* o saguão some com a entrada sozinho depois de VALIDADE_MS */ }
  }

  async webSocketMessage(ws, texto) {
    texto = typeof texto === 'string' ? texto : '';
    if (texto.startsWith('{"_":"conta"')) {         // a sessão do jogador: confere no Supabase
      let token = '';
      try { token = JSON.parse(texto).token; } catch (e) { /* ignora */ }
      definirPerfil(this.amb, ws, await perfilDaConta(this.env, token));
      await this.atualizarSaguao();                   // anfitrião de sala aberta conferido: entra na lista
      return;
    }
    if (texto.startsWith('{"_":"arbitro"')) {       // pedido do anfitrião ao árbitro (a palavra fica aqui)
      await this.arbitrar(ws, texto);
    } else {
      mensagem(this.amb, ws, texto);
    }
    // grava a atividade no máximo a cada 30 s (cada gravação conta no plano)
    if (contaComoAtividade(texto) && Date.now() - (this.gravouEm || 0) > 30000) {
      this.gravouEm = Date.now();
      await this.ctx.storage.put('ativa', this.gravouEm);
    }
  }

  /** Responde ao anfitrião: sortear, conferir, dicas e revelar (salas/src/arbitro.js). */
  async arbitrar(ws, texto) {
    const eu = this.amb.info(ws);
    if (!eu || eu.papel !== 'anfitriao') return;
    let m;
    try { m = JSON.parse(texto); } catch (e) { return; }
    if (this.jogo === undefined) this.jogo = (await this.ctx.storage.get('jogo')) || null;   // depois de hibernar
    const { resposta, jogo } = pedidoAoArbitro(m, this.jogo);
    if (jogo !== undefined) {
      this.jogo = jogo;
      await this.ctx.storage.put('jogo', jogo);     // uma gravação por partida (sortear e revelar), não por palpite
    }
    this.amb.enviar(ws, resposta);
  }

  async alarm() {
    const { criada, ativa, sozinhoDesde, vaziaDesde } = Object.fromEntries(await this.ctx.storage.get(['criada', 'ativa', 'sozinhoDesde', 'vaziaDesde']));
    // sala sem ninguém: guarda a partida por SAIDA_MS (quem recarregou a página volta para ela)
    if (!this.amb.sockets().length && vaziaDesde && Date.now() - vaziaDesde < SAIDA_MS) {
      return this.ctx.storage.setAlarm(vaziaDesde + SAIDA_MS + 500);
    }
    const continua = verificar(this.amb, { agora: Date.now(), criada: criada || Date.now(), ativa: ativa || Date.now(), sozinhoDesde });
    if (continua) return this.ctx.storage.setAlarm(Date.now() + VERIFICAR_MS);
    await this.atualizarSaguao(true);
    await this.ctx.storage.deleteAll();        // sala vazia ou encerrada: o código fica livre de novo
    this.jogo = null;
  }

  webSocketClose(ws) { return this.saiu(ws); }

  webSocketError(ws) { return this.saiu(ws); }

  /** Alguém saiu: sala vazia some na hora; anfitrião sozinho espera SAIDA_MS pela volta. */
  async saiu(ws) {
    const mudou = fechar(this.amb, ws);
    if (mudou === 'vazia') {
      // sai da lista na hora; a partida fica guardada por SAIDA_MS e depois tudo some (o código fica livre)
      await this.atualizarSaguao(true);
      const agora = Date.now();
      await this.ctx.storage.put('vaziaDesde', agora);
      await this.ctx.storage.setAlarm(agora + SAIDA_MS + 500);
      this.noSaguao = undefined;
    } else if (mudou === 'sozinho') {
      const agora = Date.now();
      await this.ctx.storage.put('sozinhoDesde', agora);
      await this.ctx.storage.setAlarm(agora + SAIDA_MS + 1000);
    }
  }
}

/** O saguão: a lista de salas abertas (uma só instância, guardada no armazenamento dela). */
export class Saguao {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch(request) {
    const url = new URL(request.url), agora = Date.now();
    if (url.pathname === '/registrar') {
      const e = entradaValida(await request.json().catch(() => null), agora);
      if (e) await this.ctx.storage.put('e:' + e.codigo, e);
      return new Response('ok');
    }
    if (url.pathname === '/remover') {
      const { codigo } = (await request.json().catch(() => null)) || {};
      if (/^[A-Z0-9]{5}$/.test(codigo || '')) await this.ctx.storage.delete('e:' + codigo);
      return new Response('ok');
    }
    const todas = [...(await this.ctx.storage.list({ prefix: 'e:' })).values()];
    const lista = listar(todas, { modo: url.searchParams.get('modo') || '', agora });
    const vencidas = todas.filter(e => !lista.some(l => l.codigo === e.codigo) && agora - e.visto >= 12 * 60 * 1000);
    if (vencidas.length) await this.ctx.storage.delete(vencidas.map(e => 'e:' + e.codigo));
    return Response.json(lista);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('Letrada: servidor de salas no ar');
    // só o próprio jogo abre salas e lê o saguão (o navegador sempre manda a origem)
    const origens = String(env.ORIGENS || '').split(',').map(s => s.trim()).filter(Boolean);
    const origem = request.headers.get('Origin') || '';
    if (url.pathname === '/salas') {
      if (origens.length && !origens.includes(origem)) return new Response('origem não permitida', { status: 403 });
      const modo = ['coop', 'versus'].includes(url.searchParams.get('modo')) ? url.searchParams.get('modo') : '';
      const resposta = await env.SAGUAO.get(env.SAGUAO.idFromName('saguao')).fetch(`https://saguao/lista?modo=${modo}`);
      return new Response(resposta.body, { headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origem || '*', 'Cache-Control': 'no-store', Vary: 'Origin' } });
    }
    const pedido = lerPedido(url);
    if (!pedido) return new Response('não encontrado', { status: 404 });
    if (origens.length && !origens.includes(origem)) return new Response('origem não permitida', { status: 403 });
    if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('use WebSocket', { status: 426 });
    const sala = env.SALAS.get(env.SALAS.idFromName(pedido.codigo));
    return sala.fetch(request);
  },
};
