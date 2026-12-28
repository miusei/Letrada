// Efeito do tema Páscoa 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Ovos pintados nos cantos de baixo, florzinhas subindo devagar e um sol suave no alto.

const EGG_PATTERNS = [
  ['#f6b5c8', '#fff4d6', 'zig'], ['#b9e3d0', '#fff', 'dots'], ['#c9c2f2', '#ffe3a3', 'band'],
  ['#ffd59e', '#f6b5c8', 'dots'], ['#a9d8f5', '#fff4d6', 'zig'],
];

/** Peças da comemoração: pintinhos saindo do ovo e flores. */
const chickSvg = i => `<svg viewBox="0 0 44 48"><circle cx="22" cy="20" r="14" fill="#ffd95a"/><circle cx="17" cy="18" r="2" fill="#4a3a1a"/><circle cx="27" cy="18" r="2" fill="#4a3a1a"/><path d="M19 23h6l-3 5z" fill="#f08a3c"/><path d="M4 27l6 5 6-6 6 6 6-6 6 6 6-5c2 14-6 20-18 20S2 41 4 27z" fill="${EGG_PATTERNS[i % 5][0]}"/><path d="M7 38c10 4 20 4 30 0" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="3 3"/></svg>`;
const blossomSvg = i => `<svg viewBox="-10 -10 20 20"><g fill="${['#f6b5c8', '#c9c2f2', '#ffd59e', '#b9e3d0'][i % 4]}">${[0, 72, 144, 216, 288].map(a => `<circle cy="-5" r="4.2" transform="rotate(${a})"/>`).join('')}</g><circle r="2.6" fill="#f2b632"/></svg>`;

THEME_FX['pascoa-2027'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: chickSvg, n: 14, move: 'pular', size: [46, 64] },
      { svg: blossomSvg, n: 34, move: 'brotar', size: [16, 30] },
    ],
    word: 'Achou!', lines: ['ovo de ouro', 'faro de coelho', 'cesta cheia', 'estava bem escondido'],
  }),
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const eggs = [[2, 0, 1.1, -8], [9, 1, 0.8, 10], [5.5, 3, 0.65, -2], [91, 2, 1, 9], [97, 4, 0.75, -12]]
      .map(([x, k, s, r]) => {
        const [base, detail, kind] = EGG_PATTERNS[k];
        return `<span class="egg ${kind}" style="--x:${x}%;--s:${s};--r:${r}deg;--b:${base};--d2:${detail}"></span>`;
      }).join('');
    const flowers = Array.from({ length: simple ? 7 : 14 }, (_, i) =>
      `<i class="bloom" style="--x:${rand(0, 100)}%;--y:${rand(10, 95)}%;--s:${rand(8, 15)}px;--c:${['#f6b5c8', '#c9c2f2', '#ffd59e', '#b9e3d0'][i % 4]};--d:${rand(16, 26)}s;--dl:-${rand(0, 26)}s"></i>`).join('');
    layer.innerHTML = `<span class="sun"></span>${flowers}${eggs}`;
  },
};
