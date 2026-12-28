/* =====================================================================
   ANÚNCIO COM RECOMPENSA NAS DICAS (H5 Games Ads do AdSense, Ad Placement API)
   DESLIGADO até o Google aprovar a conta no beta (ADS.recompensa em js/config.js). Desligado, nada
   daqui roda: nenhuma chamada ao adBreak/adConfig, nenhuma mudança na tag do AdSense e as dicas
   funcionam exatamente como antes (o clique vai direto para askHint, em js/main.js).

   Ligado (ADS.recompensa e ADS.client):
   - cada dica (Revelar, Eliminar e Tema) tem 1 uso grátis por dia, na data de Brasília; o
     contador ('dicasGratis' no store) zera sozinho à meia-noite de Brasília;
   - os usos seguintes oferecem "Ver anúncio para usar", um anúncio por vez, sempre a pedido da
     pessoa (janela de confirmação). A dica continua custando o mesmo (1 tentativa, ou pontos no
     versus): o anúncio só libera o uso além do grátis;
   - só se oferece anúncio para uma dica que vai funcionar (regra do Google: nunca oferecer
     recompensa que não pode ser resgatada);
   - sem anúncio disponível (o Google não chama beforeReward a tempo, ou o adBreakDone vem sem
     'viewed'), a dica sai por nossa conta: o jogador nunca fica preso;
   - anúncio fechado antes do fim (adDismissed): a dica não sai, com um aviso gentil;
   - durante o anúncio a janela de confirmação continua aberta por baixo, então os cronômetros
     ficam parados (tickClock para com janela aberta fora do online), e o som do jogo é desligado;
   - fora: Palavra do dia e torneio (não têm dicas), online (a disputa e o ranking não misturam
     vantagem comprada com tempo de anúncio), Speedrun (sem dicas) e contas sem anúncios.
   ===================================================================== */

const REWARD_STORE_KEY = 'dicasGratis';     // { dia: 'AAAA-MM-DD' (Brasília), usadas: { letter, elim, ctx } }
const REWARD_FREE_PER_DAY = 1;
const REWARD_READY_MS = 1500;               // depois do "Ver anúncio", espera o Google oferecer o anúncio
const REWARD_START_MS = 4000;               // depois de pedir para mostrar, espera o anúncio começar
const REWARD_DONE_MS = 1500;                // depois do fim do anúncio, espera o adBreakDone
const REWARD_FREQUENCY_HINT = '30s';        // data-ad-frequency-hint da tag do AdSense
const REWARD_PILLS = { hLetter: 'letter', hElim: 'elim', hCtx: 'ctx' };
const REWARD_ASK_TEXT = { letter: 'revelar uma letra', elim: 'eliminar letras', ctx: 'ver a dica do tema' };
const REWARD_NO_AD = 'Sem anúncio agora; esta é por nossa conta';
const REWARD_DISMISSED = 'Tudo bem. A dica só sai com o anúncio até o fim';

let rewardSetupDone = false;
let rewardOffer = null;                     // a oferta em andamento (uma por vez)
let rewardAdShowing = false;                // anúncio na tela agora
let rewardSoundBefore = null;

/** A chave está ligada e há editor do AdSense? */
const rewardEnabled = () => !!(typeof ADS !== 'undefined' && ADS.recompensa && ADS.client);

/** Esta partida entra na regra? (fora: Palavra do dia, torneio, online, Speedrun e conta sem anúncios) */
function rewardScope() {
  if (!rewardEnabled() || accountAdFree() || !game) return false;
  return game.mode !== 'daily' && game.mode !== 'torneio' && !game.corrida && !game.arb && !isOnline();
}

/** Usos de hoje (data de Brasília); de outro dia, começa do zero. */
function rewardUsesToday() {
  const saved = store.get(REWARD_STORE_KEY, null);
  const today = brasiliaDate();
  return saved && saved.dia === today && saved.usadas ? saved.usadas : {};
}

/** Conta mais um uso desta dica hoje. */
function countRewardUse(kind) {
  const used = { ...rewardUsesToday() };
  used[kind] = (used[kind] || 0) + 1;
  store.set(REWARD_STORE_KEY, { dia: brasiliaDate(), usadas: used });
}

/**
 * Estado da dica para a regra do anúncio.
 * @param {'letter'|'elim'|'ctx'} kind
 * @returns {'off'|'free'|'ad'} off: regra de sempre; free: o uso grátis de hoje; ad: precisa de anúncio
 */
function hintRewardState(kind) {
  if (!rewardScope()) return 'off';
  return (rewardUsesToday()[kind] || 0) < REWARD_FREE_PER_DAY ? 'free' : 'ad';
}

/** O próximo uso desta dica pede anúncio com recompensa? */
const rewardAvailable = kind => hintRewardState(kind) === 'ad';

/** A dica vai funcionar se for usada agora? (sem isso, nunca se oferece anúncio por ela) */
function hintWouldWork(kind) {
  if (hintBlockReason()) return false;
  if (kind === 'letter') return knownPositions().size < game.L;
  if (kind === 'elim') {
    const states = keyboardStates();
    return [...LETTERS_BY_FREQUENCY].some(ch => !game.ans.n.includes(ch) && states[ch] !== 'a');
  }
  return !!game.ans.ctx && !game.ctx;
}

/**
 * Roda a dica e, dentro da regra, conta o uso de hoje (só se a dica saiu mesmo).
 * Desligado, só roda a dica, como sempre.
 */
function countHintUse(kind, use) {
  if (!rewardScope()) return use();
  const before = game.hints;
  const result = use();
  if (game && game.hints > before) {
    countRewardUse(kind);
    renderHints();                         // a pílula passa de "grátis hoje" para "▶ anúncio"
  }
  return result;
}

/* ---------- Ad Placement API ---------- */

/** A tag do AdSense que a publicidade já carrega (index.html). */
const adsenseScript = () => document.querySelector('script[src*="adsbygoogle.js"]');

/** Atributos da Ad Placement API na tag do AdSense: intervalo entre anúncios e, se pedido, o modo de teste. */
function markAdsenseTag() {
  const tag = adsenseScript();
  if (!tag) return;
  tag.dataset.adFrequencyHint = REWARD_FREQUENCY_HINT;
  if (ADS.recompensaTeste) tag.dataset.adbreakTest = 'on';
}

/**
 * Prepara a Ad Placement API (só com a chave ligada): os atributos da tag do AdSense, as funções
 * adBreak/adConfig do jeito da documentação e o pré-carregamento. Uma vez só, na primeira dica.
 */
function setupRewardAds() {
  if (rewardSetupDone || !rewardEnabled()) return;
  rewardSetupDone = true;
  markAdsenseTag();
  window.adsbygoogle = window.adsbygoogle || [];
  if (typeof window.adBreak !== 'function') window.adBreak = options => window.adsbygoogle.push(options);
  if (typeof window.adConfig !== 'function') window.adConfig = options => window.adsbygoogle.push(options);
  window.adConfig({ preloadAdBreaks: 'on', sound: soundOn ? 'on' : 'off' });
}

// a tag ganha os atributos o quanto antes (o mais seguro é já vir com eles no index.html: guia/anuncios.md)
if (rewardEnabled()) markAdsenseTag();

/** Anúncio começou: som do jogo desligado (os cronômetros param porque a janela segue aberta). */
function rewardAdStarted() {
  rewardAdShowing = true;
  if (rewardSoundBefore === null) rewardSoundBefore = soundOn;
  soundOn = false;
  if (audio && audio.state === 'running') audio.suspend().catch(() => {});
}

/** Anúncio acabou: o som volta como estava. */
function rewardAdEnded() {
  rewardAdShowing = false;
  if (rewardSoundBefore !== null) soundOn = rewardSoundBefore;
  rewardSoundBefore = null;
}

/** A janela de confirmação desta oferta ainda está aberta? */
const rewardDialogOpen = offer => isModalOpen() && !!$(`#md [data-reward="${offer.id}"]`);

/** A pessoa fechou a janela antes do anúncio: nada sai e nada é cobrado. */
function cancelRewardOffer(offer) {
  offer.done = true;
  clearTimeout(offer.timer);
  if (rewardOffer === offer) rewardOffer = null;
}

/** Fecha a oferta: libera a dica (com ou sem aviso) ou avisa que não saiu. */
function finishRewardOffer(offer, outcome) {
  if (rewardOffer !== offer || offer.done) return;
  offer.done = true;
  rewardOffer = null;
  clearTimeout(offer.timer);
  if (rewardAdShowing) rewardAdEnded();
  if (rewardDialogOpen(offer)) closeModal();
  if (outcome === 'dismissed') return toast(offer.dismissedText, 3000);
  if (outcome === 'none') toast(REWARD_NO_AD, 3000);
  offer.use();
}

/** O anúncio não veio a tempo (ou nem existe): a dica sai por nossa conta. */
function rewardFallback(offer) {
  if (offer.done || offer.started) return;
  if (!rewardDialogOpen(offer)) return cancelRewardOffer(offer);   // a pessoa desistiu (X ou Esc)
  finishRewardOffer(offer, 'none');
}

/** Mostra o anúncio (chamado a partir do toque em "Ver anúncio"). */
function showRewardAd(offer) {
  offer.showing = true;
  clearTimeout(offer.timer);
  offer.timer = setTimeout(() => rewardFallback(offer), REWARD_START_MS);
  try {
    offer.showAd();
  } catch (e) {
    rewardFallback(offer);
  }
}

/** Pede ao Google um anúncio com recompensa novo para esta oferta (um adBreak por oportunidade). */
function requestRewardAd(offer) {
  setupRewardAds();
  try {
    window.adConfig({ sound: soundOn ? 'on' : 'off' });
    window.adBreak({
      type: 'reward',
      name: `dica-${offer.kind}`,
      beforeReward(showAdFn) {
        if (offer.done) return;
        offer.showAd = showAdFn;   // mostrado no toque em "Ver anúncio" (ou logo depois, se o Google responder após o toque)
        if (offer.clicked && !offer.showing) showRewardAd(offer);
      },
      beforeAd() {
        if (offer.done) return;
        offer.started = true;
        clearTimeout(offer.timer);
        rewardAdStarted();
      },
      afterAd() {
        if (offer.done) return;
        rewardAdEnded();
        clearTimeout(offer.timer);
        // o adBreakDone vem logo depois; se não vier, decide com o que já se sabe
        offer.timer = setTimeout(() => finishRewardOffer(offer, offer.viewed ? 'viewed' : 'dismissed'), REWARD_DONE_MS);
      },
      adViewed() { offer.viewed = true; },
      adDismissed() { offer.dismissed = true; },
      adBreakDone(info) {
        if (offer.done) return;
        const status = info && info.breakStatus;
        if (offer.viewed || status === 'viewed') return finishRewardOffer(offer, 'viewed');
        if (offer.dismissed || status === 'dismissed') return finishRewardOffer(offer, 'dismissed');
        offer.unavailable = true;              // notReady, timeout, error, noAdPreloaded, frequencyCapped, other…
        if (offer.clicked) rewardFallback(offer);
      },
    });
  } catch (e) {
    offer.unavailable = true;
  }
}

/**
 * Clique numa dica. Com a chave desligada, fora da regra, no uso grátis de hoje ou com a dica
 * bloqueada, devolve false e o jogo segue como sempre (askHint). Senão, cuida do anúncio e, se
 * ele for visto (ou não houver anúncio), chama `use`.
 * @param {'letter'|'elim'|'ctx'} kind
 * @param {() => void} use usa a dica de fato (sem perguntar de novo)
 * @returns {boolean} true se a oferta do anúncio assumiu o clique
 */
function useHintWithReward(kind, use) {
  if (!rewardEnabled() || animating || !rewardAvailable(kind) || !hintWouldWork(kind)) return false;
  const points = game.vs && game.vs.cfg.fmt === 'points';
  const cost = points ? `${Math.abs(VERSUS_POINTS.hint)} pontos` : '1 tentativa';
  offerReward({
    kind, use, title: 'Mais uma dica?', text: `Ver um anúncio curto para ${REWARD_ASK_TEXT[kind]}?`,
    note: `<p class="note">A dica grátis de hoje já foi usada. Ela continua custando ${cost}.</p>`,
  });
  return true;
}

/**
 * Abre a oferta de um anúncio com recompensa: a janela de confirmação e o pedido ao Google.
 * @param {object} o
 * @param {string} o.kind nome curto da recompensa (letter, elim, ctx ou giro)
 * @param {string} o.title título   @param {string} o.text pergunta   @param {string} o.note HTML de apoio
 * @param {string} [o.dismissed] aviso de quem fecha o anúncio antes do fim
 * @param {() => void} o.use entrega a recompensa
 */
function offerReward({ kind, title, text, note, dismissed, use }) {
  if (rewardOffer && !rewardOffer.done) {
    if (rewardDialogOpen(rewardOffer) || rewardOffer.clicked) return;        // a oferta já está na tela
    cancelRewardOffer(rewardOffer);       // "Agora não" antes: um adBreak novo para a oportunidade nova
  }
  const offer = { id: Date.now().toString(36), kind, use, dismissedText: dismissed || REWARD_DISMISSED, showAd: null };
  rewardOffer = offer;
  // no cartão da confirmação curta (css/paineis.css), mas fica aberta enquanto o anúncio carrega e passa
  openModal(`<div class="cf recompensa" data-reward="${offer.id}">
    <i class="cf-ic" aria-hidden="true">${svgIcon(DIALOG_ICONS.bulb)}</i>
    <h2 class="cf-titulo">${title}</h2>
    <p class="cf-tx" id="cfTexto">${text}</p>
    <div class="cf-extra">${note}
      <p class="note recompensa-espera" role="status" hidden>Carregando o anúncio…</p></div>
    <div class="cf-btns"><button class="btn" data-keep>Agora não</button><button class="btn pri" data-reward-yes autofocus>Ver anúncio</button></div>
  </div>`, false, 'confirmar');
  $('#md').onclick = event => {
    if (!event.target.closest('[data-reward-yes]') || offer.clicked) return;
    offer.clicked = true;
    for (const button of $('#md').querySelectorAll('.cf-btns .btn')) button.disabled = true;
    $('#md .recompensa-espera').hidden = false;
    if (offer.unavailable) return rewardFallback(offer);
    if (offer.showAd) return showRewardAd(offer);
    offer.timer = setTimeout(() => rewardFallback(offer), REWARD_READY_MS);
  };
  requestRewardAd(offer);
}

/**
 * Mostra nas pílulas das dicas o estado de hoje (selo "grátis hoje" ou "▶ anúncio") e completa o
 * nome acessível. renderHints chama no fim; desligado (ou fora da regra), tira a marca.
 */
function syncRewardPills() {
  for (const [id, kind] of Object.entries(REWARD_PILLS)) {
    const pill = document.getElementById(id);
    if (!pill) continue;
    let mark = pill.querySelector('.premio');
    const state = pill.disabled ? 'off' : hintRewardState(kind);
    if (state === 'off') {
      if (mark) mark.remove();
      continue;
    }
    if (!mark) {
      mark = document.createElement('small');
      mark.className = 'premio';
      mark.setAttribute('aria-hidden', 'true');
      pill.append(mark);
    }
    mark.dataset.estado = state;
    mark.innerHTML = state === 'free'
      ? '<span class="premio-longo">grátis hoje</span><span class="premio-curto">grátis</span>'
      : '<span class="premio-longo">▶\uFE0E anúncio</span><span class="premio-curto">▶\uFE0E</span>';
    const label = pill.getAttribute('aria-label') || '';
    pill.setAttribute('aria-label', `${label}, ${state === 'free' ? 'grátis hoje' : 'liberada vendo um anúncio curto'}`);
  }
}
