/**
 * Letrada — ponto de entrada: liga os eventos da tela e inicia o jogo.
 * Carregado por último, quando todas as funções dos outros arquivos já existem.
 */

/* =====================================================================
   EVENTOS DA TELA PRINCIPAL
   ===================================================================== */

/**
 * Gaveta de modos (showModesSheet, em js/janelas.js). Enquanto ela não existir, abre o menu de
 * modos antigo.
 */
function openModesSheet() {
  if (typeof window.showModesSheet === 'function') return window.showModesSheet();
  return showModesMenu();
}

/**
 * Menu ☰ do cabeçalho (showMoreMenu, em js/janelas.js): Nova partida, Novidades, Como jogar,
 * Configurações… Enquanto ele não existir, abre as Configurações.
 */
function openMoreMenu() {
  if (typeof window.showMoreMenu === 'function') return window.showMoreMenu();
  return showSettings();
}

$('#modes').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if ('more' in button.dataset) { closeSizeMenu(); openModesSheet(); }
  else if ('tam' in button.dataset) toggleSizeMenu();
  else if (button.dataset.tamOp) {
    const value = button.dataset.tamOp === 'auto' ? 'auto' : Number(button.dataset.tamOp);
    closeSizeMenu(true);
    chooseWordLength(value);
  } else if ('adj' in button.dataset) { closeSizeMenu(); showSoloRules(); }
  else if (button.dataset.m) setMode(button.dataset.m);
});
// o menu do chip de tamanho fecha ao tocar fora dele ou com Esc (o foco volta ao chip)
document.addEventListener('click', event => {
  if (!event.target.closest('#tamMenu, #modes [data-tam]')) closeSizeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.getElementById('tamMenu')) { event.stopImmediatePropagation(); closeSizeMenu(true); }
}, true);

/** A partida atual já começou (palpite ou dica) e ainda não acabou? A mesma regra da Nova partida. */
const gameInProgress = () => !!(game && !game.over && (game.g.length > 0 || game.hints > 0 || (game.vs && game.vs.round > 1)));

/**
 * Chip de tamanho ("5 letras ⌄"): troca o número de letras. A partida em andamento fica guardada
 * naquele tamanho (pauseCurrentGame) e volta quando a pessoa escolhe o tamanho de novo;
 * a que não pode ser guardada pede confirmação, como o botão de Nova partida.
 * @param {number|'auto'} value tamanho escolhido (um dos lengthOptions)
 */
function chooseWordLength(value) {
  const options = lengthOptions(), from = currentLengthOption();
  const at = options.indexOf(from), next = options.indexOf(value);
  if (next < 0 || next === at) return;
  const sizeName = size => (size === 'auto' ? 'Qualquer tamanho' : `${size} letras`);
  const switchSize = () => {
    pauseCurrentGame(sizePauseKey(mode, from));
    lengthPref[mode] = value;
    store.set('lens', lengthPref);
    queueIntro(next > at ? 'grow' : 'shrink');
    const back = takePausedGame(mode, sizePauseKey(mode, value));
    if (back) {
      game = { ...back, anim: -1, used: -1 };
      afterStateChange();
      toast(`${sizeName(value)}: partida retomada`);
    } else {
      newGame();
    }
    bumpLengthLabel();
  };
  if (!gameInProgress() || canPauseGame()) return switchSize();
  openModal(`<h2>Abandonar esta partida?</h2>
    <p>Trocar para ${sizeName(value).toLowerCase()} descarta a palavra atual.</p>
    <div class="btns"><button class="btn" data-keep>Continuar jogando</button><button class="btn pri" data-restart>Trocar</button></div>`);
  pendingRestart = switchSize;
}

$('#board').addEventListener('click', event => {
  const tile = event.target.closest('.tile');
  if (!tile || !game) return;
  if (tile.dataset.i !== undefined) return selectCell(+tile.dataset.i);   // linha em edição
  if (tile.dataset.r !== undefined) showWhoTyped(+tile.dataset.r, tile);  // palpite já feito
});

$('#kb').addEventListener('click', event => {
  const button = event.target.closest('[data-k]');
  if (!button) return;
  const key = button.dataset.k;
  if (key === 'Enter') submitGuess();
  else if (key === 'Backspace') eraseLetter();
  else typeLetter(key);
});

/** Como cada dica se chama na pergunta de confirmação. */
const HINT_ASK_NAMES = { letter: 'Revelar uma letra', elim: 'Eliminar letras', ctx: 'A dica do tema' };
const HINT_NO_ASK_KEY = 'dicaSemPerguntar';

/**
 * Dica pedida pelo botão. Na primeira vez, confirma o custo (tentativa ou, no versus por
 * pontos, pontos): o botão fica na zona do polegar, logo acima do teclado. Com "Não perguntar
 * de novo" marcado (vem marcado), as próximas vão direto. Dica bloqueada vai direto para useHint,
 * que diz o motivo.
 * @param {'letter'|'elim'|'ctx'} kind
 */
function askHint(kind) {
  if (!game || animating || store.get(HINT_NO_ASK_KEY, false) || hintBlockReason()) return useHint(kind);
  const points = game.vs && game.vs.cfg.fmt === 'points';
  const cost = points ? `${Math.abs(VERSUS_POINTS.hint)} pontos` : '1 tentativa';
  openModal(`<h2>Usar a dica?</h2><p>${HINT_ASK_NAMES[kind]} custa ${cost}.</p>
    <label class="ask-again"><input type="checkbox" id="hintNoAsk" checked> Não perguntar de novo</label>
    <div class="btns"><button class="btn" data-keep>Agora não</button><button class="btn pri" data-hint-yes>Usar a dica</button></div>`);
  $('#md').onclick = event => {
    if (!event.target.closest('[data-hint-yes]')) return;
    if ($('#hintNoAsk').checked) store.set(HINT_NO_ASK_KEY, true);
    closeModal();
    useHint(kind);
  };
}

$('#hLetter').addEventListener('click', () => askHint('letter'));
$('#hElim').addEventListener('click', () => askHint('elim'));
$('#hCtx').addEventListener('click', () => askHint('ctx'));

$('#hAgain').addEventListener('click', () => { const next = nextStepAction(); if (next) next.run(); });

/** Começa outra partida. Se a atual já tem palpites, pergunta antes de descartar. */
function startNewFromHeader() {
  const start = () => { newGame(); toast(game.vs ? 'Nova disputa' : 'Nova partida'); };
  if (game.mode === 'daily') {
    if (game.over) return setMode('classic');
    return toast('A Palavra do dia é uma só. Termine esta ou jogue o Clássico');
  }
  if (!gameInProgress()) return start();
  openModal(`<h2>${game.vs ? 'Abandonar a disputa?' : 'Abandonar esta partida?'}</h2>
    <p>${game.vs ? 'O placar atual será perdido.' : 'A palavra atual será descartada.'}</p>
    <div class="btns"><button class="btn" data-keep>Continuar jogando</button><button class="btn pri" data-restart>${game.vs ? 'Nova disputa' : 'Nova partida'}</button></div>`);
  pendingRestart = start;
}
let pendingRestart = null;
$('#bNew').addEventListener('click', startNewFromHeader);
$('#bStats').addEventListener('click', () => showStats());
$('#bMenu').addEventListener('click', openMoreMenu);
$('#bSupport').addEventListener('click', openSupportFromHeader);   // com promoção no ar, abre a oferta (promocao.js)

/* =====================================================================
   EVENTOS DAS JANELAS
   Botões comuns a várias janelas. Os formulários têm o próprio clique
   (ver bindForm em janelas.js).
   ===================================================================== */

const MODAL_ACTIONS = {
  view: (button, data) => showModesMenu(data.view),
  tourList: () => showTournaments(),
  pick: (button, data) => {
    if (button.getAttribute('aria-disabled')) {
      return toast(data.pick === 'names' ? 'O tema Nomes chega em breve' : 'Novos temas chegando em breve');
    }
    closeModal();
    setMode(data.pick);
  },
  helpMore: () => { showHelp(true); },
  share: () => shareResult(),
  unlockTry: (button, data) => useUnlockedLook(data.unlockTry),
  shareImage: () => shareResultImage(),
  new: () => { if (isOnline()) return requestRematch(); closeModal(); newGame(game.mode); },
  next: () => { closeModal(); nextRound(); },
  exit: () => { closeModal(); setMode('classic'); },
  leave: () => { closeModal(); leaveOnline(); mode = 'classic'; store.set('mode', mode); game = null; newGame('classic'); },
  donate: () => showDonation(),
  feedback: (button, data) => showFeedback(null, data.feedback === 'ajuda' ? () => showHelp(true) : showSettings),
  reportWord: () => reportWordProblem(),
  collection: () => showStats('colecao'),
  selo: (button, data) => toggleBadge(Number(data.selo)),
  badgePicker: () => showBadgePicker(),
  replies: () => showReplies(store.get('fbReplies', []), false),
  keep: () => closeModal(),
  news: () => showNews(),
  appearance: () => showAppearance(),
  backup: () => showBackup(),
  ranking: () => showRanking('dia'),
  copyId: () => profile && profile.codigo && copyText('#' + profile.codigo, 'ID copiado: #' + profile.codigo),
  login: () => signInWithGoogle(),
  logout: () => signOut(),
  nick: () => showNickname(false),
  friends: () => showFriends(),
  accountOpen: () => showAccount(),
  delacct: () => confirmDeleteAccount(),
  restart: () => { closeModal(); if (pendingRestart) pendingRestart(); pendingRestart = null; },
  reset: () => confirmResetStats(),
};

$('#ov').addEventListener('click', event => {
  if (event.target === $('#ov') || event.target.closest('[data-close]')) return closeModal();
  const button = event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  const action = Object.keys(MODAL_ACTIONS).find(name => name in data);
  if (action) MODAL_ACTIONS[action](button, data);
});

/* =====================================================================
   TECLADO FÍSICO
   ===================================================================== */

/** O foco chegou a um botão pelo Tab (e não pelo toque, pelo mouse ou digitando o palpite)? */
let tabbedFocus = false;
document.addEventListener('pointerdown', () => { tabbedFocus = false; }, true);

document.addEventListener('keydown', event => {
  if (event.key === 'Tab') tabbedFocus = true;
  if (event.key === 'Escape' && isModalOpen()) return closeModal();
  if (isModalOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
  // quem chegou a um botão pelo Tab (fora do teclado do jogo): o Enter aciona o botão, não o palpite
  if (event.key === 'Enter' && tabbedFocus && event.target.closest && event.target.closest('button, a[href]') && !event.target.closest('#kb')) return;
  switch (event.key) {
    case 'Enter': event.preventDefault(); submitGuess(); break;
    case 'Backspace': eraseLetter(); break;
    case 'Delete': clearSelectedCell(); break;
    case 'ArrowLeft': moveCursor(-1); break;
    case 'ArrowRight': moveCursor(1); break;
    default: {
      const letter = normalizeWord(event.key);
      if (letter.length === 1 && event.key.length === 1) { tabbedFocus = false; typeLetter(chaosPhysicalLetter(letter)); }
    }
  }
});

/* =====================================================================
   INÍCIO
   ===================================================================== */

/** Retoma a partida salva quando possível; senão começa uma nova. */
function startApp(hotData) {
  const saved = (hotData && hotData.G) || store.get('game', null);
  // O jogo abre na Palavra do dia enquanto a de hoje não foi jogada; depois, no último modo usado.
  // Quem estava no meio de uma partida (ou recarregou para atualizar) continua de onde parou.
  const midGame = saved && !saved.over && saved.mode === mode && saved.g && (saved.g.length > 0 || !!(saved.frase && saved.frase.feitas.length));
  if (!(hotData && hotData.G) && !midGame && dailyAvailable() && isSoloMode(mode)) {
    mode = dailyDoneToday() ? (mode === 'daily' ? 'classic' : mode) : 'daily';
  }
  if (mode === 'daily' && !dailyAvailable()) mode = 'classic';   // sem internet ou sem a lista completa
  const canResume = saved && saved.ans && saved.mode === mode && saved.mode !== 'daily' && !saved.over && WORD_SOURCES[saved.src]
    && !(saved.coop && saved.coop.type === 'online') && 'tm' in saved;

  queueIntro('open');                     // o jogo abre com o tabuleiro caindo no lugar (animacoes.js)
  if (canResume) {
    game = { ...saved, anim: -1, used: -1 };
    render();
  } else {
    const savedLocalGroup = saved && saved.coop && saved.coop.type === 'local' && saved.mode === mode;
    if (!isSoloMode(mode) && !savedLocalGroup) mode = 'classic';   // online não continua após recarregar
    if (mode === 'versus' && saved && saved.vs) {
      game = saved;
      if (saved.vs.matchOver) startMatch(saved.coop);
      else nextRound();
    } else if (mode === 'coop' && saved && saved.coop) {
      game = saved;
      newGame('coop', { ...saved.coop, turn: 0 });
    } else {
      newGame();
    }
  }

  const firstVisit = !store.get('seen', false);
  if (firstVisit) { store.set('seen', true); showHelp(); armIconTour(); }   // fechou o Como jogar: tour dos ícones (tela.js)
  maybeShowNews(firstVisit);
  // recarregou no meio de uma sala online: volta para ela; senão, um link de sala entra direto (convites.js)
  if (!resumeOnlineSession()) openRoomFromLink();
}

/** Liga o modo offline (não no visualizador do Claude). */
function registerServiceWorker() {
  try {
    const isPreview = /claude\.ai|claudeusercontent/.test(location.hostname);
    if ('serviceWorker' in navigator && location.protocol === 'https:' && !isPreview) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* sem modo offline */ });
    }
  } catch (e) { /* navegador sem suporte */ }
}

/** Abre o jogo na hora. A lista completa de palavras chega em seguida; até lá
    vale a lista embutida, e um Enter na Palavra do dia ou no Clássico espera por ela. */
async function boot(hotData) {
  // chegou de um endereço antigo com o progresso: grava e abre de novo já com ele (servicos.js)
  if (arrivingWithProgress() && await receiveMovedProgress()) { location.reload(); return; }
  initServer();
  checkAchievements(true);                 // quem já tinha feito algo antes das conquistas: entra sem aviso
  setTimeout(loadMeanings, 4000);          // verbetes (~150 KB) depois que o jogo já abriu
  wordsLoading = loadExternalData().catch(() => {}).then(onWordsLoaded);
  startApp(hotData);
  initPromo();                             // faixa da promoção de "sem anúncios" (promocao.js)
  startAds();                              // anúncios: bloqueador e espaço do painel lateral (publicidade.js)
  afterMove();
  moveToNewSite();                         // aberto por um endereço antigo: vai para o oficial
}

setCustomLooks(store.get('customLooks', []));     // aparências do painel guardadas da última vez (funciona sem internet)
applySkin(currentSkin());                 // nas datas comemorativas, o tema da festa (aparencia.js)
applyAnim(store.get('anim', 'padrao'));
applyTheme(store.get('theme', 'auto'));
$('#upd').addEventListener('click', e => {
  if (e.target.closest('[data-update]')) applyUpdate();
  if (e.target.closest('[data-update-later]')) { $('#upd').hidden = true; newerVersion = null; }
});
checkForUpdate();
watchServiceWorkerUpdates();
setInterval(checkForUpdate, 10 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkForUpdate(); moveToNewSite(); } });
$('#side').addEventListener('click', e => { if (e.target.closest('[data-go-daily]')) setMode('daily'); });
$('#bReport').hidden = !serverEnabled();   // sem servidor, a mensagem não teria para onde ir
$('#bReport').addEventListener('click', () => showFeedback({ tipo: 'erro', texto: '' }, closeModal));
$('#ann').addEventListener('click', e => {
  if (e.target.closest('[data-ann-close]')) return closeAnnouncementBar();
  const go = e.target.closest('[data-ann-go]');
  if (go) { closeAnnouncementBar(); runAnnouncementAction(go.dataset.annGo); }
  if (e.target.closest('a.ann-go')) closeAnnouncementBar();
});
$('#info').addEventListener('click', e => {
  if (e.target.closest('[data-react-open]')) return toggleReactionMenu();
  const reaction = e.target.closest('[data-react]');
  if (reaction) return sendReaction(+reaction.dataset.react);
  if (!e.target.closest('[data-leave-room]')) return;
  const leave = () => MODAL_ACTIONS.leave();
  if (matchInProgress()) confirmLeaveMatch(leave);
  else leave();
});
// o menu de reações fecha ao tocar fora dele
document.addEventListener('click', e => { if (!e.target.closest('#info')) $('#reacts')?.remove(); });
// "Como jogar" no rodapé do texto "Sobre o Letrada"
document.addEventListener('click', e => {
  if (!e.target.closest('[data-help-link]')) return;
  e.preventDefault();
  window.scrollTo({ top: 0 });
  showHelp(true);
});

/** Online: o nome do outro jogador abre o cartão dele (com o botão de amizade). */
const openOpponentCard = e => {
  if (!e.target.closest('[data-opp-card]') || !opponentProfile) return;
  showPlayerCard(opponentProfile.codigo, closeModal, { byCode: true, backLabel: 'Voltar à partida' });
};
$('#sb').addEventListener('click', openOpponentCard);
$('#lens').addEventListener('click', openOpponentCard);
$('#lens').addEventListener('click', e => {
  if (e.target.closest('[data-go-classic]')) setMode('classic');
  if (e.target.closest('[data-rank-login]')) showSettings('geral');
  if (e.target.closest('[data-tour-list]')) showTournaments();
});
/** Selo discreto "Sem internet" no cabeçalho enquanto o aparelho estiver sem conexão. */
function syncOfflineBadge() {
  let badge = document.getElementById('semNet');
  if (!badge) {
    badge = document.createElement('span');
    badge.id = 'semNet';
    badge.className = 'sem-net';
    badge.setAttribute('role', 'status');
    badge.textContent = 'Sem internet';
    $('.brand').after(badge);
  }
  badge.hidden = navigator.onLine;
  syncOnlineOfflineNote();                 // a tela do online, se estiver aberta (online.js)
}
window.addEventListener('online', syncOfflineBadge);
window.addEventListener('offline', syncOfflineBadge);
syncOfflineBadge();

applyAccessibility();
renderSupportButton();
new ResizeObserver(fitBoard).observe($('#wrap'));
setInterval(tickClock, 200);
setInterval(heartbeat, 1000);
registerServiceWorker();

// Visualizador do Claude: preserva a partida ao atualizar a página.
window.claude?.hot?.snapshot?.(() => ({ G: game }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
else boot(window.claude?.hot?.data ?? {});
