// Efeito do tema Ano Novo: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).

/** Ano Novo: céu de estrelas que piscam devagar, fogos estourando e o ano que chega ao fundo. */
function newYearDecorHtml() {
  const stars = Array.from({ length: 46 }, () =>
    `<i class="star" style="--x:${rand(0, 100)}%;--y:${rand(0, 70)}%;--s:${rand(1.5, 3.2)}px;--d:${rand(2.8, 5.5)}s;--dl:-${rand(0, 5)}s"></i>`).join('');
  // nas bordas, para os fogos não ficarem atrás do tabuleiro
  const spots = [[8, 14, '#f6c945'], [92, 10, '#ff7aa8'], [6, 56, '#7fe3d0'], [94, 46, '#c6a8ff'], [50, 2, '#f6c945']];
  const bursts = spots.map(([x, y, c], n) => `<span class="burst" style="--x:${x}%;--y:${y}%;--c:${c};--dl:${(n * 1.3).toFixed(1)}s">${
    Array.from({ length: 14 }, (_, i) => `<i style="--a:${(i * 360 / 14).toFixed(1)}deg"></i>`).join('')}</span>`).join('');
  const now = new Date();
  const year = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();   // em dezembro, o ano que vem
  return `${stars}${bursts}<span class="year">${year}</span>`;
}

/** Rastro de um fogo de artifício. */
const FIREWORK_COLORS = ['#f6c945', '#ff7aa8', '#7fe3d0', '#c6a8ff', '#ffffff'];
const rocketSvg = i => `<svg viewBox="-10 -10 20 20"><path d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2z" fill="${FIREWORK_COLORS[(i % 5 + i) % 5]}"/></svg>`;

THEME_FX.anonovo = {
  ...THEME_FX.festa.create({
    win: [
      { svg: rocketSvg, n: 120, move: 'estourar', size: [13, 26], far: 165, from: [[0.22, 0.24], [0.78, 0.2], [0.5, 0.36], [0.16, 0.6], [0.84, 0.56]] },
    ],
    word: 'Feliz ano!', lines: ['começou com tudo', 'ano de sorte', 'promessa cumprida', 'no último segundo'],
  }),
  start(layer) {
    layer.innerHTML = newYearDecorHtml();
  },
};
