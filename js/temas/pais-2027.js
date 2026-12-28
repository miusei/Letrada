// Efeito do tema Dia dos Pais 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Pipas no céu, presas por linha, subindo e descendo com o vento; a rabiola balança.

/** Peças da comemoração: pipas ganhando o céu. */
const KITE_COLORS = [['#2a6f97', '#f4a261'], ['#e63946', '#fff1dc'], ['#2a9d8f', '#e9c46a'], ['#8e44ad', '#ffd166']];
const kiteSvg = i => {
  const [a, b] = KITE_COLORS[i % 4];
  return `<svg viewBox="0 0 40 80"><path d="M20 0l18 20H20z" fill="${a}"/><path d="M20 0L2 20h18z" fill="${b}"/><path d="M2 20h18v26z" fill="${a}"/><path d="M38 20H20v26z" fill="${b}"/><path d="M20 46c8 8-8 12 0 18s-4 10 0 16" fill="none" stroke="${a}" stroke-width="2"/><path d="M14 56l12 4M14 70l12-3" stroke="${b}" stroke-width="5"/></svg>`;
};
/** Pé da tela: pai e filho soltando pipa no morro. */
const KITE_HILL = '<span class="festa-pe"><svg viewBox="0 0 390 84"><path d="M0 84V66c70-24 150-26 220-12s120 14 170 2v28z" fill="#8cbf8a"/><path d="M0 84V76c90-18 200-10 390-4v12z" fill="#6fa873"/><g fill="#2f4a5c"><circle cx="150" cy="19" r="7"/><path d="M143 28h14l3 17-5 1v17h-4V48h-2v15h-4V46l-5-1z"/><circle cx="184" cy="33" r="5.5"/><path d="M178 40h12l2 12-4 1v11h-3V54h-2v10h-3V53l-4-1z"/></g><path d="M156 31l20 12M187 41l16-9" stroke="#2f4a5c" stroke-width="4" stroke-linecap="round"/><path d="M203 32C250 24 290 20 326 4" fill="none" stroke="#2f4a5c" stroke-opacity=".5"/><g transform="translate(320 -14) rotate(24) scale(.62)"><path d="M20 0l18 20-18 26L2 20z" fill="#e63946"/><path d="M20 0v46M2 20h36" stroke="#fff1dc" stroke-width="2.5"/></g></svg></span>';

THEME_FX['pais-2027'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: kiteSvg, n: 18, move: 'subir', size: [44, 80] },
    ],
    word: 'Nas alturas', lines: ['orgulho do pai', 'puxou a mim', 'é pavê ou pacumê?', 'no fio da linha'],
  }),
  start(layer) {
    const kites = [
      { x: 8, y: 16, s: 1.1, c1: '#2a6f97', c2: '#f4a261' }, { x: 88, y: 12, s: 0.9, c1: '#e63946', c2: '#f1faee' },
      { x: 76, y: 34, s: 0.7, c1: '#2a9d8f', c2: '#e9c46a' }, { x: 20, y: 40, s: 0.6, c1: '#8e44ad', c2: '#ffd166' },
    ];
    layer.innerHTML = `${KITE_HILL}<span class="sky"></span>${kites.map((k, i) => `<span class="kite" style="--x:${k.x}%;--y:${k.y}%;--s:${k.s};--c1:${k.c1};--c2:${k.c2};--d:${rand(4, 6)}s;--dl:-${i * 1.3}s">
      <i class="body"></i><i class="tail"></i><i class="line"></i></span>`).join('')}
      <span class="cloud c1"></span><span class="cloud c2"></span>`;
  },
};
