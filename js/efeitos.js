/**
 * Letrada — efeitos secretos.
 *
 * Algumas palavras secretas (ver SECRETS em jogo.js) ligam um modo
 * temporário que muda a jogabilidade, e outras liberam um tema para sempre.
 *
 * Modos temporários (só nos modos livres: nunca na Palavra do dia, em
 * torneios ou com outra pessoa):
 *   CAOS     as teclas do teclado trocam de lugar a cada palpite
 *   GLITCH   casas de palpites antigos "perdem o sinal" por uns segundos,
 *            e o tabuleiro treme ao enviar
 *   ESPELHO  o tabuleiro fica de trás para frente (escreve-se da direita)
 *   NEBLINA  só o último palpite fica visível; o resto, de memória
 * O modo some ao começar outra partida, trocar de modo ou recarregar a
 * página. A partida jogada com um efeito não entra nas estatísticas nem
 * nas conquistas normais (como as personalizadas).
 *
 * Temas secretos: NEON e SEPIA liberam um visual para sempre neste
 * aparelho (e na nuvem, para quem tem conta, dentro de 'secrets').
 *
 * Acessibilidade: nada pisca rápido; com "Reduzir animações", o GLITCH
 * só esconde a cor, sem tremer.
 *
 * Depende de: util.js, jogo.js (game, secrets), interface.js (render, toast)
 */

const SECRET_MODES = {
  caos: { name: 'CAOS', desc: 'as teclas trocam de lugar a cada palpite' },
  glitch: { name: 'GLITCH', desc: 'o tabuleiro está com defeito' },
  espelho: { name: 'ESPELHO', desc: 'o tabuleiro está de trás para frente' },
  neblina: { name: 'NEBLINA', desc: 'só o último palpite fica visível' },
};
const SECRET_LOOKS = { neon: 'Neon', sepia: 'Sépia' };
const GLITCH_EVERY_MS = 5200;
const GLITCH_HOLD_MS = 2600;

let secretMode = null;        // efeito ligado agora (não é guardado: recarregar desliga)
let glitchTimer = null;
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
  renderFxChip();
  render();
  toast(`${SECRET_MODES[id].name} ativado: ${SECRET_MODES[id].desc}`, 2800);
}

/** Desliga o modo secreto (nova partida, troca de modo). */
function stopSecretMode(silent = false) {
  if (!secretMode) return;
  clearInterval(glitchTimer);
  glitchTimer = null;
  secretMode = null;
  chaosRows = null;
  delete document.documentElement.dataset.fx;
  renderFxChip();
  if (!silent) render();
}

/** Selo discreto mostrando que um efeito está ligado (para ninguém achar que o jogo quebrou). */
function renderFxChip() {
  const chip = $('#fx');
  if (!chip) return;
  chip.hidden = !secretMode;
  chip.textContent = secretMode ? `⚠ ${SECRET_MODES[secretMode].name} ativo` : '';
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

/** GLITCH: de tempos em tempos, uma casa já jogada perde a cor por uns segundos. */
function glitchTick() {
  if (secretMode !== 'glitch' || !game || game.over) return;
  const tiles = document.querySelectorAll('#board .tile.c, #board .tile.p, #board .tile.a');
  if (!tiles.length) return;
  const tile = tiles[Math.floor(Math.random() * tiles.length)];
  tile.classList.add('glitch');
  setTimeout(() => tile.classList.remove('glitch'), GLITCH_HOLD_MS);
}

/** Libera um tema secreto para sempre e oferece usar na hora. */
function unlockSecretLook(id) {
  const first = !secrets.unlocked.includes(id);
  if (first) { secrets.unlocked.push(id); store.set('secrets', secrets); }
  toast(first ? `Tema ${SECRET_LOOKS[id]} liberado! Veja em Configurações → Aparência` : `O tema ${SECRET_LOOKS[id]} já é seu`, 3200);
}
