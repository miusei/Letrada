// Efeito do tema Neon (secreto): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Letreiros de neon na madrugada: tubos nas bordas, placas nas margens e o reflexo no chão molhado.
// Nada pisca rápido: o brilho "respira" devagar e uma placa falha de leve, de vez em quando.

THEME_FX.neon = {
  start(layer) {
    ensureFonts('Caveat');
    layer.innerHTML = `<span class="tube top"></span><span class="tube bottom"></span>
      <span class="sign open">ABERTO<small>24 h</small></span>
      <span class="sign word">palavras</span>
      <span class="sign heart">♥</span>
      <span class="puddle"></span>`;
  },
};
