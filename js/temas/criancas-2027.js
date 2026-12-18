// Efeito do tema Dia das Crianças 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Bolhas de sabão furta-cor subindo e, de vez em quando, um aviãozinho de papel cruzando a tela.

THEME_FX['criancas-2027'] = {
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const bubbles = Array.from({ length: simple ? 10 : 18 }, () =>
      `<i class="bubble" style="--x:${rand(0, 100)}%;--y:${rand(5, 95)}%;--s:${rand(14, 46, 0)}px;--d:${rand(12, 22)}s;--dl:-${rand(0, 22)}s;--sw:${rand(-40, 40, 0)}px"></i>`).join('');
    layer.innerHTML = `${bubbles}<span class="plane"><svg viewBox="0 0 64 40"><path d="M2 20 L62 2 L40 38 L30 24 Z"/><path d="M30 24 L62 2"/></svg></span>`;
  },
};
