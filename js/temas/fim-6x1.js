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

THEME_FX['fim-6x1'] = {
  start(layer) {
    ensureFonts('Caveat');
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const seeds = Array.from({ length: simple ? 9 : 18 }, () =>
      `<i class="seed" style="--x:${rand(0, 100)}%;--y:${rand(6, 92)}%;--s:${rand(14, 26, 0)}px;--d:${rand(18, 30)}s;--dl:-${rand(0, 30)}s;--sw:${rand(30, 90, 0)}px;--r:${rand(-30, 30, 0)}deg"></i>`).join('');
    layer.innerHTML = `<span class="dawn"></span><span class="sun"></span><span class="mark">5×2</span>${seeds}${restWeekHtml()}`;
  },
};
