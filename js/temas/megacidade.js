// Efeito do tema Megacidade (secreto): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Noite numa cidade sem fim, com excesso de luz: céu de névoa colorida com megatorres ao fundo, duas
// camadas de prédios com néon nas quinas e cabos pendurados, um trem elevado que passa entre elas de
// vez em quando, carros voadores, o chão molhado refletindo tudo, o telão da Vértice (megacorporação
// inventada) e letreiros pequenos no espaço livre ao lado do tabuleiro (megaRoom), o letreiro do
// hotel cápsula e, nas telas largas, o painel de anúncio e a faixa de notícias.
// O tempo muda: a chuva inclinada dura uns minutos, rareia e dá lugar ao tempo seco, com vapor
// subindo dos bueiros e das saídas no alto dos prédios; depois volta a chover (cada partida abre
// numa das duas fases, sorteada).
// Só dela: tabuleiro e teclado com cara de visor (borda de néon e cantos chanfrados, em
// css/temas/megacidade.css), um defeito de sinal ao errar, uma varredura de luz pelo tabuleiro ao
// acertar e sons sintetizados próprios.
// Leve: tudo em CSS (transform e opacity; a chuva são duas folhas que descem inteiras); o clima e o
// trem trocam por temporizadores que param, com a camada, quando a aba fica escondida.
// Certas palavras digitadas chamam eventos curtos no cenário (MEGA_EVENTS).
// No fim de cada partida, um foguete sobe atrás dos prédios até a lua (megaRocket).
// Parado ("Reduzir animações"): tempo seco, a cidade acesa, o trem parado sobre o trilho e o telão
// no primeiro anúncio.

/** Gerador de números fixo: a cidade é sempre a mesma (nada de Math.random no desenho dela). */
function megaSeq(seed) {
  let x = seed;
  return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
}

/**
 * Uma camada de prédios (SVG), com janelas acesas em padrão e antenas. `opts.extra(telhados)`, se
 * houver, desenha algo a mais por cima, sabendo onde fica o telhado de cada prédio ({x, y, w}).
 */
function megaSkyline(seed, opts) {
  const rnd = megaSeq(seed);
  const parts = [];
  const roofs = [];
  let x = -10;
  while (x < 1010) {
    const w = opts.minW + rnd() * (opts.maxW - opts.minW);
    const h = opts.minH + rnd() * (opts.maxH - opts.minH);
    const y = 300 - h;
    parts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${opts.body}"/>`);
    roofs.push({ x, y, w });
    if (rnd() < opts.windows) {
      const pattern = rnd() < 0.5 ? 'a' : 'b';
      parts.push(`<rect x="${(x + 4).toFixed(1)}" y="${(y + 8).toFixed(1)}" width="${(w - 8).toFixed(1)}" height="${(h - 8).toFixed(1)}" fill="url(#mc-${opts.id}-${pattern})"/>`);
    }
    if (rnd() < opts.antennas) {
      const ax = x + w * (0.3 + rnd() * 0.4);
      parts.push(`<path d="M${ax.toFixed(1)} ${y.toFixed(1)}v-${(12 + rnd() * 26).toFixed(1)}" stroke="${opts.body}" stroke-width="2"/>`);
      parts.push(`<circle cx="${ax.toFixed(1)}" cy="${(y - 4).toFixed(1)}" r="1.8" fill="#ff2a6d"/>`);
    }
    x += w + rnd() * opts.gap;
  }
  parts.push(megaNeon(seed, roofs, opts));
  if (opts.extra) parts.push(opts.extra(roofs));
  const windows = (name, lit) => {
    const cells = [];
    const r = megaSeq(seed + name.charCodeAt(0));
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const on = r() < lit;
        const color = on ? (r() < 0.75 ? opts.lit : opts.alt || '#7fd6ff') : opts.dark;
        cells.push(`<rect x="${col * 7 + 1}" y="${row * 9 + 1}" width="4" height="5" fill="${color}"/>`);
      }
    }
    return `<pattern id="mc-${opts.id}-${name}" width="28" height="36" patternUnits="userSpaceOnUse">${cells.join('')}</pattern>`;
  };
  return `<svg class="mc-city mc-${opts.id}" viewBox="0 0 1000 300" preserveAspectRatio="xMidYMax slice">`
    + `<defs>${windows('a', opts.litA)}${windows('b', opts.litB)}</defs>${parts.join('')}</svg>`;
}

const MEGA_NEON = ['#ff2a6d', '#00e5ff', '#f5e400', '#c04dff'];

/**
 * Excesso de luz por cima dos prédios (com um sorteio próprio, para não mexer no desenho deles):
 * tubos de néon nas quinas, faixas acesas entre andares, placas no alto e, se `opts.cables`, cabos
 * pendurados de um prédio a outro, com lanternas acesas.
 */
function megaNeon(seed, roofs, opts) {
  const rnd = megaSeq(seed * 7 + 3);
  const color = () => MEGA_NEON[Math.floor(rnd() * MEGA_NEON.length)];
  const out = [];
  roofs.forEach(({ x, y, w }) => {
    const h = 300 - y;
    if (rnd() < opts.neon) {
      const side = rnd() < 0.5 ? x + 1 : x + w - 2.6;
      out.push(`<rect x="${side.toFixed(1)}" y="${(y + 4).toFixed(1)}" width="1.6" height="${(h * (0.3 + rnd() * 0.5)).toFixed(1)}" fill="${color()}" opacity="0.85"/>`);
    }
    if (rnd() < opts.neon * 0.6) {
      out.push(`<rect x="${(x + 3).toFixed(1)}" y="${(y + 10 + rnd() * h * 0.5).toFixed(1)}" width="${(w - 6).toFixed(1)}" height="1.4" fill="${color()}" opacity="0.7"/>`);
    }
    if (w > 30 && rnd() < opts.boards) {
      const c = color();
      out.push(`<rect x="${(x + w * 0.15).toFixed(1)}" y="${(y - 11).toFixed(1)}" width="${(w * 0.7).toFixed(1)}" height="9" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="1"/>`);
    }
  });
  if (opts.cables) {
    for (let i = 0; i + 2 < roofs.length; i += 1 + Math.floor(rnd() * 2)) {
      const a = roofs[i], b = roofs[i + 2 + Math.floor(rnd() * 2)] || roofs[i + 2];
      const x1 = a.x + a.w, y1 = a.y + 6 + rnd() * 30, x2 = b.x, y2 = b.y + 6 + rnd() * 30;
      const sag = Math.max(y1, y2) + 10 + rnd() * 24;
      out.push(`<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}Q${((x1 + x2) / 2).toFixed(1)} ${sag.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="#04050c" stroke-width="1" fill="none"/>`);
      if (rnd() < 0.5) {
        for (let k = 1; k < 4; k++) {
          const u = k / 4;
          const cx = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * ((x1 + x2) / 2) + u * u * x2;
          const cy = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * sag + u * u * y2;
          out.push(`<circle cx="${cx.toFixed(1)}" cy="${(cy + 1.5).toFixed(1)}" r="1.3" fill="${color()}"/>`);
        }
      }
    }
  }
  return out.join('');
}

/** Megatorres bem ao fundo, dentro da névoa, subindo quase até o alto da tela (luz vermelha no topo). */
function megaTowers() {
  const towers = [[40, 24, 236], [178, 16, 200], [300, 28, 272], [452, 14, 190], [600, 22, 250], [742, 32, 284], [900, 18, 222]];
  const parts = towers.map(([x, w, h], i) => {
    const top = 300 - h;
    const c = MEGA_NEON[i % MEGA_NEON.length];
    return `<path d="M${x} 300H${x + w}L${x + w * 0.8} ${top}H${x + w * 0.2}Z" fill="#100a2c"/>`
      + `<rect x="${x + w / 2 - 0.5}" y="${top - 16}" width="1" height="16" fill="#100a2c"/>`
      + `<rect x="${x + w / 2 - 1.2}" y="${top - 18}" width="2.4" height="2.4" fill="#ff2a6d"/>`
      + `<rect x="${x + w / 2 - 0.6}" y="${top + 8}" width="1.2" height="${(h * 0.55).toFixed(0)}" fill="${c}" opacity="0.7"/>`
      + `<rect x="${x + w * 0.25}" y="${top + 14}" width="${w * 0.5}" height="1.6" fill="${c}" opacity="0.6"/>`;
  });
  return `<svg class="mc-city mc-torres" viewBox="0 0 1000 300" preserveAspectRatio="none">${parts.join('')}</svg>`;
}

const MEGA_TICKER = 'PREVISÃO: CHUVA ÁCIDA 92% · TRÁFEGO AÉREO LENTO NO NÍVEL 40 · VÉRTICE ANUNCIA A COMPRA DA LUA · '
  + 'LINHA MAGNÉTICA 7 COM ATRASO · COTA DE OXIGÊNIO RENOVADA ATÉ SEXTA · APAGÃO PROGRAMADO NO SETOR SUL · '
  + 'PALAVRA NOVA À MEIA-NOITE · BOA NOITE, MEGACIDADE · ';

/* ---------- O telão da megacorporação (inventada) e os letreiros pequenos ---------- */
const MEGA_CORP = 'VÉRTICE';
/** Marca da Vértice: um V de duas lâminas com um losango em cima. */
const MEGA_LOGO = '<svg class="mc-logo" viewBox="0 0 40 40"><path d="M3 9h9l8 17 8-17h9L23 37h-6Z" fill="currentColor"/>'
  + '<path d="M20 2l5 5-5 5-5-5Z" fill="#ff2a6d"/></svg>';
/** Anúncios do telão, em loop lento: [palavra do telão estreito, título, linha de baixo]. */
const MEGA_ADS = [
  ['CONSUMA', MEGA_CORP, 'tudo é nosso. inclusive você.'],
  ['RESPIRE', 'AR EM LATA', 'agora com 21% de oxigênio'],
  ['DURMA', 'SONO PREMIUM', '8 horas em 12x sem juros'],
  ['SORRIA', 'SORRIA', 'você está sendo avaliado ★★★★☆'],
];
/** Letreiros pequenos: [texto, classes (cor, tamanho e `falha` nos que falham devagar), texto curto do celular]. */
const MEGA_SIGNS = [
  ['ALUGA-SE CÁPSULA · 1,2 m²', 'ciano m', 'ALUGA-SE'],
  ['ÁGUA DE CHUVA FILTRADA', 'amarelo p'],
  ['CONSERTO DE BRAÇO BIÔNICO', 'magenta g falha'],
  ['MEMÓRIAS USADAS · ÓTIMO ESTADO', 'roxo p'],
  ['CRÉDITO SOCIAL NA HORA', 'amarelo m'],
  ['OXIGÊNIO 24H', 'ciano g falha', 'AR 24H'],
  ['SEGURO CONTRA ROBÔS', 'magenta p'],
];

function megaBillboard() {
  // uma fita só, que sobe de anúncio em anúncio (uma animação); o primeiro se repete no fim para o loop emendar
  const ads = [...MEGA_ADS, MEGA_ADS[0]].map(([short, title, line]) => `<i class="mc-anuncio"><b>${title}</b><small>${line}</small><em>${short}</em></i>`).join('');
  return `<span class="mc-telao"><i class="mc-torre"></i><span class="mc-tela">`
    + `<span class="mc-marca">${MEGA_LOGO}<b>${MEGA_CORP}</b></span><span class="mc-anuncios"><span class="mc-fita">${ads}</span></span></span></span>`;
}

function megaSignsHtml() {
  return `<span class="mc-placas">${MEGA_SIGNS.map(([text, cls, short], i) =>
    `<i class="pl ${cls}${short ? ' cel' : ''}" style="--d:${(-i * 3.7).toFixed(1)}s">`
    + `<span class="lg">${text}</span>${short ? `<span class="ct">${short}</span>` : ''}</i>`).join('')}</span>`;
}

/**
 * Põe o telão e os letreiros no espaço livre ao lado do tabuleiro (variáveis --mc-* na camada, em px):
 * o telão do lado direito (ou na margem de fora, se for maior), os letreiros do esquerdo, abaixo da
 * lua. Só lê onde as peças do jogo estão (nada do jogo se mexe); refaz quando a tela ou o tabuleiro mudam.
 */
/** Parte vazia, à esquerda, da linha logo acima do tabuleiro (o texto dela fica à direita), ou null. */
function megaBarRoom() {
  const bar = document.querySelector('.bar');
  const box = bar && bar.getBoundingClientRect();
  if (!box || box.height < 20) return null;
  let end = box.right;
  [...bar.children].forEach(child => {
    if (child.hidden) return;
    const range = document.createRange();
    range.selectNodeContents(child);
    const r = range.getBoundingClientRect();
    if (r.width && r.height) end = Math.min(end, r.left);
  });
  return { x: box.left, y: box.top + 3, w: Math.min(end - box.left - 14, 230), h: box.height - 6 };
}

function megaRoom(layer) {
  let frame = 0;
  const px = (name, v) => layer.style.setProperty(name, `${Math.round(v)}px`);
  const rect = sel => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect() : null; };
  const place = () => {
    frame = 0;
    const board = rect('#board');
    if (!board || !board.width || !layer.isConnected) return;
    const vw = window.innerWidth, narrow = vw < 700;
    let left = 0, right = vw;
    document.querySelectorAll('.modes, .bar, .hints, .tips, .log').forEach(e => {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom <= board.top || r.top >= board.bottom) return;
      if (r.right <= board.left + 1) left = Math.max(left, r.right);
      else if (r.left >= board.right - 1) right = Math.min(right, r.left);
    });
    const page = rect('.topbar') || { left: 0, right: vw };
    const frameL = board.left - 7, frameR = board.right + 7;        // a moldura do visor fica 6 px para fora
    const sideL = page.left > frameL - left ? [0, page.left] : [left, frameL];
    const sideR = vw - page.right > right - frameR ? [page.right, vw] : [frameR, right];
    const pad = narrow ? 4 : 10;
    // telão: de pé ao lado do tabuleiro; no celular sem essa faixa (tabuleiro da largura da tela), deitado
    // na parte vazia da linha de cima do tabuleiro (a do "6 tentativas")
    let tw = Math.min(sideR[1] - sideR[0] - pad * 2, narrow ? 40 : 250);
    let th = narrow ? board.height * 0.58 : Math.min(tw * 0.9 + 30, board.height * 0.62);
    let tx = sideR[0] + (sideR[1] - sideR[0] - tw) / 2, ty = board.top + (narrow ? 4 : 10);
    const lying = narrow && tw < 24 ? megaBarRoom() : null;
    if (lying) ({ x: tx, y: ty, w: tw, h: th } = lying);
    px('--mc-tx', tx);
    px('--mc-ty', ty);
    px('--mc-tw', Math.max(tw, 0));
    px('--mc-th', th);
    layer.classList.toggle('tela-faixa', !!lying);
    layer.classList.toggle('tela-estreita', !lying && tw < 96);
    layer.classList.toggle('sem-telao', lying ? tw < 120 : tw < 24 || th < 70);
    // letreiros: abaixo da lua (quando ela aparece) e acima das placas grandes do canto
    const moon = layer.querySelector('.mc-moon');
    const moonBox = moon && getComputedStyle(moon).display !== 'none' && !moon.classList.contains('mc-alvo') ? moon.getBoundingClientRect() : null;
    const x0 = sideL[0] + pad, x1 = sideL[1] - pad;
    let y0 = board.top + (narrow ? 4 : 10);
    if (moonBox && moonBox.right > x0 && moonBox.left < x1) y0 = Math.max(y0, moonBox.bottom + 8);
    let y1 = narrow ? board.top + board.height * 0.42 : board.bottom;
    layer.querySelectorAll('.sign.blade, .sign.arrow, .sign.holo').forEach(e => {
      const r = e.getBoundingClientRect();
      if (!narrow && r.width && r.right > x0 && r.left < x1 && r.top > y0) y1 = Math.min(y1, r.top - 10);
    });
    px('--mc-px', x0);
    px('--mc-py', y0);
    px('--mc-pw', Math.max(x1 - x0, 0));
    px('--mc-ph', Math.max(y1 - y0, 0));
    px('--mc-bt', board.top + board.height * 0.47);
    layer.classList.toggle('sem-placas', x1 - x0 < 16 || y1 - y0 < 60);
    // os que não cabem na altura saem (de baixo para cima na lista); no celular, só os curtos aparecem
    const signs = [...layer.querySelectorAll('.mc-placas .pl')];
    signs.forEach(e => e.classList.remove('fora'));
    if (!narrow) {
      let used = -8;
      signs.forEach(e => { used += e.offsetHeight + 8; if (used > y1 - y0) e.classList.add('fora'); });
    }
  };
  const soon = () => { if (!frame) frame = requestAnimationFrame(place); };
  const watch = new ResizeObserver(soon);
  const board = document.querySelector('#board');
  if (board) watch.observe(board);
  window.addEventListener('resize', soon);
  soon();
  return () => {
    watch.disconnect();
    window.removeEventListener('resize', soon);
    if (frame) cancelAnimationFrame(frame);
  };
}

/**
 * Saídas de vapor no alto dos prédios da frente: três no meio (onde a cidade aparece nas telas
 * médias, cortada dos lados) e três mais para as pontas (só nas telas largas). Prédios largos e não
 * muito altos, para o vapor caber na tela.
 */
function megaVents(roofs) {
  const fit = roofs.filter(r => r.w >= 44 && r.y > 120 && r.x > 20 && r.x + r.w < 980);
  const mid = fit.filter(r => r.x + r.w / 2 > 345 && r.x + r.w / 2 < 655).slice(0, 3);
  const rest = fit.filter(r => r.x + r.w / 2 < 330 || r.x + r.w / 2 > 670);
  const side = [...new Set([rest[0], rest[Math.floor(rest.length / 2)], rest[rest.length - 1]])].filter(Boolean);
  return [...mid.map(r => ({ ...r, wide: false })), ...side.map(r => ({ ...r, wide: true }))]
    .map(r => ({ x: +(r.x + r.w * 0.68).toFixed(1), y: +r.y.toFixed(1), wide: r.wide }));
}

/** Bueiros na rua, em % da largura da tela (fora do celular; os dois de fora só nas telas largas). */
const MEGA_DRAINS = [{ at: 9, wide: true }, { at: 24, wide: false }, { at: 47, wide: false }, { at: 71, wide: false }, { at: 92, wide: true }];

/**
 * Saídas nas paredes dos prédios do fundo, rentes às bordas da tela, em % da largura e da altura:
 * no celular, o tabuleiro e o teclado cobrem os telhados e a rua, e o vapor aparece por aqui.
 */
const MEGA_WALLS = [{ at: 4, h: 44 }, { at: 95, h: 48 }];

/** Fiapos de vapor: dois por saída, meio ciclo um do outro, cada um inclinando para um lado. */
function megaSteam(vents) {
  const wisp = (cls, style, i) => [0, 1].map(k => `<i class="${cls}${k ? ' b' : ''}" style="${style};--d:${(-(i * 1.7 + k * 3.6)).toFixed(1)}s"></i>`).join('');
  return vents.map((v, i) => wisp(`roof${v.wide ? ' wide' : ''}`, `--x:${v.x};--y:${v.y}`, i)).join('')
    + MEGA_DRAINS.map((d, i) => wisp(`drain${d.wide ? ' wide' : ''}`, `--at:${d.at}%`, i + 2)).join('')
    + MEGA_WALLS.map((w, i) => wisp('wall', `--at:${w.at}%;--h:${w.h}vh`, i + 1)).join('');
}

/**
 * Temporizadores do cenário que param com a aba escondida e continuam de onde pararam
 * (o tempo de cada fase do clima e o intervalo do trem contam só com a cidade à vista).
 */
function megaTimers() {
  const list = new Set();
  let paused = false;
  const arm = t => {
    t.at = performance.now();
    t.id = setTimeout(() => { list.delete(t); t.fn(); }, t.left);
  };
  return {
    after(ms, fn) {
      const t = { fn, left: ms };
      list.add(t);
      if (!paused) arm(t);
    },
    pause(on) {
      if (on === paused) return;
      paused = on;
      list.forEach(t => {
        if (!on) { arm(t); return; }
        clearTimeout(t.id);
        t.left = Math.max(0, t.left - (performance.now() - t.at));
      });
    },
    stop() {
      list.forEach(t => clearTimeout(t.id));
      list.clear();
    },
  };
}

const megaBetween = (min, max) => min + Math.random() * (max - min);
const MEGA_PHASE_MS = [90000, 120000];          // quanto dura cada fase do clima
const MEGA_SWAP_MS = 6000;                      // a troca leva uns 5 s; depois a fase que saiu some de vez
const MEGA_TRAIN_MS = [25000, 45000];           // intervalo entre um trem e outro

/**
 * Clima alternado: `data-clima` na camada ("chuva" ou "seco"). O CSS faz a troca devagar (a chuva
 * rareia e o vapor surge, ou o contrário); acabada a troca, a fase que saiu fica fora da tela
 * (sem-chuva ou sem-vapor), para não gastar nada.
 */
function megaWeather(layer, timers) {
  const next = { chuva: 'seco', seco: 'chuva' };
  const settle = phase => layer.classList.add(phase === 'chuva' ? 'sem-vapor' : 'sem-chuva');
  const swap = phase => {
    layer.classList.remove('sem-chuva', 'sem-vapor');
    void layer.offsetWidth;                    // a fase que entra nasce apagada e acende devagar
    layer.dataset.clima = phase;
    timers.after(MEGA_SWAP_MS, () => settle(phase));
    timers.after(megaBetween(...MEGA_PHASE_MS), () => swap(next[phase]));
  };
  const first = Math.random() < 0.5 ? 'chuva' : 'seco';
  layer.dataset.clima = first;
  settle(first);
  timers.after(megaBetween(...MEGA_PHASE_MS), () => swap(next[first]));
}

/** O trem elevado passa de vez em quando, para um lado ou para o outro (a passagem é do CSS). */
function megaTrain(train, timers) {
  train.addEventListener('animationend', () => train.classList.remove('vai', 'volta'));
  const pass = () => {
    if (!train.classList.contains('vai') && !train.classList.contains('volta')) {
      train.classList.add(Math.random() < 0.5 ? 'vai' : 'volta');
    }
    timers.after(megaBetween(...MEGA_TRAIN_MS), pass);
  };
  timers.after(megaBetween(6000, 20000), pass);
}

/** Sons do tema: digitais, curtos e com um eco de cidade molhada. */
const MEGA_SOUNDS = {
  key({ tone, noise }) {
    const notes = [1318, 1480, 1661, 1975, 2217];
    tone(notes[Math.floor(Math.random() * notes.length)], 0.035, 0.035, 'square');
    noise(0.012, 0.18, 7000, 1.4);
  },
  erase({ tone }) {
    tone(1400, 0.07, 0.04, 'sawtooth', 0, 420);
  },
  enter({ tone, noise }) {
    tone(180, 0.16, 0.05, 'sawtooth', 0, 900);
    tone(360, 0.16, 0.03, 'square', 0.01, 1800);
    noise(0.18, 0.12, 3200, 0.6, 0, 'highpass');
  },
  error({ tone, noise }) {
    [0, 0.06, 0.12].forEach((at, i) => tone(i === 1 ? 92 : 78, 0.05, 0.09, 'square', at));
    noise(0.16, 0.22, 1800, 2.5);
    tone(2400, 0.04, 0.025, 'square', 0.03, 300);
  },
  lua({ tone }) {
    [261.63, 329.63, 392, 493.88].forEach((f, i) => tone(f, 2.4, 0.03, 'sine', i * 0.12));
  },
  foguete({ tone, noise }) {
    tone(70, 1.6, 0.11, 'sawtooth', 0, 135);
    tone(46, 1.4, 0.12, 'sine', 0, 80);
    noise(1.5, 0.3, 380, 0.7, 0, 'lowpass');
  },
  win({ tone }) {
    [440, 523.25, 659.25, 987.77, 1318.5].forEach((f, i) => {
      tone(f, 0.32, 0.05, 'sawtooth', 0.85 + i * 0.08);
      tone(f * 1.006, 0.32, 0.03, 'square', 0.85 + i * 0.08);
      tone(f, 0.5, 0.018, 'sine', 1.15 + i * 0.08);         // eco
    });
  },
};

/* ---------- Eventos por palavra ----------
   Certas palavras digitadas no começo da linha mudam o cenário por alguns segundos (veja themeWord em
   aparencia.js). Cada evento tem uma parte atrás do jogo (`cena`, dentro da camada) e outra por cima
   (`frente`, que não pega toques). `anda` é falso com "Reduzir animações": só cor, luz e peças
   paradas, e nada de animação. */
const MEGA_EVENT_GAP = 10000;                   // o mesmo evento só se repete depois desse intervalo

/** Elemento de enfeite, com classe, estilo e texto opcionais. */
function megaEl(cls, style = '', text = '') {
  const el = document.createElement('i');
  el.className = cls;
  el.style.cssText = style;
  el.textContent = text;
  return el;
}

/** Balança elementos sem tocar nas animações de CSS deles (nada é recriado nem recomeça). */
function megaShake(elements, frames, options) {
  elements.forEach((el, i) => el.animate(frames(i), options));
}

const megaNarrow = () => window.innerWidth < 700;

/** Texto embaralhado de letras e números. */
function megaScramble(length) {
  const chars = '0123456789ABCDEF#%<>/=';
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

const MEGA_EVENTS = {
  // câmera lenta: a chuva para no ar, as letras deixam um rastro verde e um estalo de luz solta tudo
  lenta: {
    ms: 4600,
    run({ layer, cena, frente, anda, after }) {
      cena.append(megaEl('mc-tinta'));
      for (let i = 0, n = megaNarrow() ? 46 : 90; i < n; i++) {
        cena.append(megaEl('mc-gota', `left:${megaBetween(0, 100)}%;top:${megaBetween(0, 96)}%;height:${megaBetween(14, 40)}px`));
      }
      document.querySelectorAll('#board .row.edit .tile').forEach((tile, i) => {
        const box = tile.getBoundingClientRect();
        for (let k = 1; k <= 3; k++) {
          frente.append(megaEl('mc-rastro', `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;`
            + `--k:${k};--o:${(0.75 - k * 0.18).toFixed(2)};--d:${(i * 0.06 + k * 0.09).toFixed(2)}s`));
        }
      });
      if (!anda) return;
      layer.classList.add('mc-lenta');
      after(3400, () => {
        layer.classList.remove('mc-lenta');
        frente.append(megaEl('mc-estalo'));
      });
    },
  },
  // lua cheia atrás dos prédios, letreiros azul-claros e a cidade calma
  lua: {
    ms: 6000,
    run({ layer, cena }) {
      const moon = megaEl('mc-lua-cheia');
      layer.querySelector('.mc-far').before(moon);
      cena.append(megaEl('mc-azul'));
      playSound('lua');
      return () => moon.remove();
    },
  },
  // festa: faíscas rosa e verde e os letreiros fora de ordem
  faiscas: {
    ms: 4000,
    run({ frente, anda }) {
      frente.append(megaEl('mc-brilho'));
      if (!anda) return;
      const each = megaNarrow() ? 12 : 22;
      [[18, 24], [82, 34], [34, 70], [70, 14]].forEach(([x, y], burst) => {
        for (let i = 0; i < each; i++) {
          const angle = (i / each) * Math.PI * 2 + Math.random(), reach = megaBetween(50, megaNarrow() ? 130 : 240);
          frente.append(megaEl(`mc-faisca${i % 2 ? ' verde' : ''}`, `left:${x}%;top:${y}%;--a:${angle}rad;`
            + `--dx:${(Math.cos(angle) * reach).toFixed(0)}px;--dy:${(Math.sin(angle) * reach).toFixed(0)}px;`
            + `--d:${(burst * 0.55 + Math.random() * 0.15).toFixed(2)}s`));
        }
      });
    },
  },
  // três passos pesados: a cidade e o tabuleiro tremem e as teclas balançam
  passos: {
    ms: 3600,
    run({ cena, anda, after }) {
      cena.append(megaEl('mc-chao'));
      if (!anda) return;
      [0, 1100, 2200].forEach(at => after(at, () => {
        const jolt = y => () => [{ transform: 'none' }, { transform: `translateY(${y}px)` },
          { transform: `translateY(${-y / 2}px)` }, { transform: `translateY(${y / 4}px)` }, { transform: 'none' }];
        megaShake(document.querySelectorAll('.decor-megacidade .mc-city, #board'), jolt(9), { duration: 460 });
        megaShake(document.querySelectorAll('#kb button'), i => {
          const turn = i % 2 ? 6 : -6;
          return [{ transform: 'none' }, { transform: `translateY(3px) rotate(${turn}deg)` },
            { transform: `rotate(${-turn / 2}deg)` }, { transform: 'none' }];
        }, { duration: 520 });
        const dust = megaEl('mc-poeira');
        cena.append(dust);
      }));
    },
  },
  // letreiros invadidos: sequências embaralhadas que se desfazem uma a uma
  invasao: {
    ms: 5000,
    run({ frente, anda, after }) {
      [[3, 11], [62, 17], [5, 46], [66, 52], [34, 6], [30, 88]].forEach(([x, y], i) => {
        const panel = megaEl('mc-invasao', `left:${x}%;top:${y}%;--d:${(1.6 + i * 0.5).toFixed(1)}s`);
        const write = () => { panel.textContent = `${megaScramble(8)}\n${megaScramble(8)}`; };
        write();
        frente.append(panel);
        if (anda) [350, 700, 1050].forEach(at => after(at, write));
      });
    },
  },
  // um carro em disparada pela via elevada, com o rastro dos faróis e o vento empurrando a chuva
  disparada: {
    ms: 3200,
    run({ layer, cena, anda }) {
      const car = megaEl('mc-veloz');
      layer.querySelector('.mc-rail').after(car);
      if (anda) {
        for (let i = 0, n = megaNarrow() ? 10 : 18; i < n; i++) {
          cena.append(megaEl('mc-vento', `top:${megaBetween(4, 90)}%;width:${megaBetween(60, 180)}px;--d:${megaBetween(0.3, 1.6).toFixed(2)}s`));
        }
      }
      return () => car.remove();
    },
  },
  // alerta vermelho: as luzes se apagam em sequência, um tremor forte e o aviso na faixa
  alerta: {
    ms: 5600,
    run({ cena, frente, anda, after }) {
      cena.append(megaEl('mc-vermelho'));
      for (let i = 0; i < 8; i++) cena.append(megaEl('mc-apagao', `left:${i * 12.5}%;--d:${(i * 0.18).toFixed(2)}s`));
      frente.append(megaEl('mc-alarme'), megaEl('mc-ameaca', '', 'AMEAÇA DETECTADA'));
      if (!anda) return;
      after(1600, () => megaShake(document.querySelectorAll('.decor-megacidade .mc-city, #board, #kb'),
        () => [0, 14, -12, 9, -7, 4, -2, 0].map(y => ({ transform: `translate(${y / 2}px, ${y}px)` })), { duration: 700 }));
    },
  },
};

/** Qual evento cada palavra chama. */
const MEGA_WORDS = {
  DAVID: 'lenta', LUCY: 'lua', REBECCA: 'faiscas', REBECA: 'faiscas',
  MAINE: 'passos', KIWI: 'invasao', FALCO: 'disparada', ADAM: 'alerta',
};

/** Palco dos eventos de um cenário: um de cada vez, com intervalo mínimo para repetir o mesmo. */
function megaStage(layer, timers) {
  const last = {};
  let end = null;
  const run = id => {
    const now = performance.now();
    if (now - (last[id] ?? -MEGA_EVENT_GAP) < MEGA_EVENT_GAP) return;
    last[id] = now;
    if (end) end();
    const anda = !motionReduced();
    const cls = `mc-ev mc-ev-${id}${anda ? ' anda' : ''}`;
    const cena = document.createElement('div'), frente = document.createElement('div');
    cena.className = `mc-cena ${cls}`;
    frente.className = `mc-frente ${cls}`;
    frente.setAttribute('aria-hidden', 'true');
    layer.append(cena);
    document.body.append(frente);
    layer.classList.add(`ev-${id}`);
    let cleanup = null;
    const finish = () => {
      if (end !== finish) return;
      end = null;
      cena.remove();
      frente.remove();
      layer.classList.remove(`ev-${id}`, 'mc-lenta');
      if (cleanup) cleanup();
    };
    end = finish;
    // os passos de um evento que já acabou não fazem mais nada
    const after = (ms, fn) => timers.after(ms, () => { if (end === finish) fn(); });
    cleanup = MEGA_EVENTS[id].run({ layer, cena, frente, anda, after });
    after(MEGA_EVENTS[id].ms, finish);
  };
  return {
    run,
    pause: on => document.querySelectorAll('.mc-frente').forEach(el => el.classList.toggle('pausado', on)),
    stop: () => { if (end) end(); },
  };
}
let megaScene = null;                           // o palco do cenário que está na tela

/* ---------- O foguete do fim da partida ---------- */
const MEGA_LAUNCH_DELAY = 1800;                 // depois do carimbo, já com a janela do fim na tela
const MEGA_FLIGHT_MS = 6000;
const MEGA_PARKED_MS = 5000;                    // parado ("Reduzir animações"): quanto tempo fica
const megaFlown = new WeakSet();                // partidas que já tiveram o seu foguete

/** Foguete visto de pé (o bico para cima), com o fogo embaixo. */
const MEGA_ROCKET_SVG = '<svg viewBox="0 0 24 56">'
  + '<g class="mc-fogo"><path d="M7 33Q12 58 17 33Z" fill="#ff7a1a"/><path d="M9.5 33Q12 47 14.5 33Z" fill="#fff1a8"/></g>'
  + '<path d="M7 22L1 36L8 32ZM17 22L23 36L16 32Z" fill="#ff2a6d"/>'
  + '<path d="M12 1C18 8 18 19 16 33H8C6 19 6 8 12 1Z" fill="#e8f0ff"/>'
  + '<circle cx="12" cy="15" r="3" fill="#2d9cff" stroke="#0c1328"/></svg>';

/**
 * Caminho do foguete (curva de Bézier: saída, controle e lua), em px da tela. Nas telas largas usa a
 * lua do cenário e sobe pelo lado livre; nas menores, a lua aparece num vão em volta da janela do fim
 * (acima do tabuleiro, no meio do cabeçalho ou, com a tela deitada, ao lado) e o foguete sai de trás da janela.
 */
function megaRocketPath(moon) {
  const w = window.innerWidth, h = window.innerHeight;
  const panel = isModalOpen() ? document.querySelector('#md').getBoundingClientRect() : null;
  const wide = getComputedStyle(moon).display !== 'none';
  if (wide) {
    const box = moon.getBoundingClientRect();
    // a janela do fim pode cobrir um lado da lua: mira a parte que fica à vista
    const x = Math.max(box.left + box.width / 2, panel ? panel.right + 14 : 0);
    const y = box.top + box.height / 2;
    return { wide, from: [w * 0.79, h * 0.82], via: [w * 0.77, y - h * 0.08], to: [x, y] };
  }
  if (panel && panel.top < 60 && w - panel.right > 90) {
    const x = (panel.right + w) / 2;
    return { wide, from: [panel.right + 24, h * 0.9], via: [panel.right + 24, h * 0.3], to: [x, h * 0.2] };
  }
  // com a janela baixa, sobra uma faixa livre logo acima do tabuleiro; senão, o meio do cabeçalho
  const floor = panel ? panel.top : h * 0.4;
  const board = document.querySelector('#board').getBoundingClientRect();
  const roomy = floor > board.top + 60;
  const y = roomy ? board.top - 22 : 30;
  return {
    wide,
    from: [w * 0.04, Math.max(floor, 90) + 40],
    via: roomy ? [w * 0.1, y - 50] : [w * 0.08, -16],
    to: [w * (roomy ? 0.58 : 0.53), y],
  };
}

/** Ponto e direção (graus; 0 é para cima) da curva em `u`, de 0 a 1. */
function megaCurve({ from, via, to }, u) {
  const at = i => (1 - u) * (1 - u) * from[i] + 2 * (1 - u) * u * via[i] + u * u * to[i];
  const slope = i => (1 - u) * (via[i] - from[i]) + u * (to[i] - via[i]);
  return { x: at(0), y: at(1), angle: Math.atan2(slope(0), -slope(1)) * 180 / Math.PI };
}

const megaPose = (p, scale) => `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${p.angle.toFixed(1)}deg) scale(${scale.toFixed(2)})`;

/** A subida: foguete, baforadas de fumaça deixadas no caminho e o brilho ao sumir na lua. */
function megaLiftOff(box, path) {
  const progress = t => 0.4 * t + 0.6 * t * t;               // sai devagar e ganha velocidade
  const rocket = megaEl('mc-foguete');
  rocket.innerHTML = MEGA_ROCKET_SVG;
  const puffs = megaNarrow() ? 18 : 30;
  for (let k = 0; k < puffs; k++) {
    const t = (k / puffs) * 0.88;
    const p = megaCurve(path, progress(t));
    const puff = megaEl('mc-fumaca', `left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px`);
    box.append(puff);
    puff.animate([
      { opacity: 0, transform: 'scale(0.4)' },
      { opacity: 0.9, transform: 'scale(0.8)', offset: 0.12 },
      { opacity: 0, transform: `translate(${(k % 2 ? 6 : -6)}px, 8px) scale(2.2)` },
    ], { duration: 2200, delay: t * MEGA_FLIGHT_MS + 80, fill: 'both' });
  }
  box.append(rocket);
  rocket.animate(Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return {
      transform: megaPose(megaCurve(path, progress(t)), 1 - 0.6 * Math.max(0, (t - 0.6) / 0.4)),
      opacity: t < 0.92 ? 1 : (1 - t) / 0.08,
    };
  }), { duration: MEGA_FLIGHT_MS, fill: 'both' });
  rocket.querySelector('.mc-fogo').animate(
    [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.65)' }, { transform: 'scaleY(1.1)' }],
    { duration: 220, iterations: Math.ceil(MEGA_FLIGHT_MS / 220), direction: 'alternate' });
  const glint = megaEl('mc-clarao', `left:${path.to[0]}px;top:${path.to[1]}px`);
  box.append(glint);
  glint.animate([
    { opacity: 0, transform: 'scale(0.2)' },
    { opacity: 1, transform: 'scale(1)', offset: 0.35 },
    { opacity: 0, transform: 'scale(1.5)' },
  ], { duration: 900, delay: MEGA_FLIGHT_MS * 0.92, fill: 'both' });
}

/** Parado: o foguete perto da lua, com o rastro como um traço de luz. */
function megaParked(box, path) {
  const end = 0.86;
  const points = Array.from({ length: 21 }, (_, i) => megaCurve(path, end * (0.35 + 0.65 * i / 20)));
  const first = points[0], last = points[points.length - 1];
  const rocket = megaEl('mc-foguete', `transform:${megaPose(last, 0.8)}`);
  rocket.innerHTML = MEGA_ROCKET_SVG;
  box.innerHTML = `<svg class="mc-traco"><defs><linearGradient id="mc-traco" gradientUnits="userSpaceOnUse" `
    + `x1="${first.x}" y1="${first.y}" x2="${last.x}" y2="${last.y}"><stop offset="0" stop-color="#ff9f2e" stop-opacity="0"/>`
    + `<stop offset="1" stop-color="#fff1c8"/></linearGradient></defs>`
    + `<polyline points="${points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}" stroke="url(#mc-traco)"/></svg>`;
  box.append(rocket);
}

/** O foguete de um cenário: entra atrás dos prédios, some sozinho e para com a aba escondida. */
function megaRocket(layer, timers) {
  let box = null;
  const fly = () => {
    const moon = layer.querySelector('.mc-moon');
    const still = motionReduced();
    const path = megaRocketPath(moon);
    if (!path.wide) {
      moon.style.cssText = `left:${path.to[0]}px;top:${path.to[1]}px`;
      moon.classList.add('mc-alvo');
    }
    const flight = box = megaEl(`mc-voo${still ? '' : ' anda'}`);
    layer.querySelector('.mc-far').before(flight);
    (still ? megaParked : megaLiftOff)(flight, path);
    playSound('foguete');
    timers.after(still ? MEGA_PARKED_MS : MEGA_FLIGHT_MS + 1500, () => {
      flight.remove();
      if (box !== flight) return;               // outro voo já está na tela e usa a lua
      box = null;
      moon.classList.remove('mc-alvo');
      moon.removeAttribute('style');
    });
  };
  return {
    launch: () => timers.after(MEGA_LAUNCH_DELAY, fly),
    pause(on) {
      if (!box) return;
      box.getAnimations({ subtree: true }).forEach(a => {
        if (on && a.playState === 'running') a.pause();
        else if (!on && a.playState === 'paused') a.play();
      });
    },
  };
}

/** Liga uma classe por um instante (sai sozinha). */
function megaFlash(el, cls, ms) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;                         // recomeça a animação
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

/** Varredura de luz pelo tabuleiro (na vitória). */
function megaSweep() {
  const board = document.querySelector('#board'), wrap = document.querySelector('#wrap');
  if (!board || !wrap) return;
  const box = board.getBoundingClientRect(), base = wrap.getBoundingClientRect();
  const sweep = document.createElement('div');
  sweep.className = 'mc-sweep';
  sweep.setAttribute('aria-hidden', 'true');
  sweep.style.left = `${box.left - base.left}px`;
  sweep.style.top = `${box.top - base.top}px`;
  sweep.style.width = `${box.width}px`;
  sweep.style.height = `${box.height}px`;
  wrap.append(sweep);
  setTimeout(() => sweep.remove(), 1500);
}

THEME_FX.megacidade = {
  words: Object.fromEntries(Object.entries(MEGA_WORDS).map(([word, id]) => [word, () => megaScene?.run(id)])),
  start(layer) {
    ensureFonts('JetBrains Mono');
    const still = motionReduced();
    let vents = [];
    const far = megaSkyline(7, { id: 'far', minW: 26, maxW: 70, minH: 90, maxH: 260, gap: 6, windows: 0.8, antennas: 0.25,
      body: '#150f30', lit: '#5a45c8', alt: '#d0479a', dark: '#1b1438', litA: 0.32, litB: 0.18, neon: 0.35, boards: 0.18, cables: true });
    const near = megaSkyline(31, { id: 'near', minW: 40, maxW: 120, minH: 50, maxH: 190, gap: 18, windows: 0.7, antennas: 0.35,
      body: '#05070f', lit: '#ffcf5a', dark: '#0a0f1e', litA: 0.22, litB: 0.1, neon: 0.5, boards: 0.25,
      extra: roofs => {
        vents = megaVents(roofs);
        return vents.map(v => `<rect x="${(v.x - 3).toFixed(1)}" y="${(v.y - 7).toFixed(1)}" width="6" height="7" fill="#05070f"/>`
          + `<rect x="${(v.x - 4).toFixed(1)}" y="${(v.y - 8).toFixed(1)}" width="8" height="2" fill="#1b2440"/>`).join('');
      } });
    const timers = megaTimers();
    if (still) {
      layer.dataset.clima = 'seco';
      layer.classList.add('quieto', 'sem-chuva');
    } else {
      megaWeather(layer, timers);
    }
    // reflexo no chão molhado: os prédios da frente de novo, de ponta-cabeça (sem os defs: usa os do original)
    const mirror = near.replace(/<defs>.*?<\/defs>/, '').replace('class="mc-city mc-near"', 'class="mc-espelho"');
    layer.innerHTML = `<span class="mc-sky"></span><span class="mc-moon"></span>${megaTowers()}
      <span class="mc-nevoa"></span>
      ${far}<span class="mc-haze"></span>
      <span class="mc-rail"></span><span class="mc-train"><i></i></span>
      ${near}
      <span class="mc-rua">${mirror}<i class="mc-poca"></i></span>
      <span class="mc-nevoa-baixa"></span>
      ${megaBillboard()}${megaSignsHtml()}
      <span class="car c1"></span><span class="car c2"></span><span class="car c3"></span>
      <span class="mc-steam">${megaSteam(vents)}</span>
      <span class="mc-rain"><i class="sheet far"></i><i class="sheet near"></i></span>
      <span class="sign blade"><small>HOTEL</small><b>C</b><b>Á</b><b>P</b><b>S</b><b>U</b><b>L</b><b>A</b></span>
      <span class="sign h24">24H</span>
      <span class="sign holo"><small>CLÍNICA DO FUTURO</small><b>OLHOS NOVOS</b><em>biônicos · 12x sem juros</em></span>
      <span class="sign arrow">▲ NÍVEL 88</span>
      <span class="mc-ticker"><span>${MEGA_TICKER.repeat(2)}</span></span>
      <span class="mc-glass"></span>`;
    if (!still) megaTrain(layer.querySelector('.mc-train'), timers);
    const stage = megaStage(layer, timers);
    const rocket = megaRocket(layer, timers);
    stage.launch = rocket.launch;
    megaScene = stage;
    const pause = () => {
      layer.classList.toggle('pausado', document.hidden);
      timers.pause(document.hidden);
      stage.pause(document.hidden);
      rocket.pause(document.hidden);
    };
    pause();
    document.addEventListener('visibilitychange', pause);
    const unroom = megaRoom(layer);
    return () => {
      unroom();
      document.removeEventListener('visibilitychange', pause);
      stage.stop();
      timers.stop();
      if (megaScene === stage) megaScene = null;
    };
  },
  sound(kind, kit) {
    const play = MEGA_SOUNDS[kind];
    if (!play) return false;
    play(kit);
    return true;
  },
  moment(name) {
    if ((name === 'vitoria' || name === 'derrota') && megaScene && !megaFlown.has(game)) {
      megaFlown.add(game);
      megaScene.launch();
    }
    if (motionReduced()) return;
    if (name === 'erro') megaFlash(document.querySelector('#board .row.edit'), 'mc-glitch', 460);
    if (name === 'derrota') megaFlash(document.querySelector('#board'), 'mc-sinal', 900);
    if (name === 'vitoria') megaSweep();
  },
  stamp(tries, rows) {
    const signal = tries === 1 ? 'conexão perfeita' : tries <= 3 ? 'sinal forte' : tries < rows ? 'sinal estável' : 'por um fio';
    return { cls: 'stamp-mc', html: `<div><small>// tentativa ${tries}/${rows}</small><b>ACESSO LIBERADO</b><em>${signal}</em></div>` };
  },
};
