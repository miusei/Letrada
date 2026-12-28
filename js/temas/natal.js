// Efeito do tema Natal: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).

/** Uma rena de perfil, virada para a direita (galope). A da frente tem o nariz vermelho. */
const reindeerSvg = (x, y, lead) => `<g transform="translate(${x} ${y})">
  <ellipse cx="18" cy="24" rx="14" ry="6.5"/>
  <path d="M28 21 L35 12 L42 13 L41.5 16.5 L36 17 L31 25 Z"/>
  <path class="line" d="M35 12 L33 4 M33.6 6.6 L30 4 M35 12 L38.5 5 M37.4 7.6 L41 6 M8 27 L2 33 M12 28 L8.5 36 M24 28 L30 34 M28 27 L35 31 M5 21 L1 18"/>
  ${lead ? '<circle class="nose-glow" cx="42" cy="15" r="4"/><circle class="nose" cx="42" cy="15" r="1.9"/>' : ''}
</g>`;

/** Papai Noel no trenó, em silhueta, puxado por três renas. */
function sleighSvg() {
  return `<svg viewBox="0 0 214 66" aria-hidden="true">
  <path class="line thin" d="M60 37 L84 33 L126 29 L168 25"/>
  <path class="line" d="M2 52 Q0 61 10 61 L64 61 Q71 61 73 54 M18 52 L18 60 M52 52 L52 60"/>
  <path d="M4 34 Q6 52 20 52 L58 52 Q66 52 68 42 L60 42 Q56 46 48 44 L24 44 Q16 44 14 34 Z"/>
  <circle cx="22" cy="35" r="9"/><path d="M19 27 L22 23 L25 27 Z"/>
  <circle cx="40" cy="36" r="9"/><circle cx="42" cy="24" r="5"/>
  <path d="M37.5 22 Q39 13.5 47 14.5 Q44 17.5 46.5 21 Z"/><circle cx="48" cy="15" r="2"/>
  <path class="line" d="M45 33 L58 27"/>
  ${reindeerSvg(78, 12, false)}${reindeerSvg(120, 8, false)}${reindeerSvg(162, 4, true)}
</svg>`;
}

/**
 * Natal: lua com o trenó do Papai Noel (cruza o céu a cada ~40 s deixando um rastro
 * de brilho; parado, fica estacionado na frente da lua), flocos de neve em camadas,
 * pisca-pisca no alto e pinheiros nos cantos (telas largas).
 */
function christmasDecorHtml() {
  const flakes = Array.from({ length: 34 }, (_, i) => {
    const near = i % 3 === 0;              // um terço mais perto: maiores e mais rápidos
    return `<i class="flake" style="--x:${rand(0, 100)}%;--y:${rand(2, 96)}%;--s:${near ? rand(6, 10) : rand(3, 6)}px;--d:${near ? rand(9, 13) : rand(14, 22)}s;--dl:-${rand(0, 22)}s;--sw:${rand(10, 34, 0)}px;--o:${near ? rand(0.7, 0.95) : rand(0.35, 0.65)}"></i>`;
  }).join('');
  const colors = ['#e74c3c', '#f1c40f', '#2ecc71', '#5dade2'];
  const bulbs = Array.from({ length: 22 }, (_, i) => {
    const x = (i + 0.5) * (100 / 22);
    const sag = Math.sin(((i % 11) / 11) * Math.PI) * 7;         // o fio faz duas "barrigas" rasas, acima do topo do jogo
    return `<b style="--x:${x.toFixed(2)}%;--y:${(1 + sag).toFixed(1)}px;--c:${colors[i % colors.length]};--dl:${((i % 4) * 0.6).toFixed(1)}s"></b>`;
  }).join('');
  return `<span class="moon"></span><span class="sleigh"><span class="trail"></span>${sleighSvg()}</span>
    <div class="lights"><svg viewBox="0 0 100 16" preserveAspectRatio="none"><path d="M0 1 Q 25 17 50 1 T 100 1"/></svg>${bulbs}</div>
    ${flakes}<span class="tree tree-l"></span><span class="tree tree-r"></span>`;
}

/** Peças da comemoração: presentes de laço e flocos. */
const GIFT_COLORS = [['#c0392b', '#f6e3a1'], ['#2f7d4f', '#f3f0e6'], ['#2c6fa8', '#ffd76b']];
const giftSvg = i => {
  const [box, bow] = GIFT_COLORS[i % GIFT_COLORS.length];
  return `<svg viewBox="0 0 40 40"><path d="M5 17h30v20H5zM3 11h34v7H3z" fill="${box}"/><path d="M17 11h6v26h-6z" fill="${bow}"/><path d="M20 11C10 12 8 2 14 3c4 1 6 8 6 8s2-7 6-8c6-1 4 9-6 8z" fill="${bow}"/></svg>`;
};
const snowSvg = () => '<svg viewBox="-12 -12 24 24"><path d="M0-11V11M-9.5-5.5l19 11M-9.5 5.5l19-11M-3-9l3 3 3-3M-3 9l3-3 3 3" fill="none" stroke="#9cc9e8" stroke-width="2" stroke-linecap="round"/></svg>';

THEME_FX.natal = {
  ...THEME_FX.festa.create({
    win: [
      { svg: giftSvg, n: 14, move: 'cair', size: [30, 48] },
      { svg: snowSvg, n: 34, move: 'cair', size: [12, 24] },
    ],
    word: 'Boas festas', lines: ['milagre de Natal', 'presente adiantado', 'entrega no prazo', 'chegou na véspera'],
  }),
  start(layer) {
    layer.innerHTML = christmasDecorHtml();
  },
};
