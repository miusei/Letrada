/**
 * Letrada — Modo Frase.
 *
 * Uma frase conhecida aparece com as palavras escondidas. Cada palavra de 4 a 8
 * letras vira um tabuleiro normal, uma de cada vez e na ordem da frase; as
 * palavras curtas (de, que, em…) já vêm à mostra. Acertou, a palavra entra na
 * frase e vem a próxima; errou uma, a partida acaba e a frase inteira aparece.
 *
 * As frases são ditados e expressões populares (de domínio comum) e trechos de
 * obras em domínio público, com o autor. Nada de filmes, músicas, jogos ou
 * livros protegidos. Para pôr uma frase nova: uma linha em FRASES; o teste
 * "frases" confere se cada uma tem pelo menos duas palavras jogáveis.
 *
 * Estado: game.frase = { id, i (palavra da vez), alvos (índices das palavras
 * jogáveis), feitas ([{ e, g }] de cada palavra resolvida), palpites (total) }.
 * Depende de: util.js, config.js, jogo.js
 */

const PHRASE_MAX_TARGETS = 5;
const PHRASE_RECENT = 40;            // frases vistas há pouco não voltam logo

/** [texto, origem]. Origem vazia = ditado popular. */
const FRASES = [
  ['Água mole em pedra dura tanto bate até que fura', ''],
  ['Quem não tem cão caça com gato', ''],
  ['Cão que ladra não morde', ''],
  ['De grão em grão a galinha enche o papo', ''],
  ['Em boca fechada não entra mosca', ''],
  ['Mais vale um pássaro na mão do que dois voando', ''],
  ['Quem espera sempre alcança', ''],
  ['Deus ajuda quem cedo madruga', ''],
  ['A pressa é inimiga da perfeição', ''],
  ['Quem vê cara não vê coração', ''],
  ['Filho de peixe peixinho é', ''],
  ['Antes tarde do que nunca', ''],
  ['Casa de ferreiro, espeto de pau', ''],
  ['Quem semeia vento colhe tempestade', ''],
  ['Cada macaco no seu galho', ''],
  ['O que os olhos não veem o coração não sente', ''],
  ['Gato escaldado tem medo de água fria', ''],
  ['Quem ri por último ri melhor', ''],
  ['Pau que nasce torto morre torto', ''],
  ['Mentira tem perna curta', ''],
  ['Devagar se vai ao longe', ''],
  ['Onde há fumaça, há fogo', ''],
  ['A união faz a força', ''],
  ['Quem não arrisca não petisca', ''],
  ['Nem tudo que reluz é ouro', ''],
  ['Águas passadas não movem moinho', ''],
  ['Em terra de cego, quem tem um olho é rei', ''],
  ['A ocasião faz o ladrão', ''],
  ['Cavalo dado não se olha os dentes', ''],
  ['Quem tudo quer tudo perde', ''],
  ['Melhor prevenir do que remediar', ''],
  ['O seguro morreu de velho', ''],
  ['Pimenta nos olhos dos outros é refresco', ''],
  ['Quem avisa amigo é', ''],
  ['Não adianta chorar pelo leite derramado', ''],
  ['Quando um não quer, dois não brigam', ''],
  ['Saco vazio não para em pé', ''],
  ['Quem canta seus males espanta', ''],
  ['Tempo é dinheiro', ''],
  ['A esperança é a última que morre', ''],
  ['Quem procura acha', ''],
  ['Rei morto, rei posto', ''],
  ['Panela velha é que faz comida boa', ''],
  ['Há males que vêm para bem', ''],
  ['Para bom entendedor, meia palavra basta', ''],
  ['O peixe morre pela boca', ''],
  ['Um dia é da caça, outro do caçador', ''],
  ['Santo de casa não faz milagre', ''],
  ['Errar é humano', ''],
  ['Matar dois coelhos com uma cajadada só', ''],
  ['Cada cabeça, uma sentença', ''],
  ['Quem conta um conto aumenta um ponto', ''],
  ['O hábito não faz o monge', ''],
  ['Longe dos olhos, longe do coração', ''],
  ['Vaso ruim não quebra', ''],
  ['Quem guarda tem', ''],
  ['Gosto não se discute', ''],
  ['Quem com ferro fere com ferro será ferido', ''],
  ['Quem planta colhe', ''],
  ['Barriga cheia, pé na areia', ''],
  ['Pagar o pato', 'Expressão popular'],
  ['Engolir sapos', 'Expressão popular'],
  ['Tirar o cavalinho da chuva', 'Expressão popular'],
  ['Pisar em ovos', 'Expressão popular'],
  ['Ficar a ver navios', 'Expressão popular'],
  ['Acertar na mosca', 'Expressão popular'],
  ['Fazer vista grossa', 'Expressão popular'],
  ['Colocar a mão na massa', 'Expressão popular'],
  ['Chover no molhado', 'Expressão popular'],
  ['Procurar pelo em ovo', 'Expressão popular'],
  ['Quebrar o galho', 'Expressão popular'],
  ['Abrir o jogo', 'Expressão popular'],
  ['Dar a volta por cima', 'Expressão popular'],
  ['Tirar leite de pedra', 'Expressão popular'],
  ['Custar os olhos da cara', 'Expressão popular'],
  ['Chorar as pitangas', 'Expressão popular'],
  ['Minha terra tem palmeiras onde canta o sabiá', 'Gonçalves Dias, Canção do Exílio (1843)'],
  ['A vida é combate, que os fracos abate', 'Gonçalves Dias, Canção do Tamoio (1851)'],
  ['Ao vencedor, as batatas!', 'Machado de Assis, Quincas Borba (1891)'],
  ['Amor é fogo que arde sem se ver', 'Luís de Camões, soneto (1595)'],
  ['Tudo vale a pena se a alma não é pequena', 'Fernando Pessoa, Mensagem (1934)'],
  ['Navegar é preciso, viver não é preciso', 'Frase antiga, lembrada por Fernando Pessoa'],
  ['Penso, logo existo', 'René Descartes (1637)'],
];

/** Palavras da frase: { t (como aparece, com pontuação), w (só as letras), n (normalizada) }. */
const phraseWords = text => text.split(/\s+/).filter(Boolean).map(t => {
  const w = t.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  return { t, w, n: /[-']/.test(w) ? '' : normalizeWord(w) };
});

/** Pode virar tabuleiro: 4 a 8 letras e aceita como palpite agora (com a lista que já chegou). */
function phraseWordPlayable(word) {
  if (!word.n || !hasPlayableLength(word)) return false;
  if (extraLengths.has(word.n.length) && !loadedLengths.has(word.n.length)) {
    loadExtraLength(word.n.length);                    // da próxima vez já vale
    return false;
  }
  return isAcceptedGuess('classic', word.n);
}

/** Índices das palavras que viram tabuleiro (as mais longas, até PHRASE_MAX_TARGETS, na ordem da frase). */
function phraseTargets(words) {
  const playable = words.map((w, i) => (phraseWordPlayable(w) ? i : -1)).filter(i => i >= 0);
  return playable.sort((a, b) => words[b].n.length - words[a].n.length || a - b).slice(0, PHRASE_MAX_TARGETS).sort((a, b) => a - b);
}

/** Sorteia uma frase com pelo menos duas palavras jogáveis, evitando as vistas há pouco. */
function pickPhrase() {
  const recent = store.get('frasesVistas', []);
  const ids = FRASES.map((_, i) => i).filter(i => phraseTargets(phraseWords(FRASES[i][0])).length >= 2);
  const fresh = ids.filter(i => !recent.includes(i));
  const id = randomItem(fresh.length ? fresh : ids);
  store.set('frasesVistas', [id, ...recent.filter(i => i !== id)].slice(0, Math.min(PHRASE_RECENT, Math.max(0, ids.length - 5))));
  return id;
}

/** Arruma o tabuleiro para a palavra `index` da frase (a partida continua a mesma). */
function setPhraseWord(index) {
  const f = game.frase, word = phraseWords(FRASES[f.id][0])[f.alvos[index]];
  const L = word.n.length;
  Object.assign(game, {
    ans: { w: word.w.toLowerCase(), n: word.n }, L, rows: ATTEMPTS_BY_LENGTH[L],
    g: [], e: [], who: [], cur: '', pos: 0, blocked: 0, rev: {}, elim: [], over: false, won: false, reason: '', anim: -1, used: -1,
  });
  f.i = index;
}

/** Começa uma partida do Modo Frase. */
function newPhraseGame() {
  const id = pickPhrase();
  game = createGame({ mode: 'frase', src: 'classic', len: 5, words: 1, maxH: 0 });
  const alvos = phraseTargets(phraseWords(FRASES[id][0]));
  game.frase = { id, i: 0, alvos, feitas: [], palpites: 0 };
  game.maxH = alvos.length;                  // uma dica por palavra, em média (as dicas são da frase toda)
  setPhraseWord(0);
  afterStateChange();
}

/**
 * Palavra resolvida: guarda, mostra na frase e passa para a próxima.
 * Devolve true se a frase continua (há outra palavra), false se acabou.
 */
function advancePhrase() {
  const f = game.frase;
  f.feitas.push({ e: game.e.map(r => r.slice()), g: game.g.length });
  f.palpites += game.g.length;
  if (f.i + 1 >= f.alvos.length) return false;
  toast(`${f.i + 1} de ${f.alvos.length} palavras`);
  setTimeout(() => {
    if (!game || !game.frase || game.frase !== f) return;
    setPhraseWord(f.i + 1);
    render();
    saveGame();
  }, 900);
  saveGame();
  return true;
}

/** Ao fim (ganhando ou perdendo): o total de palpites conta a palavra em que parou. */
function finishPhrase() {
  const f = game.frase;
  if (!game.won) f.palpites += game.g.length;
}

/** A frase com as palavras já descobertas (e a da vez marcada), para a linha acima do tabuleiro. */
function phraseStripHtml(reveal = false) {
  const f = game.frase, words = phraseWords(FRASES[f.id][0]);
  const solved = new Set(f.alvos.slice(0, f.feitas.length));
  const parts = words.map((word, i) => {
    const target = f.alvos.includes(i);
    if (!target || solved.has(i) || reveal) return `<span class="fw${target ? ' ok' : ''}">${escapeHtml(word.t)}</span>`;
    const tail = escapeHtml(word.t.slice(word.t.indexOf(word.w) + word.w.length));
    const now = f.alvos[f.i] === i && !game.over;
    return `<span class="fw gap${now ? ' now' : ''}" aria-label="${now ? 'palavra da vez, ' : ''}${word.n.length} letras">${'_'.repeat(word.n.length)}</span>${tail}`;
  });
  return `<p class="frase-strip">${parts.join(' ')}</p>`;
}

/** De onde vem a frase ("Ditado popular" quando não tem autor). */
const phraseOrigin = () => FRASES[game.frase.id][1] || 'Ditado popular';

/** Texto de compartilhar: quantas palavras e palpites, com a linha final de cada palavra. */
function phraseShareText() {
  const f = game.frase, squares = { c: '🟩', p: '🟨', a: '⬛' };
  const done = f.feitas.length;
  const lines = f.feitas.map(w => `${w.g}/${ATTEMPTS_BY_LENGTH[w.e[0].length]} ${w.e[w.e.length - 1].map(s => squares[s]).join('')}`);
  return `Letrada · Frase · ${done}/${f.alvos.length} palavras · ${f.palpites} palpites${game.hints ? ` · 💡${game.hints}` : ''}\n${lines.join('\n')}`;
}
