// Efeito do tema Megacidade (secreto): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Noite numa cidade sem fim: duas camadas de prédios com janelas acesas, um trem elevado que passa
// entre elas de vez em quando, carros voadores cruzando o céu, o letreiro do hotel cápsula que falha
// devagar e, nas telas largas, o painel de anúncio e a faixa de notícias.
// O tempo muda: a chuva inclinada dura uns minutos, rareia e dá lugar ao tempo seco, com vapor
// subindo dos bueiros e das saídas no alto dos prédios; depois volta a chover (cada partida abre
// numa das duas fases, sorteada).
// Só dela: teclas de vidro com brilho na borda (css/temas/megacidade.css), um defeito de sinal ao
// errar, uma varredura de luz pelo tabuleiro ao acertar e sons sintetizados próprios.
// Leve: tudo em CSS (transform e opacity; a chuva são duas folhas que descem inteiras); o clima e o
// trem trocam por temporizadores que param, com a camada, quando a aba fica escondida.
// Parado ("Reduzir animações"): tempo seco, a cidade acesa e o trem parado sobre o trilho.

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
  if (opts.extra) parts.push(opts.extra(roofs));
  const windows = (name, lit) => {
    const cells = [];
    const r = megaSeq(seed + name.charCodeAt(0));
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const on = r() < lit;
        const color = on ? (r() < 0.75 ? opts.lit : '#7fd6ff') : opts.dark;
        cells.push(`<rect x="${col * 7 + 1}" y="${row * 9 + 1}" width="4" height="5" fill="${color}"/>`);
      }
    }
    return `<pattern id="mc-${opts.id}-${name}" width="28" height="36" patternUnits="userSpaceOnUse">${cells.join('')}</pattern>`;
  };
  return `<svg class="mc-city mc-${opts.id}" viewBox="0 0 1000 300" preserveAspectRatio="xMidYMax slice">`
    + `<defs>${windows('a', opts.litA)}${windows('b', opts.litB)}</defs>${parts.join('')}</svg>`;
}

const MEGA_TICKER = 'PREVISÃO: CHUVA ÁCIDA 92% · TRÁFEGO AÉREO LENTO NO NÍVEL 40 · LINHA MAGNÉTICA 7 COM ATRASO · '
  + 'APAGÃO PROGRAMADO NO SETOR SUL · PALAVRA NOVA À MEIA-NOITE · BOA NOITE, MEGACIDADE · ';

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
  win({ tone }) {
    [440, 523.25, 659.25, 987.77, 1318.5].forEach((f, i) => {
      tone(f, 0.32, 0.05, 'sawtooth', 0.85 + i * 0.08);
      tone(f * 1.006, 0.32, 0.03, 'square', 0.85 + i * 0.08);
      tone(f, 0.5, 0.018, 'sine', 1.15 + i * 0.08);         // eco
    });
  },
};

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
  start(layer) {
    ensureFonts('JetBrains Mono');
    const still = motionReduced();
    let vents = [];
    const far = megaSkyline(7, { id: 'far', minW: 26, maxW: 70, minH: 90, maxH: 260, gap: 6, windows: 0.8, antennas: 0.25,
      body: '#111a36', lit: '#3b5a9a', dark: '#16213f', litA: 0.35, litB: 0.2 });
    const near = megaSkyline(31, { id: 'near', minW: 40, maxW: 120, minH: 50, maxH: 190, gap: 18, windows: 0.7, antennas: 0.35,
      body: '#05070f', lit: '#ffcf5a', dark: '#0a0f1e', litA: 0.22, litB: 0.1,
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
    layer.innerHTML = `<span class="mc-sky"></span><span class="mc-moon"></span>
      ${far}<span class="mc-haze"></span>
      <span class="mc-rail"></span><span class="mc-train"><i></i></span>
      ${near}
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
    const pause = () => {
      layer.classList.toggle('pausado', document.hidden);
      timers.pause(document.hidden);
    };
    pause();
    document.addEventListener('visibilitychange', pause);
    return () => {
      document.removeEventListener('visibilitychange', pause);
      timers.stop();
    };
  },
  sound(kind, kit) {
    const play = MEGA_SOUNDS[kind];
    if (!play) return false;
    play(kit);
    return true;
  },
  moment(name) {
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
