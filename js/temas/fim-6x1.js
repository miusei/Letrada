// Efeito do tema "Fim da 6x1" (liberado para todos): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Comemora a escala 5x2, em vigor desde 16/12/2026 (Emenda Constitucional 141/2026).
// Um amanhecer de sábado: céu de aurora, sol nascendo, sementes de dente-de-leão soltas no ar e,
// nas telas largas, a semana em cartões em que o sábado vira de "trabalho" para "folga".
// Parado: a semana já mostra os dois dias de folga e as sementes ficam espalhadas.

const WEEK_DAYS = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'];

/** A semana em cartões: 5 de trabalho e 2 de folga (o sábado vira na entrada). */
function restWeekHtml() {
  const sun = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/></svg>';
  return `<div class="week">${WEEK_DAYS.map((d, i) => {
    const rest = i >= 5, flips = i === 5;
    return `<span class="day${rest ? ' rest' : ''}${flips ? ' flip' : ''}" style="--i:${i}">
      ${flips ? `<i class="face work"><b>${d}</b><small>trabalho</small></i>` : ''}
      <i class="face${rest ? ' off' : ' work'}"><b>${d}</b>${rest ? `${sun}<small>folga</small>` : '<small>trabalho</small>'}</i></span>`;
  }).join('')}</div>
  <em class="since">5x2<br>desde 16/12/2026</em>`;
}

/** Sol que nasce atrás da linha certa e sementes soltas. */
const sunriseSvg = () => `<svg viewBox="-100 -100 200 200">${Array.from({ length: 16 }, (_, i) => `<path d="M-7-46 0-98 7-46z" fill="${i % 2 ? '#ffb13d' : '#ff8f5a'}" transform="rotate(${i * 22.5})"/>`).join('')}<circle r="40" fill="#ffd05a"/></svg>`;
const seedSvg = () => '<svg viewBox="0 0 24 34"><path d="M12 32V14M12 14 3 5M12 14 7 2M12 14l5-12M12 14l9-9M12 14V1" fill="none" stroke="#c98a5e" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="32" r="1.8" fill="#8a5a3a"/></svg>';
/** Pé da tela: rede entre dois coqueiros. */
const HAMMOCK = '<span class="festa-pe"><svg viewBox="0 0 390 84"><path d="M0 84c60-26 130-26 195-14s130 12 195-6v20z" fill="#f2c48d"/><g fill="none" stroke="#9a6a45" stroke-width="7" stroke-linecap="round"><path d="M92 80c2-24 0-40-8-58M298 80c-2-24 0-40 8-58"/></g><g fill="#3f8f63"><path d="M84 22C70 8 54 10 46 22c14-4 26-2 38 2zM84 22C74 2 60-4 48 0c16 4 26 10 36 24zM84 22c4-16 16-24 30-20-12 4-22 10-30 22zM84 22c12-10 26-8 34 4-12-4-22-4-34-2z"/><path d="M306 22c14-14 30-12 38 0-14-4-26-2-38 2zM306 22c10-20 24-26 36-22-16 4-26 10-36 24zM306 22c-4-16-16-24-30-20 12 4 22 10 30 22zM306 22c-12-10-26-8-34 4 12-4 22-4 34-2z"/></g><path d="M91 42c50 40 158 40 208 0-40 52-168 52-208 0z" fill="#e8804f"/><path d="M150 62c20-10 62-10 88 0" fill="none" stroke="#7a4a7d" stroke-width="11" stroke-linecap="round"/><circle cx="142" cy="55" r="8" fill="#c98a5e"/><path d="M130 52c4-9 20-10 25-2z" fill="#f6d98a"/></svg></span>';

THEME_FX['fim-6x1'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: sunriseSvg, n: 1, move: 'raiar', size: [420, 420] },
      { svg: seedSvg, n: 30, move: 'subir', size: [20, 34] },
    ],
    word: 'Folga!', lines: ['saiu mais cedo', 'sextou com estilo', 'fim de semana garantido', 'bateu o ponto no fim'],
  }),
  start(layer) {
    ensureFonts('Caveat');
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const seeds = Array.from({ length: simple ? 9 : 18 }, () =>
      `<i class="seed" style="--x:${rand(0, 100)}%;--y:${rand(6, 92)}%;--s:${rand(14, 26, 0)}px;--d:${rand(18, 30)}s;--dl:-${rand(0, 30)}s;--sw:${rand(30, 90, 0)}px;--r:${rand(-30, 30, 0)}deg"></i>`).join('');
    layer.innerHTML = `${HAMMOCK}<span class="dawn"></span><span class="sun"></span><span class="mark">5×2</span>${seeds}${restWeekHtml()}`;
  },
};
