// Efeito do tema Carnaval 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Serpentinas penduradas no alto, confete caindo girando e lantejoulas que piscam devagar.

const CARNIVAL_COLORS = ['#ff4fa3', '#ffd23f', '#2ec4b6', '#7b5cff', '#ff7a3d', '#3ddc84'];

/** Peças da comemoração: serpentinas, máscaras e confete. */
const streamerSvg = i => `<svg viewBox="0 0 40 40"><path d="M6 38c-6-10 14-10 8-19S28 10 22 1" fill="none" stroke="${CARNIVAL_COLORS[i % 6]}" stroke-width="5" stroke-linecap="round"/></svg>`;
const maskSvg = i => `<svg viewBox="0 0 60 44"><path d="M30 14c-8-6-22-6-28-1 0 14 6 24 15 24 7 0 9-7 13-7s6 7 13 7c9 0 15-10 15-24-6-5-20-5-28 1zM11 20c4-3 10-2 13 3-4 3-10 2-13-3zm38 0c-4-3-10-2-13 3 4 3 10 2 13-3z" fill="${CARNIVAL_COLORS[i % 6]}" fill-rule="evenodd"/><path d="M30 14C26 4 30 0 30 0s4 4 0 14zM30 14C20 8 20 1 20 1s8 3 10 13zM30 14c10-6 10-13 10-13s-8 3-10 13z" fill="${CARNIVAL_COLORS[(i + 2) % 6]}"/></svg>`;
const confettiSvg = i => `<svg viewBox="0 0 10 10">${i % 2 ? '<circle cx="5" cy="5" r="4"' : '<rect width="9" height="6"'} fill="${CARNIVAL_COLORS[i % 6]}"/></svg>`;
/** Pé da tela: a bateria (surdo, pandeiro, tamborim). */
const DRUMS = '<span class="festa-pe"><svg viewBox="0 0 390 84"><g transform="translate(150 6)"><path d="M0 14v52c0 18 90 18 90 0V14z" fill="#7b5cff"/><path d="M0 26v9c0 18 90 18 90 0v-9c0 18-90 18-90 0zM0 55v9c0 18 90 18 90 0v-9c0 18-90 18-90 0z" fill="#ffd23f"/><ellipse cx="45" cy="14" rx="45" ry="12" fill="#fff6e6" stroke="#ff4fa3" stroke-width="4"/></g><g transform="translate(290 46) rotate(-14)"><circle r="29" fill="#fff6e6" stroke="#2ec4b6" stroke-width="9"/><g fill="#ffd23f" stroke="#b8860b"><circle cx="0" cy="-29" r="5"/><circle cx="28" cy="-8" r="5"/><circle cx="17" cy="24" r="5"/><circle cx="-17" cy="24" r="5"/><circle cx="-28" cy="-8" r="5"/></g></g><g transform="translate(92 54) rotate(12)"><path d="M-22-6v12c0 9 44 9 44 0V-6z" fill="#ff7a3d"/><ellipse cy="-6" rx="22" ry="7" fill="#fff6e6" stroke="#d1552a" stroke-width="2.5"/></g><path d="M120 12l40 16M58 26l30 20" stroke="#c98a4a" stroke-width="4" stroke-linecap="round"/></svg></span>';

THEME_FX['carnaval-2027'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: streamerSvg, n: 26, move: 'pular', size: [34, 62] },
      { svg: maskSvg, n: 7, move: 'brotar', size: [48, 74] },
      { svg: confettiSvg, n: 46, move: 'cair', size: [8, 14] },
    ],
    word: 'Nota 10!', lines: ['campeão na avenida', 'abre-alas', 'bateria no ponto', 'na dispersão'],
  }),
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const confetti = Array.from({ length: simple ? 18 : 34 }, (_, i) =>
      `<i class="conf${i % 3 ? '' : ' round'}" style="--x:${rand(0, 100)}%;--y:${rand(2, 96)}%;--c:${CARNIVAL_COLORS[i % CARNIVAL_COLORS.length]};--d:${rand(7, 13)}s;--dl:-${rand(0, 13)}s;--r:${rand(0, 360, 0)}deg;--sw:${rand(-40, 40, 0)}px"></i>`).join('');
    const streamers = [6, 22, 41, 63, 81, 95].map((x, i) =>
      `<span class="streamer" style="--x:${x}%;--c:${CARNIVAL_COLORS[i]};--h:${rand(70, 150, 0)}px;--d:${rand(3.5, 5.5)}s;--dl:-${rand(0, 4)}s"></span>`).join('');
    const sequins = Array.from({ length: simple ? 8 : 16 }, () =>
      `<b class="sequin" style="--x:${rand(0, 100)}%;--y:${rand(5, 95)}%;--d:${rand(2.5, 5)}s;--dl:-${rand(0, 5)}s"></b>`).join('');
    layer.innerHTML = `${DRUMS}<span class="glow"></span>${streamers}${sequins}${confetti}`;
  },
};
