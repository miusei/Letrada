// Efeito do tema Ano Novo 2028 (sempre escuro): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Diferente do Ano Novo 2026 (estrelas e fogos): bolhas de espumante subindo, confete prateado
// caindo e o "2028" grande se desenhando a traço dourado.

/** Peças da comemoração: rolhas, bolhas de espumante e confete metálico. */
const corkSvg = () => '<svg viewBox="0 0 24 30"><path d="M4 3c5-3 11-3 16 0v9l-3 3v12c-3 3-7 3-10 0V15l-3-3z" fill="#d9a86a"/><path d="M4 12c5 3 11 3 16 0" stroke="#a87a42" fill="none" stroke-width="2"/></svg>';
const bubbleSvg = () => '<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.5" fill="#ffe9a8" fill-opacity=".28" stroke="#ffe08a" stroke-width="1.5"/><circle cx="7" cy="7" r="2" fill="#fff"/></svg>';
const foilSvg = i => `<svg viewBox="0 0 10 22"><rect width="8" height="20" fill="${['#e8c766', '#d7dde8', '#fff3c4'][i % 3]}"/></svg>`;
/** Pé da tela: duas taças num brinde. */
const TOAST_GLASSES = '<span class="festa-pe"><svg viewBox="0 0 390 84"><g stroke="#d9c48a" stroke-width="2" fill="none">' + [[165, 14], [225, -14]].map(([x, r]) => `<g transform="rotate(${r} ${x} 80)"><path d="M${x - 11} 6c-3 26 0 38 11 42 11-4 14-16 11-42z" fill="#d9c48a" fill-opacity=".12"/><path d="M${x - 11.5} 17c-1 18 2 27 11.5 31 9.5-4 12.5-13 11.5-31z" fill="#f2c94c" stroke="none"/><path d="M${x} 48v28M${x - 13} 78h26"/><g fill="#fff6d0" stroke="none"><circle cx="${x - 3}" cy="38" r="1.8"/><circle cx="${x + 4}" cy="30" r="1.5"/><circle cx="${x - 1}" cy="23" r="1.3"/></g></g>`).join('') + '</g><g stroke="#ffe08a" stroke-width="2.5" stroke-linecap="round"><path d="M195 0v-9M184 2l-6-7M206 2l6-7"/></g></svg></span>';

THEME_FX['anonovo-2028'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: corkSvg, n: 5, move: 'pular', size: [26, 34], lane: [0.4, 0.6] },
      { svg: bubbleSvg, n: 46, move: 'subir', size: [10, 30], wait: 300 },
      { svg: foilSvg, n: 40, move: 'cair', size: [10, 18], wait: 500 },
    ],
    word: 'Tim-tim!', lines: ['estourou a rolha', 'safra especial', 'brinde merecido', 'no apagar das luzes'],
  }),
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const bubbles = Array.from({ length: simple ? 14 : 28 }, () =>
      `<i class="fizz" style="--x:${rand(0, 100)}%;--y:${rand(10, 98)}%;--s:${rand(3, 9)}px;--d:${rand(6, 12)}s;--dl:-${rand(0, 12)}s;--sw:${rand(-14, 14, 0)}px"></i>`).join('');
    const confetti = Array.from({ length: simple ? 10 : 20 }, (_, i) =>
      `<b class="foil" style="--x:${rand(0, 100)}%;--y:${rand(2, 96)}%;--c:${i % 3 ? '#d7dde8' : '#e8c766'};--d:${rand(8, 14)}s;--dl:-${rand(0, 14)}s;--r:${rand(0, 360, 0)}deg"></b>`).join('');
    layer.innerHTML = `${TOAST_GLASSES}<svg class="year" viewBox="0 0 400 140" aria-hidden="true"><text x="200" y="112" text-anchor="middle" pathLength="1">2028</text></svg>${bubbles}${confetti}`;
  },
};
