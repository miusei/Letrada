// Efeito do tema Dia das Crianças 2027: baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Bolhas de sabão furta-cor subindo e, de vez em quando, um aviãozinho de papel cruzando a tela.

/** Peças da comemoração: blocos de letra, piões e aviõezinhos. */
const TOY_COLORS = ['#e4574c', '#f0b429', '#22a06b', '#3f8fe0', '#9a68dd'];
const cubeSvg = i => `<svg viewBox="0 0 40 40"><rect x="2" y="2" width="36" height="36" rx="6" fill="${TOY_COLORS[i % 5]}"/><rect x="7" y="7" width="26" height="26" rx="3" fill="#fff"/><text x="20" y="28" text-anchor="middle" font-family="Lexend, sans-serif" font-weight="700" font-size="22" fill="${TOY_COLORS[i % 5]}">${'LETRADA'[i % 7]}</text></svg>`;
const paperPlaneSvg = () => '<svg viewBox="0 0 64 40"><path d="M2 20 62 2 40 38 30 24z" fill="#fff" stroke="#7fa6c4" stroke-width="2" stroke-linejoin="round"/><path d="M30 24 62 2" stroke="#7fa6c4" stroke-width="2"/></svg>';
/** Pé da tela: o trenzinho com vagões de letras, que passeia de um lado a outro. */
const TOY_TRAIN = `<span class="festa-pe"><svg viewBox="0 0 390 84"><path d="M0 79h390" stroke="#a9825a" stroke-width="4"/><path d="M4 83h390" stroke="#a9825a" stroke-width="4" stroke-dasharray="7 9"/></svg><span class="trem"><svg viewBox="0 0 210 60">${[0, 1, 2].map(i => `<g transform="translate(${i * 46} 0)"><path d="M38 46h12" stroke="#5b6b7c" stroke-width="3"/><rect y="20" width="40" height="28" rx="5" fill="${TOY_COLORS[i * 2 % 5]}"/><text x="20" y="42" text-anchor="middle" font-family="Lexend, sans-serif" font-weight="700" font-size="21" fill="#fff">${'ABC'[i]}</text><circle cx="10" cy="51" r="7" fill="#3a4754"/><circle cx="30" cy="51" r="7" fill="#3a4754"/></g>`).join('')}<g transform="translate(138 0)"><path d="M0 8h24v40H0z" fill="#3f8fe0"/><path d="M4 14h15v13H4z" fill="#e4f3ff"/><path d="M-3 3h30v7H-3z" fill="#e4574c"/><path d="M22 26h38a8 8 0 0 1 8 11v11H22z" fill="#22a06b"/><path d="M44 10h14l-3 17H47z" fill="#f0b429"/><circle cx="12" cy="50" r="8" fill="#3a4754"/><circle cx="38" cy="51" r="7" fill="#3a4754"/><circle cx="58" cy="51" r="7" fill="#3a4754"/></g></svg></span></span>`;

THEME_FX['criancas-2027'] = {
  ...THEME_FX.festa.create({
    win: [
      { svg: cubeSvg, n: 26, move: 'pular', size: [34, 54] },
      { svg: paperPlaneSvg, n: 9, move: 'cruzar', size: [54, 84] },
    ],
    word: 'Oba!', lines: ['de primeira, sem rodinha', 'nível: recreio', 'brincando, brincando…', 'antes do sinal'],
  }),
  start(layer) {
    const simple = (navigator.hardwareConcurrency || 8) <= 4;
    const bubbles = Array.from({ length: simple ? 10 : 18 }, () =>
      `<i class="bubble" style="--x:${rand(0, 100)}%;--y:${rand(5, 95)}%;--s:${rand(14, 46, 0)}px;--d:${rand(12, 22)}s;--dl:-${rand(0, 22)}s;--sw:${rand(-40, 40, 0)}px"></i>`).join('');
    layer.innerHTML = `${TOY_TRAIN}${bubbles}<span class="plane"><svg viewBox="0 0 64 40"><path d="M2 20 L62 2 L40 38 L30 24 Z"/><path d="M30 24 L62 2"/></svg></span>`;
  },
};
