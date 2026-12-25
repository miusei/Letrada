/**
 * Letrada — servidor de salas online (Cloudflare Workers + Durable Objects).
 *
 * O Worker recebe /sala/CODIGO e manda a conexão para o Durable Object
 * daquela sala (um por código). As regras ficam em regras.js.
 * Usa a API de hibernação: a sala dorme entre uma mensagem e outra e só
 * gasta processamento quando alguém joga.
 * Também cuida do lembrete diário e das notificações de amizade e de respostas (Durable
 * Object `Lembretes`, src/lembretes.js e src/avisos.js) e conta o uso do dia para o painel
 * (src/uso.js), sem gravar a cada mensagem.
 *
 * Publicação e configuração: salas/LEIAME.md.
 */
import { abrir, mensagem, fechar, lerPedido, contaComoAtividade, verificar, definirPerfil, esperando, VERIFICAR_MS, SAIDA_MS } from './regras.js';
import { entradaValida, listar } from './saguao.js';
import { pedido as pedidoAoArbitro } from './arbitro.js';
import { agoraEmBrasilia, inscricaoValida, criarChaves, avisar, MAX_INSCRICOES, LOTE } from './lembretes.js';
import { somarUso, diaDeUso, USO_DIAS } from './uso.js';
import { Avisos, entregar, inscricaoValida as inscricaoComChaves, conteudoNovaPalavra } from './avisos.js';

/**
 * Notificações: pergunta ao Supabase, com a sessão de quem pediu e a chave pública, quem é a
 * pessoa ('conta') ou se o aviso é de verdade (pedido, amizade ou resposta recente entre os dois).
 * Devolve { de, para?, nome? } ou null. Nenhuma chave secreta: quem decide é o próprio Supabase.
 */
async function confirmarNoSupabase(env, token, tipo, alvo) {
  if (!env.SUPABASE_URL || !env.SUPABASE_CHAVE) return null;
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/confirmar_aviso`, {
      method: 'POST',
      headers: { apikey: env.SUPABASE_CHAVE, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo, alvo }),
    });
    if (!r.ok) return null;
    const c = await r.json();
    return c && !c.erro && c.de ? c : null;
  } catch (e) {
    return null;
  }
}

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
    const conexoes = ((await this.ctx.storage.get('conexoes')) || 0) + 1;
    if (novaSala) await this.ctx.storage.put({ criada: agora, ativa: agora, codigo: pedido.codigo, conexoes: 1, mensagens: 0 });
    else if (pedido.papel === 'anfitriao') await this.ctx.storage.put({ ativa: agora, conexoes });
    else await this.ctx.storage.put('conexoes', conexoes);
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
    if (this.mensagens === undefined) this.mensagens = (await this.ctx.storage.get('mensagens')) || 0;   // depois de hibernar
    this.mensagens++;
    if (texto.startsWith('{"_":"arbitro"')) {       // pedido do anfitrião ao árbitro (a palavra fica aqui)
      await this.arbitrar(ws, texto);
    } else {
      mensagem(this.amb, ws, texto);
    }
    // grava a atividade no máximo a cada 30 s (cada gravação conta no plano)
    if (contaComoAtividade(texto) && Date.now() - (this.gravouEm || 0) > 30000) {
      this.gravouEm = Date.now();
      await this.ctx.storage.put({ ativa: this.gravouEm, mensagens: this.mensagens });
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
    await this.contarUso(criada);
    await this.ctx.storage.deleteAll();        // sala vazia ou encerrada: o código fica livre de novo
    this.jogo = null;
    this.mensagens = undefined;
  }

  /** No fim da sala, um aviso só ao saguão com o que ela gastou (para o painel → Limites grátis). */
  async contarUso(criada) {
    if (!this.env.SAGUAO) return;
    const [conexoes, mensagens] = await Promise.all(['conexoes', 'mensagens'].map(k => this.ctx.storage.get(k)));
    const corpo = { salas: 1, conexoes: conexoes || 1, mensagens: Math.max(this.mensagens || 0, mensagens || 0), minutos: Math.round((Date.now() - (criada || Date.now())) / 60000) };
    try {
      await this.env.SAGUAO.get(this.env.SAGUAO.idFromName('saguao')).fetch('https://saguao/uso', { method: 'POST', body: JSON.stringify(corpo) });
    } catch (e) { /* contagem é só estimativa */ }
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

  /** Soma ao uso de hoje (guardado no máximo uma vez por minuto ou quando a sala avisa). */
  async contar(parcial, gravarJa = false) {
    const dia = diaDeUso();
    if (!this.uso || this.uso.dia !== dia) {
      if (this.uso) await this.ctx.storage.put('uso:' + this.uso.dia, this.uso);
      this.uso = (await this.ctx.storage.get('uso:' + dia)) || { dia };
    }
    somarUso(this.uso, parcial);
    if (gravarJa || Date.now() - (this.gravouUso || 0) > 60000) {
      this.gravouUso = Date.now();
      await this.ctx.storage.put('uso:' + dia, this.uso);
    }
  }

  async fetch(request) {
    const url = new URL(request.url), agora = Date.now();
    if (url.pathname === '/uso' && request.method === 'POST') {
      await this.contar((await request.json().catch(() => null)) || {}, true);
      return new Response('ok');
    }
    if (url.pathname === '/uso') {
      await this.contar({});
      const guardados = await this.ctx.storage.list({ prefix: 'uso:' });
      const dias = [...guardados.values()].sort((a, b) => (a.dia < b.dia ? 1 : -1));
      const velhos = dias.slice(USO_DIAS).map(d => 'uso:' + d.dia);
      if (velhos.length) await this.ctx.storage.delete(velhos);
      return Response.json(dias.slice(0, USO_DIAS).map(d => (d.dia === this.uso.dia ? this.uso : d)));
    }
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
    await this.contar({ listas: 1 });
    const todas = [...(await this.ctx.storage.list({ prefix: 'e:' })).values()];
    const lista = listar(todas, { modo: url.searchParams.get('modo') || '', agora });
    const vencidas = todas.filter(e => !lista.some(l => l.codigo === e.codigo) && agora - e.visto >= 12 * 60 * 1000);
    if (vencidas.length) await this.ctx.storage.delete(vencidas.map(e => 'e:' + e.codigo));
    return Response.json(lista);
  }
}

/**
 * Lembrete diário (inscrições no SQLite do Durable Object e o envio de hora em hora, em lotes) e as
 * notificações de amizade e de respostas (src/avisos.js). Os dois usam a mesma inscrição do navegador
 * e as mesmas chaves VAPID; um alarme só cuida dos dois.
 */
export class Lembretes {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.sql = ctx.storage.sql;
    this.sql.exec(`create table if not exists inscricoes (endpoint text primary key, hora integer not null,
      jogou integer not null default 0, enviado integer not null default 0, criado integer not null)`);
    this.sql.exec('create index if not exists inscricoes_hora on inscricoes (hora, enviado)');
    // "Nova Palavra do dia": quem quer o aviso à 00:00 (sem conta; o texto vai criptografado)
    this.sql.exec(`create table if not exists novas_dia (endpoint text primary key, p256dh text not null, auth text not null,
      enviado integer not null default 0, criado integer not null)`);
    this.avisos = new Avisos({
      sql: this.sql,
      confirmar: (token, tipo, alvo) => confirmarNoSupabase(env, token, tipo, alvo),
      entregar: async (conta, conteudo) => entregar(await this.chaves(), conta, conteudo),
      aoSumir: endpoint => this.esquecer(endpoint, false),
    });
  }

  /** Inscrição cancelada no navegador (404/410): apaga do lembrete, da Palavra nova e, se pedido, das notificações. */
  esquecer(endpoint, avisosTambem = true) {
    this.sql.exec('delete from inscricoes where endpoint = ?', endpoint);
    this.sql.exec('delete from novas_dia where endpoint = ?', endpoint);
    if (avisosTambem) this.avisos.sair({ endpoint });
  }

  /** Acorda o alarme até `quando` (ms), sem atrasar um que já esteja marcado antes. */
  async acordarAte(quando) {
    const marcado = await this.ctx.storage.getAlarm();
    if (!marcado || quando < marcado) await this.ctx.storage.setAlarm(quando);
  }

  /** Notificações (/aviso/inscrever, /aviso/sair, /aviso/avisar): a resposta ao jogo não diz se a outra pessoa tem notificações. */
  async aviso(acao, corpo, ip) {
    const r = acao === 'inscrever' ? await this.avisos.inscrever(corpo, ip)
      : acao === 'sair' ? this.avisos.sair(corpo)
        : await this.avisos.avisar(corpo, ip);
    if (r.quando) await this.acordarAte(r.quando);
    const status = { ok: 200, invalido: 400, recusado: 403, limite: 429, lotado: 503 }[r.status] || 400;
    return new Response(r.status, { status });
  }

  /** As chaves VAPID: nascem aqui no primeiro uso e nunca saem do armazenamento. */
  async chaves() {
    if (!this.ch) this.ch = await this.ctx.storage.get('chaves');
    if (!this.ch) {
      this.ch = await criarChaves();
      await this.ctx.storage.put('chaves', this.ch);
    }
    return this.ch;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/chave') return Response.json({ chave: (await this.chaves()).publica });
    if (url.pathname === '/uso') {
      const total = this.sql.exec('select count(*) as n from inscricoes').one().n;
      const novas = this.sql.exec('select count(*) as n from novas_dia').one().n;
      return Response.json({ inscricoes: total, enviados: (await this.ctx.storage.get('enviados')) || {}, avisos: { ...this.avisos.uso(), nova_palavra: novas } });
    }
    if (url.pathname === '/enviar') {
      await this.ctx.storage.put('rodada', agoraEmBrasilia());
      await this.ctx.storage.setAlarm(Date.now());
      return new Response('ok');
    }
    const corpo = (await request.json().catch(() => null)) || {};
    if (url.pathname.startsWith('/aviso/')) return this.aviso(url.pathname.slice('/aviso/'.length), corpo, request.headers.get('X-IP') || '');
    const hoje = agoraEmBrasilia().dia;
    if (url.pathname === '/inscrever') {
      const c = inscricaoValida(corpo);
      if (!c) return new Response('inscrição inválida', { status: 400 });
      const existe = this.sql.exec('select 1 from inscricoes where endpoint = ?', c.endpoint).toArray().length;
      if (!existe && this.sql.exec('select count(*) as n from inscricoes').one().n >= MAX_INSCRICOES) return new Response('lotado', { status: 503 });
      const jogou = Number(corpo.jogou) === hoje ? hoje : 0;
      this.sql.exec(`insert into inscricoes (endpoint, hora, jogou, criado) values (?, ?, ?, ?)
        on conflict (endpoint) do update set hora = excluded.hora, jogou = max(inscricoes.jogou, excluded.jogou)`, c.endpoint, c.hora, jogou, Date.now());
      return new Response('ok');
    }
    if (url.pathname === '/nova') {                     // liga ou desliga a "Nova Palavra do dia"
      if (corpo.liga === false) {
        this.sql.exec('delete from novas_dia where endpoint = ?', String(corpo.endpoint || ''));
        return new Response('ok');
      }
      const c = inscricaoComChaves(corpo);
      if (!c) return new Response('inscrição inválida', { status: 400 });
      const existe = this.sql.exec('select 1 from novas_dia where endpoint = ?', c.endpoint).toArray().length;
      if (!existe && this.sql.exec('select count(*) as n from novas_dia').one().n >= MAX_INSCRICOES) return new Response('lotado', { status: 503 });
      this.sql.exec(`insert into novas_dia (endpoint, p256dh, auth, enviado, criado) values (?, ?, ?, ?, ?)
        on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth`, c.endpoint, c.p256dh, c.auth, hoje, Date.now());
      return new Response('ok');
    }
    if (url.pathname === '/remover' && typeof corpo.endpoint === 'string') {
      this.sql.exec('delete from inscricoes where endpoint = ?', corpo.endpoint);
      return new Response('ok');
    }
    if (url.pathname === '/jogou' && typeof corpo.endpoint === 'string' && Number(corpo.dia) === hoje) {
      this.sql.exec('update inscricoes set jogou = ? where endpoint = ? and jogou < ?', hoje, corpo.endpoint, hoje);
      return new Response('ok');
    }
    return new Response('pedido inválido', { status: 400 });
  }

  /** O alarme: notificações que venceram e, na rodada do lembrete, um lote de quem ainda não jogou. */
  async alarm() {
    const proximoAviso = await this.avisos.processar();
    const maisNovas = await this.novaPalavraLote();
    const maisLembretes = await this.lembrarLote(maisNovas);
    const quando = Math.min(maisLembretes || maisNovas ? Date.now() + 1000 : Infinity, proximoAviso || Infinity);
    if (quando !== Infinity) await this.ctx.storage.setAlarm(quando);
  }

  /** Na rodada da 00:00 de Brasília: um lote da "Nova Palavra do dia". Devolve true se ainda falta gente. */
  async novaPalavraLote() {
    const rodada = await this.ctx.storage.get('rodada');
    if (!rodada || rodada.hora !== 0) return false;
    const lote = this.sql.exec('select endpoint, p256dh, auth from novas_dia where enviado < ? limit ?', rodada.dia, LOTE).toArray();
    if (!lote.length) return false;
    const chaves = await this.chaves();
    const resultados = await Promise.all(lote.map(l => entregar(chaves, l, conteudoNovaPalavra(rodada.dia))));
    lote.forEach((l, i) => {
      if (resultados[i] === 'sumiu') this.esquecer(l.endpoint);
      else this.sql.exec('update novas_dia set enviado = ? where endpoint = ?', rodada.dia, l.endpoint);   // falhou: só amanhã
    });
    return lote.length === LOTE;
  }

  /**
   * Avisa um lote de quem escolheu esta hora e ainda não jogou hoje. Devolve true se ainda falta gente.
   * @param {boolean} [continua] a Palavra nova ainda tem lotes: a rodada não termina aqui
   */
  async lembrarLote(continua = false) {
    const rodada = await this.ctx.storage.get('rodada');
    if (!rodada) return false;
    const lote = this.sql.exec('select endpoint from inscricoes where hora = ? and enviado < ? and jogou < ? limit ?',
      rodada.hora, rodada.dia, rodada.dia, LOTE).toArray();
    if (lote.length) {
      const chaves = await this.chaves();
      const resultados = await Promise.all(lote.map(l => avisar(chaves, l.endpoint)));
      let ok = 0;
      lote.forEach((l, i) => {
        if (resultados[i] === 'sumiu') this.esquecer(l.endpoint);   // a inscrição morreu para as notificações também
        else this.sql.exec('update inscricoes set enviado = ? where endpoint = ?', rodada.dia, l.endpoint);   // falhou: tenta amanhã
        if (resultados[i] === 'ok') ok++;
      });
      const enviados = (await this.ctx.storage.get('enviados')) || {};
      enviados[rodada.dia] = (enviados[rodada.dia] || 0) + ok;
      for (const d of Object.keys(enviados)) if (+d < rodada.dia - 13) delete enviados[d];
      await this.ctx.storage.put('enviados', enviados);
    }
    if (lote.length === LOTE) return true;
    if (!continua) await this.ctx.storage.delete('rodada');
    return false;
  }
}

/** Resposta com a liberação para o próprio jogo ler (CORS). */
const paraOJogo = (resposta, origem) => {
  const r = new Response(resposta.body, resposta);
  r.headers.set('Access-Control-Allow-Origin', origem || '*');
  r.headers.set('Cache-Control', 'no-store');
  r.headers.set('Vary', 'Origin');
  return r;
};

export default {
  /** De hora em hora (wrangler.toml → triggers): o lembrete de quem escolheu esta hora. */
  async scheduled(evento, env, ctx) {
    ctx.waitUntil(env.LEMBRETES.get(env.LEMBRETES.idFromName('lembretes')).fetch('https://lembretes/enviar'));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('Letrada: servidor de salas no ar');
    // só o próprio jogo abre salas e lê o saguão (o navegador sempre manda a origem)
    const origens = String(env.ORIGENS || '').split(',').map(s => s.trim()).filter(Boolean);
    const origem = request.headers.get('Origin') || '';
    if (url.pathname.startsWith('/aviso/')) {
      if (origens.length && !origens.includes(origem)) return new Response('origem não permitida', { status: 403 });
      const acao = url.pathname.slice('/aviso/'.length);
      if (!['inscrever', 'sair', 'avisar'].includes(acao)) return new Response('não encontrado', { status: 404 });
      if (request.method !== 'POST') return new Response('use POST', { status: 405 });
      const corpo = (await request.text()).slice(0, 8000);      // a sessão do Supabase vai junto
      const lembretes = env.LEMBRETES.get(env.LEMBRETES.idFromName('lembretes'));
      const ip = request.headers.get('CF-Connecting-IP') || '';
      return paraOJogo(await lembretes.fetch(`https://lembretes/aviso/${acao}`, { method: 'POST', body: corpo, headers: { 'X-IP': ip } }), origem);
    }
    if (url.pathname.startsWith('/lembrete/') || url.pathname === '/uso') {
      if (origens.length && !origens.includes(origem)) return new Response('origem não permitida', { status: 403 });
      const lembretes = env.LEMBRETES.get(env.LEMBRETES.idFromName('lembretes'));
      if (url.pathname === '/uso') {
        const [salas, avisos] = await Promise.all([
          env.SAGUAO.get(env.SAGUAO.idFromName('saguao')).fetch('https://saguao/uso').then(r => r.json()),
          lembretes.fetch('https://lembretes/uso').then(r => r.json()),
        ]);
        return paraOJogo(Response.json({ dias: salas, lembretes: avisos }), origem);
      }
      const acao = url.pathname.slice('/lembrete/'.length);
      if (!['chave', 'inscrever', 'remover', 'jogou', 'nova'].includes(acao)) return new Response('não encontrado', { status: 404 });
      if (acao !== 'chave' && request.method !== 'POST') return new Response('use POST', { status: 405 });
      const corpo = acao === 'chave' ? undefined : (await request.text()).slice(0, 2000);
      return paraOJogo(await lembretes.fetch(`https://lembretes/${acao}`, { method: corpo ? 'POST' : 'GET', body: corpo }), origem);
    }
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
