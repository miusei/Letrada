/* =====================================================================
   COLUNA LATERAL DO COMPUTADOR
   Ranking de hoje resumido (#sideRank), abaixo do resumo da Palavra do dia (#side) e do espaço de
   anúncio (#sideAd). Só existe quando a coluna está à vista (css/computador.css); no celular e
   nas telas baixas, nada é pedido ao servidor.
   Servidor leve: um pedido ao abrir (se a coluna aparece), no máximo um a cada SIDE_RANK_TTL_MS
   e um ao terminar a Palavra do dia (para a pessoa se ver no ranking). Aba escondida: nada.
   O ranking inteiro continua na janela (showRanking, em js/avisos.js).
   ===================================================================== */

const SIDE_RANK_TTL_MS = 10 * 60 * 1000;
const SIDE_RANK_TOP = 3;
const sideRank = { rows: null, at: 0, loading: false, doneDaily: false };

/** A caixa do ranking está à vista? (o CSS a esconde no celular e quando falta altura) */
const sideRankShown = el => el.getClientRects().length > 0;

/** Linhas do resumo: os 3 primeiros e, se a pessoa estiver no ranking e fora deles, a linha dela. */
function sideRankHtml(rows) {
  const head = `<div class="st"><h4>Ranking de hoje</h4><button class="linkish" data-side-ranking>Ver tudo</button></div>`;
  if (!rows) return `${head}<p class="sub">Sem conexão com o ranking agora.</p>`;
  if (!rows.length) return `${head}<p class="sub">Ninguém acertou a Palavra do dia ainda. Que tal ser a primeira pessoa?</p>`;
  const medal = p => (p === 1 ? '🥇' : p === 2 ? '🥈' : p === 3 ? '🥉' : `${p}º`);
  const row = r => `<li class="${r.eu ? 'me' : ''}"><span class="pos" aria-hidden="true">${medal(r.posicao)}</span>`
    + `<span class="nm"><span class="side-rank-sr">${r.posicao}º lugar: </span>${nameHtml(r.nome, r.selo)}${r.eu ? ' <em>(você)</em>' : ''}</span>`
    + `<span class="dt">${r.tentativas}/6 · ${formatDuration(r.segundos)}</span></li>`;
  const top = rows.filter(r => r.posicao <= SIDE_RANK_TOP);
  const mine = rows.find(r => r.eu && r.posicao > SIDE_RANK_TOP);
  const you = signedIn() ? '' : '<p class="sub">Entre em Configurações para aparecer aqui.</p>';
  return `${head}<ol class="side-rank-list">${top.map(row).join('')}${mine ? row(mine) : ''}</ol>${you}`;
}

/** Pede o ranking de hoje ao servidor (um pedido de cada vez) e redesenha a caixa. */
async function loadSideRank() {
  sideRank.loading = true;
  try { sideRank.rows = await loadRanking('dia', false); } catch (e) { sideRank.rows = null; }
  sideRank.at = Date.now();
  sideRank.loading = false;
  renderSideRank();
}

/** renderSide (js/tela.js) chama a cada desenho: mostra o que já tem e só pede de novo se for a hora. */
function renderSideRank() {
  const el = $('#sideRank');
  if (!el) return;
  const available = typeof dailyAvailable === 'function' && dailyAvailable() && typeof loadRanking === 'function';
  el.hidden = !available;
  if (!available || !sideRankShown(el)) return;
  const done = dailyDoneToday();
  const justFinished = done && !sideRank.doneDaily;   // acabou de jogar: busca para a pessoa se ver
  sideRank.doneDaily = done;
  if (sideRank.at) el.innerHTML = sideRankHtml(sideRank.rows);
  else if (!el.childElementCount) el.innerHTML = `<div class="st"><h4>Ranking de hoje</h4></div><p class="sub">Carregando…</p>`;
  const stale = !sideRank.at || Date.now() - sideRank.at > SIDE_RANK_TTL_MS || (justFinished && sideRank.at);
  if (stale && !sideRank.loading && !document.hidden) loadSideRank();
}

document.addEventListener('click', event => {
  if (event.target.closest('#sideRank [data-side-ranking]')) showRanking('dia');
});
// a janela ficou grande o bastante para a coluna aparecer: desenha (e pede, se ainda não pediu)
matchMedia('(min-width: 1024px) and (min-height: 600px)').addEventListener('change', () => renderSideRank());
