// Efeito do tema Dia das Mães 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Pétalas caindo devagar e, nas telas largas, um "obrigado, mãe ♥" que aparece como se fosse escrito.

THEME_FX['maes-2027'] = {
  start(layer) {
    ensureFonts('Caveat');
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const petals = Array.from({ length: simple ? 12 : 24 }, (_, i) =>
      `<i class="petal" style="--x:${rand(0, 100)}%;--y:${rand(3, 95)}%;--s:${rand(9, 17)}px;--c:${['#f4a6bd', '#f8c8d4', '#e98aa8', '#fbe0e6'][i % 4]};--d:${rand(11, 19)}s;--dl:-${rand(0, 19)}s;--r:${rand(0, 360, 0)}deg;--sw:${rand(-50, 50, 0)}px"></i>`).join('');
    layer.innerHTML = `<span class="blush"></span>${petals}<em class="note">obrigado, mãe ♥</em>`;
  },
};
