/**
 * Letrada — tudo o que desenha a tela: barra de modos, placar, tabuleiro,
 * teclado, relógio, janelas, formulários do Personalizar, menus,
 * configurações e a área de apoio (doações).
 *
 * Valores vindos do jogador ou do outro aparelho (nomes, palavras) sempre
 * passam por escapeHtml antes de entrar no HTML.
 *
 * Depende de: util.js, config.js, jogo.js, online.js
 */

/* =====================================================================
   ÍCONES (conteúdo de <svg viewBox="0 0 24 24">)
   ===================================================================== */

const ICONS = {
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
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
  syncTurnLook();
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
const PINNED_COLORS = ['--ok', '--mid'];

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
  root.classList.toggle('turn-ring', own.some(([, value]) => value && colorContrast(value, 'var(--bg)') < 1.8));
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
  return s && s.last >= todayNumber() - 1 ? s.streak : 0;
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
  el.innerHTML = `<div class="st"><h4>Palavra do dia nº ${todayNumber()}</h4>${button}</div><p>${status}</p>`
    + (streak ? `<p class="streak-line">${FLAME.replace('<svg', '<svg class="fl"')} Sequência: <b>${streak} ${streak === 1 ? 'dia' : 'dias'}</b></p>` : '');
  updateCountdowns();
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
  $('#wrap').appendChild(stamp);
  setTimeout(() => stamp.remove(), 1800);
  return true;
}

/** Botões "Clássico" e "Outros modos" (que mostra o modo atual quando não é o Clássico). */
function renderModes() {
  const current = MODES.find(m => m.id === mode), other = mode !== 'classic' && mode !== 'daily';
  const where = isOnline() ? 'Online' : 'Neste aparelho';
  let label = 'Outros modos';
  if (other && current.theme) label = `<em>Temas ·</em> ${current.name}`;
  else if (other && current.words) label = `<em>Várias palavras ·</em> ${current.name}`;
  else if (mode === 'coop') label = `<em>Jogar junto ·</em> ${where}`;
  else if (mode === 'versus') label = `<em>${game?.vs?.cfg.dm ? 'Deathmatch' : 'Versus'} ·</em> ${where}`;
  else if (mode === 'torneio' && game && game.tor) label = `<em>${game.tor.kind === 'local' ? 'Vez de' : 'Torneio ·'}</em> ${escapeHtml(game.tor.nome)}`;
  const dailyDot = dailyDoneToday() ? '' : '<i class="dot" aria-hidden="true"></i>';
  $('#modes').innerHTML = `<button class="chip daily" data-m="daily" aria-pressed="${mode === 'daily'}" title="Palavra do dia"${dailyDot ? ' aria-label="Palavra do dia, ainda não jogada hoje"' : ''}>Do dia${dailyDot}</button>
  <button class="chip" data-m="classic" aria-pressed="${mode === 'classic'}">Clássico</button>
  <button class="chip more" data-more aria-pressed="${other}" aria-haspopup="dialog"><span>${label}</span>${svgIcon('<path d="M6 9l6 6 6-6"/>')}</button>`;
}

/** Linha abaixo dos modos: placar (versus), vez (coop) ou tamanhos (solo), mais as informações. */
function renderBar() {
  $('#sb').hidden = !game.vs;
  $('#lens').hidden = !!game.vs;
  if (game.vs) renderScoreboard();
  else renderLengthOrTurn();
  const source = WORD_SOURCES[game.src];
  const showsLength = !game.vs && !game.coop && game.mode !== 'daily' && game.mode !== 'torneio';   // o seletor já diz o tamanho
  $('#info').textContent = (showsLength && lengthPref[game.mode] !== 'auto' ? '' : `${game.L} letras · `) + attemptsText(availableRows())   // diminui quando uma dica gasta uma tentativa
    + (game.custom ? ' · Personalizado' : '')
    + (game.coop ? ' · ' + source.name : '')
    + (isOnline() ? ' · Sala ' + (game.coop.room || roomCode) : '');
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
      <span class="nm">${escapeHtml(playerName(i))}${isOnline() && i === myIndex ? ' · você' : ''}</span>
      <b>${value}</b><small>${caption}</small>${lookChipHtml(i)}</div>`;
  };
  $('#sb').innerHTML = card(0)
    + `<div class="mid"><small>Rodada ${v.round}</small><small>${byPoints ? 'até ' + v.cfg.target : 'melhor de ' + v.cfg.best}</small></div>`
    + card(1);
}

/** Atualiza todos os contadores "próxima palavra em…" da tela (chamado pelo relógio). */
function updateCountdowns() {
  const nodes = document.querySelectorAll('[data-countdown]');
  if (!nodes.length) return;
  const s = secondsToNextDay(), text = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
  nodes.forEach(node => { node.textContent = text; });
}

/** Linha abaixo dos modos: tamanho da palavra, vez do coop ou etiqueta do torneio. */
function renderLengthOrTurn() {
  const el = $('#lens');
  if (game.mode === 'daily') {
    el.innerHTML = `<div class="turn daily-tag"><span>${game.deco ? game.deco + ' ' : ''}Palavra do dia <b>nº ${game.day}</b>`
      + (game.over ? ` · nova em <b data-countdown></b>` : '') + '</span></div>'
      + (game.over ? '' : '<button class="more-link" data-go-classic>Quer mais? <b>Clássico</b>, sem limite →</button>');
    updateCountdowns();
    return;
  }
  if (game.mode === 'torneio' && game.tor) {
    const t = game.tor;
    const where = t.kind === 'oficial' ? `Palavra <b>${t.ordem} de ${t.total}</b> · ${plural(t.pontos, 'ponto', 'pontos')}`
      : t.kind === 'chave' ? `<b>${roundName(t.rodada, t.total)}</b> · ${escapeHtml(t.nome)}`
      : localTurnLabel(t);
    el.innerHTML = `<div class="turn daily-tag tour-tag"><span>🏆 ${where}</span></div>`
      + '<button class="more-link" data-tour-list>Ver torneios →</button>';
    return;
  }
  if (game.coop) {
    const turn = game.coop.turn, mine = !isOnline() || turn === myIndex;
    const text = game.over ? 'Partida encerrada' : mine && isOnline() ? '<b>Sua vez</b>' : `Vez de <b>${escapeHtml(playerName(turn))}</b>`;
    el.innerHTML = `<div class="turn p${turn}${queueLookIntro() ? ' intro' : ''}"><i></i><span>${text}</span>${lookChipHtml(turn)}</div>`;
    return;
  }
  // seletor compacto: ‹ 5 letras › e, ao lado, o botão de personalizar
  const options = lengthOptions(), at = Math.max(0, options.indexOf(lengthPref[mode]));
  const value = options[at];
  const label = value === 'auto' ? '<b>Qualquer</b> tamanho' : `<b>${value}</b> letras`;
  const arrow = (dir, path, text, off) => `<button class="la" data-l="${dir}" aria-label="${text}"${off ? ' disabled' : ''}>${svgIcon(path)}</button>`;
  el.innerHTML = `<div class="lsz">${arrow('prev', '<path d="M15 6l-6 6 6 6"/>', 'Menos letras', at === 0)}`
    + `<span class="lv" aria-live="polite">${label}</span>`
    + `${arrow('next', '<path d="M9 6l6 6-6 6"/>', 'Mais letras', at === options.length - 1)}</div>`
    + `<button class="lcfg${soloRules.custom ? ' on' : ''}" data-adj aria-label="Personalizar partida">${svgIcon(ICONS.sliders)}<span>${soloRules.custom ? 'Personalizado' : 'Personalizar'}</span></button>`;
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
  bar.className = 'tbar' + (low ? ' low' : '') + (game.coop && t.kind !== 'game' ? ' p' + game.coop.turn : '');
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
  if (boards === 1) board.innerHTML = boardRowsHtml(0);
  else {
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
  $('#log').innerHTML = game.log.map(t => `<span>${escapeHtml(t)}</span>`).join('');
}

/** Linhas de um tabuleiro. Num tabuleiro resolvido, as linhas seguintes ficam apagadas. */
function boardRowsHtml(b) {
  const letters = displayLetters(boardAnswer(b).w), evals = boardEvals(b), solvedAt = solvedRow(b);
  const empty = cls => `<div class="row${cls}" role="row">${'<div class="tile"></div>'.repeat(game.L)}</div>`;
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
  return `<div class="${cls}" role="row">${'<div class="tile" title="Tentativa perdida"></div>'.repeat(game.L)}</div>`;
}

/** Palpite já feito; letras certas aparecem com acento. */
function playedRowHtml(r, letters, evals = game.e[r]) {
  let cls = 'row';
  if (r === game.anim) cls += ' flip';
  if (game.coop && game.who) cls += ' by p' + game.who[r];
  let cells = '';
  for (let i = 0; i < game.L; i++) {
    const state = evals[i], ch = state === 'c' && letters[i] ? letters[i] : game.g[r][i];   // na Palavra do dia, a resposta só chega no fim
    cells += `<div class="tile ${state}" style="--i:${i}" data-r="${r}">${escapeHtml(ch)}</div>`;
  }
  return `<div class="${cls}" role="row">${cells}</div>`;
}

/** Linha em edição: casas tocáveis, seleção e letras reveladas por dica (pontilhadas). */
function editingRowHtml(letters, b = 0) {
  let cls = 'row edit';
  if (game.coop) cls += ' cur p' + game.coop.turn;
  const typed = [...(game.cur || '')], selected = cursorIndex();
  let cells = '';
  for (let i = 0; i < game.L; i++) {
    const ch = typed[i] && typed[i] !== ' ' ? typed[i] : '';
    const sel = i === selected && !animating ? ' sel' : '';
    const hinted = !ch && b === 0 && game.rev[i] ? letters[i] || game.rev[i] : '';
    const state = ch ? ', ' + ch : hinted ? `, dica: ${hinted}, ainda não digitada` : ', vazia';
    const attrs = `data-i="${i}" role="button" aria-label="Casa ${i + 1}${state}"`;
    const fresh = i === justTyped ? ' nw' : '';
    if (ch) cells += `<div class="tile f${sel}${fresh}" ${attrs}>${escapeHtml(ch)}</div>`;
    else if (b === 0 && game.rev[i]) cells += `<div class="tile ghost${sel}" ${attrs}>${escapeHtml(letters[i] || game.rev[i])}</div>`;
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
  if (game.mode === 'torneio' && game.tor) {
    const t = game.tor;
    if (t.kind === 'chave') return { label: 'Ver a chave', run: () => showBracket(t.codigo) };
    if (t.kind === 'local') return { label: 'Continuar o torneio', run: () => showLocalHandoff(store.get('localTour', null)) };
    return t.ordem < t.total
      ? { label: `Próxima palavra (${t.ordem + 1} de ${t.total})`, run: () => startTournament({ id: t.id, nome: t.nome, quantidade: t.total }) }
      : { label: 'Ver a classificação', run: () => showTournamentRanking({ id: t.id, nome: t.nome, quantidade: t.total }) };
  }
  if (game.mode === 'daily') return { label: 'Jogar mais no Clássico', sub: 'Sem limite de partidas · nova palavra do dia em <span data-countdown></span>', run: () => setMode('classic') };
  if (game.vs && !game.vs.matchOver) return { label: 'Próxima rodada', run: () => nextRound() };
  return { label: game.vs ? 'Revanche' : 'Nova partida', run: () => newGame(game.mode) };
}

/** Botões de dica: quantas restam e por que estão bloqueadas. */
function renderHints() {
  const next = nextStepAction();
  $('#hAgain').hidden = !next;
  if (next) $('#hAgain').innerHTML = `<b>${next.label}</b>${next.sub ? `<small>${next.sub}</small>` : ''}`;
  ['#hLetter', '#hElim', '#hCtx'].forEach(id => { $(id).hidden = !!next; });
  $('#hintNote').hidden = true;
  $('#hints').classList.toggle('done', !!next);
  if (next) { $('#hints').style.display = ''; $('#hints').title = ''; updateCountdowns(); return; }

  const blocked = hintBlockReason();
  const points = game.vs && game.vs.cfg.fmt === 'points';
  const cost = points ? '−2 pontos' : '−1 tentativa', shortCost = points ? '−2' : '−1';
  $('#hLetter').disabled = !!blocked;
  $('#hElim').disabled = !!blocked;
  $('#hCtx').disabled = !!blocked || game.ctx;
  $('#hCtx').hidden = !game.ans.ctx;                       // só nos temas, que têm dica de tema
  $('#hints').classList.toggle('two', !game.ans.ctx);
  // só as três dicas (o botão de próximo passo também tem um <small>)
  document.querySelectorAll('#hLetter small, #hElim small, #hCtx small').forEach(s => {
    s.querySelector('.cl').textContent = cost;
    s.querySelector('.cs').textContent = shortCost;
  });
  $('#hints').style.display = game.vs || game.maxH ? '' : 'none';
  $('#hints').title = blocked;
  // diz na tela por que as dicas apagaram (ou quantas já foram usadas)
  let note = '';
  if (blocked && !game.over && !blocked.startsWith('Vez de')) note = blocked;
  else if (!game.vs && game.maxH && game.hints) note = `${game.hints} de ${game.maxH} dicas usadas`;
  $('#hintNote').textContent = note;
  $('#hintNote').hidden = !note;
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

/** Teclado na tela, com a cor de cada letra. */
function renderKeys() {
  const moves = captureKeyPositions();          // CAOS: as teclas voam até o lugar novo (efeitos.js)
  const boards = boardCount();
  if (boards > 1) { renderMultiKeys(boards); return animateKeyMoves(moves); }
  const states = keyboardStates();
  const key = ch => {
    if (ch === '>') return `<button class="k w" data-k="Enter" aria-label="Enviar palpite" title="Enviar (Enter)">${svgIcon('<path d="M20 5v7a3 3 0 0 1-3 3H5M9 11l-4 4 4 4"/>')}</button>`;
    if (ch === '<') return `<button class="k w" data-k="Backspace" aria-label="Apagar">${svgIcon('<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>')}</button>`;
    const s = states[ch] || '';
    return `<button class="k ${s}" data-k="${ch}" aria-label="${ch}${s ? ', ' + STATE_LABEL[s] : ''}">${ch}</button>`;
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
  const maxTile = innerWidth >= 700 && innerHeight >= 900 ? 92 : innerWidth >= 700 ? 78 : 64;
  const boardGap = boards === 1 ? 0 : 14;           // espaço entre os tabuleiros
  const tileGap = boards === 1 ? gap : 4;
  const frame = boards === 1 ? 0 : 12;              // borda e respiro de cada tabuleiro
  const style = getComputedStyle(area);                 // espaço útil, descontando o respiro da área
  const innerW = area.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const innerH = area.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  // largura e altura que cada peça pode ter nesse arranjo (cols × linhas de tabuleiros)
  const tileBox = (cols, gridRows) => {
    const width = (innerW - (boards === 1 ? 28 : 8) - boardGap * (cols - 1)) / cols - frame;  // 28 px: bolinhas de quem jogou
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
   JANELAS
   ===================================================================== */

const CLOSE_BUTTON = `<button class="ib x" data-close aria-label="Fechar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;

/**
 * Abre a janela com o conteúdo dado.
 * @param {string} html
 * @param {boolean} [keepHandler] redesenho de um formulário: mantém o clique e a rolagem
 */
function openModal(html, keepHandler) {
  const panel = $('#md');
  if (!keepHandler) { panel.onclick = null; clearLookPreview(); }
  const scroll = panel.scrollTop;
  panel.innerHTML = CLOSE_BUTTON + html;
  if (keepHandler) panel.scrollTop = scroll;
  $('#ov').classList.add('on');
}

/** Fecha a janela aberta (e solta o tratador de cliques dela). */
function closeModal() {
  $('#md').onclick = null;
  clearLookPreview();
  $('#ov').classList.remove('on');
}

/** Há alguma janela aberta? */
const isModalOpen = () => $('#ov').classList.contains('on');

/** Resposta como deve aparecer: em maiúsculas, com acento. */
const wordDisplay = answer => displayLetters(answer.w).join('');
/** A resposta (ou as respostas, separadas por ·) como aparece no fim. */
const answerDisplay = () => allAnswers().map(wordDisplay).join(' · ');
/** Respostas com marcação de resolvida (várias palavras). */
const answersHtml = (typed = false) => {
  if (isMulti()) return `<div class="words">${allAnswers().map((a, b) => `<span class="${isSolved(b) ? 'ok' : 'miss'}">${escapeHtml(wordDisplay(a))}</span>`).join('')}</div>`;
  if (!typed) return `<div class="word">${escapeHtml(answerDisplay())}</div>`;
  // derrota: a resposta aparece "escrita", letra por letra
  return `<div class="word typed" aria-label="${escapeHtml(answerDisplay())}">${[...answerDisplay()].map((ch, i) => `<span style="--i:${i}" aria-hidden="true">${ch === ' ' ? '&nbsp;' : escapeHtml(ch)}</span>`).join('')}</div>`;
};

/** Cartão com o verbete da palavra (classe, sílabas, significado, origem). Vazio se não houver. */
function verbeteHtml(answer) {
  const v = meaningOf(answer);
  if (!v || !v.defs || !v.defs.length) {
    // sem verbete no arquivo: pelo menos o link para o dicionário (que também explica as flexões)
    if (!answer || !answer.w) return '';
    const url = 'https://pt.wiktionary.org/wiki/' + encodeURIComponent(answer.w);
    return `<div class="verbete"><div class="vh"><span class="vs">${escapeHtml(wordDisplay(answer))}</span></div>
      <a class="vf" href="${url}" target="_blank" rel="noopener">O que significa? Ver no Wikcionário ↗</a></div>`;
  }
  let tonicUsed = false;
  const syllables = (v.silabas || '').split('·').filter(Boolean).map(s => {
    if (!tonicUsed && v.tonica && s === v.tonica) { tonicUsed = true; return `<u>${escapeHtml(s)}</u>`; }
    return escapeHtml(s);
  }).join('<i>·</i>');
  const defs = v.defs.length > 1
    ? `<ol>${v.defs.map(d => `<li>${escapeHtml(d)}</li>`).join('')}</ol>`
    : `<p>${escapeHtml(v.defs[0])}</p>`;
  const extra = [
    v.etim ? `<p class="vx"><b>Origem:</b> ${escapeHtml(v.etim)}</p>` : '',
    v.sin ? `<p class="vx"><b>Sinônimos:</b> ${escapeHtml(v.sin.join(', '))}</p>` : '',
    v.ant ? `<p class="vx"><b>Antônimos:</b> ${escapeHtml(v.ant.join(', '))}</p>` : '',
  ].join('');
  const link = 'https://pt.wiktionary.org/wiki/' + encodeURIComponent(v.w);
  return `<div class="verbete">
    ${v.base ? `<p class="vbase"><b>${escapeHtml(wordDisplay(answer))}</b> ${v.base === 'forma' ? 'é uma forma de' : 'pode ser uma forma de'} <b>${escapeHtml(v.w)}</b>:</p>` : ''}
    <div class="vh"><span class="vs">${syllables || escapeHtml(v.w)}</span><span class="vc">${escapeHtml(v.classe)}</span></div>
    ${defs}${extra}
    <a class="vf" href="${link}" target="_blank" rel="noopener">Wikcionário · CC BY-SA 4.0 ↗</a>
  </div>`;
}

/** Janela de fim de partida (resultado, verbete e próximos passos). */
function showGameEnd() {
  const coop = game.coop;
  const finalPlayer = coop && game.won ? playerName(game.who[game.g.length - 1]) : '';
  const guessesBy = i => game.who.filter(w => w === i).length;
  const title = game.reason === 'time' ? 'Tempo esgotado'
    : game.won ? (coop ? 'Vocês acertaram!' : 'Você acertou!') : 'Não foi dessa vez';
  const multi = isMulti();
  const summary = (game.won ? `Em ${game.g.length} de ${availableRows()} tentativas`
    : multi ? `Acertou ${solvedCount()} de ${boardCount()} palavras` : 'A resposta era')
    + (game.hints ? ` · ${game.hints} dica${game.hints > 1 ? 's' : ''}` : '')
    + (finalPlayer ? ` · palpite final de ${escapeHtml(finalPlayer)}` : '');
  let details;
  if (coop) {
    details = `<div class="team">${[0, 1].map(i =>
      `<span class="p${i}"><i></i>${escapeHtml(playerName(i))}: ${guessesBy(i)} palpite${guessesBy(i) === 1 ? '' : 's'}</span>`).join('')}</div>`;
  } else if (game.custom || game.fx) {
    details = `<p class="note">${game.fx ? 'Partida com efeito secreto' : 'Partida personalizada'}: não entra nas estatísticas.</p>`;
  } else {
    details = `<h3>${escapeHtml(modeName(game.mode))}</h3>${statsHtml(game.mode, game.won ? game.g.length : 0)}`;
  }
  const daily = game.mode === 'daily';
  if (daily) details += '<p class="countdown">Nova palavra do dia em <b data-countdown></b></p><p class="note u-center">Quer continuar? No <b>Clássico</b> você joga quantas partidas quiser.</p>';
  const mainButton = daily ? '<button class="btn pri" data-exit>Ir para o Clássico</button>' : '<button class="btn pri" data-new>Nova partida</button>';
  if (daily && serverEnabled()) details += `<button class="btn btn-block u-mt14" data-ranking>🏆 Ver o ranking de hoje</button>`;
  if (daily) details += collectionNudge();
  openModal(`<h2>${title}</h2>
    <div class="sub">${summary}</div>
    ${answersHtml(!game.won)}
    ${game.mode === 'daily' && game.won && currentStreak() > 1 ? `<div class="u-center"><div class="streak">${FLAME}<b>${currentStreak()}</b> dias seguidos</div></div>` : ''}
    ${!multi && game.ans.ctx ? `<div class="sub">${escapeHtml(game.ans.ctx)}</div>` : ''}
    ${game.hints && !game.vs ? `<p class="hintsum">${game.hints === 1 ? 'Dica usada' : 'Dicas usadas'}: ${game.log.map(escapeHtml).join(' · ')}</p>` : ''}
    ${multi ? '' : verbeteHtml(game.ans)}
    ${details}
    ${serverEnabled() ? `<button class="nudge report-nudge" data-report-word>${svgIcon(ICONS.flag)}Algo errado com ${isMulti() ? 'estas palavras' : 'esta palavra'}? Avisar</button>` : ''}
    ${supportNudge()}
    <div class="btns end-btns"><button class="btn" data-share>Compartilhar</button>${mainButton}</div>`);
  updateCountdowns();
}

/** No fim da Palavra do dia: a palavra entrou na coleção (e o lembrete de guardar, quando cabe). */
function collectionNudge() {
  const list = parseCollection();
  const today = list.find(e => e.day === game.day);
  if (!today) return '';
  const won = list.filter(e => e.won).length;
  const text = today.won ? `Nova na sua coleção · ${won} ${won === 1 ? 'palavra' : 'palavras'}` : `Registrada na coleção · ${won} ${won === 1 ? 'conquistada' : 'conquistadas'}`;
  return `<button class="col-nudge" data-collection>${svgIcon(ICONS.book)}<span>${text}</span><b>Ver</b></button>${collectionSafetyNote(list.length)}`;
}

/** Abre "Avisar um erro" já com a palavra da partida que acabou; Voltar retorna ao resultado. */
function reportWordProblem() {
  const words = (isMulti() ? allAnswers().map(wordDisplay) : [answerDisplay()]).join(', ');
  showFeedback({ tipo: 'erro', texto: `Palavra: ${words} (${modeName(game.mode)}). O problema: ` }, showGameEnd);
}

/** Janela de fim de rodada do versus. */
function showRoundEnd() {
  const v = game.vs, last = v.last || { w: -1, reason: 'rows', rp: [0, 0] }, byPoints = v.cfg.fmt === 'points';
  const title = v.matchOver ? `${escapeHtml(playerName(v.champ))} venceu!`
    : last.w >= 0 ? `Rodada de ${escapeHtml(playerName(last.w))}` : 'Ninguém levou a rodada';
  const multi = isMulti();
  const why = multi && last.reason !== 'bank'
    ? `Palavras resolvidas: ${escapeHtml(playerName(0))} ${v.bs[0]} × ${v.bs[1]} ${escapeHtml(playerName(1))}`
      + (v.bs[0] === v.bs[1] && last.w >= 0 ? ' · desempate nos pontos' : '')
    : last.reason === 'solve' ? `${escapeHtml(playerName(last.w))} acertou a palavra`
    : last.reason === 'bank' ? `${escapeHtml(playerName(1 - last.w))} ficou sem tempo no banco` : 'As tentativas acabaram';
  const row = i => `<div class="rs p${i}${v.matchOver && v.champ === i ? ' champ' : ''}"><i></i><span>${escapeHtml(playerName(i))}${lookChipHtml(i)}</span>`
    + (byPoints ? `<em>${last.rp[i] >= 0 ? '+' : ''}${last.rp[i]} na rodada</em>` : '')
    + `<b>${byPoints ? v.score[i] : v.wins[i]}</b></div>`;
  const heading = v.matchOver ? 'Placar final' : byPoints ? `Placar · até ${v.cfg.target}` : `Rodadas · melhor de ${v.cfg.best}`;
  const buttons = v.matchOver
    ? '<button class="btn" data-exit>Sair</button><button class="btn pri" data-new>Revanche</button>'
    : '<button class="btn pri" data-next>Próxima rodada</button>';
  openModal(`<h2>${title}</h2><div class="sub">${why}${v.matchOver ? '' : ` · rodada ${v.round}`}</div>
    ${answersHtml()}${!multi && game.ans.ctx ? `<div class="sub">${escapeHtml(game.ans.ctx)}</div>` : ''}${multi ? '' : verbeteHtml(game.ans)}
    <h3>${heading}</h3><div class="rsl">${row(0)}${row(1)}</div>
    <div class="btns">${buttons}</div>`);
}

/** Texto para compartilhar com os quadradinhos coloridos. */
function shareText() {
  const squares = { c: '🟩', p: '🟨', a: '⬛' };
  const players = game.coop ? ` (${game.coop.names.join(' e ')})` : '';
  const score = `${game.won ? game.g.length : 'X'}/${availableRows()}`;
  const hints = game.hints ? ` · 💡${game.hints}` : '';
  if (game.mode === 'daily') {
    const link = /^https?:$/.test(location.protocol) && !/claude/.test(location.hostname) ? '\n' + location.origin + location.pathname.replace(/index\.html$/, '') : '';
    return `Letrada · Palavra do dia nº ${game.day}${game.deco ? ' ' + game.deco : ''} · ${score}\n` + game.e.map(r => r.map(s => squares[s]).join('')).join('\n') + link;
  }
  if (isMulti()) {
    const boards = boardCount(), words = ` · ${solvedCount()}/${boards} palavras`;
    const line = b => r => (boardEvals(b)[r] ? boardEvals(b)[r].map(s => squares[s]).join('') : '⬜'.repeat(game.L));
    const pair = (b1, b2) => game.g.map((_, r) => line(b1)(r) + '  ' + line(b2)(r)).join('\n');
    const grid = boards === 2 ? pair(0, 1) : pair(0, 1) + '\n\n' + pair(2, 3);
    return `Letrada · ${modeName(game.mode)}${players}${words} · ${score}\n` + grid;
  }
  return `Letrada · ${modeName(game.mode)}${players} · ${score}${hints}\n` + game.e.map(r => r.map(s => squares[s]).join('')).join('\n');
}

/** Compartilha (ou copia) o resultado com os quadradinhos. */
async function shareResult() {
  const text = shareText();
  try {
    await navigator.clipboard.writeText(text);
    toast('Resultado copiado');
  } catch (e) {
    // sem acesso à área de transferência: mostra o texto para copiar à mão
    $('#md').insertAdjacentHTML('beforeend', `<textarea rows="${game.e.length + 2}" readonly>${escapeHtml(text)}</textarea>`);
    $('#md textarea').select();
  }
}

/** Créditos de terceiros (resumo; o texto completo fica em LICENCAS/LEIAME.txt). */
const credits = () => 'Palavras: dicionário do LibreOffice (projeto pythonprobr/palavras, MPL-2.0) e frequências do FrequencyWords, de Hermit Dave (OpenSubtitles, CC BY-SA 4.0), com alterações. QR Code: Kazuhiko Arase (MIT). Verbetes: Wikcionário (CC BY-SA 4.0), com cortes.'
  + ' <a href="LICENCAS/LEIAME.txt" target="_blank" rel="noopener">Ver licenças</a>';

/** Janela "Como jogar". */
/**
 * Como jogar. Curto por padrão (o básico para a primeira partida); "Ver todos os modos e
 * regras" abre o resto, para quem quiser.
 */
function showHelp(full = false) {
  const example = (word, index, state) =>
    `<div class="ex">${[...word].map((ch, j) => `<div class="tile ${j === index ? state : ''}">${ch}</div>`).join('')}</div>`;
  const basics = `<h2>Como jogar</h2><p>Descubra a palavra escondida. Cada palpite precisa ser uma palavra válida do modo escolhido.</p>
  ${example('TIGRE', 0, 'c')}<p><b>T</b> está na palavra e na posição certa.</p>
  ${example('PRAIA', 2, 'p')}<p><b>A</b> está na palavra, mas em outra posição.</p>
  ${example('NOITE', 3, 'a')}<p><b>T</b> não está na palavra.</p>
  <p>Não precisa digitar acentos nem ç: eles aparecem quando a letra fica verde.</p>
  <h3>Palavra do dia</h3><p>Uma palavra de ${DAILY.letters} letras por dia, a mesma para todo mundo, com ${DAILY.attempts} tentativas e sem dicas. Ela muda à meia-noite. Compartilhe o resultado sem entregar a resposta.</p><p>Quer mais? No <b>Clássico</b> e nos outros modos não tem limite: jogue quantas partidas quiser.</p>`;
  const footer = `${serverEnabled() ? `<div class="help-fb"><div><b>Achou um erro ou teve uma ideia?</b><span>Uma palavra que não existe, um significado errado, algo que travou: conta pra gente.</span></div>
    <button class="btn btn-tight" data-feedback="ajuda">Avisar</button></div>` : ''}
  <p class="foot">Letrada · desenvolvido por <b>Raphael V.</b> (Myusei).<br>${credits()}</p>`;
  if (!full) {
    openModal(`${basics}<button class="btn help-more" data-help-more>Ver todos os modos e regras</button>${footer}`);
    return;
  }
  openModal(`${basics}
  <h3>Várias palavras</h3><p>Na Dupla e na Quadra (em Outros modos), cada palpite vale para duas ou quatro palavras ao mesmo tempo. O teclado mostra a cor de cada letra em cada palavra, na mesma posição dos tabuleiros. No coop e no versus, escolha "Palavras ao mesmo tempo" na hora de montar a partida.</p>
  <h3>Temas</h3><p>Em Outros modos → Temas, a resposta é sempre de um assunto, como Comidas ou Lugares, e o tamanho da palavra muda a cada partida. Nos temas existe uma dica a mais: uma pista sobre a resposta.</p>
  <h3>Torneios</h3><p>Em Outros modos → Torneios. <b>Oficiais:</b> todo mundo joga as mesmas palavras dentro do prazo; cada acerto vale de 6 pontos (na 1ª tentativa) a 1 (na 6ª) e o campeão ganha uma insígnia. <b>Entre amigos:</b> mata-mata de 4 ou 8, com um código para convidar; cada confronto tem 48 horas. <b>Neste aparelho:</b> de 2 a 6 pessoas passando o celular, sem internet. Os dois primeiros precisam de conta Google.</p>
  <h3>Insígnias</h3><p>São os símbolos ao lado de alguns nomes no ranking: da equipe, de quem ajudou a testar, de quem apoia e dos campeões de torneio. Toque no nome de alguém para ver o que cada insígnia significa. Quem tem insígnia escolhe até 3 para mostrar e algumas liberam aparências exclusivas.</p>
  <h3>Escrevendo</h3><p>Toque numa casa para escolher onde a próxima letra vai entrar. Tocar numa letra já digitada apaga ela e deixa a casa selecionada. No computador, as setas também movem a seleção. No coop e no versus, toque num palpite já feito para ver quem jogou.</p>
  <h3>Dicas</h3><p>Cada dica custa uma tentativa: revelar uma letra, apagar do teclado quatro das letras mais comuns que não estão na palavra ou, nos temas, ver uma pista sobre a resposta. Ao usar, o jogo mostra quantas respostas possíveis sobraram.</p>
  <h3>Versus</h3><p>Os dois revezam palpites no mesmo tabuleiro, e cada palpite também ajuda o adversário. Só pontua o que é novo: posição verde descoberta <b>+${VERSUS_POINTS.green}</b>, letra amarela nova <b>+${VERSUS_POINTS.yellow}</b>, no máximo <b>+${VERSUS_POINTS.maxPerGuess}</b> por palpite. Acertar a palavra vale <b>+${VERSUS_POINTS.solve}</b> mais <b>+${VERSUS_POINTS.perUnknown}</b> por posição que ainda não era verde, então acertar cedo vale mais. Quem começa a rodada alterna. Dica custa <b>${VERSUS_POINTS.hint}</b>. Se o tempo da jogada acabar, você perde a vez.</p>
  <h3>Deathmatch</h3><p>Cada um tem um banco de tempo que só corre na sua vez, além do limite por jogada. Estourar a jogada tira ${DEATHMATCH_PENALTY} s do banco; cada palpite devolve ${DEATHMATCH_BONUS} s. Zerou o banco, perdeu a rodada.</p>
  ${footer}`, true);
}

/* ---------- estatísticas ---------- */

/** Números e gráfico de tentativas de um modo. */
function statsHtml(modeId, highlightRow) {
  const s = store.get('stats', {})[modeId] || emptyStats();
  const winRate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
  const maxRow = Math.max(...Object.keys(s.dist).map(Number), modeRows(modeId)), top = Math.max(1, ...Object.values(s.dist));
  let bars = '';
  for (let i = 1; i <= maxRow; i++) {
    const count = s.dist[i] || 0;
    bars += `<span>${i}</span><i class="${highlightRow === i ? 'me' : count ? '' : 'z'}" style="width:${Math.max(8, (count / top) * 100)}%">${count}</i>`;
  }
  const chart = s.wins ? `<div class="dist">${bars}</div>`
    : '<p class="note dist-empty">Seus acertos aparecem aqui, por tentativa, depois da primeira vitória.</p>';
  return `<div class="stats"><div><b>${s.played}</b><span>Jogos</span></div><div><b>${winRate}%</b><span>Vitórias</span></div>`
    + `<div><b>${s.streak}</b><span>Sequência</span></div><div><b>${s.best}</b><span>Melhor</span></div></div>`
    + `<h3>Acertos por tentativa</h3>${chart}`;
}

/** "1 tentativa" ou "N tentativas". */
const attemptsText = n => (n === 1 ? '1 tentativa' : `${n} tentativas`);

/** Tentativas normais de um modo (para o gráfico ir até o fim: a Dupla tem 7, a Quadra 9). */
function modeRows(modeId) {
  if (modeId === 'daily') return DAILY.attempts;
  const extra = EXTRA_ROWS[modeWords(modeId)] || 0;
  const chosen = Number(lengthPref[modeId]);
  if (chosen) return (ATTEMPTS_BY_LENGTH[chosen] || 6) + extra;
  // "qualquer tamanho" (temas): vai até a palavra mais longa que pode sair
  const items = (WORD_SOURCES[modeSource(modeId)] || {}).items || [];
  const lengths = new Set(items.map(x => x.n.length));
  const most = Math.max(6, ...[...lengths].map(n => ATTEMPTS_BY_LENGTH[n] || 6));
  return most + extra;
}

/** Grupos de modos no seletor das estatísticas. */
const STATS_GROUPS = [
  ['Diário', m => m.id === 'daily'],
  ['Palavras', m => m.id === 'classic' || m.words],
  ['Temas', m => m.theme],
];

/* ---------- coleção de palavras ---------- */

const COLLECTION_REMINDER_AT = 20;   // a partir daqui, quem não tem conta é lembrado de guardar

/** Abas da janela de estatísticas. */
const statsTabs = current => `<div class="stabs" role="tablist">${[['numeros', 'Números'], ['colecao', `Coleção (${parseCollection().filter(e => e.won).length})`], ['conquistas', 'Conquistas']]
  .map(([id, label]) => `<button role="tab" data-stats-tab="${id}" aria-selected="${current === id}">${label}</button>`).join('')}</div>`;

/** Lembrete para quem não tem conta: a coleção mora só neste aparelho. */
function collectionSafetyNote(count) {
  if (signedIn() || count < COLLECTION_REMINDER_AT) return '';
  return `<p class="note col-safe">Sua coleção fica só neste aparelho. ${serverEnabled() ? '<b>Entre com Google</b> (Configurações) ou ' : ''}use <b>Guardar progresso</b> para não perder.</p>`;
}

/** Corpo da aba Coleção: as palavras do dia, da mais nova para a mais antiga. */
function collectionHtml() {
  const list = parseCollection();
  if (!list.length) {
    return '<p class="note dist-empty">Cada Palavra do dia que você terminar entra aqui, com o significado. Acertou, fica sua; se escapar, aparece apagadinha.</p>';
  }
  const won = list.filter(e => e.won).length;
  return `<p class="sub col-sum"><b>${won}</b> ${won === 1 ? 'palavra conquistada' : 'palavras conquistadas'}${list.length > won ? ` · ${list.length - won} ${list.length - won === 1 ? 'escapou' : 'escaparam'}` : ''}</p>
    <div class="col-grid">${list.map(e => `<button class="col-w${e.won ? '' : ' miss'}" data-col-day="${e.day}">
      <b>${escapeHtml(wordDisplay(e))}</b><small>nº ${e.day} · ${dayDate(e.day).slice(0, 5)}</small></button>`).join('')}</div>
    ${collectionSafetyNote(list.length)}`;
}

/** Uma palavra da coleção: o verbete e quando foi. */
function showCollectionWord(day) {
  const e = parseCollection().find(x => x.day === day);
  if (!e) return showStats('colecao');
  if (meanings === null) {                       // abriu antes de os verbetes chegarem: espera e mostra
    loadMeanings().then(() => { if (isModalOpen()) showCollectionWord(day); });
  }
  const answer = { w: e.w, n: normalizeWord(e.w) };
  openModal(`<div class="sub">Palavra do dia nº ${e.day} · ${dayDate(e.day)}</div>
    <h2 class="col-title">${escapeHtml(wordDisplay(answer))}</h2>
    <p class="col-res ${e.won ? 'ok' : 'miss'}">${e.won ? '✓ Você acertou' : 'Essa escapou'}</p>
    ${verbeteHtml(answer) || '<p class="note">Sem verbete para esta palavra.</p>'}
    <div class="btns"><button class="btn" data-stats-tab="colecao">Voltar</button><button class="btn pri" data-close>Fechar</button></div>`);
  $('#md').onclick = event => {
    const tab = event.target.closest('[data-stats-tab]');
    if (tab) showStats(tab.dataset.statsTab);
  };
}

/** Janela de estatísticas: números por modo e a coleção de palavras. */
function showStats(tab) {
  if (tab === 'conquistas') {
    openModal(`<h2>Estatísticas</h2>${statsTabs('conquistas')}<div class="stab-body">${achievementsHtml()}</div>`);
    $('#md').onclick = event => {
      const t = event.target.closest('[data-stats-tab]');
      if (t) showStats(t.dataset.statsTab);
    };
    return;
  }
  if (tab === 'colecao') {
    openModal(`<h2>Estatísticas</h2>${statsTabs('colecao')}<div class="stab-body">${collectionHtml()}</div>`);
    $('#md').onclick = event => {
      const t = event.target.closest('[data-stats-tab]');
      if (t) return showStats(t.dataset.statsTab);
      const word = event.target.closest('[data-col-day]');
      if (word) showCollectionWord(Number(word.dataset.colDay));
    };
    return;
  }
  const visible = MODES.filter(m => !m.lock && !m.hidden && !m.off);
  const selected = visible.some(m => m.id === mode) ? mode : 'classic';
  const played = id => ((store.get('stats', {})[id] || {}).played || 0);
  const option = m => `<option value="${m.id}"${m.id === selected ? ' selected' : ''}>${escapeHtml(m.name)}${played(m.id) ? ` · ${played(m.id)} ${played(m.id) === 1 ? 'jogo' : 'jogos'}` : ''}</option>`;
  const groups = STATS_GROUPS.map(([label, test]) => {
    const items = visible.filter(test);
    return items.length ? `<optgroup label="${label}">${items.map(option).join('')}</optgroup>` : '';
  }).join('');
  openModal(`<h2>Estatísticas</h2>${statsTabs('numeros')}
    <label class="pick"><span>Modo</span><select id="stSel" aria-label="Modo das estatísticas">${groups}</select></label>
    <div class="u-mt16" id="stBody">${statsHtml(selected)}</div>
    ${serverEnabled() ? '<button class="btn btn-block u-mt16" data-ranking>🏆 Ranking da Palavra do dia</button>' : ''}
    <p class="note">Partidas personalizadas, coop e versus não entram aqui.</p>`);
  $('#stSel').addEventListener('change', e => { $('#stBody').innerHTML = statsHtml(e.target.value); });
  $('#md').onclick = event => {
    const t = event.target.closest('[data-stats-tab]');
    if (t) showStats(t.dataset.statsTab);
  };
}

/* =====================================================================
   FORMULÁRIOS
   Os campos guardam o valor no objeto de regras `c` e redesenham a janela.
   data-set/data-v = opção, data-step = mais/menos, data-sw = liga/desliga.
   ===================================================================== */

/** Grupo de botões em que só um fica marcado (ex.: tamanho, tempo). */
const segmented = (c, key, options) => `<div class="seg">${options.map(([value, label]) =>
  `<button data-set="${key}" data-v="${value}" aria-pressed="${c[key] === value}">${label}</button>`).join('')}</div>`;

/** Campo numérico com botões − e +. */
const stepper = (c, key, min, max, step, format = x => x) => `<div class="step">
  <button data-step="${key}" data-d="${-step}" data-min="${min}" data-max="${max}" aria-label="Menos"${c[key] <= min ? ' disabled' : ''}>−</button>
  <output aria-live="polite">${format(c[key])}</output>
  <button data-step="${key}" data-d="${step}" data-min="${min}" data-max="${max}" aria-label="Mais"${c[key] >= max ? ' disabled' : ''}>+</button></div>`;

/** Linha com título, descrição e um interruptor. */
const toggle = (c, key, title, subtitle) => `<div class="tg"><div><b class="u-w6">${title}</b>${subtitle ? `<div class="sub">${subtitle}</div>` : ''}</div>
  <button class="sw" role="switch" aria-checked="${!!c[key]}" aria-label="${title}" data-sw="${key}"></button></div>`;

/** Campo de nome (o texto de exemplo também serve de rótulo para leitores de tela). */
const nameInput = (key, value, placeholder) =>
  `<input class="in" data-in="${key}" maxlength="14" autocomplete="off" value="${escapeHtml(value)}" placeholder="${placeholder}" aria-label="${placeholder}">`;

/** Aplica o clique de um campo ao objeto de regras. Devolve true se era um campo. */
function applyFormClick(c, data) {
  if (data.set) {
    const raw = data.v;
    c[data.set] = raw === '' || isNaN(raw) ? raw : +raw;
    return true;
  }
  if (data.step) {
    const key = data.step;
    let value = c[key] + Number(data.d);
    if (key === 'att' && value > 0 && value < 3) value = Number(data.d) > 0 ? 3 : 0; // tentativas: Auto ou de 3 em diante
    c[key] = Math.min(Number(data.max), Math.max(Number(data.min), value));
    return true;
  }
  if (data.sw) { c[data.sw] = !c[data.sw]; return true; }
  return false;
}

/** Copia os nomes digitados para o objeto de regras ("names.0" ou "me"). */
function readNameInputs(c) {
  document.querySelectorAll('#md [data-in]').forEach(input => {
    const [key, index] = input.dataset.in.split('.'), value = input.value.trim().slice(0, 14);
    if (index !== undefined) c[key][+index] = value || `Jogador ${+index + 1}`;
    else c[key] = value || 'Jogador';
  });
}

/**
 * Liga um formulário à janela.
 * @param {object} c objeto de regras sendo editado
 * @param {Function} draw redesenha a janela
 * @param {Object<string, Function>} actions botões com data-<ação> (ex.: data-go)
 */
function bindForm(c, draw, actions) {
  draw();
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (applyFormClick(c, button.dataset)) { readNameInputs(c); draw(); return; }
    for (const action in actions) {
      if (action in button.dataset) { readNameInputs(c); actions[action](button); return; }
    }
  };
}

/** Escolha de fonte de palavras e tamanho (coop e versus). */
function wordFields(c) {
  if (c.src === 'classic' && c.len === 'auto') c.len = 5;
  const sources = Object.entries(WORD_SOURCES).filter(([, s]) => !s.off).map(([key, s]) => [key, s.name]);
  const lengths = (c.src === 'classic' ? [] : [['auto', 'Qualquer']]).concat([4, 5, 6, 7, 8].map(n => [n, n]));
  return `<h3>Palavras</h3>${segmented(c, 'src', sources)}<h3>Tamanho</h3>${segmented(c, 'len', lengths)}`
    + `<h3>Palavras ao mesmo tempo</h3>${segmented(c, 'words', [[1, '1'], [2, '2'], [4, '4']])}`
    + (c.words > 1 ? '<p class="note">Cada palpite vale para todas as palavras. Sem dicas, com tentativas a mais.</p>' : '');
}

const HINT_OPTIONS = [[0, 'Nenhuma'], [1, '1'], [2, '2'], [3, '3']];

/** Personalizar as partidas solo (tempo, tentativas, dicas). */
function showSoloRules() {
  const c = { ...soloRules };
  const timerFields = () => {
    if (c.timer === 'game') return `<h3>Tempo da partida</h3>${stepper(c, 'tGame', 60, 600, 30, formatClock)}`;
    if (c.timer === 'move') return `<h3>Tempo por jogada</h3>${stepper(c, 'tMove', 10, 120, 5, formatSeconds)}<p class="note">Se o tempo acabar, você perde a tentativa.</p>`;
    return '';
  };
  bindForm(c, () => openModal(`<h2>Personalizar</h2><p class="sub">Vale para o Clássico e os Temas.</p>
    ${toggle(c, 'custom', 'Regras personalizadas', c.custom ? 'Ligado: escolha abaixo o tempo, as tentativas e as dicas' : 'Desligado: sem tempo, tentativas conforme o tamanho e 2 dicas')}
    ${c.custom ? `<h3>Tempo</h3>${segmented(c, 'timer', [['off', 'Sem tempo'], ['game', 'Por partida'], ['move', 'Por jogada']])}
      ${timerFields()}
      <h3>Tentativas</h3>${stepper(c, 'att', 0, 10, 1, v => v || 'Auto')}
      <p class="note">${c.att ? 'De 3 a 10. Volte ao Auto tirando abaixo de 3.' : 'Auto: o jogo escolhe conforme o tamanho da palavra (6 para 5 letras). Toque em + para escolher de 3 a 10.'}</p>
      <h3>Dicas por partida</h3>${segmented(c, 'max', HINT_OPTIONS)}
      <p class="note">Partidas personalizadas não entram nas estatísticas.</p>` : ''}
    <div class="btns"><button class="btn pri" data-go>Jogar</button></div>`, true),
  { go: () => { soloRules = c; store.set('solo', c); closeModal(); newGame(); } });
}

/** Campos das regras do jogar junto. */
function coopFields(c) {
  return `${wordFields(c)}${toggle(c, 'custom', 'Personalizar', 'Padrão: sem tempo e 2 dicas')}
  ${c.custom ? `<h3>Tempo</h3>${segmented(c, 'timer', [['off', 'Sem tempo'], ['game', 'Por partida']])}
    ${c.timer === 'game' ? `<div class="u-mt10">${stepper(c, 'tGame', 60, 600, 30, formatClock)}</div>` : ''}
    <h3>Dicas por partida</h3>${segmented(c, 'max', HINT_OPTIONS)}` : ''}`;
}

/** Campos das regras do versus. */
function versusFields(c) {
  const goal = c.fmt === 'points'
    ? segmented(c, 'target', [[10, 'até 10'], [20, 'até 20'], [30, 'até 30']])
    : segmented(c, 'best', [[3, '3 rodadas'], [5, '5 rodadas']]);
  const defaults = c.dm
    ? 'Padrão: banco de 90 a 150 s e 20 a 30 s por jogada, conforme o tamanho'
    : 'Padrão: 30 a 45 s por jogada, conforme o tamanho';
  const timeFields = c.dm
    ? `<h3>Banco de cada jogador</h3>${stepper(c, 'bank', 30, 300, 15, formatSeconds)}
       <h3>Limite por jogada</h3>${stepper(c, 'dmMove', 10, 120, 5, formatSeconds)}
       <h3>Tempo devolvido por palpite</h3>${stepper(c, 'bonus', 0, 5, 1, v => v + ' s')}`
    : `<h3>Tempo por jogada</h3>${stepper(c, 'tMove', 10, 120, 5, formatSeconds)}`;
  return `<h3>Tipo</h3>${segmented(c, 'dm', [[0, 'Normal'], [1, 'Deathmatch']])}
  <h3>Formato</h3>${segmented(c, 'fmt', [['points', 'Por pontos'], ['best', 'Melhor de']])}
  <div class="u-mt8">${goal}</div>
  ${wordFields(c)}
  ${toggle(c, 'custom', 'Personalizar tempo', defaults)}
  ${c.custom ? timeFields : ''}`;
}

/** Cópia editável das regras de coop/versus (o deathmatch vira 0/1 para os botões). */
function editableRules(kind) {
  const source = kind === 'versus' ? versusRules : coopRules;
  return { ...source, names: [...source.names], dm: source.dm ? 1 : 0 };
}

/** Guarda as regras editadas (o deathmatch volta a ser verdadeiro/falso). */
function saveRules(kind, c) {
  if (kind === 'versus') { versusRules = { ...c, dm: !!c.dm }; store.set('vs', versusRules); }
  else { coopRules = { ...c }; store.set('coop', coopRules); }
}

/** O nome usado no online vale para coop e versus. */
function saveMyName(name) {
  coopRules.me = versusRules.me = name;
  store.set('coop', coopRules);
  store.set('vs', versusRules);
}

/** Título da tela de regras conforme o tipo de partida. */
const setupTitle = kind => (kind === 'versus' ? 'Versus' : 'Jogar junto');

/** Regras do coop ou versus no mesmo aparelho. */
function showLocalSetup(kind) {
  const c = editableRules(kind);
  bindForm(c, () => openModal(`${backButton(kind, setupTitle(kind))}<h2>Neste aparelho</h2>
    <h3>Jogadores</h3><div class="two">${nameInput('names.0', c.names[0], 'Jogador 1')}${nameInput('names.1', c.names[1], 'Jogador 2')}</div>
    ${kind === 'versus' ? versusFields(c) : coopFields(c)}
    <div class="btns"><button class="btn pri" data-go>Começar</button></div>`, true),
  {
    go: () => {
      saveRules(kind, c);
      closeModal();
      leaveOnline(true);
      pauseCurrentGame();                 // a partida solo (com palpite, dica ou letras) fica guardada para voltar
      mode = kind;
      store.set('mode', mode);
      game = null;
      const players = { type: 'local', names: [...c.names], turn: 0 };
      if (kind === 'versus') startMatch(players);
      else newGame('coop', players);
      toast(`${c.names[0]} começa`);
    },
  });
}

/** Criar ou entrar numa sala online. */
function showOnlineSetup(kind) {
  if (isOnline()) {
    openModal(`${backButton(kind, setupTitle(kind))}<h2>Em aparelhos diferentes</h2>
      <p>Vocês estão na sala <b>${escapeHtml(game.coop.room || roomCode)}</b>.</p>
      <div class="btns"><button class="btn" data-leave>Sair da sala</button></div>`);
    return;
  }
  const c = editableRules(kind);
  const draw = () => {
    const createdRoom = $('#croom')?.innerHTML;   // mantém o código da sala ao redesenhar
    openModal(`${backButton(kind, setupTitle(kind))}<h2>Em aparelhos diferentes</h2>
      <h3>Seu nome</h3>${nameInput('me', c.me, 'Seu nome')}
      <p class="sub u-mt8 u-ink" id="cst" aria-live="polite"></p>
      ${currentInviteTarget() ? `<p class="inv-note">Chamando <b>${escapeHtml(inviteTarget.nome)}</b>: crie a sala e o convite vai na hora.</p>` : ''}
      <div class="box"><b>Criar uma sala</b><span class="sub">Você define as regras e passa o código</span>
        ${kind === 'versus' ? versusFields(c) : coopFields(c)}
        <div id="croom"></div><div class="btns"><button class="btn pri" data-host>${currentInviteTarget() ? `Criar sala e chamar ${escapeHtml(inviteTarget.nome)}` : 'Criar sala'}</button></div></div>
      <div class="box"><b>Entrar numa sala</b><span class="sub">Digite o código que te passaram</span>
        <div class="two"><input class="in code-in" id="jcode" maxlength="5" autocomplete="off" autocapitalize="characters" placeholder="ABC12"><button class="btn pri" data-join>Entrar</button></div></div>`, true);
    if (createdRoom) showRoomCode(null, createdRoom);
  };
  bindForm(c, draw, {
    host: () => { saveRules(kind, c); saveMyName(c.me); hostRoom(kind); },
    join: () => { saveMyName(c.me); joinRoom($('#jcode').value); },
    copy: button => copyText(button.dataset.copy, 'Código copiado'),
    shareRoom: button => shareRoomLink(button.dataset.shareRoom),
  });
}

/** Mostra o código da sala criada e esconde o botão "Criar sala". */
function showRoomCode(code, existingHtml) {
  const box = $('#croom');
  if (!box) return;
  box.innerHTML = existingHtml || `<div class="code">${code}</div>
    <p class="sub u-center u-mb10">Aguardando o outro jogador entrar…</p>
    <div class="two"><button class="btn" data-copy="${code}">Copiar código</button><button class="btn pri" data-share-room="${code}">Enviar link</button></div>`;
  const createButton = $('[data-host]');
  if (createButton) createButton.parentNode.style.display = 'none';
  if (code) sendPendingInvite(code);                 // chamando um amigo da lista (convites.js)
}

/* =====================================================================
   MENU DE MODOS
   ===================================================================== */

const CHEVRON = svgIcon('<path d="M9 6l6 6-6 6"/>', 'ch');
const CHECKMARK = svgIcon('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'ok');

/** Item de menu com ícone, título, descrição e marcador à direita. */
const menuItem = (attrs, icon, title, desc, trailing) =>
  `<button class="mi" ${attrs}><i>${svgIcon(icon)}</i><span><b>${title}</b><small>${desc}</small></span>${trailing}</button>`;

/** Botão "voltar" para outra tela do menu. */
const backButton = (view, label) =>
  `<button class="backb" data-view="${view}">${svgIcon('<path d="M15 6l-6 6 6 6"/>')}${label}</button>`;

/**
 * Menu "Outros modos" e seus submenus.
 * @param {string} view 'root', 'themes', 'coop', 'versus', 'local-coop', 'online-versus', …
 */
function showModesMenu(view = 'root') {
  const current = MODES.find(m => m.id === mode);
  if (view === 'root') {
    openModal(`<h2>Outros modos</h2><div class="ml">
      ${menuItem('data-view="themes"', ICONS.themes, 'Temas', current.theme ? `Jogando: ${current.name}` : `${MODES.filter(m => m.theme && !m.lock && !m.off).slice(0, 2).map(m => m.name).join(', ')} e mais`, CHEVRON)}
      ${menuItem('data-view="multi"', MODES.find(m => m.id === 'quadra').icon, 'Várias palavras', mode === 'dupla' || mode === 'quadra' ? `Jogando: ${modeName(mode)}` : 'Dupla e Quadra', CHEVRON)}
      ${menuItem('data-view="coop"', ICONS.coop, 'Jogar junto', 'Coop no mesmo aparelho ou online', mode === 'coop' ? CHECKMARK : CHEVRON)}
      ${menuItem('data-view="versus"', ICONS.versus, 'Versus', 'Disputa por pontos, melhor de 3 ou deathmatch', mode === 'versus' ? CHECKMARK : CHEVRON)}
      ${menuItem('data-tour-list', ICONS.trophy, 'Torneios', 'Oficiais, chave entre amigos ou neste aparelho', mode === 'torneio' ? CHECKMARK : CHEVRON)}</div>`);
  } else if (view === 'themes') {
    const items = MODES.filter(m => m.theme && !m.off).map(m => menuItem(
      `data-pick="${m.id}"${m.lock ? ' aria-disabled="true"' : ''}`, m.icon, m.name, m.desc,
      m.lock ? '<small class="tag">em breve</small>' : m.id === mode ? CHECKMARK : ''));
    openModal(`${backButton('root', 'Outros modos')}<h2>Temas</h2><div class="ml">${items.join('')}</div>`);
  } else if (view === 'multi') {
    const items = MODES.filter(m => m.words).map(m => menuItem(`data-pick="${m.id}"`, m.icon, m.name, m.desc, m.id === mode ? CHECKMARK : ''));
    openModal(`${backButton('root', 'Outros modos')}<h2>Várias palavras</h2><p class="sub u-mb14">Cada palpite vale para todas as palavras ao mesmo tempo. Há algumas tentativas a mais e nenhuma dica.</p><div class="ml">${items.join('')}</div>`);
  } else if (view === 'coop' || view === 'versus') {
    const intro = view === 'versus'
      ? 'Mesmo tabuleiro, palpites revezados. Cada palpite seu também ajuda o adversário.'
      : 'Vocês dividem o tabuleiro e revezam os palpites. As dicas também são do time.';
    openModal(`${backButton('root', 'Outros modos')}<h2>${setupTitle(view)}</h2><p class="sub u-mb14">${intro}</p><div class="ml">
      ${menuItem(`data-view="local-${view}"`, ICONS.device, 'Neste aparelho', 'Passem o celular a cada palpite', CHEVRON)}
      ${menuItem(`data-view="online-${view}"`, ICONS.link, 'Em aparelhos diferentes', 'Cada um no seu, com código de sala', isOnline() && mode === view ? CHECKMARK : CHEVRON)}</div>`);
  } else if (view.startsWith('local-')) {
    showLocalSetup(view.slice(6));
  } else if (view.startsWith('online-')) {
    showOnlineSetup(view.slice(7));
  }
}

/* =====================================================================
   CONFIGURAÇÕES, TEMA E ACESSIBILIDADE
   ===================================================================== */

/** Aplica o tema escolhido no jogo. Usa um atributo próprio (data-mode) que vence o do visualizador. */
/* =====================================================================
   APARÊNCIA: tema visual, estilo de animação e sons
   ===================================================================== */

/*
 * Temas. `dark: true`: tema que nasceu escuro (a ideia dele é a noite, como Neon, Terminal e
 * Ano Novo) fica sempre escuro, mesmo com o aparelho ou o jogo no modo claro. Os outros seguem
 * o modo escolhido. Todo tema precisa de `mark`: a cor que o identifica no selo do placar online
 * (o teste de qualidade falha se faltar). `sample` são as cores da prévia: certo, outra posição, fora, fundo.
 */
const SKINS = [
  { id: 'papel', name: 'Papel e tinta', mark: '#2a2620', desc: 'Creme e nanquim, letras como peças', sample: ['#3d8b56', '#cf9a2e', '#8b8274', '#faf6ee'], fx: 'papel' },
  { id: 'classico', name: 'Clássico', mark: '#787c7e', desc: 'O visual original, limpo e neutro', sample: ['#2f9d6a', '#d6a020', '#787c7e', '#ffffff'] },
  { id: 'terminal', name: 'Terminal', mark: '#1fbf55', desc: 'Fósforo verde e letras caindo', sample: ['#1fbf55', '#d9a514', '#1b2a1f', '#020604'], fx: 'terminal', dark: true },
  // exclusivas: liberadas por insígnias (o dono escolhe no painel qual insígnia libera qual)
  { id: 'dourado', name: 'Dourado', mark: '#c9930f', desc: 'Salão de gala: folhas de ouro, luz e medalhão', sample: ['#3f8a4f', '#d4a017', '#8f8166', '#fbf4e2'], exclusive: true, badge: 'Apoiador', fx: 'dourado' },
  { id: 'aurora', name: 'Aurora', mark: '#7f6fd0', desc: 'Aurora boreal ondulando no céu, lilás e verde-água', sample: ['#2f8f7d', '#d39a2c', '#857d99', '#f6f4fb'], exclusive: true, badge: 'Testador', fx: 'aurora' },
  { id: 'prancheta', name: 'Prancheta', mark: '#1b6fa8', desc: 'Mesa de projeto: réguas, linhas-guia e notas a lápis', sample: ['#2e9a6e', '#d4a32a', '#7d90a6', '#eef5fb'], exclusive: true, badge: 'Beta tester', fx: 'prancheta' },
  // hidden: só aparece na lista para quem tem (a equipe e o dono); para os outros, nem bloqueado
  { id: 'equipe', name: 'Equipe', mark: '#1f3a6e', desc: 'Azul-marinho e prata, com escudo e radar', sample: ['#2f8a6a', '#d1a02a', '#7f8ba3', '#eef2f8'], exclusive: true, hidden: true, fx: 'equipe' },
  { id: 'realeza', name: 'Realeza', mark: '#7a1f3d', desc: 'Vinho e ouro, coroa e arabescos, só do dono', sample: ['#3d8b5a', '#d9a521', '#8a6f78', '#f7efe9'], exclusive: true, hidden: true, fx: 'realeza' },
  // secretas: liberadas por palavra secreta (efeitos.js); só aparecem na lista depois
  // datas comemorativas: animados (com versão parada para "Reduzir animações"), liberados por insígnia
  { id: 'natal', name: 'Natal', mark: '#c0392b', desc: 'Neve caindo, pisca-pisca e verde de pinheiro', sample: ['#2f7d4f', '#d9a426', '#8e8a7f', '#fbf6ee'], exclusive: true, badge: 'Natal', fx: 'natal' },
  { id: 'anonovo', name: 'Ano Novo', mark: '#c9a227', desc: 'Noite de festa com fogos e brilho dourado', sample: ['#1f9e86', '#e0b528', '#6f7892', '#0f1630'], exclusive: true, badge: 'Ano Novo', fx: 'anonovo', dark: true },
  { id: 'neon', name: 'Neon', mark: '#ff2fa3', desc: 'Letreiro de madrugada, rosa e ciano', sample: ['#19d3c5', '#ffb21a', '#4a3f6b', '#120d22'], exclusive: true, hidden: true, secret: true, fx: 'neon', dark: true },
  { id: 'sepia', name: 'Sépia', mark: '#7a5230', desc: 'Fotografia antiga, tons de café com leite', sample: ['#6f8a3c', '#c08a2e', '#9e958a', '#f1e6d2'], exclusive: true, hidden: true, secret: true, fx: 'sepia' },
];
/** Aparências exclusivas que a conta liberou (guardado no aparelho para abrir já certo). */
const unlockedLooks = () => store.get('looks', []);

/* ---------- aparências criadas no painel ---------- */

const CUSTOM_COLOR_KEYS = ['bg', 'ink', 'mute', 'line', 'surf', 'key', 'ok', 'mid', 'no', 'face'];

/**
 * Junta à lista de temas as aparências criadas no painel (vêm do servidor; a última lista
 * fica guardada para funcionar sem internet). Todas são exclusivas: liberadas por insígnia.
 */
function setCustomLooks(list) {
  const valid = (Array.isArray(list) ? list : []).filter(a => /^[a-z][a-z0-9-]{2,23}$/.test(a.id || '')
    && !SKINS.some(s => s.id === a.id && !s.custom)
    && CUSTOM_COLOR_KEYS.every(k => isHexColor(a.claro && a.claro[k]) && isHexColor(a.escuro && a.escuro[k])));
  for (let i = SKINS.length - 1; i >= 0; i--) if (SKINS[i].custom) SKINS.splice(i, 1);
  valid.forEach(a => SKINS.push({
    id: a.id, name: String(a.nome || a.id).slice(0, 24), desc: String(a.descricao || 'Aparência especial').slice(0, 80),
    mark: safeColor(a.marca), sample: [a.claro.ok, a.claro.mid, a.claro.no, a.claro.bg], exclusive: true, custom: true,
    colors: { claro: a.claro, escuro: a.escuro },
  }));
  store.set('customLooks', valid);
}

/** Liga (ou desliga, com null) as cores de uma aparência do painel, como variáveis do CSS. */
function applyCustomColors(skin) {
  const style = document.documentElement.style;
  CUSTOM_COLOR_KEYS.forEach(k => {
    if (skin) style.setProperty('--' + k, `light-dark(${safeColor(skin.colors.claro[k])}, ${safeColor(skin.colors.escuro[k])})`);
    else style.removeProperty('--' + k);
  });
}

/** O tema que esta pessoa está usando (só um que ela tem de verdade). */
const myLook = () => { const id = currentSkin(); return lookAvailable(id) ? id : 'papel'; };

/* ---------- temas da época (ligados para todos nas datas comemorativas) ---------- */

/**
 * Nestas datas (horário de Brasília), o tema da festa liga sozinho para todo mundo, mesmo sem a
 * insígnia. Quem escolher outro tema durante a festa fica com a escolha até a próxima festa.
 * Passada a data, volta o tema de antes (quem ganhou a insígnia pode continuar usando).
 * As datas batem com as das insígnias Natal e Ano Novo no servidor.
 */
const SEASONAL_SKINS = [
  { id: 'natal', name: 'Natal', icon: '🎄', from: '12-24', to: '12-25' },
  { id: 'anonovo', name: 'Ano Novo', icon: '🎆', from: '12-31', to: '01-01' },
];

/** O tema da época de hoje, com uma chave por festa e ano (ex.: "natal-2026"), ou null. */
function seasonalSkin() {
  const today = brasiliaDate(), md = today.slice(5), year = Number(today.slice(0, 4));
  for (const s of SEASONAL_SKINS) {
    const wraps = s.from > s.to;                                   // passa da virada do ano (31/12 → 1/1)
    const inside = wraps ? md >= s.from || md <= s.to : md >= s.from && md <= s.to;
    if (inside) return { ...s, key: `${s.id}-${wraps && md <= s.to ? year - 1 : year}` };
  }
  return null;
}

/** O tema que vale agora: o da época (se a pessoa não escolheu outro nesta festa) ou o escolhido. */
function currentSkin() {
  const season = seasonalSkin();
  if (season && store.get('seasonOff', '') !== season.key) return season.id;
  return store.get('skin', 'papel');
}
/** Tema vindo do outro aparelho: só se este jogo conhecer (versão mais antiga = visual neutro, sem nada). */
const knownLook = id => (SKINS.some(s => s.id === id) ? id : null);

/** Tema de um jogador no online (null fora do online ou se esta versão não conhece o tema). */
function onlineLook(i) {
  const id = game && game.coop && game.coop.type === 'online' && game.coop.looks ? knownLook(game.coop.looks[i]) : null;
  return (id && SKINS.find(s => s.id === id)) || null;
}

/** Tema raro: de insígnia, secreto ou de data. Ganha selo e moldura especiais no online. */
const rareLook = skin => Boolean(skin && (skin.exclusive || skin.secret || skin.hidden));

/**
 * Selo com o tema de um jogador no online: bolinha com as cores do tema e o nome.
 * Mostra quem é quem sem mudar as cores do tabuleiro e do teclado de ninguém.
 */
function lookChipHtml(i) {
  const skin = onlineLook(i);
  if (!skin) return '';
  return `<span class="lk${rareLook(skin) ? ' rare' : ''}" data-look="${skin.id}" style="--lkc:${safeColor(skin.mark)};--lkb:${safeColor(skin.sample[3])}" title="Tema ${escapeHtml(skin.name)}"><i></i><span>${escapeHtml(skin.name)}</span></span>`;
}

/**
 * Moldura do cartão de um jogador no placar online, com a cor e um detalhe do tema dele
 * (estilos pequenos em letrada.css: o outro aparelho não precisa baixar o tema).
 * Na primeira vez que o placar de uma sala aparece, os cartões entram com o efeito do tema.
 */
let lookIntroRoom = null;
function lookFrameAttrs(i) {
  const skin = onlineLook(i);
  if (!skin) return { cls: '', attrs: '' };
  const intro = lookIntroRoom === lookRoom();
  return {
    cls: ` framed${rareLook(skin) ? ' rare' : ''}${intro ? ' intro' : ''}`,
    attrs: ` data-look="${skin.id}" style="--lkc:${safeColor(skin.mark)};--lkb:${safeColor(skin.sample[3])}"`,
  };
}
const lookRoom = () => (game.coop && (game.coop.room || roomCode)) || '';
/** Marca a sala atual para a entrada com efeito (uma vez por sala). Diz se a entrada está acontecendo. */
function queueLookIntro() {
  const room = lookRoom();
  if (!game.coop || game.coop.type !== 'online' || !room || lookIntroRoom === `done:${room}`) return false;
  if (lookIntroRoom === room) return true;
  lookIntroRoom = room;
  setTimeout(() => { if (lookIntroRoom === room) lookIntroRoom = `done:${room}`; }, 1600);
  return true;
}

/** A pessoa pode usar este visual? (os exclusivos dependem de insígnia) */
const lookAvailable = id => {
  const s = SKINS.find(x => x.id === id);
  const season = seasonalSkin();
  return !!s && (!s.exclusive || unlockedLooks().includes(id) || (s.secret && secrets.unlocked.includes(id)) || (season && season.id === id));
};
const ANIMS = [
  { id: 'padrao', name: 'Padrão', desc: 'Rápida e discreta' },
  { id: 'maquina', name: 'Máquina de escrever', desc: 'O tipo bate no papel e o carro volta' },
  { id: 'mecanico', name: 'Teclado mecânico', desc: 'As casas afundam como teclas' },
  { id: 'caligrafia', name: 'Caligrafia', desc: 'Escrita à mão e marca-texto' },
];
let soundOn = store.get('sound', false);
/**
 * Efeitos dos temas animados. Cada um mora em js/temas/<id>.js e css/temas/<id>.css
 * e só é baixado quando alguém usa o tema: tema novo (eventos do ano, insígnias)
 * não pesa para quem não usa. O arquivo do tema se registra aqui:
 *   THEME_FX.<id> = { start(layer) { ...; return stop } }
 * "layer" é a camada de cenário atrás do jogo; "stop" (opcional) desliga o que ficou rodando.
 * Regra: todo tema animado tem versão parada e bonita para "Reduzir animações" (motionReduced, em animacoes.js).
 */
const THEME_FX = {};
const themeFxFiles = {};
let themeFxStop = null;

/** Baixa (uma vez) o estilo e o código do efeito de um tema. */
function loadThemeFx(id) {
  if (!themeFxFiles[id]) {
    const file = (tag, attrs) => new Promise((resolve, reject) => {
      const el = Object.assign(document.createElement(tag), attrs, { onload: resolve, onerror: reject });
      document.head.append(el);
    });
    themeFxFiles[id] = Promise.all([
      file('link', { rel: 'stylesheet', href: `css/temas/${id}.css` }),
      file('script', { src: `js/temas/${id}.js` }),
    ]).catch(err => { delete themeFxFiles[id]; throw err; });   // sem internet: tenta de novo na próxima vez
  }
  return themeFxFiles[id];
}

/** Visual do jogo: 'papel' (padrão), 'classico' ou 'terminal'. */
function applySkin(choice) {
  if (!lookAvailable(choice)) choice = 'papel';          // exclusiva sem a insígnia: volta ao padrão
  setSkinColors(choice);
  if (turnLookKey) { turnLookKey = '-'; syncTurnLook(); return; }   // online: o cenário é o de quem está na vez
  const skin = SKINS.find(s => s.id === choice);
  setSkinDecor(skin && skin.fx);
}

/** Liga as cores de um tema na página (sem guardar nem checar se a pessoa tem o tema). */
function setSkinColors(id) {
  const root = document.documentElement;
  const custom = SKINS.find(s => s.id === id && s.custom);
  applyCustomColors(custom);
  if (id !== 'papel') root.dataset.skin = custom ? 'custom' : id;
  else delete root.dataset.skin;
  const skin = SKINS.find(s => s.id === id);
  if (skin && skin.dark) root.dataset.alwaysDark = '';     // tema que nasceu escuro: sempre escuro
  else delete root.dataset.alwaysDark;
  $('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor);
}

/**
 * Cenário do tema atual, atrás do jogo. Baixa o efeito na primeira vez; se o jogador
 * trocar de tema enquanto baixa, o cenário antigo não aparece. force: recomeça o mesmo
 * cenário (por exemplo, quando "Reduzir animações" muda).
 */
async function setSkinDecor(kind, force = false) {
  const old = document.querySelector('.skin-decor');
  if (old && old.dataset.kind === kind && !force) return;
  if (themeFxStop) { themeFxStop(); themeFxStop = null; }
  if (old) old.remove();
  if (!kind) return;
  const layer = document.createElement('div');
  layer.className = `skin-decor decor-${kind}`;
  layer.dataset.kind = kind;
  layer.setAttribute('aria-hidden', 'true');
  document.body.prepend(layer);
  try {
    await loadThemeFx(kind);
  } catch {
    return;                                    // sem o arquivo (offline na primeira vez): fica só com as cores
  }
  if (!layer.isConnected || !THEME_FX[kind]) return;   // trocou de tema enquanto baixava
  themeFxStop = THEME_FX[kind].start(layer) || null;
}

/** Estilo de animação ao digitar e revelar. */
function applyAnim(choice) {
  document.documentElement.dataset.anim = ANIMS.some(a => a.id === choice) ? choice : 'padrao';
}

/* ---------- sons sintetizados (sem arquivos de áudio) ---------- */
let audio = null;

/** Toca um som curto: 'key', 'enter', 'error' ou 'win'. Só com o som ligado. */
function playSound(kind) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const style = document.documentElement.dataset.anim || 'padrao', t = audio.currentTime;
    const tone = (freq, dur, vol, type = 'sine', at = 0) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      o.connect(g).connect(audio.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
    };
    const noise = (dur, vol, freq, q = 1, at = 0) => {
      const length = Math.floor(audio.sampleRate * dur), buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), g = audio.createGain();
      src.buffer = buffer; filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = q;
      g.gain.value = vol;
      src.connect(filter).connect(g).connect(audio.destination); src.start(t + at);
    };
    if (kind === 'key') {
      if (style === 'maquina') { noise(0.04, 0.9, 2400, 1.2); tone(130, 0.05, 0.25, 'triangle'); }
      else if (style === 'mecanico') { noise(0.025, 0.6, 4200, 0.8); tone(190, 0.06, 0.3, 'triangle'); }
      else if (style === 'caligrafia') noise(0.09, 0.18, 6500, 0.7);
      else tone(880, 0.03, 0.06);
    } else if (kind === 'enter') {
      if (style === 'maquina') { noise(0.22, 0.25, 1200, 0.6); tone(2093, 0.9, 0.12, 'sine', 0.18); tone(4186, 0.6, 0.04, 'sine', 0.18); }
      else if (style === 'mecanico') { noise(0.03, 0.7, 3000, 0.8); tone(140, 0.09, 0.35, 'triangle'); }
      else tone(520, 0.08, 0.08, 'triangle');
    } else if (kind === 'error') {
      tone(140, 0.16, 0.12, 'square');
    } else if (kind === 'win') {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 0.08, 'triangle', 0.9 + i * 0.09));
    }
  } catch (e) { /* sem áudio: segue em silêncio */ }
}

/** Menu de Aparência: escolhe tema, animação e sons, com prévia ao vivo. */
function showAppearance() {
  const skin = currentSkin(), anim = store.get('anim', 'padrao'), season = seasonalSkin();
  const skinCard = s => {
    const open = lookAvailable(s.id), on = open && s.id === skin;
    return `<button class="look${on ? ' on' : ''}${open ? '' : ' locked'}" data-look-preview="${s.id}" ${open ? `data-look-skin="${s.id}"` : 'aria-disabled="true"'} aria-pressed="${on}">
      <span class="swatch" style="background:${safeColor(s.sample[3])}">${s.sample.slice(0, 3).map(c => `<i style="background:${safeColor(c)}"></i>`).join('')}</span>
      <b>${escapeHtml(s.name)}${s.exclusive ? ' <span class="excl">' + (open ? '✦ exclusivo' : s.badge ? `🔒 insígnia ${escapeHtml(s.badge)}` : '🔒 com insígnia') + '</span>' : ''}</b><small>${escapeHtml(s.desc)}</small></button>`;
  };
  const animCard = a => `<button class="look${a.id === anim ? ' on' : ''}" data-look-anim="${a.id}" aria-pressed="${a.id === anim}">
      <b>${a.name}</b><small>${a.desc}</small></button>`;
  openModal(`${backButton('settings', 'Configurações').replace('data-view="settings"', 'data-look-back')}<h2>Aparência</h2>
    <div class="demo" aria-hidden="true"><div class="row" id="demoRow">${'<div class="tile"></div>'.repeat(5)}</div></div>
    <h3>Tema</h3><p class="note look-hint">${matchMedia('(hover: hover)').matches ? 'Passe o mouse' : 'Segure o dedo'} sobre um tema para ver como fica, até os que ainda estão trancados.</p>${season ? `<p class="note season-note">${season.icon} Hoje o tema ${season.name} está liberado para todos${skin === season.id ? '. Escolha outro, se preferir' : ''}.</p>` : ''}<div class="looks">${SKINS.filter(s => !s.hidden || lookAvailable(s.id)).map(skinCard).join('')}</div>
    <h3>Animação</h3><div class="looks two">${ANIMS.map(animCard).join('')}</div>
    <h3>Sons</h3>
    <div class="tg"><div><b class="u-w6">Sons ao digitar</b><div class="sub">Gerados pelo próprio jogo, de acordo com a animação</div></div>
      <button class="sw-btn${soundOn ? ' on' : ''}" data-look-sound role="switch" aria-checked="${soundOn}" aria-label="Sons ao digitar"><i></i></button></div>
    <h3>Online</h3>
    <div class="tg"><div><b class="u-w6">Tema de quem está na vez</b><div class="sub">Na vez de cada um, a tela fica com o tema dele. As cores das letras jogadas continuam as suas</div></div>
      <button class="sw-btn${store.get('turnLook', true) ? ' on' : ''}" data-look-turn role="switch" aria-checked="${store.get('turnLook', true)}" aria-label="Tema de quem está na vez"><i></i></button></div>`, true);
  bindLookPreview();
  $('#md').onclick = e => {
    if (lookPreview.swallowClick) { lookPreview.swallowClick = false; return; }   // soltou o dedo depois de espiar
    const el = e.target.closest('[data-look-skin],[data-look-anim],[data-look-sound],[data-look-turn],[data-look-back]');
    if (!el) return;
    if ('lookBack' in el.dataset) return showSettings();
    if (el.dataset.lookSkin) {
      const chosen = el.dataset.lookSkin;
      lookPreview.id = null;                       // escolheu: a prévia vira o tema de verdade
      if (chosen === currentSkin()) return;
      const season = seasonalSkin();
      // o tema novo se espalha num círculo a partir do toque (animacoes.js)
      return withThemeTransition(e, () => {
        if (season) store.set('seasonOff', chosen === season.id ? '' : season.key);   // escolheu outro na festa: respeita
        if (!season || chosen !== season.id) store.set('skin', chosen);
        applySkin(chosen); showAppearance(); playDemo();
      });
    }
    if (el.dataset.lookAnim) { store.set('anim', el.dataset.lookAnim); applyAnim(el.dataset.lookAnim); }
    if ('lookSound' in el.dataset) { soundOn = !soundOn; store.set('sound', soundOn); }
    if ('lookTurn' in el.dataset) { store.set('turnLook', !store.get('turnLook', true)); turnLookKey = '-'; syncTurnLook(); }
    showAppearance();
    playDemo();
  };
  playDemo();
}

/**
 * Prévia de tema no menu de Aparência: com o mouse, passar sobre um tema mostra o jogo
 * com ele; no toque, segurar o dedo esconde a janela e mostra a tela inteira com o tema
 * (soltar volta). Vale para os trancados também: só olha, não escolhe nada.
 */
const lookPreview = { id: null, timer: 0, swallowClick: false };

/** Mostra um tema sem guardar a escolha (as cores e o cenário, até dos trancados). */
function previewLook(id) {
  const skin = SKINS.find(s => s.id === id);
  if (!skin || lookPreview.id === id) return;
  lookPreview.id = id;
  setSkinColors(id);
  setSkinDecor(skin.fx);
}

/** Desfaz a prévia e volta ao tema escolhido. */
function clearLookPreview() {
  clearTimeout(lookPreview.timer);
  document.documentElement.classList.remove('look-peek');
  if (!lookPreview.id) return;
  lookPreview.id = null;
  applySkin(currentSkin());
}

/** Liga a prévia aos cartões de tema da janela (mouse: passar; toque: segurar). */
function bindLookPreview() {
  const md = $('#md');
  const card = e => e.target.closest && e.target.closest('[data-look-preview]');
  md.onpointerover = e => {
    if (e.pointerType !== 'mouse') return;
    const c = card(e);
    if (!c) return;
    clearTimeout(lookPreview.timer);
    lookPreview.timer = setTimeout(() => previewLook(c.dataset.lookPreview), 160);
  };
  md.onpointerout = e => {
    if (e.pointerType !== 'mouse' || !card(e)) return;
    const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-look-preview]');
    if (!to) clearLookPreview();
  };
  md.onpointerdown = e => {
    if (e.pointerType === 'mouse') return;
    const c = card(e);
    if (!c) return;
    clearTimeout(lookPreview.timer);
    lookPreview.timer = setTimeout(() => {
      previewLook(c.dataset.lookPreview);
      document.documentElement.classList.add('look-peek');
      lookPreview.swallowClick = true;
    }, 380);
  };
  const release = e => {
    if (e.pointerType === 'mouse') return;
    clearTimeout(lookPreview.timer);
    if (document.documentElement.classList.contains('look-peek')) clearLookPreview();
  };
  md.onpointerup = release;
  md.onpointercancel = release;
  md.oncontextmenu = e => { if (card(e)) e.preventDefault(); };   // segurar não abre o menu do aparelho
}

/** Prévia: digita LETRA e revela, com o estilo escolhido. */
let demoTimers = [];
/** Animação de exemplo na tela de aparência. */
function playDemo() {
  demoTimers.forEach(clearTimeout); demoTimers = [];
  const row = $('#demoRow');
  if (!row) return;
  const word = 'LETRA', states = ['c', 'p', 'a', 'c', 'c'];
  [...word].forEach((ch, i) => demoTimers.push(setTimeout(() => {
    if (!$('#demoRow')) return;
    const tile = row.children[i];
    tile.className = 'tile f nw'; tile.textContent = ch;
    playSound('key');
  }, 250 + i * 170)));
  demoTimers.push(setTimeout(() => {
    if (!$('#demoRow')) return;
    playSound('enter');
    row.className = 'row flip';
    [...row.children].forEach((tile, i) => { tile.style.setProperty('--i', i); tile.className = 'tile ' + states[i]; });
  }, 250 + word.length * 170 + 250));
}

/** Aplica o tema claro, escuro ou automático. */
function applyTheme(choice) {
  const root = document.documentElement;
  if (choice === 'light' || choice === 'dark') root.dataset.mode = choice;
  else delete root.dataset.mode;
  $('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor);
}

/** Liga as classes de acessibilidade no <html>. */
function applyAccessibility() {
  const data = document.documentElement.dataset;
  const set = (key, on, value = '1') => { if (on) data[key] = value; else delete data[key]; };
  set('cb', a11y.cb);
  set('sym', a11y.sym);
  set('motion', a11y.motion);
  set('text', a11y.text === 'lg', 'lg');
}

const LOGO_SVG = '<svg viewBox="0 0 512 512" aria-hidden="true"><rect x="24" y="24" width="464" height="464" rx="104" fill="#2f7a4a"/><rect x="24" y="24" width="464" height="430" rx="104" fill="#3d8b56"/><path fill="#faf6ee" d="M150 118h138v34h-36v202h118l12-58h40l-8 98H150v-34h36V152h-36z"/><circle cx="372" cy="150" r="30" fill="#e3ad3c"/></svg>';

const SETTINGS_TABS = [['geral', 'Geral'], ['acesso', 'Acessibilidade'], ['dados', 'Dados'], ['sobre', 'Sobre']];
let settingsTab = 'geral';

/** Configurações em abas. Sem argumento, volta para a última aba aberta. */
function showSettings(tab) {
  if (typeof tab === 'string' && SETTINGS_TABS.some(([id]) => id === tab)) settingsTab = tab;
  const c = { ...a11y, cb: a11y.cb ? 1 : 0, theme: store.get('theme', 'auto'), skin: currentSkin() };
  const colorHint = () => (c.cb ? 'Laranja: posição certa · Azul: outra posição' : 'Verde: posição certa · Amarelo: outra posição');
  const row = (title, sub, button) => `<div class="tg"><div><b class="u-w6">${title}</b>${sub ? `<div class="sub">${sub}</div>` : ''}</div>${button}</div>`;
  const replies = store.get('fbReplies', []).length;
  const tabs = {
    geral: () => `${accountHtml() ? `<h3 class="first">Conta</h3>${accountHtml()}` : ''}
      <h3>Tema</h3>${segmented(c, 'theme', [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']])}${(SKINS.find(s => s.id === c.skin) || {}).dark ? `<p class="note">O tema ${escapeHtml(SKINS.find(s => s.id === c.skin).name)} é sempre escuro.</p>` : ''}
      <h3>Aparência</h3>
      <button class="menu-row" data-appearance><span><b>${escapeHtml((SKINS.find(s => s.id === c.skin) || SKINS[0]).name)}</b> · ${escapeHtml((ANIMS.find(a => a.id === store.get('anim', 'padrao')) || ANIMS[0]).name)}${soundOn ? ' · com som' : ''}</span>${svgIcon('<path d="M9 6l6 6-6 6"/>')}</button>`,
    acesso: () => `<h3 class="first">Cores das letras</h3>${segmented(c, 'cb', [[0, 'Padrão'], [1, 'Alto contraste']])}
      <div class="prev">${[['c', 'A'], ['p', 'B'], ['a', 'C']].map(([s, l]) => `<div class="tile ${s}">${l}</div>`).join('')}<span class="sub">${colorHint()}</span></div>
      ${toggle(c, 'sym', 'Símbolos nas letras', '✓ na posição certa e ⇄ em outra posição, além da cor')}
      <h3>Tamanho do texto</h3>${segmented(c, 'text', [['normal', 'Normal'], ['lg', 'Grande']])}
      ${toggle(c, 'motion', 'Reduzir animações', 'Desliga giros, tremidas e transições')}
      ${toggle(c, 'extra', 'Tempo extra', '+50% nos temporizadores do solo e do coop')}
      ${toggle(c, 'vib', 'Vibração', 'Ao errar, acertar, quando o tempo está acabando e na sua vez')}
      <p class="note">O jogo também funciona com leitor de tela: o resultado de cada palpite é lido em voz alta.</p>`,
    dados: () => `${row('Guardar progresso', 'Leve estatísticas, sequências e preferências para outro aparelho, sem conta', '<button class="btn btn-tight" data-backup>Abrir</button>')}
      ${row('Apagar estatísticas', 'Zera os números de todos os modos', '<button class="btn btn-tight" data-reset>Apagar</button>')}
      <p class="note">${signedIn() ? 'Com a conta conectada, o progresso também é guardado na nuvem no fim de cada partida.' : 'Sem conta, tudo fica só neste aparelho. Entrando com Google (aba Geral), o progresso vai junto para qualquer aparelho.'}</p>`,
    sobre: () => `<div class="about">${LOGO_SVG}<div class="u-grow"><b>Letrada</b>${appVersion ? ` <span class="ver">v${escapeHtml(appVersion.versao)}</span>` : ''}<div class="sub">Desenvolvido por Raphael V. (Myusei) · <a href="privacidade.html" target="_blank" rel="noopener">Privacidade</a></div></div></div>
      ${latestNews() ? row('Novidades', 'O que mudou nas últimas versões', '<button class="btn btn-tight" data-news>Ver</button>') : ''}
      ${serverEnabled() ? `<h3>Fale com a gente</h3>
      ${row('Enviar sugestão ou erro', 'Achou um problema ou teve uma ideia? Conta pra gente', '<button class="btn btn-tight" data-feedback>Escrever</button>')}
      ${replies ? row('Respostas recebidas', `${replies === 1 ? '1 resposta' : replies + ' respostas'} às suas mensagens`, '<button class="btn btn-tight" data-replies>Ver</button>') : ''}` : ''}
      <h3>Apoie o Letrada</h3>
      ${hasDonationMethods()
        ? row('Gostou do jogo?', donationSummary(), '<button class="btn pri btn-tight" data-donate>Apoiar</button>')
        : '<p class="note">Em breve você poderá apoiar o desenvolvimento por aqui.</p>'}
      <h3>Créditos</h3><p class="note credits">${credits()}</p>`,
  };
  const draw = () => openModal(`<h2>Configurações</h2>
    <div class="stabs" role="tablist">${SETTINGS_TABS.map(([id, label]) =>
      `<button role="tab" data-stab="${id}" aria-selected="${settingsTab === id}">${label}</button>`).join('')}</div>
    <div class="stab-body" role="tabpanel">${tabs[settingsTab]()}</div>`, true);
  draw();
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (button && 'onlineSw' in button.dataset) return toggleOnlineStatus(button);   // convites.js
    if (button && button.dataset.stab) {
      settingsTab = button.dataset.stab;
      draw();
      $('#md').scrollTop = 0;
      return;
    }
    if (!button || !applyFormClick(c, button.dataset)) return;
    const themeChanged = c.theme !== store.get('theme', 'auto');
    store.set('theme', c.theme);

    if (themeChanged) withThemeTransition(event, () => applyTheme(c.theme));
    else applyTheme(c.theme);
    const { theme, skin, ...options } = c;
    const motionChanged = !!a11y.motion !== !!options.motion;
    a11y = { ...options, cb: !!options.cb };
    store.set('a11y', a11y);
    applyAccessibility();
    if (motionChanged) { const fx = document.querySelector('.skin-decor'); if (fx) setSkinDecor(fx.dataset.kind, true); }   // efeitos: parado ↔ animado
    if (button.dataset.sw === 'vib' && c.vib) vibrate(40);
    if (game) renderKeys();
    draw();
  };
}

/* =====================================================================
   CONTA, APELIDO E RANKING (o servidor fica em servidor.js)
   ===================================================================== */

const GOOGLE_G = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.8 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

/** Bloco "Conta" do topo das Configurações. */
function accountHtml() {
  if (!serverEnabled()) return '';
  if (!signedIn()) {
    return `<div class="acct" data-account>
      <div><b>Ranking e progresso na nuvem</b><div class="sub">Entre com Google para aparecer no ranking da Palavra do dia e levar seu progresso para qualquer aparelho. É opcional.</div></div>
      <div class="acct-btns"><button class="btn gbtn" data-login>${GOOGLE_G}<span>Entrar com Google</span></button><button class="btn" data-ranking>Ver ranking</button></div>
    </div>`;
  }
  const name = profile ? profile.nome : 'Carregando…';
  const id = profile && profile.codigo ? `<button class="acct-id" data-copy-id title="Copiar seu ID">#${escapeHtml(profile.codigo)} <span aria-hidden="true">⧉</span></button>` : '';
  return `<div class="acct" data-account>
    <div><b>${profile ? nameHtml(name, profile.selo) : escapeHtml(name)}</b>${id}<div class="sub">Conectado com Google${account.email ? ' · ' + escapeHtml(account.email) : ''}. Seu progresso é guardado na nuvem no fim de cada partida.</div></div>
    <div class="acct-btns"><button class="btn" data-ranking>Ranking</button><button class="btn" data-friends>Amigos${friendRequests ? ` <span class="badge">${friendRequests}</span>` : ''}</button><button class="btn" data-nick>Mudar apelido</button><button class="btn" data-logout>Sair</button></div>
    ${profile && profile.equipe ? '<a class="btn staff-link" href="painel.html" target="_blank" rel="noopener">🛡️ Painel da equipe</a>' : ''}
    ${badgeChooserHtml()}
    ${profile ? `<div class="tg u-mt10"><div><b class="u-w6">Mostrar quando estou online</b><div class="sub">Seus amigos veem a bolinha verde e podem te chamar para jogar. Desligando, você também não vê a deles.</div></div>
      <button class="sw" role="switch" aria-checked="${profile.mostrar_online !== false}" aria-label="Mostrar quando estou online" data-online-sw></button></div>` : ''}
    <button class="linkish" data-delacct>Apagar minha conta</button>
  </div>`;
}

/** Insígnias que aparecem agora (ids, na ordem). */
function shownBadgeIds() {
  if (!profile || !profile.selo) return [];
  const names = [profile.selo.n, ...(profile.selo.mais || []).map(b => b.n)];
  return names.map(n => (profile.insignias.find(o => o.n === n) || {}).id).filter(Boolean);
}

/* =====================================================================
   TORNEIOS: oficiais (servidor), chaveamento entre amigos (servidor)
   e neste aparelho (sem internet). Os três jogam no modo 'torneio'.
   ===================================================================== */

const TOUR_TABS = [['oficiais', 'Oficiais'], ['amigos', 'Entre amigos'], ['aparelho', 'Neste aparelho']];
const TOUR_ROUNDS = [3, 5, 10];
const LOCAL_MAX_PLAYERS = 6;
const MEDALS = ['🥇', '🥈', '🥉'];
const BACK_ICON = '<path d="M15 6l-6 6 6 6"/>';
const tourLoading = '<p class="note loading">Carregando…</p>';
let tourTab = 'oficiais';
let tournamentsCache = [];

/** Data e hora curtas no horário de Brasília. */
const tourDate = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
/** Número com a palavra no singular ou no plural. */
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Quanto falta até uma data: "2 dias", "5 h", "20 min". */
function timeUntil(date) {
  const minutes = Math.max(1, Math.round((new Date(date) - Date.now()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`;
  return plural(Math.round(minutes / 1440), 'dia', 'dias');
}

/** Iniciais para o avatar (até duas letras). */
const initials = name => String(name).trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';

/** Avatar redondo com as iniciais; a cor vem da posição (para distinguir os jogadores). */
const avatarHtml = (name, index) => `<span class="tav" data-c="${index % 6}" aria-hidden="true">${escapeHtml(initials(name))}</span>`;

/** Fatos de um cartão (rótulo pequeno em cima, valor embaixo). */
const factsHtml = facts => `<dl class="tfacts">${facts.filter(Boolean).map(([label, value]) =>
  `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

/** Barra de progresso com legenda. */
const progressHtml = (done, total, caption) => `<div class="tprog">
    <div class="tprog-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="width:${Math.round(100 * done / Math.max(total, 1))}%"></i></div>
    <span>${caption}</span></div>`;

/** Tela "Torneios", com as três abas. */
function showTournaments(tab) {
  if (TOUR_TABS.some(([id]) => id === tab)) tourTab = tab;
  openModal(`${backButton('root', 'Outros modos')}<h2>Torneios</h2>
    <div class="stabs" role="tablist">${TOUR_TABS.map(([id, label]) =>
      `<button role="tab" data-ttab="${id}" aria-selected="${tourTab === id}">${label}</button>`).join('')}</div>
    <div class="stab-body tour-body" role="tabpanel" id="tourBody">${tourLoading}</div>`, true);
  $('#md').onclick = onTournamentClick;
  ({ oficiais: drawOfficialTab, amigos: drawFriendsTab, aparelho: drawLocalTab })[tourTab]();
}

/** Mostra o conteúdo da aba, se ela ainda estiver aberta (a resposta do servidor pode chegar depois). */
function setTourBody(html, tab) {
  const body = $('#tourBody');
  if (body && tourTab === tab) body.innerHTML = html;
}

/** Cliques de todas as telas de torneio. */
function onTournamentClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  const findOfficial = id => tournamentsCache.find(t => t.id === +id);
  if (data.ttab) return showTournaments(data.ttab);
  if (data.tourPlay) return startTournament(findOfficial(data.tourPlay));
  if (data.tourRank) return showTournamentRanking(findOfficial(data.tourRank));
  if ('bracketNew' in data) return createBracket();
  if ('bracketJoin' in data) return joinBracket();
  if (data.bracketOpen) return showBracket(data.bracketOpen);
  if (data.bkSize) return chooseBracketSize(+data.bkSize);
  if ('localAdd' in data) return changeLocalPlayers(+1);
  if ('localRemove' in data) return changeLocalPlayers(-1);
  if (data.localRounds) { readLocalNames(); localSetup.rounds = +data.localRounds; return drawLocalTab(); }
  if ('localStart' in data) return startLocalTournament(readLocalNames());
  if ('localNext' in data) return startLocalTurn();
  if ('localEnd' in data) return confirmEndLocalTournament();
}

/* ---------- oficiais ---------- */

const OFFICIAL_STATUS = { aberto: ['on', 'Aberto'], em_breve: ['soon', 'Em breve'], encerrado: ['off', 'Encerrado'] };

/** Cartão de um torneio oficial. */
function officialCardHtml(t) {
  const [statusClass, statusLabel] = OFFICIAL_STATUS[t.situacao];
  const mine = t.eu, done = mine ? mine.jogadas : 0;
  const when = t.situacao === 'aberto' ? ['Termina em', `<span title="${tourDate(t.fim)}">${timeUntil(t.fim)}</span>`]
    : t.situacao === 'em_breve' ? ['Começa em', `<span title="${tourDate(t.inicio)}">${timeUntil(t.inicio)}</span>`]
    : ['Terminou', tourDate(t.fim)];
  let action = '';
  if (t.situacao === 'aberto' && done < t.quantidade) {
    action = !signedIn() ? '<button class="btn pri" data-login>Entrar para jogar</button>'
      : t.conta_nova ? '<p class="tnote">Sua conta foi criada depois do início, então fica para o próximo torneio.</p>'
      : `<button class="btn pri" data-tour-play="${t.id}">${done ? 'Continuar' : 'Jogar'}</button>`;
  } else if (mine && done >= t.quantidade && t.situacao === 'aberto') {
    action = '<p class="tnote">Você já jogou todas as palavras. A classificação fecha no fim do prazo.</p>';
  }
  const footer = action + (t.participantes ? `<button class="btn" data-tour-rank="${t.id}">Classificação</button>` : '');
  return `<article class="tcard ${statusClass}">
      <header class="thead">
        <span class="ticon" aria-hidden="true">${svgIcon(ICONS.trophy)}</span>
        <div class="ttitle"><h3>${escapeHtml(t.nome)}</h3>${t.descricao ? `<p>${escapeHtml(t.descricao)}</p>` : ''}</div>
        <span class="tstat ${statusClass}">${statusLabel}</span>
      </header>
      ${factsHtml([['Palavras', t.quantidade], ['Jogadores', t.participantes], when,
        t.premio && ['Prêmio', `${escapeHtml(t.premio.i)} ${escapeHtml(t.premio.n)}`]])}
      ${mine ? progressHtml(done, t.quantidade, `Você: ${done} de ${t.quantidade} · ${plural(mine.pontos, 'ponto', 'pontos')} · <b>${mine.posicao}º</b>`) : ''}
      ${t.campeao ? `<p class="tchamp">🏆 Campeão: <b>${escapeHtml(t.campeao)}</b></p>` : ''}
      ${footer ? `<footer class="tactions">${footer}</footer>` : ''}
    </article>`;
}

async function drawOfficialTab() {
  try { tournamentsCache = await rpc('torneios'); } catch (e) { tournamentsCache = null; }
  if (!tournamentsCache) return setTourBody('<p class="note">Sem conexão. Os torneios oficiais precisam de internet.</p>', 'oficiais');
  setTourBody(`<p class="tintro">Todo mundo joga as mesmas palavras, dentro do prazo. Cada acerto vale de 6 pontos (na 1ª tentativa) a 1 (na 6ª); no empate, vence quem gastou menos tempo.</p>
    ${tournamentsCache.length ? tournamentsCache.map(officialCardHtml).join('')
      : `<div class="tempty">${svgIcon(ICONS.trophy)}<b>Nenhum torneio no momento</b><span>Quando abrir um, ele aparece aqui e nas novidades.</span></div>`}
    ${signedIn() ? '' : '<p class="note">É preciso entrar com a conta Google para participar.</p>'}`, 'oficiais');
}

/** Classificação de um torneio oficial: pódio, lista dos 50 primeiros e a sua posição. */
async function showTournamentRanking(t) {
  openModal(`<h2>${escapeHtml(t.nome)}</h2>${tourLoading}`, true);
  let rows;
  try { rows = await rpc('ranking_torneio', { torneio: t.id }); } catch (e) { rows = null; }
  const time = s => (s >= 60 ? `${Math.floor(s / 60)}min ${String(s % 60).padStart(2, '0')}s` : `${s}s`);
  const name = r => `<button class="rk-name" data-card="${r.id}">${nameHtml(r.nome, r.selo)}</button>`;
  const podium = (rows || []).filter(r => r.posicao <= 3);
  const rest = (rows || []).filter(r => r.posicao > 3);
  const podiumHtml = podium.length ? `<div class="tpodium">${[podium[1], podium[0], podium[2]].filter(Boolean).map(r =>
      `<div class="tstep p${r.posicao}${r.eu ? ' me' : ''}"><span class="tmedal">${MEDALS[r.posicao - 1]}</span>${name(r)}
        <b>${plural(r.pontos, 'pt', 'pts')}</b><small>${r.acertos}/${r.jogadas} · ${time(r.segundos)}</small></div>`).join('')}</div>` : '';
  const list = rest.map(r => `<li class="${r.eu ? 'me' : ''}"${highlightAttrs(r.selo)}><span class="pos">${r.posicao}º</span>
      <span class="nm">${name(r)}${r.eu ? ' <em>(você)</em>' : ''}</span>
      <span class="sc">${r.pontos} pts · ${r.acertos}/${r.jogadas} · ${time(r.segundos)}</span></li>`).join('');
  openModal(`<button class="backb" data-ttab="oficiais">${svgIcon(BACK_ICON)}Torneios</button>
    <h2>${escapeHtml(t.nome)}</h2>
    ${rows === null ? '<p class="note">Sem conexão.</p>'
      : rows.length ? `${podiumHtml}${list ? `<ol class="rank">${list}</ol>` : ''}`
      : `<div class="tempty">${svgIcon(ICONS.trophy)}<b>Ninguém jogou ainda</b><span>Seja a primeira pessoa a pontuar.</span></div>`}
    <p class="note">Pontos · palavras acertadas/jogadas · tempo somado.</p>`, true);
  $('#md').onclick = event => {
    const card = event.target.closest('button[data-card]');
    if (card) return showPlayerCard(+card.dataset.card, () => showTournamentRanking(t));
    onTournamentClick(event);
  };
}

/* ---------- chaveamento entre amigos ---------- */

const BRACKET_SITUATION = {
  inscricao: 'Esperando inscrições', jogar: 'Sua vez de jogar', aguardando: 'Esperando o adversário',
  eliminado: 'Você foi eliminado', campeao: '🏆 Você foi campeão!',
};
const BRACKET_ERRORS = {
  nao_existe: 'Código não encontrado (confira as letras)', nao_amigo: 'Só amigos de quem criou a chave podem entrar',
  cheia: 'Essa chave já está completa', dados: 'Dê um nome de 3 a 30 letras', nome_bloqueado: 'Escolha outro nome para a chave',
  limite: 'Você já criou 3 chaves nos últimos 30 dias', ja_comecou: 'A chave já começou', rede: 'Sem conexão. Tente de novo.',
};
/** Mensagem para um erro do chaveamento. */
const bracketError = r => BRACKET_ERRORS[r && r.erro] || 'Não deu certo agora. Tente de novo.';
/** Nome da rodada do mata-mata (Quartas, Semifinal, Final). */
const roundName = (r, total) => (r === total ? 'Final' : r === total - 1 ? 'Semifinal' : 'Quartas');
const newBracket = { nome: '', tamanho: 4 };

/** Escolhe 4 ou 8 jogadores para a chave nova (sem apagar o nome digitado). */
function chooseBracketSize(size) {
  newBracket.tamanho = size;
  $('#tourBody').querySelectorAll('[data-bk-size]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.bkSize === size));
}

/** Aba "Entre amigos": criar, entrar e listar chaves. */
async function drawFriendsTab() {
  const intro = '<p class="tintro">Mata-mata de 4 ou 8 amigos. Em cada confronto os dois jogam uma palavra, cada um quando puder (até 48 horas); passa quem acertar com menos tentativas.</p>';
  if (!signedIn()) return setTourBody(`${intro}<button class="btn pri btn-block" data-login>Entrar com Google para jogar</button>`, 'amigos');
  let list;
  try { list = await rpc('minhas_chaves'); } catch (e) { list = null; }
  const card = c => `<article class="tcard ${c.situacao === 'jogar' ? 'on' : c.comecou ? '' : 'soon'}">
      <header class="thead">
        <span class="ticon" aria-hidden="true">${svgIcon(ICONS.versus)}</span>
        <div class="ttitle"><h3>${escapeHtml(c.nome)}</h3><p>${BRACKET_SITUATION[c.situacao] || ''}</p></div>
        <span class="tcode">${escapeHtml(c.codigo)}</span>
      </header>
      ${c.comecou ? '' : progressHtml(c.inscritos, c.tamanho, `${c.inscritos} de ${c.tamanho} inscritos`)}
      <footer class="tactions"><button class="btn${c.situacao === 'jogar' ? ' pri' : ''}" data-bracket-open="${escapeHtml(c.codigo)}">${c.situacao === 'jogar' ? 'Jogar' : 'Abrir a chave'}</button></footer>
    </article>`;
  setTourBody(`${intro}
    <section class="tform">
      <h3>Criar uma chave</h3>
      <input type="text" class="in" id="bkName" maxlength="30" placeholder="Nome (ex.: Turma da faculdade)" aria-label="Nome da chave" value="${escapeHtml(newBracket.nome)}">
      <div class="seg" role="group" aria-label="Jogadores">${[4, 8].map(n => `<button data-bk-size="${n}" aria-pressed="${newBracket.tamanho === n}">${n} jogadores</button>`).join('')}</div>
      <button class="btn pri btn-block" data-bracket-new>Criar e pegar o código</button>
    </section>
    <section class="tform">
      <h3>Entrar com um código</h3>
      <div class="tjoin"><input type="text" class="in tcode-in" id="bkCode" maxlength="6" placeholder="K7Q2PX" aria-label="Código da chave" autocapitalize="characters" autocomplete="off" spellcheck="false">
        <button class="btn" data-bracket-join>Entrar</button></div>
      <p class="tnote">Só entra quem é amigo de quem criou a chave.</p>
    </section>
    ${list === null ? '<p class="note">Sem conexão.</p>' : list.length ? `<h3 class="tsec">Suas chaves</h3>${list.map(card).join('')}` : ''}`, 'amigos');
}

/** Cria uma chave e abre a tela com o código para os amigos. */
async function createBracket() {
  newBracket.nome = $('#bkName').value.trim();
  let r;
  try { r = await rpc('criar_chave', { nome: newBracket.nome, tamanho: newBracket.tamanho }); } catch (e) { r = { erro: 'rede' }; }
  if (!r || r.erro) return toast(bracketError(r), 2800);
  newBracket.nome = '';
  showBracket(r.codigo);
}

/** Entra numa chave pelo código. */
async function joinBracket() {
  const code = $('#bkCode').value.trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) return toast('O código tem 6 letras e números', 2400);
  let r;
  try { r = await rpc('entrar_chave', { codigo: code }); } catch (e) { r = { erro: 'rede' }; }
  if (!r || r.erro) return toast(bracketError(r), 2800);
  showBracket(r.codigo);
}

/** Código da chave em quadradinhos, como as casas do tabuleiro. */
const codeTilesHtml = code => `<div class="tcode-big" aria-label="Código ${escapeHtml(code)}">${[...String(code)].map(ch =>
  `<span aria-hidden="true">${escapeHtml(ch)}</span>`).join('')}</div>`;

/** Desenho do mata-mata: uma coluna por rodada, com linhas ligando cada par ao próximo confronto. */
function bracketTreeHtml(k) {
  const byId = Object.fromEntries(k.jogadores.map(j => [j.id, j]));
  const who = id => (id && byId[id] ? nameHtml(byId[id].nome, byId[id].selo) : '<span class="tbd">a definir</span>');
  const score = (m, id) => {
    const p = m.placar && m.placar[id];
    return p ? `<small>${p.g ? `${p.t}/6` : 'X/6'}</small>` : '';
  };
  const slot = (m, id) => `<div class="bk-slot${m.v && m.v === id ? ' win' : m.v ? ' lose' : ''}${id && id === k.eu.id ? ' me' : ''}">
      <span class="bk-n">${who(id)}</span>${score(m, id)}</div>`;
  const match = m => `<div class="bk-match">${slot(m, m.a)}${slot(m, m.b)}
      ${!m.v && m.a && m.b ? `<div class="bk-due">até ${tourDate(m.prazo)}</div>` : ''}</div>`;
  const columns = [];
  for (let r = 1; r <= k.rodadas; r++) {
    const games = k.mesas.filter(m => m.r === r);
    const pairs = [];
    for (let i = 0; i < games.length; i += 2) pairs.push(games.slice(i, i + 2));
    const body = r === k.rodadas ? `<div class="bk-pair last">${games.map(match).join('')}</div>`
      : pairs.map(pair => `<div class="bk-pair">${pair.map(match).join('')}</div>`).join('');
    columns.push(`<div class="bk-col${r > 1 ? ' joins' : ''}"><h4>${roundName(r, k.rodadas)}</h4><div class="bk-games">${body}</div></div>`);
  }
  return `<div class="bk-tree" style="--cols:${k.rodadas}">${columns.join('')}</div>`;
}

/** Uma chave: inscritos (antes de começar) ou o chaveamento com os resultados. */
async function showBracket(code) {
  openModal(`<h2>Chave</h2>${tourLoading}`, true);
  let k;
  try { k = await rpc('ver_chave', { codigo: code }); } catch (e) { k = { erro: 'rede' }; }
  const back = `<button class="backb" data-ttab="amigos">${svgIcon(BACK_ICON)}Torneios</button>`;
  if (!k || k.erro) return openModal(`${back}<h2>Chave</h2><p class="note">${bracketError(k)}</p>`, true);
  const me = k.eu;
  let body;
  if (!k.comecou) {
    const free = k.tamanho - k.jogadores.length;
    body = `<p class="tintro">Mande o código para os amigos (eles precisam ser seus amigos no Letrada). A chave começa sozinha quando lotar.</p>
      <section class="tform tcenter">${codeTilesHtml(k.codigo)}<button class="btn pri btn-block" data-bk-share>Convidar amigos</button></section>
      ${progressHtml(k.jogadores.length, k.tamanho, `${k.jogadores.length} de ${k.tamanho} inscritos`)}
      <ul class="tplayers">${k.jogadores.map((j, i) => `<li>${avatarHtml(j.nome, i)}${nameHtml(j.nome, j.selo)}</li>`).join('')}
        ${Array.from({ length: free }, () => '<li class="empty"><span class="tav" aria-hidden="true">?</span>vaga aberta</li>').join('')}</ul>
      <button class="btn danger btn-block" data-bk-leave>${k.dono ? 'Cancelar a chave' : 'Sair da chave'}</button>`;
  } else {
    body = `<div class="bk-status ${me.situacao}">${BRACKET_SITUATION[me.situacao] || ''}${me.situacao === 'jogar' ? ` · ${roundName(me.rodada, k.rodadas)}` : ''}</div>
      ${me.situacao === 'jogar' ? `<button class="btn pri btn-block" data-bk-play>${me.palpites.length ? 'Continuar minha partida' : 'Jogar minha partida'}</button>` : ''}
      ${bracketTreeHtml(k)}
      <p class="note">X/6 = não acertou. O placar de cada confronto aparece quando os dois terminam. Quem não jogar em 48 horas perde para quem jogou.</p>`;
  }
  openModal(`${back}<h2>${escapeHtml(k.nome)}</h2>${body}`, true);
  $('#md').onclick = async event => {
    if (event.target.closest('[data-bk-play]')) return startBracketMatch(k);
    if (event.target.closest('[data-bk-share]')) return shareInvite(`Entra na minha chave "${k.nome}" no Letrada! Código: ${k.codigo}\nhttps://miusei.github.io/Letrada/`);
    if (event.target.closest('[data-bk-leave]')) {
      let r;
      try { r = await rpc('sair_chave', { codigo: k.codigo }); } catch (e) { r = { erro: 'rede' }; }
      if (!r || r.erro) return toast(bracketError(r), 2600);
      return showTournaments('amigos');
    }
    const card = event.target.closest('button[data-card]');
    if (card) return showPlayerCard(+card.dataset.card, () => showBracket(code));
    onTournamentClick(event);
  };
}

/** Convite para a chave: compartilha (ou copia, onde não há compartilhamento). */
async function shareInvite(text) {
  try {
    if (navigator.share) return await navigator.share({ text });
    await navigator.clipboard.writeText(text);
    toast('Copiado! Cole na conversa com os amigos', 2400);
  } catch (e) { /* a pessoa cancelou */ }
}

/* ---------- neste aparelho ---------- */

const localSetup = { names: ['Jogador 1', 'Jogador 2'], rounds: 3 };

/** Os nomes digitados (vazios viram "Jogador N"). */
function readLocalNames() {
  const inputs = [...document.querySelectorAll('#tourBody [data-local-name]')];
  if (inputs.length) localSetup.names = inputs.map((input, i) => input.value.trim().slice(0, 16) || `Jogador ${i + 1}`);
  return localSetup.names;
}

/** Põe ou tira um jogador no torneio neste aparelho. */
function changeLocalPlayers(delta) {
  const names = readLocalNames();
  if (delta > 0 && names.length < LOCAL_MAX_PLAYERS) names.push(`Jogador ${names.length + 1}`);
  if (delta < 0 && names.length > 2) names.pop();
  drawLocalTab();
}

/** Etiqueta do torneio local acima do tabuleiro: a rodada atual ou, no fim da vez, quem joga depois. */
function localTurnLabel(t) {
  const state = store.get('localTour', null);
  if (!game.over || !state) return `Rodada <b>${t.rodada} de ${t.total}</b>`;
  if (state.done) return '<b>Torneio encerrado</b>';
  return `Próxima: <b>${escapeHtml(state.players[state.turn])}</b> · rodada ${state.round + 1} de ${state.rounds}`;
}

/** Placar do torneio local, do primeiro para o último, com barra relativa ao líder. */
function localStandingsHtml(t) {
  const best = Math.max(1, ...t.scores), top = Math.max(...t.scores);
  const order = t.players.map((name, i) => ({ name, i, pts: t.scores[i] })).sort((a, b) => b.pts - a.pts);
  // empate divide a posição: 12, 12, 6 pontos = 1º, 1º, 3º
  const position = p => 1 + order.filter(o => o.pts > p.pts).length;
  return `<ol class="tscore">${order.map(p => `<li${p.pts === top && p.pts > 0 ? ' class="lead"' : ''}>
      <span class="pos">${position(p)}º</span>${avatarHtml(p.name, p.i)}
      <span class="nm">${escapeHtml(p.name)}<i style="width:${Math.round(100 * p.pts / best)}%"></i></span>
      <b>${plural(p.pts, 'ponto', 'pontos')}</b></li>`).join('')}</ol>`;
}

/** Aba "Neste aparelho": montar o torneio ou continuar o que está em andamento. */
function drawLocalTab() {
  const saved = store.get('localTour', null);
  if (saved && !saved.done) {
    return setTourBody(`${progressHtml(saved.round, saved.rounds, `Rodada ${saved.round + 1} de ${saved.rounds}`)}
      ${localStandingsHtml(saved)}
      <div class="btns"><button class="btn danger" data-local-end>Encerrar</button>
        <button class="btn pri" data-local-next>Continuar · vez de ${escapeHtml(saved.players[saved.turn])}</button></div>`, 'aparelho');
  }
  setTourBody(`<p class="tintro">De 2 a ${LOCAL_MAX_PLAYERS} pessoas passando o aparelho. Cada um joga uma palavra própria por rodada, sem dicas; acertar na 1ª vale 6 pontos, na 6ª vale 1. Não precisa de internet nem de conta.</p>
    <section class="tform">
      <h3>Jogadores</h3>
      <div class="local-names">${localSetup.names.map((name, i) => `<label class="local-name">${avatarHtml(name, i)}
        <input type="text" class="in" maxlength="16" data-local-name value="${escapeHtml(name)}" aria-label="Nome do jogador ${i + 1}"></label>`).join('')}</div>
      <div class="tactions"><button class="btn" data-local-remove ${localSetup.names.length <= 2 ? 'disabled' : ''}>− Tirar</button>
        <button class="btn" data-local-add ${localSetup.names.length >= LOCAL_MAX_PLAYERS ? 'disabled' : ''}>+ Jogador</button></div>
    </section>
    <section class="tform">
      <h3>Rodadas</h3>
      <div class="seg" role="group" aria-label="Rodadas">${TOUR_ROUNDS.map(n => `<button data-local-rounds="${n}" aria-pressed="${localSetup.rounds === n}">${n}</button>`).join('')}</div>
    </section>
    <button class="btn pri btn-block" data-local-start>Começar o torneio</button>`, 'aparelho');
}

/** Encerrar antes do fim: pergunta e, confirmando, mostra a classificação com o que foi jogado. */
function confirmEndLocalTournament() {
  const state = store.get('localTour', null);
  if (!state) return drawLocalTab();
  openModal(`<h2>Encerrar o torneio?</h2>
    <p>As rodadas que faltam não serão jogadas. A classificação fica com os pontos de agora.</p>
    ${localStandingsHtml(state)}
    <div class="btns"><button class="btn" data-ttab="aparelho">Continuar o torneio</button><button class="btn danger" data-local-end-yes>Encerrar</button></div>`);
  $('#md').onclick = event => {
    if (event.target.closest('[data-local-end-yes]')) {
      const ended = { ...state, done: true, early: true };
      store.set('localTour', ended);
      return showLocalHandoff(ended);
    }
    onTournamentClick(event);
  };
}

/** Tela entre as vezes do torneio local (passe o aparelho) e o pódio no fim. */
function showLocalHandoff(t) {
  if (!t) return showTournaments('aparelho');
  if (t.done) {
    const best = Math.max(...t.scores);
    const champions = t.players.filter((_, i) => t.scores[i] === best);
    openModal(`<div class="tresult win"><span class="tbadge">🏆</span>
        <h2>${champions.length > 1 ? 'Empate!' : `${escapeHtml(champions[0])} venceu!`}</h2>
        <p>${champions.length > 1 ? `${champions.map(escapeHtml).join(' e ')} com ${plural(best, 'ponto', 'pontos')}` : `${plural(best, 'ponto', 'pontos')} em ${plural(t.early ? t.round + (t.turn ? 1 : 0) : t.rounds, 'rodada', 'rodadas')}`}${t.early ? ' · encerrado antes do fim' : ''}</p></div>
      ${localStandingsHtml(t)}
      <div class="btns end-btns"><button class="btn" data-local-again>Novo torneio</button><button class="btn pri" data-close>Fechar</button></div>`);
    $('#md').onclick = event => { if (event.target.closest('[data-local-again]')) { store.del('localTour'); showTournaments('aparelho'); } };
    return;
  }
  openModal(`<div class="thandoff">
      <span class="tround">Rodada ${t.round + 1} de ${t.rounds}</span>
      ${avatarHtml(t.players[t.turn], t.turn)}
      <p>Passe o aparelho para</p>
      <h2>Vez de ${escapeHtml(t.players[t.turn])}</h2>
    </div>
    ${localStandingsHtml(t)}
    <div class="btns end-btns"><button class="btn pri" data-local-next>Estou pronto</button></div>`);
  $('#md').onclick = onTournamentClick;
}

/** Cabeçalho do resultado de uma palavra de torneio. */
const resultHeadHtml = (won, title, subtitle) => `<div class="tresult ${won ? 'win' : 'lose'}">
    <span class="tbadge">${won ? '✓' : '✕'}</span><h2>${title}</h2><p>${subtitle}</p></div>`;

/** Bolinhas de progresso das palavras (feitas, a atual e as que faltam). */
const wordDotsHtml = (current, total) => `<div class="tdots" aria-label="Palavra ${current} de ${total}">${Array.from({ length: total }, (_, i) =>
  `<i class="${i < current ? 'done' : ''}"></i>`).join('')}</div>`;

/** Fim de cada palavra de torneio: resultado, pontos e o próximo passo. */
function showTournamentStep() {
  const t = game.tor;
  if (t.kind === 'local') return showLocalWordEnd(t);
  const title = game.won ? 'Você acertou!' : 'Não foi dessa vez';
  if (t.kind === 'chave') {
    openModal(`${resultHeadHtml(game.won, title, `${escapeHtml(t.nome)} · ${roundName(t.rodada, t.total)}`)}
      ${answersHtml(!game.won)}${verbeteHtml(game.ans)}
      <p class="note tcenter">${game.won ? `Você acertou com ${plural(game.g.length, 'tentativa', 'tentativas')}.` : 'Você não acertou.'} O resultado do confronto sai quando o adversário jogar.</p>
      <div class="btns end-btns"><button class="btn pri" data-bk-back>Ver a chave</button></div>`);
    $('#md').onclick = event => { if (event.target.closest('[data-bk-back]')) showBracket(t.codigo); };
    return;
  }
  const last = t.ordem >= t.total;
  const meta = { id: t.id, nome: t.nome, quantidade: t.total };
  openModal(`${resultHeadHtml(game.won, title, `${escapeHtml(t.nome)} · palavra ${t.ordem} de ${t.total}`)}
    ${wordDotsHtml(t.ordem, t.total)}
    ${answersHtml(!game.won)}${verbeteHtml(game.ans)}
    <div class="stats"><div><b>+${t.ganhos}</b><span>Nesta palavra</span></div><div><b>${t.pontos}</b><span>No torneio</span></div></div>
    <p class="note tcenter">${last ? 'Você terminou o torneio! Veja como ficou a classificação.' : 'Sua pontuação já está guardada: dá para continuar depois, até o fim do prazo.'}</p>
    <div class="btns end-btns">${last ? '' : '<button class="btn" data-tour-rank-now>Classificação</button>'}
      <button class="btn pri" data-tour-next>${last ? 'Ver a classificação' : `Próxima palavra (${t.ordem + 1} de ${t.total})`}</button></div>`);
  $('#md').onclick = event => {
    if (event.target.closest('[data-tour-next]')) return last ? showTournamentRanking(meta) : startTournament(meta);
    if (event.target.closest('[data-tour-rank-now]')) showTournamentRanking(meta);
  };
}

/** Fim da palavra de um jogador no torneio local. */
function showLocalWordEnd(t) {
  const state = store.get('localTour', null);
  if (!state) return;
  openModal(`${resultHeadHtml(game.won, game.won ? 'Acertou!' : 'Não foi dessa vez', `${escapeHtml(t.nome)} · +${plural(t.ganhos, 'ponto', 'pontos')}`)}
    ${answersHtml(!game.won)}${verbeteHtml(game.ans)}
    <div class="btns end-btns"><button class="btn pri" data-local-handoff>${state.done ? 'Ver o resultado' : 'Continuar'}</button></div>`);
  $('#md').onclick = event => { if (event.target.closest('[data-local-handoff]')) showLocalHandoff(state); };
}

/* =====================================================================
   AVISOS PARA TODOS (escritos no painel)
   "janela": aparece uma vez por aparelho; "faixa": fica no topo até a pessoa fechar.
   ===================================================================== */

const SEEN_ANNOUNCEMENTS_KEEP = 50;
let announcementBar = null;
let activeAnnouncements = [];        // os que estão no ar agora (para o quadro de avisos)

/** Avisos já vistos neste aparelho (só os ids mais recentes). */
const seenAnnouncements = () => store.get('anunciosVistos', []);
function markAnnouncementSeen(id) {
  store.set('anunciosVistos', [id, ...seenAnnouncements().filter(x => x !== id)].slice(0, SEEN_ANNOUNCEMENTS_KEEP));
}

/** Botão do aviso (abrir torneios, ir para o Clássico ou um link https). */
function announcementButtonHtml(a) {
  if (!a.botao || !a.acao) return '';
  if (a.acao === 'link') {
    if (!/^https:\/\/[^\s<>"']+$/.test(a.link || '')) return '';
    return `<a class="btn pri ann-go" href="${escapeHtml(a.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.botao)}</a>`;
  }
  return `<button class="btn pri ann-go" data-ann-go="${a.acao === 'torneios' ? 'torneios' : 'classico'}">${escapeHtml(a.botao)}</button>`;
}

/* ---------- enquetes ---------- */

const pollVotes = () => store.get('votos', {});       // {id do aviso: opção escolhida} neste aparelho
const pollResults = {};                                // contagens que o servidor devolveu (só nesta visita)

/** Opções da enquete; depois do voto, marca a escolhida e mostra o resultado se o aviso permitir. */
function pollHtml(a) {
  if (!Array.isArray(a.opcoes) || !a.opcoes.length) return '';
  const mine = pollVotes()[a.id];
  const counts = pollResults[a.id];
  const total = counts ? counts.reduce((x, y) => x + y, 0) : 0;
  const options = a.opcoes.map((text, i) => {
    const pct = counts && total ? Math.round((counts[i] / total) * 100) : 0;
    return `<button class="poll-op${mine === i ? ' on' : ''}" data-vote="${a.id}:${i}" aria-pressed="${mine === i}">
      ${counts ? `<i class="poll-bar" style="width:${pct}%"></i>` : ''}<span>${escapeHtml(text)}</span>${counts ? `<b>${pct}%</b>` : ''}</button>`;
  }).join('');
  const note = mine === undefined ? 'Toque numa opção para votar.'
    : counts ? `${total === 1 ? '1 voto' : total + ' votos'} até agora · toque em outra opção para trocar.`
      : 'Voto registrado. Para trocar, toque em outra opção.';
  return `<div class="poll" role="group" aria-label="Enquete">${options}</div><p class="note poll-note" aria-live="polite">${note}</p>`;
}

/** Trata o toque numa opção de enquete; "redraw" redesenha a janela aberta. */
async function handleVote(button, redraw) {
  const [id, option] = button.dataset.vote.split(':').map(Number);
  const group = button.closest('.poll');
  group.querySelectorAll('button').forEach(b => { b.disabled = true; });
  const r = await sendVote(id, option);
  if (!r.ok) {
    group.querySelectorAll('button').forEach(b => { b.disabled = false; });
    return toast(r.erro, 2600);
  }
  store.set('votos', { ...pollVotes(), [id]: option });
  if (r.votos) pollResults[id] = r.votos;
  redraw();
}

/** O que o botão do aviso faz (o link abre sozinho, é um <a>). */
function runAnnouncementAction(action) {
  closeModal();
  if (action === 'torneios') showTournaments('oficiais');
  if (action === 'classico') setMode('classic');
}

/** Mostra os avisos que a pessoa ainda não viu. */
function showAnnouncements(list) {
  activeAnnouncements = list;
  renderNewsButton();
  const seen = seenAnnouncements();
  const fresh = list.filter(a => !seen.includes(a.id));
  const bar = fresh.find(a => a.formato === 'faixa');
  const windows = fresh.filter(a => a.formato === 'janela');
  if (bar) showAnnouncementBar(bar);
  if (windows.length) showAnnouncementWhenFree(windows[0]);
}

/** Faixa no topo, com o título, o texto e um X para fechar. */
function showAnnouncementBar(a) {
  const el = $('#ann');
  announcementBar = a;
  el.innerHTML = `<div class="ann-tx"><b>${escapeHtml(a.titulo)}</b><span>${escapeHtml(a.texto)}</span></div>
    ${announcementButtonHtml(a).replace('btn pri', 'btn pri sm')}
    <button class="ann-x" data-ann-close aria-label="Fechar aviso">${svgIcon('<path d="M6 6l12 12M18 6L6 18"/>')}</button>`;
  el.hidden = false;
  fitBoard();
}

/** Fecha a faixa (e não mostra mais este aviso). */
function closeAnnouncementBar() {
  if (announcementBar) markAnnouncementSeen(announcementBar.id);
  announcementBar = null;
  $('#ann').hidden = true;
  fitBoard();
}

/** Janela de aviso, quando nenhuma outra janela estiver aberta. */
function showAnnouncementWhenFree(a, tries = 0) {
  if (isModalOpen()) {
    if (tries < 80) setTimeout(() => showAnnouncementWhenFree(a, tries + 1), 1500);
    return;
  }
  markAnnouncementSeen(a.id);
  showAnnouncementWindow(a);
}

/** Desenha a janela do aviso (de novo também, depois de um voto na enquete). */
function showAnnouncementWindow(a) {
  const poll = Array.isArray(a.opcoes) && a.opcoes.length > 0;
  const voted = pollVotes()[a.id] !== undefined;
  openModal(`<div class="ann-head"><span class="ann-ic" aria-hidden="true">${svgIcon(ICONS.megaphone)}</span><span class="sub">${poll ? 'Enquete' : 'Aviso'}</span></div>
    <h2>${escapeHtml(a.titulo)}</h2>
    <p class="ann-body">${escapeHtml(a.texto)}</p>
    ${pollHtml(a)}
    <div class="btns">${poll ? `<button class="btn${voted ? ' pri' : ''}" data-close>${voted ? 'Fechar' : 'Agora não'}</button>`
      : `${a.botao ? '<button class="btn" data-close>Agora não</button>' : ''}${announcementButtonHtml(a) || '<button class="btn pri" data-close>Entendi</button>'}`}</div>`);
  $('#md').onclick = event => {
    const vote = event.target.closest('[data-vote]');
    if (vote) return handleVote(vote, () => showAnnouncementWindow(a));
    const go = event.target.closest('[data-ann-go]');
    if (go) runAnnouncementAction(go.dataset.annGo);
    if (event.target.closest('a.ann-go')) closeModal();
  };
}

/** Cartão do jogador: insígnias (com o que cada uma significa) e os números da Palavra do dia. */
async function showPlayerCard(id, back) {
  openModal('<h2>Jogador</h2><p class="note loading">Carregando…</p>', true);
  let c = null;
  try { c = await rpc('cartao', { jogador: id }); } catch (e) { /* sem internet */ }
  if (!c) { toast('Não deu para abrir o cartão.', 2200); return back(); }
  const first = c.insignias[0];
  const badges = c.insignias.map(b => `<li style="--sc:${safeColor(b.c)}"><span class="pc-i" aria-hidden="true">${escapeHtml(b.i)}</span>
      <div><b>${escapeHtml(b.n)}</b>${b.d ? `<div class="sub">${escapeHtml(b.d)}</div>` : ''}</div></li>`).join('');
  const winRate = c.jogos ? Math.round(100 * c.vitorias / c.jogos) : 0;
  openModal(`<button class="backb" data-card-back>${svgIcon('<path d="M15 6l-6 6 6 6"/>')} Ranking</button>
    <div class="pcard"${first && isHexColor(first.c) ? ` style="--sc:${first.c}"` : ''}>
      <h2>${nameHtml(c.nome, first ? { ...first, mais: c.insignias.slice(1) } : null)}</h2>
      <div class="sub">#${escapeHtml(c.codigo || '')}</div>
    </div>
    <div class="stats"><div><b>${c.jogos}</b><span>Jogos</span></div><div><b>${winRate}%</b><span>Vitórias</span></div>
      <div><b>${c.sequencia}</b><span>Sequência</span></div><div><b>${c.melhor}</b><span>Melhor</span></div></div>
    ${badges ? `<h3>Insígnias</h3><ul class="pc-list">${badges}</ul>` : ''}
    ${cardAchievementsHtml(c.conquistas)}
    <p class="note">Números da Palavra do dia.</p>`, true);
  $('#md').onclick = event => { if (event.target.closest('[data-card-back]')) back(); };
}

/** Escolher quais insígnias aparecem ao lado do nome (até 3) ou nenhuma. Só para quem tem alguma. */
function badgeChooserHtml() {
  const options = (profile && profile.insignias) || [];
  if (!options.length) return '';
  const shown = shownBadgeIds();
  const chip = (value, label, on) => `<button class="chip sm" data-selo="${value}" aria-pressed="${on}">${label}</button>`;
  return `<div class="selo-pick"><div class="sub">Insígnias ao lado do seu nome (até 3; a primeira dá a cor)</div><div class="chips">
    ${options.map(o => chip(o.id, `${escapeHtml(o.i)} ${escapeHtml(o.n)}`, shown.includes(o.id))).join('')}
    ${chip(0, 'Nenhuma', !shown.length)}</div></div>`;
}

/** Liga ou desliga uma insígnia na lista das que aparecem. */
function toggleBadge(id) {
  if (!id) return chooseBadges([]);
  const shown = shownBadgeIds();
  if (shown.includes(id)) return chooseBadges(shown.filter(x => x !== id));
  if (shown.length >= 3) return toast('No máximo 3 insígnias', 2200);
  chooseBadges([...shown, id]);
}

/** Efeitos das insígnias no próprio jogo: aparências liberadas e a cor da casa selecionada. */
function applyBadgePerks() {
  const root = document.documentElement;
  const looks = profile && profile.insignias ? [...new Set(profile.insignias.map(o => o.v).filter(Boolean))] : [];
  store.set('looks', looks);
  applySkin(currentSkin());
  const color = profile && profile.selo && isHexColor(profile.selo.c) ? profile.selo.c : null;
  if (color) { root.style.setProperty('--selc', color); root.dataset.seloUi = ''; }
  else { root.style.removeProperty('--selc'); delete root.dataset.seloUi; }
}

/** Avisos da moderação (apelido trocado, insígnia tirada…) com o motivo. Uma vez só. */
function showNoticesWhenFree(list, tries = 0) {
  if (isModalOpen()) {
    if (tries < 80) setTimeout(() => showNoticesWhenFree(list, tries + 1), 1500);
    return;
  }
  const prizes = list.filter(a => a.tipo === 'premio'), penalties = list.filter(a => a.tipo !== 'premio');
  openModal(`<h2>${penalties.length ? 'Aviso da moderação' : 'Parabéns! 🎉'}</h2>
    ${prizes.map(a => `<p class="prize">${escapeHtml(a.texto)}</p>`).join('')}
    ${prizes.length && penalties.length ? '<h3>Moderação</h3>' : ''}
    ${penalties.map(a => `<p>${escapeHtml(a.texto)}</p>`).join('')}
    ${prizes.length ? '<p class="note">Escolha quais insígnias aparecem ao lado do seu nome em Configurações → Geral.</p>' : ''}
    ${penalties.length ? '<p class="note">Se achar que foi um engano, mande uma mensagem em Configurações → Sobre → Enviar sugestão ou erro.</p>' : ''}
    <div class="btns"><button class="btn pri" data-close>${penalties.length ? 'Entendi' : 'Oba!'}</button></div>`);
  noticesSeen(list.map(a => a.id));
}

/** Atualiza as telas que mostram a conta, se estiverem abertas. */
function renderAccountViews() {
  if (!isModalOpen()) return;
  if ($('#md [data-account]')) showSettings();
  else if ($('#md [data-rank]')) showRanking($('#md [data-rank][aria-pressed="true"]')?.dataset.rank || 'dia');
}

/** Escolher ou trocar o apelido do ranking. */
function showNickname(first) {
  const current = profile && profile.nome_escolhido ? profile.nome : '';
  // ainda no prazo entre trocas: explica em vez de abrir o campo
  if (!first && profile && profile.troca_em && new Date(profile.troca_em) > Date.now()) {
    openModal(`<h2>Mudar apelido</h2>
      <p>${escapeHtml(nicknameWaitText(profile.troca_em))}</p>
      <p class="note">Para o ranking ficar fácil de acompanhar, cada um troca o apelido no máximo uma vez a cada 30 dias.</p>
      <div class="btns"><button class="btn pri" data-settings-back>Voltar</button></div>`, true);
    $('#md').onclick = event => { if (event.target.closest('[data-settings-back]')) showSettings(); };
    return;
  }
  const rule = first
    ? 'Escolha com calma: nas primeiras 24 horas dá para corrigir uma vez; depois, o apelido só muda a cada 30 dias.'
    : profile && profile.correcao_ate && new Date(profile.correcao_ate) > Date.now()
      ? 'Esta é a sua correção grátis. Depois dela, o apelido só muda a cada 30 dias.'
      : 'Depois de trocar, a próxima troca só daqui a 30 dias.';
  openModal(`<h2>${first ? 'Bem-vindo ao ranking!' : 'Mudar apelido'}</h2>
    <p class="note">${first ? 'Escolha como você vai aparecer no ranking. ' : ''}Seu nome e seu e-mail do Google nunca aparecem: só o apelido.</p>
    <input id="nick" class="inp" maxlength="20" autocomplete="off" spellcheck="false" placeholder="Seu apelido" value="${escapeHtml(current)}">
    <p class="note">${rule}</p>
    <p class="note" id="nickErr" role="alert"></p>
    <div class="btns">${first ? '<button class="btn" data-keep>Depois</button>' : '<button class="btn" data-settings-back>Voltar</button>'}<button class="btn pri" data-nick-save>Salvar</button></div>`, true);
  const input = $('#nick');
  setTimeout(() => input.focus(), 50);
  const save = async () => {
    const r = await setNickname(input.value);
    if (r.erro) { $('#nickErr').textContent = r.erro; return; }
    if (r.trocado) {
      openModal(`<h2>Esse apelido não pode 🙈</h2>
        <p>Apelidos com palavrões, ofensas ou nomes reservados não entram no ranking. Por enquanto, você ficou como <b>${escapeHtml(r.nome)}</b>.</p>
        <p class="note">Dá para escolher outro quando quiser, em Configurações → Mudar apelido.</p>
        <div class="btns"><button class="btn pri" data-keep>Entendi</button></div>`);
      return;
    }
    toast('Apelido salvo');
    if (first) closeModal(); else showSettings();
  };
  input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') save(); });
  $('#md').onclick = event => {
    const data = (event.target.closest('button') || {}).dataset;
    if (!data) return;
    if ('nickSave' in data) save();
    else if ('settingsBack' in data) showSettings();
  };
}

/** Confirmação antes de zerar as estatísticas (não dá para desfazer). */
function confirmResetStats() {
  const stats = store.get('stats', {});
  const played = Object.values(stats).reduce((sum, s) => sum + ((s && s.played) || 0), 0);
  openModal(`<h2>Apagar as estatísticas?</h2>
    <p class="note">Zera vitórias, sequências e gráficos de todos os modos${played ? ` (${plural(played, 'partida', 'partidas')} registradas)` : ''}${signedIn() ? ', aqui e na cópia da nuvem' : ''}. <b>Não dá para desfazer.</b></p>
    <p class="note">O ranking da Palavra do dia, que fica no servidor, não muda.</p>
    <div class="btns"><button class="btn" data-settings-back>Cancelar</button><button class="btn danger" data-reset-yes>Apagar tudo</button></div>`, true);
  $('#md').onclick = event => {
    const data = (event.target.closest('button') || {}).dataset;
    if (!data) return;
    if ('resetYes' in data) {
      store.set('stats', {});
      if (signedIn()) syncProgress();              // sem isso a nuvem devolveria os números antigos
      toast('Estatísticas apagadas');
      showSettings('dados');
    } else if ('settingsBack' in data) showSettings('dados');
  };
}

/** Confirmação antes de apagar a conta. */
function confirmDeleteAccount() {
  openModal(`<h2>Apagar sua conta?</h2>
    <p class="note">Isso apaga do servidor sua conta, seu apelido, suas partidas da Palavra do dia e o progresso salvo na nuvem. Não dá para desfazer.</p>
    <p class="note">O progresso deste aparelho continua aqui.</p>
    <div class="btns"><button class="btn" data-settings-back>Cancelar</button><button class="btn danger" data-delacct-yes>Apagar</button></div>`, true);
  $('#md').onclick = event => {
    const data = (event.target.closest('button') || {}).dataset;
    if (!data) return;
    if ('delacctYes' in data) deleteAccount();
    else if ('settingsBack' in data) showSettings();
  };
}

/** Segundos em "45s", "3min 05s" ou "1h02". */
const formatDuration = s => (s == null ? '' : s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}min ${String(s % 60).padStart(2, '0')}s` : `${Math.floor(s / 3600)}h${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`);

/** Nome com a insígnia (ícone + cor do nome), quando a pessoa tem uma à mostra. */
function nameHtml(name, selo) {
  if (!selo || !isHexColor(selo.c)) return escapeHtml(name);
  const all = [selo, ...(selo.mais || [])];
  const icons = all.map(b => `<span class="selo-i" role="img" aria-label="${escapeHtml(b.n)}" title="${escapeHtml(b.n)}">${escapeHtml(b.i)}</span>`).join('');
  return `<span class="selo${selo.o ? ' dono' : ''}" style="--sc:${safeColor(selo.c)}">${icons} <span class="selo-n">${escapeHtml(name)}</span></span>`;
}

/** Linha de quem tem insígnia: fundo e borda na cor dela (ranking e amigos). */
const highlightAttrs = selo => (selo && isHexColor(selo.c) ? ` data-selo-row${selo.o ? ' data-dono' : ''} style="--sc:${selo.c}"` : '');

/** Linhas de um ranking (posição, nome, insígnias e números). */
function rankingRows(kind, rows, friendsOnly) {
  if (!rows.length) {
    const text = friendsOnly
      ? (kind === 'dia' ? 'Nenhum amigo seu acertou hoje ainda.' : 'Nada por aqui ainda.') + ' Adicione amigos em Configurações → Amigos.'
      : kind === 'dia' ? 'Ninguém acertou a palavra de hoje ainda. Seja o primeiro!' : 'Ainda não tem ninguém aqui.';
    return `<p class="note loading">${text}</p>`;
  }
  const detail = r => (kind === 'dia' ? `${r.tentativas}/6 · ${formatDuration(r.segundos)}`
    : kind === 'semana' || kind === 'mes' ? `${r.pontos} pts · ${r.dias} ${r.dias === 1 ? 'dia' : 'dias'}`
    : `${r.sequencia} ${r.sequencia === 1 ? 'dia' : 'dias'}`);
  const mine = rows.find(r => r.eu);
  const top = rows.filter(r => r.posicao <= 50);
  const outside = mine && mine.posicao > 50 ? mine : null;
  const medal = p => (p === 1 ? '🥇' : p === 2 ? '🥈' : p === 3 ? '🥉' : p);
  const flag = r => (signedIn() && !r.eu && r.id ? `<button class="rk-flag" data-report="${r.id}" data-name="${escapeHtml(r.nome)}" aria-label="Denunciar o apelido ${escapeHtml(r.nome)}" title="Denunciar apelido">⚑</button>` : '');
  const row = r => `<li class="${r.eu ? 'me' : ''}"${highlightAttrs(r.selo)}><span class="pos">${medal(r.posicao)}</span><span class="nm">${r.id ? `<button class="rk-name" data-card="${r.id}" aria-label="Ver o cartão de ${escapeHtml(r.nome)}">${nameHtml(r.nome, r.selo)}</button>` : nameHtml(r.nome, r.selo)}${r.eu ? ' <em>(você)</em>' : ''}</span><span class="dt">${detail(r)}</span>${flag(r)}</li>`;
  const you = mine ? `<p class="rk-you">Você está em <b>${mine.posicao}º</b></p>` : '';
  return `${you}<ol class="rank">${top.map(row).join('')}${outside ? `<li class="gap" aria-hidden="true">⋯</li>${row(outside)}` : ''}</ol>`;
}

/** Confirmação antes de denunciar um apelido. */
function confirmReport(id, name, kind) {
  openModal(`<h2>Denunciar apelido?</h2>
    <p>O apelido <b>${escapeHtml(name)}</b> é ofensivo ou impróprio?</p>
    <p class="note">Quando várias pessoas denunciam o mesmo apelido, ele é trocado na hora por um apelido neutro. Denúncias falsas não adiantam: uma pessoa sozinha não troca nada.</p>
    <div class="btns"><button class="btn" data-rk-back>Cancelar</button><button class="btn danger" data-rk-yes>Denunciar</button></div>`, true);
  $('#md').onclick = async event => {
    const data = (event.target.closest('button') || {}).dataset;
    if (!data) return;
    if ('rkYes' in data) { await reportNickname(id); showRanking(kind); }
    else if ('rkBack' in data) showRanking(kind);
  };
}

/** Amigos: seu ID, adicionar pelo ID, pedidos recebidos e enviados, lista de amigos. */
async function showFriends() {
  const id = profile && profile.codigo ? profile.codigo : '';
  const draw = (body, error = '') => openModal(`<h2>Amigos</h2>
    <p class="note">Passe o seu ID para os amigos e adicione o deles. Amigos aparecem juntos na aba <b>Amigos</b> do ranking.</p>
    ${id ? `<button class="acct-id big" data-copy-id>Seu ID: #${escapeHtml(id)} <span aria-hidden="true">⧉</span></button>` : ''}
    <div class="row-add"><input id="fid" class="inp" placeholder="ID do amigo" maxlength="8" autocomplete="off" spellcheck="false"><button class="btn pri" data-fadd>Adicionar</button></div>
    <p class="note" id="fErr" role="alert">${escapeHtml(error)}</p>
    <div id="fBody">${body}</div>
    <button class="btn btn-block u-mt16" data-settings-back>Voltar</button>`, true);
  const refresh = async (error = '') => {
    let r;
    try { r = await loadFriends(); } catch (e) { return draw('<p class="note">Sem conexão agora.</p>', error); }
    const person = (p, buttons) => `<li${highlightAttrs(p.selo)}><span class="nm">${nameHtml(p.nome, p.selo)} <em>#${escapeHtml(p.codigo)}</em></span>${buttons}</li>`;
    const received = r.recebidos.length ? `<h3>Pedidos para você</h3><ul class="friends">${r.recebidos.map(p => person(p,
      `<button class="btn sm pri" data-faccept="${escapeHtml(p.codigo)}">Aceitar</button><button class="btn sm" data-fdecline="${escapeHtml(p.codigo)}">Recusar</button>`)).join('')}</ul>` : '';
    const friends = `<h3>Seus amigos (${r.amigos.length})</h3>` + (r.amigos.length
      ? `<ul class="friends">${sortByOnline(r.amigos).map(p => person(p,
        `<span class="dt">${friendStatusHtml(p.visto)}${p.jogou_hoje ? '✓ hoje' : ''}${p.sequencia ? ` · 🔥${p.sequencia}` : ''}</span>`
        + `<button class="btn sm pri" data-finvite="${escapeHtml(p.codigo)}" data-fname="${escapeHtml(p.nome)}" aria-label="Chamar ${escapeHtml(p.nome)} para jogar">Jogar</button>`
        + `<button class="btn sm" data-fremove="${escapeHtml(p.codigo)}" aria-label="Remover ${escapeHtml(p.nome)}">Remover</button>`)).join('')}</ul>`
      : '<p class="note">Nenhum ainda.</p>');
    const sent = r.enviados.length ? `<h3>Pedidos enviados</h3><ul class="friends">${r.enviados.map(p => person(p,
      `<button class="btn sm" data-fremove="${escapeHtml(p.codigo)}">Cancelar</button>`)).join('')}</ul>` : '';
    draw(received + friends + sent, error);
    const input = $('#fid');
    input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') add(); });
  };
  const add = async () => {
    const code = $('#fid').value.trim();
    if (!code) return;
    const r = await addFriend(code);
    if (r.erro) return refresh(r.erro);
    toast(r.amigos ? 'Agora vocês são amigos!' : 'Pedido enviado', 2200);
    refresh();
  };
  draw('<p class="note">Carregando…</p>');
  $('#md').onclick = async event => {
    const data = (event.target.closest('button') || {}).dataset;
    if (!data) return;
    if ('fadd' in data) add();
    else if (data.faccept) { await answerFriend(data.faccept, true); toast('Agora vocês são amigos!'); refresh(); }
    else if (data.fdecline) { await answerFriend(data.fdecline, false); refresh(); }
    else if (data.fremove) { await removeFriend(data.fremove); refresh(); }
    else if (data.finvite) showInviteChooser(data.finvite, data.fname || 'seu amigo');   // convites.js
    else if ('settingsBack' in data) showSettings();
  };
  refresh();
}

const RANKING_NOTES = {
  dia: 'Quem acertou a Palavra do dia, por tentativas e depois pelo tempo entre o primeiro e o último palpite.',
  semana: 'Últimos 7 dias. Acertar em 1 tentativa vale 6 pontos; em 6, vale 1. Jogar todo dia conta mais.',
  mes: 'Do dia 1 até hoje, com os mesmos pontos da semana. Dá tempo de alcançar quem começou antes.',
  seq: 'Quem está há mais dias seguidos acertando a Palavra do dia.',
};

let rankingFriends = false;

/** Janela de rankings (dia, semana, mês e sequências). */
async function showRanking(kind = 'dia', friendsOnly = rankingFriends && signedIn()) {
  rankingFriends = friendsOnly;
  const tabs = Object.entries(RANKINGS).map(([id, r]) => `<button data-rank="${id}" aria-pressed="${id === kind}">${r.label}</button>`).join('');
  const scope = signedIn()
    ? `<div class="seg rk-scope"><button data-scope="todos" aria-pressed="${!friendsOnly}">Todos</button><button data-scope="amigos" aria-pressed="${friendsOnly}">Amigos</button></div>` : '';
  const footer = serverEnabled() && !signedIn()
    ? `<div class="tg"><div class="sub">Entre com Google para aparecer aqui.</div><button class="btn gbtn u-fixed" data-login>${GOOGLE_G}<span>Entrar</span></button></div>` : '';
  const draw = body => openModal(`<h2>Ranking da Palavra do dia</h2>
    <div class="seg">${tabs}</div>${scope}
    <div id="rkBody">${body}</div>
    <p class="note">${RANKING_NOTES[kind]}</p>${footer}`, true);
  draw('<p class="note loading">Carregando…</p>');
  $('#md').onclick = event => {
    const button = event.target.closest('button[data-rank]');
    if (button) return showRanking(button.dataset.rank, friendsOnly);
    const scopeButton = event.target.closest('button[data-scope]');
    if (scopeButton) return showRanking(kind, scopeButton.dataset.scope === 'amigos');
    const report = event.target.closest('button[data-report]');
    if (report) return confirmReport(+report.dataset.report, report.dataset.name, kind);
    const card = event.target.closest('button[data-card]');
    if (card) showPlayerCard(+card.dataset.card, () => showRanking(kind, friendsOnly));
  };
  let rows;
  try { rows = await loadRanking(kind, friendsOnly); } catch (e) { rows = null; }
  const body = $('#rkBody');
  if (!body || !$(`#md [data-rank="${kind}"][aria-pressed="true"]`) || rankingFriends !== friendsOnly) return;   // trocou de aba ou fechou
  body.innerHTML = rows ? rankingRows(kind, rows, friendsOnly) : '<p class="note loading">Sem conexão com o ranking agora.</p>';
}

/* =====================================================================
   GUARDAR PROGRESSO (EXPORTAR E IMPORTAR)
   Tudo fica no aparelho: o jogador baixa um arquivo pequeno ou copia um
   código, e no outro aparelho importa. Não passa por servidor nenhum.
   A partida em andamento fica de fora; o resto (estatísticas, sequências,
   segredos, aparência, ajustes) vai junto e substitui o que houver.
   ===================================================================== */

const BACKUP_KEYS = ['stats', 'daily', 'colecao', 'conquistas', 'social', 'secrets', 'theme', 'skin', 'anim', 'sound', 'a11y',
  'solo', 'coop', 'vs', 'lens', 'mode', 'seen', 'newsSeen'];
const BACKUP_PREFIX = 'LETRADA1.';

/** Tudo o que vai na cópia de segurança do progresso. */
function backupData() {
  const dados = {};
  for (const key of BACKUP_KEYS) {
    const value = store.get(key, undefined);
    if (value !== undefined) dados[key] = value;
  }
  return { app: 'letrada', formato: 1, data: brasiliaDate(), versao: appVersion ? appVersion.versao : '', dados };
}

/** A cópia de segurança em forma de código para colar em outro aparelho. */
function backupCode() {
  const bytes = new TextEncoder().encode(JSON.stringify(backupData()));
  let binary = '';
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  return BACKUP_PREFIX + btoa(binary);
}

/** Lê um arquivo ou código de progresso. Devolve o objeto ou null se não for válido. */
function parseBackup(text) {
  try {
    text = String(text || '').trim();
    let json = text;
    if (text.startsWith(BACKUP_PREFIX)) {
      const binary = atob(text.slice(BACKUP_PREFIX.length).replace(/\s+/g, ''));
      json = new TextDecoder().decode(Uint8Array.from(binary, ch => ch.charCodeAt(0)));
    }
    const data = JSON.parse(json);
    if (!data || data.app !== 'letrada' || typeof data.dados !== 'object' || !data.dados) return null;
    if (data.formato > 1) return { tooNew: true };
    return data;
  } catch (e) {
    return null;
  }
}

/** Resumo legível do que está num progresso (para o jogador confirmar antes de importar). */
function backupSummary(data) {
  const stats = data.dados.stats || {};
  const played = Object.values(stats).reduce((sum, s) => sum + ((s && s.played) || 0), 0);
  const daily = stats.daily;
  const parts = [`${played} ${played === 1 ? 'partida' : 'partidas'}`];
  if (daily && daily.best) parts.push(`melhor sequência do dia: ${daily.best}`);
  const [y, m, d] = String(data.data || '').split('-');
  return { when: d ? `${d}/${m}/${y}` : 'data desconhecida', text: parts.join(' · ') };
}

/** Baixa a cópia de segurança como arquivo. */
function downloadBackup() {
  const blob = new Blob([JSON.stringify(backupData(), null, 1)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `letrada-progresso-${brasiliaDate()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  toast('Arquivo salvo');
}

/** Restaura uma cópia de segurança. */
function applyBackup(data) {
  for (const key of BACKUP_KEYS) {
    try { localStorage.removeItem('palpite:' + key); } catch (e) { /* ignora */ }
  }
  for (const [key, value] of Object.entries(data.dados)) {
    if (BACKUP_KEYS.includes(key)) store.set(key, value);
  }
  try { localStorage.removeItem('palpite:game'); } catch (e) { /* ignora */ }
  location.reload();
}

/** Janela de exportar e importar o progresso. */
function showBackup() {
  let pending = null;
  const draw = () => {
    if (pending) {
      const sum = backupSummary(pending);
      openModal(`<h2>Importar progresso?</h2>
        <p class="note">Progresso salvo em <b>${escapeHtml(sum.when)}</b>: ${escapeHtml(sum.text)}.</p>
        <p class="note">Isso <b>substitui</b> as estatísticas e os ajustes deste aparelho. A partida em andamento é encerrada.</p>
        <div class="row u-row u-mt16"><button class="btn" data-bk-back>Cancelar</button><button class="btn pri" data-bk-apply>Importar</button></div>`, true);
      return;
    }
    openModal(`<h2>Guardar progresso</h2>
      <p class="note">Leva suas estatísticas, sequências e aparência para outro aparelho. Fica tudo com você: nada passa por servidor.</p>
      <h3>Exportar deste aparelho</h3>
      <div class="u-row u-mt8"><button class="btn" data-bk-file>Baixar arquivo</button><button class="btn" data-bk-copy>Copiar código</button></div>
      <h3>Importar em outro aparelho</h3>
      <button class="btn btn-block u-mt8" data-bk-pick>Escolher arquivo</button>
      <input type="file" id="bkFile" accept=".json,application/json,text/plain" hidden>
      <textarea id="bkCode" rows="3" placeholder="…ou cole aqui o código (começa com LETRADA1.)" spellcheck="false" autocomplete="off"></textarea>
      <button class="btn pri btn-block u-mt10" data-bk-code>Importar código</button>
      <button class="btn btn-block u-mt16" data-bk-settings>Voltar</button>`, true);
    $('#bkFile').onchange = event => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (file.size > 2e6) return toast('Esse arquivo não é de progresso do Letrada');
      file.text().then(useText);
    };
  };
  const useText = text => {
    const data = parseBackup(text);
    if (!data) return toast('Esse não é um progresso válido do Letrada', 2600);
    if (data.tooNew) return toast('Esse progresso é de uma versão mais nova. Atualize o jogo primeiro.', 3000);
    pending = data;
    draw();
  };
  draw();
  $('#md').onclick = event => {
    const data = (event.target.closest('button') || {}).dataset;
    if (!data) return;
    if ('bkFile' in data) downloadBackup();
    else if ('bkCopy' in data) {
      const code = backupCode();
      const showInBox = () => { const box = $('#bkCode'); box.value = code; box.select(); toast('Copie o código que apareceu na caixa', 2600); };
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => toast('Código copiado. Guarde em um lugar seguro.', 2400), showInBox);
      else showInBox();
    }
    else if ('bkPick' in data) $('#bkFile').click();
    else if ('bkCode' in data) useText($('#bkCode').value);
    else if ('bkBack' in data) { pending = null; draw(); }
    else if ('bkApply' in data && pending) applyBackup(pending);
    else if ('bkSettings' in data) showSettings();
  };
}

/* =====================================================================
   VERSÃO E AVISO DE ATUALIZAÇÃO
   versao.json diz a versão publicada. O jogo guarda a versão com que abriu
   e, de tempos em tempos, confere se saiu outra; se saiu, mostra um aviso
   discreto com o botão Atualizar. Numa partida online, espera a rodada acabar.
   ===================================================================== */

let appVersion = null;          // { versao, data } com que este jogo abriu
let newerVersion = null;        // versão nova encontrada, à espera de ser mostrada

/** Lê o versao.json publicado (sem usar a cópia guardada). */
async function fetchVersion() {
  try {
    const response = await fetch('versao.json', { cache: 'no-store' });
    return response.ok ? await response.json() : null;
  } catch (e) { return null; }
}

/** Confere se há versão nova publicada (chamado ao abrir, a cada 10 min e ao voltar para o jogo). */
async function checkForUpdate() {
  const latest = await fetchVersion();
  if (!latest) return;
  if (!appVersion) { appVersion = latest; return; }
  if (latest.versao !== appVersion.versao) { newerVersion = latest; showUpdateBar(); }
}

/**
 * O jogo abre pela cópia guardada, então o código que está rodando pode ser mais antigo que o
 * versao.json. Quando o service worker da versão nova termina de guardar tudo e assume esta
 * página, avisa (só se já havia um antes: na primeira visita não há nada para atualizar).
 */
function watchServiceWorkerUpdates() {
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    newerVersion = (await fetchVersion()) || { versao: '' };
    showUpdateBar();
  });
}

/** Mostra o aviso, a menos que haja uma partida online em andamento. */
function showUpdateBar() {
  const bar = $('#upd');
  if (!newerVersion || !bar) return;
  if (isOnline() && game && !game.over) return;            // não interrompe a partida online
  bar.innerHTML = `<span>Nova versão${newerVersion.versao ? ' ' + escapeHtml(newerVersion.versao) : ''} disponível</span>
    <button class="ub" data-update>Atualizar</button><button class="ux" data-update-later aria-label="Agora não">✕</button>`;
  bar.hidden = false;
}

/**
 * Recarrega o jogo com a versão nova (a partida em andamento fica salva). O jogo abre
 * pela cópia guardada, então antes de recarregar espera o service worker novo guardar
 * a versão nova e assumir (no máximo 10 s; sem service worker, recarrega na hora).
 */
async function applyUpdate() {
  saveGame();
  const bar = $('#upd span');
  if (bar) bar.textContent = 'Baixando a versão nova…';
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) {
      await reg.update();
      if (reg.installing || reg.waiting) {
        await new Promise(resolve => {
          navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
          setTimeout(resolve, 10000);
        });
      }
    }
  } catch (e) { /* sem conexão ou sem suporte: recarrega assim mesmo */ }
  location.reload();
}

/* =====================================================================
   NOVIDADES (lista em js/novidades.js)
   ===================================================================== */

/** A novidade mais recente. */
const latestNews = () => (typeof NOVIDADES !== 'undefined' && NOVIDADES[0]) || null;
/** Há novidade que a pessoa ainda não viu? */
const hasUnseenNews = () => !!latestNews() && store.get('newsSeen', '') < latestNews().data;

/** Mostra ou esconde o pontinho do botão de novidades. */
function renderNewsButton() {
  $('#bNews').hidden = !latestNews() && !activeAnnouncements.length;
  const unseenNotice = activeAnnouncements.some(a => !seenAnnouncements().includes(a.id));
  $('#bNews .dot').hidden = !hasUnseenNews() && !unseenNotice;
  $('#bNews').classList.toggle('has-new', hasUnseenNews() || unseenNotice);   // anima para chamar a atenção
}

/** Quadro de avisos: todos os avisos no ar, para reler depois de fechar. */
function noticeBoardHtml() {
  if (!activeAnnouncements.length) return '<p class="note dist-empty">Nenhum aviso no momento.</p>';
  return activeAnnouncements.map(a => `<section class="news ann-card">
      <div class="nh"><b>${escapeHtml(a.titulo)}</b>${seenAnnouncements().includes(a.id) ? '' : '<span class="tag">novo</span>'}<small>até ${tourDate(a.fim)}</small></div>
      <p class="ann-body">${escapeHtml(a.texto)}</p>
      ${pollHtml(a)}
      ${announcementButtonHtml(a).replace('btn pri', 'btn pri sm')}
    </section>`).join('');
}

/** Data 'AAAA-MM-DD' por extenso curto: '9 de dezembro'. */
function newsDate(iso) {
  const months = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} de ${months[m - 1]}${y !== brasiliaNow().y ? ' de ' + y : ''}`;
}

/** Janela de novidades. */
function showNews(tab) {
  const seenBefore = store.get('newsSeen', '');
  const hasBoard = activeAnnouncements.length > 0;
  const current = hasBoard && tab !== 'novidades' ? 'avisos' : 'novidades';
  const entry = (n, i) => `<section class="news${i === 0 ? ' top' : ''}">
    <div class="nh"><b>${escapeHtml(n.titulo)}</b>${n.data > seenBefore && seenBefore ? '<span class="tag">novo</span>' : ''}<small>${newsDate(n.data)}</small></div>
    <ul>${n.itens.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul></section>`;
  const version = appVersion ? `<p class="sub ver-line">Você está na versão ${escapeHtml(appVersion.versao)}</p>` : '';
  const tabs = hasBoard ? `<div class="stabs" role="tablist">${[['avisos', `Avisos (${activeAnnouncements.length})`], ['novidades', 'Novidades']].map(([id, label]) =>
    `<button role="tab" data-news-tab="${id}" aria-selected="${current === id}">${label}</button>`).join('')}</div>` : '';
  const body = current === 'avisos' ? noticeBoardHtml() : `${version}${NOVIDADES.map(entry).join('')}`;
  openModal(`<h2>${hasBoard ? 'Avisos e novidades' : 'Novidades'}</h2>${tabs}<div class="stab-body">${body}</div>
    <div class="btns"><button class="btn pri" data-keep>Bora jogar</button></div>`);
  $('#md').onclick = event => {
    const t = event.target.closest('[data-news-tab]');
    if (t) return showNews(t.dataset.newsTab);
    const vote = event.target.closest('[data-vote]');
    if (vote) return handleVote(vote, () => showNews('avisos'));
    const go = event.target.closest('[data-ann-go]');
    if (go) runAnnouncementAction(go.dataset.annGo);
  };
  if (current === 'avisos') activeAnnouncements.forEach(a => markAnnouncementSeen(a.id));
  else if (latestNews()) store.set('newsSeen', latestNews().data);
  store.set('newsDay', brasiliaDate());
  renderNewsButton();
}

/** Ao abrir o jogo: mostra as novidades sozinhas no máximo uma vez por dia, se houver algo novo. */
function maybeShowNews(firstVisit) {
  if (firstVisit && latestNews()) store.set('newsSeen', latestNews().data);  // primeira visita: só o "Como jogar"
  renderNewsButton();
  if (!latestNews() || isModalOpen()) return;
  if (hasUnseenNews() && store.get('newsDay', '') !== brasiliaDate()) showNews('novidades');
}

/* =====================================================================
   EFEITOS ESCONDIDOS
   ===================================================================== */

/** Chuva de letras (ou de um símbolo) caindo pela tela. Respeita "Reduzir animações". */
function letterRain(symbol, color) {
  if (a11y.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'rain';
  layer.setAttribute('aria-hidden', 'true');
  const letters = 'LETRADA';
  for (let i = 0; i < 36; i++) {
    const drop = document.createElement('span');
    drop.textContent = symbol && i % 3 === 0 ? symbol : letters[i % letters.length];
    if (color && i % 3 !== 0) drop.style.color = color;
    drop.style.left = Math.random() * 100 + '%';
    drop.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's';
    drop.style.fontSize = (16 + Math.random() * 22).toFixed(0) + 'px';
    if (i % 4 === 1) drop.className = 'p';
    else if (i % 4 === 2) drop.className = 'c';
    layer.appendChild(drop);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3600);
}

/** Mensagem de quem faz o jogo. */
function showDevMessage() {
  openModal(`<h2>Um recado 💌</h2>
    <div class="about u-my8">${LOGO_SVG}<div><b>Raphael V.</b><div class="sub">Myusei · desenvolvedor do Letrada</div></div></div>
    <p>${escapeHtml(DEV_MESSAGE)}</p>
    <div class="btns"><button class="btn pri" data-keep>Valeu!</button></div>`);
}

/* =====================================================================
   SUGESTÕES E ERROS
   ===================================================================== */

let feedbackDraft = { tipo: 'sugestao', texto: '' };
let feedbackBack = showSettings;   // para onde o "Voltar" leva (Configurações, Como jogar, resultado da partida…)

/**
 * Janela "Enviar sugestão ou erro".
 * prefill: {tipo, texto} para começar preenchido (só se não houver rascunho); back: janela do "Voltar".
 */
function showFeedback(prefill, back) {
  if (back) feedbackBack = back;
  if (prefill && !feedbackDraft.texto.trim()) feedbackDraft = { tipo: prefill.tipo, texto: prefill.texto };
  const f = feedbackDraft;
  const types = [['sugestao', 'Sugestão'], ['erro', 'Erro'], ['outro', 'Outro']];
  const hint = { sugestao: 'Qual é a sua ideia?', erro: 'O que aconteceu? Se puder, conte o que você fez antes.', outro: 'Escreva sua mensagem' };
  openModal(`<h2>Sugestão ou erro</h2>
    <div class="seg" role="radiogroup" aria-label="Tipo">${types.map(([v, l]) =>
      `<button data-fb-type="${v}" aria-pressed="${f.tipo === v}">${l}</button>`).join('')}</div>
    <textarea id="fbText" rows="6" maxlength="1000" placeholder="${hint[f.tipo]}" aria-label="Mensagem">${escapeHtml(f.texto)}</textarea>
    <div class="fb-count sub" id="fbCount">${f.texto.length}/1000</div>
    <p class="note">Junto vão a versão do jogo, o tipo de aparelho e navegador e o tamanho da tela, para ajudar a achar erros. Nada pessoal${signedIn() ? '; como você está com conta, seu apelido e ID aparecem para quem lê' : ''}. Se houver resposta, ela aparece aqui no jogo${signedIn() ? '' : ', neste aparelho'}.</p>
    <div class="btns"><button class="btn" data-fb-back>Voltar</button><button class="btn pri" data-fb-send>Enviar</button></div>`, true);
  const area = $('#fbText');
  if (prefill) { area.focus(); area.setSelectionRange(area.value.length, area.value.length); }
  area.oninput = () => { f.texto = area.value; $('#fbCount').textContent = `${area.value.length}/1000`; };
  $('#md').onclick = async event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.fbType) { f.texto = area.value; f.tipo = button.dataset.fbType; return showFeedback(); }
    if ('fbBack' in button.dataset) { f.texto = area.value; return feedbackBack(); }
    if (!('fbSend' in button.dataset)) return;
    const text = area.value.trim();
    if (text.length < 3) { toast('Escreva um pouco mais.', 2200); return area.focus(); }
    button.disabled = true;
    button.textContent = 'Enviando…';
    const r = await sendFeedback(f.tipo, text);
    if (r.ok) {
      feedbackDraft = { tipo: 'sugestao', texto: '' };
      openModal(`<h2>Mensagem enviada</h2><p>Obrigado! Toda mensagem é lida.</p>
        <div class="btns"><button class="btn pri" data-close>Fechar</button></div>`, true);
      return;
    }
    button.disabled = false;
    button.textContent = 'Enviar';
    toast(r.erro, 3000);
  };
}

const FB_TYPES = { sugestao: 'Sua sugestão', erro: 'O erro que você avisou', outro: 'Sua mensagem' };
/** Data curta (dd/mm) no horário de Brasília. */
const shortDate = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });

/** Mostra respostas; "fresh" = acabaram de chegar (senão é a releitura das Configurações). */
function showReplies(list, fresh) {
  openModal(`<h2>${fresh ? (list.length === 1 ? 'Você recebeu uma resposta' : 'Você recebeu respostas') : 'Respostas recebidas'}</h2>
    ${list.map(r => `<div class="reply">
      <div class="sub">${FB_TYPES[r.tipo] || 'Sua mensagem'} · ${shortDate(r.criado)}</div>
      <blockquote>${escapeHtml(r.texto)}</blockquote>
      <div class="sub">Resposta · ${shortDate(r.respondida_em)}</div>
      <p>${escapeHtml(r.resposta)}</p></div>`).join('')}
    <div class="btns">${fresh ? '' : '<button class="btn" data-settings-back>Voltar</button>'}<button class="btn pri" data-close>Fechar</button></div>`);
  if (!fresh) $('#md').onclick = event => { if (event.target.closest('[data-settings-back]')) showSettings(); };
}

/** Espera nenhuma janela estar aberta para não atrapalhar (desiste depois de 2 minutos). */
function showRepliesWhenFree(list, tries = 0) {
  if (isModalOpen()) {
    if (tries < 80) setTimeout(() => showRepliesWhenFree(list, tries + 1), 1500);
    else repliesChecked = false;
    return;
  }
  showReplies(list, true);
  rememberReplies(list);
}

/* =====================================================================
   APOIO (DOAÇÕES)
   Os dados ficam em config.js (DONATION). Sem dados, nada aparece além
   do aviso "em breve" nas Configurações.
   ===================================================================== */

/** Links de apoio válidos (só http e https). */
const donationLinks = () => DONATION.links.filter(link => link.url && /^https?:\/\//.test(link.url));
/** Há chave Pix configurada? */
const hasPix = () => !!DONATION.pix.key.trim();
/** Há alguma forma de apoio configurada? */
const hasDonationMethods = () => hasPix() || donationLinks().length > 0;
/** "Pix", "Pix ou Ko-fi", "Ko-fi ou Apoia.se": só o que está configurado de verdade. */
const donationSummary = () => {
  const names = [...(hasPix() ? ['Pix'] : []), ...donationLinks().map(link => link.label || link.name || 'link')];
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} ou ${names[names.length - 1]}` : names[0] || '';
};

/** Mostra o botão de coração no topo quando há alguma forma de apoio configurada. */
function renderSupportButton() {
  $('#bSupport').hidden = !hasDonationMethods();
}

/** Lembrete discreto no fim de partida, só quando há formas de apoio. */
const supportNudge = () => (hasDonationMethods()
  ? `<button class="nudge" data-donate>${svgIcon(ICONS.heart)}Curtiu? Apoie o Letrada</button>` : '');

/**
 * Como ganhar a insígnia de Apoiador: o ID do jogador no comentário do Pix (só o ID,
 * sem nome). A insígnia é dada à mão, pela ficha do jogador no painel.
 */
function supporterBadgeNote() {
  const code = profile && profile.codigo;
  return `<div class="pixbadge">
    <p><b>Insígnia de Apoiador:</b> ${code ? 'escreva seu ID do Letrada no comentário do Pix.' : 'entre com sua conta e escreva seu ID do Letrada no comentário do Pix.'}</p>
    ${code ? `<div class="pixkey"><span class="sub">Seu ID</span><b>#${escapeHtml(code)}</b><button class="ib" data-copy-player-id aria-label="Copiar seu ID">${svgIcon(ICONS.copy)}</button></div>` : ''}
  </div>`;
}

/** Janela de apoio ao jogo (Pix e links). */
function showDonation() {
  if (!hasDonationMethods()) return toast('Em breve');
  const pixCode = hasPix() ? buildPixCode(DONATION.pix) : '';
  const links = donationLinks().map(link =>
    `<a class="btn link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}${svgIcon(ICONS.external)}</a>`).join('');
  openModal(`<h2>Apoie o Letrada</h2>
    <p>${escapeHtml(DONATION.message)}</p>
    ${pixCode ? `<div class="pix">
      <h3>Pix</h3>
      <div class="qr" id="pixQr" aria-label="QR Code do Pix"></div>
      <p class="sub">Aponte a câmera do app do banco ou use o código abaixo.</p>
      <button class="btn pri copy" data-copy-pix>${svgIcon(ICONS.copy)}Copiar Pix copia e cola</button>
      <div class="pixkey"><span class="sub">Chave</span><b>${escapeHtml(DONATION.pix.key)}</b><button class="ib" data-copy-key aria-label="Copiar chave">${svgIcon(ICONS.copy)}</button></div>
      ${supporterBadgeNote()}
    </div>` : ''}
    ${links ? `<h3>${pixCode ? 'Outras formas' : 'Formas de apoio'}</h3><div class="links">${links}</div>` : ''}
    <p class="foot">Obrigado! Todo apoio vai para o desenvolvimento do jogo.</p>`);
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if ('copyPix' in button.dataset) copyText(pixCode, 'Código Pix copiado');
    if ('copyKey' in button.dataset) copyText(DONATION.pix.key, 'Chave Pix copiada');
    if ('copyPlayerId' in button.dataset) copyText(`#${profile.codigo}`, 'ID copiado');
  };
  if (pixCode) drawPixQr(pixCode);
}

/** Desenha o QR Code do Pix em SVG. O gerador (js/vendor/qrcode.js) só carrega quando a janela abre. */
function drawPixQr(code) {
  const box = $('#pixQr');
  const draw = () => {
    if (!box.isConnected) return;
    const qr = QRCodeEncoder.create(code), quiet = 2, size = qr.size + quiet * 2;
    let path = '';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) if (qr.isDark(r, c)) path += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
    box.innerHTML = `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code do Pix"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  };
  if (window.QRCodeEncoder) return draw();
  const script = document.createElement('script');
  script.src = 'js/vendor/qrcode.js';
  script.onload = draw;
  script.onerror = () => box.remove();   // sem o gerador, fica só o copia e cola
  document.head.append(script);
}

/**
 * Monta o "Pix copia e cola" (BR Code estático, padrão EMV do Banco Central)
 * a partir da chave, nome e cidade. Sem valor fixo: quem paga escolhe.
 */
function buildPixCode({ key, name, city }) {
  const field = (id, value) => id + String(value.length).padStart(2, '0') + value;
  const clean = (text, max) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 .-]/g, '').trim().slice(0, max) || 'NA';
  const account = field('00', 'br.gov.bcb.pix') + field('01', key.trim());
  const payload = field('00', '01')
    + field('26', account)
    + field('52', '0000')            // categoria do comerciante: não informada
    + field('53', '986')             // moeda: real
    + field('58', 'BR')
    + field('59', clean(name, 25))
    + field('60', clean(city, 15))
    + field('62', field('05', '***'))
    + '6304';
  return payload + crc16(payload);
}

/** CRC16-CCITT (polinômio 0x1021, início 0xFFFF), exigido no fim do BR Code. */
function crc16(text) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
