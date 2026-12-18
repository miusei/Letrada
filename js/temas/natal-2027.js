// Efeito do tema Natal 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Diferente do Natal 2026 (neve, lua e trenó): bolas de Natal penduradas balançando, luzinhas
// douradas desfocadas ao fundo e a estrela guia com raios no alto.

const ORNAMENT_COLORS = ['#b3261e', '#d9a426', '#1f6f4a', '#c0c7d6', '#8e2a4a'];

THEME_FX['natal-2027'] = {
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    // bolas só nas margens, para não ficarem atrás dos botões do topo
    const ornaments = [[3, 90], [7.5, 150], [12, 70], [88, 120], [92.5, 80], [97, 160]].map(([x, h], i) =>
      `<span class="orn" style="--x:${x}%;--h:${h}px;--c:${ORNAMENT_COLORS[i % ORNAMENT_COLORS.length]};--d:${rand(3.5, 5.5)}s;--dl:-${rand(0, 4)}s"><i></i></span>`).join('');
    const lights = Array.from({ length: simple ? 10 : 20 }, () =>
      `<b class="bokeh" style="--x:${rand(0, 100)}%;--y:${rand(5, 95)}%;--s:${rand(10, 34, 0)}px;--d:${rand(3, 6)}s;--dl:-${rand(0, 6)}s"></b>`).join('');
    layer.innerHTML = `${lights}<span class="star"><i></i></span>${ornaments}`;
  },
};
