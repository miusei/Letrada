/**
 * Letrada — faixa da promoção de "sem anúncios" no jogo.
 *
 * Diferente dos outros avisos: aparece só enquanto a promoção está no ar (ou nos dias de aviso
 * antecipado que o painel escolher), com visual próprio, animado (parado com "Reduzir animações")
 * e contagem regressiva. Some durante a partida e volta quando ela termina; quem fecha não vê mais
 * aquela fase (a prévia fechada não esconde a faixa do dia). Contas sem anúncios não veem.
 * Tocar abre a janela de apoio com "Sem anúncios" escolhido.
 * Celular em pé: a faixa é uma linha só (selo, preço, contagem e seta), no lugar logo abaixo do
 * cabeçalho, sem cobrir as abas de modo nem o seletor de letras. Aparece só se já estava pronta
 * ao abrir (chegar depois faria a tela pular) e fica até a primeira partida desta abertura dar
 * lugar a outra; durante essa partida fica parada (sem animação). Depois recolhe para um selo com
 * o desconto no coração do topo, que abre a oferta. Assim o tabuleiro nunca muda de tamanho no
 * meio de uma partida.
 * Os dados vêm de preco_apoio (uma vez por abertura); o desenho está em js/faixa-promocao.js.
 */

let promoTick = null;
let promoAtual = null;   // o que está na faixa agora: { modo, id, ... }
let promoRecolhida = false;    // celular: a primeira partida já deu lugar a outra; a faixa virou o selo do coração
let promoNaAbertura = null;    // celular: havia promoção para mostrar quando o jogo abriu? (null: ainda não sabe)
let promoPrimeira = null;      // celular: a primeira partida começada nesta abertura (a faixa fica até ela sair)

/** O que mostrar agora pelos dados guardados (ou nada). Confere as datas no aparelho também. */
function promoParaMostrar(agora = Date.now()) {
  if (accountAdFree() || !serverEnabled() || !adFreeOfferOn()) return null;   // a faixa é da oferta de "sem anúncios"
  const p = store.get('precoApoio', {}), fechadas = store.get('promoFechada', []);
  const no = p.aviso && p.promo && new Date(p.aviso.fim) > agora ? { ...p.aviso, modo: 'no_ar', promo: p.promo, preco: p.preco } : null;
  const pre = !no && p.previa && new Date(p.previa.inicio) > agora ? { ...p.previa, modo: 'previa' } : null;
  const dados = no || pre;
  return dados && !fechadas.includes(`${dados.id}:${dados.modo}`) ? dados : null;
}

/** Durante a partida (já tem palpite e não acabou) a faixa fica guardada. */
const promoNaPartida = () => !!(game && game.g.length && !game.over);

/** A partida começou de algum jeito (letra digitada, palpite ou dica)? */
const promoPartidaComecou = () => !!(game && (game.g.length || game.hints || (game.cur && game.cur.trim())));

/** Celular: a faixa pode aparecer agora? Só se já estava pronta ao abrir e até a primeira partida dar lugar a outra. */
function promoFaixaNoCelular() {
  if (promoRecolhida || promoNaAbertura !== true) return false;
  if (!promoPrimeira && promoPartidaComecou()) promoPrimeira = game;
  if (promoPrimeira && game !== promoPrimeira) promoRecolhida = true;
  return !promoRecolhida;
}

/** Selo do coração do topo: o desconto da promoção no ar quando a faixa não está à vista. */
function syncPromoSelo(dados, faixaAVista) {
  const heart = $('#bSupport');
  if (!heart) return;
  const selo = dados && dados.modo === 'no_ar' && !faixaAVista ? promoSeloTexto(dados) : '';
  heart.classList.toggle('promo-selo', !!selo);
  if (selo) heart.dataset.selo = selo;
  else delete heart.dataset.selo;
  heart.setAttribute('aria-label', selo ? `Apoiar o Letrada: sem anúncios com ${selo}` : 'Apoiar o Letrada');
}

/** Coração do topo: com a promoção no ar, abre a oferta de "sem anúncios" (e conta o toque). */
function openSupportFromHeader() {
  const dados = promoParaMostrar();
  if (!dados || dados.modo !== 'no_ar') return showDonation();
  promoEvento('clique', dados);
  showDonation('sem');
}

/** Mostra, atualiza ou esconde a faixa. Chamada ao desenhar a tela e quando o preço chega. */
function syncPromo() {
  const el = $('#promo');
  if (!el) return;
  const disponivel = promoParaMostrar();
  const aVista = isPhoneLayout() ? promoFaixaNoCelular() : !promoNaPartida();
  const dados = aVista ? disponivel : null;
  syncPromoSelo(disponivel, !!dados);
  el.classList.toggle('pr-quieta', promoNaPartida());     // no celular ela fica na partida: parada
  const chave = dados ? `${dados.id}:${dados.modo}:${dados.texto}:${dados.estilo}` : '';
  if (chave === (promoAtual && promoAtual.chave)) return;
  promoAtual = dados ? { ...dados, chave } : null;
  clearInterval(promoTick);
  if (!dados) {
    if (!el.hidden) { el.hidden = true; fitBoard(); }
    return;
  }
  el.innerHTML = `<button class="pr-abrir" data-promo-abrir ${dados.modo === 'previa' ? 'disabled' : ''}
      aria-label="${escapeHtml(dados.modo === 'previa' ? 'Promoção em breve' : 'Ver a promoção de sem anúncios')}">${faixaPromocaoHtml(dados, Date.now(), escapeHtml)}</button>
    <button class="pr-x" data-promo-fechar aria-label="Fechar o aviso da promoção">${svgIcon('<path d="M6 6l12 12M18 6L6 18"/>')}</button>`;
  el.hidden = false;
  fitBoard();
  promoEvento('visto');
  promoTick = setInterval(promoContar, 1000);
}

/** Atualiza a contagem; quando chega a zero, busca o preço de novo (a promoção começou ou acabou). */
function promoContar() {
  const tempo = $('#promo [data-pr-tempo]');
  if (!promoAtual) return clearInterval(promoTick);
  const fim = new Date(promoAtual.modo === 'previa' ? promoAtual.inicio : promoAtual.fim);
  if (fim <= Date.now()) {
    clearInterval(promoTick);
    promoAtual = null;
    priceFetched = false;
    return refreshAdFreePrice().finally(syncPromo);
  }
  if (tempo) {
    tempo.innerHTML = promoContagemHtml(promoAtual, Date.now());
    tempo.classList.toggle('pr-urgente', promoUrgente(promoAtual, Date.now()));
  }
}

/**
 * Conta quem viu, tocou e fechou, uma vez por aparelho (só na promoção no ar).
 * @param {string} evento 'visto', 'clique' ou 'fechou'
 * @param {object} [dados] a promoção (padrão: a que está na faixa)
 */
function promoEvento(evento, dados = promoAtual) {
  if (!dados || dados.modo !== 'no_ar') return;
  const feitos = store.get('promoEventos', {}), chave = String(dados.id), lista = feitos[chave] || [];
  if (lista.includes(evento)) return;
  feitos[chave] = [...lista, evento];
  store.set('promoEventos', feitos);
  rpc('promo_evento', { id: dados.id, evento }).catch(() => {});
}

function fecharPromo() {
  if (!promoAtual) return;
  promoEvento('fechou');
  store.set('promoFechada', [...store.get('promoFechada', []).slice(-9), `${promoAtual.id}:${promoAtual.modo}`]);
  syncPromo();
}

function initPromo() {
  const el = $('#promo');
  if (!el) return;
  el.addEventListener('click', event => {
    if (event.target.closest('[data-promo-fechar]')) return fecharPromo();
    if (event.target.closest('[data-promo-abrir]') && promoAtual && promoAtual.modo === 'no_ar') {
      promoEvento('clique');
      showDonation('sem');
    }
  });
  promoNaAbertura = !!promoParaMostrar();         // celular: a faixa só aparece se já estava pronta ao abrir
  syncPromo();                                    // com o preço guardado, aparece na hora
  if (serverEnabled() && !accountAdFree()) setTimeout(() => refreshAdFreePrice().finally(syncPromo), 2500);
}
