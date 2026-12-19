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
assert.deepEqual(lerPedido(new URL('https://x/sala/ABC12?papel=anfitriao&id=abcdef12')), { codigo: 'ABC12', papel: 'anfitriao', id: 'abcdef12' });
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

console.log('regras das salas: ok');
