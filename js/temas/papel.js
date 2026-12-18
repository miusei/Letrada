// Efeito do tema Papel e tinta: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Discreto, por ser o tema padrão: fibras do papel, manchas de nanquim que se espalham
// nas margens e, de vez em quando, uma gota que escorre da pena.

THEME_FX.papel = {
  start(layer) {
    const blots = [[4, 18, 1.1, 0], [93, 12, 0.8, 0.6], [6, 78, 0.9, 1.2], [95, 70, 1.2, 1.8]]
      .map(([x, y, s, dl], i) => `<span class="blot b${i % 2}" style="--x:${x}%;--y:${y}%;--s:${s};--dl:${dl}s;--r:${rand(0, 360, 0)}deg"></span>`).join('');
    const specks = Array.from({ length: 10 }, () =>
      `<i class="speck" style="--x:${rand(1, 99)}%;--y:${rand(3, 97)}%;--s:${rand(2, 4.5)}px"></i>`).join('');
    layer.innerHTML = `<span class="grain"></span>${blots}${specks}<span class="drop"></span>`;
  },
};
