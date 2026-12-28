// Efeito do tema Dia das Mães 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Pétalas caindo devagar e, nas telas largas, um "obrigado, mãe ♥" que aparece como se fosse escrito.

/** Peças da comemoração: flores que abrem e pétalas. */
const FLOWER_COLORS = ['#e98aa8', '#f4a6bd', '#d9688c', '#f7c1a8', '#c79be0'];
const flowerSvg = i => `<svg viewBox="-20 -20 40 40"><g fill="${FLOWER_COLORS[i % 5]}">${Array.from({ length: 8 }, (_, k) => `<ellipse cy="-11" rx="5" ry="9" transform="rotate(${k * 45})"/>`).join('')}</g><circle r="5.5" fill="#f6cf6b"/></svg>`;
const petalSvg = i => `<svg viewBox="0 0 20 20"><path d="M10 0c9 6 9 14 0 20C1 14 1 6 10 0z" fill="${FLOWER_COLORS[i % 5]}"/></svg>`;
/** Pé da tela: um canteiro de tulipas e margaridas. */
const flowerBed = () => `<span class="festa-pe"><svg viewBox="0 0 390 84"><path d="M0 84c80-18 310-18 390 0z" fill="#7fb58a"/>${Array.from({ length: 17 }, (_, i) => {
  const x = 14 + i * 22.6, h = 32 + (i * 37 % 26), top = 82 - h, c = FLOWER_COLORS[i * 2 % 5];
  const head = i % 3 ? `<path d="M-8-4c0-8 3-10 3-10l5 5 5-5s3 2 3 10c0 9-16 9-16 0z" fill="${c}"/>`
    : `<g fill="${c}">${[0, 60, 120, 180, 240, 300].map(a => `<ellipse cy="-6" rx="3.4" ry="5.5" transform="rotate(${a})"/>`).join('')}</g><circle r="3.4" fill="#f6cf6b"/>`;
  return `<path d="M${x} 84V${top + 4}M${x} ${top + h * 0.6}c6-2 8-8 9-12" fill="none" stroke="#5f9a6c" stroke-width="2.5"/><g transform="translate(${x} ${top})">${head}</g>`;
}).join('')}</svg></span>`;

THEME_FX['maes-2027'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: flowerSvg, n: 26, move: 'brotar', size: [44, 84] },
      { svg: petalSvg, n: 26, move: 'cair', size: [12, 20] },
    ],
    word: 'Orgulho!', lines: ['puxou à mãe', 'eu sabia que dava', 'leva um casaquinho', 'mãe sempre soube'],
  }),
  start(layer) {
    ensureFonts('Caveat');
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const petals = Array.from({ length: simple ? 12 : 24 }, (_, i) =>
      `<i class="petal" style="--x:${rand(0, 100)}%;--y:${rand(3, 95)}%;--s:${rand(9, 17)}px;--c:${['#f4a6bd', '#f8c8d4', '#e98aa8', '#fbe0e6'][i % 4]};--d:${rand(11, 19)}s;--dl:-${rand(0, 19)}s;--r:${rand(0, 360, 0)}deg;--sw:${rand(-50, 50, 0)}px"></i>`).join('');
    layer.innerHTML = `${flowerBed()}<span class="blush"></span>${petals}<em class="note">obrigado, mãe ♥</em>`;
  },
};
