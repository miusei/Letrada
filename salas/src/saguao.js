/**
 * Letrada — saguão: a lista de salas abertas (públicas) esperando alguém.
 *
 * Só entra na lista sala de quem tem conta (o nome é o apelido conferido pelo
 * servidor). A sala avisa o saguão quando abre, quando enche e quando fecha.
 * Sem dependência da Cloudflare: usado pelo Durable Object do saguão
 * (src/index.js) e pelo servidor local dos testes.
 */

export const VALIDADE_MS = 12 * 60 * 1000;   // entrada esquecida some sozinha (a sala fecha em 10 min parada)
export const MAX_LISTA = 30;
const MODOS = ['coop', 'versus'];

/** Resumo das regras para mostrar na lista ("Clássico · 5 letras"): só texto curto e simples. */
export const limparInfo = info => String(info || '').replace(/[^\p{L}\p{N} ·×+:-]/gu, '').slice(0, 40);

/** Entrada válida para a lista, ou null. */
export function entradaValida(e, agora) {
  if (!e || !/^[A-Z0-9]{5}$/.test(e.codigo || '') || !MODOS.includes(e.modo) || typeof e.nome !== 'string' || !e.nome.trim()) return null;
  return { codigo: e.codigo, modo: e.modo, nome: e.nome.trim().slice(0, 24), info: limparInfo(e.info), desde: +e.desde || agora, visto: agora };
}

/** Salas abertas de um modo (ou de todos), da mais antiga para a mais nova, sem as vencidas. */
export function listar(entradas, { modo, agora }) {
  return entradas
    .filter(e => agora - e.visto < VALIDADE_MS && (!modo || e.modo === modo))
    .sort((a, b) => a.desde - b.desde)
    .slice(0, MAX_LISTA)
    .map(({ codigo, modo: m, nome, info, desde }) => ({ codigo, modo: m, nome, info, desde }));
}
