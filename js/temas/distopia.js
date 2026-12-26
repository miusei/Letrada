// Efeito do tema Distopia (secreto): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Futuro opressivo: parede de concreto aparente com marcas de forma, faixa de alerta, a luz de uma
// sirene distante varrendo a parede, poeira no ar, uma câmera de vigilância que vira devagar e, nas
// telas largas, o monitor da câmera (com hora e REC) e placas oficiais frias. Tudo coberto por
// linhas de varredura e um ruído leve.
// Só dela: carimbo NEGADO no palpite recusado, APROVADO na vitória (no lugar do carimbo comum),
// REPROVADO na derrota, a placa "Cidadão #ID" com a conta de quem joga e sons próprios.
// Leve: CSS (transform e opacity) e um relógio de 1 s no monitor, que para com a aba escondida.
// Parado ("Reduzir animações"): a parede, as placas e a câmera no lugar, sem poeira nem varredura.

/** Poeira: posição, atraso e duração fixos (o mesmo cenário em toda visita). */
const DIST_DUST = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 41 + 13) % 100,
  y: (i * 23 + 31) % 100,
  delay: -((i * 1.7) % 14).toFixed(1),
  dur: (14 + ((i * 5) % 9)).toFixed(0),
  big: i % 4 === 0,
}));
const DIST_ID_CHECK_MS = 4000;     // a conta pode chegar depois do cenário: confere de tempos em tempos
const DIST_ID_CHECKS = 15;

/** Câmera de vigilância (traços): o suporte fica parado e a cabeça vira (em HTML, para girar sem redesenhar). */
const DIST_CAMERA = '<svg class="mount" viewBox="0 0 80 48"><rect class="plate" x="1" y="4" width="7" height="20" rx="1"/>'
  + '<path class="arm" d="M8 13h9v10"/></svg><span class="ds-head"><svg viewBox="0 0 80 48"><path class="hood" d="M12 13h50l6-3"/>'
  + '<rect class="body" x="14" y="16" width="44" height="15" rx="3"/><path class="front" d="M58 17l9-3v20l-9-3z"/>'
  + '<circle class="glass" cx="63" cy="24" r="4.5"/><circle class="glint" cx="61.6" cy="22.6" r="1.2"/>'
  + '<circle class="led" cx="20" cy="23.5" r="1.8"/></svg></span>';

/** Hora de Brasília para o monitor: "26/12/2026 02:14:07". */
function distClock() {
  const [y, m, d] = brasiliaDate().split('-');
  const time = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour12: false });
  return `${d}/${m}/${y} ${time}`;
}

/** Placa "Cidadão #ID" com a conta de quem joga (sem conta: um número de registro qualquer). */
function distSignPlate(layer) {
  const who = typeof profile !== 'undefined' && profile && profile.codigo ? profile : null;
  const el = layer.querySelector('[data-ds-who]');
  if (el) el.textContent = who ? `#${who.codigo}` : 'Nº 000-000';
  return !!who;
}

/** Sons do tema: relés, servos, campainha de aviso oficial e a cigarra de "negado". */
const DIST_SOUNDS = {
  key({ tone, noise }) {
    noise(0.03, 0.55, 900, 1.6);
    tone(72, 0.06, 0.12, 'triangle');
  },
  erase({ tone, noise }) {
    noise(0.05, 0.32, 520, 1.2);
    tone(58, 0.09, 0.1, 'triangle', 0, 40);
  },
  enter({ tone, noise }) {
    noise(0.14, 0.26, 1600, 3);
    tone(118, 0.18, 0.05, 'sawtooth', 0, 88);
    noise(0.025, 0.6, 1100, 1.5, 0.15);
  },
  error({ tone }) {
    tone(110, 0.36, 0.06, 'square');
    tone(116.5, 0.36, 0.06, 'square');
  },
  win({ tone }) {
    [659.25, 523.25, 783.99].forEach((f, i) => {
      tone(f, 0.7, 0.07, 'sine', 0.85 + i * 0.32);
      tone(f, 0.9, 0.02, 'sine', 1.05 + i * 0.32);       // eco de alto-falante
    });
  },
};

/** Carimbo pequeno sobre a linha do palpite recusado. */
function distDenied() {
  const row = document.querySelector('#board .row.edit'), wrap = document.querySelector('#wrap');
  if (!row || !wrap) return;
  wrap.querySelectorAll('.ds-negado').forEach(el => el.remove());
  const box = row.getBoundingClientRect(), base = wrap.getBoundingClientRect();
  const stamp = document.createElement('div');
  stamp.className = 'ds-negado';
  stamp.setAttribute('aria-hidden', 'true');
  stamp.textContent = 'NEGADO';
  stamp.style.left = `${box.left - base.left + box.width / 2}px`;
  stamp.style.top = `${box.top - base.top + box.height / 2}px`;
  wrap.append(stamp);
  setTimeout(() => stamp.remove(), 1100);
}

/** Carimbo grande da derrota. */
function distFailed() {
  const wrap = document.querySelector('#wrap');
  if (!wrap) return;
  const stamp = document.createElement('div');
  stamp.className = 'stamp stamp-ds ds-reprovado';
  stamp.setAttribute('aria-hidden', 'true');
  stamp.innerHTML = '<div><small>Inspeção encerrada</small><b>REPROVADO</b><em>caso arquivado</em></div>';
  wrap.append(stamp);
  setTimeout(() => stamp.remove(), 1400);
}

THEME_FX.distopia = {
  start(layer) {
    ensureFonts('Special Elite', 'JetBrains Mono');
    const dust = DIST_DUST.map(d => `<i class="mote${d.big ? ' big' : ''}" style="--x:${d.x}%;--y:${d.y}%;--dl:${d.delay}s;--du:${d.dur}s"></i>`).join('');
    layer.innerHTML = `<span class="ds-wall"></span><span class="ds-stains"></span>
      <span class="ds-beam"></span><span class="ds-siren"></span>
      <span class="ds-hazard top"></span><span class="ds-hazard bottom"></span>
      <span class="ds-cam">${DIST_CAMERA}</span>
      <span class="ds-dust">${dust}</span>
      <span class="ds-mon"><span class="ds-screen"><span class="ds-feed"></span>
        <span class="ds-osd"><b>CAM 03 · SETOR 7</b><em class="rec">● REC</em><small data-ds-clock></small></span>
        <span class="ds-bars"><i></i><i></i><i></i></span><small class="ds-status">ANALISANDO PALPITES…</small></span></span>
      <span class="ds-plate p1"><b>SETOR 7</b><small>ZONA DE PALAVRAS AUTORIZADAS</small></span>
      <span class="ds-plate p2"><b>TOQUE DE RECOLHER · 22H</b></span>
      <span class="ds-plate p3"><b>PALPITES SÃO MONITORADOS</b></span>
      <span class="ds-plate id"><small>CIDADÃO</small><b data-ds-who></b></span>
      <span class="ds-noise"></span><span class="ds-scan"></span>`;
    const clock = layer.querySelector('[data-ds-clock]');
    const tick = () => { clock.textContent = distClock(); };
    tick();
    let clockTimer = 0;
    const run = () => {
      clearInterval(clockTimer);
      clockTimer = 0;
      layer.classList.toggle('pausado', document.hidden);
      if (!document.hidden && !motionReduced()) { tick(); clockTimer = setInterval(tick, 1000); }
    };
    run();
    document.addEventListener('visibilitychange', run);
    let checks = 0;
    const idTimer = distSignPlate(layer) ? 0 : setInterval(() => {
      if (distSignPlate(layer) || ++checks >= DIST_ID_CHECKS) clearInterval(idTimer);
    }, DIST_ID_CHECK_MS);
    return () => {
      clearInterval(clockTimer);
      clearInterval(idTimer);
      document.removeEventListener('visibilitychange', run);
    };
  },
  sound(kind, kit) {
    const play = DIST_SOUNDS[kind];
    if (!play) return false;
    play(kit);
    return true;
  },
  moment(name) {
    if (name === 'erro') distDenied();
    if (name === 'derrota') distFailed();
  },
  stamp(tries, rows) {
    const verdict = tries <= 2 ? 'cidadão exemplar' : tries <= 4 ? 'conduta aceitável' : 'aprovado com ressalvas';
    const number = String(Object.values(store.get('stats', {})).reduce((sum, st) => sum + ((st && st.played) || 0), 0) + 1).padStart(4, '0');
    return { cls: 'stamp-ds', html: `<div><small>Inspeção nº ${number} · ${tries}/${rows}</small><b>APROVADO</b><em>${verdict}</em></div>` };
  },
};
