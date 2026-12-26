/* Regras puras do jogo, sem navegador (rápido): cores do palpite, pontos do versus, o recorde da
   Sobrevivência e o espaçamento da busca de convites.
   Carrega os scripts do jogo num contexto do node, como o navegador faria (mesmo escopo global),
   com o mínimo de "navegador" de mentira para eles carregarem.
   Uso: node testes/logica.test.mjs   (também roda em teste_qualidade.py) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Objeto que aceita qualquer uso (document, elementos…) sem fazer nada. */
const nada = new Proxy(function () {}, {
  get: (_, chave) => (chave === Symbol.toPrimitive ? () => '' : nada),
  apply: () => nada,
  construct: () => nada,
});

function carregarJogo() {
  const guardado = {};
  const janela = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, performance,
    document: nada,
    navigator: { userAgent: '' },
    location: { search: '', hash: '', href: 'http://127.0.0.1/', hostname: '127.0.0.1' },
    localStorage: {
      getItem: k => (k in guardado ? guardado[k] : null),
      setItem: (k, v) => { guardado[k] = String(v); },
      removeItem: k => { delete guardado[k]; },
    },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {},
    fetch: () => new Promise(() => {}),
  };
  janela.window = janela;
  janela.self = janela;
  vm.createContext(janela);
  for (const arquivo of ['js/util.js', 'js/config.js', 'js/dados.js', 'js/jogo.js', 'js/corrida.js', 'js/convites.js']) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'), janela, { filename: arquivo });
  }
  // passa por JSON: listas criadas lá dentro são de outro "mundo" e não comparam com as daqui
  return codigo => JSON.parse(vm.runInContext(`JSON.stringify(${codigo})`, janela) ?? 'null');
}

const jogo = carregarJogo();

/** Partida de versus de 5 letras, só com o necessário para os pontos. */
function versus(resposta, palpites = []) {
  jogo(`void (game = { L: 5, g: ${JSON.stringify(palpites)}, e: [${palpites.map(p => `evaluate('${p}', '${resposta}')`).join(',')}],
    rev: {}, vs: { rp: [0, 0] }, ans: { n: '${resposta}' } })`);
}

test('cores do palpite: verde no lugar, amarelo fora do lugar, letra repetida só conta o que existe', () => {
  assert.deepEqual(jogo("evaluate('TERMO', 'TERMO')"), ['c', 'c', 'c', 'c', 'c']);
  assert.deepEqual(jogo("evaluate('MORTE', 'TERMO')"), ['p', 'p', 'c', 'p', 'p']);
  assert.deepEqual(jogo("evaluate('ARARA', 'CASAS')"), ['p', 'a', 'p', 'a', 'a'], 'três A no palpite, dois na resposta: só dois amarelos');
  assert.deepEqual(jogo("evaluate('SSSSS', 'CASAS')"), ['a', 'a', 'c', 'a', 'c'], 'S repetido: só os dois do lugar');
});

test('versus: acertar de primeira vale 3 de base + 1 por posição desconhecida', () => {
  versus('TERMO');
  assert.equal(jogo('solveBonus(0)'), 8);
});

test('versus: um palpite não rende mais de 6 pontos de descoberta', () => {
  versus('CASAS');
  assert.equal(jogo("versusPoints('CASAL', evaluate('CASAL', 'CASAS'))"), 6, '4 verdes seriam 8, o teto é 6');
});

test('versus: letra já vista não pontua de novo', () => {
  versus('TERMO', ['MOTEL']);
  assert.equal(jogo("versusPoints('LEMOS', evaluate('LEMOS', 'TERMO'))"), 2, 'só o E verde novo; M e O já eram conhecidos');
});

test('convites: um minuto com a pessoa ativa; parada há 3 min, o intervalo dobra até 5 min', () => {
  const passo = (anterior, parado) => jogo(`nextInvitePollDelay(${anterior}, ${parado})`);
  const min = 60000;
  assert.equal(passo(min, 0), min, 'ativa: 60 s');
  assert.equal(passo(4 * min, 2 * min), min, 'mexeu há menos de 3 min: volta aos 60 s');
  assert.equal(passo(min, 3 * min), 2 * min, 'parada: 2 min');
  assert.equal(passo(2 * min, 5 * min), 4 * min, 'depois 4 min');
  assert.equal(passo(4 * min, 9 * min), 5 * min, 'até 5 min');
  assert.equal(passo(5 * min, 60 * min), 5 * min, 'nunca passa de 5 min');
  assert.equal(passo(3000, 3 * min), 2 * min, 'a primeira busca (3 s) não encurta o intervalo');
});

test('sobrevivência: recorde por mais palavras; no empate, menor tempo médio; sem repetir', () => {
  const bate = (tempos, pb) => jogo(`raceBeats({ cat: 'sob', perdida: true, divs: ${JSON.stringify(tempos.map(ms => ({ ms })))} }, ${JSON.stringify(pb)})`);
  assert.equal(bate([], null), false, 'sem acerto não há recorde');
  assert.equal(bate([9000], null), true);
  assert.equal(bate([9000, 30000, 60000], { n: 2, ms: 10000 }), true, 'mais palavras, mesmo mais lento');
  assert.equal(bate([9000], { n: 2, ms: 90000 }), false, 'menos palavras, mesmo mais rápido');
  assert.equal(bate([4000, 9000], { n: 2, ms: 10000 }), true, 'empate: média menor');
  assert.equal(bate([4000, 11000], { n: 2, ms: 10000 }), false, 'empate: média maior');
  assert.equal(bate([4000, 10000], { n: 2, ms: 10000 }), false, 'empate total: fica o antigo');
  assert.equal(jogo('raceAverage(9000, 3)'), 3000);
  assert.equal(jogo('raceAverage(0, 0)'), 0);
  assert.deepEqual(jogo("raceFreshWords([{ n: 'CASA' }, { n: 'BOLA' }], ['CASA'])"), [{ n: 'BOLA' }]);
  assert.equal(jogo("raceKey('sob', 5, true)"), 'sob-5', 'não há pulo na Sobrevivência');
});
