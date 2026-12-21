/**
 * Letrada — a faixa da promoção (o aviso especial de "sem anúncios").
 *
 * Só monta o HTML: usada pelo jogo (js/promocao.js) e pela prévia do painel
 * (js/painel/promocoes.js), para os dois mostrarem exatamente a mesma coisa.
 * O visual fica em css/promocao.css (também carregado pelos dois).
 *
 * dados: { modo: 'no_ar' | 'previa', texto, nome, estilo ('festa' | 'brilho' | 'simples'),
 *          contagem, fim (no ar) ou inicio (prévia), promo, preco }
 * esc:   a função de escapar HTML de quem chama.
 */

/** "2d 4h", "5h 12min", "12min 30s". */
function promoTempo(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${String(m).padStart(2, '0')}min`;
  return `${m}min ${String(s % 60).padStart(2, '0')}s`;
}

/** Texto da contagem (ou vazio, se a promoção pediu sem contagem). */
function promoContagem(dados, agora) {
  if (dados.modo === 'previa') return `começa em ${promoTempo(new Date(dados.inicio) - agora)}`;
  return dados.contagem === false ? '' : `termina em ${promoTempo(new Date(dados.fim) - agora)}`;
}

const promoReais = v => `R$ ${Number(v).toFixed(2).replace('.', ',')}`;

/** Preço normal riscado e o da promoção em vermelho (pulsando quando está no ar). */
function promoPrecos(dados) {
  if (!(dados.promo && dados.preco && dados.promo < dados.preco)) return '';
  return `<span class="pr-precos"><s>${promoReais(dados.preco)}</s> <b class="pr-novo">${promoReais(dados.promo)}</b></span>`;
}

function faixaPromocaoHtml(dados, agora, esc) {
  const pct = dados.promo && dados.preco ? Math.round((1 - dados.promo / dados.preco) * 100) : 0;
  const selo = dados.modo === 'previa' ? 'em breve' : pct ? `−${pct}%` : 'oferta';
  const contagem = promoContagem(dados, agora);
  const confete = dados.estilo === 'festa' ? '<span class="pr-confete" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>' : '';
  return `<div class="pr-faixa pr-${esc(dados.estilo || 'festa')} pr-${dados.modo}">${confete}
    <span class="pr-selo">${esc(selo)}</span>
    <span class="pr-tx">${dados.nome ? `<b>${esc(dados.nome)}</b>` : ''}<span>${esc(dados.texto)}</span>
      <span class="pr-linha">${promoPrecos(dados)}${contagem ? `<small class="pr-tempo" data-pr-tempo>${esc(contagem)}</small>` : ''}</span></span>
    ${dados.modo === 'no_ar' ? '<span class="pr-ver">Ver oferta →</span>' : ''}
  </div>`;
}
