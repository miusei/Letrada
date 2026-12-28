// Efeito do tema Cassino (secreto): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Por dentro de um cassino clássico de Las Vegas, renderizado em 3D: caça-níqueis dos dois lados, mármore,
// lustres de cristal, letreiros e mesas. Em cima da imagem, só luz: lâmpadas que cintilam no lugar certo,
// holofotes, poeira dourada, a câmera avançando bem devagar e a faixa de recados (telas largas).
// Só dele: casas como janelas de rolo, teclas como botões acesos (css/temas/cassino.css), sons sintetizados,
// eventos por palavra (CS_EVENTS), chuva de fichas na vitória e as luzes caindo na derrota.
// Os jogos: jogando sozinho, cada dica dá um giro no caça-níquel ou uma bola na roleta (CS_GAMES). É só um extra:
// a dica vale do mesmo jeito, nada se aposta nem se perde, e as chances ficam à vista. Fora: Palavra do dia,
// torneio, online, coop, versus, Speedrun e várias palavras (csCanSpin).
// Leve: animação contínua só com transform e opacity; tudo para com a aba escondida.
// Parado ("Reduzir animações"): o salão aceso e quieto, e a máquina mostra o resultado direto.

/* ---------- O salão ----------
   Imagem renderizada em 3D para o tema (img/temas/cassino-*.webp), em pé ou deitada conforme a tela. Por cima
   dela, na mesma caixa (as posições são em % da imagem), as lâmpadas cintilam em três turnos. */
const CS_SCENES = {
  larga: { src: 'img/temas/cassino-larga.webp', glints: [[7.8, 12.8, 15], [7.9, 22.9, 15], [7.9, 18.9, 15], [90.2, 10.3, 14], [90.2, 17.1, 14], [88.7, 24.1, 14], [12.2, 23.4, 14], [13.5, 11.7, 14], [85.9, 11.1, 14], [84.5, 24.5, 14], [16.3, 23.9, 14], [17.6, 12.4, 14], [81.8, 11.8, 14], [80.4, 25.0, 14], [20.3, 24.3, 14], [21.5, 13.1, 14], [77.7, 12.5, 14], [76.4, 25.4, 14], [24.1, 24.8, 13], [25.3, 13.7, 13], [73.9, 13.2, 13], [72.6, 25.9, 13], [72.6, 21.7, 13], [72.6, 15.5, 13], [27.8, 25.2, 13], [29.0, 14.4, 13], [29.0, 19.9, 13], [31.3, 15.6, 12], [64.0, 15.6, 12], [32.2, 20.8, 12], [63.5, 20.8, 12], [40.4, 17.1, 12], [33.2, 25.7, 11], [63.1, 25.7, 11], [40.2, 22.3, 11], [69.9, 22.3, 11], [35.4, 30.2, 11], [64.6, 30.2, 11], [57.1, 19.3, 11], [43.2, 20.1, 11], [39.4, 27.0, 11], [37.4, 30.7, 11], [67.6, 27.0, 11], [31.1, 24.2, 10], [58.7, 24.2, 10], [61.7, 28.2, 10], [37.8, 25.9, 10], [33.3, 23.0, 10], [65.5, 23.3, 10], [48.4, 28.0, 8], [48.5, 31.3, 8], [54.1, 28.7, 8], [73.1, 35.8, 8], [73.1, 31.7, 8], [27.5, 30.7, 8], [27.5, 35.8, 8], [27.5, 33.8, 8], [71.8, 29.8, 8], [48.7, 34.3, 7], [71.1, 35.8, 7], [29.5, 35.9, 7], [30.1, 29.9, 7], [69.8, 29.9, 7], [69.2, 35.9, 7], [53.5, 31.9, 7], [31.5, 35.9, 7]] },
  alta: { src: 'img/temas/cassino-alta.webp', glints: [[0.2, 25.7, 7], [0.3, 29.5, 7], [5.8, 26.6, 7], [83.1, 26.6, 7], [7.9, 30.1, 7], [82.0, 30.1, 7], [27.3, 27.6, 7], [10.1, 33.4, 6], [81.1, 33.4, 6], [26.8, 31.1, 6], [97.1, 31.1, 6], [15.5, 36.5, 6], [84.5, 36.5, 6], [66.8, 29.1, 6], [34.0, 29.6, 6], [29.4, 32.0, 6], [96.3, 32.0, 6], [24.8, 34.3, 6], [20.2, 36.9, 6], [91.7, 34.3, 6], [87.1, 36.9, 6], [5.2, 32.4, 6], [70.5, 32.4, 6], [14.5, 35.2, 6], [77.7, 35.2, 6], [21.0, 33.6, 5], [10.4, 31.6, 5], [70.7, 31.6, 5], [86.7, 31.8, 5], [46.3, 35.1, 5], [46.6, 37.2, 5], [59.7, 35.5, 5], [47.0, 39.3, 5], [1.4, 40.4, 5], [3.0, 36.3, 5], [96.9, 36.3, 5], [95.4, 40.4, 5], [58.3, 37.7, 5], [6.1, 40.4, 5], [7.7, 36.4, 5], [92.3, 36.4, 5], [90.8, 40.5, 5], [10.8, 40.5, 5], [12.3, 36.5, 5], [86.2, 40.5, 5], [15.4, 40.5, 5], [50.0, 41.4, 5], [37.7, 36.2, 5], [81.7, 40.6, 5], [19.9, 40.6, 5], [78.7, 36.6, 5], [21.4, 38.6, 5], [77.3, 40.6, 5], [77.3, 38.6, 5], [62.3, 36.4, 5], [55.8, 39.7, 5], [52.6, 41.5, 5], [41.4, 38.3, 5], [47.2, 40.1, 5], [51.0, 38.8, 5], [43.1, 37.4, 5], [55.0, 37.5, 5], [29.7, 38.9, 5], [65.7, 38.9, 5], [30.2, 40.2, 5], [65.5, 40.2, 5]] },
};

/** Um turno de lâmpadas: vários brilhos num elemento só (uma animação para todos). Cada brilho é [x %, y %, raio px]. */
const csGlints = (list, turn) => `<span class="cs-cintila" style="--d:${(-turn * 1.1).toFixed(1)}s;background:${list.filter((_, i) => i % 3 === turn)
  .map(([x, y, r]) => `radial-gradient(circle ${r}px at ${x}% ${y}%,rgba(255,244,214,.95),rgba(255,196,96,.4) 34%,transparent)`).join()}"></span>`;

/** Põe na camada a imagem certa para a tela e troca quando ela gira. Devolve o que desliga isso. */
function csScene(layer) {
  const box = layer.querySelector('.cs-cena'), tall = window.matchMedia('(max-aspect-ratio: 4/5)');
  const draw = () => {
    const scene = CS_SCENES[tall.matches ? 'alta' : 'larga'];
    box.classList.toggle('alta', tall.matches);
    box.innerHTML = `<img src="${scene.src}" alt="" decoding="async">${[0, 1, 2].map(turn => csGlints(scene.glints, turn)).join('')}`;
    const img = box.querySelector('img');
    img.decode().catch(() => {}).then(() => box.classList.add('pronta'));   // aparece inteira, sem carregar em faixas
  };
  draw();
  tall.addEventListener('change', draw);
  return () => tall.removeEventListener('change', draw);
}

/** Poeira dourada no ar, na luz dos lustres. */
const csDust = () => Array.from({ length: csNarrow() ? 9 : 18 }, () =>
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

/* ---------- Os jogos das dicas: caça-níquel (Revelar e Tema) e roleta (Eliminar) ----------
   Justos de propósito: o acaso vem do gerador do navegador para criptografia, cada rolo para sozinho numa
   casa da fita (a mesma que se vê girando), a bola tem a mesma chance em cada letra, e o prêmio é o que cair.
   Nada olha o placar, a conta ou as jogadas anteriores. A tabela de chances é contada a partir da fita. */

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
  limao: '<ellipse cx="32" cy="33" rx="21" ry="16" fill="#f5d92e" stroke="#b39408" stroke-width="2" transform="rotate(-24 32 33)"/><path d="M50 22l6-4" stroke="#b39408" stroke-width="5" stroke-linecap="round"/><path d="M20 32c2-6 8-9 13-10" stroke="#fffbd0" stroke-width="3" fill="none" stroke-linecap="round"/>',
};
const csSymbol = id => `<svg viewBox="0 0 64 64" aria-hidden="true">${CS_SYMBOLS[id]}</svg>`;

/** A fita de cada rolo: 10 casas, igual nos três. */
const CS_STRIP = ['sete', 'cereja', 'sino', 'ferradura', 'cereja', 'limao', 'sete', 'sino', 'cereja', 'ferradura'];
/** Os prêmios, do maior para o menor: `n` símbolos iguais entre os três. */
const CS_PRIZES = [
  { id: 'sete', n: 3, name: 'Três setes', text: 'Tentativa de volta e mais uma letra', gives: ['back', 'letter'] },
  { id: 'sino', n: 3, name: 'Três sinos', text: 'Tentativa de volta e menos 4 letras', gives: ['back', 'elim4'] },
  { id: 'ferradura', n: 3, name: 'Três ferraduras', text: 'Tentativa de volta e menos 2 letras', gives: ['back', 'elim2'] },
  { id: 'cereja', n: 3, name: 'Três cerejas', text: 'Tentativa de volta', gives: ['back'] },
  { id: 'sete', n: 2, name: 'Dois setes', text: 'Menos 4 letras no teclado', gives: ['elim4'] },
  { id: 'sino', n: 2, name: 'Dois sinos', text: 'Menos 3 letras no teclado', gives: ['elim3'] },
  { id: 'cereja', n: 2, name: 'Duas cerejas', text: 'Menos 2 letras no teclado', gives: ['elim2'] },
];
/** O prêmio de três símbolos (posição em CS_PRIZES) ou -1. */
const csPrizeOf = trio => CS_PRIZES.findIndex(p => trio.filter(id => id === p.id).length === p.n);

/** Chance de cada prêmio, em %: conta as 1.000 combinações das três fitas. */
const CS_ODDS = (() => {
  const count = CS_PRIZES.map(() => 0);
  CS_STRIP.forEach(a => CS_STRIP.forEach(b => CS_STRIP.forEach(c => { const i = csPrizeOf([a, b, c]); if (i >= 0) count[i]++; })));
  return count.map(n => n * 100 / CS_STRIP.length ** 3);
})();
const CS_NOTHING = 100 - CS_ODDS.reduce((sum, n) => sum + n, 0);
const csPercent = n => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

const CS_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CS_WHEEL_TILT = -17.19;                   // no desenho do prato, onde está o A (graus, a partir do alto)
const CS_STOPS = [1100, 1700, 2400];            // quando cada rolo para
const CS_BALL_MS = 4300;
const CS_OPEN_DELAY = 750;                      // deixa ver o efeito da dica antes de o jogo chegar
const CS_EXTRA_MAX = 2;                         // jogadas a mais por partida, vendo anúncio (quando estiver ligado)

/** Só jogando sozinho, fora do que vale ranking ou disputa. */
const csCanSpin = g => !!g && !g.over && !g.coop && !g.vs && !g.arb && !g.xa && !g.corrida && !g.tor
  && g.mode !== 'daily' && g.mode !== 'torneio' && !isOnline();

/** Letras que ainda dá para eliminar, das mais comuns para as menos. */
function csElimOptions() {
  const states = keyboardStates();
  return [...LETTERS_BY_FREQUENCY].filter(ch => !game.ans.n.includes(ch) && states[ch] !== 'a');
}
/** Posições que a pessoa ainda não conhece. */
const csUnknown = () => { const known = knownPositions(); return [...Array(game.L).keys()].filter(i => !known.has(i)); };

/** Mostra a letra de uma posição, como a dica Revelar. */
function csReveal(i) {
  game.rev[i] = game.ans.n[i];
  const text = `${i + 1}ª letra: ${displayLetters(game.ans.w)[i]}`;
  game.log.push(text);
  return text;
}
/** Tira letras do teclado, como a dica Eliminar. */
function csRemove(letters) {
  if (!letters.length) return '';
  game.elim.push(...letters);
  game.log.push(`Sem ${letters.join(', ')}`);
  flashKeys(letters);
  return `sem ${letters.join(', ')}`;
}

/** O que cada bônus faz; devolve o texto do que saiu ou '' se não havia o que dar. */
const CS_GIVE = {
  back() {
    if (!game.blocked) return '';
    game.blocked--;
    return 'tentativa de volta';
  },
  letter() {
    const free = csUnknown();
    return free.length ? csReveal(free[csRandomInt(free.length)]) : '';
  },
  elim4: () => csRemove(csElimOptions().slice(0, 4)),
  elim3: () => csRemove(csElimOptions().slice(0, 3)),
  elim2: () => csRemove(csElimOptions().slice(0, 2)),
};

/** Paga o caça-níquel. */
function csPayReels({ paradas }) {
  const prize = CS_PRIZES[csPrizeOf(paradas.map(i => CS_STRIP[i]))];
  if (!prize) return '';
  const got = prize.gives.map(k => CS_GIVE[k]()).filter(Boolean);
  // sem o que dar (tudo já eliminado, por exemplo), vale o primeiro bônus que ainda servir
  if (!got.length) got.push(CS_GIVE.back() || CS_GIVE.elim2() || CS_GIVE.letter());
  return `${prize.name}: ${got.filter(Boolean).join(' e ')}`;
}

/** Paga a roleta: a letra que caiu é testada na palavra. */
function csPayWheel({ letra }) {
  const spot = csUnknown().find(i => game.ans.n[i] === letra);
  if (spot !== undefined) return `Caiu ${letra}, e tem na palavra! ${csReveal(spot)}`;
  if (csElimOptions().includes(letra)) { csRemove([letra]); return `Caiu ${letra}: não tem na palavra, saiu do teclado`; }
  return '';
}

/** Paga a jogada guardada na partida (uma vez só) e devolve o texto do resultado ('' = nada). */
function csSettle() {
  const spin = game && game.giro;
  if (!spin || spin.pago) return '';
  spin.pago = true;
  const text = game.over ? '' : (spin.jogo === 'roleta' ? csPayWheel : csPayReels)(spin);
  if (text) render();
  saveGame();
  return text;
}

/** Sorteia e guarda na partida antes de girar: recarregar ou fechar não perde nem repete o sorteio. */
function csNewSpin(which, extra = false) {
  const drawn = which === 'roleta' ? { letra: CS_ALPHABET[csRandomInt(26)] } : { paradas: [0, 1, 2].map(() => csRandomInt(CS_STRIP.length)) };
  game.giro = { jogo: which, ...drawn, pago: false, extras: ((game.giro && game.giro.extras) || 0) + (extra ? 1 : 0) };
  saveGame();
}

const csOddsHtml = () => `<table class="cs-tabela"><caption>Prêmios e chances</caption><tbody>${CS_PRIZES.map((p, i) =>
  `<tr data-premio="${i}"><th scope="row"><span class="cs-trio">${csSymbol(p.id).repeat(p.n)}</span><span class="cs-so-leitor">${p.name}</span></th><td>${p.text}</td><td>${csPercent(CS_ODDS[i])}</td></tr>`).join('')}
  <tr><th scope="row">Outros</th><td>Fica só com a dica</td><td>${csPercent(CS_NOTHING)}</td></tr></tbody></table>`;
const csWheelRulesHtml = () => `<div class="cs-regras"><p>Cada letra tem a mesma chance: 1 em 26.</p><ul>
  <li><b>Está na palavra:</b> aparece no lugar certo.</li><li><b>Não está:</b> sai do teclado.</li><li><b>Você já sabia:</b> não ganha nada.</li></ul></div>`;

/** A fita de um rolo, girando de cima para baixo até a casa sorteada (a segunda daqui). */
function csReel(stop, reel) {
  const turns = 2 + reel, size = turns * CS_STRIP.length;
  const at = i => CS_STRIP[(stop - 1 + i + CS_STRIP.length) % CS_STRIP.length];
  return `<span class="cs-rolo"><span class="cs-fita" data-n="${size}">${Array.from({ length: size + 2 }, (_, i) => csSymbol(at(i))).join('')}</span></span>`;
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

/** O que muda de um jogo para o outro. `run` começa a jogada e devolve quanto ela dura (ms). */
const CS_GAMES = {
  rolos: {
    title: 'Jackpot', invite: 'Sua dica ganhou um giro!', button: 'Girar', busy: 'Girando…', none: 'Nada desta vez. A dica continua valendo', again: 'Mais um giro',
    rules: csOddsHtml,
    stage: spin => `<div class="cs-visor" aria-hidden="true">${spin.paradas.map(csReel).join('')}<i class="cs-linha"></i></div>`,
    ready(panel) { panel.querySelectorAll('.cs-fita').forEach(s => { s.style.transform = csStripAt(+s.dataset.n); }); },
    run(panel) {
      const still = motionReduced();
      panel.querySelectorAll('.cs-fita').forEach((strip, i) => {
        if (!still) {
          strip.animate([{ transform: csStripAt(+strip.dataset.n), easing: 'cubic-bezier(.3,.1,.35,1)' }, { transform: csStripAt(0.72), offset: 0.93 }, { transform: csStripAt(1) }],
            { duration: CS_STOPS[i], fill: 'both' });
          setTimeout(() => { if (panel.isConnected) playSound('trava'); }, CS_STOPS[i] * 0.93);
        }
        strip.style.transform = csStripAt(1);
      });
      if (!still) playSound('giro');
      return still ? 250 : CS_STOPS[2] + 180;
    },
    won: spin => csPrizeOf(spin.paradas.map(i => CS_STRIP[i])),
  },
  roleta: {
    title: 'Roleta', invite: 'Sua dica vale uma bola!', button: 'Lançar a bola', busy: 'Girando…', none: '', again: 'Mais uma bola',
    rules: csWheelRulesHtml,
    stage: () => `<div class="cs-pano" aria-hidden="true"><span class="cs-roleta">${csWheel()}</span></div>`,
    ready() { /* o prato já aparece parado */ },
    run(panel, spin) {
      csSpinWheel(panel, CS_ALPHABET.indexOf(spin.letra));
      if (motionReduced()) return 250;
      playSound('roleta');
      return CS_BALL_MS + 150;
    },
    won: () => -1,
  },
};

/** Dá para oferecer mais uma jogada vendo um anúncio? (só com o anúncio com recompensa ligado: recompensa.js) */
const csMoreSpins = () => csCanSpin(game) && rewardScope() && ((game.giro && game.giro.extras) || 0) < CS_EXTRA_MAX
  && (csElimOptions().length > 0 || csUnknown().length > 0);

/** Pede um anúncio por mais uma jogada: as chances aparecem antes, como o Google exige em prêmio sorteado. */
function csOfferSpin(which) {
  const g = CS_GAMES[which];
  document.querySelectorAll('.cs-frente').forEach(el => el.remove());   // nada caindo por cima das chances
  offerReward({
    kind: 'giro',
    title: `${g.again}?`,
    text: 'Ver um anúncio curto para jogar de novo? O resultado é sorteado e pode não sair nada.',
    note: g.rules(),
    dismissed: 'Tudo bem. A jogada só sai com o anúncio até o fim',
    use: () => { if (csCanSpin(game)) { csNewSpin(which, true); csOpenGame(true); } },
  });
}

/** O jogo na tela, com o resultado já sorteado (game.giro). `auto`: começa sozinho (depois do anúncio). */
function csOpenGame(auto = false) {
  const played = game, spin = game.giro, g = CS_GAMES[spin.jogo];
  const lamps = `<span class="cs-lampadas">${'<i></i>'.repeat(11)}</span>`;
  openModal(`<div class="cs-maquina cs-de-${spin.jogo}" data-estado="pronta">
    <div class="cs-topo">${lamps}<h2>${g.title}</h2>${lamps}</div>
    <div class="cs-corpo">
      ${g.stage(spin)}
      <p class="cs-led" role="status">${g.invite}</p>
      <div class="cs-botoes"><button class="cs-girar" data-cs-girar autofocus>${g.button}</button></div>
      ${g.rules()}
    </div>
    ${spin.jogo === 'rolos' ? '<button class="cs-alavanca" data-cs-girar tabindex="-1" aria-hidden="true"><i></i></button>' : ''}
  </div>`);
  playSound('chegada');
  const panel = $('#md .cs-maquina'), led = panel.querySelector('.cs-led');
  g.ready(panel);

  // fechou antes da hora (X, Esc ou toque fora): a jogada é paga do mesmo jeito, com um aviso
  const leave = () => {
    if ($('#ov').classList.contains('on') && panel.isConnected) return;
    watch.disconnect();
    if (game !== played || spin.pago) return;
    toast(csSettle() || `Nada ${spin.jogo === 'roleta' ? `na roleta (caiu ${spin.letra})` : 'no caça-níquel'} desta vez`, 2600);
  };
  const watch = new MutationObserver(leave);
  watch.observe($('#ov'), { attributes: true, attributeFilter: ['class'] });
  watch.observe($('#md'), { childList: true });

  const finish = () => {
    if (!panel.isConnected || spin.pago || game !== played) return;
    const revealed = Object.keys(game.rev).length;
    const text = csSettle(), prize = g.won(spin);
    const big = !!text && (prize === 0 || (spin.jogo === 'roleta' && Object.keys(game.rev).length > revealed));
    panel.dataset.estado = text ? 'ganhou' : 'nada';
    if (big) panel.classList.add('sorte-grande');
    if (prize >= 0) panel.querySelector(`[data-premio="${prize}"]`).classList.add('saiu');
    led.textContent = text || g.none || `Caiu ${spin.letra}, que você já conhecia. A dica continua valendo`;
    playSound(big ? 'jackpot' : text ? 'premio' : 'nada');
    vibrate(big ? [60, 60, 60, 60, 160] : text ? 60 : 15);
    if (text) csChipRain(big ? 110 : 26, big ? 4600 : 3000);
    panel.querySelector('.cs-botoes').innerHTML = `<button class="cs-girar" data-cs-voltar>Voltar ao jogo</button>${csMoreSpins()
      ? `<button class="cs-mais" data-cs-mais>▶\uFE0E ${g.again} (anúncio)</button>` : ''}`;
    panel.querySelector('[data-cs-voltar]').focus({ preventScroll: true });
  };
  const play = () => {
    if (panel.dataset.estado !== 'pronta') return;
    panel.dataset.estado = 'girando';
    panel.querySelector('.cs-girar').disabled = true;
    led.textContent = g.busy;
    setTimeout(finish, g.run(panel, spin));
  };
  $('#md').onclick = e => {
    if (e.target.closest('[data-cs-girar]')) play();
    else if (e.target.closest('[data-cs-voltar]')) closeModal();
    else if (e.target.closest('[data-cs-mais]')) csOfferSpin(spin.jogo);
  };
  if (auto) setTimeout(() => { if (panel.isConnected) play(); }, 500);
}

/** Depois de uma dica: sorteia, guarda e traz o jogo dela. */
function csHintSpin(kind) {
  if (!csCanSpin(game)) return;
  csSettle();                                   // uma jogada anterior ainda por pagar (não deveria sobrar)
  csNewSpin(kind === 'elim' ? 'roleta' : 'rolos');
  const played = game;
  setTimeout(() => {
    if (game !== played || played.giro.pago) return;
    // já abriu outra janela, acabou a partida ou trocou de tema: paga sem o jogo na tela
    if (isModalOpen() || played.over || shownThemeFx() !== THEME_FX.cassino) { const text = csSettle(); if (text) toast(text, 2600); return; }
    csOpenGame();
  }, CS_OPEN_DELAY);
}

/** Recarregou no meio de um giro: o prêmio já sorteado sai agora (espera a partida abrir e as janelas fecharem). */
function csPayPending(tries = 0) {
  const pending = csCanSpin(game) && game.giro && !game.giro.pago;
  if (game && !pending) return;
  if (!game || isModalOpen()) {
    if (tries < 40) setTimeout(() => csPayPending(tries + 1), 800);
    return;
  }
  const text = csSettle();
  if (text) toast(text, 2600);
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
    const unscene = csScene(layer);
    csPayPending();
    return () => {
      unscene();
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
  moment(name, detail) {
    if (name === 'dica') { csHintSpin(detail); return; }
    if (name === 'derrota') playSound('derrota');
    if (motionReduced()) return;
    const layer = document.querySelector('.decor-cassino:not(.decor-out)');
    if (name === 'erro') csFlash(document.querySelector('#board .row.edit'), 'cs-trava', 420);
    if (name === 'derrota') csFlash(layer, 'cs-fim', 4200);
    if (name === 'vitoria') { csFlash(layer, 'cs-festa', 4000); csChipRain(80, 4200); }
  },
  stamp(tries, rows) {
    const luck = tries === 1 ? 'na primeira jogada' : tries <= 3 ? 'mão de mestre' : tries < rows ? 'a casa paga' : 'na última ficha';
    return { cls: 'stamp-cs', html: `<div><small>tentativa ${tries} de ${rows}</small><b>JACKPOT</b><em>${luck}</em></div>` };
  },
};
