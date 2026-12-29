/**
 * Letrada — Modo Frase.
 *
 * Uma frase conhecida aparece com as palavras escondidas. Cada palavra de 4 a 8
 * letras vira um tabuleiro normal, uma de cada vez e na ordem da frase; as
 * palavras curtas (de, que, em…) já vêm à mostra. Acertou, a palavra entra na
 * frase e vem a próxima; errou uma, a partida acaba e a frase inteira aparece.
 *
 * As frases são ditados e expressões populares (de domínio comum) e trechos de
 * obras em domínio público, com o autor. Frases comuns que lembram filmes, séries ou
 * jogos só se forem curtas e do dia a dia, como "Expressão popular", sem citar a obra,
 * personagem ou marca (nem na explicação). Nunca trechos longos ou característicos. Para pôr uma frase nova: uma linha em FRASES; o teste
 * "frases" confere se cada uma tem pelo menos duas palavras jogáveis.
 *
 * Modo difícil (a mesma opção do jogo, valendo no começo da frase): as palavras curtas
 * também ficam escondidas (só os tracinhos) e não há dicas.
 *
 * Estado: game.frase = { id, i (palavra da vez), alvos (índices das palavras
 * jogáveis), feitas ([{ e, g }] de cada palavra resolvida), palpites (total), dificil }.
 * Depende de: util.js, config.js, jogo.js
 */

const PHRASE_MAX_TARGETS = 5;
const PHRASE_RECENT = 40;            // frases vistas há pouco não voltam logo

/** [texto, origem, significado]. Origem vazia = ditado popular. O significado é escrito por nós. */
const FRASES = [
  ['Água mole em pedra dura tanto bate até que fura', '', 'Com insistência e paciência, até o que parece impossível acaba cedendo.'],
  ['Quem não tem cão caça com gato', '', 'Quando falta o ideal, a gente dá um jeito com o que tem.'],
  ['Cão que ladra não morde', '', 'Quem faz muita ameaça costuma não passar das palavras.'],
  ['De grão em grão a galinha enche o papo', '', 'Pouco a pouco, juntando de pouquinho, se chega longe.'],
  ['Em boca fechada não entra mosca', '', 'Às vezes, ficar calado evita problema.'],
  ['Mais vale um pássaro na mão do que dois voando', '', 'É melhor garantir o que já se tem do que arriscar tudo por algo incerto.'],
  ['Quem espera sempre alcança', '', 'A paciência costuma ser recompensada.'],
  ['Deus ajuda quem cedo madruga', '', 'Quem se esforça e começa cedo tem mais chance de se dar bem.'],
  ['A pressa é inimiga da perfeição', '', 'Fazer correndo aumenta a chance de errar.'],
  ['Quem vê cara não vê coração', '', 'A aparência não mostra o que a pessoa sente ou é por dentro.'],
  ['Filho de peixe peixinho é', '', 'Os filhos costumam puxar os pais no jeito e nos talentos.'],
  ['Antes tarde do que nunca', '', 'Fazer algo com atraso ainda é melhor do que não fazer.'],
  ['Casa de ferreiro, espeto de pau', '', 'Às vezes falta justamente em casa aquilo que é o ofício da pessoa.'],
  ['Quem semeia vento colhe tempestade', '', 'Quem provoca confusão acaba recebendo problemas ainda maiores.'],
  ['Cada macaco no seu galho', '', 'Cada um deve cuidar do que é seu e não se meter no que não entende.'],
  ['O que os olhos não veem o coração não sente', '', 'O que a gente não fica sabendo não chega a nos magoar.'],
  ['Gato escaldado tem medo de água fria', '', 'Quem já se machucou uma vez fica desconfiado até do que não oferece perigo.'],
  ['Quem ri por último ri melhor', '', 'Não adianta comemorar antes da hora: o resultado final é o que conta.'],
  ['Pau que nasce torto morre torto', '', 'Hábitos e defeitos antigos dificilmente mudam.'],
  ['Mentira tem perna curta', '', 'Mentira não se sustenta por muito tempo: logo é descoberta.'],
  ['Devagar se vai ao longe', '', 'Com calma e constância se chega mais longe do que com pressa.'],
  ['Onde há fumaça, há fogo', '', 'Quando há sinais de algo, provavelmente existe um motivo de verdade.'],
  ['A união faz a força', '', 'Juntos, as pessoas conseguem o que sozinhas não conseguiriam.'],
  ['Quem não arrisca não petisca', '', 'Sem se arriscar um pouco, não se consegue nada novo.'],
  ['Nem tudo que reluz é ouro', '', 'Algo bonito ou brilhante por fora pode não ter valor de verdade.'],
  ['Águas passadas não movem moinho', '', 'O que já passou não deve atrapalhar o presente.'],
  ['Em terra de cego, quem tem um olho é rei', '', 'Onde ninguém sabe nada, quem sabe um pouco já se destaca.'],
  ['A ocasião faz o ladrão', '', 'A oportunidade fácil pode levar alguém a fazer o que não devia.'],
  ['Cavalo dado não se olha os dentes', '', 'Presente se aceita com gratidão, sem ficar procurando defeito.'],
  ['Quem tudo quer tudo perde', '', 'A ganância exagerada pode fazer perder até o que já se tinha.'],
  ['Melhor prevenir do que remediar', '', 'Evitar o problema é mais fácil do que consertá-lo depois.'],
  ['O seguro morreu de velho', '', 'Quem é cauteloso se protege e vive mais tranquilo.'],
  ['Pimenta nos olhos dos outros é refresco', '', 'É fácil não se importar com o sofrimento quando ele é dos outros.'],
  ['Quem avisa amigo é', '', 'Quem alerta sobre um perigo está querendo o seu bem.'],
  ['Não adianta chorar pelo leite derramado', '', 'Não vale a pena lamentar o que já aconteceu e não tem volta.'],
  ['Quando um não quer, dois não brigam', '', 'Briga só acontece quando os dois lados aceitam brigar.'],
  ['Saco vazio não para em pé', '', 'Ninguém tem força para trabalhar ou estudar de barriga vazia.'],
  ['Quem canta seus males espanta', '', 'Cantar e se alegrar ajuda a afastar a tristeza.'],
  ['Tempo é dinheiro', '', 'O tempo é valioso e não deve ser desperdiçado.'],
  ['A esperança é a última que morre', '', 'Mesmo nas piores situações, ainda dá para ter esperança.'],
  ['Quem procura acha', '', 'Quem se empenha em buscar algo acaba encontrando (e às vezes encontra até problema).'],
  ['Rei morto, rei posto', '', 'Quando alguém sai de um lugar, logo outro ocupa o seu posto.'],
  ['Panela velha é que faz comida boa', '', 'A experiência de quem é mais velho tem muito valor.'],
  ['Há males que vêm para bem', '', 'Uma coisa ruim pode acabar trazendo algo bom depois.'],
  ['Para bom entendedor, meia palavra basta', '', 'Quem é atento entende o recado sem precisar de explicação longa.'],
  ['O peixe morre pela boca', '', 'Falar demais (ou comer demais) pode colocar a pessoa em apuros.'],
  ['Um dia é da caça, outro do caçador', '', 'A sorte muda: hoje um vence, amanhã é a vez do outro.'],
  ['Santo de casa não faz milagre', '', 'Muitas vezes, quem está perto de nós não recebe o valor que merece.'],
  ['Errar é humano', '', 'Todo mundo erra; o importante é aprender com o erro.'],
  ['Matar dois coelhos com uma cajadada só', '', 'Resolver duas coisas de uma vez, com um só esforço.'],
  ['Cada cabeça, uma sentença', '', 'Cada pessoa tem a sua própria opinião.'],
  ['Quem conta um conto aumenta um ponto', '', 'Toda história recontada ganha um exagero a mais.'],
  ['O hábito não faz o monge', '', 'A roupa ou a aparência não define quem a pessoa é.'],
  ['Longe dos olhos, longe do coração', '', 'A distância costuma esfriar o carinho e a lembrança.'],
  ['Vaso ruim não quebra', '', 'Diz-se, brincando, que gente difícil parece nunca sair de cena.'],
  ['Quem guarda tem', '', 'Quem economiza e guarda encontra o que precisa na hora certa.'],
  ['Gosto não se discute', '', 'Cada um tem o seu gosto, e não adianta brigar por isso.'],
  ['Quem com ferro fere com ferro será ferido', '', 'Quem faz mal aos outros acaba recebendo o mesmo tratamento.'],
  ['Quem planta colhe', '', 'O resultado vem do esforço: quem trabalha recebe os frutos.'],
  ['Barriga cheia, pé na areia', '', 'Depois de comer bem, a vontade é só de descansar com tranquilidade.'],
  ['Pagar o pato', 'Expressão popular', 'Levar a culpa ou arcar com o prejuízo de algo que outra pessoa fez.'],
  ['Engolir sapos', 'Expressão popular', 'Aguentar calado situações desagradáveis.'],
  ['Tirar o cavalinho da chuva', 'Expressão popular', 'Desistir de uma ideia ou expectativa que não vai acontecer.'],
  ['Pisar em ovos', 'Expressão popular', 'Agir com muito cuidado numa situação delicada.'],
  ['Ficar a ver navios', 'Expressão popular', 'Ficar esperando por algo que não vem; ficar sem nada.'],
  ['Acertar na mosca', 'Expressão popular', 'Acertar em cheio, exatamente no ponto.'],
  ['Fazer vista grossa', 'Expressão popular', 'Fingir que não viu algo errado.'],
  ['Colocar a mão na massa', 'Expressão popular', 'Começar a trabalhar de verdade, fazer com as próprias mãos.'],
  ['Chover no molhado', 'Expressão popular', 'Repetir o que já está mais do que sabido.'],
  ['Procurar pelo em ovo', 'Expressão popular', 'Procurar defeito onde não existe.'],
  ['Quebrar o galho', 'Expressão popular', 'Ajudar com uma solução improvisada, quebrar um galho para alguém.'],
  ['Abrir o jogo', 'Expressão popular', 'Falar com franqueza, contar a verdade sem esconder nada.'],
  ['Dar a volta por cima', 'Expressão popular', 'Superar uma fase ruim e se recuperar.'],
  ['Tirar leite de pedra', 'Expressão popular', 'Conseguir algo muito difícil, quase sem recursos.'],
  ['Custar os olhos da cara', 'Expressão popular', 'Ser caro demais.'],
  ['Chorar as pitangas', 'Expressão popular', 'Reclamar muito, lamentar-se para os outros.'],
  ['Você não vai passar', 'Expressão popular', 'Dizer a alguém que não vai deixar passar de jeito nenhum.'],
  ['Ninguém fica para trás', 'Expressão popular', 'O grupo cuida de todos e não abandona ninguém.'],
  ['Eu vejo gente morta', 'Expressão popular', 'Dito de brincadeira por quem parece enxergar o que os outros não veem.'],
  ['Que comecem os jogos', 'Expressão popular', 'Aviso de que a disputa vai começar.'],
  ['Missão dada é missão cumprida', 'Expressão popular', 'O que foi pedido é feito até o fim, sem desculpa.'],
  ['Pede pra sair', 'Expressão popular', 'Provocação para quem não está aguentando o desafio.'],
  ['Vamos precisar de um barco maior', 'Expressão popular', 'O problema é bem maior do que se imaginava.'],
  ['Ninguém solta a mão de ninguém', 'Expressão popular', 'Um pedido de união: nos momentos difíceis, todos se apoiam.'],
  ['Não entre em pânico', 'Expressão popular', 'Calma: perder a cabeça só piora, e dá para resolver.'],
  ['Siga o coelho branco', 'Expressão popular', 'Siga a pista e veja aonde ela leva (a imagem vem de Alice no País das Maravilhas).'],
  ['Ninguém é perfeito', 'Expressão popular', 'Todo mundo tem defeitos e comete erros.'],
  ['Seu desejo é uma ordem', 'Expressão popular', 'Jeito brincalhão de dizer que vai fazer o que a pessoa pediu.'],
  ['E viveram felizes para sempre', 'Expressão popular', 'O final feliz dos contos de fadas.'],
  ['Espelho, espelho meu', 'Expressão popular', 'Pergunta de quem quer ouvir um elogio (vem do conto da Branca de Neve).'],
  ['Eu nunca vou desistir', 'Expressão popular', 'Persistir até o fim, mesmo quando fica difícil.'],
  ['Mais rápido que a luz', 'Expressão popular', 'Rapidíssimo, num piscar de olhos.'],
  ['Houston, temos um problema', 'Expressão popular', 'Jeito de avisar que algo deu errado (frase real de uma missão espacial).'],
  ['Isso não é um adeus', 'Expressão popular', 'Despedida de quem sabe que vai se encontrar de novo.'],
  ['Agora é pessoal', 'Expressão popular', 'A briga deixou de ser qualquer uma e virou questão de honra.'],
  ['Vamos nessa', 'Expressão popular', 'Convite para começar alguma coisa agora: bora!'],
  ['Eu tenho um plano', 'Expressão popular', 'Sei o que fazer para sair dessa.'],
  ['Ainda não acabou', 'Expressão popular', 'Ainda dá tempo de virar o jogo.'],
  ['Corra para as colinas', 'Expressão popular', 'Fuja, que vem perigo (ou confusão).'],
  ['O jogo virou', 'Expressão popular', 'A situação se inverteu: quem perdia agora ganha.'],
  ['Acorda para a vida', 'Expressão popular', 'Pedido para a pessoa prestar atenção na realidade.'],
  ['Hora do show', 'Expressão popular', 'Chegou o momento de se apresentar e mostrar o que sabe.'],
  ['Ninguém me segura', 'Expressão popular', 'Estou animado e imparável.'],
  ['Mostre o dinheiro', 'Expressão popular', 'Prove com resultado, não só com conversa.'],
  ['Fique comigo', 'Expressão popular', 'Pedido para alguém não ir embora.'],
  ['Estou de olho em você', 'Expressão popular', 'Estou vigiando, então cuidado com o que vai fazer.'],
  ['Minha terra tem palmeiras onde canta o sabiá', 'Gonçalves Dias, Canção do Exílio (1843)', 'Abertura de um poema escrito longe do Brasil: a saudade da terra natal e das suas belezas.'],
  ['A vida é combate, que os fracos abate', 'Gonçalves Dias, Canção do Tamoio (1851)', 'A vida é uma luta e exige coragem: quem desanima acaba vencido.'],
  ['Ao vencedor, as batatas!', 'Machado de Assis, Quincas Borba (1891)', 'No romance, a frase resume a ideia de que, na disputa pela sobrevivência, quem vence fica com o prêmio. Virou um jeito irônico de falar de quem leva vantagem.'],
  ['Amor é fogo que arde sem se ver', 'Luís de Camões, soneto (1595)', 'O amor é um sentimento forte e cheio de contradições: queima sem que se veja a chama.'],
  ['Tudo vale a pena se a alma não é pequena', 'Fernando Pessoa, Mensagem (1934)', 'Qualquer esforço vale a pena quando se tem grandeza de espírito e de sonho.'],
  ['Navegar é preciso, viver não é preciso', 'Frase antiga, lembrada por Fernando Pessoa', 'Lema de navegadores: arriscar-se pelo grande objetivo importa mais do que a segurança. "Preciso" também pode ser lido como "exato".'],
  ['Penso, logo existo', 'René Descartes (1637)', 'O fato de pensar é a prova de que a pessoa existe: a única certeza que não dá para duvidar.'],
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
  const dificil = Boolean(a11y.hard);
  game.frase = { id, i: 0, alvos, feitas: [], palpites: 0, dificil };
  game.maxH = dificil ? 0 : alvos.length;    // uma dica por palavra, em média (as dicas são da frase toda); no difícil, nenhuma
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
  }, animationMs(900));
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
    if (solved.has(i) || reveal || (!target && !(f.dificil && word.w))) return `<span class="fw${target ? ' ok' : ''}">${escapeHtml(word.t)}</span>`;
    if (!target) {                           // modo difícil: a palavra curta também fica escondida
      const tail = escapeHtml(word.t.slice(word.t.indexOf(word.w) + word.w.length));
      return `<span class="fw gap" aria-label="${word.w.length} letras">${'_'.repeat(word.w.length)}</span>${tail}`;
    }
    const tail = escapeHtml(word.t.slice(word.t.indexOf(word.w) + word.w.length));
    const now = f.alvos[f.i] === i && !game.over;
    return `<span class="fw gap${now ? ' now' : ''}" aria-label="${now ? 'palavra da vez, ' : ''}${word.n.length} letras">${'_'.repeat(word.n.length)}</span>${tail}`;
  });
  return `<p class="frase-strip">${parts.join(' ')}</p>`;
}

/** De onde vem a frase ("Ditado popular" quando não tem autor). */
const phraseOrigin = () => FRASES[game.frase.id][1] || 'Ditado popular';
/** O que a frase quer dizer (mostrado no fim da partida). */
const phraseMeaning = () => FRASES[game.frase.id][2] || '';

/** Texto de compartilhar: quantas palavras e palpites, com a linha final de cada palavra. */
function phraseShareText() {
  const f = game.frase, squares = { c: '🟩', p: '🟨', a: '⬛' };
  const done = f.feitas.length;
  const lines = f.feitas.map(w => `${w.g}/${ATTEMPTS_BY_LENGTH[w.e[0].length]} ${w.e[w.e.length - 1].map(s => squares[s]).join('')}`);
  return `Letrada · Frase${f.dificil ? ' (difícil)' : ''} · ${done}/${f.alvos.length} palavras · ${f.palpites} palpites${game.hints ? ` · 💡${game.hints}` : ''}\n${lines.join('\n')}` + shareLink();
}
