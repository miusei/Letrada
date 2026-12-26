// Efeito do tema Distopia (secreto): baixado só por quem usa o tema (veja THEME_FX em aparencia.js).
// Futuro opressivo: parede de concreto aparente com marcas de forma, faixa de alerta, a luz de uma
// sirene distante varrendo a parede, poeira no ar, uma câmera de vigilância que vira devagar e, nas
// telas largas, o monitor da câmera (com hora e REC) e placas oficiais frias. Tudo coberto por
// linhas de varredura e um ruído leve.
// Só dela: carimbo NEGADO no palpite recusado, APROVADO na vitória (no lugar do carimbo comum),
// REPROVADO na derrota, a placa "Cidadão #ID" com a conta de quem joga e sons próprios.
// Vigilância (só na Distopia, jogando sozinho num tabuleiro): palpites seguidos com as aberturas cheias
// de vogais (VOWEL_OPENERS, conquistas.js) sobem a escada de 1 a 6 no cenário; a ficha do cidadão
// (store 'cidadao') conta as aberturas entre partidas, o interrogatório abre no fim da partida (antes
// do resultado) e a escolha rebelde traz a Resistência aos poucos, até a pista de uma palavra nova.
// A variante Resistência (js/temas/resistencia.js) usa este cenário com pichações, cartazes e
// carimbos próprios, sem vigilância.
// Nada do jogo se mexe com a escada: o que precisa ficar à vista vai em camadas presas por cima das partes
// do jogo (distHud: câmeras e faixa no cabeçalho, tarja na linha acima do tabuleiro, luz sobre ele), todas
// absolutas; o resto é o cenário, atrás.
// Leve: CSS (transform e opacity) e um relógio de 1 s no monitor, que para com a aba escondida.
// Parado ("Reduzir animações"): a parede, as placas e a câmera no lugar, sem poeira nem varredura;
// a escada, a ficha e as pichações mostram os mesmos textos e carimbos, sem movimento.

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

/**
 * Peças do cenário que ficam por cima do jogo, presas às partes dele (assim acompanham o layout sem
 * empurrar nada): câmeras e faixa do alto-falante no cabeçalho; nas telas sem o monitor e as placas, a
 * tarja na linha acima do tabuleiro; e a luz do holofote sobre o tabuleiro.
 * @returns {HTMLElement[]} as que foram montadas
 */
function distHud(variant) {
  const clue = variant ? 'VOGAIS LIVRES · CONSOANTES TAMBÉM' : 'ESCREVA O RESTO: <strong>_ I _ E _ _ A _ E</strong>';
  return [
    ['.topbar', 'ds-topo', `<span class="ds-cam">${DIST_CAMERA}<i class="ds-faisca"></i></span><span class="ds-cam c2">${DIST_CAMERA}</span>
      <span class="ds-trilho"><span class="ds-falante"><b>CIDADÃO, MANTENHA AS CONSOANTES.</b></span></span>`],
    ['.bar', 'ds-tarja', `<i></i><b data-ds-tarja-cam></b><em data-ds-tarja-ficha></em><s class="ds-setor">SETOR 7 · ZONA AUTORIZADA</s>
      <span class="ds-pista">${clue}</span>`],
    ['#wrap', 'ds-luz', '<i class="ds-spot"></i><i class="ds-spot foco"></i>'],
  ].map(([host, cls, html]) => {
    const parent = document.querySelector(host);
    if (!parent) return null;
    const el = document.createElement('span');
    el.className = `ds-hud ${cls}`;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = html;
    parent.append(el);
    return el;
  }).filter(Boolean);
}

/** Liga ou desliga uma classe de estado no cenário e nas peças por cima do jogo. */
function distClass(st, name, on) {
  [st.layer, ...st.hud].forEach(el => el.classList.toggle(name, on));
}

/** Peça por cima do jogo que casa com o seletor (ou null). */
function distPiece(st, selector) {
  for (const el of st.hud) {
    const hit = el.matches(selector) ? el : el.querySelector(selector);
    if (hit) return hit;
  }
  return null;
}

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
  alarme({ tone }) {                                     // "último aviso": duas notas de sirene, curtas
    [0, 0.34].forEach(at => {
      tone(784, 0.16, 0.05, 'square', at);
      tone(587.33, 0.16, 0.05, 'square', at + 0.17);
    });
  },
  win({ tone }) {
    [659.25, 523.25, 783.99].forEach((f, i) => {
      tone(f, 0.7, 0.07, 'sine', 0.85 + i * 0.32);
      tone(f, 0.9, 0.02, 'sine', 1.05 + i * 0.32);       // eco de alto-falante
    });
  },
};

/* ---------- vigilância: escada na partida, ficha, interrogatório e Resistência ---------- */

const DIST_FILE = 'cidadao';            // store: { n, foragido, mentiroso, interrog: {etapa: resposta}, pendente, resist }
const DIST_TOP = 6;                     // degraus da escada (o 6º é a Operação Vogal)
const DIST_STEP_DOWN_MS = 1400;         // quebrou a sequência: o cenário desce um degrau a cada tanto
const DIST_STAMP_MS = 1500;
const DIST_TALK_MS = 7500;              // a faixa do alto-falante atravessa a tela
const DIST_ASK_DELAY_MS = 1100;         // o interrogatório espera o carimbo do fim sair
const DIST_RESIST_LAST = 5;             // etapas da Resistência (a última traz a pista)
const DIST_VOWEL_KEYS = 'AEIOU';

/** Status da ficha pelo número de aberturas táticas, do mais alto ao mais baixo: [mínimo, id, texto]. */
const DIST_STATUS = [[10, 'inimigo', 'INIMIGO DO VOCABULÁRIO'], [5, 'suspeito', 'SUSPEITO'], [3, 'observacao', 'SOB OBSERVAÇÃO'], [1, 'advertido', 'ADVERTIDO']];
const DIST_RANK = { advertido: 1, observacao: 2, suspeito: 3, inimigo: 4, foragido: 5 };
const DIST_STATUS_TEXT = { foragido: 'FORAGIDO', ...Object.fromEntries(DIST_STATUS.map(([, id, text]) => [id, text])) };

/** O que o monitor mostra em cada degrau (0 = sem suspeita). */
const DIST_MONITOR = ['ANALISANDO PALPITES…', 'PADRÃO SUSPEITO', 'PADRÃO SUSPEITO', 'VOGAIS RASTREADAS', 'ROSTO RECONHECIDO', 'ÚLTIMO AVISO', 'OPERAÇÃO VOGAL'];
/** Carimbo pequeno de cada degrau nas telas sem o monitor (o 5º aparece em todas). */
const DIST_STEP_STAMP = ['', 'PADRÃO SUSPEITO', 'SOB OBSERVAÇÃO', 'VOGAIS RASTREADAS', 'ROSTO RECONHECIDO', 'ÚLTIMO AVISO'];
const DIST_MONITOR_WIDE = '(min-width: 1280px)';

/** Respostas do interrogatório: botão, carimbo e a fala do fiscal. */
const DIST_ANSWERS = {
  coincidencia: { label: 'Foi coincidência.', stamp: 'MENTIROSO', say: 'Claro. Coincidência.', after: 'O fiscal anota alguma coisa na sua ficha e não tira os olhos de você.' },
  confesso: { label: 'Eu confesso.', stamp: 'PERDOADO', say: 'Confissão aceita. Volte às consoantes, cidadão.', after: 'Sua ficha volta para a primeira página.' },
  povo: { label: 'As vogais são do povo!', stamp: 'SUBVERSIVO', say: 'Silêncio! Ninguém aqui ouviu isso.', after: 'Do fundo do corredor, alguém responde baixinho: “são do povo”.' },
};

/** Estado do cenário na tela (um por camada; o da camada que sai não mexe no da que entra). */
let distNow = null;

/** Ficha do cidadão guardada no aparelho. */
function distFile() {
  const f = store.get(DIST_FILE, {});
  return { n: 0, foragido: false, mentiroso: false, interrog: {}, pendente: '', resist: null, ...(f && typeof f === 'object' ? f : {}) };
}

/** Status da ficha pelo número de aberturas ('' sem nenhuma); `withFugitive` deixa o "foragido" vencer. */
function distStatus(f, withFugitive = true) {
  if (withFugitive && f.foragido) return 'foragido';
  const hit = DIST_STATUS.find(([min]) => f.n >= min);
  return hit ? hit[1] : '';
}

/** A vigilância vale nesta partida? Só na Distopia (não na variante), sozinho e num tabuleiro só. */
function distWatching(st) {
  return !!(st && !st.variant && game && !game.vs && !game.coop && !game.frase && !isOnline() && boardCount() === 1);
}

/** Degrau da escada: palpites seguidos (do último para trás) com uma abertura tática, até 6. */
function distLevelNow(st) {
  if (!distWatching(st)) return 0;
  let level = 0;
  for (let i = game.g.length - 1; i >= 0 && VOWEL_OPENERS.includes(game.g[i]); i--) level++;
  return Math.min(level, DIST_TOP);
}

/** "#ID" de quem joga (sem conta, o registro genérico da placa). */
const distWho = () => (typeof profile !== 'undefined' && profile && profile.codigo ? `#${profile.codigo}` : 'Nº 000-000');

/** Carimbo sobre o tabuleiro (em #wrap, enfeite): pequeno na próxima linha ou grande no meio. */
function distStampOn(text, { big = false, sub = '', note = '', cls = '' } = {}) {
  const wrap = document.querySelector('#wrap');
  if (!wrap) return;
  wrap.querySelectorAll('.ds-aviso').forEach(el => el.remove());
  const stamp = document.createElement('div');
  stamp.className = `ds-aviso${big ? ' stamp stamp-ds ds-grande' : ''}${cls ? ` ${cls}` : ''}`;
  stamp.setAttribute('aria-hidden', 'true');
  if (big) stamp.innerHTML = `<div>${sub ? `<small>${sub}</small>` : ''}<b>${text}</b>${note ? `<em>${note}</em>` : ''}</div>`;
  else {
    const row = document.querySelector('#board .row.edit') || document.querySelector('#board .row:last-child');
    const base = wrap.getBoundingClientRect(), box = row ? row.getBoundingClientRect() : base;
    stamp.innerHTML = sub ? `<b>${text}</b><small>${sub}</small>` : `<b>${text}</b>`;
    stamp.style.left = `${box.left - base.left + box.width / 2}px`;
    stamp.style.top = `${box.top - base.top + box.height / 2}px`;
  }
  wrap.append(stamp);
  setTimeout(() => stamp.remove(), animationMs(big ? DIST_STAMP_MS + 500 : DIST_STAMP_MS));
}

/** Um tabuleiro só, jogando sozinho (onde a tarja cabe na linha acima do tabuleiro). */
function distSolo() {
  return !!(game && !game.vs && !game.coop && !game.frase && !isOnline() && boardCount() === 1);
}

/** Textos do monitor, da placa e da tarja conforme o degrau e a ficha. */
function distPaint(st) {
  const f = distFile(), layer = st.layer;
  const level = st.shown;
  let status = distStatus(f);
  if (level >= 2 && (DIST_RANK[status] || 0) < DIST_RANK.observacao) status = 'observacao';
  if (st.variant) status = '';
  layer.dataset.ficha = st.variant ? 'livre' : status;
  let card = 'LIVRE';
  if (!st.variant) card = [DIST_STATUS_TEXT[status], f.mentiroso ? 'MENTIROSO' : ''].filter(Boolean).join(' · ');
  const ficha = layer.querySelector('[data-ds-ficha]');
  if (ficha) ficha.textContent = card;
  let text = DIST_MONITOR[level];
  if (st.variant || st.outcome === 'fugiu' || (!level && st.resist >= 3)) text = 'SEM SINAL';   // câmera quebrada ou sem sinal
  else if (st.outcome === 'detido') text = 'DETIDO · OPERAÇÃO VOGAL';
  else if (level === 4) text = `ROSTO RECONHECIDO · ${distWho()}`;
  const monitor = layer.querySelector('.ds-status');
  if (monitor) monitor.textContent = text;
  const tarja = distPiece(st, '.ds-tarja');
  if (!tarja) return;
  tarja.hidden = !distSolo();
  tarja.dataset.ficha = layer.dataset.ficha;
  tarja.querySelector('[data-ds-tarja-cam]').textContent = text;
  tarja.querySelector('[data-ds-tarja-ficha]').textContent = card || `CIDADÃO ${distWho()}`;
}

/** Mostra um degrau no cenário (classes nv1…nv6, cumulativas) e nas teclas das vogais (a partir do 3º). */
function distShow(st, level) {
  st.shown = level;
  for (let i = 1; i <= DIST_TOP; i++) distClass(st, `nv${i}`, i <= level);
  if (level < DIST_TOP) {
    st.outcome = '';
    distClass(st, 'fugiu', false);
    distClass(st, 'detido', false);
  }
  const root = document.documentElement;
  if (level >= 3) root.dataset.dsRastreio = '';
  else delete root.dataset.dsRastreio;
  distPaint(st);
}

/** A faixa do alto-falante atravessa o alto da tela uma vez (parada: fica um tempo no lugar). */
function distTalk(st) {
  const band = distPiece(st, '.ds-falante');
  if (!band) return;
  band.classList.remove('on');
  void band.offsetWidth;                                // recomeça a passagem
  band.classList.add('on');
  clearTimeout(st.talkTimer);
  st.talkTimer = setTimeout(() => band.classList.remove('on'), DIST_TALK_MS);
}

/** Subiu um degrau: o efeito de cada um (carimbo onde não há monitor, faixa, alarme). */
function distClimb(st, level, firstOpener) {
  distShow(st, level);
  const narrow = !matchMedia(DIST_MONITOR_WIDE).matches;
  if (level === 2) distTalk(st);
  if (level === 5) playSound('alarme');
  if (firstOpener) return;                              // a infração da abertura já carimbou
  if (level === 5 || (narrow && level < DIST_TOP)) distStampOn(DIST_STEP_STAMP[level]);
}

/** Quebrou a sequência: desce um degrau por vez até o normal (parado: de uma vez). */
function distStepDown(st, target) {
  clearTimeout(st.downTimer);
  if (motionReduced()) return distShow(st, target);
  const step = () => {
    if (st.shown <= target) return;
    distShow(st, st.shown - 1);
    if (st.shown > target) st.downTimer = setTimeout(step, DIST_STEP_DOWN_MS);
  };
  step();
}

/** Partida nova (ou outra partida retomada): o cenário volta ao degrau dela, sem efeitos. */
function distSyncGame(st) {
  if (st.game === game) return;
  st.game = game;
  clearTimeout(st.downTimer);
  st.outcome = '';
  st.resist = distResistStage(st);
  for (let i = 1; i <= DIST_RESIST_LAST; i++) distClass(st, `rs${i}`, i <= st.resist);   // etapas, cumulativas
  distShow(st, distLevelNow(st));
}

/** Etapa da Resistência à mostra (a variante mostra todas). */
function distResistStage(st) {
  if (st.variant) return DIST_RESIST_LAST;
  const r = distFile().resist;
  return typeof r === 'number' ? Math.max(0, Math.min(r, DIST_RESIST_LAST)) : 0;
}

/** Palpite revelado: infração na ficha (abertura tática), sobe ou desce a escada e, no 6º, o desfecho. */
function distGuess(st) {
  if (!distWatching(st)) return;
  const firstOpener = game.g.length === 1 && VOWEL_OPENERS.includes(game.g[0]);
  if (firstOpener) {
    const f = distFile();
    f.n += 1;
    store.set(DIST_FILE, f);
    distStampOn('INFRAÇÃO REGISTRADA', { sub: 'ABERTURA VOCÁLICA', cls: 'ds-infracao' });
  }
  const level = distLevelNow(st);
  if (level > st.shown) {
    clearTimeout(st.downTimer);
    if (level === DIST_TOP) distFinale(st);
    else distClimb(st, level, firstOpener);
  } else if (level < st.shown) distStepDown(st, level);
  else distPaint(st);
}

/** Operação Vogal: luzes apagadas, só o holofote; acertou, foge (FORAGIDO); errou, é detido. */
function distFinale(st) {
  distShow(st, DIST_TOP);
  const f = distFile();
  if (game.won) {
    st.outcome = 'fugiu';
    f.foragido = true;
  } else {
    st.outcome = 'detido';
    f.n = Math.max(f.n, DIST_STATUS[0][0]);
    if (!f.interrog.inimigo) f.pendente = 'inimigo';
    distStampOn('DETIDO', { big: true, sub: 'Operação Vogal', note: 'ficha encaminhada', cls: 'ds-detido' });
  }
  store.set(DIST_FILE, f);
  distClass(st, st.outcome, true);
  distPaint(st);
}

/** Carimbo grande da derrota (na variante, a luta continua). */
function distFailed(st) {
  if (st && st.outcome === 'detido') return;            // o DETIDO já está na tela
  const variant = st && st.variant;
  distStampOn(variant ? 'ADIADO' : 'REPROVADO', { big: true, sub: variant ? 'Ato do povo' : 'Inspeção encerrada', note: variant ? 'a luta continua' : 'caso arquivado', cls: 'ds-reprovado' });
}

/** Carimbo pequeno sobre a linha do palpite recusado (NEGADO; na variante, CENSURADO). */
function distDenied(st) {
  distStampOn(st && st.variant ? 'CENSURADO' : 'NEGADO', { cls: 'ds-negado' });
}

/**
 * Fim da partida, antes do resultado: a Resistência anda uma etapa e, se for a hora, abre o
 * interrogatório (uma vez por etapa da ficha). Devolve true quando vai chamar `next` depois.
 */
function distBeforeEnd(st, next) {
  if (!distWatching(st)) return false;
  const f = distFile();
  if (typeof f.resist === 'number' && f.resist < DIST_RESIST_LAST) f.resist += 1;
  const status = distStatus(f, false);
  let stage = f.pendente;
  if (!stage && game.won && VOWEL_OPENERS.includes(game.g[0]) && DIST_RANK[status] >= DIST_RANK.suspeito) stage = status;
  if (stage && f.interrog[stage]) stage = '';
  if (st.outcome === 'fugiu' && stage !== f.pendente) stage = '';   // quem fugiu não é interrogado (só o pendente de antes)
  f.pendente = stage ? f.pendente : '';
  store.set(DIST_FILE, f);
  if (!stage) return false;
  const ended = game;
  setTimeout(() => {
    if (game !== ended || isModalOpen()) {              // a pessoa já seguiu ou outra janela abriu: fica para o próximo fim
      const later = distFile();
      later.pendente = stage;
      store.set(DIST_FILE, later);
      return next();
    }
    distInterrogate(stage, next);
  }, animationMs(DIST_ASK_DELAY_MS));
  return true;
}

/** Cena do interrogatório: luz pendurada balançando sobre a mesa e a ficha aberta. */
function distScene(stamp = '') {
  const f = distFile(), status = DIST_STATUS_TEXT[distStatus(f, false)] || '';
  return `<div class="ds-cena" aria-hidden="true"><span class="ds-fio"><i class="ds-lampada"></i><i class="ds-cone"></i></span>
    <span class="ds-mesa"></span><span class="ds-pasta"><small>FICHA ${escapeHtml(distWho())}</small><b>${status}</b></span>
    ${stamp ? `<span class="ds-carimbo-cena">${stamp}</span>` : ''}</div>`;
}

/**
 * Interrogatório entre partidas, no cartão do recado: a pergunta do fiscal e três respostas.
 * Cada resposta muda a ficha, mostra o carimbo e a fala dela e fica guardada (não pergunta de novo).
 * Fechar de qualquer jeito segue para o resultado da partida (`next`).
 * @param {string} stage etapa da ficha ('suspeito' ou 'inimigo')
 * @param {Function} next abre o resultado da partida
 */
function distInterrogate(stage, next) {
  let answered = false;
  const ended = game;
  const ask = () => {
    openModal(`<div class="cf cf-recado ds-interrog">${distScene()}
      <h2 class="cf-titulo">Sala de interrogatório</h2><p class="cf-tx" id="dsPergunta">O fiscal fecha a porta: “Por que tantas vogais, cidadão?”</p>
      <div class="cf-btns" role="group" aria-label="Sua resposta">${Object.entries(DIST_ANSWERS).map(([id, a], i) => `<button class="btn" data-ds-resp="${id}"${i ? '' : ' autofocus'}>${a.label}</button>`).join('')}</div></div>`, false, 'recado');
    $('#md').setAttribute('aria-describedby', 'dsPergunta');
    $('#md').onclick = event => {
      const button = event.target.closest('[data-ds-resp]');
      if (button) reply(button.dataset.dsResp);
    };
  };
  const reply = id => {
    const answer = DIST_ANSWERS[id], f = distFile();
    answered = true;
    f.interrog[stage] = id;
    f.pendente = '';
    if (id === 'coincidencia') f.mentiroso = true;
    if (id === 'confesso') { f.n = 1; f.mentiroso = false; }
    if (id === 'povo' && typeof f.resist !== 'number') f.resist = 0;
    store.set(DIST_FILE, f);
    openModal(`<div class="cf cf-recado ds-interrog ds-resp-${id}">${distScene(answer.stamp)}
      <h2 class="cf-titulo">Sala de interrogatório</h2><p class="cf-tx" id="dsFala">“${answer.say}” ${answer.after}</p>
      <div class="cf-btns"><button class="btn pri" data-close autofocus>Ver o resultado</button></div></div>`, false, 'recado');
    $('#md').setAttribute('aria-describedby', 'dsFala');
    readAloud(`Carimbo: ${answer.stamp}. ${answer.say} ${answer.after}`);
    if (distNow) distPaint(distNow);
  };
  ask();
  const overlay = $('#ov');
  const watch = new MutationObserver(() => {
    if (overlay.classList.contains('on')) return;
    watch.disconnect();
    if (!answered) {                                    // fechou sem responder: pergunta de novo no próximo fim
      const f = distFile();
      f.pendente = stage;
      store.set(DIST_FILE, f);
    }
    if (game === ended) next();                         // outra partida já começou: o resultado antigo não abre
  });
  watch.observe(overlay, { attributes: true, attributeFilter: ['class'] });
}

THEME_FX.distopia = {
  /**
   * Monta o cenário.
   * @param {HTMLElement} layer camada do cenário
   * @param {boolean} [variant] variante Resistência (resistencia.js): sem vigilância, com pichações e cartazes
   */
  start(layer, variant = false) {
    ensureFonts('Special Elite', 'JetBrains Mono');
    const dust = DIST_DUST.map(d => `<i class="mote${d.big ? ' big' : ''}" style="--x:${d.x}%;--y:${d.y}%;--dl:${d.delay}s;--du:${d.dur}s"></i>`).join('');
    const posters = variant ? `<span class="ds-cartaz c1"><b>LEIA.<br>ESCREVA.<br>ADIVINHE.</b></span>
      <span class="ds-cartaz c2"><small>NENHUMA LETRA</small><b>A MENOS</b></span>` : '';
    const clue = variant ? '<b>VOGAIS LIVRES</b><small>CONSOANTES TAMBÉM</small>'
      : '<small>AS VOGAIS JÁ SÃO NOSSAS. ESCREVA O RESTO:</small><b>_ I _ E _ _ A _ E</b>';
    layer.innerHTML = `<span class="ds-wall"></span><span class="ds-stains"></span>
      <span class="ds-pich g1">AS VOGAIS <br>SÃO DO POVO</span><span class="ds-pich g2">A, E, I, O, U <br>LIVRES</span>
      <span class="ds-pich g3">${clue}</span>${posters}
      <span class="ds-beam"></span><span class="ds-siren"></span><span class="ds-siren red"></span>
      <span class="ds-hazard top"></span><span class="ds-hazard bottom"></span>
      <span class="ds-dust">${dust}</span>
      <span class="ds-dark"></span><span class="ds-spot"></span><span class="ds-spot foco"></span>
      <span class="ds-mon"><span class="ds-screen"><span class="ds-feed"></span>
        <span class="ds-osd"><b>CAM 03 · SETOR 7</b><em class="rec">● REC</em><small data-ds-clock></small></span>
        <span class="ds-bars"><i></i><i></i><i></i></span><small class="ds-status">ANALISANDO PALPITES…</small></span></span>
      <span class="ds-plate p1"><b>SETOR 7</b><small>ZONA DE PALAVRAS AUTORIZADAS</small></span>
      <span class="ds-plate p2"><b>TOQUE DE RECOLHER · 22H</b></span>
      <span class="ds-plate p3"><b>PALPITES SÃO MONITORADOS</b></span>
      <span class="ds-plate id"><small>CIDADÃO</small><b data-ds-who></b><em data-ds-ficha></em></span>
      <span class="ds-noise"></span><span class="ds-scan"></span>`;
    const st = { layer, hud: distHud(variant), variant, shown: 0, game: null, outcome: '', resist: 0, downTimer: 0, talkTimer: 0 };
    if (variant) distClass(st, 'ds-resistencia', true);
    distNow = st;
    distSyncGame(st);
    const board = document.querySelector('#board');
    const follow = board ? new MutationObserver(() => distSyncGame(st)) : null;   // partida trocada: volta ao degrau dela
    if (follow) follow.observe(board, { childList: true });
    const clock = layer.querySelector('[data-ds-clock]');
    const tick = () => { clock.textContent = distClock(); };
    tick();
    let clockTimer = 0;
    const run = () => {
      clearInterval(clockTimer);
      clockTimer = 0;
      distClass(st, 'pausado', document.hidden);
      if (!document.hidden && !motionReduced()) { tick(); clockTimer = setInterval(tick, 1000); }
    };
    run();
    document.addEventListener('visibilitychange', run);
    let checks = 0;
    const idTimer = distSignPlate(layer) ? 0 : setInterval(() => {
      const found = distSignPlate(layer);
      if (found) distPaint(st);
      if (found || ++checks >= DIST_ID_CHECKS) clearInterval(idTimer);
    }, DIST_ID_CHECK_MS);
    return () => {
      clearInterval(clockTimer);
      clearInterval(idTimer);
      clearTimeout(st.downTimer);
      clearTimeout(st.talkTimer);
      if (follow) follow.disconnect();
      st.hud.forEach(el => el.remove());
      document.removeEventListener('visibilitychange', run);
      if (distNow === st) {                             // outro cenário da Distopia já entrou: ele cuida das teclas
        distNow = null;
        delete document.documentElement.dataset.dsRastreio;
      }
    };
  },
  sound(kind, kit) {
    const play = DIST_SOUNDS[kind];
    if (!play) return false;
    play(kit);
    return true;
  },
  moment(name) {
    const st = distNow;
    if (name === 'erro') distDenied(st);
    if (name === 'derrota') distFailed(st);
    if (!st) return;
    if (name === 'palpite') distGuess(st);
    if (name === 'vitoria' && st.outcome === 'fugiu' && motionReduced()) {
      distStampOn('FUGIU', { big: true, sub: 'Operação Vogal', note: 'da vigilância', cls: 'ds-fugiu' });   // parado: o carimbo comum não aparece
    }
  },
  beforeEnd(next) {
    return distNow ? distBeforeEnd(distNow, next) : false;
  },
  stamp(tries, rows) {
    const st = distNow;
    const number = String(Object.values(store.get('stats', {})).reduce((sum, s) => sum + ((s && s.played) || 0), 0) + 1).padStart(4, '0');
    if (st && st.outcome === 'fugiu') {
      return { cls: 'stamp-ds ds-fugiu', html: `<div><small>Operação Vogal · ${tries}/${rows}</small><b>FUGIU</b><em>da vigilância</em></div>` };
    }
    if (st && st.variant) {
      const verdict = tries <= 2 ? 'vitória do povo' : tries <= 4 ? 'palavra libertada' : 'liberto por pouco';
      return { cls: 'stamp-ds ds-liberto', html: `<div><small>Ato nº ${number} · ${tries}/${rows}</small><b>LIBERTO</b><em>${verdict}</em></div>` };
    }
    const verdict = tries <= 2 ? 'cidadão exemplar' : tries <= 4 ? 'conduta aceitável' : 'aprovado com ressalvas';
    return { cls: 'stamp-ds', html: `<div><small>Inspeção nº ${number} · ${tries}/${rows}</small><b>APROVADO</b><em>${verdict}</em></div>` };
  },
};
