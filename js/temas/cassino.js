// Efeito do tema Cassino (secreto): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Por dentro de um cassino clássico de Las Vegas, renderizado em 3D: caça-níqueis dos dois lados, mármore,
// lustres de cristal, letreiros e mesas. Em cima da imagem, só luz: lâmpadas que cintilam no lugar certo,
// holofotes, poeira dourada e a faixa de recados (telas largas).
// Só dele: casas como janelas de rolo, teclas como botões acesos (css/temas/cassino.css), sons sintetizados,
// eventos por palavra (CS_EVENTS), chuva de fichas na vitória e as luzes caindo na derrota.
// Os jogos (CS_GAMES): jogando sozinho, a pessoa pode apostar a dica no caça-níquel ou na roleta, sem ganhar mais
// na média; em qualquer modo, pelo botão do alto, eles são só visuais.
// Leve: animação contínua só com transform e opacity; tudo para com a aba escondida.
// Parado ("Reduzir animações"): o salão aceso e quieto, e a máquina mostra o resultado direto.

/* ---------- O salão ----------
   Imagem renderizada em 3D para o tema (img/temas/cassino-*.webp), em pé ou deitada conforme a tela. Por cima
   dela, na mesma caixa (as posições são em % da imagem), as lâmpadas cintilam em três turnos. */
const CS_SCENES = {
  larga: {
    src: 'img/temas/cassino-larga.webp', w: 1920, h: 1080, first: 0,
    machines: [{ reels: [[173, 561], [386, 558], [389, 679], [174, 696]], top: [[172, 421], [385, 433], [388, 543], [173, 544]] }, { reels: [[1534, 558], [1747, 561], [1746, 696], [1531, 679]], top: [[1535, 433], [1748, 421], [1747, 544], [1532, 543]] }, { reels: [[361, 554], [511, 552], [514, 645], [364, 656]], top: [[361, 448], [511, 455], [514, 540], [363, 541]] }, { reels: [[1409, 552], [1559, 554], [1556, 656], [1406, 645]], top: [[1409, 455], [1559, 448], [1557, 541], [1406, 540]] }, { reels: [[476, 549], [590, 548], [593, 624], [478, 631]], top: [[476, 464], [590, 469], [593, 539], [478, 539]] }, { reels: [[1330, 548], [1444, 549], [1442, 631], [1327, 624]], top: [[1330, 469], [1444, 464], [1442, 539], [1327, 539]] }, { reels: [[553, 546], [645, 546], [648, 610], [555, 615]], top: [[552, 475], [645, 478], [647, 538], [555, 538]] }, { reels: [[1275, 546], [1367, 546], [1365, 615], [1272, 610]], top: [[1275, 478], [1368, 475], [1365, 538], [1273, 538]] }],
    signs: [[0, [[138, 104], [567, 146], [567, 284], [139, 257]]], [1, [[1384, 136], [1745, 100], [1744, 268], [1384, 290]]], [2, [[521, 315], [734, 323], [734, 396], [522, 392]]], [3, [[1176, 323], [1410, 315], [1410, 391], [1176, 397]]]],
    wheel: [[1355, 759], [1707, 759], [2105, 880], [1565, 880]],
    glints: [[7.8, 12.8, 15], [7.9, 22.9, 15], [7.9, 18.9, 15], [90.2, 10.3, 14], [90.2, 17.1, 14], [88.7, 24.1, 14], [12.2, 23.4, 14], [13.5, 11.7, 14], [85.9, 11.1, 14], [84.5, 24.5, 14], [16.3, 23.9, 14], [17.6, 12.4, 14], [81.8, 11.8, 14], [80.4, 25.0, 14], [20.3, 24.3, 14], [21.5, 13.1, 14], [77.7, 12.5, 14], [76.4, 25.4, 14], [24.1, 24.8, 13], [25.3, 13.7, 13], [73.9, 13.2, 13], [72.6, 25.9, 13], [72.6, 21.7, 13], [72.6, 15.5, 13], [27.8, 25.2, 13], [29.0, 14.4, 13], [29.0, 19.9, 13], [31.3, 15.6, 12], [64.0, 15.6, 12], [32.2, 20.8, 12], [63.5, 20.8, 12], [40.4, 17.1, 12], [33.2, 25.7, 11], [63.1, 25.7, 11], [40.2, 22.3, 11], [69.9, 22.3, 11], [35.4, 30.2, 11], [64.6, 30.2, 11], [57.1, 19.3, 11], [43.2, 20.1, 11], [39.4, 27.0, 11], [37.4, 30.7, 11], [67.6, 27.0, 11], [31.1, 24.2, 10], [58.7, 24.2, 10], [61.7, 28.2, 10], [37.8, 25.9, 10], [33.3, 23.0, 10], [65.5, 23.3, 10], [48.4, 28.0, 8], [48.5, 31.3, 8], [54.1, 28.7, 8], [73.1, 35.8, 8], [73.1, 31.7, 8], [27.5, 30.7, 8], [27.5, 35.8, 8], [27.5, 33.8, 8], [71.8, 29.8, 8], [48.7, 34.3, 7], [71.1, 35.8, 7], [29.5, 35.9, 7], [30.1, 29.9, 7], [69.8, 29.9, 7], [69.2, 35.9, 7], [53.5, 31.9, 7], [31.5, 35.9, 7]],
  },
  alta: {
    src: 'img/temas/cassino-alta.webp', w: 900, h: 1760, first: 2,
    machines: [{ reels: [[-87, 890], [40, 889], [43, 974], [-84, 981]], top: [[-88, 796], [39, 801], [43, 878], [-85, 879]] }, { reels: [[860, 889], [987, 890], [984, 981], [857, 974]], top: [[861, 801], [988, 796], [985, 879], [857, 878]] }, { reels: [[-2, 887], [100, 886], [104, 958], [1, 963]], top: [[-2, 808], [100, 812], [103, 877], [0, 878]] }, { reels: [[800, 886], [902, 887], [899, 963], [796, 958]], top: [[800, 812], [902, 808], [900, 878], [797, 877]] }],
    signs: [[2, [[-37, 631], [199, 639], [199, 721], [-36, 715]]], [3, [[689, 639], [950, 630], [949, 715], [689, 721]]]],
    wheel: [[888, 1123], [1279, 1123], [1721, 1258], [1122, 1258]],
    glints: [[0.2, 25.7, 7], [0.3, 29.5, 7], [5.8, 26.6, 7], [83.1, 26.6, 7], [7.9, 30.1, 7], [82.0, 30.1, 7], [27.3, 27.6, 7], [10.1, 33.4, 6], [81.1, 33.4, 6], [26.8, 31.1, 6], [97.1, 31.1, 6], [15.5, 36.5, 6], [84.5, 36.5, 6], [66.8, 29.1, 6], [34.0, 29.6, 6], [29.4, 32.0, 6], [96.3, 32.0, 6], [24.8, 34.3, 6], [20.2, 36.9, 6], [91.7, 34.3, 6], [87.1, 36.9, 6], [5.2, 32.4, 6], [70.5, 32.4, 6], [14.5, 35.2, 6], [77.7, 35.2, 6], [21.0, 33.6, 5], [10.4, 31.6, 5], [70.7, 31.6, 5], [86.7, 31.8, 5], [46.3, 35.1, 5], [46.6, 37.2, 5], [59.7, 35.5, 5], [47.0, 39.3, 5], [1.4, 40.4, 5], [3.0, 36.3, 5], [96.9, 36.3, 5], [95.4, 40.4, 5], [58.3, 37.7, 5], [6.1, 40.4, 5], [7.7, 36.4, 5], [92.3, 36.4, 5], [90.8, 40.5, 5], [10.8, 40.5, 5], [12.3, 36.5, 5], [86.2, 40.5, 5], [15.4, 40.5, 5], [50.0, 41.4, 5], [37.7, 36.2, 5], [81.7, 40.6, 5], [19.9, 40.6, 5], [78.7, 36.6, 5], [21.4, 38.6, 5], [77.3, 40.6, 5], [77.3, 38.6, 5], [62.3, 36.4, 5], [55.8, 39.7, 5], [52.6, 41.5, 5], [41.4, 38.3, 5], [47.2, 40.1, 5], [51.0, 38.8, 5], [43.1, 37.4, 5], [55.0, 37.5, 5], [29.7, 38.9, 5], [65.7, 38.9, 5], [30.2, 40.2, 5], [65.5, 40.2, 5]],
  },
};

/** Altura da imagem (%) que as folhas de lâmpadas cobrem: embaixo não há nenhuma, e folha menor pesa menos. */
const CS_GLINT_AREA = 60;
/** Um turno de lâmpadas: vários brilhos num elemento só (uma animação para todos). Cada brilho é [x %, y %, raio px]. */
const csGlints = (list, turn) => `<span class="cs-cintila" style="height:${CS_GLINT_AREA}%;--d:${(-turn * 1.3).toFixed(1)}s;background:${list.filter(([, y], i) => i % 2 === turn && y < CS_GLINT_AREA)
  .map(([x, y, r]) => `radial-gradient(circle ${r}px at ${x}% ${(y * 100 / CS_GLINT_AREA).toFixed(1)}%,rgba(255,244,214,.95),rgba(255,196,96,.4) 34%,transparent)`).join()}"></span>`;

/** matrix3d que deita um retângulo w×h (px) sobre quatro pontos da imagem (sentido horário, do alto à esquerda). */
function csMatrix(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det;
  return `matrix3d(${[(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h,
    0, 0, 1, 0, x0, y0, 0, 1].map(n => n.toFixed(7)).join()})`;
}

const CS_SIGN_COLORS = ['#ff2a5c', '#ffa11f', '#19dccf', '#a24dff'];
const csPlace = (cls, w, h, quad, html = '', style = '') =>
  `<span class="${cls}" style="width:${w}px;height:${h}px;transform:${csMatrix(w, h, quad)};${style}">${html}</span>`;
/** Três símbolos ao acaso, para os rolos das máquinas do salão. */
const csTrio = () => Array.from({ length: 3 }, () => csSymbol(randomItem(Object.keys(CS_SYMBOLS)))).join('');

/** Quanto de cada máquina (%) fica atrás da que está na frente dela, da primeira à quarta fila. */
const CS_HIDDEN = [0, 35, 48, 57];

/** O que se mexe em cima da imagem: rolos e topos das máquinas, letreiros e a roleta da mesa. */
const csLive = scene => scene.machines.map((m, i) => {
  // as máquinas vêm em pares (esquerda e direita), de perto para longe; a da frente tapa um pedaço da de trás,
  // e a moldura tapa o alto das telas
  const hidden = CS_HIDDEN[Math.floor(i / 2) + scene.first], cut = top => `clip-path:inset(${top}% ${i % 2 ? hidden : 0}% 0 ${i % 2 ? 0 : hidden}%)`;
  return csPlace('cs-tela', 760, 560, m.reels, Array.from({ length: 4 }, () => `<span class="cs-col"><span class="cs-tira">${csTrio()}</span></span>`).join(''), cut(21))
    + (hidden ? '' : csPlace('cs-raios', 660, 460, m.top, '<i></i>', cut(19)));   // só nas duas da frente, para ficar leve
}).join('')
  + scene.signs.map(([color, quad], i) => csPlace('cs-letreiro', 420, 160, quad, `<i></i><i class="b"></i>${i < 2 ? '<b></b>' : ''}`, `--n:${CS_SIGN_COLORS[color]};--d:${(-i * 0.9).toFixed(1)}s`)).join('')
  + csPlace('cs-mesa-roleta', 640, 640, scene.wheel, '<img src="img/temas/cassino-prato.webp" alt=""><i></i>');

/** Uma máquina do salão joga sozinha: as quatro colunas giram e param em símbolos novos. */
function csAttract(screen) {
  screen.querySelectorAll('.cs-tira').forEach((strip, i) => {
    const next = csTrio();
    strip.innerHTML = next + csTrio() + csTrio() + strip.innerHTML;
    strip.animate([{ transform: 'translateY(-75%)' }, { transform: 'translateY(1.5%)', offset: 0.94 }, { transform: 'none' }],
      { duration: 1000 + i * 320, easing: 'cubic-bezier(.3,.2,.3,1)' }).onfinish = () => { strip.innerHTML = next; };
  });
}

/** Um clarão de cristal numa lâmpada qualquer. */
function csTwinkle(box, [x, y, r]) {
  const star = csEl('cs-estrela', `left:${x}%;top:${y}%;--s:${csBetween(1.6, 3.4) * r + 26}px`);
  box.append(star);
  star.animate([{ transform: 'scale(0) rotate(0)', opacity: 0 }, { transform: 'scale(1) rotate(35deg)', opacity: 1, offset: 0.4 }, { transform: 'scale(0) rotate(80deg)', opacity: 0 }],
    { duration: csBetween(700, 1300) }).onfinish = () => star.remove();
}

/** Monta o salão certo para a tela, troca quando ela gira e mantém as máquinas jogando. Devolve o que desliga tudo. */
function csScene(layer) {
  const box = layer.querySelector('.cs-cena'), tall = window.matchMedia('(max-aspect-ratio: 4/5)');
  let scene = null;
  const fit = () => { const stage = box.querySelector('.cs-palco'); if (stage) stage.style.transform = `scale(${box.offsetWidth / scene.w})`; };
  const draw = () => {
    scene = CS_SCENES[tall.matches ? 'alta' : 'larga'];
    box.classList.toggle('alta', tall.matches);
    box.classList.remove('pronta');             // girou o aparelho: some até a imagem nova carregar
    box.innerHTML = `<img class="cs-foto" src="${scene.src}" alt="" decoding="async"><span class="cs-palco">${csLive(scene)}</span>${[0, 1].map(turn => csGlints(scene.glints, turn)).join('')}`;
    fit();
    const photo = box.querySelector('.cs-foto');
    photo.decode().catch(() => {}).then(() => { if (photo.isConnected) box.classList.add('pronta'); });   // aparece inteira, sem carregar em faixas
  };
  draw();
  tall.addEventListener('change', draw);
  const watch = new ResizeObserver(fit);
  watch.observe(box);
  const every = (ms, fn) => setInterval(() => { if (!document.hidden) fn(); }, ms);
  const timers = motionReduced() ? [] : [
    every(1500, () => {
      csAttract(randomItem([...box.querySelectorAll('.cs-tela')]));
      if (Math.random() < 0.3 && !isModalOpen() && navigator.userActivation?.hasBeenActive) playSound('salao');
    }),
    every(csNarrow() ? 420 : 240, () => csTwinkle(box, randomItem(scene.glints))),
  ];
  return () => {
    timers.forEach(clearInterval);
    watch.disconnect();
    tall.removeEventListener('change', draw);
  };
}

const CS_SLOW_FRAME = 27;                       // ms por quadro (uns 37 por segundo) a partir de que o salão fica mais leve
/** Mede a fluidez depois que o salão aparece; em aparelho que não acompanha, desliga os efeitos mais caros. */
function csEaseOff(layer) {
  let frame = 0, count = 0, start = 0;
  const step = now => {
    if (document.hidden) { count = 0; start = 0; }
    else if (!start) start = now;
    else if (++count === 60) {
      if ((now - start) / count > CS_SLOW_FRAME) layer.classList.add('leve');
      return;
    }
    frame = requestAnimationFrame(step);
  };
  const wait = setTimeout(() => { frame = requestAnimationFrame(step); }, 2500);
  return () => { clearTimeout(wait); cancelAnimationFrame(frame); };
}

/** Poeira dourada no ar, na luz dos lustres. */
const csDust = () => Array.from({ length: csNarrow() ? 8 : 12 }, () =>
  `<i class="cs-poeira" style="left:${rand(2, 98)}%;top:${rand(20, 100)}%;--s:${rand(3, 9)}px;--t:${rand(11, 22)}s;--d:-${rand(0, 22)}s;--x:${rand(-60, 60)}px"></i>`).join('');

/** A roleta (também em 3D): a bacia parada e o prato com as 26 letras, que gira. */
const csWheel = () => '<img class="cs-bacia" src="img/temas/cassino-bacia.webp" alt=""><img class="cs-prato" src="img/temas/cassino-prato.webp" alt=""><i class="cs-bola"></i>';

const CS_TICKER = 'BEM-VINDO AO SALÃO · A ROLETA DAQUI SÓ TEM LETRAS · AQUI SÓ SE APOSTA PALAVRA · SE ACHAR UMA JANELA, AVISE A GERÊNCIA · '
  + 'QUEM TEM CINCO VOGAIS NA MANGA SERÁ CONVIDADO A SAIR · O BUFFET FECHA NUNCA · A CASA AGRADECE A PREFERÊNCIA · ';

/* ---------- Sons ---------- */
const CS_SOUNDS = {
  // ficha caindo sobre ficha
  key({ tone, noise }) {
    const f = 2500 + Math.random() * 700;
    tone(f, 0.05, 0.035, 'triangle');
    tone(f * 1.52, 0.035, 0.018, 'sine', 0.012);
    noise(0.015, 0.22, 5200, 1.2);
  },
  erase({ noise }) { noise(0.09, 0.2, 2600, 0.8); noise(0.03, 0.2, 4600, 1, 0.07); },
  // alavanca: catraca e mola
  enter({ tone, noise }) {
    [0, 0.035, 0.07].forEach(at => noise(0.02, 0.4, 1900, 2, at));
    tone(150, 0.14, 0.13, 'triangle', 0.09, 70);
  },
  error({ tone }) { [0, 0.13].forEach(at => { tone(155, 0.1, 0.07, 'square', at); tone(164, 0.1, 0.05, 'sawtooth', at); }); },
  // sinos da máquina e as moedas caindo na bandeja
  win({ tone }) {
    [784, 988, 1175, 1568, 1175, 1568, 1976].forEach((f, i) => { tone(f, 0.3, 0.05, 'triangle', 0.85 + i * 0.085); tone(f * 2.01, 0.2, 0.016, 'sine', 0.85 + i * 0.085); });
    for (let i = 0; i < 14; i++) tone(2300 + Math.random() * 1500, 0.07, 0.022, 'triangle', 1.4 + i * 0.06 + Math.random() * 0.03);
  },
  derrota({ tone }) { [392, 370, 349, 262].forEach((f, i) => tone(f, i === 3 ? 0.7 : 0.24, 0.06, 'triangle', 0.7 + i * 0.24, i === 3 ? 247 : 0)); },
  // o salão ao longe: uma máquina tocando ou fichas batendo, bem baixinho
  salao({ tone, noise }) {
    if (Math.random() < 0.5) {
      const base = randomItem([523, 587, 659, 784]);
      [1, 1.25, 1.5, 2, 1.5, 2].forEach((k, i) => tone(base * k, 0.16, 0.007, 'triangle', i * 0.11));
    } else {
      [0, 0.09, 0.15, 0.27, 0.33].forEach(at => tone(2500 + Math.random() * 900, 0.05, 0.006, 'triangle', at));
      noise(0.4, 0.012, 900, 0.6, 0.05);
    }
  },
  chegada({ tone }) { [659, 880, 1109].forEach((f, i) => tone(f, 0.22, 0.045, 'triangle', i * 0.09)); },
  // os três rolos: um tique por símbolo, cada vez mais espaçado
  giro({ tone, noise }) {
    noise(0.05, 0.5, 900, 1.2);
    tone(120, 0.2, 0.12, 'triangle', 0, 60);
    for (let i = 0, at = 0.12; at < CS_STOPS[2] / 1000 - 0.1; i++, at += 0.055 + at * 0.018) tone(620 + (i % 3) * 90, 0.02, 0.028, 'square', at);
  },
  trava({ tone, noise }) { noise(0.04, 0.55, 1400, 1.4); tone(210, 0.08, 0.14, 'triangle', 0, 120); },
  nada({ tone }) { tone(330, 0.14, 0.045, 'triangle'); tone(262, 0.24, 0.045, 'triangle', 0.13); },
  premio({ tone }) { [784, 988, 1319, 1568].forEach((f, i) => { tone(f, 0.24, 0.055, 'triangle', i * 0.08); tone(f * 2, 0.16, 0.014, 'sine', i * 0.08); }); },
  jackpot({ tone }) {
    for (let r = 0; r < 4; r++) [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.2, 0.05, 'triangle', r * 0.36 + i * 0.085));
    for (let i = 0; i < 34; i++) tone(2200 + Math.random() * 1800, 0.07, 0.02, 'triangle', 0.4 + i * 0.055);
  },
  roleta({ tone }) { for (let i = 0, at = 0; at < 3.4; i++, at += 0.05 + at * 0.045) tone(1700 + (i % 2) * 260, 0.022, 0.035, 'triangle', at); },
  dados({ noise, tone }) { [0, 0.06, 0.13, 0.3, 0.52, 0.68, 0.9, 1.02].forEach(at => { noise(0.03, 0.5, 2100, 1.6, at); tone(420, 0.03, 0.05, 'triangle', at, 260); }); },
  cartas({ noise }) { [0, 0.14, 0.28, 0.42, 0.56].forEach(at => noise(0.09, 0.26, 3600, 0.7, at, 'highpass')); },
  fichas({ tone }) { for (let i = 0; i < 26; i++) tone(2300 + Math.random() * 1600, 0.07, 0.022, 'triangle', i * 0.075 + Math.random() * 0.04); },
  luzes({ noise, tone }) { [0, 0.3, 0.6].forEach(at => noise(0.05, 0.45, 700, 1, at)); [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 0.045, 'triangle', 1.5 + i * 0.1)); },
  bingo({ tone }) { [523, 587, 659, 784, 880].forEach((f, i) => tone(f, 0.14, 0.055, 'sine', i * 0.13, f * 1.2)); },
};

/* ---------- Peças soltas: fichas, dados e cartas ---------- */
/** Elemento de enfeite, com classe, estilo e texto opcionais. */
function csEl(cls, style = '', text = '') {
  const el = document.createElement('i');
  el.className = cls;
  el.style.cssText = style;
  el.textContent = text;
  return el;
}
const csBetween = (min, max) => min + Math.random() * (max - min);
const csNarrow = () => window.innerWidth < 700;

/** Palco por cima do jogo (não pega toques); some sozinho. */
function csFront(ms, cls = '') {
  const box = document.createElement('div');
  box.className = `cs-frente ${cls}`;
  box.setAttribute('aria-hidden', 'true');
  document.body.append(box);
  setTimeout(() => box.remove(), ms);
  return box;
}

const CS_CHIPS = ['#c01f33', '#14804a', '#1b4fa8', '#17090e', '#e0a83a'];

/** Chuva de fichas com o L do Letrada: caem girando, em profundidades diferentes. */
function csChipRain(count, ms = 3600) {
  if (motionReduced()) return;
  const box = csFront(ms + 400);
  const total = csNarrow() ? Math.round(count * 0.55) : count;
  for (let i = 0; i < total; i++) {
    const size = csBetween(20, 46);
    const chip = csEl('cs-ficha', `left:${csBetween(-2, 98)}%;width:${size}px;height:${size}px;font-size:${size * 0.44}px;--c:${randomItem(CS_CHIPS)}`, 'L');
    box.append(chip);
    const drift = csBetween(-70, 70), turn = csBetween(-540, 540), flip = csBetween(360, 1080);
    chip.animate([
      { transform: 'translate(0, -60px) rotate(0) rotateX(0)' },
      { transform: `translate(${drift}px, 108vh) rotate(${turn}deg) rotateX(${flip}deg)` },
    ], { duration: csBetween(1500, 2500), delay: Math.random() * (ms - 2500), easing: 'cubic-bezier(.45,.05,.8,.7)', fill: 'both' });
  }
}

/**
 * A festa do prêmio grande (777 no caça-níquel, verde na roleta): toma a tela por uns segundos.
 * Raios de luz girando, o "JACKPOT!" entrando com impacto, uma chuva de moedas e uma fonte que
 * jorra do pé da tela. Com "Reduzir animações", só um selo parado por um instante. `sub` é a
 * etiqueta curta (ex.: "777" ou "VERDE"). Não pega toques: o jogo continua embaixo.
 */
function csJackpot(sub = '') {
  document.querySelectorAll('.cs-jackpot').forEach(el => el.remove());   // nunca duas festas ao mesmo tempo
  const box = csFront(5200, 'cs-jackpot');
  const etiqueta = `<b class="cs-jp-palavra">JACKPOT!</b>${sub ? `<em class="cs-jp-sub">${sub}</em>` : ''}`;
  if (motionReduced()) {
    const selo = csEl('cs-jp-selo');
    selo.innerHTML = etiqueta;
    box.append(selo);
    return;
  }
  const raios = csEl('cs-jp-raios');
  const brilho = csEl('cs-jp-brilho');
  const titulo = csEl('cs-jp-titulo');
  titulo.innerHTML = etiqueta;
  box.append(raios, brilho, titulo);
  raios.animate([{ transform: 'translate(-50%,-50%) rotate(0)' }, { transform: 'translate(-50%,-50%) rotate(90deg)' }],
    { duration: 9000, easing: 'linear' });
  brilho.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 0.6, offset: 0.8 }, { opacity: 0 }], { duration: 5000, fill: 'both' });
  const meio = 'translate(-50%, -50%)';
  titulo.animate([
    { transform: `${meio} scale(2.6) rotate(-8deg)`, opacity: 0 },
    { transform: `${meio} scale(.88) rotate(2deg)`, opacity: 1, offset: 0.16 },
    { transform: `${meio} scale(1.06) rotate(-1deg)`, offset: 0.26 },
    { transform: `${meio} scale(1) rotate(0)`, offset: 0.36 },
    { transform: `${meio} scale(1)`, opacity: 1, offset: 0.84 },
    { transform: `${meio} scale(1.3)`, opacity: 0 },
  ], { duration: 5000, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'both' });
  // fonte de moedas: jorra do pé da tela para cima e cai, em duas ondas
  const jato = csNarrow() ? 30 : 60;
  for (let i = 0; i < jato; i++) {
    const size = csBetween(22, 48), moeda = csEl('cs-jp-moeda', `width:${size}px;height:${size}px;font-size:${size * 0.5}px`, 'L');
    box.append(moeda);
    const sobe = csBetween(40, 95), lado = csBetween(-48, 48), giro = csBetween(-720, 720);
    moeda.animate([
      { transform: 'translate(-50%, 0) rotateY(0)', opacity: 1, offset: 0 },
      { transform: `translate(calc(-50% + ${lado}vw), -${sobe}vh) rotateY(${giro}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${lado * 1.4}vw), 12vh) rotateY(${giro * 1.6}deg)`, opacity: 1, offset: 0.98 },
      { transform: `translate(calc(-50% + ${lado * 1.4}vw), 12vh)`, opacity: 0 },
    ], { duration: csBetween(1800, 2800), delay: Math.random() * 1400 + (i % 2) * 300, easing: 'cubic-bezier(.2,.6,.5,1)', fill: 'both' });
  }
  csChipRain(csNarrow() ? 40 : 70, 4600);
}

/** Um dado de seis lados (cubo em CSS 3D). */
function csDie() {
  const pips = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const sides = [['', 1], ['rotateY(180deg)', 6], ['rotateY(90deg)', 3], ['rotateY(-90deg)', 4], ['rotateX(90deg)', 2], ['rotateX(-90deg)', 5]];
  const die = csEl('cs-dado');
  die.innerHTML = sides.map(([turn, n]) => `<b style="transform:${turn} translateZ(var(--m))">${Array.from({ length: 9 }, (_, i) => `<u${pips[n].includes(i) ? ' class="on"' : ''}></u>`).join('')}</b>`).join('');
  return die;
}
/** Giro que deixa cada número virado para a frente. */
const CS_DIE_FACE = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };

/* ---------- Eventos por palavra (digitada no começo da linha: themeWord, em aparencia.js) ---------- */
const CS_EVENT_GAP = 8000;                      // o mesmo evento só se repete depois desse intervalo
const CS_EVENTS = {
  roleta() {
    playSound('roleta');
    const box = csFront(5200, 'cs-mesa cs-giro-roleta');
    box.innerHTML = `<span class="cs-roleta">${csWheel()}</span>`;
    csSpinWheel(box, csRandomInt(26));
    if (!motionReduced()) box.animate([{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 1, offset: 0.92 }, { opacity: 0 }], { duration: 5100, fill: 'both' });
  },
  dados() {
    playSound('dados');
    const still = motionReduced(), box = csFront(3600, 'cs-mesa');
    [0, 1].forEach(i => {
      const die = csDie(), [rx, ry] = CS_DIE_FACE[1 + Math.floor(Math.random() * 6)];
      const end = `translate(${csNarrow() ? 24 + i * 32 : 40 + i * 11}vw, ${38 + i * 5}vh) rotateX(${rx - 18}deg) rotateY(${ry + 20}deg)`;
      box.append(die);
      if (still) { die.style.transform = end; return; }
      die.animate([
        { transform: `translate(-14vw, ${20 + i * 14}vh) rotateX(${rx - 1098}deg) rotateY(${ry - 700}deg)` },
        { transform: `translate(${csNarrow() ? 14 + i * 26 : 26 + i * 10}vw, ${50 + i * 4}vh) rotateX(${rx - 378}deg) rotateY(${ry - 160}deg)`, offset: 0.55 },
        { transform: end },
      ], { duration: 1250 + i * 160, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
    });
    if (!still) box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }], { duration: 3500, fill: 'both' });
  },
  cartas() {
    playSound('cartas');
    const still = motionReduced(), box = csFront(3800, 'cs-mesa'), suits = ['♠', '♥', '♣', '♦', '♠'];
    [...'BLEFE'].forEach((ch, i) => {
      const card = csEl(`cs-carta${i % 2 ? ' verm' : ''}`), end = `translate(${(i - 2) * 62}%, ${Math.abs(i - 2) * 7}%) rotate(${(i - 2) * 9}deg)`;
      card.innerHTML = `<b>${ch}</b><small>${suits[i]}</small><em>${suits[i]}</em>`;
      box.append(card);
      if (still) { card.style.transform = end; return; }
      card.animate([
        { transform: 'translate(60vw, -70vh) rotate(260deg)' },
        { transform: end },
      ], { duration: 520, delay: i * 140, easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'both' });
    });
    if (!still) box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.88 }, { opacity: 0 }], { duration: 3700, fill: 'both' });
  },
  fichas() { playSound('fichas'); csChipRain(60); },
  luzes(layer) {
    playSound('luzes');
    if (!motionReduced()) csFlash(layer, 'cs-apagao', 2600);
  },
  bingo() {
    playSound('bingo');
    const still = motionReduced(), box = csFront(3400, 'cs-mesa');
    [...'BINGO'].forEach((ch, i) => {
      const ball = csEl('cs-bolinha', `--c:${['#1b4fa8', '#c01f33', '#8a8f99', '#14804a', '#e0851a'][i]}`), end = `translate(${(i - 2) * 112}%, 0)`;
      ball.innerHTML = `<b>${ch}</b>`;
      box.append(ball);
      if (still) { ball.style.transform = end; return; }
      ball.animate([{ transform: `translate(${(i - 2) * 112}%, -75vh) rotate(-300deg)` }, { transform: end, offset: 0.6 },
        { transform: `translate(${(i - 2) * 112}%, -34%)`, offset: 0.8 }, { transform: end }], { duration: 900, delay: i * 130, easing: 'ease-in', fill: 'both' });
    });
    if (!still) box.animate([{ opacity: 1 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], { duration: 3300, fill: 'both' });
  },
};
/** Qual evento cada palavra chama. */
const CS_WORDS = { ROLETA: 'roleta', DADOS: 'dados', BLEFE: 'cartas', SORTE: 'fichas', VEGAS: 'luzes', BINGO: 'bingo' };
const csLastEvent = {};

function csRunEvent(id) {
  const layer = document.querySelector('.decor-cassino:not(.decor-out)'), now = performance.now();
  if (!layer || now - (csLastEvent[id] ?? -CS_EVENT_GAP) < CS_EVENT_GAP) return;
  csLastEvent[id] = now;
  CS_EVENTS[id](layer);
}

/** Liga uma classe por um instante (sai sozinha). */
function csFlash(el, cls, ms) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;                         // recomeça a animação
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

/* ---------- Os jogos: caça-níquel e roleta ----------
   A dica pedida é sempre da pessoa, como em qualquer tema: ela só escolhe se quer tentar um prêmio junto (Revelar
   no caça-níquel, Eliminar na roleta). Não saiu nada, fica só com a dica. Para o tema quase não dar vantagem a
   quem o tem, os prêmios são raros ou pequenos, como num cassino de verdade: o pequeno sai em 1 de cada 4 giros, o grande quase nunca (CS_BONUS e o teste "prêmio pequeno na média"). Fora do jogo
   sozinho, e a qualquer hora pelo botão do alto, os jogos são só visuais (csOpenFun).
   Justos: o acaso vem do gerador do navegador para criptografia, cada rolo para sozinho numa casa da fita (a
   mesma que se vê girando), a bola tem a mesma chance em cada letra, e o prêmio é o que cair. O sorteio só
   acontece quando a pessoa joga. Sem dinheiro nem nada parecido: só letras e tentativas. */

/** Número inteiro de 0 a n-1, todos com a mesma chance (descarta a sobra que favoreceria os primeiros). */
function csRandomInt(n) {
  const limit = Math.floor(2 ** 32 / n) * n, box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return box[0] % n;
}

const CS_SYMBOLS = {
  sete: '<path d="M12 12h40v9L34 54H20l16-31H12Z" fill="#e0263a" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M12 12h40v9L34 54H20l16-31H12Z" fill="none" stroke="#7a0c1a" stroke-width="1.4"/>',
  sino: '<path d="M32 8c4 0 5 3 5 5 9 3 11 11 11 20 0 7 3 9 6 13H10c3-4 6-6 6-13 0-9 2-17 11-20 0-2 1-5 5-5Z" fill="#f2b632" stroke="#8a5a06" stroke-width="2"/><circle cx="32" cy="51" r="6" fill="#c07d10"/><path d="M23 20c-3 4-3 9-3 14" stroke="#fff3c4" stroke-width="3" fill="none" stroke-linecap="round"/>',
  ferradura: '<path d="M17 52C9 40 9 10 32 10s23 30 15 42" fill="none" stroke="#3a6fb8" stroke-width="12" stroke-linecap="round"/><path d="M17 52C9 40 9 10 32 10s23 30 15 42" fill="none" stroke="#a9cdf5" stroke-width="3" stroke-dasharray="0 9.5" stroke-linecap="round"/>',
  cereja: '<path d="M22 40C24 24 34 14 48 10M42 42C42 28 44 18 48 10" stroke="#3f7d2c" stroke-width="3" fill="none"/><path d="M48 10c-9-4-17 0-20 6 8 3 16 1 20-6Z" fill="#58a83c"/><circle cx="20" cy="45" r="11" fill="#d3202f"/><circle cx="43" cy="46" r="11" fill="#b8142a"/><circle cx="16" cy="41" r="3" fill="#ffb3b8"/><circle cx="39" cy="42" r="3" fill="#ffb3b8"/>',
  uva: '<path d="M33 18c0-6 3-9 7-11" stroke="#6b4a22" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M34 15c4-7 13-7 18-3-4 6-12 8-18 3Z" fill="#58a83c"/><g fill="#7a3fb0" stroke="#4b1f78" stroke-width="1.5"><circle cx="18" cy="26" r="8"/><circle cx="32" cy="25" r="8"/><circle cx="46" cy="26" r="8"/><circle cx="25" cy="38" r="8"/><circle cx="39" cy="38" r="8"/><circle cx="32" cy="50" r="8"/></g><g fill="#d9b8f5"><circle cx="15" cy="23" r="2"/><circle cx="29" cy="22" r="2"/><circle cx="43" cy="23" r="2"/><circle cx="22" cy="35" r="2"/><circle cx="36" cy="35" r="2"/><circle cx="29" cy="47" r="2"/></g>',
  limao: '<ellipse cx="32" cy="33" rx="21" ry="16" fill="#f5d92e" stroke="#b39408" stroke-width="2" transform="rotate(-24 32 33)"/><path d="M50 22l6-4" stroke="#b39408" stroke-width="5" stroke-linecap="round"/><path d="M20 32c2-6 8-9 13-10" stroke="#fffbd0" stroke-width="3" fill="none" stroke-linecap="round"/>',
};
const csSymbol = id => `<svg viewBox="0 0 64 64" aria-hidden="true">${CS_SYMBOLS[id]}</svg>`;

/** A fita de cada rolo: 10 casas, igual nos três. */
const CS_STRIP = ['sete', 'cereja', 'sino', 'sete', 'uva', 'cereja', 'sete', 'ferradura', 'cereja', 'uva', 'limao', 'sino'];
/**
 * Quanto valem a dica e cada prêmio que vem junto com ela, em bits: quanto cortam das respostas possíveis, na média
 * de 1.500 situações de 5 letras com 0, 1 e 2 palpites (possibleAnswers). A tentativa vale o que um palpite corta.
 */
const CS_VALUE = { rolos: 2.6, roleta: 2.2 };
const CS_BONUS = { rolos: { letter: 1.9, letter2: 3, back: 3, elim1: 0.5, elim2: 0.9, elim4: 1.5 }, roleta: { back: 3, elim1: 0.35 } };
/** Os prêmios. `gives` é o bônus da rodada 1 (além da dica garantida); `aposta` é o pagamento quando a
 * pessoa aposta a dica garantida por um giro a mais (ganha ~metade das vezes; perder = fica sem nada).
 * `[]` em `gives` = não paga na rodada 1 (só vale apostando). A ordem decide o primeiro que casar (csPrizeOf). */
const CS_PRIZES = [
  { id: 'sete', n: 3, name: 'Três setes', text: 'Mais 1 letra, a tentativa de volta e 2 erradas fora', gives: ['letter', 'back', 'elim2'],
    apostaText: '2 letras, mais 1 letra, a tentativa de volta e 4 erradas fora', aposta: ['letter2', 'letter', 'back', 'elim4'] },
  { id: 'sino', n: 3, name: 'Três sinos', text: 'Mais 1 letra e a tentativa de volta', gives: ['letter', 'back'],
    apostaText: '2 letras e a tentativa de volta', aposta: ['letter2', 'back'] },
  { id: 'cereja', n: 3, name: 'Três cerejas', text: '2 letras erradas fora', gives: ['elim2'],
    apostaText: '1 letra e 4 erradas fora', aposta: ['letter', 'elim4'] },
  { id: 'uva', n: 3, name: 'Três uvas', text: '2 letras erradas fora', gives: ['elim2'],
    apostaText: '1 letra e 4 erradas fora', aposta: ['letter', 'elim4'] },
  { id: 'ferradura', n: 3, name: 'Três ferraduras', text: '2 letras erradas fora', gives: ['elim2'],
    apostaText: '1 letra e 4 erradas fora', aposta: ['letter', 'elim4'] },
  { id: 'limao', n: 3, name: 'Três limões', text: '2 letras erradas fora', gives: ['elim2'],
    apostaText: '1 letra e 4 erradas fora', aposta: ['letter', 'elim4'] },
  { id: 'sete', n: 2, name: 'Dois setes', text: '1 letra errada fora', gives: ['elim1'],
    apostaText: '1 letra e a tentativa de volta', aposta: ['letter', 'back'] },
  { id: 'cereja', n: 2, name: 'Duas cerejas', text: '1 letra errada fora', gives: ['elim1'],
    apostaText: '1 letra e 4 erradas fora', aposta: ['letter', 'elim4'] },
  { id: 'sino', n: 2, name: 'Dois sinos', text: '', gives: [],
    apostaText: '1 letra e 4 erradas fora', aposta: ['letter', 'elim4'] },
  { id: 'uva', n: 2, name: 'Duas uvas', text: '', gives: [],
    apostaText: '1 letra e 2 erradas fora', aposta: ['letter', 'elim2'] },
  { id: 'ferradura', n: 2, name: 'Duas ferraduras', text: '', gives: [],
    apostaText: '1 letra e 2 erradas fora', aposta: ['letter', 'elim2'] },
  { id: 'limao', n: 2, name: 'Dois limões', text: '', gives: [],
    apostaText: '1 letra e 2 erradas fora', aposta: ['letter', 'elim2'] },
];
/** O prêmio de três símbolos (posição em CS_PRIZES) ou -1. */
const csPrizeOf = trio => CS_PRIZES.findIndex(p => trio.filter(id => id === p.id).length === p.n);

/** Chance de cada prêmio, em %: conta as 1.000 combinações das três fitas. */
const CS_ODDS = (() => {
  const count = CS_PRIZES.map(() => 0);
  CS_STRIP.forEach(a => CS_STRIP.forEach(b => CS_STRIP.forEach(c => { const i = csPrizeOf([a, b, c]); if (i >= 0) count[i]++; })));
  return count.map(n => n * 100 / CS_STRIP.length ** 3);
})();
const CS_NOTHING = 100 - CS_PRIZES.reduce((sum, p, i) => sum + (p.gives.length ? CS_ODDS[i] : 0), 0);
const csPercent = n => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

const CS_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CS_WHEEL_TILT = -17.19;                   // no desenho do prato, onde está o A (graus, a partir do alto)
const CS_STOPS = [1100, 1700, 2400];            // quando cada rolo para
const CS_BALL_MS = 4300;
const CS_OPEN_DELAY = 650;                      // deixa ver a tentativa sendo gasta antes de o jogo chegar

/** Dá para apostar a dica? Só jogando sozinho, fora do que vale ranking ou disputa. */
const csCanSpin = g => !!g && !g.over && !g.coop && !g.vs && !g.arb && !g.xa && !g.corrida && !g.tor
  && g.mode !== 'daily' && g.mode !== 'torneio' && !isOnline();

/** Letras que ainda dá para eliminar, das mais comuns para as menos. */
function csElimOptions() {
  const states = keyboardStates();
  return [...LETTERS_BY_FREQUENCY].filter(ch => !game.ans.n.includes(ch) && states[ch] !== 'a');
}
/** Posições que a pessoa ainda não conhece. */
const csUnknown = () => { const known = knownPositions(); return [...Array(game.L).keys()].filter(i => !known.has(i)); };

/**
 * O que a entrega em andamento já soltou, para marcar e animar: `kind` é 'p' (prêmio) ou '' (a dica de sempre).
 */
let csHaul = { kind: '', keys: [], tiles: [], notes: [], back: false };
/** Anota o que saiu; csSettle junta tudo numa pista só, para um prêmio grande não encolher o tabuleiro. */
const csLog = text => csHaul.notes.push(text);
/** Marca letras (ou posições) que vieram de uma aposta: a tecla e a casa ficam com outro desenho. */
function csMark(ids) {
  if (csHaul.kind) game.premios = { ...game.premios, ...Object.fromEntries(ids.map(id => [id, csHaul.kind])) };
}

/** Mostra a letra de uma posição, como a dica Revelar. */
function csReveal(i) {
  game.rev[i] = game.ans.n[i];
  const text = `${i + 1}ª letra: ${displayLetters(game.ans.w)[i]}`;
  csLog(text);
  csMark([i]);
  csHaul.tiles.push(i);
  return text;
}
/** Tira letras do teclado, como a dica Eliminar. */
function csRemove(letters) {
  if (!letters.length) return '';
  game.elim.push(...letters);
  csLog(`Sem ${letters.join(', ')}`);
  csMark(letters);
  csHaul.keys.push(...letters);
  if (!csHaul.kind) flashKeys(letters);
  return `sem ${letters.join(', ')}`;
}

/** O que cada bônus faz; devolve o texto do que saiu ou '' se não havia o que dar. */
const CS_GIVE = {
  back() {
    if (!game.blocked) return '';
    game.blocked--;
    csHaul.back = true;
    csLog('tentativa de volta');
    return 'tentativa de volta';
  },
  letter() {
    const free = csUnknown();
    return free.length ? csReveal(free[csRandomInt(free.length)]) : '';
  },
  letter2: () => [CS_GIVE.letter(), CS_GIVE.letter()].filter(Boolean).join(' e '),
  elim1: () => csRemove(csElimOptions().slice(0, 1)),
  elim2: () => csRemove(csElimOptions().slice(0, 2)),
  elim4: () => csRemove(csElimOptions().slice(0, 4)),
};

/** Entrega uma lista de ajudas e devolve o texto do que saiu. */
function csGive(gives) {
  const got = gives.map(k => CS_GIVE[k]()).filter(Boolean);
  // sem o que dar (tudo já eliminado, por exemplo), vale a primeira ajuda que ainda servir
  if (!got.length) got.push(CS_GIVE.elim2() || CS_GIVE.letter() || CS_GIVE.back());
  return got.filter(Boolean).join(', ');
}

/** Roleta: 12 casas vermelhas, 12 pretas e 2 verdes (A e N). */
const csColorOf = letter => { const i = CS_ALPHABET.indexOf(letter) % 13; return i === 0 ? 'verde' : i % 2 ? 'vermelho' : 'preto'; };
const CS_COLORS = [
  { id: 'vermelho', name: 'Vermelho', homes: 12, gives: ['elim1'], text: 'Mais 1 letra errada fora', aposta: ['letter', 'elim4'], apostaText: '1 letra e 4 erradas fora' },
  { id: 'preto', name: 'Preto', homes: 12, gives: ['elim1'], text: 'Mais 1 letra errada fora', aposta: ['letter', 'elim4'], apostaText: '1 letra e 4 erradas fora' },
  { id: 'verde', name: 'Verde', homes: 2, gives: ['back'], text: 'A tentativa de volta', aposta: ['letter2', 'back', 'elim4'], apostaText: '2 letras, a tentativa de volta e 4 erradas fora' },
];

/** O resultado de uma jogada já sorteada: ganhou? foi o prêmio maior? o que sai e como contar. */
function csOutcome({ jogo, paradas, cor, letra, allin }) {
  if (jogo === 'roleta') {
    const c = CS_COLORS.find(x => x.id === cor), won = c && csColorOf(letra) === cor;
    const gives = won ? (allin ? c.aposta : c.gives) : [];
    return { won: !!won, big: !!won && cor === 'verde', prize: -1, gives, title: `Deu ${csColorOf(letra)} (${letra})${won ? ', você acertou!' : ''}` };
  }
  const prize = csPrizeOf(paradas.map(i => CS_STRIP[i])), p = CS_PRIZES[prize];
  const gives = p ? (allin ? p.aposta : p.gives) : [];
  return { won: gives.length > 0, big: gives.length > 0 && prize === 0, prize, gives, title: p && p.gives.length ? `${p.name}!` : p && allin ? `${p.name}!` : 'Não combinou' };
}

/** Sorteia a jogada. */
function csDrawGame(spin, color) {
  if (spin.jogo === 'roleta') Object.assign(spin, { cor: color, letra: CS_ALPHABET[csRandomInt(26)] });
  else spin.paradas = [0, 1, 2].map(() => csRandomInt(CS_STRIP.length));
}

/**
 * Entrega a dica guardada na partida, uma vez só: a de sempre e, se a pessoa jogou e ganhou, o prêmio junto. É
 * aqui, e só aqui, que alguma letra aparece. Devolve null se não havia o que entregar.
 */
function csSettle() {
  const spin = game && game.giro;
  if (!spin || spin.pago) return null;
  spin.pago = true;
  if (game.over) { saveGame(); return null; }
  const result = spin.aposta ? csOutcome(spin) : { won: false, big: false, prize: -1, gives: [], title: '' };
  const vazio = () => { csHaul = { kind: '', keys: [], tiles: [], notes: [], back: false, color: spin.cor || 'ouro' }; };
  const deliver = (kind, gives) => {
    csHaul = { kind, keys: [], tiles: [], notes: [], back: false, color: spin.cor || 'ouro' };
    const got = csGive(gives);
    if (csHaul.notes.length) game.log.push((kind ? '🎰 Prêmio · ' : '') + csHaul.notes.join(' + '));
    return got;
  };
  const parts = [];
  if (spin.allin) {                               // a dica garantida foi apostada por um giro a mais
    if (result.won) parts.push(`Prêmio: ${deliver('p', result.gives)}`);
    else { vazio(); parts.push('apostou a dica e ficou sem nada'); }
  } else {
    parts.push(`Sua dica: ${deliver('', [spin.dica === 'elim' ? 'elim4' : 'letter'])}`);
    if (result.won) parts.push(`Prêmio: ${deliver('p', result.gives)}`);
  }
  if (result.title) parts.unshift(result.title);
  result.text = parts.join('. ').replace('!.', '!');
  result.haul = csHaul;
  render();
  saveGame();
  return result;
}
/** Entrega sem o jogo na tela (ficou com a dica, fechou, recarregou, trocou de tema) e conta num aviso. */
function csSettleQuietly() {
  const result = csSettle();
  if (!result) return;
  toast(result.text, 3200);
  csCelebrate(result.haul);
}

const CS_HIT_COLORS = { ouro: '#f6c453', vermelho: '#e0203a', preto: '#f4efe6', verde: '#17b765' };
const csCenter = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; };

/** Estouro de faíscas onde um prêmio cai. */
function csBurst(box, { x, y }, color, count = 9) {
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2 + Math.random(), far = csBetween(24, 58);
    const bit = csEl('cs-faisca', `left:${x}px;top:${y}px;background:${color}`);
    box.append(bit);
    bit.animate([{ transform: 'scale(1.3)', opacity: 1 }, { transform: `translate(${Math.cos(a) * far}px, ${Math.sin(a) * far}px) scale(0)`, opacity: 0 }], { duration: csBetween(380, 640), easing: 'ease-out', fill: 'both' });
  }
}

/**
 * A entrega na tela, depois que o jogo fecha. Prêmio da roleta: a bolinha quica de tecla em tecla, e cada uma vira
 * na cor apostada. Prêmio do caça-níquel: fichas voam até as teclas, que giram como rolos. Letra revelada: a casa
 * roda as letras até parar na certa. Tentativa de volta: a linha acende.
 */
function csCelebrate(haul) {
  if (!haul || !haul.kind || motionReduced()) return;
  const box = csFront(4200), color = CS_HIT_COLORS[haul.color], wheel = haul.color !== 'ouro';
  const keys = haul.keys.map(ch => document.querySelector(`#kb [data-k="${ch}"]`)).filter(Boolean);
  const gap = wheel ? 230 : 130, from = { x: window.innerWidth / 2, y: window.innerHeight * 0.2 };
  const lit = { background: color, color: '#17090e', opacity: 1 };
  keys.forEach((key, i) => {
    const at = 320 + i * gap;
    key.animate(wheel
      ? [{ ...lit, transform: 'none' }, { ...lit, transform: 'translateY(5px) rotateX(180deg)', offset: 0.45 }, { transform: 'rotateX(360deg)' }]
      : [{ ...lit, transform: 'none' }, { ...lit, transform: 'rotateX(720deg) scale(1.12)', offset: 0.75 }, { transform: 'rotateX(1080deg)' }],
    { duration: wheel ? 520 : 760, delay: at, easing: 'ease-out' });
    const spot = csCenter(key);
    if (!wheel) {
      const chip = csEl('cs-ficha cs-voa', '--c:#e0a83a', 'L');
      box.append(chip);
      chip.animate([{ transform: `translate(${from.x}px, ${from.y}px) scale(1.5)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${spot.x}px, ${spot.y}px) scale(.6) rotate(540deg)`, opacity: 1 }],
        { duration: 320, delay: at - 320, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'backwards' }).onfinish = () => chip.remove();
    }
    setTimeout(() => { csBurst(box, spot, color); playSound('key'); }, at);
  });
  if (wheel && keys.length) {
    const spots = keys.map(csCenter), ball = csEl('cs-quica'), total = 320 + (spots.length - 1) * gap, frames = [{ transform: `translate(${from.x}px, ${from.y}px)`, offset: 0, easing: 'ease-in' }];
    spots.forEach((p, i) => {
      frames.push({ transform: `translate(${p.x}px, ${p.y}px)`, offset: (320 + i * gap) / (total + 260), easing: 'ease-out' });
      const next = spots[i + 1] || { x: p.x + 60, y: p.y };
      frames.push({ transform: `translate(${(p.x + next.x) / 2}px, ${Math.min(p.y, next.y) - 46}px)`, offset: (320 + (i + 0.5) * gap) / (total + 260), easing: 'ease-in' });
    });
    box.append(ball);
    ball.animate([...frames, { transform: `translate(${window.innerWidth + 40}px, ${spots.at(-1).y}px)`, offset: 1 }], { duration: total + 260, fill: 'both' });
  }
  const after = 320 + keys.length * gap;
  haul.tiles.forEach((i, n) => {
    const tile = document.querySelector(`#board .row.edit .tile[data-i="${i}"]`);
    if (!tile) return;
    const r = tile.getBoundingClientRect(), reel = csEl('cs-letras', `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;font-size:${r.width * 0.5}px;line-height:${r.height}px`);
    const letters = Array.from({ length: 12 }, () => CS_ALPHABET[csRandomInt(26)]);
    reel.innerHTML = `<b>${[game.ans.n[i], ...letters].join('<br>')}</b>`;
    box.append(reel);
    reel.firstChild.animate([{ transform: 'translateY(-92.3%)' }, { transform: 'none' }], { duration: 1000 + n * 350, delay: after, easing: 'cubic-bezier(.2,.6,.2,1)', fill: 'backwards' }).onfinish = () => {
      reel.remove();
      csBurst(box, csCenter(tile), CS_HIT_COLORS.ouro, 16);
      playSound('trava');
    };
  });
  if (haul.back) {
    const row = document.querySelectorAll('#board .row')[availableRows() - 1];
    if (row) {
      const r = row.getBoundingClientRect(), sign = csEl('cs-volta', `left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px`, '+1 tentativa');
      box.append(sign);
      sign.animate([{ transform: 'translate(-50%, -50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1.1)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%, -50%)', opacity: 1, offset: 0.75 }, { transform: 'translate(-50%, -110%)', opacity: 0 }], { duration: 1900, delay: after, fill: 'both' });
      [...row.children].forEach((tile, i) => tile.animate([{ transform: 'none' }, { transform: 'rotateX(180deg) scale(1.06)', background: '#f6c453', offset: 0.5 }, { transform: 'rotateX(360deg)' }], { duration: 620, delay: after + i * 80 }));
    }
  }
}

/** Tabela de prêmios do caça-níquel. modo: 'fun' (só chances), 'normal' (bônus além da dica) ou
 * 'aposta' (o que sai ao apostar a dica garantida). */
const csOddsHtml = (modo = 'normal') => {
  const aposta = modo === 'aposta', fun = modo === 'fun';
  const linhas = CS_PRIZES.map((p, i) => [p, i]).filter(([p]) => fun || (aposta ? p.aposta.length : p.gives.length));
  const legenda = aposta ? 'Se apostar a dica' : fun ? 'Chances' : 'Prêmios, além da dica';
  const fora = aposta ? 'Perde a dica' : fun ? 'Não combinou' : 'Só a dica';
  return `<table class="cs-tabela"><caption>${legenda}</caption><tbody>${linhas.map(([p, i]) =>
    `<tr data-premio="${i}"><th scope="row"><span class="cs-trio">${csSymbol(p.id).repeat(p.n)}</span><span class="cs-so-leitor">${p.name}</span></th><td>${fun ? p.name : aposta ? p.apostaText : p.text}</td><td>${csPercent(CS_ODDS[i])}</td></tr>`).join('')}
    <tr><th scope="row">Outros</th><td>${fora}</td><td>${csPercent(aposta ? 100 - linhas.reduce((n, [, i]) => n + CS_ODDS[i], 0) : CS_NOTHING)}</td></tr></tbody></table>`;
};
const csWheelRulesHtml = (modo = 'normal') => {
  const aposta = modo === 'aposta', fun = modo === 'fun';
  const legenda = aposta ? 'Se apostar a dica' : fun ? 'Chances' : 'Prêmios, além da dica';
  return `<table class="cs-tabela"><caption>${legenda}</caption><tbody>${CS_COLORS.map(c =>
    `<tr><th scope="row"><i class="cs-cor ${c.id}"></i>${c.name}</th><td>${fun ? `${c.homes} casas em 26` : aposta ? c.apostaText : c.text}</td><td>${csPercent(c.homes * 100 / 26)}</td></tr>`).join('')}
    ${fun ? '' : `<tr><th scope="row">Errou</th><td colspan="2">${aposta ? 'Perde a dica' : 'Só a dica'}</td></tr>`}</tbody></table>`;
};

/** Um pedaço da fita com `size` casas depois da linha; a casa `stop` fica na posição 1 (a da linha, no fim do giro). */
const csStripHtml = (stop, size) => Array.from({ length: size + 2 }, (_, i) => csSymbol(CS_STRIP[(stop - 1 + i + CS_STRIP.length) % CS_STRIP.length])).join('');
/** Um rolo parado numa casa qualquer. */
const csReel = stop => `<span class="cs-rolo"><span class="cs-fita" data-casa="${stop}">${csStripHtml(stop, 1)}</span></span>`;
/** Onde os rolos esperam: um trio qualquer sem prêmio, para a máquina parada não parecer ganhadora. */
function csIdleStops() {
  let stops;
  do stops = [0, 1, 2].map(() => csRandomInt(CS_STRIP.length)); while (csPrizeOf(stops.map(i => CS_STRIP[i])) >= 0);
  return stops;
}
const csStripAt = i => `translateY(calc(var(--cs-cel) * ${-i} + var(--cs-folga)))`;

/** Gira a roleta de `box` até a bola parar na letra `index` (0 = A). Parado: já mostra o resultado. */
function csSpinWheel(box, index) {
  const plate = box.querySelector('.cs-prato'), ball = box.querySelector('.cs-bola');
  const turn = csBetween(0, 360), rest = ((index * 360 / 26 + CS_WHEEL_TILT + turn) % 360 + 360) % 360;
  const pose = (deg, far) => `rotate(${deg}deg) translateY(calc(var(--r) * ${-far}))`;
  plate.style.transform = `rotate(${turn}deg)`;
  ball.style.transform = pose(rest, 0.5);
  if (motionReduced()) return;
  const easing = 'cubic-bezier(.12,.6,.2,1)', duration = CS_BALL_MS;
  plate.animate([{ transform: `rotate(${turn - 1440}deg)` }, { transform: `rotate(${turn}deg)` }], { duration, easing });
  // a bola corre ao contrário, por fora, e cai para as casas perto do fim
  ball.animate([{ transform: pose(rest + 2520, 0.86) }, { transform: pose(rest + 330, 0.86), offset: 0.72 }, { transform: pose(rest + 60, 0.55), offset: 0.9 }, { transform: pose(rest, 0.5) }], { duration, easing });
}

/** O que muda de um jogo para o outro. `run` começa a jogada (já sorteada) e devolve quanto ela dura (ms). */
const CS_GAMES = {
  rolos: {
    title: 'Jackpot', name: 'Caça-níquel', invite: 'A letra revelada já é sua. Quer tentar um prêmio junto?', play: 'Girar', rules: csOddsHtml,
    stage: () => `<div class="cs-visor" aria-hidden="true">${csIdleStops().map(csReel).join('')}<i class="cs-linha"></i></div>`,
    run(panel, spin) {
      const still = motionReduced(), total = CS_STRIP.length;
      panel.querySelectorAll('.cs-fita').forEach((strip, i) => {
        // a fita continua de onde estava: o tamanho do giro é o que falta até a casa sorteada, mais umas voltas
        const stop = spin.paradas[i], size = ((+strip.dataset.casa - stop + 1) % total + total) % total + total * (2 + i);
        strip.innerHTML = csStripHtml(stop, size);
        if (still) return;
        strip.animate([{ transform: csStripAt(size), easing: 'cubic-bezier(.3,.1,.35,1)' }, { transform: csStripAt(0.72), offset: 0.93 }, { transform: csStripAt(1) }], { duration: CS_STOPS[i] });
        setTimeout(() => { if (panel.isConnected) playSound('trava'); }, CS_STOPS[i] * 0.93);
      });
      if (!still) playSound('giro');
      return still ? 250 : CS_STOPS[2] + 180;
    },
  },
  roleta: {
    title: 'Roleta', name: 'Roleta', invite: 'As 4 letras erradas fora já são suas. Quer tentar um prêmio junto?', play: 'Lançar a bola', rules: csWheelRulesHtml,
    stage: () => `<div class="cs-pano" aria-hidden="true"><span class="cs-roleta">${csWheel()}</span></div>
      <div class="cs-apostas" role="group" aria-label="Cor da aposta">${CS_COLORS.map(c => `<button class="cs-aposta ${c.id}" data-cs-cor="${c.id}" aria-pressed="false">${c.name}</button>`).join('')}</div>`,
    run(panel, spin) {
      csSpinWheel(panel, CS_ALPHABET.indexOf(spin.letra));
      if (motionReduced()) return 250;
      playSound('roleta');
      return CS_BALL_MS + 150;
    },
  },
};

/**
 * O jogo na tela. Com a dica de uma partida (`spin` é o game.giro), a pessoa escolhe entre só ficar com ela e
 * tentar um prêmio junto; `fun` é só visual: nada da partida muda, e isso fica escrito no alto.
 */
function csOpenGame(spin, fun = false) {
  const played = game, g = CS_GAMES[spin.jogo], wheel = spin.jogo === 'roleta';
  const lamps = `<span class="cs-lampadas">${'<i></i>'.repeat(11)}</span>`;
  const tabs = Object.entries(CS_GAMES).map(([id, other]) => `<button class="cs-aba" data-cs-jogo="${id}" aria-pressed="${id === spin.jogo}">${other.name}</button>`).join('');
  openModal(`<div class="cs-maquina cs-de-${spin.jogo}" data-estado="pronta">
    <div class="cs-topo">${lamps}<h2>${g.title}</h2>${lamps}</div>
    <div class="cs-corpo">
      ${fun ? `<div class="cs-diversao"><b>Só por diversão</b><span>Não muda nada na sua partida.</span></div><div class="cs-abas" role="group" aria-label="Jogo">${tabs}</div>` : ''}
      ${g.stage()}
      <p class="cs-led" role="status">${fun ? (wheel ? 'Em que cor a bola vai parar?' : 'Boa sorte!') : g.invite}</p>
      <div class="cs-botoes">${fun ? '' : `<button class="cs-ficar" data-cs-ficar autofocus>Só a dica</button>`}<button class="cs-girar" data-cs-girar${wheel ? ' disabled' : ''}${fun ? ' autofocus' : ''}>${wheel ? 'Escolha uma cor' : g.play}</button></div>
      ${g.rules(fun ? 'fun' : 'normal')}
    </div>
    ${wheel ? '' : '<button class="cs-alavanca" data-cs-girar tabindex="-1" aria-hidden="true"><i></i></button>'}
  </div>`);
  playSound('chegada');
  const panel = $('#md .cs-maquina'), led = panel.querySelector('.cs-led');
  let haul = null, rodando = false;                // o que entregar na festa do tabuleiro; se um giro está em andamento

  if (!fun) {
    // fechou (X, Esc ou toque fora): a dica é dela; se jogou, com o que foi sorteado (ou nada, se apostou a dica e perdeu)
    const leave = () => {
      if ($('#ov').classList.contains('on') && panel.isConnected) return;
      watch.disconnect();
      if (game !== played) return;
      if (!spin.pago) csSettleQuietly();
      else csCelebrate(haul);
    };
    const watch = new MutationObserver(leave);
    watch.observe($('#ov'), { attributes: true, attributeFilter: ['class'] });
    watch.observe($('#md'), { childList: true });
  }

  const botoes = html => {
    panel.querySelector('.cs-botoes').innerHTML = html;
    panel.querySelector('.cs-botoes button')?.focus({ preventScroll: true });
  };
  const trocaRegras = modo => { const t = panel.querySelector('.cs-tabela'); if (t) t.outerHTML = g.rules(modo); };

  /** Mostra o resultado do giro e decide os botões: ganhou/aposta terminada → entrega; perdeu a rodada 1 → oferece apostar a dica. */
  const reveal = () => {
    const out = csOutcome(spin);
    panel.dataset.estado = out.won ? 'ganhou' : 'nada';
    if (out.big) panel.classList.add('sorte-grande');
    if (out.prize >= 0 && out.won) panel.querySelector(`[data-premio="${out.prize}"]`)?.classList.add('saiu');
    playSound(out.big ? 'jackpot' : out.won ? 'premio' : 'nada');
    vibrate(out.big ? [60, 60, 60, 60, 160] : out.won ? 60 : 15);
    if (out.big) csJackpot(spin.jogo === 'roleta' ? 'VERDE' : '777');
    else if (out.won) csChipRain(26, 3000);
    if (fun) {
      led.textContent = out.title;
      botoes('<button class="cs-girar" data-cs-denovo>Jogar de novo</button><button class="cs-ficar" data-cs-voltar>Voltar ao jogo</button>');
      return;
    }
    // perdeu a rodada 1 e ainda não apostou a dica: ficar com ela ou apostá-la por um giro a mais (tudo ou nada)
    if (!spin.allin && !out.won) {
      led.textContent = `${out.title} A dica revelada ainda é sua: fique com ela ou aposte por um giro a mais.`;
      trocaRegras('aposta');
      botoes('<button class="cs-ficar" data-cs-ficar-dica autofocus>Ficar com a dica</button><button class="cs-girar" data-cs-aposta>Apostar a dica</button>');
      return;
    }
    const r = csSettle();                          // ganhou a rodada 1, ou a aposta da dica terminou
    haul = r.haul;
    led.textContent = r.text;
    botoes('<button class="cs-girar" data-cs-voltar>Voltar ao jogo</button>');
  };

  const play = (allin = false) => {
    if (rodando || (!allin && panel.dataset.estado !== 'pronta') || panel.querySelector('.cs-girar')?.disabled) return;
    rodando = true;
    if (allin) { spin.allin = true; panel.classList.remove('sorte-grande'); }
    panel.dataset.estado = 'girando';
    csDrawGame(spin, panel.querySelector('.cs-aposta[aria-pressed="true"]')?.dataset.csCor);
    if (!fun) { spin.aposta = true; saveGame(); }  // guardado antes de girar: recarregar ou fechar não muda o resultado
    panel.querySelectorAll('.cs-aposta, .cs-botoes button, .cs-aba').forEach(b => { b.disabled = true; });
    panel.querySelectorAll('.saiu').forEach(e => e.classList.remove('saiu'));
    led.textContent = allin ? 'Tudo ou nada…' : 'Girando…';
    setTimeout(() => { rodando = false; reveal(); }, g.run(panel, spin));
  };
  /** Aposta a cor na roleta: a ficha vai para a cor escolhida e a bola fica liberada. */
  const bet = button => {
    panel.querySelectorAll('.cs-aposta').forEach(b => b.setAttribute('aria-pressed', b === button));
    const go = panel.querySelector('.cs-girar');
    go.disabled = false;
    go.textContent = g.play;
    playSound('key');
  };
  $('#md').onclick = e => {
    const color = e.target.closest('[data-cs-cor]'), tab = e.target.closest('[data-cs-jogo]');
    if (color && !color.disabled) bet(color);
    else if (tab && !tab.disabled) csOpenFun(tab.dataset.csJogo);
    else if (e.target.closest('[data-cs-ficar-dica]')) { const r = csSettle(); haul = r.haul; led.textContent = r.text; botoes('<button class="cs-girar" data-cs-voltar>Voltar ao jogo</button>'); }
    else if (e.target.closest('[data-cs-aposta]')) play(true);
    else if (e.target.closest('[data-cs-girar]')) play();
    else if (e.target.closest('[data-cs-denovo]')) csOpenFun(spin.jogo);
    else if (e.target.closest('[data-cs-ficar], [data-cs-voltar]')) closeModal();
  };
}

/** Joga por jogar, em qualquer modo e a qualquer hora: não toca na partida, nas estatísticas nem no placar. */
const csOpenFun = (which = 'rolos') => csOpenGame({ jogo: which }, true);

/** Pediram uma dica: cobra a tentativa e pergunta se a pessoa quer tentar um prêmio junto. Devolve se assumiu. */
function csTakeHint(kind) {
  if (kind === 'ctx' || !csCanSpin(game)) return false;   // a pista do tema não tem o que apostar
  if (!(kind === 'elim' ? csElimOptions() : csUnknown()).length) return false;   // nada a dar: o jogo avisa e não cobra
  csSettle();                                   // uma dica anterior ainda por entregar (não deveria sobrar)
  game.giro = { jogo: kind === 'elim' ? 'roleta' : 'rolos', dica: kind, aposta: false, pago: false };
  chargeHint();
  const played = game;
  setTimeout(() => {
    if (game !== played || played.giro.pago) return;
    // já abriu outra janela, acabou a partida ou trocou de tema: entrega a dica sem perguntar
    if (isModalOpen() || played.over || shownThemeFx() !== THEME_FX.cassino) csSettleQuietly();
    else csOpenGame(played.giro);
  }, CS_OPEN_DELAY);
  return true;
}

/** Botão do salão no alto da tela, só com o tema em uso. Devolve o que o tira. */
function csLobbyButton() {
  const button = document.createElement('button');
  button.className = 'ib cs-entrada';
  button.setAttribute('aria-label', 'Jogar no cassino por diversão');
  button.title = 'Cassino, só por diversão';
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="13" height="13" rx="3"/><path d="M19 9l2 1.2a2 2 0 0 1 .7 2.7l-4.300 7.400a2 2 0 0 1-2.700.7L10.500 18.600"/><path d="M6.700 6.700h.01M12.300 6.700h.01M9.500 9.500h.01M6.700 12.300h.01M12.300 12.300h.01"/></svg>';
  button.addEventListener('click', () => csOpenFun());
  document.querySelector('#bStats')?.before(button);
  return () => button.remove();
}

/** Recarregou com uma dica por entregar: ela (ou o resultado da aposta) sai agora (espera a partida abrir e as janelas fecharem). */
function csPayPending(tries = 0) {
  const pending = csCanSpin(game) && game.giro && !game.giro.pago;
  if (game && !pending) return;
  if (!game || isModalOpen()) {
    if (tries < 40) setTimeout(() => csPayPending(tries + 1), 800);
    return;
  }
  csSettleQuietly();
}

THEME_FX.cassino = {
  words: Object.fromEntries(Object.entries(CS_WORDS).map(([word, id]) => [word, () => csRunEvent(id)])),
  start(layer) {
    if (motionReduced()) layer.classList.add('quieto');
    layer.innerHTML = `<span class="cs-cena"></span>
      <span class="cs-feixe a"></span><span class="cs-feixe b"></span>
      ${csDust()}
      <span class="cs-penumbra"></span>
      <span class="cs-faixa"><span>${CS_TICKER.repeat(2)}</span></span>`;
    const pause = () => layer.classList.toggle('pausado', document.hidden);
    pause();
    document.addEventListener('visibilitychange', pause);
    const unscene = csScene(layer), unbutton = csLobbyButton(), uneasy = motionReduced() ? () => {} : csEaseOff(layer);
    csPayPending();
    return () => {
      unscene();
      unbutton();
      uneasy();
      document.removeEventListener('visibilitychange', pause);
      document.querySelectorAll('.cs-frente').forEach(el => el.remove());
    };
  },
  sound(kind, kit) {
    const play = CS_SOUNDS[kind];
    if (!play) return false;
    play(kit);
    return true;
  },
  moment(name) {
    if (name === 'derrota') playSound('derrota');
    if (motionReduced()) return;
    const layer = document.querySelector('.decor-cassino:not(.decor-out)');
    if (name === 'erro') csFlash(document.querySelector('#board .row.edit'), 'cs-trava', 420);
    if (name === 'derrota') csFlash(layer, 'cs-fim', 4200);
    if (name === 'vitoria') { csFlash(layer, 'cs-festa', 4000); csChipRain(80, 4200); }
  },
  hint: csTakeHint,
  stamp(tries, rows) {
    const luck = tries === 1 ? 'na primeira jogada' : tries <= 3 ? 'mão de mestre' : tries < rows ? 'a casa paga' : 'na última ficha';
    return { cls: 'stamp-cs', html: `<div><small>tentativa ${tries} de ${rows}</small><b>JACKPOT</b><em>${luck}</em></div>` };
  },
};
