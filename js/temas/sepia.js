// Efeito do tema Sépia (secreto): baixado só por quem usa o tema (veja THEME_FX em interface.js).
// Fotografia antiga: granulado, cantoneiras de álbum, poeirinhas e um risco de filme que passa devagar.

THEME_FX.sepia = {
  start(layer) {
    const dust = Array.from({ length: 14 }, () =>
      `<i class="mote" style="--x:${rand(0, 100)}%;--y:${rand(2, 98)}%;--s:${rand(1.5, 3.5)}px;--d:${rand(14, 24)}s;--dl:-${rand(0, 24)}s"></i>`).join('');
    layer.innerHTML = `<span class="grain"></span><span class="vignette"></span>
      ${['tl', 'tr', 'bl', 'br'].map(c => `<span class="pcorner ${c}"></span>`).join('')}
      ${dust}<span class="scratch"></span><span class="scratch s2"></span>`;
  },
};
