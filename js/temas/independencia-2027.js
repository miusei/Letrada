// Efeito do tema Independência 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Fitas verde e amarela ondulando nas bordas e estrelas discretas brilhando no alto.

THEME_FX['independencia-2027'] = {
  start(layer) {
    const stars = Array.from({ length: 22 }, () =>
      `<b class="star" style="--x:${rand(0, 100)}%;--y:${rand(2, 40)}%;--s:${rand(4, 9)}px;--d:${rand(3, 6)}s;--dl:-${rand(0, 6)}s"></b>`).join('');
    layer.innerHTML = `<span class="ribbon r1"></span><span class="ribbon r2"></span><span class="ribbon r3"></span>${stars}`;
  },
};
