/**
 * Letrada — regras e estado da partida.
 *
 * Aqui fica tudo o que decide o jogo: sorteio da palavra, avaliação dos
 * palpites, linha em edição, dicas, rodadas do versus, relógios e
 * estatísticas. O desenho da tela fica em tela.js, janelas.js e vizinhos e a conexão entre
 * aparelhos em online.js.
 *
 * Depende de: util.js, config.js, dados.js
 */

/* =====================================================================
   MODOS E FONTES DE PALAVRAS
   ===================================================================== */

/** De onde vêm as palavras de cada modo. `only` é o aviso quando o palpite não é do tema. */
const WORD_SOURCES = {
  classic: { name: 'Clássico', items: CLASSIC_FALLBACK, only: '' },
  food: { name: 'Comidas', items: FOOD, only: 'Só vale nome de comida' },
  places: { name: 'Lugares', items: PLACES, only: 'Só vale nome de lugar' },
};

/** Há alguma forma de doação preenchida em config.js? */
const donationConfigured = () => !!DONATION.pix.key.trim() || DONATION.links.some(l => (l.url || '').trim());

/** Palavras especiais que a pessoa já digitou (efeitos escondidos). */
const secrets = { found: [], unlocked: [], ...store.get('secrets', {}) };

/**
 * Modos de jogo. `theme` aparece no menu Temas, `lock` mostra "em breve",
 * `hidden` não aparece em listas (coop e versus têm menu próprio),
 * `off` é um tema desligado nas configurações (não aparece em lugar nenhum).
 * `icon` é o conteúdo de um <svg viewBox="0 0 24 24">.
 */
const MODES = [
  { id: 'classic', name: 'Clássico' },
  { id: 'daily', name: 'Palavra do dia', short: 'Do dia' },
  { id: 'dupla', name: 'Dupla', words: 2, desc: 'Duas palavras com os mesmos palpites', icon: '<rect x="3" y="5" width="8" height="14" rx="2"/><rect x="13" y="5" width="8" height="14" rx="2"/>' },
  { id: 'quadra', name: 'Quadra', words: 4, desc: 'Quatro palavras de uma vez', icon: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>' },
  { id: 'corrida', name: 'Speedrun', desc: 'Contra o relógio: divisões e recordes, como nas corridas ao vivo', icon: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M9.5 2.5h5M12 2.5V6M18.5 6.5l1.5-1.5"/>' },
  { id: 'frase', name: 'Frase', desc: 'Complete ditados e frases conhecidas, uma palavra por vez', icon: '<path d="M4 7h16M4 12h10M4 17h7"/><path d="M15 17h5"/>' },
  { id: 'food', name: 'Comidas', theme: true, desc: 'Frutas, pratos, doces e bebidas', icon: '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21V3c-2.5 1-4 3.5-4 7v3h4"/>' },
  { id: 'places', name: 'Lugares', theme: true, desc: 'Países, capitais, estados e cidades', icon: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9s1.3-6.3 3.8-9z"/>' },
  { id: 'names', name: 'Nomes', theme: true, lock: true, desc: 'Nomes de pessoas', icon: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>' },
  { id: 'soon', name: 'Em breve', theme: true, lock: true, desc: 'Novos temas a caminho', icon: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' },
  { id: 'coop', name: 'Jogar junto', hidden: true },
  { id: 'versus', name: 'Versus', hidden: true },
  // torneio oficial: começa pelo menu Torneios (startTournament), nunca por setMode
  { id: 'torneio', name: 'Torneio', hidden: true, off: true },
];


/** Nome de um modo para mostrar na tela. */
const modeName = id => MODES.find(m => m.id === id).name;
/** Modo de uma pessoa só (tudo menos jogar junto e versus). */
const isSoloMode = id => id !== 'coop' && id !== 'versus';
/** Fonte de palavras de um modo solo (Dupla e Quadra usam o Clássico). */
const modeSource = id => (WORD_SOURCES[id] ? id : 'classic');
/** Quantas palavras ao mesmo tempo um modo solo usa. */
const modeWords = id => (MODES.find(m => m.id === id) || {}).words || 1;

/* =====================================================================
   PALAVRA DO DIA
   A palavra fica no servidor, numa ordem secreta (servidor.js e
   supabase/). O jogo manda cada palpite e recebe as cores; a palavra só
   chega quando a partida acaba. O progresso do dia fica salvo à parte
   ('daily'), para não se perder quando a pessoa troca de modo e volta.
   O dia segue o horário de Brasília.
   ===================================================================== */

const DAY_MS = 86400000;

/** Número da Palavra do dia de hoje (nº 1 = DAILY.start), pela data de Brasília. */
function todayNumber(now = new Date()) {
  const [y, m, d] = DAILY.start, b = brasiliaNow(now);
  return Math.floor((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(y, m - 1, d)) / DAY_MS) + 1;
}

/** Número interno do dia do lançamento (o "nº 1" depois do beta). */
const LAUNCH_DAY = (() => {
  const [y, m, d] = DAILY.start, [ly, lm, ld] = DAILY.launch;
  return Math.round((Date.UTC(ly, lm - 1, ld) - Date.UTC(y, m - 1, d)) / DAY_MS) + 1;
})();

/** O número que aparece na tela: recomeça em 1 no lançamento. */
const dailyNumber = day => (day >= LAUNCH_DAY ? day - LAUNCH_DAY + 1 : day);

/** "nº 12" ou, depois do lançamento, "beta nº 12" para os dias do beta. */
const dailyLabel = day => (day < LAUNCH_DAY && todayNumber() >= LAUNCH_DAY ? `beta nº ${day}` : `nº ${dailyNumber(day)}`);

/** Segundos até a meia-noite de Brasília (quando chega a próxima palavra). */
function secondsToNextDay(now = new Date()) {
  const { h, mi, s } = brasiliaNow(now);
  return Math.max(0, 86400 - (h * 3600 + mi * 60 + s));
}

/** A Palavra do dia precisa do servidor e da lista completa (para aceitar os mesmos palpites que ele). */
const dailyAvailable = () => !!((fullDictionary || wordsLoading) && serverEnabled());

/** Palavra e enfeite de uma data especial (DAILY.special), se hoje for uma. */
function specialDay(now = new Date()) {
  const key = brasiliaDate(now).slice(5);   // 'MM-DD' em Brasília
  const entry = DAILY.special && DAILY.special[key];
  return entry && normalizeWord(entry[0]).length === DAILY.letters ? entry : null;
}

/* =====================================================================
   VERBETES
   significados.json (gerado por ferramentas/baixar_verbetes.py) traz o
   verbete do Wikcionário das palavras menos comuns. Ele é opcional: se o
   arquivo não existir, o jogo simplesmente não mostra verbete.
   ===================================================================== */

let meanings = null;
let meaningsLoading = null;

/**
 * Carrega os verbetes em segundo plano. Chamada no 1º palpite (submitGuess) e por quem precisa
 * deles (fim de partida, coleção): quem só abre o jogo não baixa o arquivo. Pode ser chamada de novo:
 * baixa uma vez só.
 */
function loadMeanings() {
  if (!meaningsLoading) {
    meaningsLoading = fetch('significados.json')
      .then(r => (r.ok ? r.json() : null))
      .then(data => { meanings = (data && data.verbetes) || {}; })
      .catch(() => { meanings = {}; });
  }
  return meaningsLoading;
}

/*
 * Formas de base possíveis de uma palavra flexionada (sem acento, maiúscula), da mais
 * provável para a menos: plural (MAPAS → MAPA, LIMOES → LIMAO, PAPEIS → PAPEL),
 * feminino (BONITA → BONITO) e verbo conjugado (ACUSA → ACUSAR, VENDEM → VENDER).
 * Cada par é [terminação da palavra, terminação da base].
 */
const BASE_ENDINGS = [
  ['OES', 'AO'], ['AES', 'AO'], ['AOS', 'AO'], ['EIS', 'EL'], ['OIS', 'OL'], ['AIS', 'AL'], ['UIS', 'UL'], ['IS', 'IL'],
  ['NS', 'M'], ['RES', 'R'], ['ZES', 'Z'], ['SES', 'S'], ['S', ''], ['AS', 'O'], ['A', 'O'],
  ['AM', 'AR'], ['EM', 'ER'], ['EM', 'IR'], ['OU', 'AR'], ['EU', 'ER'], ['IU', 'IR'], ['AVA', 'AR'], ['AVAM', 'AR'],
  ['IA', 'ER'], ['IA', 'IR'], ['A', 'AR'], ['E', 'ER'], ['E', 'IR'], ['O', 'AR'], ['O', 'ER'], ['O', 'IR'],
];

/* Plural (termina em S e a base não) é quase sempre certo. Feminino e verbo podem enganar:
   CASA também é forma de CASAR, e CASA não é feminino de CASO. Esses aparecem como "pode ser". */
const isSureBase = (end, base) => end.endsWith('S') && !base.endsWith('S');

/** Candidatas a forma de base, na ordem de BASE_ENDINGS (sem repetir), com `sure` = plural ou feminino. */
function baseFormCandidates(n, withConfidence = false) {
  const out = [];
  BASE_ENDINGS.forEach(([end, base]) => {
    if (n.length > end.length + 1 && n.endsWith(end)) {
      const candidate = n.slice(0, -end.length) + base;
      if (candidate !== n && !out.some(c => c.n === candidate)) out.push({ n: candidate, sure: isSureBase(end, base) && !(end === 'AS' && base === 'O') });
    }
  });
  return withConfidence ? out : out.map(c => c.n);
}

/**
 * Verbete da resposta. Se a palavra não tem verbete próprio mas a forma de base tem
 * (MAPAS → MAPA), devolve o da base com `base: true`, para a tela avisar.
 */
function meaningOf(answer) {
  if (!meanings || !answer || !answer.n) return null;
  if (meanings[answer.n]) return meanings[answer.n];
  const found = baseFormCandidates(answer.n, true).find(c => meanings[c.n]);
  return found ? { ...meanings[found.n], base: found.sure ? 'forma' : 'talvez' } : null;
}

/** Já terminou a Palavra do dia de hoje? */
function dailyDoneToday() {
  const saved = store.get('daily', null);
  return !!(saved && saved.day === todayNumber() && saved.over);
}

/** Abre a Palavra do dia: retoma a de hoje, se já começou, ou cria a nova.
    A palavra fica no servidor: até a partida acabar, game.ans fica vazio. */
function newDailyGame() {
  const day = todayNumber(), saved = store.get('daily', null);
  // partidas de antes do servidor (game.srv ausente) só são mantidas se já acabaram
  if (saved && saved.day === day && 'tm' in saved && saved.ans && (saved.srv || saved.over)) {
    game = { ...saved, anim: -1, used: -1 };
  } else {
    const special = day > 1 && specialDay();
    game = createGame({ mode: 'daily', src: 'classic', len: DAILY.letters, rows: DAILY.attempts, maxH: 0 });
    game.ans = { w: '', n: '' };
    game.srv = true;
    game.day = day;
    game.deco = special ? special[1] : '';
  }
  afterStateChange();
  if (typeof syncDailyWithServer === 'function') syncDailyWithServer();
}

/** Passou da meia-noite com o jogo aberto: troca para a palavra nova se a de ontem acabou ou nem começou. */
function checkDailyRollover() {
  if (!game || game.mode !== 'daily' || game.day === todayNumber() || animating || isModalOpen()) return;
  if (game.over || !game.g.length) { newDailyGame(); toast('Nova Palavra do dia'); }
}

/* =====================================================================
   PREFERÊNCIAS SALVAS
   ===================================================================== */

let mode = store.get('mode', 'classic');
if (!MODES.some(m => m.id === mode && !m.lock && !m.off)) mode = 'classic';

/** Tamanho de palavra escolhido em cada modo solo ('auto' = qualquer). */
const lengthPref = { classic: 5, dupla: 5, quadra: 5, food: 'auto', places: 'auto', ...store.get('lens', {}) };

/** Regras do Personalizar no solo. */
// eslint-disable-next-line prefer-const -- reatribuída nos arquivos da tela (tela.js a servicos.js)
let soloRules = { custom: false, timer: 'off', tGame: 180, tMove: 30, att: 0, max: DEFAULT_MAX_HINTS, ...store.get('solo', {}) };

/** Regras do coop (mesmo aparelho ou online). */
// eslint-disable-next-line prefer-const -- reatribuída nos arquivos da tela (tela.js a servicos.js)
let coopRules = { names: ['Jogador 1', 'Jogador 2'], me: '', src: 'classic', len: 5, words: 1, custom: false, timer: 'off', tGame: 180, max: DEFAULT_MAX_HINTS, ...store.get('coop', {}) };

/** Regras do versus. */
// eslint-disable-next-line prefer-const -- reatribuída nos arquivos da tela (tela.js a servicos.js)
let versusRules = { names: ['Jogador 1', 'Jogador 2'], me: '', src: 'classic', len: 5, words: 1, dm: false, fmt: 'points', target: 20, best: 3, custom: false, tMove: 30, bank: 90, dmMove: 20, bonus: DEATHMATCH_BONUS, ...store.get('vs', {}) };
// "Jogador" era o nome de exemplo guardado antes: no online o outro veria um nome genérico
if (coopRules.me === 'Jogador') coopRules.me = '';
if (versusRules.me === 'Jogador') versusRules.me = '';
for (const rules of [coopRules, versusRules]) {      // fonte salva que não existe mais ou foi desligada
  if (!WORD_SOURCES[rules.src] || WORD_SOURCES[rules.src].off) { rules.src = 'classic'; if (rules.len === 'auto') rules.len = 5; }
}

/** Opções de acessibilidade. */
const a11ySalvo = store.get('a11y', {});
// eslint-disable-next-line prefer-const -- reatribuída nos arquivos da tela (tela.js a servicos.js)
let a11y = { cb: false, sym: false, text: 'normal', motion: false, extra: false, vib: true, ...a11ySalvo };
// Sem escolha salva de Alto contraste, segue a preferência do sistema (prefers-contrast). A escolha manual sempre vence.
if (a11ySalvo.cb === undefined && typeof matchMedia === 'function' && matchMedia('(prefers-contrast: more)').matches) a11y.cb = true;

/* =====================================================================
   ESTADO DA PARTIDA
   O objeto `game` é salvo no navegador e enviado ao outro aparelho no
   online, por isso os campos têm nomes curtos e estáveis:

   mode, src     modo e fonte de palavras        L, rows  letras e linhas
   ans           resposta {w: com acento, n: normalizada, ctx: dica do tema}
   g, e, who     palpites, avaliações ('c' certa, 'p' outra posição,
                 'a' ausente) e índice de quem jogou cada linha
   xa, xe        várias palavras (Dupla, Quadra): respostas e avaliações dos
                 tabuleiros 2, 3 e 4. Num tabuleiro já resolvido, as linhas
                 seguintes ficam null. O tabuleiro 1 continua em ans/e.
   cur, pos      letras da linha em edição (espaço = vazia) e casa selecionada
   blocked       linhas perdidas (dica ou tempo da jogada)
   hints, maxH   dicas usadas e limite      rev, elim, ctx  efeitos das dicas
   over, won, reason   fim de jogo ('time' se acabou o relógio)
   giro          tema Cassino: última dica e a aposta dela {jogo, dica, aposta, paradas ou cor e letra, pago}
   premios       o que saiu de prêmio no Cassino: {letra ou posição: 'p'}
   log           pistas exibidas sob o tabuleiro
   anim, used    linha animando agora e linha recém-perdida (só visual)
   coop          {type: 'local'|'online', names, turn, room} em multijogador
   vs            placar e regras do versus
   tm            relógio: {kind: 'game'|'move'|'vs'|'dm', …}
   custom        partida com regras personalizadas (não entra nas estatísticas)
   ===================================================================== */

let game = null;
/** Verdadeiro enquanto as peças giram após um palpite; bloqueia novas ações. */
let animating = false;

/** Tentativas que sobram (uma dica pode gastar uma). */
const availableRows = () => game.rows - game.blocked;
/** Índice de quem joga agora (0 fora do coop). */
const currentTurn = () => (game.coop ? game.coop.turn : 0);
/** Nome do jogador pelo índice. */
const playerName = i => (game.coop && game.coop.names[i]) || `Jogador ${i + 1}`;

/**
 * Deixa seguro um estado de partida vindo de fora (adversário no online ou do armazenamento):
 * limita o tamanho (senão um valor enorme trava a tela) e garante que o que vira classe no HTML
 * (avaliações, prêmios, de quem é cada linha) só tenha os valores esperados. Devolve o próprio g.
 * Não é a única defesa: a tela também só desenha classes conhecidas.
 */
function sanitizeIncomingGame(g) {
  if (!g || typeof g !== 'object') return g;
  g.L = Math.min(Math.max(parseInt(g.L, 10) || 5, 1), 12);
  g.rows = Math.min(Math.max(parseInt(g.rows, 10) || 6, 1), 24);
  const limpaLinha = linha => (Array.isArray(linha) ? linha.slice(0, g.L).map(s => (s === 'c' || s === 'p' || s === 'a' ? s : 'a')) : linha);
  if (Array.isArray(g.e)) g.e = g.e.slice(0, g.rows).map(limpaLinha);
  if (Array.isArray(g.eb)) g.eb = g.eb.map(b => (Array.isArray(b) ? b.slice(0, g.rows).map(limpaLinha) : b));
  if (Array.isArray(g.who)) g.who = g.who.slice(0, g.rows).map(x => (x | 0 ? 1 : 0));
  if (g.premios && typeof g.premios === 'object') {
    for (const k of Object.keys(g.premios)) if (g.premios[k] !== 'p' && g.premios[k] !== 'c') delete g.premios[k];
  } else if (g.premios !== undefined) {
    g.premios = undefined;
  }
  if (g.coop && typeof g.coop === 'object') g.coop.turn = g.coop.turn | 0 ? 1 : 0;
  return g;
}
/** Tempo extra da acessibilidade. */
const timeMultiplier = () => (a11y.extra ? EXTRA_TIME_FACTOR : 1);

/** Vibra o celular, se a opção estiver ligada e o aparelho permitir. */
function vibrate(pattern) {
  if (!a11y.vib) return;
  try { navigator.vibrate && navigator.vibrate(pattern); } catch (e) { /* sem suporte */ }
}

/* =====================================================================
   VÁRIAS PALAVRAS (Dupla, Quadra e a opção nos modos coop e versus)
   ===================================================================== */

/** Linhas a mais quando há várias palavras (como nos jogos do gênero). */
const EXTRA_ROWS = { 1: 0, 2: 1, 4: 3 };

/** Quantas palavras a partida tem ao mesmo tempo. */
const boardCount = () => 1 + (game.xa ? game.xa.length : 0);
const isMulti = () => boardCount() > 1;
const boardAnswer = b => (b ? game.xa[b - 1] : game.ans);
const boardEvals = b => (b ? game.xe[b - 1] : game.e);
/** Linha em que o tabuleiro foi resolvido (-1 se ainda não foi). */
const solvedRow = b => boardEvals(b).findIndex(row => row && row.every(s => s === 'c'));
const isSolved = b => solvedRow(b) >= 0;
const solvedCount = () => [...Array(boardCount()).keys()].filter(isSolved).length;
/** Respostas na ordem dos tabuleiros. */
const allAnswers = () => [...Array(boardCount()).keys()].map(boardAnswer);

/* =====================================================================
   CRIAÇÃO DE PARTIDAS
   ===================================================================== */

/** Sorteia a(s) palavra(s) e monta uma partida nova a partir das opções. */
function createGame(options) {
  const items = WORD_SOURCES[options.src].items;
  let pool = options.len === 'auto' ? items : items.filter(x => x.n.length === options.len);
  if (!pool.length) pool = items;
  const answer = randomItem(pool), L = answer.n.length;
  const words = options.words || 1;
  const extra = [];
  if (words > 1) {                                   // as outras palavras: mesmo tamanho, sem repetir
    const sameSize = pool.filter(x => x.n.length === L && x.n !== answer.n);
    const shuffled = sameSize.sort(() => Math.random() - 0.5);
    for (const item of shuffled) {
      if (extra.length === words - 1) break;
      if (!extra.some(x => x.n === item.n)) extra.push(item);
    }
  }
  const baseRows = options.rows || ATTEMPTS_BY_LENGTH[L];
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),   // identifica a partida (leitor de tela, pausas)
    mode: options.mode, src: options.src, L, rows: baseRows + (EXTRA_ROWS[extra.length + 1] || 0), ans: answer,
    ...(extra.length ? { xa: extra, xe: extra.map(() => []) } : {}),
    g: [], e: [], who: [], cur: '', pos: 0, blocked: 0, hints: 0, maxH: extra.length ? 0 : options.maxH,
    rev: {}, elim: [], ctx: false, over: false, won: false, reason: '', log: [], anim: -1, used: -1,
    coop: options.coop || null, vs: options.vs || null, tm: options.timer ? options.timer(L) : null, custom: !!options.custom,
    fb: options.src === 'classic' && !fullDictionary,   // sorteada da lista embutida (a completa ainda não chegou)
  };
}

/* Fábricas de relógio: recebem o tamanho da palavra e devolvem o estado inicial. */
const gameTimer = seconds => () => { const s = Math.round(seconds * timeMultiplier()); return { kind: 'game', game: s, total: s }; };
/** Relógio por jogada. */
const moveTimer = seconds => () => { const s = Math.round(seconds * timeMultiplier()); return { kind: 'move', limit: s, mleft: s }; };

/** Relógio do versus conforme as regras (por jogada, banco de tempo ou deathmatch). */
function versusTimer(rules, L) {
  if (rules.dm) {
    const bank = rules.custom ? rules.bank : DEFAULT_TIMES.deathmatchBank(L);
    const move = rules.custom ? rules.dmMove : DEFAULT_TIMES.deathmatchMove(L);
    return { kind: 'dm', limit: move, mleft: move, bank: [bank, bank], full: bank, bonus: rules.custom ? rules.bonus : DEATHMATCH_BONUS };
  }
  const move = rules.custom ? rules.tMove : DEFAULT_TIMES.versusMove(L);
  return { kind: 'vs', limit: move, mleft: move };
}

/**
 * Começa uma partida nova no modo indicado.
 * @param {string} modeId
 * @param {object} [players] jogadores do coop/versus ({type, names, turn, room}); sem ele, reaproveita os atuais.
 */
function newGame(modeId = mode, players) {
  stopSecretMode(true);                         // efeito secreto vale só para a partida em que foi ligado
  queueIntro('new');                            // as casas entram numa onda (animacoes.js)
  if (!isSoloMode(modeId) && isGuest() && !players) return sendMessage({ t: 'new' });
  if (modeId === 'daily') return newDailyGame();
  if (modeId === 'frase') return newPhraseGame();      // frase.js
  if (modeId === 'corrida') return newRaceGame();      // corrida.js
  if (modeId === 'versus') return startMatch(players || game.coop);

  let options;
  if (modeId === 'coop') {
    const r = coopRules;
    options = {
      mode: modeId, src: r.src, len: r.len, words: r.words, maxH: r.custom ? r.max : DEFAULT_MAX_HINTS, custom: r.custom,
      coop: players || { ...game.coop, turn: 0 },
      timer: r.custom && r.timer === 'game' ? gameTimer(r.tGame) : null,
    };
  } else {
    const r = soloRules;
    options = {
      mode: modeId, src: modeSource(modeId), len: lengthPref[modeId], words: modeWords(modeId), rows: r.custom && r.att ? r.att : 0,
      maxH: r.custom ? r.max : DEFAULT_MAX_HINTS, custom: r.custom,
      timer: !r.custom ? null : r.timer === 'game' ? gameTimer(r.tGame) : r.timer === 'move' ? moveTimer(r.tMove) : null,
    };
  }
  game = createGame(options);
  afterStateChange();
}

/** Começa uma disputa de versus do zero (placar zerado). */
function startMatch(players) {
  startRound({ cfg: { ...versusRules }, score: [0, 0], wins: [0, 0], round: 1, starter: 0, matchOver: false, champ: -1 }, players);
}

/** Começa uma rodada do versus mantendo o placar. */
function startRound(match, players) {
  const rules = match.cfg;
  game = createGame({
    mode: 'versus', src: rules.src, len: rules.len, words: rules.words, maxH: 2,
    coop: { ...players, turn: match.starter },
    vs: { ...match, rp: [0, 0], hb: [0, 0], bs: [0, 0], roundOver: false, last: null },
    timer: L => versusTimer(rules, L),
  });
  afterStateChange();
}

/** Começa a próxima rodada do versus. */
function nextRound() {
  if (isGuest()) return sendMessage({ t: 'next' });
  const v = game.vs;
  startRound({ ...v, round: v.round + 1, starter: v.starter ^ 1 }, game.coop);
}

/** Depois de trocar a partida inteira: libera ações, salva, redesenha e avisa o outro aparelho. */
function afterStateChange() {
  if (game && extraLengths.has(game.L)) loadExtraLength(game.L);   // 7 ou 8 letras: baixa a lista agora
  animating = false;
  saveGame();
  render();
  syncState();
}

/** Salva a partida no navegador (a online não, porque depende da conexão). */
function saveGame() {
  if (game && game.mode === 'torneio') return;      // o torneio fica no servidor
  if (game && game.corrida) return;                 // Speedrun: corrida no meio nunca é guardada
  if (game && !isOnline()) store.set('game', game);
  if (game && game.mode === 'daily') store.set('daily', game);
}

/* =====================================================================
   AVALIAÇÃO
   ===================================================================== */

/**
 * Modo difícil: o que já foi descoberto tem de entrar no palpite. Devolve o motivo da
 * recusa (texto para a pessoa) ou '' se o palpite vale. Só para um tabuleiro (solo).
 */
function hardModeProblem(word) {
  const need = {};
  for (let r = 0; r < game.g.length; r++) {
    const guess = game.g[r], evals = game.e[r];
    if (!evals) continue;
    const count = {};
    for (let i = 0; i < guess.length; i++) {
      if (evals[i] === 'c' && word[i] !== guess[i]) return `A ${i + 1}ª letra precisa ser ${guess[i]}`;
      if (evals[i] === 'c' || evals[i] === 'p') count[guess[i]] = (count[guess[i]] || 0) + 1;
    }
    Object.entries(count).forEach(([letter, n]) => { need[letter] = Math.max(need[letter] || 0, n); });
  }
  for (const [letter, n] of Object.entries(need)) {
    if ([...word].filter(ch => ch === letter).length < n) return n > 1 ? `A palavra precisa ter ${n} letras ${letter}` : `A palavra precisa ter ${letter}`;
  }
  return '';
}

/** Compara o palpite com a resposta, tratando letras repetidas como no Wordle. */
function evaluate(guess, answer) {
  const result = Array(answer.length).fill('a'), remaining = {};
  [...answer].forEach((ch, i) => {
    if (guess[i] === ch) result[i] = 'c';
    else remaining[ch] = (remaining[ch] || 0) + 1;
  });
  [...guess].forEach((ch, i) => {
    if (result[i] !== 'c' && remaining[ch]) { result[i] = 'p'; remaining[ch]--; }
  });
  return result;
}

/**
 * Cor de cada tecla do teclado, considerando palpites e dicas.
 * @param {number} [b] tabuleiro (com várias palavras, cada um tem as suas cores)
 */
function keyboardStates(b = 0) {
  const states = {}, rank = { a: 1, p: 2, c: 3 }, evals = boardEvals(b);
  const put = (ch, s) => { if (!states[ch] || rank[s] > rank[states[ch]]) states[ch] = s; };
  game.g.forEach((guess, r) => { if (evals[r]) [...guess].forEach((ch, i) => put(ch, evals[r][i])); });
  if (b === 0) {
    Object.values(game.rev).forEach(ch => put(ch, 'c'));
    game.elim.forEach(ch => put(ch, 'a'));
  }
  return states;
}

/** Posições já descobertas (verdes ou reveladas por dica) num tabuleiro. */
function knownPositions(b = 0) {
  const known = new Set();
  boardEvals(b).forEach(row => row && row.forEach((s, i) => s === 'c' && known.add(i)));
  if (b === 0) Object.keys(game.rev).forEach(i => known.add(+i));
  return known;
}

/** Pontos de um palpite no versus: só verdes em posições novas e amarelas de letras ainda não vistas. */
function versusPoints(guess, result, b = 0) {
  const greens = knownPositions(b), seenLetters = new Set(), scored = new Set();
  boardEvals(b).forEach((row, r) => row && row.forEach((s, i) => { if (s !== 'a') seenLetters.add(game.g[r][i]); }));
  if (b === 0) Object.values(game.rev).forEach(ch => seenLetters.add(ch));
  let points = 0;
  result.forEach((s, i) => { if (s === 'c' && !greens.has(i)) { points += VERSUS_POINTS.green; scored.add(guess[i]); } });
  result.forEach((s, i) => {
    const ch = guess[i];
    if (s === 'p' && !seenLetters.has(ch) && !scored.has(ch)) { points += VERSUS_POINTS.yellow; scored.add(ch); }
  });
  return Math.min(points, VERSUS_POINTS.maxPerGuess);
}

/** Bônus por acertar uma palavra: maior quanto menos dela já se sabia. */
const solveBonus = b => VERSUS_POINTS.solve + VERSUS_POINTS.perUnknown * (game.L - knownPositions(b).size);

/* =====================================================================
   PALPITES ACEITOS E DADOS EXTERNOS
   ===================================================================== */

/** Banco completo do Clássico (palavras.json). Enquanto não carrega, vale FALLBACK_ACCEPTED. */
let fullDictionary = null;
/** Enquanto palavras.json está chegando: promessa do carregamento (o jogo já abre antes). */
let wordsLoading = null;
let pendingSubmit = false;

/** Enter apertado antes da lista chegar: espera por ela e então confere. */
function waitForWords() {
  if (pendingSubmit) return;
  pendingSubmit = true;
  $('#board').classList.add('wait');
}

/** A lista completa chegou (ou falhou): troca a palavra sorteada da lista curta e confere o Enter pendente. */
function onWordsLoaded() {
  wordsLoading = null;
  $('#board').classList.remove('wait');
  if (!game) return;
  if (!fullDictionary) {
    pendingSubmit = false;
    if (game.mode === 'daily') { setMode('classic'); toast('A Palavra do dia precisa de internet. Verifique a conexão e tente de novo', 3000); }
    else render();
    return;
  }
  if (game.fb && !game.over && !game.g.length && !game.coop && !game.vs && game.mode !== 'daily' && !(game.frase && game.frase.feitas.length)) {
    const { cur, pos } = game;
    newGame(game.mode);
    if (cur.length === game.L) { game.cur = cur; game.pos = pos; }
  }
  render();
  if (pendingSubmit) { pendingSubmit = false; submitGuess(); }
}
/** Tamanhos cuja lista completa já chegou (7 e 8 letras vêm em arquivos à parte). */
const loadedLengths = new Set();
/** Tamanhos que têm arquivo à parte (palavras-7.json, palavras-8.json), baixados só quando usados. */
const extraLengths = new Set();

/** Baixa a lista de palpites de um tamanho que veio separada (palavras-7.json, palavras-8.json). */
async function loadExtraLength(L) {
  if (!fullDictionary || loadedLengths.has(L)) return;
  loadedLengths.add(L);
  try {
    const response = await fetch(`palavras-${L}.json`);
    if (!response.ok) throw new Error(response.status);
    const packed = (await response.json()).aceitas;
    for (let i = 0; i < packed.length; i += L) fullDictionary.add(packed.slice(i, i + L));
  } catch (e) {
    loadedLengths.delete(L);            // tenta de novo na próxima vez
  }
}

/** O palpite está na lista de palavras aceitas? */
function isAcceptedGuess(src, word) {
  if (src === 'classic') {
    if (fullDictionary && fullDictionary.has(word)) return true;
    if (extraLengths.has(word.length)) loadExtraLength(word.length);      // partida que chegou de outro aparelho
    // lista completa ausente, ou deste tamanho ainda baixando: vale a lista embutida
    return (!fullDictionary || !loadedLengths.has(word.length)) && FALLBACK_ACCEPTED.has(word);
  }
  return WORD_SOURCES[src].items.some(x => x.n === word);
}

/** Deixa o navegador respirar (desenhar, atender um toque) antes de seguir com um trabalho comprido. */
const nextTask = () => new Promise(resolve => setTimeout(resolve));

/** Carrega palavras.json, se existir ao lado do jogo. Falhas são silenciosas.
 *  A montagem é feita em pedaços (um tamanho de cada vez), com pausas entre eles: num celular simples,
 *  de uma vez só ela travava a tela por uns 200 ms logo depois da abertura. */
async function loadExternalData() {
  try {
    const response = await fetch('palavras.json');
    if (!response.ok) throw new Error(response.status);
    const data = await response.json();
    const accepted = new Set();
    // cada tamanho vem como uma sequência sem separador: "CASAGATO…" com blocos de L letras
    for (const [length, packed] of Object.entries(data.aceitas)) {
      await nextTask();
      const L = +length;
      for (let i = 0; i < packed.length; i += L) accepted.add(packed.slice(i, i + L));
    }
    await nextTask();
    // respostas com "*" no fim são plurais (marcadas para um futuro modo só de plurais)
    const answers = uniquePlayable(data.respostas.split(' ').map(word => {
      const plural = word.endsWith('*');
      const w = word.replace('*', '');
      return { w, n: normalizeWord(w), pl: plural };
    }));
    if (accepted.size > 1000 && answers.length > 500) {
      Object.keys(data.aceitas).forEach(length => loadedLengths.add(+length));
      answers.forEach(x => accepted.add(x.n));
      fullDictionary = accepted;
      WORD_SOURCES.classic.items = answers;
      // 7 e 8 letras ficam em arquivos à parte e só baixam quando alguém joga com esse tamanho
      // (quase metade do que o jogo baixaria ao abrir); se a partida aberta já é desse tamanho, baixa agora
      (data.extras || []).forEach(L => extraLengths.add(L));
      if (game && extraLengths.has(game.L)) loadExtraLength(game.L);
    }
  } catch (e) { /* sem o arquivo: usa as listas embutidas */ }
  await nextTask();               // a troca da partida e o desenho (onWordsLoaded) ficam numa tarefa à parte
}

/* =====================================================================
   LINHA EM EDIÇÃO
   game.cur guarda as letras (espaço = casa vazia) e game.pos a casa selecionada.
   ===================================================================== */

/** No online só quem está na vez joga; no mesmo aparelho todos jogam. */
function isMyTurn(fromRemote) {
  if (!isOnline()) return true;
  return fromRemote ? game.coop.turn === 1 : game.coop.turn === myIndex;
}

/** Aviso de que é a vez do outro jogador. */
const warnNotYourTurn = () => toast(`Vez de ${playerName(game.coop.turn)}`);

/** As letras da linha em edição, com espaços nas casas vazias. */
function currentCells() {
  const cells = [...(game.cur || '')].slice(0, game.L);
  while (cells.length < game.L) cells.push(' ');
  return cells;
}
const setCurrentCells = cells => { game.cur = cells.join('').replace(/\s+$/, ''); };
const cursorIndex = () => Math.min(Math.max(game.pos | 0, 0), game.L - 1);
const rowIsFull = () => currentCells().every(ch => ch !== ' ');

/** Pode mexer na linha agora? Avisa o motivo quando não pode. */
function canEditRow() {
  if (isReconnecting()) { toast('Reconectando…'); return false; }
  if (animating || game.over) return false;
  if (!isMyTurn()) { warnNotYourTurn(); return false; }
  return true;
}

/** Depois de editar a linha: redesenha e mostra a digitação ao outro jogador. */
function afterRowEdit() {
  renderBoard();
  sendTyping();
}

/** Escreve uma letra na casa selecionada e avança para a próxima casa vazia. */
/* =====================================================================
   EASTER EGGS
   O jogo guarda as últimas letras digitadas (mesmo com a linha cheia),
   então um segredo funciona em qualquer modo e tamanho de palavra.
   Se o segredo não for uma palavra válida, a linha é limpa e nenhuma
   tentativa é gasta; se for (como TERMO), o palpite segue normal.
   ===================================================================== */

const SECRETS = {
  POKEMON: () => { letterRain('⚡'); return true; },
  LETRADA: () => { letterRain(); toast('Obrigado por jogar o Letrada! 💚'); return true; },
  MYUSEI: () => { showDevMessage(); return true; },
  WORDLE: () => { toast('Aqui é Letrada! 😉'); return true; },
  TERMO: () => { toast('Aqui é Letrada! 😉'); return true; },
  // modos temporários (efeitos.js): valem até a próxima partida
  CAOS: () => { startSecretMode('caos'); return true; },
  GLITCH: () => { startSecretMode('glitch'); return true; },
  ESPELHO: () => { startSecretMode('espelho'); return true; },
  NEBLINA: () => { startSecretMode('neblina'); return true; },
  // temas liberados para sempre
  NEON: () => { unlockSecretLook('neon'); return true; },
  SEPIA: () => { unlockSecretLook('sepia'); return true; },
  CYBERPUNK: () => { unlockSecretLook('megacidade'); return true; },
  JACKPOT: () => { unlockSecretLook('cassino'); return true; },
  DISTOPIA: () => { unlockSecretLook('distopia'); return true; },
  LIBERDADE: () => { unlockSecretLook('resistencia'); return true; },
};
let typedLetters = '';
/** Casa que acabou de receber uma letra (para animar só ela). */
let justTyped = -1;
/** Casa que acabou de ser apagada e a letra que estava nela (para a animação de apagar). */
let justErased = null;

/** Registra a letra digitada e dispara o segredo se as últimas letras formarem um. */
function trackSecret(letter) {
  typedLetters = (typedLetters + letter).slice(-12);
  const word = Object.keys(SECRETS).find(w => typedLetters.endsWith(w));
  if (!word || !SECRETS[word]()) return false;
  typedLetters = '';
  if (!secrets.found.includes(word)) secrets.found.push(word);
  store.set('secrets', secrets);
  checkAchievements();
  vibrate([20, 40, 20]);
  return true;
}

/** Escreve uma letra na casa selecionada. */
function typeLetter(letter) {
  if (trackSecret(letter) && game && !game.over) {
    // o segredo não é uma palavra válida aqui: limpa a linha sem gastar tentativa
    const cells = currentCells(); cells[cursorIndex()] = letter;
    const row = cells.join('');
    if (!(row.length === game.L && !row.includes(' ') && isAcceptedGuess(game.src, row))) {
      if (canEditRow()) { setCurrentCells(Array(game.L).fill(' ')); game.pos = 0; afterRowEdit(); }
      return;
    }
  }
  if (!canEditRow()) return;
  if (game.corrida) raceFirstLetter();     // Speedrun: o cronômetro começa na primeira letra
  const cells = currentCells(), at = chaosTypingSpot(cells, cursorIndex());   // no CAOS, às vezes a letra foge
  cells[at] = letter;
  setCurrentCells(cells);
  let next = cells.findIndex((ch, i) => i > at && ch === ' ');   // próxima vazia à direita
  if (next < 0) next = cells.indexOf(' ');                        // senão, a primeira vazia
  if (next < 0) next = Math.min(at + 1, game.L - 1);              // linha cheia: avança uma casa
  game.pos = next;
  justTyped = at;                          // só esta casa anima ao redesenhar
  playSound('key');
  afterRowEdit();
  themeWord(typedLetters);                 // palavras que mexem no cenário do tema (aparencia.js)
}

/** Apaga a casa selecionada; se ela já estiver vazia, volta uma casa e apaga. */
function eraseLetter() {
  typedLetters = typedLetters.slice(0, -1);
  if (!canEditRow()) return;
  const cells = currentCells();
  let at = cursorIndex();
  if (cells[at] === ' ' && at > 0) at--;
  if (cells[at] !== ' ') { justErased = { at, ch: cells[at] }; playSound('erase'); }
  cells[at] = ' ';
  setCurrentCells(cells);
  game.pos = at;
  afterRowEdit();
}

/** Apaga a casa selecionada sem mover a seleção (tecla Delete). */
function clearSelectedCell() {
  if (!canEditRow()) return;
  const cells = currentCells();
  if (cells[cursorIndex()] !== ' ') justErased = { at: cursorIndex(), ch: cells[cursorIndex()] };
  cells[cursorIndex()] = ' ';
  setCurrentCells(cells);
  afterRowEdit();
}

/** Anda com a seleção para a esquerda ou a direita. */
function moveCursor(delta) {
  if (!canEditRow()) return;
  game.pos = Math.min(Math.max(cursorIndex() + delta, 0), game.L - 1);
  afterRowEdit();
}

/** Toque numa casa da linha atual: seleciona; se tiver letra, apaga. */
function selectCell(index) {
  if (!canEditRow()) return;
  const cells = currentCells();
  if (cells[index] !== ' ') {
    justErased = { at: index, ch: cells[index] };
    cells[index] = ' ';
    setCurrentCells(cells);
  }
  game.pos = index;
  afterRowEdit();
}

/* =====================================================================
   ENVIO DO PALPITE
   ===================================================================== */

/** Recusa o palpite: avisa e treme a linha (ou devolve o erro ao outro aparelho). */
function rejectGuess(message, fromRemote) {
  if (fromRemote) return sendMessage({ t: 'err', msg: message });
  toast(message);
  playSound('error');
  vibrate([40, 40, 40]);
  playInvalidGuess();                           // a linha balança e fica vermelha por um instante
  themeMoment('erro');                          // o tema da tela pode reagir (aparencia.js)
}

/** Tempo das peças girando antes de mostrar o resultado. */
const flipDuration = () => (game.corrida ? raceRevealMs() : animationMs(game.L * 220 + 520));   // Speedrun: peças mais rápidas

/**
 * Envia o palpite da linha atual.
 * @param {boolean} [fromRemote] palpite enviado pelo convidado (quem decide é o anfitrião).
 */
function submitGuess(fromRemote) {
  if (!fromRemote) typedLetters = '';
  if (isReconnecting() && !fromRemote) return toast('Reconectando…');
  if (animating || game.over) return;
  if (!isMyTurn(fromRemote)) return fromRemote ? null : warnNotYourTurn();
  if (!rowIsFull()) return rejectGuess(fromRemote ? 'Faltam letras' : `Preencha as ${game.L} letras`, fromRemote);
  if (!fullDictionary && wordsLoading && game.src === 'classic' && !fromRemote) return waitForWords();
  if (!isAcceptedGuess(game.src, game.cur)) {
    return rejectGuess(game.src === 'classic' ? 'Palavra fora da lista' : WORD_SOURCES[game.src].only, fromRemote);
  }
  // a mesma palavra de novo não traz nada novo: avisa em vez de gastar a tentativa
  if (game.g.includes(game.cur)) return rejectGuess('Você já tentou essa palavra', fromRemote);
  loadMeanings();   // verbetes (~150 KB): só a partir do 1º palpite aceito, uma vez só (o fim e "O que significa" esperam por eles)
  // modo difícil: decidido no primeiro palpite da partida (ligar no meio não muda a partida em andamento)
  if (!game.g.length) game.hard = Boolean(a11y.hard) && !game.coop && !game.vs && boardCount() === 1;
  if (game.hard) {
    const problem = hardModeProblem(game.cur);
    if (problem) return rejectGuess(problem, fromRemote);
  }
  if (game.mode === 'daily' && game.srv) return submitDailyGuess();   // conferido no servidor (servidor.js)
  if (game.mode === 'torneio' && game.srv) return submitTournamentGuess();   // idem
  if (isGuest()) {
    animating = true;
    sendMessage({ t: 'submit', cur: game.cur });
    setTimeout(() => { animating = false; }, 4000); // destrava se a resposta do anfitrião não vier
    return;
  }

  const player = currentTurn(), boards = boardCount();
  // online com o servidor de salas: quem confere é o servidor (a palavra não fica neste aparelho)
  if (game.arb) return arbitratedGuess(player, boards, fromRemote);
  // cada tabuleiro ainda aberto avalia o palpite; os resolvidos recebem null
  const results = [...Array(boards).keys()].map(b => (isSolved(b) ? null : evaluate(game.cur, boardAnswer(b).n)));
  applyGuessResults(player, boards, results);
}

/** Registra o palpite (game.cur) com as cores de cada tabuleiro (null nos já resolvidos). */
function applyGuessResults(player, boards, results) {
  let points = 0;
  if (game.vs) {
    results.forEach((result, b) => {
      if (!result) return;
      points += result.every(s => s === 'c') ? solveBonus(b) : versusPoints(game.cur, result, b);
    });
  }
  const newlySolved = results.filter(r => r && r.every(s => s === 'c')).length;
  game.g.push(game.cur); game.who.push(player);
  results.forEach((result, b) => boardEvals(b).push(result));
  game.anim = game.g.length - 1; game.cur = ''; game.pos = 0;
  playSound('enter');
  if (game.vs) {
    if (newlySolved) (game.vs.bs = game.vs.bs || [0, 0])[player] += newlySolved;   // o bônus de acerto já entrou em points
    game.vs.rp[player] += points;
    // o aviso só sai depois que as letras viram: antes disso ele entregaria o resultado
    const message = points && game.vs.cfg.fmt === 'points' ? `+${points} para ${playerName(player)}`
      : newlySolved && boards > 1 ? `${playerName(player)} resolveu ${newlySolved > 1 ? newlySolved + ' palavras' : 'uma palavra'}` : '';
    const scorer = points && game.vs.cfg.fmt === 'points' ? player : undefined;   // pontos: o selo vai no cartão de quem pontuou
    if (message) setTimeout(() => announce(message, scorer), flipDuration());
  } else if (newlySolved && boards > 1 && solvedCount() < boards) {
    const message = `${solvedCount()} de ${boards} palavras`;
    setTimeout(() => toast(message), flipDuration());
  }
  const solved = solvedCount() === boards;
  if (solved) { game.over = true; game.won = true; }
  else if (game.g.length >= availableRows()) game.over = true;
  if (game.corrida) raceGuessDone(solved);    // Speedrun: a divisão vale a hora do Enter (corrida.js)

  animating = true;
  renderBoard();
  syncState();
  setTimeout(() => afterGuessRevealed(player, solved), flipDuration());
}

/** Depois que as peças giram: passa a vez, reinicia o relógio da jogada e trata o fim. */
function afterGuessRevealed(player, solved) {
  animating = false;
  game.anim = -1;
  syncPromo();                     // faixa da promoção: guardada durante a partida (promocao.js)
  syncPhoneAd();                   // anúncio do celular: só depois do fim (publicidade.js)
  if (game.vs && game.over) {
    if (isMulti()) return endRound(multiRoundWinner(), solved ? 'solve' : 'rows', true);
    return endRound(solved ? player : -1, solved ? 'solve' : 'rows', solved);
  }
  if (game.coop && !game.over) {
    if (game.tm && game.tm.kind === 'dm') game.tm.bank[player] += game.tm.bonus;
    game.coop.turn ^= 1;
    if (isHost() && game.coop.turn === myIndex) notifyMyTurn();
  }
  if (game.tm && game.tm.limit) game.tm.mleft = game.tm.limit;
  renderBoard(); renderBar(); renderKeys(); renderHints();
  syncTurnLook();                       // a vez mudou: o tema da vez acompanha (sem redesenhar a tela inteira)
  themeMoment('palpite');               // o tema da tela pode reagir ao palpite revelado (aparencia.js)
  if (game.over && game.frase && game.won && advancePhrase()) return syncState();   // Modo Frase: vem a próxima palavra
  if (game.corrida) return raceAfterReveal();     // Speedrun: próxima palavra ou fim da corrida (corrida.js)
  if (game.over) finishGame();
  saveGame();
  syncState();
}

/* =====================================================================
   FIM DE PARTIDA E DE RODADA
   ===================================================================== */

/**
 * Encerra a rodada do versus e atualiza o placar.
 * @param {number} winner índice do vencedor ou -1 se ninguém levou
 * @param {'solve'|'rows'|'bank'} reason
 */
function endRound(winner, reason, bonusPaid) {
  const v = game.vs;
  game.over = true; game.cur = ''; game.won = reason === 'solve'; v.roundOver = true;
  if (winner >= 0) { if (!bonusPaid) v.rp[winner] += VERSUS_POINTS.solve; v.wins[winner]++; }
  v.score = v.score.map((s, i) => s + v.rp[i]);
  v.last = { w: winner, reason, rp: [...v.rp] };
  if (v.cfg.fmt === 'best') {
    if (winner >= 0 && v.wins[winner] >= Math.ceil(v.cfg.best / 2)) { v.matchOver = true; v.champ = winner; }
  } else {
    const [a, b] = v.score;
    if (Math.max(a, b) >= v.cfg.target && a !== b) { v.matchOver = true; v.champ = a > b ? 0 : 1; }
  }
  if (v.matchOver) countRoomResult();     // online: placar entre os dois nesta sala
  render(); saveGame(); syncState();
  finishGame();
}

/**
 * Vencedor da rodada com várias palavras: quem resolveu mais palavras;
 * empate decide pelos pontos da rodada; empate total, ninguém leva.
 */
function multiRoundWinner() {
  const [a, b] = game.vs.bs;
  if (a !== b) return a > b ? 0 : 1;
  const [pa, pb] = game.vs.rp;
  if (a > 0 && pa !== pb) return pa > pb ? 0 : 1;
  return -1;
}

/** Acabou o tempo da partida inteira (solo/coop). */
function endByTimeout() {
  game.over = true; game.won = false; game.reason = 'time'; game.cur = '';
  render(); saveGame(); syncState();
  finishGame();
}

/** Acabou o tempo da jogada. */
function onMoveTimeout() {
  const t = game.tm;
  game.cur = '';
  if (t.kind === 'move') {   // solo: perde a tentativa
    game.blocked++;
    game.log.push('Jogada sem palpite: −1 tentativa');
    t.mleft = t.limit;
    if (game.g.length >= availableRows()) return endByTimeout();
    toast('Tempo da jogada esgotado');
    render(); saveGame();
    return;
  }
  const player = game.coop.turn;   // versus: perde a vez (no deathmatch também perde tempo do banco)
  if (t.kind === 'dm') {
    t.bank[player] -= DEATHMATCH_PENALTY;
    if (t.bank[player] <= 0) { t.bank[player] = 0; return endRound(1 - player, 'bank'); }
  }
  announce(`Tempo esgotado · vez de ${playerName(1 - player)}`);
  if (isOnline() && game.coop.turn !== myIndex) notifyMyTurn();
  game.coop.turn ^= 1;
  t.mleft = t.limit;
  render(); saveGame(); syncState();
}

/** Efeitos de fim: vibração, comemoração, estatísticas e janela de resultado. */
function finishGame() {
  if (game.frase) finishPhrase();
  if (game.coop && !game.vs) countRoomResult();
  recordSocial();
  vibrate(game.won ? [30, 60, 30, 60, 120] : 250);
  let stamped = false;
  if (game.won) {
    if (!isMulti()) $('#board').children[game.g.length - 1]?.classList.add('win');
    if (!game.vs) {
      stamped = showStamp();                        // carimbo sobre o tabuleiro
      celebrateWin();                               // confete saindo da linha certa (animacoes.js)
      themeMoment('vitoria');                       // o tema da tela pode reagir (aparencia.js)
      playSound('win');
      // comemoração na cor da insígnia (quem tem uma à mostra)
      if (typeof profile !== 'undefined' && profile && profile.selo) setTimeout(() => letterRain(profile.selo.i, profile.selo.c), 300);
      if (!stamped) toast(randomItem(['Genial!', 'Mandou bem!', 'Na mosca!', 'Excelente!']));
    }
  }
  if (!game.won && !game.vs) themeMoment('derrota');
  if (game.reason === 'time') toast('Tempo esgotado');
  const delay = animationMs(stamped ? 1500 : game.won ? 900 : 500);
  if (game.vs) return setTimeout(showRoundEnd, delay);
  if (game.mode === 'torneio') {        // torneios não entram nas estatísticas
    if (game.tor.kind === 'local') recordLocalTurn();
    renderBar();                        // a etiqueta passa a dizer quem joga depois
    renderSide();
    return setTimeout(showTournamentStep, delay);
  }
  recordStats();
  recordVowelOpener();
  if (game.mode === 'daily') addToCollection(game.day, game.won, game.ans);
  checkAchievements();                              // conquistas novas aparecem num aviso
  queueProgressSync();                              // com conta Google: guarda na nuvem
  if (game.mode === 'daily') { saveGame(); renderModes(); renderSide(); }   // tira o aviso de "ainda não jogou hoje"
  if (game.mode === 'daily' && game.day === todayNumber()) reminderPlayed(game.day);   // o lembrete de hoje não toca
  setTimeout(() => themeBeforeEnd(showGameEnd), delay);   // o tema pode mostrar algo antes (aparencia.js)
}

/* =====================================================================
   RELÓGIO
   Um único intervalo atualiza todos os tipos de tempo. Pausa durante as
   animações, com janela aberta (fora do online) e durante reconexões.
   O convidado só mostra o tempo; quem decide quando acaba é o anfitrião.
   ===================================================================== */

let lastTick = performance.now(), lastClockSync = 0;

/** Chamada várias vezes por segundo: relógios e prazos. */
function tickClock() {
  const now = performance.now(), elapsed = (now - lastTick) / 1000;
  lastTick = now;
  updateCountdowns();
  checkDailyRollover();
  if (!game || !game.tm || game.over || animating) return;
  if (!isOnline() && isModalOpen()) return;
  if (isReconnecting()) return;

  const t = game.tm;
  if (t.kind === 'game') t.game -= elapsed;
  else {
    t.mleft -= elapsed;
    if (t.kind === 'dm') t.bank[game.coop.turn] -= elapsed;
  }

  if (!isGuest()) {
    if (t.kind === 'game' && t.game <= 0) { t.game = 0; endByTimeout(); }
    else if (t.kind === 'dm' && t.bank[game.coop.turn] <= 0) { t.bank[game.coop.turn] = 0; endRound(1 - game.coop.turn, 'bank'); }
    else if (t.kind !== 'game' && t.mleft <= 0) onMoveTimeout();
    if (isHost() && now - lastClockSync > 4000) { lastClockSync = now; syncState(); } // corrige a diferença no convidado
  }

  const left = t.kind === 'game' ? t.game : t.mleft;
  if (left <= 5 && left > 0 && !t.warned && isMyTurn()) { t.warned = 1; vibrate(80); }
  else if (left > 5) t.warned = 0;
  renderTimer();
}

/* =====================================================================
   DICAS
   ===================================================================== */

/** Motivo para não poder usar dica agora ('' = pode). */
function hintBlockReason(fromRemote) {
  if (game.over) return 'Rodada encerrada';
  if (isMulti()) return 'Sem dicas no modo de várias palavras';
  if (!isMyTurn(fromRemote)) return `Vez de ${playerName(game.coop.turn)}`;
  if (game.vs) {
    if (game.vs.hb[currentTurn()] >= 1) return 'Cada jogador tem 1 dica por rodada';
    if (game.vs.cfg.fmt === 'points') return ''; // no versus por pontos a dica custa pontos, não tentativa
  } else {
    if (!game.maxH) return 'Dicas desligadas neste modo';
    if (game.hints >= game.maxH) return `Limite de ${game.maxH} dicas por partida`;
  }
  if (game.g.length >= availableRows() - 1) return 'Não sobra tentativa para pagar a dica';
  return '';
}

/**
 * Usa uma dica.
 * @param {'letter'|'elim'|'ctx'} kind revelar letra, eliminar letras ou dica do tema
 * @param {boolean} [fromRemote] pedida pelo convidado
 */
/** Ordem das letras do mais para o menos comum em português (para a dica de eliminar). */
const LETTERS_BY_FREQUENCY = 'AEOSRINDMUTCLPVGHQBFZJXKWY';
/** Quantas letras a dica "Eliminar letras" tira. */
const ELIM_LETTERS = 4;

/** Quantas respostas da lista ainda combinam com tudo o que se sabe (palpites e dicas). */
function possibleAnswers() {
  const rev = Object.entries(game.rev);
  return WORD_SOURCES[game.src].items.filter(x => x.n.length === game.L
    && rev.every(([i, ch]) => x.n[+i] === ch)
    && game.elim.every(ch => !x.n.includes(ch))
    && (!game.ctx || !game.ans.ctx || x.ctx === game.ans.ctx)          // dica do tema já mostrada
    && game.g.every((guess, r) => !game.e[r] || evaluate(guess, x.n).join('') === game.e[r].join(''))).length;
}

/** Usa uma dica (letra, eliminar letras ou tema). */
function useHint(kind, fromRemote) {
  if (animating) return;
  const reply = message => (fromRemote ? sendMessage({ t: 'err', msg: message }) : toast(message));
  const blocked = hintBlockReason(fromRemote);
  if (blocked) return reply(blocked);
  if (isGuest()) return sendMessage({ t: 'hint', kind });
  if (!fromRemote && themeHint(kind)) return;             // Cassino: o jogo decide o que a dica entrega

  const letters = displayLetters(game.ans.w), player = currentTurn();
  const prefix = game.vs ? `${playerName(player)}: ` : '';
  const before = possibleAnswers();
  // com o servidor de salas, letra e eliminar vêm de lá (a palavra não está aqui)
  if (game.arb && (kind === 'letter' || kind === 'elim')) return arbitratedHint(kind, fromRemote, player, prefix, before);
  let effect = '';                         // o que a dica fez, para mostrar na hora
  if (kind === 'letter') {
    const known = knownPositions();
    const options = [...Array(game.L).keys()].filter(i => !known.has(i));
    if (!options.length) return reply('Todas as posições já são conhecidas');
    const i = randomItem(options);
    game.rev[i] = game.ans.n[i];
    game.log.push(`${prefix}${i + 1}ª letra: ${letters[i]}`);
    effect = `${i + 1}ª letra: ${letters[i]}`;
  } else if (kind === 'elim') {
    const states = keyboardStates();
    // tira primeiro as letras mais comuns: é aí que a dica realmente ajuda
    const options = [...LETTERS_BY_FREQUENCY].filter(ch => !game.ans.n.includes(ch) && states[ch] !== 'a');
    if (!options.length) return reply('Não há mais letras para eliminar');
    const removed = options.slice(0, ELIM_LETTERS);
    game.elim.push(...removed);
    game.log.push(`${prefix ? prefix + 'sem' : 'Sem'} ${removed.join(', ')}`);
    effect = `Sem ${removed.join(', ')}`;
    flashKeys(removed);
  } else {
    if (!game.ans.ctx) return reply('Sem dica de tema no Clássico');
    if (game.ctx) return reply('Dica do tema já usada');
    game.ctx = true;
    game.log.push(prefix + game.ans.ctx);
    effect = 'Dica do tema';
  }
  completeHint(effect, player, prefix, before);
}

/** Depois do efeito da dica: mostra quanto ajudou, conta e cobra (tentativa ou pontos). */
function completeHint(effect, player, prefix, before) {
  if (effect && !game.vs) {                // quanto a dica ajudou: respostas que ainda servem
    const after = possibleAnswers();
    const fmt = n => n.toLocaleString('pt-BR');
    if (after < before) toast(`${effect} · de ${fmt(before)} para ${fmt(after)} ${after === 1 ? 'resposta possível' : 'respostas possíveis'}`);
    else toast(effect);
  } else if (effect) announce(prefix + effect);
  chargeHint(player);
}

/** Conta a dica e cobra: uma tentativa ou, no versus por pontos, pontos. */
function chargeHint(player = currentTurn()) {
  game.hints++;
  vibrate(20);
  if (game.vs) {
    game.vs.hb[player]++;
    if (game.vs.cfg.fmt === 'points') {
      game.vs.rp[player] += VERSUS_POINTS.hint;
      announce(`${VERSUS_POINTS.hint} para ${playerName(player)}`, player);
      render(); syncState(); saveGame();
      return;
    }
  }
  game.blocked++;                          // a dica custa uma tentativa
  game.used = game.rows - game.blocked;    // marca a linha para animar
  render(); syncState();
  game.used = -1;
  saveGame();
}

/* =====================================================================
   COLEÇÃO DE PALAVRAS (só a Palavra do dia)
   Cada Palavra do dia terminada entra na coleção, acertada ou não. Fica
   guardada como um texto curto ('colecao'), por exemplo "312+amigo 313-sábio"
   (dia, + acertou ou - escapou, palavra), para caber folgado no progresso da
   nuvem: um ano inteiro dá uns 4 KB. Vai junto do "Guardar progresso".
   ===================================================================== */

const COLLECTION_ENTRY = /^(\d{1,5})([+-])(\p{L}{2,12})$/u;

/** Entradas da coleção (texto guardado → lista), da mais nova para a mais antiga. */
function parseCollection(text = store.get('colecao', '')) {
  const byDay = new Map();
  for (const part of String(text || '').split(' ')) {
    const m = COLLECTION_ENTRY.exec(part);
    if (m && !byDay.has(+m[1])) byDay.set(+m[1], { day: +m[1], won: m[2] === '+', w: m[3] });
  }
  return [...byDay.values()].sort((a, b) => b.day - a.day);
}

/** Lista → texto guardado. */
const serializeCollection = list => list.map(e => `${e.day}${e.won ? '+' : '-'}${e.w}`).join(' ');

/** Guarda o resultado de um dia (só a primeira vez que o dia termina, como nas estatísticas). */
function addToCollection(day, won, answer) {
  const word = answer && String(answer.w || '').toLocaleLowerCase('pt-BR');
  if (!day || !word || !COLLECTION_ENTRY.test(`${day}+${word}`)) return;
  const list = parseCollection();
  if (list.some(e => e.day === day)) return;
  store.set('colecao', serializeCollection([{ day, won: !!won, w: word }, ...list]));
}

/** Junta duas coleções (aparelho e nuvem): fica um registro por dia, e acertar vale mais que escapar. */
function mergeCollections(a, b) {
  const byDay = new Map();
  for (const e of [...parseCollection(a), ...parseCollection(b)]) {
    const old = byDay.get(e.day);
    if (!old || (e.won && !old.won)) byDay.set(e.day, e);
  }
  return serializeCollection([...byDay.values()].sort((x, y) => y.day - x.day));
}

/** Data (dd/mm/aaaa) da Palavra do dia de número "day". */
function dayDate(day) {
  const [y, m, d] = DAILY.start;
  return new Date(Date.UTC(y, m - 1, d) + (day - 1) * DAY_MS)
    .toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
}

/* =====================================================================
   ESTATÍSTICAS (só partidas solo com regras padrão)
   ===================================================================== */

/** Estatísticas zeradas de um modo. */
const emptyStats = () => ({ played: 0, wins: 0, streak: 0, best: 0, dist: {} });

/** Guarda o resultado da partida nas estatísticas. */
function recordStats() {
  if (game.coop || game.vs || game.custom || game.fx) return;   // efeito secreto: fora das estatísticas
  const all = store.get('stats', {}), s = all[game.mode] || emptyStats();
  if (game.mode === 'daily') {
    if (s.last === game.day) return;                         // cada dia conta uma vez só
    if (s.last !== game.day - 1 || game.day === LAUNCH_DAY) s.streak = 0;   // pulou um dia (ou é o lançamento): recomeça
    s.last = game.day;
  }
  s.played++;
  if (game.won) {
    s.wins++; s.streak++; s.best = Math.max(s.best, s.streak);
    s.dist[game.g.length] = (s.dist[game.g.length] || 0) + 1;
  } else {
    s.streak = 0;
  }
  all[game.mode] = s;
  store.set('stats', all);
}

/**
 * Contadores das partidas com amigos (coop e versus, online ou no mesmo aparelho),
 * usados só pelas conquistas. O versus conta a partida inteira, não cada rodada.
 * Vitória de versus só vale online: no mesmo aparelho os dois lados são da mesma pessoa.
 */
function recordSocial() {
  if (!game.coop || game.custom) return;
  const vs = game.vs;
  if (vs && !vs.matchOver) return;
  const s = { jogos: 0, versus: 0, coop: 0, ...store.get('social', {}) };
  s.jogos++;
  if (vs) { if (isOnline() && vs.champ === myIndex) s.versus++; }
  else if (game.won) s.coop++;
  store.set('social', s);
}

/* =====================================================================
   TROCA DE MODO
   ===================================================================== */

/** Há uma disputa a dois (coop ou versus) em andamento, que se perderia ao trocar de modo? */
function matchInProgress() {
  if (!game || (game.mode !== 'versus' && game.mode !== 'coop')) return false;
  if (game.vs) return !game.vs.matchOver && (game.g.length > 0 || game.vs.round > 1);
  return !game.over && game.g.length > 0;
}

/** Pergunta antes de abandonar o coop ou o versus no meio. */
function confirmLeaveMatch(leave) {
  const versus = game.mode === 'versus';
  confirmDialog({
    title: versus ? 'Abandonar a disputa?' : 'Sair da partida?',
    text: `${versus ? 'O placar atual será perdido.' : 'A partida em andamento será perdida.'}${isOnline() ? ' A sala online também fecha para a outra pessoa.' : ''}`,
    confirm: 'Sair', cancel: 'Continuar jogando', danger: true,
    onConfirm: leave,
  });
}

/** Troca de modo (guarda a partida solo em andamento para continuar depois). */
function setMode(modeId, confirmed = false) {
  const target = MODES.find(m => m.id === modeId);
  if (!target || target.off) return;
  if (!confirmed && modeId !== mode && matchInProgress()) return confirmLeaveMatch(() => setMode(modeId, true));
  if (target.lock) return toast(modeId === 'names' ? 'O tema Nomes chega em breve' : 'Novos temas chegando em breve');
  if (modeId === 'daily' && !dailyAvailable()) return toast('A Palavra do dia precisa de internet. Verifique a conexão e tente de novo');
  if (isOnline()) leaveOnline();
  stopSecretMode(true);
  pauseCurrentGame();
  mode = modeId;
  store.set('mode', modeId);
  const paused = takePausedGame(modeId);
  if (paused) {
    game = { ...paused, anim: -1, used: -1 };
    afterStateChange();
    toast(`${modeName(modeId)}: partida retomada`);
    return;
  }
  game = null;
  newGame(modeId);                          // sem aviso "Modo X": o botão de modos já mostra o nome
}

/* =====================================================================
   TORNEIOS
   Os três formatos jogam no modo 'torneio' (sem estatísticas, sem pausa e
   sem salvar a partida): game.tor diz qual é e onde a pessoa está.
     oficial: palavras iguais para todos, conferidas no servidor
     chave:   mata-mata entre amigos, também conferido no servidor
     local:   neste aparelho, cada um com a sua palavra (sem internet)
   ===================================================================== */

/** Pontos de uma palavra de torneio: 6 na 1ª tentativa, 1 na 6ª, 0 se errou. */
const tournamentPoints = (won, tries) => (won ? 7 - tries : 0);

/**
 * Troca para uma partida de torneio.
 * @param {object} tor   game.tor (kind, nome e o que cada formato precisa)
 * @param {object} [old] palpites e cores de uma partida começada em outro momento
 */
function beginTournamentGame(tor, old) {
  if (isOnline()) leaveOnline();
  pauseCurrentGame();
  mode = 'torneio';
  game = createGame({ mode: 'torneio', src: 'classic', len: 5, rows: 6, maxH: 0 });
  if (tor.kind !== 'local') {           // a palavra fica no servidor até o fim
    game.ans = { w: '', n: '' };
    game.srv = true;
  }
  game.tor = tor;
  if (old && old.palpites.length) {
    game.g = [...old.palpites];
    game.e = old.cores.map(c => [...c]);
    game.who = game.g.map(() => 0);
  }
  closeModal();
  afterStateChange();
}

/** Torneio oficial: abre (ou continua) na primeira palavra que falta. */
async function startTournament(t) {
  if (!signedIn()) { toast('Entre com sua conta Google para jogar torneios', 2800); return showAccount(); }
  let done;
  try { done = await rpc('meu_torneio', { torneio: t.id }); } catch (e) { return toast('Sem conexão. Tente de novo', 2400); }
  const finished = done.filter(p => p.fim);
  const points = finished.reduce((sum, p) => sum + tournamentPoints(p.ganhou, p.palpites.length), 0);
  const ordem = finished.length + 1;
  if (ordem > t.quantidade) return showTournamentRanking(t);
  beginTournamentGame({ kind: 'oficial', id: t.id, nome: t.nome, total: t.quantidade, ordem, pontos: points, ganhos: 0 },
    done.find(p => p.ordem === ordem));
  toast(`${t.nome} · palavra ${ordem} de ${t.quantidade}`, 2200);
}

/** Chaveamento: joga o confronto atual (continua de onde parou). */
function startBracketMatch(k) {
  beginTournamentGame({ kind: 'chave', codigo: k.codigo, nome: k.nome, rodada: k.eu.rodada, total: k.rodadas, ganhos: 0 },
    { palpites: k.eu.palpites, cores: k.eu.cores });
}

/** Neste aparelho: começa do zero com os nomes e o número de rodadas escolhidos. */
function startLocalTournament(names) {
  const seen = new Set();
  const repeated = names.find(name => { const key = normalizeWord(name); if (seen.has(key)) return true; seen.add(key); return false; });
  if (repeated) return toast(`Dois jogadores com o nome "${repeated}": mude um deles`, 2800);
  const state = { players: names, rounds: localSetup.rounds, round: 0, turn: 0, scores: names.map(() => 0), done: false };
  store.set('localTour', state);
  showLocalHandoff(state);
}

/** Neste aparelho: a vez de quem está com o aparelho. */
function startLocalTurn() {
  const state = store.get('localTour', null);
  if (!state || state.done) return showTournaments('aparelho');
  beginTournamentGame({ kind: 'local', nome: state.players[state.turn], rodada: state.round + 1, total: state.rounds, ganhos: 0 });
}

/** Neste aparelho: guarda os pontos da vez e passa para o próximo. */
function recordLocalTurn() {
  const state = store.get('localTour', null);
  if (!state) return;
  game.tor.ganhos = tournamentPoints(game.won, game.g.length);
  state.scores[state.turn] += game.tor.ganhos;
  state.turn++;
  if (state.turn >= state.players.length) { state.turn = 0; state.round++; }
  state.done = state.round >= state.rounds;
  store.set('localTour', state);
}

/* Partidas pausadas: ao trocar de modo no meio de uma partida solo, ela fica
   guardada e volta quando o jogador escolhe aquele modo de novo (a Palavra do
   dia já tem o seu próprio lugar salvo). */
const PAUSE_DAYS = 7;

/** Chave da partida guardada ao trocar o número de letras: uma por modo e tamanho ('classic@7'). */
const sizePauseKey = (modeId, size) => `${modeId}@${size}`;

/** A partida atual é solo, está em andamento e pode ficar guardada para voltar depois? */
function canPauseGame() {
  if (!game || game.over || game.mode === 'daily' || game.mode === 'torneio' || game.corrida || !isSoloMode(game.mode) || !game.g || game.coop) return false;
  return !!(game.g.length || game.hints || (game.cur && game.cur.trim()));   // palpite, dica ou letras digitadas
}

/**
 * Guarda a partida solo em andamento antes de trocar de modo (ou de tamanho, com `key`).
 * @param {string} [key] onde guardar: o modo (padrão) ou sizePauseKey(modo, tamanho)
 * @returns {boolean} se guardou
 */
function pauseCurrentGame(key = game && game.mode) {
  if (!canPauseGame()) return false;
  const paused = store.get('paused', {});
  paused[key] = { ...game, pausedAt: Date.now() };
  store.set('paused', paused);
  return true;
}

/**
 * Devolve (e tira da lista) a partida pausada daquele modo, se ainda servir.
 * @param {string} modeId
 * @param {string} [key] onde ela foi guardada (padrão: o próprio modo)
 */
function takePausedGame(modeId, key = modeId) {
  const paused = store.get('paused', {});
  const saved = paused[key];
  if (!saved) return null;
  delete paused[key];
  store.set('paused', paused);
  const fresh = Date.now() - (saved.pausedAt || 0) < PAUSE_DAYS * 864e5;
  const usable = saved.ans && !saved.over && WORD_SOURCES[saved.src] && 'tm' in saved && !saved.coop;
  if (!fresh || !usable) return null;
  if (lengthPref[modeId] !== 'auto' && saved.L !== lengthPref[modeId]) return null;   // o jogador mudou o tamanho da palavra nesse meio-tempo
  delete saved.pausedAt;
  return saved;
}
