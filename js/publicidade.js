/* =====================================================================
   PUBLICIDADE
   Anúncios do Google AdSense, só onde não atrapalham (regras do Raphael e do AdSense):
   - No texto "Sobre o Letrada", abaixo do jogo: um depois de "Como jogar" (#articleAd) e um
     no fim (#articleAd2, depois das perguntas). Cada um só é pedido quando a pessoa rola até perto.
     Dois é o máximo para o tamanho do texto: anúncio não pode pesar mais que o conteúdo.
   - Janelas de leitura (só com ADS.modais): fim da partida, estatísticas e ranking. O anúncio fica num cartão
     abaixo da janela (#mdAd), separado dos botões, e fica o mesmo enquanto a pessoa troca de
     aba dentro da mesma janela.
   - Computador: um espaço no painel lateral (#sideAd), longe do teclado e do tabuleiro.
   - Nunca durante a partida no celular, em menus cheios de botões, em pop-up ou por cima do jogo.
   - Nada troca sozinho: um lugar só pede anúncio novo quando a pessoa reabre a janela
     e depois de ADS.gapMs. Sem número de unidade (ADS.slot), nada aparece.
   - Com bloqueador de anúncios: um aviso amigável uma única vez (nunca no meio da partida) e,
     depois, só uma linha discreta nos lugares onde estaria o anúncio. O jogo nunca trava.
   ===================================================================== */

const adState = { wanted: null, shown: null, last: {} };
const AD_MODAL_HEIGHT = 100;
const AD_SIDE_HEIGHT = 250;
const AD_SIDE_MEDIA = '(min-width: 1000px)';
const AD_CHECK_MS = 8000;              // depois de abrir, tempo para o script do Google carregar (internet lenta)
const AD_NOTICE_RETRY_MS = 4000;
const AD_PROCESS_MS = 6000;            // tempo para o Google marcar a unidade pedida
const AD_NOTICE_TRIES = 150;
let adBlocked = false;

/** Conta "sem anúncios" (apoiou com pelo menos o preço; marcado no servidor). Guardado para não piscar ao abrir. */
const accountAdFree = () => !!((typeof profile !== 'undefined' && profile && profile.sem_anuncios) || store.get('semAnuncios', false));
const adsReady = () => !!ADS.slot && !!ADS.client && !accountAdFree();

/** No lugar do anúncio, para quem usa bloqueador: uma linha discreta. */
function adBlockedNote() {
  const box = document.createElement('div');
  box.className = 'ad-box ad-note';
  box.innerHTML = `<p>Os anúncios ajudam a manter o Letrada gratuito. Se puder, libere o jogo no seu bloqueador${hasDonationMethods() ? ' ou <button class="linkish" data-ad-support>apoie pelo Pix</button>' : ''} ♥</p>`;
  return box;
}

/** Um cartão "Publicidade" com uma unidade do AdSense de altura fixa (não empurra a tela). */
function adUnit(height) {
  if (adBlocked) return adBlockedNote();
  const box = document.createElement('div');
  box.className = 'ad-box';
  const label = document.createElement('span');
  label.className = 'ad-label';
  label.textContent = 'Publicidade';
  const unit = document.createElement('ins');
  unit.className = 'adsbygoogle';
  unit.style.cssText = `display:block;width:100%;height:${height}px`;
  unit.dataset.adClient = ADS.client;
  unit.dataset.adSlot = ADS.slot;
  box.append(label, unit);
  return box;
}

/** Pede o anúncio ao AdSense (sem o script do Google, por bloqueador ou sem internet, só some). */
function requestAd(box) {
  if (adBlocked) return;
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
    checkAdProcessed(box);
  } catch (e) {
    box.remove();
  }
}

/** Pode pedir anúncio novo para este lugar? (só uma vez a cada ADS.gapMs) */
function adAllowed(place) {
  if (!adsReady() || Date.now() - (adState.last[place] || 0) < ADS.gapMs) return false;
  adState.last[place] = Date.now();
  return true;
}

/**
 * As janelas de leitura chamam isto logo depois de abrir. openModal() zera o pedido, então
 * qualquer outra janela fica sem anúncio; a mesma janela (trocando de aba) mantém o mesmo.
 */
function modalAd(place) {
  if (!ADS.modais) return;
  adState.wanted = place;
}

/** Depois de cada troca de janela: mantém, tira ou põe o cartão de anúncio. */
function syncModalAd() {
  const slot = $('#mdAd');
  if (!slot) return;
  const wanted = isModalOpen() ? adState.wanted : null;
  if (wanted === adState.shown) return;
  slot.replaceChildren();
  slot.hidden = true;
  adState.shown = null;
  if (!wanted || !adAllowed(wanted)) return;
  const box = adUnit(AD_MODAL_HEIGHT);
  slot.append(box);
  slot.hidden = false;
  adState.shown = wanted;
  requestAd(box);
}

/** openModal/closeModal avisam aqui; uma janela nova tem até o fim desta tarefa para pedir anúncio. */
function onModalChange() {
  adState.wanted = null;
  if (isModalOpen()) queueMicrotask(syncModalAd);
  else syncModalAd();                  // fechou: o cartão sai junto, na hora
}

/**
 * Há bloqueador? Três sinais juntos, para pegar os tipos comuns:
 * 1. o script do Google não carregou (bloqueio de rede: extensões, Brave, Opera, DNS como Pi-hole);
 * 2. uma "isca" com nomes de anúncio foi escondida (filtros que escondem elementos da página);
 * 3. (em checkAdProcessed) o Google não processou uma unidade pedida (bloqueadores que trocam o
 *    script por um falso, que finge ter carregado).
 * Sem internet, não conta como bloqueador.
 */
function detectAdBlock() {
  if (!navigator.onLine) return false;
  const scriptMissing = !(window.adsbygoogle && window.adsbygoogle.loaded);
  return scriptMissing || baitHidden();
}

/** Isca: um bloco com nomes que os filtros de anúncio escondem (não é anúncio; só existe por um instante). */
function baitHidden() {
  const bait = document.createElement('div');
  bait.className = 'adsbox ad-banner textads banner-ads pub_300x250 ad-placement';
  bait.setAttribute('aria-hidden', 'true');
  bait.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:2px;height:2px;';
  bait.innerHTML = '&nbsp;';
  document.body.append(bait);
  const style = getComputedStyle(bait);
  const hidden = bait.offsetHeight === 0 || style.display === 'none' || style.visibility === 'hidden';
  bait.remove();
  return hidden;
}

/** Sinal 3: o Google de verdade marca cada unidade que recebe; um script falso, não. */
function checkAdProcessed(box) {
  setTimeout(() => {
    const unit = box.querySelector('ins.adsbygoogle');
    if (adBlocked || !unit || !box.isConnected || !navigator.onLine || unit.hasAttribute('data-adsbygoogle-status')) return;
    adBlocked = true;
    box.replaceWith(adBlockedNote());
    showAdBlockNotice();
  }, AD_PROCESS_MS);
}

/** Aviso amigável, uma única vez, quando não atrapalha (fora de janela e fora de partida em andamento). */
function showAdBlockNotice(tries = 0) {
  if (store.get('adblockAviso', false)) return;
  const playing = game && !game.over && game.g.length > 0;
  if (isModalOpen() || playing) {
    if (tries < AD_NOTICE_TRIES) setTimeout(() => showAdBlockNotice(tries + 1), AD_NOTICE_RETRY_MS);
    return;
  }
  store.set('adblockAviso', true);
  openModal(`<div class="adblock-notice">
    <div class="adblock-icon" aria-hidden="true">♥</div>
    <h2>Uma ajudinha para o Letrada?</h2>
    <p>Parece que você usa um bloqueador de anúncios. Tudo bem, o jogo continua funcionando igual!</p>
    <p>O Letrada é gratuito e feito por uma pessoa só. Os anúncios são poucos, ficam fora da partida e nunca abrem por cima do jogo. Se puder, libere o jogo no seu bloqueador${hasDonationMethods() ? ' ou apoie pelo Pix: quem apoia a partir de ' + formatPrice(adFreePrice().vale) + ' fica sem anúncios para sempre' : ''}.</p>
    <p class="note">Este aviso aparece só desta vez.</p>
    <div class="btns">${hasDonationMethods() ? '<button class="btn" data-ad-support>Apoiar</button>' : ''}<button class="btn pri" data-close>Entendi</button></div>
  </div>`);
  $('#md').onclick = event => { if (event.target.closest('[data-ad-support]')) showDonation(); };
}

/** Ao abrir o jogo: confere o bloqueador e só então monta o espaço do painel lateral. */
function startAds() {
  if (!adsReady()) return;
  setTimeout(() => {
    adBlocked = detectAdBlock();
    if (adBlocked) showAdBlockNotice();
    startSideAd();
    startArticleAd();
  }, AD_CHECK_MS);
}

/** Anúncios do texto "Sobre o Letrada": cada espaço só é pedido quando a pessoa rola até perto dele. */
function startArticleAd() {
  for (const slot of document.querySelectorAll('[data-article-ad]')) {
    const show = () => {
      if (slot.childElementCount || !adAllowed(slot.id)) return;
      if (adBlocked) slot.innerHTML = adBlockedNote();
      else {
        const box = adUnit(AD_SIDE_HEIGHT);
        slot.append(box);
        requestAd(box);
      }
      slot.hidden = false;
    };
    if (!('IntersectionObserver' in window)) {
      show();
      continue;
    }
    const watch = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        watch.disconnect();
        show();
      }
    }, { rootMargin: '300px' });
    watch.observe(slot.previousElementSibling || slot.parentElement);   // o espaço escondido não aparece para o observador
  }
}

/** Espaço do painel lateral, no computador: pedido uma vez ao abrir o jogo. */
function startSideAd() {
  const slot = $('#sideAd');
  if (!slot || !matchMedia(AD_SIDE_MEDIA).matches || !adAllowed('lateral')) return;
  const box = adUnit(AD_SIDE_HEIGHT);
  slot.append(box);
  slot.hidden = false;
  requestAd(box);
}

/** "Apoie pelo Pix" na linha que fica no lugar do anúncio. */
document.addEventListener('click', event => {
  if (event.target.closest('#mdAd [data-ad-support], #sideAd [data-ad-support], [data-article-ad] [data-ad-support]')) showDonation();
});

/** A conta acabou de ficar "sem anúncios" (ou entrou com ela): tira o que estiver na tela. */
function removeAds() {
  const slot = $('#mdAd');
  if (slot) { slot.replaceChildren(); slot.hidden = true; }
  adState.shown = null;
  for (const id of ['#sideAd', '#articleAd', '#articleAd2']) {
    const box = $(id);
    if (box) { box.replaceChildren(); box.hidden = true; }
  }
}
