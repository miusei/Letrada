/**
 * Letrada — árbitro das partidas online: a palavra fica só no servidor.
 *
 * O anfitrião continua cuidando da partida (vez, tempo, pontos), mas não sabe a
 * palavra: o servidor sorteia, confere cada palpite (devolve só as cores), dá as
 * dicas de letra e de eliminar e só mostra a palavra no fim. Pedir a palavra
 * encerra a partida no servidor: dali em diante ele não confere mais palpites
 * dela, então espiar antes da hora não ajuda ninguém.
 *
 * Sem dependência da Cloudflare (usado pela sala e pelo servidor local dos testes).
 */
import { RESPOSTAS } from './respostas.js';

/** As mesmas regras do jogo (js/jogo.js: evaluate e a dica de eliminar). */
export function avaliar(palpite, resposta) {
  const resultado = Array(resposta.length).fill('a'), restantes = {};
  [...resposta].forEach((ch, i) => {
    if (palpite[i] === ch) resultado[i] = 'c';
    else restantes[ch] = (restantes[ch] || 0) + 1;
  });
  [...palpite].forEach((ch, i) => {
    if (resultado[i] !== 'c' && restantes[ch]) { resultado[i] = 'p'; restantes[ch]--; }
  });
  return resultado;
}
const LETRAS_POR_FREQUENCIA = 'AEOSRINDMUTCLPVGHQBFZJXKWY';
const LETRAS_ELIMINADAS = 4;
const letrasDaTela = texto => [...texto.normalize('NFC').toUpperCase()].filter(ch => /\p{L}/u.test(ch));

/**
 * Sorteia as palavras de uma partida: { src, len, words } como no jogo (createGame).
 * Devolve [{ w, n, ctx }] ou null.
 */
export function sortear({ src, len, words }, aleatorio = Math.random) {
  const lista = RESPOSTAS[src];
  if (!lista || !lista.length) return null;
  let pool = len === 'auto' ? lista : lista.filter(x => x[1].length === +len);
  if (!pool.length) pool = lista;
  const primeira = pool[Math.floor(aleatorio() * pool.length)], L = primeira[1].length;
  const escolhidas = [primeira];
  const quantas = Math.min(4, Math.max(1, +words || 1));
  const mesmoTamanho = pool.filter(x => x[1].length === L && x[1] !== primeira[1]);
  while (escolhidas.length < quantas && mesmoTamanho.length) {
    const [x] = mesmoTamanho.splice(Math.floor(aleatorio() * mesmoTamanho.length), 1);
    if (!escolhidas.some(e => e[1] === x[1])) escolhidas.push(x);
  }
  return escolhidas.map(([w, n, ctx]) => ({ w, n, ...(ctx ? { ctx } : {}) }));
}

/**
 * Trata um pedido do anfitrião ao árbitro. jogo: o que está guardado da partida atual
 * ({ id, respostas, fim }) ou null. Devolve { resposta, jogo } (jogo: o novo estado a guardar,
 * ou undefined se não mudou).
 */
export function pedido(m, jogo, aleatorio = Math.random) {
  const q = m.q;
  const erro = e => ({ resposta: { _: 'arbitro', q, erro: e } });
  if (m.p === 'sortear') {
    const respostas = sortear(m, aleatorio);
    if (!respostas) return erro('dados');
    const novo = { id: Math.random().toString(36).slice(2, 10), respostas, fim: false };
    return { resposta: { _: 'arbitro', q, id: novo.id, L: respostas[0].n.length, ctx: respostas.map(r => r.ctx || '') }, jogo: novo };
  }
  if (!jogo || m.id !== jogo.id) return erro('partida');
  if (m.p === 'revelar') {
    return { resposta: { _: 'arbitro', q, respostas: jogo.respostas }, jogo: jogo.fim ? undefined : { ...jogo, fim: true } };
  }
  if (jogo.fim) return erro('acabou');
  const L = jogo.respostas[0].n.length;
  const quadros = (Array.isArray(m.b) ? m.b : [0]).filter(b => Number.isInteger(b) && b >= 0 && b < jogo.respostas.length);
  if (m.p === 'conferir') {
    if (typeof m.g !== 'string' || !new RegExp(`^[A-Z]{${L}}$`).test(m.g)) return erro('palpite');
    return { resposta: { _: 'arbitro', q, r: quadros.map(b => avaliar(m.g, jogo.respostas[b].n)) } };
  }
  if (m.p === 'letra') {
    const livres = (Array.isArray(m.livres) ? m.livres : []).filter(i => Number.isInteger(i) && i >= 0 && i < L);
    if (!livres.length) return erro('sem_posicao');
    const i = livres[Math.floor(aleatorio() * livres.length)], r = jogo.respostas[0];
    return { resposta: { _: 'arbitro', q, i, n: r.n[i], w: letrasDaTela(r.w)[i] || r.n[i] } };
  }
  if (m.p === 'eliminar') {
    const cinzas = new Set(Array.isArray(m.cinzas) ? m.cinzas : []), r = jogo.respostas[0];
    const letras = [...LETRAS_POR_FREQUENCIA].filter(ch => !r.n.includes(ch) && !cinzas.has(ch)).slice(0, LETRAS_ELIMINADAS);
    return { resposta: { _: 'arbitro', q, letras } };
  }
  return erro('pedido');
}
