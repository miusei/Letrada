/* Regras puras do jogo, sem navegador (rápido): cores do palpite e pontos do versus.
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
  for (const arquivo of ['js/util.js', 'js/config.js', 'js/dados.js', 'js/jogo.js']) {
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
