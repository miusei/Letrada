/**
 * Letrada — a tela principal: ícones, barra de modos, placar, tabuleiro, teclado,
 * relógio e o tema de quem está na vez no online.
 *
 * Valores vindos do jogador ou do outro aparelho (nomes, palavras) sempre passam
 * por escapeHtml antes de entrar no HTML.
 *
 * Depende de: util.js, config.js, jogo.js, online.js
 * A tela é dividida em arquivos que dividem o mesmo espaço de nomes e rodam nesta ordem:
 * tela, janelas, aparencia, torneios, avisos, servicos (veja index.html).
 */

/* =====================================================================
   ÍCONES (conteúdo de <svg viewBox="0 0 24 24">)
   ===================================================================== */

const ICONS = {
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2V5z"/><path d="M4 20a2 2 0 0 0 2 2h13v-4M9 7h6"/>',
  megaphone: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1zM17 8a5 5 0 0 1 0 8M7 15l1 5h3l-1-5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4"/>',
  themes: '<path d="M3 4v7.2a1 1 0 0 0 .3.7l9.4 9.4a1 1 0 0 0 1.4 0l6.6-6.6a1 1 0 0 0 0-1.4L11.3 3.9a1 1 0 0 0-.7-.3H3.4A.4.4 0 0 0 3 4z"/><circle cx="7.5" cy="8" r="1.5"/>',
  coop: '<circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M3 20c.8-3.6 3.2-5.5 6-5.5s5.2 1.9 6 5.5M15 14.6c2.6-.3 4.9 1.3 5.6 4.4"/>',
  versus: '<path d="M4 4l7 7M4 4h4M4 4v4M20 4l-9.5 9.5M20 4h-4M20 4v4M7.5 14.5l2 2M5 17l2-2 2 2-2 2zM16.5 14.5l-2 2M19 17l-2-2-2 2 2 2z"/>',
  device: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  link: '<rect x="2" y="6" width="8" height="13" rx="2"/><rect x="14" y="6" width="8" height="13" rx="2"/><path d="M10 10.5h4M10 14.5h4"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  heart: '<path d="M12 20s-7-4.4-9-8.6C1.6 8.3 3.4 5 6.6 5c2 0 3.4 1.1 4.2 2.4h2.4C14 6.1 15.4 5 17.4 5c3.2 0 5 3.3 3.6 6.4C19 15.6 12 20 12 20z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
};
/** Ícone SVG a partir dos traços (paths) de 24×24. */
const svgIcon = (paths, cls = '') => `<svg ${cls ? `class="${cls}" ` : ''}viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const STATE_LABEL = { c: 'certa', p: 'em outra posição', a: 'não está' };

/* =====================================================================
   TELA PRINCIPAL
   ===================================================================== */

/** Redesenha a tela inteira a partir do estado da partida. */
function render() {
  renderModes();
  renderBar();
  renderBoard();
  renderHints();
  renderKeys();
  renderTimer();
  renderSide();
  renderRace();                 // painel do Speedrun (corrida.js); fora do modo, escondido
  syncTurnLook();
  syncPromo();
  syncPhoneAd();                   // espaço de anúncio do celular: vazio durante a partida (publicidade.js)
  if (newerVersion && $('#upd').hidden) showUpdateBar();
}

/**
 * Online: a tela inteira (fundo, botões, cenário e moldura do tabuleiro) muda para o tema
 * de quem está na vez. O verde e o amarelo das letras jogadas ficam sempre os da própria
 * pessoa. O cinza (letra que não está na palavra) é o do tema da vez: cada tema calibra o
 * seu cinza contra o próprio fundo e teclado, e um cinza de fora some nas teclas do outro.
 * Se o verde ou o amarelo ficarem apagados no fundo do outro tema, as casas ganham um
 * contorno (.turn-ring). Com "Alto contraste" ligado, as cores não mudam (só o cenário e a
 * moldura). Pode desligar em Aparência ("turnLook").
 */
const PINNED_COLORS = ['--ok', '--mid', '--on-ok', '--on-mid'];   // a letra acompanha a cor da casa

/** Contraste entre duas cores do CSS (1 a 21), pela luminância relativa. */
function colorContrast(a, b) {
  const lum = color => {
    const probe = document.createElement('i');
    probe.style.color = color;
    document.body.append(probe);
    const resolved = getComputedStyle(probe).color;
    probe.remove();
    const nums = (resolved.match(/[\d.]+/g) || []).map(Number);
    const rgb = resolved.startsWith('color(') ? nums.slice(0, 3).map(n => n * 255) : nums.slice(0, 3);
    const [r, g, b2] = rgb.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function paintTurnColors(skin) {
  const root = document.documentElement;
  PINNED_COLORS.forEach(v => root.style.removeProperty(v));
  setSkinColors(currentSkin());
  root.classList.toggle('turn-theme', Boolean(skin));
  root.classList.remove('turn-ring');   // durante a partida, as letras não trocam de fonte (o tabuleiro não pula)
  if (!skin || a11y.cb) return;
  const cs = getComputedStyle(root);
  const own = PINNED_COLORS.map(v => [v, cs.getPropertyValue(v).trim()]);
  setSkinColors(skin.id);
  own.forEach(([v, value]) => { if (value) root.style.setProperty(v, value); });
  // o fundo pela variável (o do <body> pode estar no meio da transição de cor)
  root.classList.toggle('turn-ring', own.some(([v, value]) => value && !v.startsWith('--on-') && colorContrast(value, 'var(--bg)') < 1.8));
}
let turnLookKey = '';
function syncTurnLook() {
  const online = game && game.coop && game.coop.type === 'online' && game.coop.looks && !game.over;
  const skin = online && store.get('turnLook', true) ? onlineLook(game.coop.turn) : null;
  const key = skin ? `${skin.id}:${game.coop.turn}` : '';
  if (key === turnLookKey) return;
  const changedPlayer = turnLookKey && key && turnLookKey.split(':')[1] !== key.split(':')[1];
  turnLookKey = key;
  const board = $('#board');
  if (!skin) {
    delete board.dataset.turnLook;
    board.style.removeProperty('--tlc');
    paintTurnColors(null);
    const own = SKINS.find(s => s.id === currentSkin());
    setSkinDecor(own && own.fx);
    return;
  }
  paintTurnColors(skin);
  board.dataset.turnLook = skin.id;
  board.style.setProperty('--tlc', safeColor(skin.mark));
  setSkinDecor(skin.fx);
  if (changedPlayer || !board.querySelector('.turn-look-tag')) showTurnLookTag(skin);
}

/** Por um instante, em cima do tabuleiro: "Vez de Ana · ✦ Dourado". */
function showTurnLookTag(skin) {
  const board = $('#board');
  board.querySelectorAll('.turn-look-tag').forEach(el => el.remove());
  const tag = document.createElement('div');
  tag.className = 'turn-look-tag';
  tag.setAttribute('aria-hidden', 'true');
  tag.innerHTML = `Vez de <b>${escapeHtml(playerName(game.coop.turn))}</b> · ${rareLook(skin) ? '✦ ' : ''}${escapeHtml(skin.name)}`;
  board.append(tag);
  setTimeout(() => tag.remove(), 1800);
}

const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.5 5 5.8 5 11a5 5 0 0 1-10 0c0-2.4 1.1-3.9 2.3-5 .3 1.6 1 2.6 2 3 0-3.4-.4-6.3.7-9z"/></svg>';

/** Sequência atual da Palavra do dia (zera se a pessoa pulou um dia). */
function currentStreak() {
  const s = store.get('stats', {}).daily;
  const today = todayNumber();
  if (today >= LAUNCH_DAY && s && s.last < LAUNCH_DAY) return 0;   // a sequência do beta não passa do lançamento
  return s && s.last >= today - 1 ? s.streak : 0;
}

/** Painel da Palavra do dia na coluna lateral (só aparece no computador). */
function renderSide() {
  const el = $('#side');
  if (!el) return;
  if (!dailyAvailable()) { el.innerHTML = ''; el.hidden = true; return; }
  el.hidden = false;
  const done = dailyDoneToday(), streak = currentStreak();
  const status = done ? 'Feita ✓ · nova em <b data-countdown></b>' : 'Você ainda não jogou hoje';
  const button = !done && mode !== 'daily' ? '<button class="btn pri" data-go-daily>Jogar</button>' : '';
  el.innerHTML = `<div class="st"><h4>Palavra do dia ${dailyLabel(todayNumber())}</h4>${button}</div><p>${status}</p>`
    + (streak ? `<p class="streak-line">${FLAME.replace('<svg', '<svg class="fl"')} Sequência: <b>${streak} ${streak === 1 ? 'dia' : 'dias'}</b></p>` : '');
  updateCountdowns();
  if (typeof renderSideRank === 'function') renderSideRank();   // ranking resumido na coluna do computador (js/lateral.js)
}

/** Carimbo que aparece sobre o tabuleiro na vitória. */
function showStamp() {
  if (a11y.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const tries = game.g.length, rows = availableRows();
  const word = tries === 1 ? 'Genial' : tries === 2 ? 'Brilhante' : tries === 3 ? 'Excelente'
    : tries >= rows ? 'Ufa!' : tries === 4 ? 'Muito bem' : 'Boa';
  const stamp = document.createElement('div');
  stamp.className = 'stamp';
  stamp.setAttribute('aria-hidden', 'true');
  stamp.innerHTML = `<div><b>${tries}/${rows}</b><small>${word}</small></div>`;
  if (document.documentElement.dataset.skin === 'prancheta') {     // só da Prancheta (css/temas/prancheta.css)
    const wins = Object.values(store.get('stats', {})).reduce((sum, st) => sum + ((st && st.wins) || 0), 0) + 1;   // esta ainda não contou
    const [y, m, d] = brasiliaDate().split('-');
    stamp.classList.add('stamp-plan');
    stamp.innerHTML = `<div><small>Projeto · ${tries}/${rows}</small><b>APROVADO</b><em>Rev. ${wins} · ${d}/${m}/${y.slice(2)}</em></div>`;
  }
  const themed = typeof shownThemeFx === 'function' && shownThemeFx();   // carimbo próprio do tema (aparencia.js)
  const own = themed && themed.stamp && themed.stamp(tries, rows);
  if (own) { stamp.className = `stamp ${own.cls}`; stamp.innerHTML = own.html; }
  $('#wrap').appendChild(stamp);
  setTimeout(() => stamp.remove(), 1800);
  return true;
}

/** Ícone de cada modo no botão de modo (os outros usam o ícone do próprio modo em MODES). */
const MODE_ICONS = {
  classic: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 4v16M15 4v16M4 9h16M4 15h16"/>',
  daily: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  coop: ICONS.coop,
  versus: ICONS.versus,
  torneio: ICONS.trophy,
};
const CHEVRON_DOWN = '<path d="M6 9l6 6 6-6"/>';

/** Nome do modo atual no botão de modo, com o detalhe em <em> ("Comidas", "Jogar junto · Online"). */
function currentModeLabel() {
  const current = MODES.find(m => m.id === mode) || MODES[0];
  const where = isOnline() ? 'Online' : 'Neste aparelho';
  if (mode === 'coop') return `Jogar junto <em>· ${where}</em>`;
  if (mode === 'versus') return `${game?.vs?.cfg.dm ? 'Deathmatch' : 'Versus'} <em>· ${where}</em>`;
  if (mode === 'torneio' && game && game.tor) return `${game.tor.kind === 'local' ? 'Vez de' : 'Torneio'} <em>· ${escapeHtml(game.tor.nome)}</em>`;
  return escapeHtml(current.name);
}

/**
 * Linha de cima do jogo: o botão grande do modo atual ("Clássico · Modos ⌄", que abre a gaveta
 * de modos) e, ao lado, o chip de tamanho ("5 letras ⌄") ou, na Palavra do dia, o número dela.
 * Abaixo de 360 px (ou com texto grande, abaixo de 400 px), o "Modos" sai e fica só o nome (css/base.css).
 */
function renderModes() {
  const current = MODES.find(m => m.id === mode) || MODES[0];
  const label = currentModeLabel();
  const pending = mode !== 'daily' && dailyAvailable() && !dailyDoneToday();   // a Palavra do dia de hoje espera
  const plain = label.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  const name = `Modo: ${plain}. Trocar de modo${pending ? '. A Palavra do dia de hoje ainda não foi jogada' : ''}`;
  $('#modes').innerHTML = `<button class="modo-btn" data-more aria-haspopup="dialog" aria-label="${escapeHtml(name)}">`
    + `<span class="modo-ic">${svgIcon(MODE_ICONS[mode] || current.icon || MODE_ICONS.classic)}${pending ? '<i class="dot"></i>' : ''}</span>`
    + `<span class="modo-nome">${label}</span><span class="modo-tx" aria-hidden="true">Modos</span>${svgIcon(CHEVRON_DOWN)}</button>`
    + sizeChipHtml();
}

/** O chip de tamanho cabe neste modo? (Fora dele: frase, Speedrun, coop, versus e torneio.) */
const showsSizeChip = () => !!game && !game.vs && !game.coop && !game.frase && !game.corrida && game.mode !== 'torneio';

/** Chip ao lado do botão de modo: "5 letras ⌄" (abre a escolha) ou, na Palavra do dia, "Nº 16" (só mostra). */
function sizeChipHtml() {
  if (!showsSizeChip()) return '';
  if (game.mode === 'daily') {
    const label = dailyLabel(game.day);
    return `<span class="tam-chip fixo" aria-label="Palavra do dia ${escapeHtml(label)}">${game.deco ? `<span aria-hidden="true">${game.deco}</span> ` : ''}${escapeHtml(label.charAt(0).toUpperCase() + label.slice(1))}</span>`;
  }
  const value = currentLengthOption();
  const text = value === 'auto' ? 'Qualquer' : `${value} letras`;
  const name = `Tamanho da palavra: ${value === 'auto' ? 'qualquer tamanho' : `${value} letras`}${soloRules.custom ? ', partida personalizada' : ''}`;
  return `<button class="tam-chip${soloRules.custom ? ' on' : ''}" data-tam aria-controls="tamMenu" aria-expanded="false" aria-label="${name}">`
    + `<span class="tam-tx">${text}</span>${soloRules.custom ? '<i class="tam-pers" aria-hidden="true"></i>' : ''}${svgIcon(CHEVRON_DOWN)}</button>`;
}

/** Tamanho escolhido no modo atual (um dos lengthOptions). */
const currentLengthOption = () => { const options = lengthOptions(); return options[Math.max(0, options.indexOf(lengthPref[mode]))]; };

/**
 * Menu pequeno do chip de tamanho: os tamanhos (com o atual marcado) e "Personalizar partida".
 * Fecha ao escolher, com Esc ou ao tocar fora, e devolve o foco ao chip.
 */
function toggleSizeMenu(force) {
  const chip = document.querySelector('#modes [data-tam]');
  const open = document.getElementById('tamMenu');
  if (open || force === false) return closeSizeMenu();
  if (!chip) return;
  const value = currentLengthOption();
  const option = size => `<button class="tam-op" data-tam-op="${size}" aria-pressed="${size === value}">${size === 'auto' ? 'Qualquer' : size}</button>`;
  const menu = document.createElement('div');
  menu.id = 'tamMenu';
  menu.className = 'tam-menu';
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', 'Tamanho da palavra');
  menu.innerHTML = `<p class="tam-tit" aria-hidden="true">Letras</p><div class="tam-ops">${lengthOptions().map(option).join('')}</div>`
    + `<button class="tam-adj${soloRules.custom ? ' on' : ''}" data-adj>${svgIcon(ICONS.sliders)}<span>${soloRules.custom ? 'Personalizado' : 'Personalizar partida'}</span></button>`;
  $('#modes').append(menu);
  chip.setAttribute('aria-expanded', 'true');
  (menu.querySelector('[aria-pressed="true"]') || menu.querySelector('button')).focus({ preventScroll: true });
}

/** Fecha o menu do chip de tamanho. @param {boolean} [refocus] devolve o foco ao chip */
function closeSizeMenu(refocus = false) {
  const menu = document.getElementById('tamMenu');
  if (!menu) return;
  menu.remove();
  const chip = document.querySelector('#modes [data-tam]');
  if (chip) {
    chip.setAttribute('aria-expanded', 'false');
    if (refocus) chip.focus({ preventScroll: true });
  }
}

/** Linha abaixo dos modos: placar (versus), vez (coop) ou tamanhos (solo), mais as informações. */
function renderBar() {
  $('#sb').hidden = !game.vs;
  $('#lens').hidden = !!game.vs;
  if (game.vs) renderScoreboard();
  else renderLengthOrTurn();
  const source = WORD_SOURCES[game.src];
  const showsLength = !game.vs && !game.coop && game.mode !== 'daily' && game.mode !== 'torneio' && !game.frase;   // o seletor já diz o tamanho
  const room = isOnline() ? game.coop.room || roomCode : '';
  // cada pedaço num <span>: no celular, o texto encolhe com reticências e o que é menos útil some
  // (css/celular.css), para os botões da sala nunca saírem da tela
  const text = (showsLength && lengthPref[game.mode] !== 'auto' ? '' : `<span class="i-len">${game.L} letras · </span>`)
    + `<span class="i-try">${attemptsText(availableRows())}</span>`   // diminui quando uma dica gasta uma tentativa
    + (game.custom ? '<span class="i-cus"> · Personalizado</span>' : '')
    + (game.coop ? `<span class="i-src"> · ${escapeHtml(source.name)}</span>` : '')
    + (room ? `<span class="i-room"> · Sala ${escapeHtml(room)}</span>` : '');
  const info = $('#info');
  info.classList.toggle('room', !!room);
  info.innerHTML = `<span class="info-tx">${text}</span>`;
  // online: botão de sair da sala sempre à mão (no coop e no versus)
  if (room) {
    info.insertAdjacentHTML('beforeend', '<button class="info-react" data-react-open aria-label="Mandar uma reação" aria-expanded="false">😊</button>'
      + '<button class="info-leave" data-leave-room aria-label="Sair da sala">Sair<span class="i-long"> da sala</span></button>');
  }
}

/** Placar do versus (pontos ou rodadas de cada jogador). */
function renderScoreboard() {
  const v = game.vs, turn = game.coop.turn, byPoints = v.cfg.fmt === 'points';
  queueLookIntro();
  const card = i => {
    const value = byPoints ? v.score[i] + (v.roundOver ? 0 : v.rp[i]) : v.wins[i];
    const caption = game.tm && game.tm.kind === 'dm'
      ? `Banco <span id="bank${i}">${formatClock(game.tm.bank[i])}</span>`
      : byPoints ? 'pontos' : v.wins[i] === 1 ? 'rodada' : 'rodadas';
    const frame = lookFrameAttrs(i);
    return `<div class="pc p${i}${!game.over && turn === i ? ' on' : ''}${frame.cls}"${frame.attrs}>
      <span class="nm">${playerNameHtml(i)}${isOnline() && i === myIndex ? ' · você' : ''}</span>
      <b>${value}</b><small>${caption}</small>${lookChipHtml(i)}</div>`;
  };
  $('#sb').innerHTML = card(0)
    + `<div class="mid"><small>Rodada ${v.round}</small><small>${byPoints ? 'até ' + v.cfg.target : 'melhor de ' + v.cfg.best}</small></div>`
    + card(1);
}

/**
 * Aviso de pontos do versus ("+4 para Ana"): um selo curto sobre o cartão de quem pontuou, no
 * placar, em vez de um aviso sobre o tabuleiro (tampava os palpites no celular). O leitor de tela
 * ouve o texto inteiro. Sem o placar à vista, vira um aviso rápido comum.
 */
const SCORE_POP_MS = 1500;
function scoreNotice(text, player) {
  const card = document.querySelector(`#sb:not([hidden]) .pc.p${player}`);
  if (!card || !card.getClientRects().length) return toast(text);
  const rect = card.getBoundingClientRect();
  const pop = document.createElement('div');
  const [points, ...rest] = text.split(' para ');
  pop.className = `score-pop p${player}`;
  pop.setAttribute('role', 'status');
  pop.textContent = points;
  if (rest.length) {
    const who = document.createElement('span');
    who.className = 'sr';                       // só para o leitor de tela: o cartão já diz de quem é
    who.textContent = ' para ' + rest.join(' para ');
    pop.append(who);
  }
  pop.style.left = Math.round(rect.left + rect.width / 2) + 'px';
  pop.style.top = Math.round(rect.top + rect.height / 2) + 'px';
  document.body.append(pop);
  setTimeout(() => pop.remove(), SCORE_POP_MS);
}

/** Atualiza todos os contadores "próxima palavra em…" da tela (chamado pelo relógio). */
function updateCountdowns() {
  const nodes = document.querySelectorAll('[data-countdown]');
  if (!nodes.length) return;
  const s = secondsToNextDay(), text = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
  nodes.forEach(node => { node.textContent = text; });
}

/** Aviso discreto na Palavra do dia, ao lado do número, para quem está sem conta: o ranking precisa dela. */
const RANK_HINT = '<button class="more-link rank-hint" data-rank-login title="Para aparecer no ranking, entre com sua conta"><b>Entre</b> para o ranking →</button>';
const rankHintWanted = () => serverEnabled() && !signedIn() && !hasSavedSession();   // sessão salva: não pisca antes de a conta carregar

/** Linha abaixo dos modos: tamanho da palavra, vez do coop ou etiqueta do torneio. */
function renderLengthOrTurn() {
  const el = $('#lens');
  if (game.frase) {                         // Modo Frase: a frase com as palavras descobertas (frase.js)
    el.innerHTML = phraseStripHtml();
    return;
  }
  if (game.mode === 'daily') {                  // o número fica no chip ao lado do botão de modo
    const next = game.over ? '<div class="turn daily-tag"><span>Nova Palavra do dia em <b data-countdown></b></span></div>' : '';
    el.innerHTML = `<div class="daily-row">${next}${rankHintWanted() ? RANK_HINT : ''}</div>`
      // no fim, o link só guarda o lugar no celular em pé, para a barra não mudar de altura (css/celular.css)
      + `<button class="more-link${game.over ? ' fim' : ''}" data-go-classic>Jogar mais no <b>Clássico</b> →</button>`;
    updateCountdowns();
    return;
  }
  if (game.mode === 'torneio' && game.tor) {
    const t = game.tor;
    const where = t.kind === 'oficial' ? `Palavra <b>${t.ordem} de ${t.total}</b> · ${plural(t.pontos, 'ponto', 'pontos')}`
      : t.kind === 'chave' ? `<b>${roundName(t.rodada, t.total)}</b> · ${escapeHtml(t.nome)}`
      : localTurnLabel(t);
    el.innerHTML = `<div class="turn daily-tag tour-tag">${svgIcon(ICONS.trophy)}<span>${where}</span></div>`
      + '<button class="more-link" data-tour-list>Ver torneios →</button>';
    return;
  }
  if (game.coop) {
    const turn = game.coop.turn, mine = !isOnline() || turn === myIndex;
    const text = game.over ? 'Partida encerrada' : mine && isOnline() ? '<b>Sua vez</b>' : `Vez de <b>${playerNameHtml(turn)}</b>`;
    el.innerHTML = `<div class="turn p${turn}${queueLookIntro() ? ' intro' : ''}"><i></i><span>${text}</span>${lookChipHtml(turn)}</div>`;
    return;
  }
  el.innerHTML = '';                        // o tamanho fica no chip ao lado do botão de modo
}

/** Tamanhos possíveis no modo atual ('auto' = qualquer tamanho, nos temas). */
const lengthOptions = () => (modeSource(mode) === 'classic' ? [] : ['auto']).concat([4, 5, 6, 7, 8]);

/** Relógio, barra de tempo e bancos do deathmatch. Chamado várias vezes por segundo. */
function renderTimer() {
  const t = game && game.tm, clock = $('#clock'), bar = $('#tbar');
  clock.hidden = bar.hidden = !t;
  if (!t) return;
  const left = Math.max(0, t.kind === 'game' ? t.game : t.mleft);
  const total = t.kind === 'game' ? t.total : t.limit;
  const low = !game.over && left <= Math.min(10, total * 0.3);
  clock.textContent = formatClock(left);
  clock.classList.toggle('low', low);
  bar.className = 'tbar' + (low ? ' low' : '') + (game.coop && t.kind !== 'game' ? ' p' + (game.coop.turn | 0) : '');
  bar.firstElementChild.style.width = (game.over ? 0 : (left / total) * 100) + '%';
  if (t.kind === 'dm') {
    [0, 1].forEach(i => {
      const el = $('#bank' + i);
      if (el) { el.textContent = formatClock(t.bank[i]); el.classList.toggle('low', t.bank[i] <= 15); }
    });
  }
}

/** Quantos palpites já foram lidos pelo leitor de tela. */
let announcedRows = 0;
let announcedGame = null;          // partida a que announcedRows se refere

/** Tabuleiro: linhas jogadas, linha em edição e linhas vazias. */
function renderBoard() {
  const board = $('#board'), boards = boardCount();
  board.classList.toggle('multi', boards > 1);
  board.classList.toggle('four', boards === 4);
  if (boards === 1) {
    board.setAttribute('role', 'grid');
    board.innerHTML = boardRowsHtml(0);
  } else {
    board.setAttribute('role', 'group');         // vários tabuleiros: cada um é a própria grade
    board.innerHTML = [...Array(boards).keys()].map(b => {
      const done = isSolved(b), lost = game.over && !done;
      return `<div class="bd${done ? ' ok' : ''}${lost ? ' miss' : ''}" role="grid" aria-label="Palavra ${b + 1}${done ? ', resolvida' : ''}">${boardRowsHtml(b)}</div>`;
    }).join('');
  }
  justTyped = -1;
  justErased = null;
  applyBoardFx();
  playQueuedIntro();
  fitBoard();
  announceNewRows();
  renderGameLog();                 // dicas usadas e, na derrota, a resposta (janelas.js)
}

/** Linhas de um tabuleiro. Num tabuleiro resolvido, as linhas seguintes ficam apagadas. */
function boardRowsHtml(b) {
  const letters = displayLetters(boardAnswer(b).w), evals = boardEvals(b), solvedAt = solvedRow(b);
  const empty = cls => `<div class="row${cls}" role="row">${'<div class="tile" role="gridcell"></div>'.repeat(game.L)}</div>`;
  let html = '';
  for (let r = 0; r < game.rows; r++) {
    if (r >= availableRows()) html += lostRowHtml(r);
    else if (r < game.g.length && evals[r]) html += playedRowHtml(r, letters, evals[r]);
    else if (solvedAt >= 0 && r > solvedAt) html += empty(' after');
    else if (r === game.g.length && !game.over) html += editingRowHtml(letters, b);
    else html += empty('');
  }
  return html;
}

/** Linha perdida por dica ou tempo (listrada). */
function lostRowHtml(r) {
  const cls = 'row used' + (r === game.used ? ' new' : '');
  return `<div class="${cls}" role="row" aria-label="Tentativa perdida">${'<div class="tile" role="gridcell" title="Tentativa perdida"></div>'.repeat(game.L)}</div>`;
}

/**
 * Palpite já feito; letras certas aparecem com acento. Para o leitor de tela, cada casa diz a
 * letra e o estado ("F, não está") e a linha diz qual palpite é, para dar para rever os anteriores.
 */
function playedRowHtml(r, letters, evals = game.e[r]) {
  let cls = 'row';
  if (r === game.anim) cls += ' flip';
  if (game.coop && game.who) cls += ' by p' + (game.who[r] | 0);
  let cells = '';
  for (let i = 0; i < game.L; i++) {
    const state = evals[i], ch = state === 'c' && letters[i] ? letters[i] : game.g[r][i];   // na Palavra do dia, a resposta só chega no fim
    const stateClass = state === 'c' || state === 'p' || state === 'a' ? state : '';
    cells += `<div class="tile ${stateClass}" style="--i:${i}" data-r="${r}" role="gridcell" aria-label="${escapeHtml(ch)}, ${STATE_LABEL[state] || ''}">${escapeHtml(ch)}</div>`;
  }
  return `<div class="${cls}" role="row" aria-label="Palpite ${r + 1}: ${escapeHtml(game.g[r])}">${cells}</div>`;
}

/** Linha em edição: casas tocáveis, seleção e letras reveladas por dica (pontilhadas). */
function editingRowHtml(letters, b = 0) {
  let cls = 'row edit';
  if (game.coop) cls += ' cur p' + (game.coop.turn | 0);
  const typed = [...(game.cur || '')], selected = cursorIndex();
  let cells = '';
  for (let i = 0; i < game.L; i++) {
    const ch = typed[i] && typed[i] !== ' ' ? typed[i] : '';
    const sel = i === selected && !animating ? ' sel' : '';
    const hinted = !ch && b === 0 && game.rev[i] ? letters[i] || game.rev[i] : '';
    const state = ch ? ', ' + ch : hinted ? `, dica: ${hinted}, ainda não digitada` : ', vazia';
    const attrs = `data-i="${i}" role="gridcell" aria-label="Casa ${i + 1}${state}"`;
    const fresh = i === justTyped ? ' nw' : '';
    if (ch) cells += `<div class="tile f${sel}${fresh}" ${attrs}>${escapeHtml(ch)}</div>`;
    else if (b === 0 && game.rev[i]) cells += `<div class="tile ghost${sel}${prizeClass(game.premios && game.premios[i])}" ${attrs}>${escapeHtml(letters[i] || game.rev[i])}</div>`;
    else if (justErased && justErased.at === i && b === 0) {     // a letra some devagar em vez de sumir de uma vez
      cells += `<div class="tile er${sel}" ${attrs}><span class="er-l" aria-hidden="true">${escapeHtml(justErased.ch)}</span></div>`;
    } else cells += `<div class="tile${sel}" ${attrs}></div>`;
  }
  return `<div class="${cls}" role="row">${cells}</div>`;
}

/** Lê em voz alta (leitor de tela) os palpites novos depois que a animação termina. */
function announceNewRows() {
  // outra partida (troca de modo, partida retomada): a frase antiga sai e o histórico não é relido
  const current = game.id || game.mode;
  if (current !== announcedGame) {
    announcedGame = current;
    announcedRows = game.g.length;
    $('#sr').textContent = '';
    return;
  }
  if (game.g.length < announcedRows) announcedRows = 0;
  if (game.anim >= 0 || game.g.length <= announcedRows) return;
  const boards = boardCount();
  const rows = game.g.slice(announcedRows).map((guess, k) => {
    const r = announcedRows + k;
    const describe = evals => [...guess].map((ch, i) => `${ch} ${STATE_LABEL[evals[i]]}`).join(', ');
    if (boards === 1) return `${guess}: ${describe(game.e[r])}`;
    return `${guess}: ` + [...Array(boards).keys()].filter(b => boardEvals(b)[r])
      .map(b => `palavra ${b + 1}: ${describe(boardEvals(b)[r])}`).join('; ');
  });
  const ending = game.over
    ? '. ' + (game.won ? 'Acertou!' : boards > 1 ? `As respostas eram ${answerDisplay()}` : `A palavra era ${answerDisplay()}`)
    : `. ${availableRows() - game.g.length === 1 ? 'Resta 1 tentativa' : `Restam ${availableRows() - game.g.length} tentativas`}.`;
  $('#sr').textContent = rows.join('. ') + ending;
  announcedRows = game.g.length;
}

/**
 * O que o botão grande do fim de partida faz (aparece no lugar das dicas).
 * Devolve null enquanto a partida está em andamento.
 */
function nextStepAction() {
  if (!game.over || game.anim >= 0) return null;
  if (game.frase && game.won && game.frase.feitas.length < game.frase.alvos.length) return null;   // Modo Frase: vem a próxima palavra
  if (game.corrida) return game.corrida.fase === 'fim' ? { label: 'Correr de novo', run: () => newGame('corrida') } : null;   // Speedrun
  if (game.mode === 'torneio' && game.tor) {
    const t = game.tor;
    if (t.kind === 'chave') return { label: 'Ver a chave', run: () => showBracket(t.codigo) };
    if (t.kind === 'local') return { label: 'Continuar o torneio', run: () => showLocalHandoff(store.get('localTour', null)) };
    return t.ordem < t.total
      ? { label: `Próxima palavra (${t.ordem + 1} de ${t.total})`, run: () => startTournament({ id: t.id, nome: t.nome, quantidade: t.total }) }
      : { label: 'Ver a classificação', run: () => showTournamentRanking({ id: t.id, nome: t.nome, quantidade: t.total }) };
  }
  if (game.mode === 'daily') return { label: 'Jogar mais no Clássico', sub: '<span class="again-extra">Sem limite de partidas · </span>nova Palavra do dia em <span data-countdown></span>', run: () => setMode('classic') };
  if (game.vs && !game.vs.matchOver) return { label: 'Próxima rodada', run: () => nextRound() };
  return { label: game.vs ? 'Revanche' : 'Nova partida', run: () => newGame(game.mode) };
}

/** Nome de cada dica para o leitor de tela (o botão mostra só "Revelar −1"). */
const HINT_NAMES = { hLetter: 'Revelar uma letra', hElim: 'Eliminar letras', hCtx: 'Dica do tema' };

/**
 * "Nova partida" ao lado das dicas: só onde começar outra faz sentido no meio da partida
 * (Clássico, temas, Dupla, Quadra e Frase). No fim, o botão grande (#hAgain) faz esse papel; na
 * Palavra do dia, no Speedrun, no torneio, no coop e no versus, o caminho é o menu ☰.
 */
const showsNewGameLink = () => !!game && !game.over && hasNewGameLinkMode();
const hasNewGameLinkMode = () => !game.coop && !game.vs && !game.corrida && game.mode !== 'daily' && game.mode !== 'torneio';

/** Dicas (pílulas com o custo), "Nova partida" e, no fim, o botão grande do próximo passo. */
function renderHints() {
  const next = nextStepAction();
  $('#hAgain').hidden = !next;
  if (next) $('#hAgain').innerHTML = `<b>${next.label}</b>${next.sub ? `<small>${next.sub}</small>` : ''}`;
  $('#hints .dicas').hidden = !!next;
  $('#bNew').hidden = !!next || !showsNewGameLink();
  $('#hintNote').hidden = true;
  $('#hints').classList.toggle('done', !!next);
  // sem linha de dicas durante a partida: no celular em pé, o botão do fim não pode criar uma (css/celular.css)
  $('#hints').classList.toggle('sem-linha', !(game.vs || game.maxH || hasNewGameLinkMode()));
  if (next) { $('#hints').style.display = ''; $('#hints').title = ''; updateCountdowns(); return; }

  const blocked = hintBlockReason();
  const points = game.vs && game.vs.cfg.fmt === 'points';
  const cost = points ? `custa ${Math.abs(VERSUS_POINTS.hint)} pontos` : 'custa 1 tentativa';
  const shortCost = points ? `−${Math.abs(VERSUS_POINTS.hint)}` : '−1';
  const hasHints = !!(game.vs || game.maxH);
  $('#hLetter').disabled = !!blocked;
  $('#hElim').disabled = !!blocked;
  $('#hCtx').disabled = !!blocked || game.ctx;
  $('#hCtx').hidden = !game.ans.ctx;                       // só nos temas, que têm dica de tema
  $('#hints .dicas').hidden = !hasHints;
  $('#hints').classList.toggle('two', !game.ans.ctx);
  Object.entries(HINT_NAMES).forEach(([id, name]) => {
    $('#' + id + ' .custo').textContent = shortCost;
    $('#' + id).setAttribute('aria-label', `${name}, ${cost}`);
  });
  // sem dicas e sem "Nova partida" (Palavra do dia, Speedrun…), a linha some e o tabuleiro cresce
  $('#hints').style.display = hasHints || !$('#bNew').hidden ? '' : 'none';
  $('#hints').title = blocked;
  // diz na tela por que as dicas apagaram (ou quantas já foram usadas)
  let note = '';
  if (blocked && !game.over && !blocked.startsWith('Vez de')) note = blocked;
  else if (!game.vs && game.maxH && game.hints) note = `${game.hints} de ${game.maxH} dicas usadas`;
  $('#hintNote').textContent = note;
  $('#hintNote').hidden = !note;
  syncRewardPills();                       // anúncio com recompensa: "grátis hoje" ou "▶ anúncio" (recompensa.js)
}

/* '>' = enviar, '<' = apagar */
const KEYBOARD_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', '>ZXCVBNM<'];

/** Cores da tecla em cada tabuleiro ainda aberto (várias palavras): um gradiente dividido. */
const STATE_COLOR = { c: 'var(--ok)', p: 'var(--mid)', a: 'var(--kno)', '': 'var(--key)' };
/** Cor de uma tecla nos modos de várias palavras (uma fatia por palavra). */
function multiKeyStyle(parts) {
  const n = parts.length;
  if (n === 2) return `background:linear-gradient(90deg,${STATE_COLOR[parts[0]]} 50%,${STATE_COLOR[parts[1]]} 50%)`;
  const [a, b, c, d] = parts.map(s => STATE_COLOR[s]);
  return `background:conic-gradient(from -90deg at 50% 50%,${a} 0 25%,${b} 0 50%,${d} 0 75%,${c} 0)`;   // mesma posição dos tabuleiros
}

/** Destaca por um instante as teclas que uma dica acabou de eliminar. */
function flashKeys(letters) {
  setTimeout(() => letters.forEach(ch => {
    const key = document.querySelector(`#kb [data-k="${ch}"]`);
    if (key) { key.classList.remove('gone'); void key.offsetWidth; key.classList.add('gone'); }
  }), 50);
}

/** Classe de uma tecla ou casa que saiu de prêmio no Cassino (`kind` 'p'). */
const prizeClass = kind => (kind === 'p' || kind === 'c' ? ` premio-${kind}` : '');

/** Teclado na tela, com a cor de cada letra. */
function renderKeys() {
  const moves = captureKeyPositions();          // CAOS: as teclas voam até o lugar novo (efeitos.js)
  const boards = boardCount();
  if (boards > 1) { renderMultiKeys(boards); return animateKeyMoves(moves); }
  const states = keyboardStates(), prizes = game.premios || {};   // letras que saíram de prêmio (tema Cassino)
  const key = ch => {
    if (ch === '>') return `<button class="k w" data-k="Enter" aria-label="Enviar palpite" title="Enviar (Enter)">${svgIcon('<path d="M20 5v7a3 3 0 0 1-3 3H5M9 11l-4 4 4 4"/>')}</button>`;
    if (ch === '<') return `<button class="k w" data-k="Backspace" aria-label="Apagar">${svgIcon('<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>')}</button>`;
    const s = states[ch] || '';
    return `<button class="k ${s}${prizeClass(prizes[ch])}" data-k="${ch}" aria-label="${ch}${s ? ', ' + STATE_LABEL[s] : ''}${prizes[ch] ? ', saiu de prêmio' : ''}">${ch}</button>`;
  };
  $('#kb').innerHTML = keyboardRows().map((row, i) => {
    const pad = i === 1 ? '<span class="sp"></span>' : '';
    return `<div class="kr">${pad}${[...row].map(key).join('')}${pad}</div>`;
  }).join('');
  animateKeyMoves(moves);
}

/** Teclado com várias palavras: cada tecla mostra a cor dela em cada tabuleiro. */
function renderMultiKeys(boards) {
  const per = [...Array(boards).keys()].map(b => (isSolved(b) ? null : keyboardStates(b)));
  const open = per.filter(Boolean);
  const special = {
    '>': `<button class="k w" data-k="Enter" aria-label="Enviar palpite" title="Enviar (Enter)">${svgIcon('<path d="M20 5v7a3 3 0 0 1-3 3H5M9 11l-4 4 4 4"/>')}</button>`,
    '<': `<button class="k w" data-k="Backspace" aria-label="Apagar">${svgIcon('<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>')}</button>`,
  };
  const key = ch => {
    if (special[ch]) return special[ch];
    const parts = per.map(states => (states ? states[ch] || '' : 'a'));   // tabuleiro resolvido: tecla apagada naquele pedaço
    const label = parts.map((s, b) => (per[b] ? `palavra ${b + 1} ${s ? STATE_LABEL[s] : 'sem informação'}` : '')).filter(Boolean).join(', ');
    const same = open.every(states => (states[ch] || '') === (open[0][ch] || ''));
    if (!open.length || same) {
      const s = open.length ? open[0][ch] || '' : 'a';
      return `<button class="k ${s}" data-k="${ch}" aria-label="${ch}${label ? ', ' + label : ''}">${ch}</button>`;
    }
    const light = parts.some(s => s === '');
    return `<button class="k mix${light ? ' lt' : ''}" style="${multiKeyStyle(parts)}" data-k="${ch}" aria-label="${ch}, ${label}">${ch}</button>`;
  };
  $('#kb').innerHTML = keyboardRows().map((row, i) => {
    const pad = i === 1 ? '<span class="sp"></span>' : '';
    return `<div class="kr">${pad}${[...row].map(key).join('')}${pad}</div>`;
  }).join('');
}

/** Quanto uma peça pode ser mais larga que alta (só nos modos de várias palavras). */
const TILE_MAX_STRETCH = 1.6;

/** Calcula o tamanho das peças para o tabuleiro caber no espaço disponível. */
function fitBoard() {
  if (!game) return;
  const area = $('#wrap'), gap = 6, boards = boardCount();
  // peça máxima: 104 px no computador grande (três colunas e altura de sobra), 92 em tela alta, 78 em tela
  // larga e 72 no celular
  const maxTile = innerWidth >= 1280 && innerHeight >= 1000 ? 104 : innerWidth >= 700 && innerHeight >= 900 ? 92 : innerWidth >= 700 ? 78 : 72;
  const boardGap = boards === 1 ? 0 : 14;           // espaço entre os tabuleiros
  const tileGap = boards === 1 ? gap : 4;
  const frame = boards === 1 ? 0 : 12;              // borda e respiro de cada tabuleiro
  const style = getComputedStyle(area);                 // espaço útil, descontando o respiro da área
  const innerW = area.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const innerH = area.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  // largura e altura que cada peça pode ter nesse arranjo (cols × linhas de tabuleiros)
  const tileBox = (cols, gridRows) => {
    const width = (innerW - (boards > 1 ? 8 : game.coop ? 28 : 0) - boardGap * (cols - 1)) / cols - frame;  // 28 px: bolinhas de quem jogou (coop)
    const height = (innerH - 4 - boardGap * (gridRows - 1)) / gridRows - frame;
    return { w: (width - (game.L - 1) * tileGap) / game.L, h: (height - (game.rows - 1) * tileGap) / game.rows };
  };
  const tileFor = (cols, gridRows) => { const box = tileBox(cols, gridRows); return Math.min(box.w, box.h); };
  // Quadra: 2×2 ou os quatro lado a lado (telas largas), o que der peças maiores
  let layout = boards === 1 ? [1, 1] : boards === 2 ? [2, 1] : [2, 2];
  if (boards === 4 && tileFor(4, 1) > tileFor(2, 2)) layout = [4, 1];
  $('#board').classList.toggle('wide', layout[0] === 4);
  const size = Math.max(Math.floor(Math.min(tileFor(...layout), maxTile)), boards === 1 ? 22 : 9);
  // várias palavras em tela estreita e alta: a altura limita a peça e sobrava largura.
  // As peças ficam até 60% mais largas que altas, para os tabuleiros ocuparem a tela toda.
  const width = boards > 1 ? Math.max(size, Math.floor(Math.min(tileBox(...layout).w, size * TILE_MAX_STRETCH, maxTile))) : size;
  $('#board').style.setProperty('--t', size + 'px');
  $('#board').style.setProperty('--tw', width + 'px');
}

/** Balão com quem digitou um palpite (coop e versus). */
let whoTipTimer = null;
/** Balão que mostra quem digitou uma letra (jogar junto). */
function showWhoTyped(row, tileEl) {
  if (!game.coop || game.who[row] === undefined) return;
  const tip = $('#tip'), player = game.who[row], rect = tileEl.getBoundingClientRect();
  tip.className = 'tip p' + player;
  tip.innerHTML = `<i></i>${escapeHtml(playerName(player))}<span>· palpite ${row + 1}</span>`;
  tip.hidden = false;
  const width = tip.offsetWidth;
  tip.style.left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), innerWidth - width - 8) + 'px';
  tip.style.top = Math.max(8, rect.top - tip.offsetHeight - 8) + 'px';
  clearTimeout(whoTipTimer);
  whoTipTimer = setTimeout(() => { tip.hidden = true; }, 1800);
}

/** Aviso vermelho de reconexão, com a contagem regressiva. */
function renderConnectionBanner() {
  const el = $('#conn');
  if (!isReconnecting()) { el.hidden = true; return; }
  const seconds = Math.max(0, Math.ceil((reconnectDeadline - performance.now()) / 1000));
  el.hidden = false;
  el.textContent = `Conexão perdida. Reconectando… ${seconds}s`;
}

/* =====================================================================
   DESCOBERTA
   Modo novo com o selo "Novo" no menu, sugestão de um modo por dia no fim
   da Palavra do dia e o tour de 3 passos pelos ícones, na primeira visita.
   ===================================================================== */

/** Até quando (data de Brasília, inclusive) cada modo novo leva o selo "Novo" no menu. */
const MODE_NEW_UNTIL = { corrida: '2027-01-07' };

/** Selo "Novo" de um modo, enquanto ele for novidade (ou vazio). */
const newModeTagHtml = id => (MODE_NEW_UNTIL[id] && brasiliaDate() <= MODE_NEW_UNTIL[id] ? '<small class="tag tag-novo">Novo</small>' : '');

/** Modos sugeridos no fim da Palavra do dia, em rodízio (um por dia). Nunca os secretos. */
const DAILY_MODE_SUGGESTIONS = ['frase', 'corrida', 'dupla', 'quadra', 'food', 'places'];

/** Nome do modo na sugestão ("Modo Frase", "Tema Comidas", "Speedrun"). */
function suggestedModeName(m) {
  if (m.theme) return `Tema ${m.name}`;
  return m.id === 'frase' ? 'Modo Frase' : m.name;
}

/** O modo sugerido no dia (rodízio pelo número do dia), ou null se nenhum estiver liberado. */
function suggestedModeOfDay(day = todayNumber()) {
  const options = DAILY_MODE_SUGGESTIONS.map(id => MODES.find(m => m.id === id)).filter(m => m && !m.lock && !m.off);
  return options.length ? options[((day % options.length) + options.length) % options.length] : null;
}

/**
 * Linha "Hoje experimente: Modo Frase" para a janela do fim da Palavra do dia: um modo
 * diferente por dia (pelo número do dia), que abre com um toque.
 * @param {number} [day] dia da Palavra do dia (padrão: hoje)
 */
function suggestModeHtml(day = todayNumber()) {
  const m = suggestedModeOfDay(day);
  if (!m) return '';
  return `<p class="note u-center sugere-modo">Hoje experimente: <button class="linkish" data-pick="${m.id}">${escapeHtml(suggestedModeName(m))} →</button></p>`;
}

/** Passos do tour da primeira visita: o ícone (ou botão) e o que ele faz. */
const ICON_TOUR_STEPS = [
  { target: '#bStats', title: 'Estatísticas', text: 'Seus números, a coleção de palavras e as conquistas.' },
  { target: '#bMenu', title: 'Mais opções', text: 'Nova partida, novidades, como jogar, aparência, conta e configurações.' },
  { target: '#modes [data-more]', title: 'Modos de jogo', text: 'Palavra do dia, Clássico, Frase, Speedrun, Dupla, Quadra, jogar junto, versus e torneios.' },
];
const ICON_TOUR_KEY = 'tourIcones';
let iconTourStep = -1;

/**
 * Primeira visita: quando o "Como jogar" fecha, começa o tour (uma vez só: pular ou
 * terminar não traz de volta). Se outra janela abrir em seguida ou a pessoa entrar numa
 * sala, o tour não aparece.
 */
function armIconTour() {
  if (store.get(ICON_TOUR_KEY, false)) return;
  const overlay = $('#ov');
  const watcher = new MutationObserver(() => {
    if (overlay.classList.contains('on')) return;
    watcher.disconnect();
    setTimeout(() => { if (!isModalOpen() && !isOnline() && !store.get(ICON_TOUR_KEY, false)) startIconTour(); }, 350);
  });
  watcher.observe(overlay, { attributes: true, attributeFilter: ['class'] });
}

/** Mostra o primeiro passo do tour e marca como visto (não volta, mesmo recarregando). */
function startIconTour() {
  store.set(ICON_TOUR_KEY, true);
  iconTourStep = 0;
  let bubble = document.getElementById('tour');
  if (!bubble) {
    bubble = document.createElement('div');
    bubble.id = 'tour';
    bubble.className = 'tour';
    bubble.setAttribute('role', 'dialog');
    bubble.setAttribute('aria-labelledby', 'tourTitle');
    bubble.addEventListener('click', event => {
      if (event.target.closest('[data-tour-skip]')) endIconTour();
      else if (event.target.closest('[data-tour-next]')) showIconTourStep(iconTourStep + 1);
    });
    document.body.append(bubble);
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && iconTourStep >= 0) endIconTour(); });
    addEventListener('resize', () => { if (iconTourStep >= 0) placeIconTour(); });
    // abriu uma janela (tocou no próprio ícone, por exemplo): o tour sai da frente
    new MutationObserver(() => { if (iconTourStep >= 0 && isModalOpen()) endIconTour(); })
      .observe($('#ov'), { attributes: true, attributeFilter: ['class'] });
  }
  showIconTourStep(0);
}

/** Desenha um passo do tour (ou termina, depois do último). */
function showIconTourStep(index) {
  const step = ICON_TOUR_STEPS[index], target = step && document.querySelector(step.target);
  if (!step) return endIconTour();
  if (!target || !target.offsetParent) return showIconTourStep(index + 1);   // ícone escondido nesta tela: pula
  iconTourStep = index;
  const last = index === ICON_TOUR_STEPS.length - 1;
  const bubble = document.getElementById('tour');
  bubble.innerHTML = `<i class="tour-seta" aria-hidden="true"></i><small class="tour-passo">${index + 1} de ${ICON_TOUR_STEPS.length}</small>
    <b id="tourTitle">${step.title}</b><p>${step.text}</p>
    <div class="tour-btns">${last ? '' : '<button class="btn discreto btn-p" data-tour-skip>Pular</button>'}<button class="btn pri btn-p" data-tour-next>${last ? 'Entendi' : 'Próximo'}</button></div>`;
  document.querySelectorAll('.tour-alvo').forEach(el => el.classList.remove('tour-alvo'));
  target.classList.add('tour-alvo');
  bubble.hidden = false;
  placeIconTour();
  bubble.querySelector('[data-tour-next]').focus({ preventScroll: true });
}

/** Põe o balão logo abaixo do ícone da vez, com a seta apontando para ele, sem sair da tela. */
function placeIconTour() {
  const bubble = document.getElementById('tour'), step = ICON_TOUR_STEPS[iconTourStep];
  const target = bubble && step && document.querySelector(step.target);
  if (!target) return;
  const rect = target.getBoundingClientRect(), margin = 10, width = bubble.offsetWidth;
  const center = rect.left + rect.width / 2;
  const left = Math.min(Math.max(margin, center - width / 2), innerWidth - width - margin);
  bubble.style.left = Math.round(left) + 'px';
  bubble.style.top = Math.round(rect.bottom + 10) + 'px';
  bubble.style.setProperty('--seta', Math.round(center - left) + 'px');
}

/** Fecha o tour (pular, Esc ou o último passo). */
function endIconTour() {
  iconTourStep = -1;
  const bubble = document.getElementById('tour');
  if (bubble) bubble.hidden = true;
  document.querySelectorAll('.tour-alvo').forEach(el => el.classList.remove('tour-alvo'));
}
