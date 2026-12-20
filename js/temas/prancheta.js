// Efeito do tema Prancheta (insígnia Beta tester): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Mesa de projeto: as linhas-guia se desenham, réguas nas bordas marcam onde está o dedo
// ou o mouse, e anotações a lápis aparecem nas margens. Depois a mesa continua viva: a régua T
// desliza devagar, os pontos de encaixe piscam, as réguas procuram sozinhas quando ninguém
// aponta, o braço do compasso gira, o esquadro balança e o lápis passeia pelas notas.
// Tudo só com transform e opacity. Parado, tudo já vem desenhado e quieto.
// Só da Prancheta: a nota de agradecimento leva o apelido de quem testou, o canto da mesa tem a
// legenda da prancha com o ID ("testado por #ID"), as letras digitadas saem a lápis e viram tinta
// ao enviar (css/temas/prancheta.css) e a vitória ganha o carimbo "Projeto aprovado" (tela.js).

/** Notas a lápis nas margens (só em telas largas, onde sobra espaço). */
const BLUEPRINT_NOTES = [
  { x: 2.2, y: 24, r: -4, text: 'rascunho nº 1 · β' },
  { x: 3, y: 36, r: 2, text: 'testar acentos ✓' },
  { x: 2, y: 48, r: -2, text: 'ideia: mais palavras?' },
  { x: 3.4, y: 72, r: 3, text: 'obrigado, testador! ♥', thanks: true },
];
const SIGN_CHECK_MS = 4000;      // a conta pode chegar depois do cenário: confere de tempos em tempos
const SIGN_CHECKS = 15;

/** Assina a prancha com a conta de quem joga (apelido na nota, ID na legenda). Devolve true se já assinou. */
function signBlueprint(layer) {
  const who = typeof profile !== 'undefined' && profile && profile.codigo ? profile : null;
  const thanks = layer.querySelector('.note.thanks');
  if (thanks) thanks.textContent = who && who.nome ? `obrigado, ${who.nome}! ♥` : 'obrigado, testador! ♥';
  const block = layer.querySelector('.titleblock');
  if (block) {
    block.querySelector('[data-tb-day]').textContent = `nº ${typeof todayNumber === 'function' ? todayNumber() : 1}`;
    block.querySelector('[data-tb-who]').textContent = who ? `#${who.codigo}` : 'β';
  }
  return !!who;
}

/** Linhas-guia, marcas de cruz e o arco do compasso (SVG do tamanho da tela). */
function blueprintSvg() {
  const lines = [
    'M0 18 H100', 'M0 64 H100', 'M12 0 V100', 'M88 0 V100', 'M0 100 L46 0',
  ].map((d, i) => `<path class="guide" pathLength="1" style="--dl:${(i * 0.35).toFixed(2)}s" d="${d}"/>`).join('');
  const marks = [[12, 18], [88, 18], [12, 64], [88, 64]]
    .map(([x, y], i) => `<path class="mark" style="--dl:${(1.6 + i * 0.15).toFixed(2)}s" d="M${x - 0.8} ${y} H${x + 0.8} M${x} ${y - 1.3} V${y + 1.3}"/>`).join('');
  return `<svg class="guides" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}${marks}</svg>`;
}

/** Números das réguas, refeitos quando a tela muda de tamanho. */
function rulerNumbers(layer) {
  const top = layer.querySelector('.ruler-x'), left = layer.querySelector('.ruler-y');
  const nums = (size, cls) => Array.from({ length: Math.floor(size / 80) }, (_, i) => `<small class="${cls}" style="--p:${(i + 1) * 80}px">${(i + 1) * 80}</small>`).join('');
  top.innerHTML = nums(innerWidth, 'nx');
  left.innerHTML = nums(innerHeight, 'ny');
}

THEME_FX.prancheta = {
  start(layer) {
    ensureFonts('Caveat', 'JetBrains Mono');
    const notes = BLUEPRINT_NOTES.map((n, i) =>
      `<span class="note${n.thanks ? ' thanks' : ''}" style="--x:${n.x}vw;--y:${n.y}%;--r:${n.r}deg;--dl:${(2.2 + i * 0.9).toFixed(1)}s">${n.text}</span>`).join('');
    layer.innerHTML = `${blueprintSvg()}
      <span class="tsquare"><i></i></span>
      <span class="compass"><svg viewBox="0 0 100 100"><circle pathLength="1" cx="50" cy="50" r="44"/><g class="arm"><path d="M50 50 L84 22"/><circle class="tip" cx="84" cy="22" r="2.2"/></g></svg><em>R 44</em></span>
      <span class="setsq"><svg viewBox="0 0 100 100"><path d="M6 94 L94 94 L6 6 Z"/><path class="cut" d="M24 80 L62 80 L24 42 Z"/></svg></span>
      ${notes}
      <span class="titleblock"><b>Letrada</b><span><small>prancha</small><em data-tb-day></em></span><span><small>testado por</small><em data-tb-who></em></span><span><small>escala</small><em>1:1</em></span></span>
      <span class="pencil"><svg viewBox="0 0 40 40"><path class="body" d="M8 32 L28 12 L34 18 L14 38 Z"/><path class="lead" d="M8 32 L6 40 L14 38"/><path class="cap" d="M28 12 L31 9 L37 15 L34 18"/></svg></span>
      <span class="ruler ruler-x"></span><span class="ruler ruler-y"></span>
      <span class="scan scan-x"></span><span class="scan scan-y"></span>
      <span class="cursor cursor-x"></span><span class="cursor cursor-y"></span>`;
    rulerNumbers(layer);
    let checks = 0;
    const signTimer = signBlueprint(layer) ? 0 : setInterval(() => {
      if (signBlueprint(layer) || ++checks >= SIGN_CHECKS) clearInterval(signTimer);
    }, SIGN_CHECK_MS);
    // as réguas acompanham o mouse ou o dedo, como num programa de desenho
    let frame = 0, px = 0, py = 0;
    const paint = () => {
      frame = 0;
      layer.style.setProperty('--px', `${px}px`);
      layer.style.setProperty('--py', `${py}px`);
      layer.classList.add('pointing');
    };
    const follow = e => {
      px = e.clientX; py = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const resize = () => rulerNumbers(layer);
    addEventListener('pointermove', follow, { passive: true });
    addEventListener('pointerdown', follow, { passive: true });
    addEventListener('resize', resize);
    return () => {
      clearInterval(signTimer);
      cancelAnimationFrame(frame);
      removeEventListener('pointermove', follow);
      removeEventListener('pointerdown', follow);
      removeEventListener('resize', resize);
    };
  },
};
