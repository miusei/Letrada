// Efeito do tema Festa Junina 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Noite de arraial: varais de bandeirinhas balançando no alto, fogueira com brilho e faíscas subindo.

const FLAG_COLORS = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#8e44ad', '#3a86ff', '#ff6b9a'];

THEME_FX['junina-2027'] = {
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const flags = n => Array.from({ length: n }, (_, i) =>
      `<i style="--c:${FLAG_COLORS[(i * 3) % FLAG_COLORS.length]};--dl:-${rand(0, 3)}s"></i>`).join('');
    const sparks = Array.from({ length: simple ? 10 : 20 }, () =>
      `<b class="spark" style="--x:${rand(35, 65)}%;--y:${rand(55, 95)}%;--d:${rand(2.5, 4.5)}s;--dl:-${rand(0, 4.5)}s;--sw:${rand(-60, 60, 0)}px"></b>`).join('');
    layer.innerHTML = `<span class="stars"></span>
      <span class="garland g1">${flags(9)}</span><span class="garland g2">${flags(9)}</span>
      <span class="fire"></span>${sparks}`;
  },
};
