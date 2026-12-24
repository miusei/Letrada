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

/** Promoção no ar a menos de 24 horas do fim: a contagem ganha destaque. */
const promoUrgente = (dados, agora) => dados.modo === 'no_ar' && dados.contagem !== false && new Date(dados.fim) - agora < 864e5;

/** Texto da contagem (ou vazio, se a promoção pediu sem contagem). */
function promoContagem(dados, agora) {
  if (dados.modo === 'previa') return `começa em ${promoTempo(new Date(dados.inicio) - agora)}`;
  if (dados.contagem === false) return '';
  return `${promoUrgente(dados, agora) ? 'Últimas horas! ' : ''}termina em ${promoTempo(new Date(dados.fim) - agora)}`;
}

/**
 * A contagem em HTML, com as palavras em pedaços à parte ("Últimas horas!" e "termina em"):
 * no celular estreito elas saem (o vermelho já diz a urgência) e o prazo nunca é cortado.
 * Só números e texto fixo.
 */
function promoContagemHtml(dados, agora) {
  const partes = promoContagem(dados, agora).match(/^(Últimas horas! )?((?:termina|começa) em )?(.*)$/);
  return (partes[1] ? `<span class="pr-urg-tx">${partes[1]}</span>` : '')
    + (partes[2] ? `<span class="pr-tempo-tx">${partes[2]}</span>` : '') + partes[3];
}

/** O que vai no selo: o desconto, "oferta" ou "em breve" (na prévia). */
function promoSeloTexto(dados) {
  const pct = dados.promo && dados.preco ? Math.round((1 - dados.promo / dados.preco) * 100) : 0;
  return dados.modo === 'previa' ? 'em breve' : pct ? `−${pct}%` : 'oferta';
}

const promoReais = v => `R$ ${Number(v).toFixed(2).replace('.', ',')}`;

/** Preço normal riscado e o da promoção em vermelho (pulsando quando está no ar). */
function promoPrecos(dados) {
  if (!(dados.promo && dados.preco && dados.promo < dados.preco)) return '';
  return `<span class="pr-precos"><s>${promoReais(dados.preco)}</s> <b class="pr-novo">${promoReais(dados.promo)}</b></span>`;
}

/** A faixa inteira (selo, nome, texto, preços, contagem e a seta de "Ver oferta"). */
function faixaPromocaoHtml(dados, agora, esc) {
  const selo = promoSeloTexto(dados);
  const contagem = promoContagemHtml(dados, agora);
  const confete = dados.estilo === 'festa' ? '<span class="pr-confete" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>' : '';
  return `<div class="pr-faixa pr-${esc(dados.estilo || 'festa')} pr-${dados.modo}">${confete}
    <span class="pr-selo">${esc(selo)}</span>
    <span class="pr-tx"><small class="pr-oque">Sem anúncios<span class="pr-oque-fim"> para sempre</span></small>${dados.nome ? `<b>${esc(dados.nome)}</b>` : ''}<span class="pr-aviso">${esc(dados.texto)}</span>
      <span class="pr-linha">${promoPrecos(dados)}${contagem ? `<small class="pr-tempo${promoUrgente(dados, agora) ? ' pr-urgente' : ''}" data-pr-tempo>${contagem}</small>` : ''}</span></span>
    ${dados.modo === 'no_ar' ? '<span class="pr-ver"><span class="pr-ver-tx">Ver oferta</span> →</span>' : ''}
  </div>`;
}
