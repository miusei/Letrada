/* =====================================================================
   PUBLICIDADE
   Anúncios do Google AdSense, só onde não atrapalham (regras do Raphael e do AdSense):
   - Janelas de leitura: fim da partida, estatísticas e ranking. O anúncio fica num cartão
     abaixo da janela (#mdAd), separado dos botões, e fica o mesmo enquanto a pessoa troca de
     aba dentro da mesma janela.
   - Computador: um espaço no painel lateral (#sideAd), longe do teclado e do tabuleiro.
   - Nunca durante a partida no celular, em menus cheios de botões, em pop-up ou por cima do jogo.
   - Nada troca sozinho: um lugar só pede anúncio novo quando a pessoa abre a janela de novo
     e depois de ADS.gapMs. Sem número de unidade (ADS.slot) ou com bloqueador, nada aparece.
   ===================================================================== */

const adState = { wanted: null, shown: null, last: {} };
const AD_MODAL_HEIGHT = 100;
const AD_SIDE_HEIGHT = 250;
const AD_SIDE_MEDIA = '(min-width: 1000px)';

/** Quem apoia o jogo (tem o tema do Apoiador) não vê anúncios. */
const supporterAdFree = () => ADS.supportersFree && typeof unlockedLooks === 'function' && unlockedLooks().includes('dourado');
const adsReady = () => !!ADS.slot && !!ADS.client && !supporterAdFree();

/** Um cartão "Publicidade" com uma unidade do AdSense de altura fixa (não empurra a tela). */
function adUnit(height) {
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
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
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

/** Espaço do painel lateral, no computador: pedido uma vez ao abrir o jogo. */
function startSideAd() {
  const slot = $('#sideAd');
  if (!slot || !matchMedia(AD_SIDE_MEDIA).matches || !adAllowed('lateral')) return;
  const box = adUnit(AD_SIDE_HEIGHT);
  slot.append(box);
  slot.hidden = false;
  requestAd(box);
}
