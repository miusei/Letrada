// Efeito do tema Independência 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Fitas verde e amarela ondulando nas bordas e estrelas discretas brilhando no alto.

/** Peças da comemoração: fitas cruzando a tela e estrelas. */
const bannerSvg = i => `<svg viewBox="0 0 200 60"><path d="M0 20c50-30 90 30 200-6v22C90 72 50 12 0 42z" fill="${i % 2 ? '#f2c230' : '#1e8750'}"/></svg>`;
const starSvg = i => `<svg viewBox="-10 -10 20 20"><path d="M0-9.5 2.6-3l7 .5-5.4 4.5L6 9 0 5.2-6 9l1.8-7-5.4-4.5 7-.5z" fill="${['#f2c230', '#1e8750', '#2f6fb0'][i % 3]}"/></svg>`;

THEME_FX['independencia-2027'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: bannerSvg, n: 7, move: 'cruzar', size: [210, 300], band: [0.1, 0.85] },
      { svg: starSvg, n: 40, move: 'estourar', size: [14, 30], far: 230, from: [[0.5, 0.35], [0.5, 0.35]] },
    ],
    word: 'Viva!', lines: ['grito do Ipiranga', 'desfile impecável', 'marchou certinho', 'às margens do fim'],
  }),
  start(layer) {
    const stars = Array.from({ length: 22 }, () =>
      `<b class="star" style="--x:${rand(0, 100)}%;--y:${rand(2, 40)}%;--s:${rand(4, 9)}px;--d:${rand(3, 6)}s;--dl:-${rand(0, 6)}s"></b>`).join('');
    layer.innerHTML = `<span class="ribbon r1"></span><span class="ribbon r2"></span><span class="ribbon r3"></span>${stars}`;
  },
};
