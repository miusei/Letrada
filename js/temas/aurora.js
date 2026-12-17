// Efeito do tema Aurora: baixado só por quem usa o tema (veja THEME_FX em interface.js).
// Cortinas de aurora boreal ondulando no alto do céu, com estrelas por trás.

THEME_FX.aurora = {
  start(layer) {
    const stars = Array.from({ length: 30 }, () =>
      `<i class="star" style="--x:${rand(0, 100)}%;--y:${rand(0, 55)}%;--s:${rand(1.2, 2.6)}px;--d:${rand(3, 6)}s;--dl:-${rand(0, 6)}s"></i>`).join('');
    const ribbons = [
      { y: -6, h: 42, d: 22, c1: '#3fe0b8', c2: '#7f6fd0' },
      { y: 2, h: 34, d: 28, c1: '#9d7bff', c2: '#38c3d6' },
      { y: -2, h: 26, d: 18, c1: '#5cf2a6', c2: '#c38bff' },
    ].map((r, i) => `<span class="ribbon r${i}" style="--y:${r.y}%;--h:${r.h}%;--d:${r.d}s;--c1:${r.c1};--c2:${r.c2}"></span>`).join('');
    layer.innerHTML = `${stars}${ribbons}`;
  },
};
