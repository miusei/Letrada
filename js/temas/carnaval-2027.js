// Efeito do tema Carnaval 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Serpentinas penduradas no alto, confete caindo girando e lantejoulas que piscam devagar.

const CARNIVAL_COLORS = ['#ff4fa3', '#ffd23f', '#2ec4b6', '#7b5cff', '#ff7a3d', '#3ddc84'];

THEME_FX['carnaval-2027'] = {
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const confetti = Array.from({ length: simple ? 18 : 34 }, (_, i) =>
      `<i class="conf${i % 3 ? '' : ' round'}" style="--x:${rand(0, 100)}%;--y:${rand(2, 96)}%;--c:${CARNIVAL_COLORS[i % CARNIVAL_COLORS.length]};--d:${rand(7, 13)}s;--dl:-${rand(0, 13)}s;--r:${rand(0, 360, 0)}deg;--sw:${rand(-40, 40, 0)}px"></i>`).join('');
    const streamers = [6, 22, 41, 63, 81, 95].map((x, i) =>
      `<span class="streamer" style="--x:${x}%;--c:${CARNIVAL_COLORS[i]};--h:${rand(70, 150, 0)}px;--d:${rand(3.5, 5.5)}s;--dl:-${rand(0, 4)}s"></span>`).join('');
    const sequins = Array.from({ length: simple ? 8 : 16 }, () =>
      `<b class="sequin" style="--x:${rand(0, 100)}%;--y:${rand(5, 95)}%;--d:${rand(2.5, 5)}s;--dl:-${rand(0, 5)}s"></b>`).join('');
    layer.innerHTML = `<span class="glow"></span>${streamers}${sequins}${confetti}`;
  },
};
