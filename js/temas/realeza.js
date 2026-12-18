// Efeito do tema Realeza (do dono): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Moldura de veludo vinho, arabescos de ouro nos cantos, a coroa ao fundo e pó de ouro no ar.

/** Arabesco de canto em ouro (desenhado uma vez; os outros cantos são o mesmo, espelhado). */
const royalCornerSvg = () => `<svg viewBox="0 0 120 120"><path pathLength="1" d="M4 116 V40 C4 18 18 4 40 4 H116"/>
  <path pathLength="1" d="M14 116 V46 C14 28 28 14 46 14 H116"/>
  <path pathLength="1" d="M24 60 C24 40 40 24 60 24 C52 34 50 44 54 54 C44 50 34 52 24 60 Z"/>
  <circle cx="30" cy="30" r="4"/><circle cx="62" cy="14" r="2.2"/><circle cx="14" cy="62" r="2.2"/></svg>`;

THEME_FX.realeza = {
  start(layer) {
    const dust = Array.from({ length: 26 }, () =>
      `<i class="dust" style="--x:${rand(0, 100)}%;--y:${rand(4, 96)}%;--s:${rand(1.5, 3.5)}px;--d:${rand(10, 18)}s;--dl:-${rand(0, 18)}s;--tw:${rand(2, 4.5)}s"></i>`).join('');
    const corners = ['tl', 'tr', 'bl', 'br'].map(c => `<span class="corner ${c}">${royalCornerSvg()}</span>`).join('');
    layer.innerHTML = `<span class="velvet"></span>
      <span class="crown"><svg viewBox="0 0 120 90"><path d="M10 78 L4 22 L34 46 L60 8 L86 46 L116 22 L110 78 Z"/><path d="M10 86 H110"/><circle cx="4" cy="20" r="4"/><circle cx="60" cy="6" r="5"/><circle cx="116" cy="20" r="4"/></svg></span>
      ${corners}${dust}`;
  },
};
