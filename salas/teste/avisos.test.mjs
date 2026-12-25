/**
 * Testes das notificações de amizade e de respostas (src/avisos.js), sem rede: o relógio,
 * a conferência no Supabase e o serviço de avisos são de mentira; o banco é um SQLite na
 * memória (a mesma cara do dos Durable Objects). Rodar: node salas/teste/avisos.test.mjs
 */
import assert from 'node:assert/strict';
import {
  Avisos, cifrar, entregar, textoDoAviso, textoDoConvite, nomeLimpo, codigoValido, inscricaoValida, emSilencio, fimDoSilencio,
  GRUPO_MS, MAX_POR_DIA, MAX_APARELHOS, NOME_MAX, CONVITE_VIDA_S, CONVITE_REPETE_MS,
} from '../src/avisos.js';
import { criarChaves } from '../src/lembretes.js';
import { bancoNaMemoria } from './sqlite.mjs';

const b64 = bytes => Buffer.from(bytes).toString('base64url');
const deB64 = texto => new Uint8Array(Buffer.from(texto, 'base64url'));
const utf8 = texto => new TextEncoder().encode(texto);
const brasilia = texto => Date.parse(texto + '-03:00');

async function hkdf(sal, ikm, info, bytes) {
  const chave = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, chave, bytes * 8));
}

/** O lado do navegador: abre o aviso com a chave privada da inscrição. */
async function decifrar(corpo, privada, publica, auth) {
  const sal = corpo.slice(0, 16), tamanho = corpo[20], doServidor = corpo.slice(21, 21 + tamanho), cifrado = corpo.slice(21 + tamanho);
  assert.equal(new DataView(corpo.buffer, corpo.byteOffset).getUint32(16), 4096, 'tamanho do registro');
  const chave = await crypto.subtle.importKey('raw', doServidor, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: chave }, privada, 256));
  const info = new Uint8Array([...utf8('WebPush: info\u0000'), ...publica, ...doServidor]);
  const ikm = await hkdf(auth, comum, info, 32);
  const cek = await hkdf(sal, ikm, utf8('Content-Encoding: aes128gcm\u0000'), 16);
  const nonce = await hkdf(sal, ikm, utf8('Content-Encoding: nonce\u0000'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const claro = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, aes, cifrado));
  assert.equal(claro.at(-1), 2, 'delimitador do último registro');
  return new TextDecoder().decode(claro.slice(0, -1));
}

async function parDe(privada, publica) {
  const p = deB64(publica);
  const jwk = { kty: 'EC', crv: 'P-256', d: privada, x: b64(p.slice(1, 33)), y: b64(p.slice(33, 65)) };
  return {
    privateKey: await crypto.subtle.importKey('jwk', jwk, { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']),
    publicKey: await crypto.subtle.importKey('raw', p, { name: 'ECDH', namedCurve: 'P-256' }, true, []),
  };
}

// ----- criptografia: o exemplo da RFC 8291 (apêndice A), byte a byte -----
{
  const local = await parDe('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
  const corpo = await cifrar('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    'BTBZMqHH6r4Tts7J_aSIgg', { local, sal: deB64('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(b64(corpo), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    'igual ao exemplo da RFC 8291');
}

// ----- entregar: VAPID, cabeçalhos e o conteúdo que o navegador abre -----
const aparelho = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const publicaDoAparelho = new Uint8Array(await crypto.subtle.exportKey('raw', aparelho.publicKey));
const segredo = crypto.getRandomValues(new Uint8Array(16));
const chaves = await criarChaves();
{
  const conta = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: b64(publicaDoAparelho), auth: b64(segredo) };
  let pedido;
  const r = await entregar(chaves, conta, { titulo: 'Pedido de amizade', texto: 'Ana quer ser seu amigo.', tag: 'pedido', abrir: 'pedidos' },
    async (url, opcoes) => { pedido = { url, ...opcoes }; return { ok: true, status: 201 }; });
  assert.equal(r, 'ok');
  assert.equal(pedido.url, conta.endpoint);
  assert.equal(pedido.headers['Content-Encoding'], 'aes128gcm');
  assert.equal(pedido.headers.Topic, 'pedido', 'Topic: o serviço troca o aviso ainda não entregue do mesmo tipo');
  assert.match(pedido.headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/);
  const claro = JSON.parse(await decifrar(pedido.body, aparelho.privateKey, publicaDoAparelho, segredo));
  assert.deepEqual(claro, { titulo: 'Pedido de amizade', texto: 'Ana quer ser seu amigo.', tag: 'pedido', abrir: 'pedidos' }, 'o navegador abre o texto');
  assert.ok(!new TextDecoder().decode(pedido.body).includes('Ana'), 'o serviço de avisos não lê o apelido');
  assert.equal(await entregar(chaves, conta, { tag: 'pedido' }, async () => ({ ok: false, status: 410 })), 'sumiu');
  assert.equal(await entregar(chaves, conta, { tag: 'pedido' }, async () => ({ ok: false, status: 404 })), 'sumiu');
  assert.equal(await entregar(chaves, conta, { tag: 'pedido' }, async () => ({ ok: false, status: 500 })), 'falhou');
  assert.equal(await entregar(chaves, conta, { tag: 'pedido' }, async () => { throw new Error('rede'); }), 'falhou');
  assert.deepEqual([pedido.headers.TTL, pedido.headers.Urgency], ['43200', 'normal'], 'amizade: espera até 12 horas no serviço de avisos');
  await entregar(chaves, conta, textoDoConvite('Ana'), async (url, opcoes) => { pedido = { url, ...opcoes }; return { ok: true, status: 201 }; });
  assert.deepEqual([pedido.headers.TTL, pedido.headers.Urgency, pedido.headers.Topic], [String(CONVITE_VIDA_S), 'high', 'convite'],
    'convite: urgente e só enquanto vale (celular desligado não recebe convite velho)');
}

// ----- regras puras -----
assert.equal(nomeLimpo('<b>Ana</b>'), 'bAna/b', 'sem HTML');
assert.equal(nomeLimpo('  Ana \n\t Maria\u0000 '), 'Ana Maria', 'numa linha, sem controle');
assert.equal([...nomeLimpo('A'.repeat(40))].length, NOME_MAX, 'apelido cortado');
assert.ok(nomeLimpo('A'.repeat(40)).endsWith('…'));
assert.equal(nomeLimpo(''), 'Alguém');
assert.equal(codigoValido('#7k3q9p'), '7K3Q9P');
assert.equal(codigoValido('x'), null);
assert.equal(inscricaoValida({ endpoint: 'https://exemplo.com/x', chaves: { p256dh: b64(publicaDoAparelho), auth: b64(segredo) }, tipos: { pedido: 1 } }), null, 'só serviços de aviso');
assert.equal(inscricaoValida({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', chaves: { p256dh: 'abc', auth: b64(segredo) } }), null, 'chave do aparelho inválida');
assert.equal(inscricaoValida({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', chaves: { p256dh: b64(publicaDoAparelho), auth: b64(segredo) }, tipos: { pedido: true, resposta: 1, outro: 1 } }).tipos, 5);
assert.ok(emSilencio(brasilia('2026-12-25T22:00:00')) && emSilencio(brasilia('2026-12-26T07:59:00')) && !emSilencio(brasilia('2026-12-26T08:00:00')) && !emSilencio(brasilia('2026-12-25T21:59:00')));
assert.equal(fimDoSilencio(brasilia('2026-12-25T23:10:00')), brasilia('2026-12-26T08:00:00'), 'de noite: 8h do dia seguinte');
assert.equal(fimDoSilencio(brasilia('2026-12-26T03:00:00')), brasilia('2026-12-26T08:00:00'), 'de madrugada: 8h do mesmo dia');
assert.deepEqual(textoDoAviso([{ tipo: 'pedido', n: 1, nome: 'Ana' }]), { titulo: 'Pedido de amizade', texto: 'Ana quer ser seu amigo.', tag: 'pedido', abrir: 'pedidos' });
assert.equal(textoDoAviso([{ tipo: 'pedido', n: 3, nome: 'Ana' }]).titulo, '3 pedidos de amizade');
assert.equal(textoDoAviso([{ tipo: 'pedido', n: 2, nome: 'Ana' }]).texto, 'Ana e mais 1 pessoa querem ser seus amigos.');
assert.deepEqual(textoDoAviso([{ tipo: 'aceito', n: 1, nome: 'Bia' }]), { titulo: 'Pedido aceito', texto: 'Bia aceitou seu pedido de amizade.', tag: 'aceito', abrir: 'pedidos' });
assert.equal(textoDoAviso([{ tipo: 'resposta', n: 1, nome: '' }]).abrir, 'resposta');
assert.deepEqual(textoDoAviso([{ tipo: 'resposta', n: 1 }, { tipo: 'pedido', n: 2, nome: 'Ana' }, { tipo: 'aceito', n: 1, nome: 'Bia' }]),
  { titulo: 'Letrada', texto: 'Você tem 2 pedidos de amizade, 1 pedido aceito e 1 resposta da equipe.', tag: 'resumo', abrir: 'pedidos' });

// ----- inscrições, conferência, fila, silêncio, agrupamento e limite -----
function montar(inicio = brasilia('2026-12-25T15:00:00')) {
  const relogio = { agora: inicio };
  const enviados = [], sumidos = [], conferidos = [];
  const respostas = new Map();          // endpoint → 'ok' | 'sumiu' | 'falhou'
  // conferência de mentira: "sessao:CODIGO:Nome" é a sessão daquele jogador; "aceita" diz se o Supabase confirma
  const supabase = { aceita: true, resposta: 'QQQ222' };
  const avisos = new Avisos({
    sql: bancoNaMemoria(), agora: () => relogio.agora,
    confirmar: async (token, tipo, alvo) => {
      conferidos.push({ token, tipo, alvo });
      const [marca, de, nome] = token.split(':');
      if (marca !== 'sessao') return null;
      if (tipo === 'conta') return { de };
      if (!supabase.aceita) return null;
      return { de, nome, para: tipo === 'resposta' ? supabase.resposta : alvo.toUpperCase() };
    },
    entregar: async (conta, conteudo) => { enviados.push({ endpoint: conta.endpoint, ...conteudo, em: relogio.agora }); return respostas.get(conta.endpoint) || 'ok'; },
    aoSumir: endpoint => sumidos.push(endpoint),
    limites: { ip: [1000, 60000], conta: [1000, 3600000] },
  });
  return { avisos, relogio, enviados, sumidos, conferidos, respostas, supabase };
}
const chavesDoAparelho = { p256dh: b64(publicaDoAparelho), auth: b64(segredo) };
const inscricao = (n, tipos, token) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/aparelho${n}`, chaves: chavesDoAparelho, tipos, token });
const todos = { pedido: true, aceito: true, resposta: true };

{
  const { avisos, relogio, enviados, conferidos, supabase } = montar();
  assert.equal((await avisos.inscrever(inscricao(1, todos, 'inventado'), 'ip')).status, 'recusado', 'sem sessão válida, nada');
  assert.equal((await avisos.inscrever(inscricao(1, todos, 'sessao:BBB222:Bia'), 'ip')).codigo, 'BBB222', 'inscrição ligada à conta conferida');

  // quem não ligou: nem pergunta ao Supabase
  conferidos.length = 0;
  assert.equal((await avisos.avisar({ tipo: 'pedido', alvo: 'ZZZ999', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'sem_inscricao');
  assert.equal(conferidos.length, 0, 'sem inscrição, o Supabase não é chamado');

  // sem confirmação, nada sai (pedido inventado, sessão falsa, ou o Supabase diz que é para outra pessoa)
  supabase.aceita = false;
  assert.equal((await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'nao_confirmado');
  supabase.aceita = true;
  assert.equal((await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'falsa' }, 'ip')).motivo, 'nao_confirmado');
  assert.equal((await avisos.avisar({ tipo: 'resposta', alvo: '7', para: 'BBB222', token: 'sessao:EQP111:Equipe' }, 'ip')).motivo, 'nao_confirmado', 'resposta de outra pessoa');
  assert.equal(enviados.length, 0);
  assert.equal((await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222' }, 'ip')).status, 'invalido', 'sem sessão');
  assert.equal((await avisos.avisar({ tipo: 'ranking', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).status, 'invalido', 'só os tipos conhecidos');

  // pedido de verdade: sai na hora, com o apelido limpo e cortado
  assert.equal((await avisos.avisar({ tipo: 'pedido', alvo: '#bbb222', token: 'sessao:AAA111:<i>Ana</i>' }, 'ip')).motivo, 'enviado');
  assert.deepEqual(enviados.map(e => [e.titulo, e.texto, e.tag, e.abrir]), [['Pedido de amizade', 'iAna/i quer ser seu amigo.', 'pedido', 'pedidos']]);
  assert.equal((await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'repetido', 'o mesmo pedido não avisa de novo');

  // mais dois pedidos em seguida: esperam o agrupamento e saem juntos, contando o primeiro (a tag substitui)
  relogio.agora += 30000;
  const r2 = await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:CCC333:Caio' }, 'ip');
  assert.equal(r2.motivo, 'guardado');
  assert.equal(r2.quando, enviados[0].em + GRUPO_MS, 'sai no fim da janela de agrupamento');
  relogio.agora += 30000;
  await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:DDD444:Duda' }, 'ip');
  assert.equal(await avisos.processar(), r2.quando, 'o alarme fica para o fim da janela');
  assert.equal(enviados.length, 1, 'nada antes da hora');
  relogio.agora = r2.quando;
  assert.equal(await avisos.processar(), null, 'fila vazia');
  assert.deepEqual([enviados[1].titulo, enviados[1].texto], ['3 pedidos de amizade', 'Duda e mais 2 pessoas querem ser seus amigos.']);

  // limite por dia: o terceiro aviso do dia sai, o quarto não
  relogio.agora += GRUPO_MS + 1;
  supabase.resposta = 'BBB222';
  await avisos.avisar({ tipo: 'resposta', alvo: '7', para: 'BBB222', token: 'sessao:EQP111:Equipe' }, 'ip');
  assert.equal(enviados.at(-1).tag, 'resposta');
  assert.equal(enviados.at(-1).abrir, 'resposta');
  assert.equal(enviados.length, MAX_POR_DIA);
  relogio.agora += GRUPO_MS + 1;
  await avisos.avisar({ tipo: 'aceito', alvo: 'BBB222', token: 'sessao:FFF666:Fê' }, 'ip');
  assert.equal(enviados.length, MAX_POR_DIA, `no máximo ${MAX_POR_DIA} por dia`);
}

{
  // o relógio anda entre duas leituras do mesmo pedido (máquina lenta): o que é para sair na hora sai na
  // resposta, sem ficar na fila esperando o alarme (e sem se juntar ao pedido seguinte)
  const { avisos, relogio, enviados, respostas, sumidos } = montar();
  await avisos.inscrever(inscricao(1, todos, 'sessao:BBB222:Bia'), 'ip');
  let tique = relogio.agora;
  avisos.agora = () => ++tique;
  assert.equal((await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'enviado');
  assert.deepEqual(enviados.map(e => e.texto), ['Ana quer ser seu amigo.']);
  respostas.set(inscricao(1).endpoint, 'sumiu');
  assert.equal((await avisos.avisar({ tipo: 'aceito', alvo: 'BBB222', token: 'sessao:CCC333:Caio' }, 'ip')).motivo, 'enviado');
  assert.deepEqual(sumidos, [inscricao(1).endpoint], 'o aparelho sumido é apagado já neste pedido');
}

{
  // silêncio: das 22h às 8h fica guardado e sai às 8h, numa notificação só (resumo dos tipos)
  const { avisos, relogio, enviados, supabase } = montar(brasilia('2026-12-25T22:30:00'));
  await avisos.inscrever(inscricao(1, todos, 'sessao:BBB222:Bia'), 'ip');
  supabase.resposta = 'BBB222';
  const r = await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip');
  assert.equal(r.quando, brasilia('2026-12-26T08:00:00'));
  relogio.agora = brasilia('2026-12-26T03:00:00');
  await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:CCC333:Caio' }, 'ip');
  await avisos.avisar({ tipo: 'resposta', alvo: '9', para: 'BBB222', token: 'sessao:EQP111:Equipe' }, 'ip');
  assert.equal(await avisos.processar(), brasilia('2026-12-26T08:00:00'));
  assert.equal(enviados.length, 0, 'nada de madrugada');
  relogio.agora = brasilia('2026-12-26T08:00:00');
  await avisos.processar();
  assert.equal(enviados.length, 1, 'uma notificação só às 8h');
  assert.deepEqual([enviados[0].texto, enviados[0].tag, enviados[0].abrir], ['Você tem 2 pedidos de amizade e 1 resposta da equipe.', 'resumo', 'pedidos']);
}

{
  // cada aparelho recebe só os tipos que ligou; aparelho sumido é apagado (e o lembrete dele também)
  const { avisos, enviados, sumidos, respostas } = montar();
  await avisos.inscrever(inscricao(1, { pedido: true }, 'sessao:BBB222:Bia'), 'ip');
  await avisos.inscrever(inscricao(2, { resposta: true }, 'sessao:BBB222:Bia'), 'ip');
  respostas.set(inscricao(1).endpoint, 'sumiu');
  await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip');
  assert.deepEqual(enviados.map(e => e.endpoint), [inscricao(1).endpoint], 'só o aparelho com pedidos ligados');
  assert.deepEqual(sumidos, [inscricao(1).endpoint]);
  assert.ok(!avisos.inscrito('BBB222', 'pedido'), 'inscrição sumida apagada');
  assert.ok(avisos.inscrito('BBB222', 'resposta'));
  // desligar tudo ou sair da conta desliga o aparelho
  await avisos.inscrever(inscricao(2, {}, 'sessao:BBB222:Bia'), 'ip');
  assert.ok(!avisos.inscrito('BBB222', 'resposta'), 'tudo desligado apaga');
  await avisos.inscrever(inscricao(3, todos, 'sessao:BBB222:Bia'), 'ip');
  assert.equal(avisos.sair({ endpoint: inscricao(3).endpoint }).status, 'ok');
  assert.ok(!avisos.inscrito('BBB222', 'pedido'), 'sair da conta tira a ligação');
  // outra conta no mesmo aparelho: a inscrição passa para ela
  await avisos.inscrever(inscricao(4, todos, 'sessao:BBB222:Bia'), 'ip');
  await avisos.inscrever(inscricao(4, todos, 'sessao:GGG777:Gil'), 'ip');
  assert.ok(!avisos.inscrito('BBB222', 'pedido') && avisos.inscrito('GGG777', 'pedido'));
  // no máximo MAX_APARELHOS por conta (o mais antigo sai)
  for (let i = 10; i < 10 + MAX_APARELHOS + 2; i++) await avisos.inscrever(inscricao(i, todos, 'sessao:HHH888:Hugo'), 'ip');
  assert.equal(avisos.linhas('select count(*) as n from avisos_contas where codigo = ?', 'HHH888')[0].n, MAX_APARELHOS);
  assert.equal(avisos.linhas('select 1 from avisos_contas where endpoint = ?', inscricao(10).endpoint).length, 0, 'o mais antigo saiu');
}

{
  // convite para jogar: o mesmo interruptor dos pedidos, sai na hora (fora do agrupamento e da fila),
  // tag própria, descartado no silêncio e contado no limite por dia
  assert.deepEqual(textoDoConvite('<b>Ana</b>'), { titulo: 'Convite para jogar', texto: 'bAna/b te chamou para jogar.', tag: 'convite', abrir: 'convite' });
  const { avisos, relogio, enviados, conferidos, supabase } = montar(brasilia('2026-12-25T15:00:00'));
  await avisos.inscrever(inscricao(1, { pedido: true }, 'sessao:BBB222:Bia'), 'ip');
  await avisos.inscrever(inscricao(2, { aceito: true, resposta: true }, 'sessao:BBB222:Bia'), 'ip');
  await avisos.inscrever(inscricao(3, { aceito: true }, 'sessao:CCC333:Caio'), 'ip');
  conferidos.length = 0;
  assert.equal((await avisos.avisar({ tipo: 'convite', alvo: 'CCC333', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'sem_inscricao', 'sem "Amigos: pedidos e convites" ligado, nada');
  assert.equal(conferidos.length, 0, 'e nem pergunta ao Supabase');
  supabase.aceita = false;
  assert.equal((await avisos.avisar({ tipo: 'convite', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'nao_confirmado', 'sem convite pendente, nada');
  supabase.aceita = true;
  assert.equal((await avisos.avisar({ tipo: 'convite', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'enviado');
  assert.deepEqual(conferidos.at(-1), { token: 'sessao:AAA111:Ana', tipo: 'convite', alvo: 'BBB222' }, 'confere no Supabase com o tipo convite');
  assert.deepEqual(enviados.map(e => [e.endpoint, e.titulo, e.texto, e.tag, e.abrir]),
    [[inscricao(1).endpoint, 'Convite para jogar', 'Ana te chamou para jogar.', 'convite', 'convite']], 'só o aparelho com pedidos (e convites) ligados');
  assert.equal((await avisos.avisar({ tipo: 'convite', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'repetido', 'o mesmo convite não toca de novo em seguida');
  // um pedido de amizade logo depois não espera o convite (o agrupamento é por tipo) e o convite não espera nada
  relogio.agora += 10000;
  assert.equal((await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:DDD444:Duda' }, 'ip')).motivo, 'enviado');
  relogio.agora += 10000;
  const r = await avisos.avisar({ tipo: 'convite', alvo: 'BBB222', token: 'sessao:EEE555:Edu' }, 'ip');
  assert.equal(r.motivo, 'enviado', 'convite de outra pessoa sai na hora, sem agrupar');
  assert.equal(r.quando, undefined, 'nada guardado para depois');
  assert.deepEqual(enviados.map(e => e.tag), ['convite', 'pedido', 'convite']);
  assert.equal(avisos.linhas('select count(*) as n from avisos_fila')[0].n, 0, 'convite nunca vai para a fila');
  // limite por dia: 3 já saíram
  relogio.agora += CONVITE_REPETE_MS + 1;
  assert.equal((await avisos.avisar({ tipo: 'convite', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'limite_dia', `no máximo ${MAX_POR_DIA} por dia, convites incluídos`);
  assert.equal(enviados.length, MAX_POR_DIA);
}

{
  // convite no silêncio (22h às 8h): descartado, não guardado para as 8h
  const { avisos, relogio, enviados } = montar(brasilia('2026-12-25T23:30:00'));
  await avisos.inscrever(inscricao(1, todos, 'sessao:BBB222:Bia'), 'ip');
  assert.equal((await avisos.avisar({ tipo: 'convite', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'silencio');
  assert.equal(avisos.linhas('select count(*) as n from avisos_fila')[0].n, 0, 'nada na fila');
  relogio.agora = brasilia('2026-12-26T08:00:00');
  assert.equal(await avisos.processar(), null);
  assert.equal(enviados.length, 0, 'às 8h não sai convite velho');
  assert.equal((await avisos.avisar({ tipo: 'convite', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip')).motivo, 'enviado', 'fora do silêncio, sai');
}

{
  // limites contra abuso: por endereço de rede e por conta
  const { avisos } = montar();
  avisos.limites = { ip: [3, 60000], conta: [3, 3600000] };
  await avisos.inscrever(inscricao(1, todos, 'sessao:BBB222:Bia'), 'ip1');
  await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip1');
  await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip1');
  assert.equal((await avisos.avisar({ tipo: 'pedido', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip1')).status, 'limite', 'por endereço');
  assert.notEqual((await avisos.avisar({ tipo: 'aceito', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip2')).status, 'limite');
  assert.equal((await avisos.avisar({ tipo: 'aceito', alvo: 'BBB222', token: 'sessao:AAA111:Ana' }, 'ip3')).status, 'limite', 'por conta');
}

{
  // o Durable Object Lembretes (src/index.js) com um armazenamento de mentira: as rotas /aviso/*,
  // a resposta igual para quem tem ou não notificações e o alarme que junta avisos e lembrete
  const { Lembretes } = await import('../src/index.js');
  const guardado = new Map();
  let alarme = null;
  const ctx = { storage: { sql: bancoNaMemoria(), get: async k => guardado.get(k), put: async (k, v) => { guardado.set(k, v); },
    delete: async k => guardado.delete(k), getAlarm: async () => alarme, setAlarm: async t => { alarme = t; } } };
  const lembretes = new Lembretes(ctx, {});            // sem SUPABASE_URL: nada se confirma
  const pedir = (acao, corpo, ip = '1.2.3.4') => lembretes.fetch(new Request(`https://lembretes/aviso/${acao}`, { method: 'POST', body: JSON.stringify(corpo), headers: { 'X-IP': ip } }));
  assert.equal((await pedir('inscrever', inscricao(1, todos, 'sessao:BBB222:Bia'))).status, 403, 'sem o Supabase confirmar, não inscreve');
  const r = await pedir('avisar', { tipo: 'pedido', alvo: 'BBB222', token: 'qualquer' });
  assert.equal(r.status, 200);
  assert.equal(await r.text(), 'ok', 'a resposta não conta se a pessoa tem notificações');
  assert.equal((await pedir('avisar', { tipo: 'pedido', alvo: 'x', token: 'qualquer' })).status, 400);
  assert.equal((await pedir('sair', { endpoint: inscricao(1).endpoint })).status, 200);
  // aviso guardado para depois acorda o alarme; o alarme não atrasa o lembrete
  lembretes.avisos.confirmar = async (token, tipo, alvo) => (tipo === 'conta' ? { de: token } : { de: 'AAA111', nome: 'Ana', para: alvo });
  lembretes.avisos.mandar = async () => 'ok';
  lembretes.avisos.agora = () => brasilia('2026-12-25T23:00:00');
  assert.equal((await pedir('inscrever', inscricao(5, todos, 'BBB222'))).status, 200);
  await pedir('avisar', { tipo: 'pedido', alvo: 'BBB222', token: 'x' });
  assert.equal(alarme, brasilia('2026-12-26T08:00:00'), 'alarme para as 8h');
  guardado.set('rodada', { dia: 1, hora: 3 });
  await lembretes.alarm();
  assert.equal(guardado.has('rodada'), false, 'rodada do lembrete terminada');
  assert.equal(alarme, brasilia('2026-12-26T08:00:00'), 'o alarme continua para o aviso guardado');
  // "Nova Palavra do dia": sem conta, na rodada da 00:00, em lotes, com o número do dia criptografado
  const pedirLembrete = (acao, corpo) => lembretes.fetch(new Request(`https://lembretes/${acao}`, { method: 'POST', body: JSON.stringify(corpo) }));
  assert.equal((await pedirLembrete('nova', { endpoint: 'https://fcm.googleapis.com/fcm/send/nova1', chaves: { p256dh: 'x', auth: 'y' } })).status, 400, 'precisa das chaves do aparelho');
  for (let i = 1; i <= 45; i++) assert.equal((await pedirLembrete('nova', { endpoint: `https://fcm.googleapis.com/fcm/send/nova${i}`, chaves: chavesDoAparelho })).status, 200);
  await pedirLembrete('nova', { endpoint: 'https://fcm.googleapis.com/fcm/send/nova45', liga: false });
  const rede = [];
  const fetchDeVerdade = globalThis.fetch;
  globalThis.fetch = async (url, opcoes) => { rede.push({ url, ...opcoes }); return { ok: !url.endsWith('nova7'), status: url.endsWith('nova7') ? 410 : 201 }; };
  try {
    guardado.set('rodada', { dia: 500, hora: 0 });
    alarme = null;
    await lembretes.alarm();
    assert.equal(rede.length, 40, 'um lote de 40 por vez');
    assert.ok(guardado.has('rodada') && alarme <= Date.now() + 1000, 'o próximo lote no alarme seguinte');
    await lembretes.alarm();
    assert.equal(rede.length, 44, 'todos os ligados, uma vez só (quem desligou fica de fora)');
    assert.equal(guardado.has('rodada'), false);
    await lembretes.alarm();
    assert.equal(rede.length, 44, 'nada repetido no mesmo dia');
    const claro = JSON.parse(await decifrar(rede[0].body, aparelho.privateKey, publicaDoAparelho, segredo));
    assert.deepEqual(claro, { tipo: 'nova', dia: 500, tag: 'nova-palavra', abrir: 'dia' }, 'o sw.js monta o texto com o número do dia');
    assert.equal(lembretes.sql.exec('select count(*) as n from novas_dia').one().n, 43, 'aparelho sumido (410) apagado');
    guardado.set('rodada', { dia: 501, hora: 19 });
    await lembretes.alarm();
    assert.equal(rede.length, 44, 'só na rodada da 00:00');
  } finally {
    globalThis.fetch = fetchDeVerdade;
  }
  const uso = await (await lembretes.fetch(new Request('https://lembretes/uso'))).json();
  assert.deepEqual(uso.avisos, { aparelhos: 1, na_fila: 1, nova_palavra: 43 });
}

console.log('avisos: todos os testes passaram');
