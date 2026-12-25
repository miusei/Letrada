/**
 * Servidor de salas local, só para os testes: as mesmas regras do servidor
 * da Cloudflare (src/regras.js) atrás de um WebSocket feito à mão, sem
 * nenhum pacote (o ambiente de testes não instala nada).
 * Uso: node salas/teste/servidor-local.mjs PORTA [INATIVIDADE_MS]
 * Com INATIVIDADE_MS, a sala confere a inatividade a cada 200 ms com esse limite
 * (no servidor de verdade: 10 min, conferido de minuto em minuto).
 */
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { abrir, mensagem, fechar, lerPedido, contaComoAtividade, verificar, definirPerfil, esperando, INATIVIDADE_MS } from '../src/regras.js';
import { entradaValida, listar } from '../src/saguao.js';
import { pedido as pedidoAoArbitro } from '../src/arbitro.js';
import { agoraEmBrasilia, inscricaoValida, criarChaves } from '../src/lembretes.js';
import { somarUso, diaDeUso } from '../src/uso.js';
import { Avisos, LIMITES, inscricaoValida as inscricaoComChaves, conteudoNovaPalavra } from '../src/avisos.js';
import { bancoNaMemoria } from './sqlite.mjs';

const jogos = new Map();     // código → partida guardada pelo árbitro

const salas = new Map();     // código → Set de clientes
const relogios = new Map();  // código → { criada, ativa }
const inatividade = Number(process.argv[3] || 0);
const publicas = new Map();  // código → { modo, info } das salas abertas
const saguao = new Map();    // código → entrada da lista
const inscricoes = new Map(); // lembrete diário: endpoint → { hora, jogou }
const novas = new Set();      // "Nova Palavra do dia": endpoints ligados
const uso = { dia: diaDeUso() };
const chaves = await criarChaves();

/** Lembrete diário: as mesmas validações do Durable Object Lembretes (sem enviar nada). */
function lembrete(acao, corpo) {
  const hoje = agoraEmBrasilia().dia;
  if (acao === 'chave') return { chave: chaves.publica };
  if (acao === 'inscrever') {
    const c = inscricaoValida(corpo);
    if (!c) return null;
    const antes = inscricoes.get(c.endpoint);
    inscricoes.set(c.endpoint, { hora: c.hora, jogou: Math.max(antes ? antes.jogou : 0, Number(corpo.jogou) === hoje ? hoje : 0) });
    return 'ok';
  }
  if (acao === 'remover') { inscricoes.delete(corpo.endpoint); return 'ok'; }
  if (acao === 'nova') {
    if (corpo.liga === false) { novas.delete(corpo.endpoint); return 'ok'; }
    const c = inscricaoComChaves(corpo);
    if (!c) return null;
    novas.add(c.endpoint);
    return 'ok';
  }
  if (acao === 'jogou' && inscricoes.has(corpo.endpoint) && Number(corpo.dia) === hoje) { inscricoes.get(corpo.endpoint).jogou = hoje; return 'ok'; }
  return null;
}

/**
 * Notificações de amizade e de respostas: a mesma classe do servidor de verdade (src/avisos.js), com
 * um SQLite na memória. A sessão de mentira dos testes ("teste:Nome:CODIGO") vale como conta conferida
 * e confirma qualquer aviso; o que seria enviado fica guardado (GET /teste/avisos), com o texto aberto.
 * O relógio das notificações pode ser adiantado (POST /teste/relogio {ms}) para o silêncio e o agrupamento.
 */
const relogioAvisos = { desvio: 0 };
const entregues = [];
const sumidos = new Set();                              // endpoints que o "serviço de avisos" diz que sumiram
const avisos = new Avisos({
  sql: bancoNaMemoria(),
  agora: () => Date.now() + relogioAvisos.desvio,
  confirmar: async (token, tipo, alvo, para) => {
    const [marca, nome, codigo] = String(token).split(':');
    if (marca !== 'teste' || !codigo) return null;
    return tipo === 'conta' ? { de: codigo } : { de: codigo, nome, para: tipo === 'resposta' ? para : alvo };
  },
  entregar: async (conta, conteudo) => {
    if (sumidos.has(conta.endpoint)) return 'sumiu';
    entregues.push({ endpoint: conta.endpoint, ...conteudo, em: Date.now() + relogioAvisos.desvio });
    return 'ok';
  },
  aoSumir: endpoint => { inscricoes.delete(endpoint); novas.delete(endpoint); },
  limites: { ip: [LIMITES.ip[0] * 20, LIMITES.ip[1]], conta: LIMITES.conta },   // todos os testes vêm do mesmo endereço
});
setInterval(() => avisos.processar().catch(() => {}), 100).unref();   // o alarme do Durable Object

/** O mesmo que a sala faz no servidor de verdade: entra na lista esperando, sai cheia ou fechada. */
function atualizarSaguao(codigo, fechando = false) {
  const publica = publicas.get(codigo);
  if (!publica) return;
  const perfil = fechando ? null : esperando(ambiente(codigo));
  if (!perfil) { saguao.delete(codigo); if (fechando) publicas.delete(codigo); return; }
  const e = entradaValida({ codigo, modo: publica.modo, nome: perfil.nome, info: publica.info, desde: relogios.get(codigo)?.criada }, Date.now());
  if (e) saguao.set(codigo, e);
}

function ambiente(codigo) {
  const lista = salas.get(codigo) || salas.set(codigo, new Set()).get(codigo);
  return {
    sockets: () => [...lista].filter(c => c.aberto),
    info: c => c.info,
    marcar: (c, info) => { c.info = info; },
    enviar: (c, obj) => c.enviar(JSON.stringify(obj)),
    fechar: (c, codigo2) => c.fechar(codigo2),
  };
}

/** Um quadro WebSocket do servidor (sem máscara). */
function quadro(opcode, dados) {
  const n = dados.length;
  const cab = n < 126 ? Buffer.from([0x80 | opcode, n])
    : n < 65536 ? Buffer.from([0x80 | opcode, 126, n >> 8, n & 255])
      : Buffer.concat([Buffer.from([0x80 | opcode, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b; })()]);
  return Buffer.concat([cab, dados]);
}

const servidor = createServer((req, res) => {
  const url = new URL(req.url, 'http://local');
  // só no servidor local: os testes consultam a palavra sorteada pelo árbitro (para poder acertar)
  if (url.pathname === '/teste/resposta') {
    const jogo = jogos.get(url.searchParams.get('codigo'));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(jogo ? jogo.respostas.map(r => r.n) : []));
    return;
  }
  if (url.pathname === '/teste/lembretes') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(Object.fromEntries(inscricoes)));
    return;
  }
  if (url.pathname === '/teste/avisos') {
    let corpo = '';
    req.on('data', p => { corpo += p; });
    req.on('end', () => {
      if (req.method === 'POST') {             // { desvio?, sumiu? }: adianta o relógio ou faz um aparelho "sumir"
        const d = JSON.parse(corpo || '{}');
        if (typeof d.desvio === 'number') relogioAvisos.desvio = d.desvio;
        if (d.sumiu) sumidos.add(d.sumiu);
        if (d.meiaNoite) novas.forEach(endpoint => entregues.push({ endpoint, ...conteudoNovaPalavra(agoraEmBrasilia().dia) }));   // a rodada da 00:00
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ entregues, agora: Date.now() + relogioAvisos.desvio, novas: [...novas],
        contas: avisos.linhas('select endpoint, codigo, tipos from avisos_contas'), fila: avisos.linhas('select * from avisos_fila') }));
    });
    return;
  }
  if (url.pathname.startsWith('/aviso/')) {
    let corpo = '';
    req.on('data', p => { corpo += p; });
    req.on('end', async () => {
      let dados = {};
      try { dados = JSON.parse(corpo || '{}'); } catch (e) { /* inválido */ }
      const acao = url.pathname.slice('/aviso/'.length);
      const r = acao === 'inscrever' ? await avisos.inscrever(dados, 'local') : acao === 'sair' ? avisos.sair(dados)
        : acao === 'avisar' ? await avisos.avisar(dados, 'local') : { status: 'invalido' };
      const status = { ok: 200, invalido: 400, recusado: 403, limite: 429, lotado: 503 }[r.status] || 400;
      res.writeHead(status, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
      res.end(r.status);
    });
    return;
  }
  if (url.pathname.startsWith('/lembrete/')) {
    let corpo = '';
    req.on('data', p => { corpo += p; });
    req.on('end', () => {
      let dados = {};
      try { dados = JSON.parse(corpo || '{}'); } catch (e) { /* inválido */ }
      const r = lembrete(url.pathname.slice('/lembrete/'.length), dados);
      res.writeHead(r ? 200 : 400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(typeof r === 'string' ? r : JSON.stringify(r));
    });
    return;
  }
  if (url.pathname === '/uso') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ dias: [uso], lembretes: { inscricoes: inscricoes.size, enviados: {} } }));
    return;
  }
  if (url.pathname === '/salas') {
    somarUso(uso, { listas: 1 });
    const modo = ['coop', 'versus'].includes(url.searchParams.get('modo')) ? url.searchParams.get('modo') : '';
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify(listar([...saguao.values()], { modo, agora: Date.now() })));
    return;
  }
  res.writeHead(200);
  res.end('servidor de salas local');
});
servidor.on('upgrade', (req, socket) => {
  const pedido = lerPedido(new URL(req.url, 'http://local'));
  if (!pedido) { socket.end('HTTP/1.1 404 Not Found\r\n\r\n'); return; }
  const aceite = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${aceite}\r\n\r\n`);
  socket.setNoDelay(true);
  const amb = ambiente(pedido.codigo);
  const cliente = {
    aberto: true, info: null,
    enviar: texto => { if (cliente.aberto) socket.write(quadro(1, Buffer.from(texto))); },
    fechar: codigo => {
      if (!cliente.aberto) return;
      const b = Buffer.alloc(2); b.writeUInt16BE(codigo || 1000);
      socket.write(quadro(8, b));
      sair();
      setTimeout(() => socket.destroy(), 50);
    },
  };
  let saiu = false;
  const sair = () => {
    if (saiu) return;
    saiu = true;
    cliente.aberto = false;
    const mudou = fechar(amb, cliente);
    salas.get(pedido.codigo)?.delete(cliente);
    if (mudou === 'vazia') {
      // como no servidor de verdade: sai da lista na hora e a partida fica guardada por 1 minuto
      atualizarSaguao(pedido.codigo, true);
      somarUso(uso, { salas: 1, conexoes: 2 });
      setTimeout(() => { if (!salas.get(pedido.codigo)?.size) { relogios.delete(pedido.codigo); jogos.delete(pedido.codigo); } }, 60000);
    }
    else if (mudou === 'sozinho' && relogios.has(pedido.codigo)) relogios.get(pedido.codigo).sozinhoDesde = Date.now();
  };
  salas.get(pedido.codigo).add(cliente);
  const mudou = abrir(amb, cliente, pedido);
  const agora = Date.now();
  if (salas.get(pedido.codigo).size === 1 || !relogios.has(pedido.codigo)) relogios.set(pedido.codigo, { criada: agora, ativa: agora });
  if (mudou === 'convidado-entrou') { delete relogios.get(pedido.codigo).sozinhoDesde; atualizarSaguao(pedido.codigo); }
  if (pedido.papel === 'anfitriao' && pedido.publica) publicas.set(pedido.codigo, { modo: pedido.publica, info: pedido.info });

  let resto = Buffer.alloc(0), partes = [];
  socket.on('data', pedaco => {
    resto = Buffer.concat([resto, pedaco]);
    for (;;) {
      if (resto.length < 2) return;
      const fin = resto[0] & 0x80, opcode = resto[0] & 15, mascara = resto[1] & 0x80;
      let n = resto[1] & 127, pos = 2;
      if (n === 126) { if (resto.length < 4) return; n = resto.readUInt16BE(2); pos = 4; }
      else if (n === 127) { if (resto.length < 10) return; n = Number(resto.readBigUInt64BE(2)); pos = 10; }
      const chave = mascara ? resto.subarray(pos, pos + 4) : null;
      if (mascara) pos += 4;
      if (resto.length < pos + n) return;
      const dados = Buffer.from(resto.subarray(pos, pos + n));
      if (chave) for (let i = 0; i < n; i++) dados[i] ^= chave[i & 3];
      resto = resto.subarray(pos + n);
      if (opcode === 8) { cliente.fechar(1000); return; }
      if (opcode === 9) { socket.write(quadro(10, dados)); continue; }
      if (opcode === 1 || opcode === 0) {
        partes.push(dados);
        if (fin) {
          const texto = Buffer.concat(partes).toString('utf8');
          partes = [];
          if (!cliente.aberto) continue;
          // conta de mentira dos testes: o token "teste:Nome:CODIGO" vale como conta conferida
          if (texto.startsWith('{"_":"conta"')) {
            const [marca, nome, codigo] = String(JSON.parse(texto).token || '').split(':');
            if (marca === 'teste') definirPerfil(amb, cliente, { nome, codigo });
            atualizarSaguao(pedido.codigo);
            continue;
          }
          if (texto.startsWith('{"_":"arbitro"')) {
            if (cliente.info?.papel !== 'anfitriao') continue;
            const { resposta, jogo } = pedidoAoArbitro(JSON.parse(texto), jogos.get(pedido.codigo) || null);
            if (jogo !== undefined) jogos.set(pedido.codigo, jogo);
            cliente.enviar(JSON.stringify(resposta));
          } else {
            mensagem(amb, cliente, texto);
          }
          if (contaComoAtividade(texto)) relogios.get(pedido.codigo).ativa = Date.now();
        }
      }
    }
  });
  socket.on('close', sair);
  socket.on('error', sair);
});

// inatividade: o tempo "ativa" é recuado para simular o limite curto com as mesmas regras
if (inatividade) {
  setInterval(() => {
    for (const [codigo, relogio] of relogios) {
      const agora = Date.now();
      const atraso = INATIVIDADE_MS - inatividade;
      if (!verificar(ambiente(codigo), { agora, criada: relogio.criada, ativa: relogio.ativa - atraso, sozinhoDesde: relogio.sozinhoDesde })) {
        atualizarSaguao(codigo, true);
        relogios.delete(codigo);
      }
    }
  }, 200);
}

servidor.listen(Number(process.argv[2] || 8788), '127.0.0.1', () => console.log('pronto'));
