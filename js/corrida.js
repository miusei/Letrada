/**
 * Letrada — modo Speedrun (corrida contra o relógio, neste aparelho).
 *
 * A pessoa escolhe a categoria (1, 5 ou 10 palavras, 3 minutos ou Sobrevivência) e o
 * número de letras. O tabuleiro já fica pronto e o cronômetro parado: o tempo começa na primeira
 * letra digitada. Cada palavra acertada vira uma divisão, comparada com o recorde
 * pessoal (verde à frente, vermelho atrás) e com a melhor divisão daquela posição
 * (dourado quando bate a melhor da história).
 *
 * Regras: sem dicas; errar a palavra perde a corrida (ou, com "Pular com +30 s", soma
 * 30 s e segue). Nos 3 minutos, errar só passa para a próxima. Na Sobrevivência as
 * palavras vêm sem fim, sem repetir, e a corrida acaba na primeira não acertada (ou em
 * "Desistir"); o recorde é o maior número de palavras e, no empate, o menor tempo médio.
 * Não há pausa, e a
 * corrida em andamento nunca é guardada: sair do modo ou fechar a página perde.
 * Tudo fica no aparelho ('corrida' e 'corridaCfg'); nada vai ao servidor.
 *
 * O painel (#corrida, dentro da linha extra #linhaExtra, entre a barra e o tabuleiro) só
 * existe na tela no modo: fora dele fica [hidden] e a classe .modo-corrida sai do .app, e a
 * linha extra some junto, sem reservar altura (css/base.css).
 *
 * Estado: game.corrida = { cat, len, pular, fase ('pronto' | 'correndo' | 'fim'), t0,
 * fimMs, divs ([{ ms (acumulado), w, p (pulada), ouro }]), usadas, ref (recorde no
 * começo), ouroAntes, perdida, desistiu, palavraPerdida, pend, mostrada, novoRecorde }.
 * Depende de: util.js, config.js, jogo.js; na hora de desenhar, tela.js e janelas.js.
 */

/** Categorias: quantas palavras ou quanto tempo (a ordem das chaves é a da tela). */
const RACE_CATS = {
  1: { nome: '1 palavra', curto: '1 palavra', palavras: 1 },
  5: { nome: '5 palavras', curto: '5 palavras', palavras: 5 },
  10: { nome: '10 palavras', curto: '10 palavras', palavras: 10 },
  '3m': { nome: '3 minutos', curto: '3 min', limite: 180000 },
  sob: { nome: 'Sobrevivência', curto: 'Sobrevivência', sobrevive: true },
};
const RACE_LENGTHS = [4, 5, 6, 7, 8];
const RACE_PENALTY_MS = 30000;
const RACE_RECENT = 10;                     // últimos tempos guardados por categoria
const RACE_CONFIRM_MS = 60000;              // recomeçar pede confirmação depois de 1 minuto
const RACE_COMPACT_ROWS = 2;                // divisões à vista no celular (mais a da vez)
const RACE_LAST_WORDS = 5;                  // Sobrevivência: linhas na lista (com a da vez)

/** Configuração escolhida (guardada entre as visitas). */
const raceCfg = { cat: '5', len: 5, pular: false, ...store.get('corridaCfg', {}) };
raceCfg.cat = String(raceCfg.cat);
if (!RACE_CATS[raceCfg.cat]) raceCfg.cat = '5';
if (!RACE_LENGTHS.includes(raceCfg.len)) raceCfg.len = 5;

/** "Pular com +30 s" só existe nas categorias de 1, 5 e 10 palavras. */
const raceSkips = cat => Boolean(RACE_CATS[cat].palavras);
/** Chave dos recordes de uma combinação (pular conta só nas categorias de palavras). */
const raceKey = (cat, len, pular) => `${cat}-${len}${pular && raceSkips(cat) ? 'p' : ''}`;
/** Nome da categoria para mostrar. */
const raceCatName = (cat, len, pular) => `${RACE_CATS[cat].nome} · ${len} letras${pular && raceSkips(cat) ? ' · com pulos' : ''}`;

/** Recordes de todas as categorias: { chave: { pb, ouro, corridas, terminadas, ultimos } }. */
function raceRecords() {
  const all = store.get('corrida', {});
  return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
}
const emptyRaceRecord = () => ({ pb: null, ouro: [], corridas: 0, terminadas: 0, ultimos: [] });
const raceRecord = key => ({ ...emptyRaceRecord(), ...(raceRecords()[key] || {}) });
function saveRaceRecord(key, record) {
  const all = raceRecords();
  all[key] = record;
  store.set('corrida', all);
}

/* =====================================================================
   TEMPOS NA TELA
   ===================================================================== */

const pad2 = n => String(n).padStart(2, '0');
/** Cronômetro: 00:42.17 (minutos, segundos e centésimos). */
function raceClock(ms) {
  const cs = Math.floor(Math.max(0, ms) / 10);
  return `${pad2(Math.floor(cs / 6000))}:${pad2(Math.floor(cs / 100) % 60)}.${pad2(cs % 100)}`;
}
/** Tempo de uma divisão: 8.34, 12.34 ou 1:02.45. */
function raceTime(ms) {
  const cs = Math.floor(Math.max(0, ms) / 10), m = Math.floor(cs / 6000), s = Math.floor(cs / 100) % 60;
  return m ? `${m}:${pad2(s)}.${pad2(cs % 100)}` : `${s}.${pad2(cs % 100)}`;
}
/** Diferença para o recorde: −1,24 ou +0,87 (com vírgula, como se fala). */
function raceDelta(ms) {
  const sign = ms < 0 ? '−' : '+', cs = Math.round(Math.abs(ms) / 10), m = Math.floor(cs / 6000);
  const s = Math.floor(cs / 100) % 60, c = pad2(cs % 100);
  return m ? `${sign}${m}:${pad2(s)},${c}` : `${sign}${s},${c}`;
}

/* =====================================================================
   CORRIDA
   ===================================================================== */

/** Tempo da corrida agora (com as penalidades). */
const raceNow = c => (c.fase === 'correndo' ? performance.now() - c.t0 : c.fase === 'fim' ? c.fimMs : 0);
/** Duração da divisão i. */
const splitMs = (c, i) => c.divs[i].ms - (i ? c.divs[i - 1].ms : 0);

/** Respostas que servem para a corrida (as mesmas do Clássico, do tamanho escolhido). */
function racePool(len) {
  const pool = WORD_SOURCES.classic.items.filter(x => x.n.length === len);
  return pool.length ? pool : WORD_SOURCES.classic.items.filter(x => x.n.length === 5);
}

/** Tempo médio por palavra acertada (0 sem nenhuma). */
const raceAverage = (ms, n) => (n ? ms / n : 0);
/** Palavras da lista que ainda não saíram nesta corrida. */
const raceFreshWords = (pool, used) => {
  const seen = new Set(used);
  return pool.filter(x => !seen.has(x.n));
};

/** Arruma o tabuleiro para a próxima palavra (a partida continua a mesma). */
function setRaceWord() {
  const c = game.corrida, pool = racePool(c.len);
  const fresh = raceFreshWords(pool, c.usadas);
  const answer = randomItem(fresh.length ? fresh : pool);
  c.usadas.push(answer.n);
  const L = answer.n.length;
  Object.assign(game, {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    ans: answer, L, rows: ATTEMPTS_BY_LENGTH[L],
    g: [], e: [], who: [], cur: '', pos: 0, blocked: 0, rev: {}, elim: [], over: false, won: false, reason: '', log: [], anim: -1, used: -1,
  });
}

/** Começa uma corrida nova (tabuleiro pronto, cronômetro parado até a primeira letra). */
function newRaceGame() {
  const cat = raceCfg.cat, len = raceCfg.len, pular = raceCfg.pular && raceSkips(cat);
  const record = raceRecord(raceKey(cat, len, pular));
  game = createGame({ mode: 'corrida', src: 'classic', len, words: 1, maxH: 0 });
  game.fb = false;               // a corrida não é trocada quando a lista completa chega
  game.corrida = {
    cat, len, pular, fase: 'pronto', t0: 0, fimMs: 0, divs: [], usadas: [],
    ref: record.pb, ouroAntes: [...record.ouro], perdida: false, desistiu: false, palavraPerdida: null, pend: false, mostrada: false, novoRecorde: false,
  };
  setRaceWord();
  afterStateChange();
  // a lista completa ainda está chegando: troca a palavra enquanto ninguém começou
  if (!fullDictionary && wordsLoading) {
    const race = game.corrida;
    wordsLoading.then(() => {
      if (!game || game.corrida !== race || race.fase !== 'pronto' || (game.cur && game.cur.trim())) return;
      race.usadas = [];
      setRaceWord();
      render();
    });
  }
}

let raceDeadlineTimer = null;

/** Primeira letra da corrida: o cronômetro começa agora. Chamada por typeLetter. */
function raceFirstLetter() {
  const c = game.corrida;
  if (c.fase !== 'pronto') return;
  c.fase = 'correndo';
  c.t0 = performance.now();
  const key = raceKey(c.cat, c.len, c.pular), record = raceRecord(key);
  record.corridas++;
  saveRaceRecord(key, record);
  clearTimeout(raceDeadlineTimer);
  if (RACE_CATS[c.cat].limite) raceDeadlineTimer = setTimeout(() => checkRaceDeadline(c), RACE_CATS[c.cat].limite + 20);
  renderRace();
}

/** 3 minutos: acabou o tempo (pelo quadro de animação ou, com a aba escondida, pelo aviso de reserva). */
function checkRaceDeadline(c) {
  if (!game || game.corrida !== c || c.fase !== 'correndo') return false;
  const limit = RACE_CATS[c.cat].limite;
  if (!limit || performance.now() - c.t0 < limit) return false;
  c.fase = 'fim';
  c.fimMs = limit;
  c.pend = false;
  game.over = true;
  game.cur = '';
  animating = false;
  finishRace();
  return true;
}

/**
 * Logo depois de cada palpite (antes das peças virarem). Chamada por applyGuessResults.
 * Marca a divisão na hora do Enter, para o tempo ser o do palpite e não o da animação.
 */
function raceGuessDone(solved) {
  const c = game.corrida;
  if (c.fase !== 'correndo') return;
  c.pend = true;
  const now = performance.now() - c.t0, words = RACE_CATS[c.cat].palavras;
  if (RACE_CATS[c.cat].limite && now >= RACE_CATS[c.cat].limite) return;   // o tempo acabou antes do Enter
  if (solved) {
    addRaceSplit(c, now, false);
    // Sobrevivência: se um dia as palavras do tamanho acabarem, a corrida termina em vez de repetir
    const exhausted = RACE_CATS[c.cat].sobrevive && !raceFreshWords(racePool(c.len), c.usadas).length;
    if ((words && c.divs.length >= words) || exhausted) endRace(c, now);
    return;
  }
  if (!game.over || c.cat === '3m') return;          // ainda há tentativas; nos 3 minutos, errar só passa
  if (c.pular) {
    c.t0 -= RACE_PENALTY_MS;                         // +30 s no relógio
    addRaceSplit(c, now + RACE_PENALTY_MS, true);
    if (c.divs.length >= words) endRace(c, now + RACE_PENALTY_MS);
    return;
  }
  c.perdida = true;
  c.palavraPerdida = { ...game.ans };
  endRace(c, now);
}

/** Guarda a divisão e atualiza a melhor daquela posição. */
function addRaceSplit(c, ms, skipped) {
  const i = c.divs.length, split = ms - (i ? c.divs[i - 1].ms : 0);
  const best = c.ouroAntes[i];
  c.divs.push({ ms, w: wordDisplay(game.ans), p: skipped, ouro: !skipped && best != null && split < best });
  if (skipped || RACE_CATS[c.cat].sobrevive) return;   // Sobrevivência não tem divisão de ouro
  const key = raceKey(c.cat, c.len, c.pular), record = raceRecord(key);
  if (record.ouro[i] == null || split < record.ouro[i]) {
    record.ouro[i] = Math.round(split);
    saveRaceRecord(key, record);
  }
}

/** O relógio para (a janela de fim vem depois que as peças viram). */
function endRace(c, ms) {
  c.fase = 'fim';
  c.fimMs = ms;
}

/**
 * O resultado de uma corrida terminada é melhor que o recorde? Nos 3 minutos e na Sobrevivência:
 * mais palavras; no empate, a última acertada mais cedo (o menor tempo médio por palavra).
 */
function raceBeats(c, pb) {
  if (RACE_CATS[c.cat].limite || RACE_CATS[c.cat].sobrevive) {
    const n = c.divs.length, ms = n ? c.divs[n - 1].ms : 0;
    return n > 0 && (!pb || n > pb.n || (n === pb.n && ms < pb.ms));
  }
  return !c.perdida && (!pb || c.fimMs < pb.ms);
}

/** Fim da corrida: guarda recorde, últimos tempos e mostra a janela. */
function finishRace() {
  const c = game.corrida;
  if (c.mostrada) return;
  c.mostrada = true;
  clearTimeout(raceDeadlineTimer);
  const key = raceKey(c.cat, c.len, c.pular), record = raceRecord(key);
  const survival = RACE_CATS[c.cat].sobrevive, finished = !c.perdida;
  if (survival) {
    // sempre acaba numa palavra não acertada: o que vale é o que veio antes (não conta como "terminada")
    const n = c.divs.length, ms = n ? Math.round(c.divs[n - 1].ms) : 0;
    record.ultimos = [{ ms, n, d: brasiliaDate() }, ...record.ultimos].slice(0, RACE_RECENT);
    c.novoRecorde = raceBeats(c, record.pb);
    if (c.novoRecorde) record.pb = { ms, n, d: brasiliaDate() };
  } else if (finished) {
    const n = c.divs.length, ms = RACE_CATS[c.cat].limite ? (n ? c.divs[n - 1].ms : 0) : c.fimMs;
    record.terminadas++;
    record.ultimos = [{ ms: Math.round(ms), n, d: brasiliaDate() }, ...record.ultimos].slice(0, RACE_RECENT);
    c.novoRecorde = raceBeats(c, record.pb);
    if (c.novoRecorde) {
      record.pb = { ms: Math.round(ms), n, divs: c.divs.map(d => Math.round(d.ms)), palavras: c.divs.map(d => d.w), d: brasiliaDate() };
    }
  }
  saveRaceRecord(key, record);
  vibrate(c.novoRecorde ? [30, 60, 30, 60, 120] : finished ? [30, 60, 30] : 250);
  if (finished) playSound('win');
  checkAchievements();
  render();
  setTimeout(() => { if (game && game.corrida === c) showRaceEnd(); }, animationMs(c.perdida ? 700 : 350));
}

/** Sobrevivência: a pessoa para aqui. A palavra da vez fica como a que encerrou a corrida. */
function giveUpRace(c) {
  if (!game || game.corrida !== c || c.fase !== 'correndo') return;
  endRace(c, raceNow(c));
  c.perdida = true;
  c.desistiu = true;
  c.pend = false;
  c.palavraPerdida = { ...game.ans };
  game.over = true;
  game.cur = '';
  animating = false;
  finishRace();
}

/** "Desistir" pede confirmação (um toque sem querer acabaria com a corrida). */
function confirmGiveUp() {
  const c = game.corrida;
  confirmDialog({
    title: 'Desistir?',
    text: `A corrida acaba aqui, com ${plural(c.divs.length, 'palavra acertada', 'palavras acertadas')}.`,
    confirm: 'Desistir', cancel: 'Continuar correndo', danger: true,
    onConfirm: () => { closeModal(); giveUpRace(c); },
  });
}

/** Depois que as peças viram. Chamada por afterGuessRevealed (que para por aqui no modo). */
function raceAfterReveal() {
  const c = game.corrida;
  if (!c.pend) return;                               // palpite de uma corrida que já foi trocada
  c.pend = false;
  if (c.fase === 'fim') return finishRace();
  if (!game.over) return;                            // errou, mas ainda há tentativas
  if (!game.won) toast(`Era ${wordDisplay(game.ans)}`, 1400);   // passou da palavra (3 minutos ou pulo)
  setRaceWord();
  render();
  playRaceSwap();
}

/** A próxima palavra entra com uma transição curtinha (parada com "Reduzir animações"). */
function playRaceSwap() {
  const board = $('#board');
  board.classList.remove('cr-troca');
  if (motionReduced()) return;
  void board.offsetWidth;
  board.classList.add('cr-troca');
  setTimeout(() => board.classList.remove('cr-troca'), animationMs(260));
}

/** Quanto as peças levam para virar na corrida (bem mais rápido que no jogo normal; no modo rápido dos testes, quase nada). */
function raceRevealMs() {
  if (motionReduced()) return animationMs(90);
  return animationMs(game.won ? 360 : game.L * 60 + 300);
}

/** Recomeçar: na hora, ou com confirmação se a corrida já passou de 1 minuto. */
function restartRace() {
  const c = game && game.corrida;
  if (!c) return;
  const long = raceNow(c) > RACE_CONFIRM_MS, counting = RACE_CATS[c.cat].sobrevive && c.divs.length > 0;
  if (c.fase === 'correndo' && (long || counting)) {
    return confirmDialog({
      title: 'Recomeçar a corrida?',
      text: counting ? 'Esta corrida será perdida, sem contar para o recorde. Para guardar, use Desistir.'
        : 'Esta corrida já passou de 1 minuto e será perdida.',
      confirm: 'Recomeçar', cancel: 'Continuar correndo', danger: true,
      onConfirm: () => newGame('corrida'),
    });
  }
  closeModal();
  newGame('corrida');
}

/* =====================================================================
   PAINEL NA TELA (na linha extra acima do tabuleiro; no computador, a coluna da direita)
   ===================================================================== */

let raceFrame = 0;

/** Comparação de uma divisão com o recorde: classe e texto. */
function raceCompare(c, i) {
  const d = c.divs[i], ref = c.ref && c.ref.divs && c.ref.divs[i];
  if (d.p) return { cls: 'cr-pula', text: `+${RACE_PENALTY_MS / 1000} s` };
  const gold = d.ouro ? 'cr-ouro' : '';
  if (ref == null) return { cls: gold, text: '' };
  const diff = d.ms - ref;
  return { cls: gold || (diff <= 0 ? 'cr-frente' : 'cr-atras'), text: raceDelta(diff) };
}

/** Soma das melhores divisões (nas categorias de mais de uma palavra, quando todas existem). */
function raceBestPossible(cat, ouro) {
  const n = RACE_CATS[cat].palavras;
  if (!n || n < 2 || ouro.length < n || ouro.slice(0, n).some(x => x == null)) return null;
  return ouro.slice(0, n).reduce((a, b) => a + b, 0);
}
/** A categoria mostra "Melhor possível"? */
const raceHasBestPossible = cat => (RACE_CATS[cat].palavras || 0) > 1;

/** Palavras e tempo médio, como a Sobrevivência mostra um resultado. */
const raceSurvivalText = (n, ms) => `${plural(n, 'palavra', 'palavras')}${n ? ` · média ${raceTime(raceAverage(ms, n))}` : ''}`;

/** Texto do recorde pessoal (tempo; palavras nos 3 minutos e na Sobrevivência). */
const racePbText = (cat, pb) => (!pb ? '—' : RACE_CATS[cat].sobrevive ? raceSurvivalText(pb.n, pb.ms)
  : RACE_CATS[cat].limite ? `${plural(pb.n, 'palavra', 'palavras')} · ${raceTime(pb.ms)}` : raceTime(pb.ms));

/** Rótulo de cada coluna das divisões, só para o leitor de tela (a tela tem o cabeçalho). Fica entre as colunas, fora delas. */
const raceSr = text => `<span class="sr"> ${text} </span>`;

/** Cabeçalho mínimo da lista de divisões (o que é cada número), alinhado com as colunas. */
const raceHeaderHtml = withWord => `<li class="cr-cab" aria-hidden="true"><span class="cr-n">nº</span>${withWord ? '<span class="cr-w">palavra</span>' : ''}`
  + '<span class="cr-s">tempo</span><span class="cr-t">total</span><span class="cr-d">dif.</span></li>';

/** Uma linha da lista de divisões. */
function raceRowHtml(c, i, withWord) {
  const d = c.divs[i], cmp = raceCompare(c, i);
  return `<li class="cr-div ${cmp.cls}">${raceSr('Palavra')}<span class="cr-n">${i + 1}</span>${withWord ? `<span class="cr-w">${escapeHtml(d.w)}</span>` : ''}`
    + `${raceSr(', tempo')}<span class="cr-s">${d.p ? 'pulada' : raceTime(splitMs(c, i))}</span>${raceSr(', total')}<span class="cr-t">${raceTime(d.ms)}</span>`
    + `${cmp.text ? raceSr(', diferença para o recorde') : ''}<span class="cr-d">${escapeHtml(cmp.text)}</span></li>`;
}

/** Linha da palavra da vez (com o tempo do recorde nessa divisão, quando há). */
function raceCurrentRowHtml(c, withWord) {
  const i = c.divs.length, ref = c.ref && c.ref.divs && c.ref.divs[i];
  return `<li class="cr-div cr-vez">${raceSr('Palavra da vez')}<span class="cr-n">${i + 1}</span>${withWord ? '<span class="cr-w">…</span>' : ''}`
    + `${ref != null ? raceSr(', recorde pessoal') : ''}<span class="cr-s" aria-hidden="true">${ref != null ? 'RP' : ''}</span><span class="cr-t">${ref != null ? raceTime(ref) : ''}</span><span class="cr-d" id="crVivo"></span></li>`;
}

/** Desenha o painel (ou o esconde fora do modo). Chamada por render(). */
function renderRace() {
  const el = $('#corrida'), c = game && game.corrida;
  const on = Boolean(c);
  el.hidden = !on;
  $('.app').classList.toggle('modo-corrida', on);
  if (on) document.documentElement.dataset.corrida = c.fase;
  else delete document.documentElement.dataset.corrida;
  cancelAnimationFrame(raceFrame);
  if (!on) { if (el.innerHTML) el.innerHTML = ''; return; }

  const words = RACE_CATS[c.cat].palavras, limit = RACE_CATS[c.cat].limite, survival = Boolean(RACE_CATS[c.cat].sobrevive);
  const total = words || Math.max(c.divs.length + 1, c.ref ? c.ref.n : 0);
  const showCurrent = c.fase !== 'fim' && (!words || c.divs.length < words);
  const recent = c.divs.map((_, i) => i).slice(-RACE_COMPACT_ROWS);
  const compact = c.fase === 'pronto'
    ? `<li class="cr-dica">O tempo começa na primeira letra</li>${c.ref ? `<li class="cr-dica cr-rp">RP ${escapeHtml(racePbText(c.cat, c.ref))}</li>` : ''}`
    : raceHeaderHtml(false) + recent.map(i => raceRowHtml(c, i, false)).join('') + (showCurrent ? raceCurrentRowHtml(c, false) : '');
  const full = raceHeaderHtml(true) + [...Array(total).keys()].map(i => {
    if (i < c.divs.length) return raceRowHtml(c, i, true);
    if (i === c.divs.length && showCurrent) return raceCurrentRowHtml(c, true);
    const ref = c.ref && c.ref.divs && c.ref.divs[i];
    return `<li class="cr-div cr-falta"><span class="cr-n">${i + 1}</span><span class="cr-w"></span><span class="cr-s"></span><span class="cr-t">${ref != null ? raceTime(ref) : ''}</span><span class="cr-d"></span></li>`;
  }).join('');
  const best = raceBestPossible(c.cat, c.ouroAntes);
  const lists = survival ? raceSurvivalLists(c, showCurrent) : { compact, full };
  const giveUp = survival && c.fase === 'correndo';
  el.classList.toggle('cr-uma', words === 1);
  el.classList.toggle('cr-sob', survival);
  el.innerHTML = `<div class="cr-relogio">
      <span class="cr-tempo${c.perdida ? ' cr-perdeu' : ''}" id="crTempo" role="timer" aria-label="${limit ? 'Tempo restante' : 'Cronômetro'}">${raceClock(limit ? limit - raceNow(c) : raceNow(c))}</span>
      <button class="cr-cat" data-cr-cat aria-label="Categoria: ${escapeHtml(raceCatName(c.cat, c.len, c.pular))}. Trocar">
        <span>${escapeHtml(RACE_CATS[c.cat].curto)}<i class="cr-ponto"> · </i><em>${c.len} letras${c.pular ? ' · pulos' : ''}</em></span><b class="cr-trocar" aria-hidden="true">Trocar</b>${svgIcon('<path d="M7 7h11l-3-3M17 17H6l3 3"/>', 'cr-trocar-ic')}</button>
    </div>
    <div class="cr-botoes">
      <button class="cr-ic" data-cr-rec aria-label="Recordes" title="Recordes">${svgIcon(ICONS.trophy)}</button>
      ${giveUp ? `<button class="cr-ic cr-re" data-cr-desistir aria-label="Desistir" title="Desistir">${svgIcon(ICONS.flag)}</button>`
        : `<button class="cr-ic cr-re" data-cr-restart aria-label="Recomeçar" title="Recomeçar (Esc)">${svgIcon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>')}<span>Recomeçar</span></button>`}
    </div>${survival ? raceScoreHtml(c) : ''}
    <ol class="cr-lista cr-curta" aria-label="Últimas divisões">${lists.compact}</ol>
    <ol class="cr-lista cr-toda" aria-label="Divisões">${lists.full}</ol>
    <dl class="cr-soma">${raceHasBestPossible(c.cat) ? `<div><dt>Melhor possível</dt><dd>${best != null ? raceTime(best) : '—'}</dd></div>` : ''}
      ${survival ? `<div><dt>Tempo médio</dt><dd>${raceAverageText(c)}</dd></div>` : ''}
      <div><dt>Recorde pessoal</dt><dd>${escapeHtml(racePbText(c.cat, c.ref))}</dd></div></dl>`;
  showCurrentSplit(el);
  if (c.fase === 'correndo') raceFrame = requestAnimationFrame(() => tickRace(c));
}

/** Tempo médio da corrida em andamento (— antes do primeiro acerto). */
const raceAverageText = c => (c.divs.length ? raceTime(raceAverage(c.divs[c.divs.length - 1].ms, c.divs.length)) : '—');

/** Sobrevivência: quantas acertou, em destaque (no celular, com o tempo médio e o recorde ao lado). */
function raceScoreHtml(c) {
  const n = c.divs.length;
  return `<div class="cr-placar"><b class="cr-feitas">${n}</b><span class="sr"> ${n === 1 ? 'palavra acertada' : 'palavras acertadas'}</span><span class="cr-rotulo" aria-hidden="true">${n === 1 ? 'palavra' : 'palavras'}</span>
    <dl><div><dt>média</dt><dd>${raceAverageText(c)}</dd></div><div><dt>recorde</dt><dd>${c.ref ? c.ref.n : '—'}</dd></div></dl></div>`;
}

/** Sobrevivência: só as últimas palavras (a lista não cresce sem fim). */
function raceSurvivalLists(c, showCurrent) {
  const rows = c.divs.map((_, i) => i);
  const current = showCurrent ? raceCurrentRowHtml(c, true) : '';
  const last = max => rows.slice(-(max - (showCurrent ? 1 : 0))).map(i => raceRowHtml(c, i, true)).join('');
  if (c.fase === 'pronto') {
    const record = c.ref ? `<li class="cr-dica cr-rp">Recorde: ${plural(c.ref.n, 'palavra', 'palavras')}</li>` : '';
    return { compact: `<li class="cr-dica">O tempo começa na primeira letra</li>${record}`, full: raceHeaderHtml(true) + current };
  }
  return { compact: last(2) + current, full: raceHeaderHtml(true) + last(RACE_LAST_WORDS) + current };
}

/**
 * Lista inteira (computador): quando não cabe no painel, ela rola por dentro. A cada desenho, a
 * palavra da vez (ou, no fim, a última divisão) fica à vista, com a anterior acima dela.
 */
function showCurrentSplit(el) {
  const list = el.querySelector('.cr-toda');
  if (!list || list.scrollHeight <= list.clientHeight) return;
  const rows = list.querySelectorAll('.cr-div:not(.cr-falta)');
  const row = list.querySelector('.cr-vez') || rows[rows.length - 1];
  if (!row) return;
  const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
  list.scrollTop = Math.max(0, top + row.offsetHeight * 2 - list.clientHeight);
}

/** Um quadro do cronômetro (só enquanto a corrida está rodando). */
function tickRace(c) {
  if (!game || game.corrida !== c || c.fase !== 'correndo') return;
  if (checkRaceDeadline(c)) return;
  const limit = RACE_CATS[c.cat].limite, now = raceNow(c);
  const clock = $('#crTempo');
  if (clock) clock.textContent = raceClock(limit ? limit - now : now);
  // atrás do recorde na divisão da vez: a diferença aparece ao vivo, em vermelho
  const ref = c.ref && c.ref.divs && c.ref.divs[c.divs.length], behind = ref != null && now > ref;
  document.querySelectorAll('#corrida .cr-vez .cr-d').forEach(live => {
    live.textContent = behind ? raceDelta(now - ref) : '';
    live.classList.toggle('cr-atras', behind);
  });
  raceFrame = requestAnimationFrame(() => tickRace(c));
}

/* =====================================================================
   JANELAS: CATEGORIA, FIM DA CORRIDA E RECORDES
   ===================================================================== */

/** Opções curtas do seletor (cabem quatro lado a lado no celular). */
const RACE_CAT_OPTIONS = () => Object.entries(RACE_CATS).map(([id, x]) => [id, x.sobrevive ? x.curto : x.limite ? '3 min' : String(x.palavras)]);

/** Texto curto da regra de cada categoria. */
const raceRuleText = cat => (cat === 'sob' ? 'Palavras sem fim: a corrida acaba na primeira que você não acertar.'
  : cat === '3m' ? 'Quantas palavras você acerta em 3 minutos. Errar uma só passa para a próxima.'
  : cat === '1' ? 'Uma palavra só, no menor tempo.' : `Acerte ${RACE_CATS[cat].palavras} palavras seguidas no menor tempo.`);

/** Segmentos de categoria e de letras (e o pulo), comuns à escolha da corrida e aos recordes. */
function raceCategoryRows(c, pularTitle, pularSub, withRule) {
  return [
    panelSegment({ title: 'Palavras', name: 'cat', options: RACE_CAT_OPTIONS(), value: c.cat, sub: withRule ? raceRuleText(c.cat) : '' }),
    panelSegment({ title: 'Letras', name: 'len', options: RACE_LENGTHS.map(n => [n, String(n)]), value: c.len }),
    !raceSkips(c.cat) ? '' : panelToggle({ title: pularTitle, on: c.pular, attrs: 'data-sw="pular"', sub: pularSub }),
  ];
}

/** Escolha da categoria, do número de letras e da opção de pular (painel, com "Pronto" fixo no pé). */
function showRaceSetup() {
  const c = { cat: raceCfg.cat, len: raceCfg.len, pular: raceCfg.pular };
  const draw = keep => {
    openPanel({
      id: 'speedrun', title: 'Speedrun', keep,
      body: `<p class="note">Contra o relógio, neste aparelho. O tempo começa na primeira letra; não há dicas nem pausa.</p>
        ${panelSection('Categoria', raceCategoryRows(c, 'Pular com +30 s', 'Errar a palavra soma 30 segundos em vez de perder a corrida (recordes à parte)', true), 'categoria')}
        ${panelSection('Seus tempos', panelRow({ title: 'Recordes', sub: 'Recorde pessoal, divisões e últimas corridas', icon: ICONS.trophy, attrs: 'data-cr-rec' }), 'tempos')}`,
      foot: '<button class="btn pri" data-cr-ok>Pronto</button>',
    });
    $('#md').onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      if ('crRec' in button.dataset) return showRaceRecords(() => draw(false), 'Speedrun');
      if (applyFormClick(c, button.dataset)) {
        c.cat = String(c.cat);
        return draw(true);
      }
      if (!('crOk' in button.dataset)) return;
      const changed = c.cat !== raceCfg.cat || c.len !== raceCfg.len || Boolean(c.pular) !== Boolean(raceCfg.pular);
      Object.assign(raceCfg, { cat: c.cat, len: c.len, pular: Boolean(c.pular) });
      store.set('corridaCfg', raceCfg);
      if (changed || game.corrida.fase === 'fim') restartRace();
      else closeModal();
    };
  };
  draw(false);
}

/** Tabela de divisões da janela de fim (com as palavras). */
const raceTableHtml = c => (c.divs.length ? `<ol class="cr-tabela">${c.divs.map((_, i) => raceRowHtml(c, i, true)).join('')}</ol>` : '');

/** Janela do fim da corrida. */
function showRaceEnd() {
  const c = game.corrida, limit = RACE_CATS[c.cat].limite;
  if (RACE_CATS[c.cat].sobrevive) return showSurvivalEnd();
  const golds = c.divs.filter(d => d.ouro).length;
  const title = c.perdida ? 'Corrida perdida' : c.novoRecorde ? 'NOVO RECORDE!' : 'Corrida concluída';
  const big = limit ? plural(c.divs.length, 'palavra', 'palavras') : raceClock(c.fimMs);
  const record = raceRecord(raceKey(c.cat, c.len, c.pular)), best = raceBestPossible(c.cat, record.ouro);
  let compare = '';
  if (!c.perdida && !limit && c.ref) compare = `${raceDelta(c.fimMs - c.ref.ms)} ${c.novoRecorde ? 'no recorde anterior' : 'do recorde'}`;
  openModal(`<div class="cr-fim${c.novoRecorde ? ' cr-novo' : ''}${c.perdida ? ' cr-fim-perdida' : ''}">
    <p class="cr-fim-cat">${escapeHtml(raceCatName(c.cat, c.len, c.pular))}</p>
    <h2 class="cr-fim-titulo">${title}</h2>
    <p class="cr-fim-tempo">${big}</p>
    ${limit && c.divs.length ? `<p class="sub u-center">Última em ${raceTime(c.divs[c.divs.length - 1].ms)}</p>` : ''}
    ${compare ? `<p class="sub u-center cr-fim-dif">${compare}</p>` : ''}
    ${c.perdida ? `<p class="sub u-center">Parou na palavra ${c.divs.length + 1}. A palavra era</p>${answersHtml(true)}` : ''}
    ${golds ? `<p class="cr-fim-ouro">${plural(golds, 'divisão de ouro', 'divisões de ouro')}</p>` : ''}
    ${RACE_CATS[c.cat].palavras === 1 ? '' : raceTableHtml(c)}
    <dl class="cr-soma cr-soma-fim">${raceHasBestPossible(c.cat) ? `<div><dt>Melhor possível</dt><dd>${best != null ? raceTime(best) : '—'}</dd></div>` : ''}
      <div><dt>Recorde pessoal</dt><dd>${escapeHtml(racePbText(c.cat, record.pb))}</dd></div></dl>
    ${RACE_END_BUTTONS()}</div>`);
  bindRaceEnd();
}

/** Botões do pé da janela de fim. */
const RACE_END_BUTTONS = () => `<button class="nudge" data-cr-rec>${svgIcon(ICONS.trophy)}Ver recordes</button>
    <div class="btns end-btns"><button class="btn" data-cr-share>Compartilhar</button><button class="btn pri" data-cr-again>Correr de novo</button></div>`;

/** Janela do fim da Sobrevivência: quantas, a palavra que encerrou (com o verbete) e o tempo médio. */
function showSurvivalEnd() {
  const c = game.corrida, n = c.divs.length, record = raceRecord(raceKey(c.cat, c.len, c.pular));
  const word = c.palavraPerdida
    ? `<p class="sub u-center">${c.desistiu ? 'Você desistiu nesta palavra' : 'Quem derrubou você'}</p>${answersHtml(true)}${verbeteHtml(c.palavraPerdida)}` : '';
  openModal(`<div class="cr-fim${c.novoRecorde ? ' cr-novo' : ''}">
    <p class="cr-fim-cat">${escapeHtml(raceCatName(c.cat, c.len, c.pular))}</p>
    <h2 class="cr-fim-titulo">${c.novoRecorde ? 'Novo recorde!' : 'Fim da corrida'}</h2>
    <p class="cr-fim-tempo">${plural(n, 'palavra', 'palavras')}</p>
    <p class="sub u-center">Tempo ${raceClock(c.fimMs)}${n ? ` · média ${raceAverageText(c)} por palavra` : ''}</p>
    ${word}
    <dl class="cr-soma cr-soma-fim"><div><dt>Recorde pessoal</dt><dd>${escapeHtml(racePbText(c.cat, record.pb))}</dd></div></dl>
    ${RACE_END_BUTTONS()}</div>`);
  bindRaceEnd();
}

/** Ações da janela de fim (e a comemoração do recorde). */
function bindRaceEnd() {
  const c = game.corrida;
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if ('crAgain' in button.dataset) { closeModal(); newGame('corrida'); }
    else if ('crShare' in button.dataset) shareRace();
    else if ('crRec' in button.dataset) showRaceRecords(showRaceEnd, 'Resultado');
  };
  if (c.novoRecorde && !motionReduced()) celebrateWin();
}

/** Texto de compartilhar: categoria, tempo, recorde e um quadradinho por divisão (sem as palavras). */
function raceShareText() {
  const c = game.corrida, limit = RACE_CATS[c.cat].limite, record = raceRecord(raceKey(c.cat, c.len, c.pular));
  const square = (d, i) => {
    if (d.p) return '⏭️';
    if (d.ouro) return '🟨';
    const ref = c.ref && c.ref.divs && c.ref.divs[i];
    if (ref == null) return '⬜';
    return d.ms <= ref ? '🟩' : '🟥';
  };
  const result = c.perdida ? `parou em ${c.divs.length}/${RACE_CATS[c.cat].palavras}` : limit ? plural(c.divs.length, 'palavra', 'palavras') : raceClock(c.fimMs);
  const squares = c.divs.map(square).join('') + (c.perdida ? '❌' : '');
  return `Letrada · Speedrun · ${raceCatName(c.cat, c.len, c.pular)}\n⏱️ ${result}${c.novoRecorde ? ' · novo recorde!' : ''}\n`
    + `Recorde: ${racePbText(c.cat, record.pb)}${squares ? `\n${squares}` : ''}` + shareLink();
}

/** Compartilhar a Sobrevivência: um quadradinho por acerto (muitos viram "×N") e o que encerrou. */
function survivalShareText() {
  const c = game.corrida, n = c.divs.length, record = raceRecord(raceKey(c.cat, c.len, c.pular));
  const squares = (n > 20 ? `🟩×${n}` : '🟩'.repeat(n)) + (c.desistiu ? '🏳️' : c.perdida ? '❌' : '');
  return `Letrada · Speedrun · ${raceCatName(c.cat, c.len, c.pular)}\n⏱️ ${raceSurvivalText(n, n ? c.divs[n - 1].ms : 0)}${c.novoRecorde ? ' · novo recorde!' : ''}\n`
    + `Recorde: ${racePbText(c.cat, record.pb)}\n${squares}` + shareLink();
}

/** Copia o texto (ou mostra para copiar à mão). */
async function shareRace() {
  const text = RACE_CATS[game.corrida.cat].sobrevive ? survivalShareText() : raceShareText();
  try {
    await navigator.clipboard.writeText(text);
    toast('Resultado copiado');
  } catch (e) {
    $('#md').insertAdjacentHTML('beforeend', `<textarea rows="5" readonly>${escapeHtml(text)}</textarea>`);
    $('#md textarea').select();
  }
}

/** Data guardada ('AAAA-MM-DD') como dd/mm. */
const raceShortDate = iso => String(iso || '').split('-').reverse().slice(0, 2).join('/');

/**
 * Tela "Recordes" de uma categoria (painel), com o botão de zerar.
 * @param {Function} [back] para onde o "‹ Voltar" leva (sem ele, não há voltar)
 * @param {string} [backLabel] rótulo do voltar
 */
function showRaceRecords(back, backLabel = 'Voltar') {
  const c = { cat: raceCfg.cat, len: raceCfg.len, pular: raceCfg.pular };
  const value = text => `<b class="pn-valor">${text}</b>`;
  const draw = keep => {
    const pular = Boolean(c.pular) && raceSkips(c.cat), survival = Boolean(RACE_CATS[c.cat].sobrevive);
    const key = raceKey(c.cat, c.len, pular), record = raceRecord(key), pb = record.pb;
    const best = raceBestPossible(c.cat, record.ouro);
    const rows = pb && pb.divs ? pb.divs.map((ms, i) => {
      const split = ms - (i ? pb.divs[i - 1] : 0), gold = record.ouro[i];
      return `<li class="cr-div"><span class="cr-n">${i + 1}</span><span class="cr-w">${escapeHtml(pb.palavras[i] || '')}</span>`
        + `<span class="cr-s">${raceTime(split)}</span><span class="cr-t">${raceTime(ms)}</span>`
        + `<span class="cr-d cr-ouro">${gold != null && gold < split ? `ouro ${raceTime(gold)}` : ''}</span></li>`;
    }).join('') : '';
    const recentText = r => (survival ? raceSurvivalText(r.n, r.ms) : `${RACE_CATS[c.cat].limite ? `${plural(r.n, 'palavra', 'palavras')} · ` : ''}${raceTime(r.ms)}`);
    const recent = record.ultimos.map(r => `<li><span>${recentText(r)}</span><small>${escapeHtml(raceShortDate(r.d))}</small></li>`).join('');
    const summary = [
      panelRow({ title: 'Recorde pessoal', end: value(escapeHtml(racePbText(c.cat, pb))) }),
      raceHasBestPossible(c.cat) ? panelRow({ title: 'Melhor possível', sub: 'Somando as suas divisões de ouro', end: value(best != null ? raceTime(best) : '—') }) : '',
      panelRow({ title: 'Corridas', end: value(survival ? String(record.corridas) : `${record.corridas} · ${plural(record.terminadas, 'terminada', 'terminadas')}`) }),
    ];
    openPanel({
      id: 'recordes', title: 'Recordes', keep, back: back ? backLabel : '', onBack: back,
      body: panelSection('Categoria', raceCategoryRows(c, 'Com pulos (+30 s)', 'Os recordes com pulos ficam à parte', false), 'categoria')
        + panelSection('Resumo', summary, 'resumo', pb ? '' : `<p class="note">Ainda sem recorde nesta categoria. ${survival ? 'Acerte pelo menos uma palavra numa corrida' : 'Termine uma corrida'} para marcar o primeiro.</p>`)
        + (rows ? panelSection(`Divisões do recorde · ${escapeHtml(String(pb.d).split('-').reverse().join('/'))}`, `<div class="pn-bloco"><ol class="cr-tabela">${rows}</ol></div>`, 'divisoes') : '')
        + (recent ? panelSection('Últimas corridas', `<div class="pn-bloco"><ol class="cr-ultimos">${recent}</ol></div>`, 'ultimas') : '')
        + (record.corridas || pb ? panelSection('Apagar', panelRow({ title: 'Zerar recordes desta categoria', sub: survival ? 'Recorde, contagem e últimas corridas' : 'Recorde, divisões de ouro, contagem e últimas corridas', icon: SETTINGS_ICONS.trash, attrs: 'data-cr-zerar', danger: true, end: '' }), 'apagar') : ''),
    });
    $('#md').onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (applyFormClick(c, button.dataset)) {
        c.cat = String(c.cat);
        return draw(true);
      }
      if ('crZerar' in button.dataset) confirmRaceReset(key, raceCatName(c.cat, c.len, pular), () => draw(false));
    };
  };
  draw(false);
}

/** Pergunta antes de apagar os recordes de uma categoria. */
function confirmRaceReset(key, name, back) {
  confirmDialog({
    title: 'Zerar recordes?',
    text: `O recorde, as divisões de ouro, a contagem e as últimas corridas de <b>${escapeHtml(name)}</b> serão apagados deste aparelho. Não dá para desfazer.`,
    confirm: 'Zerar', danger: true,
    onConfirm: () => zeroRaceRecords(key, back),
    onCancel: back,
  });
}

/** Apaga os recordes de uma categoria e volta para a tela de antes. */
function zeroRaceRecords(key, back) {
  const all = raceRecords();
  delete all[key];
  store.set('corrida', all);
  toast('Recordes zerados');
  const c = game && game.corrida;
  if (c && raceKey(c.cat, c.len, c.pular) === key && c.fase === 'pronto') {
    c.ref = null;
    c.ouroAntes = [];
    renderRace();
  }
  back();
}

/** Totais para as conquistas: corridas terminadas e se já fez 5 palavras em menos de 2 minutos. */
function raceTotals() {
  const all = Object.entries(raceRecords());
  return {
    terminadas: all.reduce((t, [, r]) => t + ((r && r.terminadas) || 0), 0),
    relampago: all.some(([key, r]) => key.startsWith('5-') && !key.endsWith('p') && r && r.pb && r.pb.ms < 120000) ? 1 : 0,
  };
}

/* =====================================================================
   EVENTOS
   ===================================================================== */

$('#corrida').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || !game || !game.corrida) return;
  if ('crCat' in button.dataset) showRaceSetup();
  else if ('crRec' in button.dataset) showRaceRecords();
  else if ('crRestart' in button.dataset) restartRace();
  else if ('crDesistir' in button.dataset) confirmGiveUp();
});

// Esc recomeça (com a janela aberta, o Esc só fecha a janela, em main.js). Este ouvinte vem antes
// do de main.js: sem parar aqui, ele fecharia na hora a confirmação que acabou de abrir.
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || isModalOpen() || !game || !game.corrida) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  restartRace();
});
