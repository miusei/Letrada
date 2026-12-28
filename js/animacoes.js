/**
 * Letrada — animações de entrada.
 *
 *   open    ao abrir o jogo: o logo monta, o tabuleiro cai no lugar e o teclado sobe
 *   new     nova partida: as casas aparecem numa onda, do canto para o resto
 *   grow    mais letras: as casas entram da esquerda para a direita
 *   shrink  menos letras: as casas se encolhem da direita para a esquerda
 *   bad     palavra inválida: a linha balança, fica vermelha e volta
 *
 * A animação é pedida antes de desenhar (queueIntro) e roda no próximo
 * desenho do tabuleiro (renderBoard chama playQueuedIntro). Se a pessoa
 * digitar antes de acabar, as casas redesenhadas seguem do mesmo ponto.
 * Com "Reduzir animações", nada disso roda.
 *
 * Depende de: util.js, tela.js (renderBoard), jogo.js (a11y)
 */

const INTRO_CLASSES = ['intro-open', 'intro-new', 'intro-grow', 'intro-shrink'];
const INTRO_MS = { open: 1500, new: 900, grow: 900, shrink: 900 };

let pendingIntro = null;     // animação esperando o próximo desenho do tabuleiro
let runningIntro = null;     // {kind, start} da animação em andamento
let introTimer = null;

const motionReduced = () => a11y.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pede uma animação para o próximo desenho (a mais "forte" vence: abrir > letras > nova). */
function queueIntro(kind) {
  const weight = { new: 1, grow: 2, shrink: 2, open: 3 };
  if (!pendingIntro || weight[kind] > weight[pendingIntro]) pendingIntro = kind;
}

/** Marca em cada casa a linha e a coluna (a ordem da onda). */
function markIntroOrder(board, kind) {
  board.querySelectorAll('.row').forEach(row => {
    const r = [...row.parentElement.children].indexOf(row);
    const tiles = [...row.children];
    tiles.forEach((tile, c) => {
      tile.style.setProperty('--ri', r);
      tile.style.setProperty('--ci', kind === 'shrink' ? tiles.length - 1 - c : c);
    });
  });
}

/**
 * Chamado no fim de renderBoard. Começa a animação pedida; se uma já está
 * rodando e o tabuleiro foi redesenhado (a pessoa digitou), as casas novas
 * continuam do ponto em que estavam, sem recomeçar.
 */
function playQueuedIntro() {
  const board = $('#board');
  if (pendingIntro) {
    const kind = pendingIntro;
    pendingIntro = null;
    if (motionReduced()) return;
    runningIntro = { kind, start: performance.now() };
    board.classList.remove(...INTRO_CLASSES);
    board.style.setProperty('--since', '0ms');
    markIntroOrder(board, kind);
    void board.offsetWidth;                       // reinicia a animação
    board.classList.add('intro-' + kind);
    clearTimeout(introTimer);
    introTimer = setTimeout(stopIntro, animationMs(INTRO_MS[kind]));
    if (kind === 'open') {
      document.documentElement.classList.add('app-intro');
      setTimeout(() => document.documentElement.classList.remove('app-intro'), animationMs(INTRO_MS.open + 300));
    }
    return;
  }
  if (runningIntro) {
    markIntroOrder(board, runningIntro.kind);
    board.style.setProperty('--since', `${Math.round(performance.now() - runningIntro.start)}ms`);
  }
}

/** Para a animação de entrada (digitou antes de acabar, ou o tempo passou). */
function stopIntro() {
  clearTimeout(introTimer);
  runningIntro = null;
  $('#board').classList.remove(...INTRO_CLASSES);
}

/** Destaca o número de letras quando ele muda. */
function bumpLengthLabel() {
  if (motionReduced()) return;
  const label = document.querySelector('#modes .tam-chip .tam-tx');
  if (!label) return;
  label.classList.remove('len-bump');
  void label.offsetWidth;
  label.classList.add('len-bump');
}

/** Palavra inválida: a linha balança e fica vermelha por um instante; a tecla de enviar também. */
function playInvalidGuess() {
  const targets = [...document.querySelectorAll('#board .row.edit'), document.querySelector('#kb [data-k="Enter"]')].filter(Boolean);
  targets.forEach(el => { el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); });
  setTimeout(() => targets.forEach(el => el.classList.remove('bad')), 900);
}

/** Acertou a palavra: confete de casinhas coloridas saindo da linha vencedora. */
function celebrateWin() {
  if (motionReduced()) return;
  const row = document.querySelector('#board .row.win') || $('#board');   // várias palavras: do meio do tabuleiro
  const themed = shownThemeFx();
  if (themed && themed.celebrate) { themed.celebrate(row); return; }      // o tema da tela comemora do jeito dele (aparencia.js)
  const wrap = $('#wrap');
  if (!row || !wrap) return;
  const box = row.getBoundingClientRect(), base = wrap.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.left = `${box.left - base.left + box.width / 2}px`;
  layer.style.top = `${box.top - base.top + box.height / 2}px`;
  const colors = ['var(--ok)', 'var(--mid)', 'var(--ok)', 'var(--ink)'];
  for (let i = 0; i < 28; i++) {
    const piece = document.createElement('i');
    const angle = (Math.PI * 2 * i) / 28 + Math.random() * 0.4;
    const dist = 90 + Math.random() * 110;
    piece.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    piece.style.setProperty('--dy', `${Math.sin(angle) * dist * 0.7 - 40}px`);
    piece.style.setProperty('--r', `${Math.round(Math.random() * 540 - 270)}deg`);
    piece.style.setProperty('--d', `${Math.round(Math.random() * 120)}ms`);
    piece.style.background = colors[i % colors.length];
    layer.appendChild(piece);
  }
  wrap.appendChild(layer);
  setTimeout(() => layer.remove(), 1600);
}

/**
 * Troca de tema ou de claro/escuro: o visual novo se espalha num círculo a
 * partir de onde a pessoa tocou. Usa a View Transitions API do navegador;
 * onde ela não existe (ou com "Reduzir animações"), a troca é direta.
 */
function withThemeTransition(event, change) {
  if (motionReduced() || typeof document.startViewTransition !== 'function') { change(); return; }
  const x = event && event.clientX ? event.clientX : innerWidth / 2;
  const y = event && event.clientY ? event.clientY : innerHeight / 2;
  const root = document.documentElement.style;
  root.setProperty('--vt-x', `${x}px`);
  root.setProperty('--vt-y', `${y}px`);
  root.setProperty('--vt-r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`);
  document.startViewTransition(change);
}
