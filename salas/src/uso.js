/**
 * Letrada — uso do servidor de salas por dia, para o painel → Sistema → Limites grátis.
 *
 * Contagem barata: o saguão soma as consultas à lista na memória e grava no máximo
 * uma vez por minuto; cada sala avisa uma vez só, quando fecha (conexões, mensagens
 * e minutos). É estimativa, não a conta oficial da Cloudflare.
 * Sem dependência da Cloudflare (usado também pelo servidor local dos testes).
 */

export const USO_DIAS = 14;
const CAMPOS = ['salas', 'conexoes', 'mensagens', 'minutos', 'listas'];

/** Data de hoje em Brasília (AAAA-MM-DD). */
export const diaDeUso = (ms = Date.now()) => new Date(ms - 3 * 3600000).toISOString().slice(0, 10);

/** Soma um pedaço (só números inteiros e razoáveis) ao total do dia. */
export function somarUso(total, parcial) {
  for (const c of CAMPOS) {
    const n = Number(parcial && parcial[c]);
    if (Number.isFinite(n) && n > 0) total[c] = (total[c] || 0) + Math.min(Math.round(n), 1e6);
  }
  return total;
}
