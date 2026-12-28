// Efeito do tema Festa Junina 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Noite de arraial: varais de bandeirinhas balançando no alto (telas largas), fogueira acesa e faíscas subindo.

/** As chamas da fogueira, de trás para a frente: largura, altura, desvio do meio e cores. */
const FLAMES = [[54, 62, 0, '#ff7a2a', '#d8341c'], [30, 44, -17, '#ff9a3c', '#e2501f'], [28, 40, 18, '#ff9a3c', '#e2501f'], [28, 38, 1, '#ffe08a', '#ffb03a']];
const FLAG_COLORS = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#8e44ad', '#3a86ff', '#ff6b9a'];

/** Peças da comemoração: pipoca estourando e bandeirinhas. */
const popcornSvg = i => `<svg viewBox="0 0 30 30"><g fill="#fff4d8"><circle cx="10" cy="11" r="7"/><circle cx="20" cy="10" r="7.5"/><circle cx="21" cy="20" r="7"/><circle cx="10" cy="20" r="7"/></g><path d="M12 15c2-3 6-3 7 0 0 3-6 4-7 0z" fill="${i % 2 ? '#f0b44a' : '#d98a2b'}"/><path d="M7 9c1-3 4-4 6-3M18 7c2-2 5-1 6 1" fill="none" stroke="#e6cf9c" stroke-width="1.5"/></svg>`;
const flagSvg = i => `<svg viewBox="0 0 24 30"><path d="M1 0h22v29L12 21 1 29z" fill="${FLAG_COLORS[i % 7]}"/></svg>`;

THEME_FX['junina-2027'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: popcornSvg, n: 46, move: 'pular', size: [22, 40], lane: [0.25, 0.75] },
      { svg: flagSvg, n: 26, move: 'cair', size: [16, 28] },
    ],
    word: 'Anarriê!', lines: ['noivo da quadrilha', 'é verdade!', 'olha a chuva: é mentira', 'pulou a fogueira'],
  }),
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const flags = n => Array.from({ length: n }, (_, i) =>
      `<i style="--c:${FLAG_COLORS[(i * 3) % FLAG_COLORS.length]};--dl:-${rand(0, 3)}s"></i>`).join('');
    const sparks = Array.from({ length: simple ? 10 : 20 }, () =>
      `<b class="spark" style="--x:${rand(35, 65)}%;--y:${rand(55, 95)}%;--d:${rand(2.5, 4.5)}s;--dl:-${rand(0, 4.5)}s;--sw:${rand(-60, 60, 0)}px"></b>`).join('');
    const flames = FLAMES.map(([w, h, mx, c1, c2], i) =>
      `<i style="--w:${w}px;--h:${h}px;--mx:${mx}px;--c1:${c1};--c2:${c2};--d:${rand(0.7, 1.3)}s;--dl:-${i * 0.3}s"></i>`).join('');
    layer.innerHTML = `<span class="stars"></span>
      <span class="garland g1">${flags(9)}</span><span class="garland g2">${flags(9)}</span>
      <span class="fire"></span><span class="bonfire">${flames}<b></b><b></b></span>${sparks}`;
  },
};
