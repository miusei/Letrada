// Efeito do tema Dia dos Namorados 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Corações de luz subindo em várias profundidades, com brilho suave (bokeh).

THEME_FX['namorados-2027'] = {
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const hearts = Array.from({ length: simple ? 12 : 22 }, (_, i) => {
      const near = i % 4 === 0;
      return `<i class="heart${near ? ' near' : ''}" style="--x:${rand(0, 100)}%;--y:${rand(5, 95)}%;--s:${near ? rand(18, 28) : rand(8, 15)}px;--d:${near ? rand(12, 16) : rand(18, 28)}s;--dl:-${rand(0, 28)}s;--sw:${rand(-30, 30, 0)}px;--o:${near ? rand(0.5, 0.75) : rand(0.25, 0.45)}"></i>`;
    }).join('');
    layer.innerHTML = `<span class="haze"></span>${hearts}`;
  },
};
