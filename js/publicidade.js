/* =====================================================================
   PUBLICIDADE
   Anúncios do Google AdSense, só onde não atrapalham (regras do Raphael e do AdSense):
   - No texto "Sobre o Letrada", abaixo do jogo: um depois de "Como jogar" (#articleAd) e um
     no fim (#articleAd2, depois das perguntas). Cada um só é pedido quando a pessoa rola até perto.
     Dois é o máximo para o tamanho do texto: anúncio não pode pesar mais que o conteúdo.
   - Janelas de leitura (só com ADS.modais): fim da partida, estatísticas e ranking. O anúncio fica num cartão
     abaixo da janela (#mdAd), separado dos botões, e fica o mesmo enquanto a pessoa troca de
     aba dentro da mesma janela.
   - Computador: um espaço na coluna lateral (#sideAd), longe do teclado e do tabuleiro, com a altura
     reservada desde a abertura (300×250; 300×600 em tela alta, AD_SIDE_TALL_MEDIA). Fica parado
     (sticky) mesmo durante a partida, porque está fora da área de jogo. Só é pedido quando está à
     vista: com a coluna escondida (tela baixa ou estreita), nada é pedido.
   - Celular (ADS.celular): um espaço de altura fixa abaixo do teclado (#phoneAd), só em telas
     altas o bastante para o tabuleiro não perder tamanho por causa dele. Fica vazio durante a
     partida; o anúncio só é pedido depois do fim, com a janela de fim fechada e AD_PHONE_CALM_MS
     sem a pessoa tocar no jogo (contra toque sem querer). Começou outra partida, sai na hora.
   - Nunca durante a partida no celular, em menus cheios de botões, em pop-up ou por cima do jogo.
   - Nada troca sozinho: um lugar só pede anúncio novo quando a pessoa reabre a janela
     e depois de ADS.gapMs. Sem número de unidade (ADS.slot), nada aparece.
   - Cada espaço tem o seu bloco no AdSense (ADS.slots, em js/config.js); sem ele, usa ADS.slot.
   - Com bloqueador de anúncios: um aviso amigável uma única vez (só depois de algumas partidas e nunca
     no meio de uma) e, depois, só uma linha discreta nos lugares onde estaria o anúncio. O jogo nunca trava.
   ===================================================================== */

const adState = { wanted: null, shown: null, last: {} };
const AD_MODAL_HEIGHT = 100;
const AD_SIDE_HEIGHT = 250;
const AD_SIDE_MEDIA = '(min-width: 1000px)';
const AD_SIDE_TALL = 600;              // 300×600 na coluna lateral quando a tela é alta (css/computador.css)
const AD_SIDE_TALL_MEDIA = '(min-width: 1280px) and (min-height: 1040px)';
const AD_LABEL_HEIGHT = 22;            // rótulo "Publicidade" acima da unidade (.ad-reservado em css/base.css)
const AD_CHECK_MS = 8000;              // depois de abrir, tempo para o script do Google carregar (internet lenta)
const AD_NOTICE_RETRY_MS = 4000;
const AD_PROCESS_MS = 6000;            // tempo para o Google marcar a unidade pedida
const AD_NOTICE_TRIES = 150;
const AD_NOTICE_MIN_GAMES = 3;           // o aviso do bloqueador só vem depois de conhecer o jogo
const AD_PHONE_HEIGHT = 50;            // faixa 320×50: a única que cabe sem roubar o tabuleiro
const AD_PHONE_CALM_MS = 2500;         // fim de partida sem janela e sem toque por este tempo (a janela de fim abre antes)
// só no celular em pé e com altura de sobra (abaixo disso o espaço tiraria altura do tabuleiro)
const AD_PHONE_MEDIA = '(max-width: 600px) and (orientation: portrait) and (min-height: 740px)';
let adBlocked = false;
let adsChecked = false;                // o teste do bloqueador já rodou (startAds)

/** Conta "sem anúncios" (apoiou com pelo menos o preço; marcado no servidor). Guardado para não piscar ao abrir. */
const accountAdFree = () => !!((typeof profile !== 'undefined' && profile && profile.sem_anuncios) || store.get('semAnuncios', false));

/** Espaço → chave em ADS.slots (as janelas de leitura dividem um bloco só). */
const AD_PLACES = { lateral: 'lateral', articleAd: 'artigo1', articleAd2: 'artigo2', celular: 'celular' };
/** O bloco do AdSense deste espaço: o próprio (ADS.slots) ou, sem ele, o de reserva (ADS.slot). */
const adSlotFor = place => ((ADS.slots && ADS.slots[AD_PLACES[place] || 'janelas']) || ADS.slot || '');
const adsReady = () => !!ADS.client && (!!ADS.slot || Object.values(ADS.slots || {}).some(Boolean)) && !accountAdFree();

/** No lugar do anúncio, para quem usa bloqueador: uma linha discreta. */
function adBlockedNote() {
  const box = document.createElement('div');
  box.className = 'ad-box ad-note';
  box.innerHTML = `<p>Os anúncios ajudam a manter o Letrada gratuito. Se puder, libere o jogo no seu bloqueador${hasDonationMethods() ? ' ou <button class="linkish" data-ad-support>apoie pelo Pix</button>' : ''} ♥</p>`;
  return box;
}

/** Um cartão "Publicidade" com uma unidade do AdSense de altura fixa (não empurra a tela). */
function adUnit(height, place) {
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
  unit.dataset.adSlot = adSlotFor(place);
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

/** Pode pedir anúncio novo para este lugar? (só uma vez a cada ADS.gapMs e só com um bloco para ele) */
function adAllowed(place) {
  if (!adsReady() || !adSlotFor(place) || Date.now() - (adState.last[place] || 0) < ADS.gapMs) return false;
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
  const box = adUnit(AD_MODAL_HEIGHT, wanted);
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
  syncPhoneAd();
}

/* ---------- celular: espaço fixo abaixo do teclado ---------- */

let phoneAdTimer = null;
let lastGameTouch = 0;
let phoneAdSince = 0;                  // desde quando é hora de mostrar (0: não é)

/** O espaço existe? (liga e desliga pelo ADS.celular; contas sem anúncios não têm o espaço) */
const phoneAdSpace = () => !!ADS.celular && adsReady() && matchMedia(AD_PHONE_MEDIA).matches;
/** Hora de mostrar: partida acabada (letras já viradas), sem janela por cima e com a aba à vista. */
const phoneAdMoment = () => !!(typeof game !== 'undefined' && game && game.over) && !(typeof animating !== 'undefined' && animating)
  && !isModalOpen() && !document.hidden;

/**
 * Reserva (ou tira) o espaço e põe ou tira o anúncio. Chamada a cada desenho da tela, ao abrir e
 * fechar janelas e quando a aba volta. O espaço tem altura fixa: o tabuleiro nunca pula quando o
 * anúncio entra ou sai.
 */
function syncPhoneAd() {
  const slot = $('#phoneAd');
  if (!slot) return;
  const space = phoneAdSpace();
  if (slot.hidden === space) {
    slot.hidden = !space;
    document.documentElement.classList.toggle('ad-celular', space);
    fitBoard();
  }
  clearTimeout(phoneAdTimer);
  if (!space || !phoneAdMoment()) {
    slot.replaceChildren();            // partida em andamento (ou janela aberta): o espaço fica vazio
    phoneAdSince = 0;
    return;
  }
  phoneAdSince = phoneAdSince || Date.now();
  if (slot.childElementCount || !adsChecked) return;   // nada troca sozinho
  const calm = AD_PHONE_CALM_MS - (Date.now() - Math.max(lastGameTouch, phoneAdSince));
  if (calm > 0) {
    phoneAdTimer = setTimeout(syncPhoneAd, calm);
    return;
  }
  const gap = ADS.gapMs - (Date.now() - (adState.last.celular || 0));
  if (gap > 0) {                       // pediu há pouco: espera o intervalo, sem recarregar nada
    phoneAdTimer = setTimeout(syncPhoneAd, gap);
    return;
  }
  if (!adAllowed('celular')) return;
  const box = adUnit(AD_PHONE_HEIGHT, 'celular');
  slot.append(box);
  requestAd(box);
}

// toque ou tecla no jogo: o anúncio espera a pessoa parar (nunca aparece embaixo de um dedo)
document.addEventListener('pointerdown', event => {
  if (event.target.closest('.main')) lastGameTouch = Date.now();
}, { capture: true, passive: true });
document.addEventListener('keydown', () => { lastGameTouch = Date.now(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => syncPhoneAd());
matchMedia(AD_PHONE_MEDIA).addEventListener('change', () => syncPhoneAd());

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

/**
 * Hora de mostrar o aviso do bloqueador: a pessoa já terminou algumas partidas e a de agora acabou
 * de vez. Tabuleiro vazio não serve (ela pode estar digitando), nem o intervalo entre rodadas do
 * versus, palavras do torneio ou palavras da frase (nextStepAction devolve null nessa).
 */
function canShowAdBlockNotice() {
  if (isModalOpen() || !game || gamesPlayed(store.get('stats', {})) < AD_NOTICE_MIN_GAMES) return false;
  const betweenRounds = game.mode === 'torneio' || (game.vs && !game.vs.matchOver);
  return !betweenRounds && nextStepAction() !== null;
}

/** Aviso amigável, uma única vez, quando não atrapalha (veja canShowAdBlockNotice). */
function showAdBlockNotice(tries = 0) {
  if (store.get('adblockAviso', false)) return;
  if (!canShowAdBlockNotice()) {
    if (tries < AD_NOTICE_TRIES) setTimeout(() => showAdBlockNotice(tries + 1), AD_NOTICE_RETRY_MS);
    return;
  }
  store.set('adblockAviso', true);
  openModal(`<div class="adblock-notice">
    <div class="adblock-icon" aria-hidden="true">♥</div>
    <h2>Uma ajudinha para o Letrada?</h2>
    <p>Parece que você usa um bloqueador de anúncios. Tudo bem, o jogo continua funcionando igual!</p>
    <p>O Letrada é gratuito e feito por uma pessoa só. Os anúncios são poucos, ficam fora da partida e nunca abrem por cima do jogo. Se puder, libere o jogo no seu bloqueador${hasDonationMethods() ? ' ou apoie pelo Pix' + (adFreeOfferOn() ? ': quem apoia a partir de ' + formatPrice(adFreePrice().vale) + ' fica sem anúncios para sempre' : '') : ''}.</p>
    <p class="note">Este aviso aparece só desta vez.</p>
    <div class="btns">${hasDonationMethods() ? '<button class="btn" data-ad-support>Apoiar</button>' : ''}<button class="btn pri" data-close>Entendi</button></div>
  </div>`);
  $('#md').onclick = event => { if (event.target.closest('[data-ad-support]')) showDonation(); };
}

/**
 * Espaços com altura fixa (css/base.css, .ad-reservado), para o anúncio chegar sem empurrar nada.
 * O do painel lateral já vem reservado no index.html (está na tela desde o primeiro desenho); os do
 * texto "Sobre" (abaixo da tela) são reservados aqui, ao abrir o jogo.
 */
function reserveAdSpaces() {
  for (const slot of document.querySelectorAll('[data-article-ad]')) {
    slot.classList.add('ad-reservado');
    slot.hidden = false;
  }
}

/** Sem anúncios (conta que apoiou ou sem unidade): o espaço do painel lateral sai. */
function dropSideAdSpace() {
  const side = $('#sideAd');
  if (side && !side.childElementCount) {
    side.hidden = true;
    side.classList.remove('ad-reservado');
  }
}

/**
 * Com bloqueador, o espaço do texto "Sobre" vira só uma linha. Ele encolhe apenas fora da tela
 * (abaixo do que a pessoa vê), para nada pular diante dela; na tela, a linha fica no espaço reservado.
 */
function releaseAdSpace(slot) {
  if (slot.getBoundingClientRect().top > innerHeight) slot.classList.remove('ad-reservado');
}

/** Ao abrir o jogo: reserva os espaços, confere o bloqueador e só então pede os anúncios. */
function startAds() {
  if (!adsReady()) return dropSideAdSpace();
  reserveAdSpaces();
  setTimeout(() => {
    adBlocked = detectAdBlock();
    adsChecked = true;
    if (adBlocked) showAdBlockNotice();
    startSideAd();
    startArticleAd();
    syncPhoneAd();
  }, AD_CHECK_MS);
}

/** Anúncios do texto "Sobre o Letrada": cada espaço só é pedido quando a pessoa rola até perto dele. */
function startArticleAd() {
  for (const slot of document.querySelectorAll('[data-article-ad]')) {
    const show = () => {
      if (slot.childElementCount || !adAllowed(slot.id)) return;
      if (adBlocked) {
        slot.append(adBlockedNote());
        releaseAdSpace(slot);
      } else {
        const box = adUnit(AD_SIDE_HEIGHT, slot.id);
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

/** O espaço está mesmo à vista? (com tamanho, sem estar escondido pelo CSS e dentro da tela) */
function adVisible(slot) {
  const box = slot.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight;
}

let sideAdWatch = null;

/**
 * Espaço da coluna lateral, no computador: pedido uma vez só, ao abrir o jogo, e só se estiver à
 * vista. Escondido (tela baixa, janela estreita), espera aparecer (por exemplo, ao aumentar a
 * janela) e só então pede. Nunca troca sozinho.
 */
function startSideAd() {
  const slot = $('#sideAd');
  if (!slot || slot.childElementCount || !matchMedia(AD_SIDE_MEDIA).matches || !adsReady()) return;
  slot.classList.add('ad-reservado');
  slot.hidden = false;
  if (!adVisible(slot)) {
    if (!sideAdWatch && 'IntersectionObserver' in window) {
      sideAdWatch = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        sideAdWatch.disconnect();
        sideAdWatch = null;
        startSideAd();
      }, { threshold: 0.5 });
      sideAdWatch.observe(slot);
    }
    return;
  }
  if (!adAllowed('lateral')) return;
  const tall = matchMedia(AD_SIDE_TALL_MEDIA).matches && slot.clientHeight >= AD_SIDE_TALL + AD_LABEL_HEIGHT;
  const box = adUnit(tall ? AD_SIDE_TALL : AD_SIDE_HEIGHT, 'lateral');
  slot.append(box);
  requestAd(box);
}

/** "Apoie pelo Pix" na linha que fica no lugar do anúncio. */
document.addEventListener('click', event => {
  if (event.target.closest('#mdAd [data-ad-support], #sideAd [data-ad-support], #phoneAd [data-ad-support], [data-article-ad] [data-ad-support]')) showDonation();
});

/** A conta acabou de ficar "sem anúncios" (ou entrou com ela): tira o que estiver na tela. */
function removeAds() {
  const slot = $('#mdAd');
  if (slot) { slot.replaceChildren(); slot.hidden = true; }
  adState.shown = null;
  if (sideAdWatch) { sideAdWatch.disconnect(); sideAdWatch = null; }
  for (const id of ['#sideAd', '#articleAd', '#articleAd2']) {
    const box = $(id);
    if (box) { box.replaceChildren(); box.hidden = true; box.classList.remove('ad-reservado'); }
  }
  syncPhoneAd();                       // o espaço do celular some junto (o tabuleiro cresce)
}

// conta sem anúncios já conhecida neste aparelho: o espaço lateral sai antes do primeiro desenho
// do jogo (main.js), para a coluna não fechar o buraco diante da pessoa
if (accountAdFree() || !adsReady()) dropSideAdSpace();
