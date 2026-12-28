// Efeito do tema Natal 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Diferente do Natal 2026 (neve, lua e trenó): bolas de Natal penduradas balançando, luzinhas
// douradas desfocadas ao fundo e a estrela guia com raios no alto.

const ORNAMENT_COLORS = ['#b3261e', '#d9a426', '#1f6f4a', '#c0c7d6', '#8e2a4a'];

/** Peças da comemoração: a estrela guia acende e as bolas caem. */
const guideStarSvg = () => `<svg viewBox="-100 -100 200 200"><g fill="#f6cf5a">${[0, 45, 90, 135].map((a, i) => `<path d="M0-${i % 2 ? 62 : 98} 9 0 0 ${i % 2 ? 62 : 98}-9 0z" transform="rotate(${a})" opacity="${i % 2 ? 0.7 : 1}"/>`).join('')}</g><circle r="16" fill="#fff6d6"/></svg>`;
const baubleSvg = i => `<svg viewBox="0 0 40 46"><path d="M16 1h8v7h-8z" fill="#c9a227"/><circle cx="20" cy="26" r="18" fill="${ORNAMENT_COLORS[i % 5]}"/><path d="M4 22c10 7 22 7 32 0M4 30c10 7 22 7 32 0" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.5"/><ellipse cx="13" cy="17" rx="4" ry="6" fill="#fff" opacity=".55" transform="rotate(30 13 17)"/></svg>`;
/** Pé da tela: velas acesas entre ramos e presentes. */
const CANDLES = '<span class="festa-pe"><svg viewBox="0 0 390 84"><g fill="#1f6f4a">' + Array.from({ length: 20 }, (_, i) => `<path d="M${i * 20 - 4} 84c4-${16 + i * 7 % 12} 22-${18 + i * 5 % 12} 30 0z" opacity="${i % 2 ? 1 : 0.75}"/>`).join('') + '</g>' + [[128, 40], [195, 56], [262, 40]].map(([x, h]) => `<path d="M${x - 9} 80v-${h}h18v${h}z" fill="#fbf0dc"/><path d="M${x - 9} ${80 - h}c0 9 5 4 5 11s6 2 6-4 7 1 7-7z" fill="#e6d3b0"/><path d="M${x} ${78 - h}c-9-7-3-13 0-20 3 7 9 13 0 20z" fill="#ffb53d"/><path d="M${x} ${77 - h}c-4-4-1-6 0-10 1 4 4 6 0 10z" fill="#fff0b0"/>`).join('') + '<g fill="#b3261e"><circle cx="160" cy="75" r="6"/><circle cx="170" cy="79" r="5"/><circle cx="228" cy="76" r="6"/><circle cx="60" cy="76" r="5"/><circle cx="330" cy="76" r="5"/></g><g><path d="M12 52h40v32H12z" fill="#b3261e"/><path d="M28 52h8v32h-8z" fill="#f0cf6a"/><path d="M32 52c-14 0-14-13-6-12 5 1 6 12 6 12s1-11 6-12c8-1 8 12-6 12z" fill="#f0cf6a"/><path d="M340 58h36v26h-36z" fill="#2c5f8a"/><path d="M354 58h8v26h-8z" fill="#f4ead2"/></g></svg></span>';

THEME_FX['natal-2027'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: guideStarSvg, n: 1, move: 'raiar', size: [420, 420] },
      { svg: baubleSvg, n: 24, move: 'cair', size: [28, 50] },
    ],
    word: 'Noite feliz', lines: ['seguiu a estrela', 'brilhou na ceia', 'ho, ho, ho!', 'sobrou panetone'],
  }),
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    // bolas só nas margens, para não ficarem atrás dos botões do topo
    const ornaments = [[3, 90], [7.5, 150], [12, 70], [88, 120], [92.5, 80], [97, 160]].map(([x, h], i) =>
      `<span class="orn" style="--x:${x}%;--h:${h}px;--c:${ORNAMENT_COLORS[i % ORNAMENT_COLORS.length]};--d:${rand(3.5, 5.5)}s;--dl:-${rand(0, 4)}s"><i></i></span>`).join('');
    const lights = Array.from({ length: simple ? 10 : 20 }, () =>
      `<b class="bokeh" style="--x:${rand(0, 100)}%;--y:${rand(5, 95)}%;--s:${rand(10, 34, 0)}px;--d:${rand(3, 6)}s;--dl:-${rand(0, 6)}s"></b>`).join('');
    layer.innerHTML = `${CANDLES}${lights}<span class="star"><i></i></span>${ornaments}`;
  },
};
