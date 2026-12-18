// Efeito do tema Equipe (moderação): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Malha de hexágonos prateados, o escudo da moderação ao fundo e um radar que vigia o canto.

THEME_FX.equipe = {
  start(layer) {
    const pings = [[22, 30], [64, 58], [40, 72]].map(([x, y], i) =>
      `<i class="ping" style="--x:${x}%;--y:${y}%;--dl:${(i * 1.4).toFixed(1)}s"></i>`).join('');
    layer.innerHTML = `<span class="hexes"></span>
      <span class="shield"><svg viewBox="0 0 100 120"><path d="M50 4 L92 20 V58 C92 88 70 106 50 116 C30 106 8 88 8 58 V20 Z"/><path class="in" d="M50 18 L80 30 V58 C80 80 64 94 50 101 C36 94 20 80 20 58 V30 Z"/></svg></span>
      <span class="radar"><span class="sweep"></span>${pings}</span>`;
  },
};
