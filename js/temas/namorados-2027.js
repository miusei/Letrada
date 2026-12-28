// Efeito do tema Dia dos Namorados 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Corações de luz subindo em várias profundidades, com brilho suave (bokeh).

/** Peças da comemoração: corações que sobem, cartas e a flecha. */
const LOVE_COLORS = ['#e0436a', '#ff7f9d', '#c42b52', '#ffb0c0'];
const loveSvg = i => `<svg viewBox="0 0 24 24"><path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z" fill="${LOVE_COLORS[i % 4]}"/></svg>`;
const letterSvg = () => '<svg viewBox="0 0 48 34"><rect x="1" y="1" width="46" height="32" rx="3" fill="#fff5f0" stroke="#d98a9a" stroke-width="2"/><path d="M2 3l22 17L46 3" fill="none" stroke="#d98a9a" stroke-width="2"/><path d="M24 26c-5-4-7-6-7-9a3.5 3.5 0 0 1 7-1 3.5 3.5 0 0 1 7 1c0 3-2 5-7 9z" fill="#c42b52"/></svg>';
const arrowSvg = () => '<svg viewBox="0 0 120 40"><path d="M14 20h84" stroke="#a5673f" stroke-width="4"/><path d="M118 20c-12 9-17 11-22 11-6 0-9-6-6-11-3-5 0-11 6-11 5 0 10 2 22 11z" fill="#c42b52"/><path d="M2 8l16 12L2 32l6-12zM14 8l14 12-14 12 5-12z" fill="#ffb0c0"/></svg>';
/** Pé da tela: dois passarinhos no fio, com luzinhas. */
const LOVEBIRDS = '<span class="festa-pe"><svg viewBox="0 0 390 84"><path d="M0 40c100 42 290 42 390 0" fill="none" stroke="#a87a88" stroke-width="2"/><g fill="#ffc46b">' + [[40, 54], [90, 65], [136, 70], [254, 70], [300, 65], [350, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y + 7}" r="5"/>`).join('') + '</g><g id="lb"><path d="M190 70c-16 2-28-8-27-22 1-9 8-15 16-14 7 1 12 6 12 13z" fill="#d9486c"/><path d="M166 58l-18 12 20-3z" fill="#b2304f"/><circle cx="181" cy="42" r="2" fill="#fff"/><path d="M190 42l7 3-7 3z" fill="#f2a33c"/></g><g><path d="M202 70c16 2 28-8 27-22-1-9-8-15-16-14-7 1-12 6-12 13z" fill="#7a9bd4"/><path d="M226 58l18 12-20-3z" fill="#5577b5"/><circle cx="211" cy="42" r="2" fill="#fff"/><path d="M202 42l-7 3 7 3z" fill="#f2a33c"/></g><path d="M196 27c-9-7-12-10-12-15a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 5-3 8-12 15z" fill="#e0436a"/></svg></span>';

THEME_FX['namorados-2027'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: arrowSvg, n: 1, move: 'cruzar', size: [130, 130], band: [0.3, 0.4] },
      { svg: loveSvg, n: 34, move: 'subir', size: [18, 46], wait: 500 },
      { svg: letterSvg, n: 9, move: 'brotar', size: [40, 58], wait: 500 },
    ],
    word: 'Deu match!', lines: ['amor à primeira vista', 'almas gêmeas', 'valeu a paquera', 'antes que fosse tarde'],
  }),
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const hearts = Array.from({ length: simple ? 12 : 22 }, (_, i) => {
      const near = i % 4 === 0;
      return `<i class="heart${near ? ' near' : ''}" style="--x:${rand(0, 100)}%;--y:${rand(5, 95)}%;--s:${near ? rand(18, 28) : rand(8, 15)}px;--d:${near ? rand(12, 16) : rand(18, 28)}s;--dl:-${rand(0, 28)}s;--sw:${rand(-30, 30, 0)}px;--o:${near ? rand(0.5, 0.75) : rand(0.25, 0.45)}"></i>`;
    }).join('');
    layer.innerHTML = `${LOVEBIRDS}<span class="haze"></span>${hearts}`;
  },
};
