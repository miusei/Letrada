// Efeito do tema Dourado (insígnia Apoiador): baixado só por quem usa o tema (veja THEME_FX em interface.js).
// Folhas de ouro flutuando devagar ao fundo; as casas certas ganham um brilho que passa (só CSS).

THEME_FX.dourado = {
  start(layer) {
    layer.innerHTML = Array.from({ length: 18 }, (_, i) => {
      const big = i % 4 === 0;
      return `<i class="leaf" style="--x:${rand(0, 100)}%;--y:${rand(4, 94)}%;--s:${big ? rand(16, 24) : rand(9, 14)}px;--d:${rand(16, 28)}s;--dl:-${rand(0, 28)}s;--r:${rand(0, 360, 0)}deg;--o:${big ? rand(0.55, 0.8) : rand(0.3, 0.55)}"></i>`;
    }).join('') + '<span class="glow"></span>';
  },
};
