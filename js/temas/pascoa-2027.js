// Efeito do tema Páscoa 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Ovos pintados nos cantos de baixo, florzinhas subindo devagar e um sol suave no alto.

const EGG_PATTERNS = [
  ['#f6b5c8', '#fff4d6', 'zig'], ['#b9e3d0', '#fff', 'dots'], ['#c9c2f2', '#ffe3a3', 'band'],
  ['#ffd59e', '#f6b5c8', 'dots'], ['#a9d8f5', '#fff4d6', 'zig'],
];

THEME_FX['pascoa-2027'] = {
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
