// Efeito do tema Ano Novo 2028 (sempre escuro): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Diferente do Ano Novo 2026 (estrelas e fogos): bolhas de espumante subindo, confete prateado
// caindo e o "2028" grande se desenhando a traço dourado.

THEME_FX['anonovo-2028'] = {
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const bubbles = Array.from({ length: simple ? 14 : 28 }, () =>
      `<i class="fizz" style="--x:${rand(0, 100)}%;--y:${rand(10, 98)}%;--s:${rand(3, 9)}px;--d:${rand(6, 12)}s;--dl:-${rand(0, 12)}s;--sw:${rand(-14, 14, 0)}px"></i>`).join('');
    const confetti = Array.from({ length: simple ? 10 : 20 }, (_, i) =>
      `<b class="foil" style="--x:${rand(0, 100)}%;--y:${rand(2, 96)}%;--c:${i % 3 ? '#d7dde8' : '#e8c766'};--d:${rand(8, 14)}s;--dl:-${rand(0, 14)}s;--r:${rand(0, 360, 0)}deg"></b>`).join('');
    layer.innerHTML = `<svg class="year" viewBox="0 0 400 140" aria-hidden="true"><text x="200" y="112" text-anchor="middle" pathLength="1">2028</text></svg>${bubbles}${confetti}`;
  },
};
