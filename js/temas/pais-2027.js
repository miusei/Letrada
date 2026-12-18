// Efeito do tema Dia dos Pais 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Pipas no céu, presas por linha, subindo e descendo com o vento; a rabiola balança.

THEME_FX['pais-2027'] = {
  start(layer) {
    const kites = [
      { x: 8, y: 16, s: 1.1, c1: '#2a6f97', c2: '#f4a261' }, { x: 88, y: 12, s: 0.9, c1: '#e63946', c2: '#f1faee' },
      { x: 76, y: 34, s: 0.7, c1: '#2a9d8f', c2: '#e9c46a' }, { x: 20, y: 40, s: 0.6, c1: '#8e44ad', c2: '#ffd166' },
    ];
    layer.innerHTML = `<span class="sky"></span>${kites.map((k, i) => `<span class="kite" style="--x:${k.x}%;--y:${k.y}%;--s:${k.s};--c1:${k.c1};--c2:${k.c2};--d:${rand(4, 6)}s;--dl:-${i * 1.3}s">
      <i class="body"></i><i class="tail"></i><i class="line"></i></span>`).join('')}
      <span class="cloud c1"></span><span class="cloud c2"></span>`;
  },
};
