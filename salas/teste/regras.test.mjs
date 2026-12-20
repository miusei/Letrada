/**
 * Testes das regras das salas, sem rede: um "ambiente" de mentira guarda o
 * que cada socket recebeu. Rodar: node salas/teste/regras.test.mjs
 */
import assert from 'node:assert/strict';
import { abrir, mensagem, fechar, lerPedido, MAX_CONVIDADOS, contaComoAtividade, verificar, definirPerfil, limparPerfil, INATIVIDADE_MS, DURACAO_MAX_MS, SAIDA_MS } from '../src/regras.js';

function sala() {
  const lista = [];
  const amb = {
    sockets: () => lista.filter(s => s.aberto),
    info: s => s.info,
    marcar: (s, info) => { s.info = info; },
    enviar: (s, obj) => s.recebeu.push(obj),
    fechar: (s, codigo) => { if (!s.aberto) return; s.aberto = false; s.codigo = codigo; fechar(amb, s); },
  };
  const entrar = (papel, id) => { const s = { aberto: true, recebeu: [] }; lista.push(s); abrir(amb, s, { papel, id }); return s; };
  return { amb, entrar };
}
const ultimo = s => s.recebeu.at(-1);

// endereço
assert.deepEqual(lerPedido(new URL('https://x/sala/ABC12?papel=anfitriao&id=abcdef12')), { codigo: 'ABC12', papel: 'anfitriao', id: 'abcdef12', publica: '', info: '' });
assert.equal(lerPedido(new URL('https://x/sala/abc12?papel=anfitriao&id=abcdef12')), null, 'código minúsculo');
assert.equal(lerPedido(new URL('https://x/sala/ABC12?papel=dono&id=abcdef12')), null, 'papel inventado');
assert.equal(lerPedido(new URL('https://x/sala/ABC12?papel=convidado&id=a')), null, 'id curto');

// convidado sem anfitrião
{ const { entrar } = sala(); const c = entrar('convidado', 'convid1'); assert.deepEqual(ultimo(c), { _: 'erro', tipo: 'peer-unavailable' }); assert.equal(c.aberto, false); }

// código em uso por outro anfitrião; o mesmo anfitrião voltando substitui o socket velho
{
  const { entrar } = sala();
  const a = entrar('anfitriao', 'anfitr1');
  assert.deepEqual(ultimo(a), { _: 'aberta' });
  const intruso = entrar('anfitriao', 'outro99');
  assert.deepEqual(ultimo(intruso), { _: 'erro', tipo: 'unavailable-id' });
  const c = entrar('convidado', 'convid1');
  const a2 = entrar('anfitriao', 'anfitr1');
  assert.equal(a.aberto, false, 'o socket velho do anfitrião fecha');
  assert.equal(c.aberto, true, 'o convidado continua na sala');
  assert.deepEqual(a2.recebeu[0], { _: 'aberta' });
  assert.deepEqual(ultimo(a2), { _: 'entrou', de: 'convid1' }, 'o anfitrião que volta reencontra o convidado');
}

// repasse, sala cheia, saída e anfitrião saindo
{
  const { amb, entrar } = sala();
  const a = entrar('anfitriao', 'anfitr1');
  const c = entrar('convidado', 'convid1');
  assert.deepEqual(ultimo(c), { _: 'aberta' });
  assert.deepEqual(ultimo(a), { _: 'entrou', de: 'convid1' });
  mensagem(amb, c, JSON.stringify({ d: { t: 'hi' } }));
  assert.deepEqual(ultimo(a), { _: 'dados', de: 'convid1', d: { t: 'hi' } });
  mensagem(amb, a, JSON.stringify({ para: 'convid1', d: { t: 'state' } }));
  assert.deepEqual(ultimo(c), { _: 'dados', d: { t: 'state' } });
  mensagem(amb, c, 'isso não é JSON');
  mensagem(amb, c, JSON.stringify({ para: 'convid1', d: 'convidado não fala com convidado' }));
  assert.equal(c.recebeu.length, 2, 'lixo e repasse indevido são ignorados');
  const extras = Array.from({ length: MAX_CONVIDADOS - 1 }, (_, i) => entrar('convidado', `extra00${i}`));
  const demais = entrar('convidado', 'demais01');
  assert.deepEqual(ultimo(demais), { _: 'erro', tipo: 'cheia' });
  // o mesmo convidado voltando não conta como mais um
  const volta = entrar('convidado', 'convid1');
  assert.deepEqual(ultimo(volta), { _: 'aberta' });
  assert.equal(c.aberto, false, 'a conexão velha do convidado fecha');
  amb.fechar(extras[0], 1000);
  assert.deepEqual(ultimo(a), { _: 'saiu', de: 'extra000' });
  mensagem(amb, a, JSON.stringify({ fechar: 'extra001' }));
  assert.equal(extras[1].aberto, false, 'o anfitrião pode desligar um convidado');
  amb.fechar(a, 1000);
  assert.equal(volta.aberto, false, 'sem anfitrião, os convidados caem');
}

// inatividade e duração máxima
assert.equal(contaComoAtividade(JSON.stringify({ d: { t: 'ping' } })), false, 'sinal de vida não conta');
assert.equal(contaComoAtividade(JSON.stringify({ para: 'x', d: { t: 'guess' } })), true, 'jogada conta');
{
  const { amb, entrar } = sala();
  const a = entrar('anfitriao', 'anfitr1');
  const c = entrar('convidado', 'convid1');
  const t0 = 1e12;
  assert.equal(verificar(amb, { agora: t0 + INATIVIDADE_MS - 1000, criada: t0, ativa: t0 }), true, 'antes do limite continua');
  assert.equal(verificar(amb, { agora: t0 + INATIVIDADE_MS + 1000, criada: t0, ativa: t0 }), false, 'parada demais fecha');
  assert.deepEqual(ultimo(a), { _: 'erro', tipo: 'sala-inativa' });
  assert.deepEqual(ultimo(c), { _: 'erro', tipo: 'sala-inativa' });
  assert.equal(a.aberto || c.aberto, false, 'todos saem');
  assert.equal(a.recebeu.some(m => m._ === 'saiu'), false, 'sem aviso de "saiu" nesse fechamento');
}
{
  const { amb, entrar } = sala();
  const a = entrar('anfitriao', 'anfitr1');
  const t0 = 1e12;
  assert.equal(verificar(amb, { agora: t0 + DURACAO_MAX_MS + 1, criada: t0, ativa: t0 + DURACAO_MAX_MS }), false, 'longa demais fecha');
  assert.deepEqual(ultimo(a), { _: 'erro', tipo: 'sala-tempo' });
}

// convidado que saiu e não voltou; sala vazia
{
  const lista = [];
  const amb = {
    sockets: () => lista.filter(s => s.aberto),
    info: s => s.info,
    marcar: (s, info) => { s.info = info; },
    enviar: (s, obj) => s.recebeu.push(obj),
    fechar: (s, codigo) => { s.aberto = false; s.codigo = codigo; },
  };
  const entrar = (papel, id) => { const s = { aberto: true, recebeu: [] }; lista.push(s); return [s, abrir(amb, s, { papel, id })]; };
  const [a] = entrar('anfitriao', 'anfitr1');
  const [c, evento] = entrar('convidado', 'convid1');
  assert.equal(evento, 'convidado-entrou');
  c.aberto = false;
  assert.equal(fechar(amb, c), 'sozinho', 'o anfitrião ficou sozinho');
  const t0 = 1e12;
  assert.equal(verificar(amb, { agora: t0 + SAIDA_MS - 1000, criada: t0, ativa: t0, sozinhoDesde: t0 }), true, 'ainda dá tempo de voltar');
  assert.equal(verificar(amb, { agora: t0 + SAIDA_MS + 1000, criada: t0, ativa: t0 + SAIDA_MS, sozinhoDesde: t0 }), false, 'não voltou: fecha');
  assert.deepEqual(ultimo(a), { _: 'erro', tipo: 'sala-saiu' });
  const [a2] = entrar('anfitriao', 'anfitr2');
  a2.aberto = false;
  assert.equal(fechar(amb, a2), 'vazia', 'ninguém ficou: a sala some');
}

// conta conferida: apresentada ao outro lado, inclusive para quem chega depois
{
  const { amb, entrar } = sala();
  const a = entrar('anfitriao', 'anfitr1');
  definirPerfil(amb, a, { nome: 'Myusei', codigo: 'ABC234' });
  const c = entrar('convidado', 'convid1');
  assert.ok(c.recebeu.some(m => m._ === 'perfil' && m.perfil.codigo === 'ABC234'), 'quem chega recebe a conta do anfitrião');
  definirPerfil(amb, c, { nome: 'Beto', codigo: 'XYZ789' });
  assert.deepEqual(ultimo(a), { _: 'perfil', de: 'convid1', perfil: { nome: 'Beto', codigo: 'XYZ789' } });
  assert.equal(limparPerfil({ nome: '<b>', codigo: 'x y' }), null, 'código estranho recusado');
  assert.equal(limparPerfil({ nome: 'x'.repeat(40), codigo: 'ABC234' }).nome.length, 24, 'nome cortado');
  // anfitrião que volta reencontra o convidado (e a conta dele)
  const a2 = entrar('anfitriao', 'anfitr1');
  assert.ok(a2.recebeu.some(m => m._ === 'entrou' && m.de === 'convid1'), 'reapresenta o convidado');
  assert.ok(a2.recebeu.some(m => m._ === 'perfil' && m.de === 'convid1'), 'e a conta dele');
}

// saguão: só entradas válidas, por modo, sem as vencidas, da mais antiga para a mais nova
{
  const { entradaValida, listar, VALIDADE_MS } = await import('../src/saguao.js');
  const agora = 1e12;
  assert.equal(entradaValida({ codigo: 'abc', modo: 'coop', nome: 'x' }, agora), null, 'código inválido');
  assert.equal(entradaValida({ codigo: 'ABC12', modo: 'outro', nome: 'x' }, agora), null, 'modo inválido');
  assert.equal(entradaValida({ codigo: 'ABC12', modo: 'coop', nome: 'Ana', info: '<script>Clássico' }, agora).info, 'scriptClássico', 'resumo só com texto simples');
  const lista = [
    entradaValida({ codigo: 'AAAAA', modo: 'coop', nome: 'Ana', desde: agora - 5000 }, agora),
    entradaValida({ codigo: 'BBBBB', modo: 'versus', nome: 'Beto', desde: agora - 9000 }, agora),
    { ...entradaValida({ codigo: 'CCCCC', modo: 'coop', nome: 'Caio', desde: agora - 1000 }, agora), visto: agora - VALIDADE_MS - 1 },
    entradaValida({ codigo: 'DDDDD', modo: 'coop', nome: 'Duda', desde: agora - 8000 }, agora),
  ];
  assert.deepEqual(listar(lista, { modo: 'coop', agora }).map(e => e.codigo), ['DDDDD', 'AAAAA'], 'por modo, mais antiga primeiro, sem a vencida');
  assert.equal(listar(lista, { agora }).length, 3, 'todos os modos');
}
// sala aberta: lerPedido e "esperando"
{
  const { esperando } = await import('../src/regras.js');
  const p = lerPedido(new URL('https://x/sala/ABC12?papel=anfitriao&id=abcdef12&publica=coop&info=Clássico'));
  assert.equal(p.publica, 'coop');
  assert.equal(lerPedido(new URL('https://x/sala/ABC12?papel=convidado&id=abcdef12&publica=coop')).publica, '', 'convidado não abre sala');
  const { amb, entrar } = sala();
  const a = entrar('anfitriao', 'anfitr1');
  assert.equal(esperando(amb), null, 'sem conta, não entra na lista');
  definirPerfil(amb, a, { nome: 'Ana', codigo: 'ABC234' });
  assert.equal(esperando(amb).nome, 'Ana', 'com conta e sem convidado: esperando');
  entrar('convidado', 'convid1');
  assert.equal(esperando(amb), null, 'cheia: sai da lista');
}

// árbitro: sorteia, confere sem mostrar a palavra, dá dicas e só revela no fim (e revelar encerra)
{
  const { pedido, avaliar, sortear } = await import('../src/arbitro.js');
  assert.deepEqual(avaliar('CASAS', 'SACAS'), ['p', 'c', 'p', 'c', 'c'], 'mesmas cores do jogo');
  const duas = sortear({ src: 'classic', len: 5, words: 2 });
  assert.equal(duas.length, 2, 'duas palavras');
  assert.ok(duas.every(r => r.n.length === 5) && duas[0].n !== duas[1].n, 'do tamanho pedido e diferentes');
  const s = pedido({ _: 'arbitro', q: 1, p: 'sortear', src: 'food', len: 'auto', words: 1 }, null);
  assert.ok(s.jogo && s.resposta.id === s.jogo.id && !('respostas' in s.resposta), 'sorteia sem mandar a palavra');
  assert.ok(s.resposta.ctx[0], 'manda só a dica do tema');
  const jogo = s.jogo, L = jogo.respostas[0].n.length, palavra = jogo.respostas[0].n;
  const c = pedido({ _: 'arbitro', q: 2, p: 'conferir', id: jogo.id, g: palavra, b: [0] }, jogo);
  assert.deepEqual(c.resposta.r, [Array(L).fill('c')], 'confere');
  assert.equal(c.jogo, undefined, 'conferir não grava nada');
  assert.equal(pedido({ _: 'arbitro', q: 3, p: 'conferir', id: jogo.id, g: 'abc', b: [0] }, jogo).resposta.erro, 'palpite', 'palpite estranho recusado');
  assert.equal(pedido({ _: 'arbitro', q: 4, p: 'conferir', id: 'outro', g: palavra, b: [0] }, jogo).resposta.erro, 'partida', 'outra partida recusada');
  const l = pedido({ _: 'arbitro', q: 5, p: 'letra', id: jogo.id, livres: [1] }, jogo).resposta;
  assert.ok(l.i === 1 && l.n === palavra[1], 'revela a letra de uma posição livre');
  const e = pedido({ _: 'arbitro', q: 6, p: 'eliminar', id: jogo.id, cinzas: [] }, jogo).resposta;
  assert.ok(e.letras.length && e.letras.every(ch => !palavra.includes(ch)), 'elimina só letras que não estão');
  const r = pedido({ _: 'arbitro', q: 7, p: 'revelar', id: jogo.id }, jogo);
  assert.equal(r.resposta.respostas[0].n, palavra, 'revela no fim');
  assert.equal(pedido({ _: 'arbitro', q: 8, p: 'conferir', id: jogo.id, g: palavra, b: [0] }, r.jogo).resposta.erro, 'acabou', 'depois de revelar, não confere mais');
}

// lembrete diário
{
  const { agoraEmBrasilia, inscricaoValida, criarChaves, autorizacao, avisar } = await import('../src/lembretes.js');
  const { somarUso, diaDeUso } = await import('../src/uso.js');
  assert.deepEqual(agoraEmBrasilia(Date.UTC(2026, 11, 9, 3, 0)), { dia: 1, hora: 0 }, 'meia-noite de Brasília do dia 1');
  assert.deepEqual(agoraEmBrasilia(Date.UTC(2026, 11, 10, 2, 59)), { dia: 1, hora: 23 }, 'ainda dia 1 às 23h');
  assert.ok(inscricaoValida({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', hora: 19 }));
  assert.ok(inscricaoValida({ endpoint: 'https://web.push.apple.com/QAbc', hora: 0 }));
  assert.equal(inscricaoValida({ endpoint: 'https://exemplo.com/x', hora: 19 }), null, 'só serviços de aviso conhecidos');
  assert.equal(inscricaoValida({ endpoint: 'http://fcm.googleapis.com/x', hora: 19 }), null, 'só https');
  assert.equal(inscricaoValida({ endpoint: 'https://fcm.googleapis.com/x', hora: 24 }), null, 'hora de 0 a 23');
  const chaves = await criarChaves();
  assert.equal(atob(chaves.publica.replace(/-/g, '+').replace(/_/g, '/')).length, 65, 'chave pública no formato do navegador');
  const cab = await autorizacao(chaves, 'https://fcm.googleapis.com/fcm/send/abc');
  const [, jwt, k] = cab.match(/^vapid t=([^,]+), k=(.+)$/);
  const [h, c, a] = jwt.split('.');
  const de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0));
  const corpo = JSON.parse(new TextDecoder().decode(de64(c)));
  assert.equal(corpo.aud, 'https://fcm.googleapis.com', 'aud é a origem do serviço');
  const publica = await crypto.subtle.importKey('raw', de64(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publica, de64(a), new TextEncoder().encode(`${h}.${c}`)), 'assinatura confere');
  const pedidos = [];
  const falso = status => async (url, op) => { pedidos.push({ url, op }); return { status, ok: status < 300 }; };
  assert.equal(await avisar(chaves, 'https://fcm.googleapis.com/x', falso(201)), 'ok');
  assert.equal(pedidos[0].op.method, 'POST', 'aviso é POST');
  assert.equal(pedidos[0].op.body, undefined, 'aviso vai vazio');
  assert.equal(await avisar(chaves, 'https://fcm.googleapis.com/x', falso(410)), 'sumiu');
  assert.equal(await avisar(chaves, 'https://fcm.googleapis.com/x', falso(500)), 'falhou');
  assert.deepEqual(somarUso({ salas: 1 }, { salas: 1, mensagens: 30, bobagem: 5, listas: -3 }), { salas: 2, mensagens: 30 }, 'uso soma só os campos conhecidos');
  assert.equal(diaDeUso(Date.UTC(2026, 11, 20, 2, 0)), '2026-12-19', 'dia do uso em Brasília');
}

console.log('regras das salas: ok');
