/**
 * Gera salas/src/respostas.js: as respostas possíveis de cada fonte de palavras
 * (Clássico, Comidas, Lugares), para o servidor de salas sortear a palavra.
 * Usa as mesmas regras do jogo (normalizeWord e uniquePlayable de js/util.js e as
 * listas de js/dados.js); o Clássico vem de palavras.json, como em loadExternalData.
 * Rode de novo quando as listas mudarem:  node ferramentas/respostas_servidor.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const raiz = new URL('..', import.meta.url).pathname;
const contexto = { console };
// só o que dados.js precisa de util.js e config (tamanhos mínimo e máximo)
const util = readFileSync(raiz + 'js/util.js', 'utf8');
const config = readFileSync(raiz + 'js/config.js', 'utf8');
runInNewContext(`${config}\n${util}\n${readFileSync(raiz + 'js/dados.js', 'utf8')}
  this.saida = { FOOD, PLACES, normalizeWord, uniquePlayable };`, contexto);
const { FOOD, PLACES, normalizeWord, uniquePlayable } = contexto.saida;

const dados = JSON.parse(readFileSync(raiz + 'palavras.json', 'utf8'));
const classico = uniquePlayable(dados.respostas.split(' ').map(word => {
  const w = word.replace('*', '');
  return { w, n: normalizeWord(w) };
}));

const lista = itens => itens.map(x => (x.ctx ? [x.w, x.n, x.ctx] : [x.w, x.n]));
const respostas = { classic: lista(classico), food: lista(FOOD), places: lista(PLACES) };

writeFileSync(raiz + 'salas/src/respostas.js', `/**
 * Respostas possíveis de cada fonte de palavras ([forma escrita, normalizada, dica do tema]).
 * Gerado por ferramentas/respostas_servidor.mjs a partir de palavras.json e js/dados.js:
 * não edite à mão. ${classico.length} do Clássico, ${FOOD.length} Comidas, ${PLACES.length} Lugares.
 */
export const RESPOSTAS = ${JSON.stringify(respostas)};
`);
console.log(`respostas.js: ${classico.length} Clássico, ${FOOD.length} Comidas, ${PLACES.length} Lugares`);
