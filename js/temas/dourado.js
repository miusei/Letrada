// Efeito do tema Dourado (insígnia Apoiador): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Salão de gala: feixes de luz descendo do alto, folhas de ouro em três profundidades que pegam a luz,
// cantoneiras art déco que se desenham, o medalhão de Apoiador com o agradecimento escrito à mão
// e faíscas de ouro que seguem o mouse ou o dedo. Parado: tudo desenhado, sem as faíscas.

/** Folha de ouro amassada (três formas, para não ficarem todas iguais). */
const GOLD_LEAF_SHAPES = [
  'polygon(8% 30%, 40% 4%, 74% 12%, 96% 44%, 82% 86%, 44% 96%, 12% 76%)',
  'polygon(0 40%, 30% 10%, 66% 0, 100% 30%, 88% 70%, 52% 100%, 16% 88%)',
  'polygon(14% 14%, 60% 0, 92% 22%, 100% 64%, 64% 92%, 22% 100%, 0 56%)',
];

/** Cantoneira art déco: leque de raios e degraus, desenhada a traço. */
const decoCornerSvg = () => `<svg viewBox="0 0 140 140">
  <path pathLength="1" d="M6 134 V6 H134"/><path pathLength="1" d="M18 134 V18 H134"/>
  <path pathLength="1" d="M18 70 A52 52 0 0 1 70 18"/><path pathLength="1" d="M18 48 A30 30 0 0 1 48 18"/>
  <path pathLength="1" d="M18 18 L52 52 M18 18 L60 34 M18 18 L34 60"/>
  <path pathLength="1" d="M30 134 V96 H42 V84 H54 M134 30 H96 V42 H84 V54"/>
</svg>`;

/** Medalhão de Apoiador: borda recortada, coração no meio e o nome em volta. */
const supporterMedalSvg = () => `<svg viewBox="0 0 120 120">
  <defs><linearGradient id="gd-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2bf"/><stop offset=".45" stop-color="#e3b23c"/><stop offset=".75" stop-color="#a8740f"/><stop offset="1" stop-color="#f5d77a"/></linearGradient>
  <path id="gd-volta" d="M60 60 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0"/></defs>
  <path fill="url(#gd-ouro)" d="${Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2, r = i % 2 ? 54 : 58;
    return `${i ? 'L' : 'M'}${(60 + r * Math.cos(a)).toFixed(1)} ${(60 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ')} Z"/>
  <circle cx="60" cy="60" r="47" fill="none" stroke="#7a520a" stroke-opacity=".45"/>
  <circle cx="60" cy="60" r="29" fill="none" stroke="#7a520a" stroke-opacity=".35"/>
  <text font-size="9.5" font-weight="700" letter-spacing="2.6" fill="#5c3d06" fill-opacity=".75"><textPath href="#gd-volta">APOIADOR · LETRADA · APOIADOR ·</textPath></text>
  <path fill="#8a1f1f" fill-opacity=".85" d="M60 74 C44 63 46 49 54 49 C58 49 60 53 60 55 C60 53 62 49 66 49 C74 49 76 63 60 74 Z"/>
</svg>`;

/** Faíscas de ouro que seguem o ponteiro (no máximo uma a cada 45 ms, e poucas ao mesmo tempo). */
function goldSparkTrail(layer) {
  let last = 0;
  const spark = e => {
    const now = performance.now();
    if (now - last < 45 || layer.querySelectorAll('.spark').length > 18) return;
    last = now;
    const s = document.createElement('i');
    s.className = 'spark';
    s.style.cssText = `--x:${e.clientX}px;--y:${e.clientY}px;--dx:${rand(-18, 18)}px;--dy:${rand(10, 34)}px;--s:${rand(3, 6)}px`;
    s.addEventListener('animationend', () => s.remove(), { once: true });
    layer.append(s);
  };
  addEventListener('pointermove', spark, { passive: true });
  addEventListener('pointerdown', spark, { passive: true });
  return () => { removeEventListener('pointermove', spark); removeEventListener('pointerdown', spark); };
}

THEME_FX.dourado = {
  start(layer) {
    ensureFonts('Caveat');
    // celular mais simples (poucos núcleos ou pouca memória): metade das folhas e menos feixes de luz,
    // para continuar liso; o resto do salão é igual
    const simple = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
    const depths = simple
      ? [['mid', 6, 9, 15], ['near', 4, 15, 24]]
      : [['far', 9, 5, 9], ['mid', 8, 9, 15], ['near', 5, 15, 24]];   // camada, quantas, tamanho mín. e máx.
    const leaves = depths.map(([depth, count, min, max]) => Array.from({ length: count }, () =>
      `<i class="leaf ${depth}" style="--x:${rand(0, 100)}%;--y:${rand(4, 94)}%;--s:${rand(min, max)}px;--d:${depth === 'far' ? rand(30, 42) : depth === 'mid' ? rand(22, 30) : rand(15, 21)}s;--dl:-${rand(0, 40)}s;--r:${rand(0, 360, 0)}deg;--g:${rand(90, 160, 0)}deg;--shape:${randomItem(GOLD_LEAF_SHAPES)}"></i>`).join('')).join('');
    const rays = Array.from({ length: simple ? 3 : 5 }, (_, i) => `<span class="ray" style="--a:${(simple ? -18 : -26) + i * (simple ? 18 : 13)}deg;--w:${rand(6, 12)}vw;--d:${rand(9, 14)}s;--dl:-${rand(0, 10)}s"></span>`).join('');
    const corners = ['tl', 'tr', 'bl', 'br'].map(c => `<span class="deco ${c}">${decoCornerSvg()}</span>`).join('');
    layer.innerHTML = `<span class="sheen"></span>${rays}${corners}
      <span class="medal">${supporterMedalSvg()}<em>obrigado pelo apoio ♥</em></span>
      ${leaves}`;
    return motionReduced() ? null : goldSparkTrail(layer);
  },
};
