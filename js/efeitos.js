/**
 * Letrada — efeitos secretos.
 *
 * Algumas palavras secretas (ver SECRETS em jogo.js) ligam um modo
 * temporário que muda a jogabilidade, e outras liberam um tema para sempre.
 *
 * Modos temporários (só nos modos livres: nunca na Palavra do dia, em
 * torneios ou com outra pessoa):
 *   CAOS     o teclado vira uma bagunça: as letras trocam de lugar a cada
 *            palpite e, de tempos em tempos, duas teclas trocam entre si; o
 *            teclado físico segue o mesmo embaralhamento (a tecla na posição
 *            do Q escreve a letra que aparece ali); às vezes a letra digitada
 *            "foge" para outra casa vazia; e o tabuleiro fica torto
 *   GLITCH   casas de palpites antigos "perdem o sinal" por uns segundos,
 *            e o tabuleiro treme ao enviar
 *   ESPELHO  o tabuleiro fica de trás para frente (escreve-se da direita)
 *   NEBLINA  só o último palpite fica visível; o resto, de memória
 * O modo some ao começar outra partida, trocar de modo ou recarregar a
 * página. A partida jogada com um efeito não entra nas estatísticas nem
 * nas conquistas normais (como as personalizadas).
 *
 * Temas secretos: NEON, SEPIA, CYBERPUNK (Megacidade), JACKPOT (Cassino) e DISTOPIA liberam um visual para sempre neste
 * aparelho (e na nuvem, para quem tem conta, dentro de 'secrets').
 *
 * Acessibilidade: nada pisca rápido; com "Reduzir animações", o GLITCH
 * só esconde a cor, sem tremer.
 *
 * Depende de: util.js, jogo.js (game, secrets), tela.js (render), util.js (toast)
 */

const SECRET_MODES = {
  caos: { name: 'CAOS', icon: '🌀', desc: 'o teclado está uma bagunça' },
  glitch: { name: 'GLITCH', icon: '📺', desc: 'o tabuleiro está com defeito' },
  espelho: { name: 'ESPELHO', icon: '🪞', desc: 'o tabuleiro está de trás para frente' },
  neblina: { name: 'NEBLINA', icon: '🌫️', desc: 'só o último palpite fica visível' },
};
const FX_ENTER_MS = 1100;            // duração da animação de entrada de cada modo
const GLITCH_CHARS = 'ABCDEFGHIJLMNOPQRSTUVXZ#%&?!';
const SECRET_LOOKS = { neon: 'Neon', sepia: 'Sépia', megacidade: 'Megacidade', cassino: 'Cassino', distopia: 'Distopia', resistencia: 'Resistência' };
const GLITCH_EVERY_MS = 5200;
const GLITCH_HOLD_MS = 2600;
const CHAOS_SWAP_MS = 6500;           // a cada tanto, duas teclas trocam de lugar
const CHAOS_ESCAPE_CHANCE = 0.3;      // chance de a letra digitada fugir para outra casa vazia

let secretMode = null;        // efeito ligado agora (não é guardado: recarregar desliga)
let glitchTimer = null;
let chaosTimer = null;
let chaosEscapeWarned = false;
let chaosRows = null;         // teclado embaralhado do CAOS
let chaosAt = -1;             // número de palpites quando o teclado foi embaralhado
let fxRowsSeen = 0;           // palpites já vistos pelo GLITCH (para tremer só no novo)

const reducedMotion = () => a11y.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** O efeito pode valer nesta partida? Só sozinho e nos modos livres. */
const fxAllowed = () => !!game && !game.coop && !game.vs && game.mode !== 'daily' && game.mode !== 'torneio' && !game.tor;

/** Liga um modo secreto (chamado pela palavra secreta). */
function startSecretMode(id) {
  if (!fxAllowed()) { toast('Esse segredo só funciona jogando sozinho nos modos livres', 2600); return; }
  stopSecretMode(true);
  secretMode = id;
  game.fx = id;                               // a partida não entra nas estatísticas
  document.documentElement.dataset.fx = id;
  chaosRows = null; chaosAt = -1; fxRowsSeen = game.g.length;
  if (id === 'glitch') glitchTimer = setInterval(glitchTick, GLITCH_EVERY_MS);
  if (id === 'caos') chaosTimer = setInterval(chaosSwapTick, CHAOS_SWAP_MS);
  addFxLayer(id);
  renderFxChip();
  render();
  playFxEntrance(id);
  toast(`${SECRET_MODES[id].name} ativado: ${SECRET_MODES[id].desc}`, 2800);
}

/** Desliga o modo secreto (nova partida, troca de modo). */
function stopSecretMode(silent = false) {
  if (!secretMode) return;
  clearInterval(glitchTimer);
  clearInterval(chaosTimer);
  glitchTimer = null;
  chaosTimer = null;
  secretMode = null;
  chaosRows = null;
  delete document.documentElement.dataset.fx;
  document.querySelectorAll('#wrap .fx-layer').forEach(el => el.remove());
  renderFxChip();
  if (!silent) render();
}

/** Selo discreto mostrando que um efeito está ligado (para ninguém achar que o jogo quebrou). */
function renderFxChip() {
  const chip = $('#fx');
  if (!chip) return;
  chip.hidden = !secretMode;
  chip.dataset.fx = secretMode || '';
  chip.innerHTML = secretMode ? `<span aria-hidden="true">${SECRET_MODES[secretMode].icon}</span>${SECRET_MODES[secretMode].name} ativo` : '';
  chip.title = secretMode ? `${SECRET_MODES[secretMode].desc}. Some ao começar outra partida.` : '';
}

/** Linhas do teclado: as normais ou, no CAOS, embaralhadas (de novo a cada palpite). */
function keyboardRows() {
  if (secretMode !== 'caos' || !game) return KEYBOARD_ROWS;
  if (!chaosRows || chaosAt !== game.g.length) {
    const letters = KEYBOARD_ROWS.join('').replace(/[<>]/g, '').split('');
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    const sizes = KEYBOARD_ROWS.map(r => r.replace(/[<>]/g, '').length);
    let k = 0;
    chaosRows = KEYBOARD_ROWS.map((row, i) => {
      const part = letters.slice(k, k + sizes[i]).join('');
      k += sizes[i];
      return row.startsWith('>') ? `>${part}<` : part;       // enviar e apagar ficam no lugar
    });
    chaosAt = game.g.length;
  }
  return chaosRows;
}

/** CAOS: de tempos em tempos, duas letras do teclado trocam de lugar (com um aviso visual suave). */
function chaosSwapTick() {
  if (secretMode !== 'caos' || !game || game.over || isModalOpen() || !chaosRows) return;
  const positions = [];
  chaosRows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== '<' && ch !== '>') positions.push([r, c]); }));
  const [a, b] = [0, 1].map(() => positions.splice(Math.floor(Math.random() * positions.length), 1)[0]);
  const rows = chaosRows.map(row => [...row]);
  [rows[a[0]][a[1]], rows[b[0]][b[1]]] = [rows[b[0]][b[1]], rows[a[0]][a[1]]];
  chaosRows = rows.map(r => r.join(''));
  renderKeys();
  for (const [r, c] of [a, b]) {
    const key = document.querySelector(`#kb [data-k="${chaosRows[r][c]}"]`);
    if (key) key.classList.add('fx-swap');
  }
}

/**
 * CAOS no teclado físico: a tecla na posição de uma letra (no QWERTY) escreve a
 * letra que o teclado da tela mostra naquela posição. Fora do CAOS, devolve a mesma letra.
 */
function chaosPhysicalLetter(letter) {
  if (secretMode !== 'caos' || !game) return letter;
  const rows = keyboardRows();
  for (let r = 0; r < KEYBOARD_ROWS.length; r++) {
    const c = KEYBOARD_ROWS[r].indexOf(letter);
    if (c >= 0) return rows[r][c];
  }
  return letter;
}

/** CAOS: às vezes a letra digitada foge para outra casa vazia da linha. */
function chaosTypingSpot(cells, at) {
  if (secretMode !== 'caos') return at;
  const empty = cells.map((ch, i) => (ch === ' ' && i !== at ? i : -1)).filter(i => i >= 0);
  if (!empty.length || Math.random() >= CHAOS_ESCAPE_CHANCE) return at;
  if (!chaosEscapeWarned) { chaosEscapeWarned = true; toast('Opa, a letra fugiu! Toque na casa para corrigir', 2400); }
  return empty[Math.floor(Math.random() * empty.length)];
}

/** Depois de desenhar o tabuleiro: neblina nos palpites antigos e o tremor do GLITCH. */
function applyBoardFx() {
  if (!secretMode || !game) return;
  if (secretMode === 'neblina') {
    for (const area of document.querySelectorAll('#board .bd, #board')) {
      if (area.id === 'board' && area.querySelector('.bd')) continue;
      const played = [...area.querySelectorAll(':scope > .row')].filter(row => row.querySelector('.tile.c, .tile.p, .tile.a'));
      played.slice(0, -1).forEach(row => row.classList.add('fog'));
    }
  }
  if (secretMode === 'glitch' && game.g.length > fxRowsSeen) {
    fxRowsSeen = game.g.length;
    if (!reducedMotion()) {
      const board = $('#board');
      board.classList.remove('fx-shake');
      void board.offsetWidth;
      board.classList.add('fx-shake');
    }
  }
}

/**
 * GLITCH: de tempos em tempos, uma casa já jogada perde a cor por uns segundos,
 * com a letra trocando sozinha como um sinal ruim (devagar, sem piscar).
 */
function glitchTick() {
  if (secretMode !== 'glitch' || !game || game.over) return;
  const tiles = document.querySelectorAll('#board .tile.c, #board .tile.p, #board .tile.a');
  if (!tiles.length) return;
  const tile = tiles[Math.floor(Math.random() * tiles.length)];
  const original = tile.textContent;
  tile.classList.add('glitch');
  const scramble = setInterval(() => {
    tile.textContent = GLITCH_CHARS[Math.floor(Math.random() * GLITCH_CHARS.length)];
  }, 260);
  setTimeout(() => { clearInterval(scramble); tile.textContent = original; tile.classList.remove('glitch'); }, GLITCH_HOLD_MS);
}

/** Camada de efeito por cima do tabuleiro (névoa, linhas de TV, brilho do espelho, redemoinho). */
function addFxLayer(id) {
  const wrap = $('#wrap');
  if (!wrap) return;
  const layer = document.createElement('div');
  layer.className = `fx-layer fx-${id}`;
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = '<i></i><i></i><i></i>';
  wrap.appendChild(layer);
}

/** Entrada de cada modo: o CAOS explode o tabuleiro, o GLITCH liga como TV velha, o ESPELHO gira e a NEBLINA chega. */
function playFxEntrance(id) {
  if (reducedMotion()) return;
  const board = $('#board');
  if (id === 'caos') {
    board.querySelectorAll('.tile').forEach(tile => {
      tile.style.setProperty('--fx-x', `${Math.round(Math.random() * 160 - 80)}px`);
      tile.style.setProperty('--fx-y', `${Math.round(Math.random() * 120 - 60)}px`);
      tile.style.setProperty('--fx-r', `${Math.round(Math.random() * 360 - 180)}deg`);
    });
  }
  board.classList.add('fx-enter');
  document.documentElement.classList.add('fx-entering');
  setTimeout(() => { board.classList.remove('fx-enter'); document.documentElement.classList.remove('fx-entering'); }, FX_ENTER_MS);
}

/** CAOS: guarda onde cada tecla estava antes de redesenhar o teclado. */
function captureKeyPositions() {
  if (secretMode !== 'caos' || reducedMotion()) return null;
  const spots = new Map();
  document.querySelectorAll('#kb [data-k]').forEach(key => spots.set(key.dataset.k, key.getBoundingClientRect()));
  return spots.size ? spots : null;
}

/** CAOS: as teclas que mudaram de lugar voam da posição antiga para a nova. */
function animateKeyMoves(before) {
  if (!before) return;
  document.querySelectorAll('#kb [data-k]').forEach(key => {
    const old = before.get(key.dataset.k);
    if (!old) return;
    const now = key.getBoundingClientRect();
    const dx = old.left - now.left, dy = old.top - now.top;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    key.animate([
      { transform: `translate(${dx}px, ${dy}px) rotate(${dx > 0 ? -25 : 25}deg)`, zIndex: 2 },
      { transform: 'translate(0, 0) rotate(0)' },
    ], { duration: 520 + Math.random() * 260, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)' });
  });
}

/** Tempo do aviso com "Desfazer". */
const LOOK_UNDO_MS = 6000;

/** O que "Desfazer" devolve: o tema guardado antes da palavra secreta (e o aviso que oferece isso). */
let lookUndo = null;

/** Libera um tema secreto para sempre e liga na hora, com "Desfazer" no aviso. */
function unlockSecretLook(id) {
  if (!secrets.unlocked.includes(id)) { secrets.unlocked.push(id); store.set('secrets', secrets); }
  // a mesma palavra de novo com o aviso na tela: "Desfazer" continua voltando ao tema de antes da primeira
  const pending = lookUndo && lookUndo.id === id && lookUndo.notice.isConnected;
  const before = pending ? lookUndo.before : saveLookChoice();
  chooseLook(id);
  setMyOnlineLook(id);
  withThemeTransition(null, () => applySkin(currentSkin()));
  const notice = toast(`Tema ${SECRET_LOOKS[id]} ativado`, LOOK_UNDO_MS, { label: 'Desfazer', run: () => undoSecretLook(before) });
  lookUndo = { id, before, notice };
}

/** Volta ao tema de antes, inclusive ao da data comemorativa se era ele que estava valendo. */
function undoSecretLook(before) {
  lookUndo = null;
  restoreLookChoice(before);
  setMyOnlineLook(before.online);
  withThemeTransition(null, () => applySkin(currentSkin()));
  readAloud('Tema anterior de volta');
}
