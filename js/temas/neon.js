// Efeito do tema Neon (secreto): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Letreiros de neon na madrugada: tubos nas bordas, placas nas margens e o reflexo no chão molhado.
// Nada pisca rápido: o brilho "respira" devagar e uma placa falha de leve, de vez em quando.
// Em qualquer tela: tubos nas laterais, chuva fina com a cor dos letreiros, luzes passando por
// trás do vidro e o reflexo ondulando no chão. As placas grandes ficam nas telas largas.

/** Gotas de chuva: posição, atraso, duração e cor fixos (o mesmo cenário em toda visita). */
const NEON_RAIN = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  delay: -((i * 0.73) % 4).toFixed(2),
  dur: (1.6 + ((i * 7) % 10) / 10).toFixed(1),
  cyan: i % 3 === 0,
}));

THEME_FX.neon = {
  start(layer) {
    ensureFonts('Caveat');
    const rain = NEON_RAIN.map(d => `<i class="drop${d.cyan ? ' c' : ''}" style="--x:${d.x}%;--dl:${d.delay}s;--du:${d.dur}s"></i>`).join('');
    layer.innerHTML = `<span class="glow g1"></span><span class="glow g2"></span>${rain}
      <span class="tube rail left"></span><span class="tube rail right"></span>
      <span class="tube top"></span><span class="tube bottom"></span>
      <span class="sign open">ABERTO<small>24 h</small></span>
      <span class="sign word">palavras</span>
      <span class="sign heart">♥</span>
      <span class="puddle"></span>`;
  },
};
