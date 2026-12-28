/**
 * Letrada — conquistas.
 *
 * Metas pessoais que o próprio jogo dá, sem a equipe e sem o servidor:
 * tudo é calculado com o que já fica no aparelho (estatísticas, coleção
 * de palavras e palavras secretas encontradas).
 *
 * Cada conquista tem níveis (ex.: Colecionador 5 → 10 → 25 → 50…): uma
 * conquista só, que sobe de nível, em vez de várias quase iguais.
 * As de um nível só (como as secretas) funcionam igual, com uma meta.
 *
 * O que fica guardado é mínimo: o nível de cada uma e o dia em que subiu
 * ('conquistas' = {id: [nível, 'AAAA-MM-DD']}), umas poucas centenas de
 * bytes, que vão junto do "Guardar progresso" e da nuvem (com conta).
 *
 * Diferente das insígnias (dadas pela equipe e vistas por todos), as
 * conquistas são só da pessoa: não aparecem no ranking.
 *
 * Depende de: util.js, jogo.js (estatísticas, coleção, segredos, MODES), servicos.js (shortDate)
 */

/** Aberturas cheias de vogais (4 vogais diferentes em 5 letras) da conquista oculta "Abre-alas". */
const VOWEL_OPENERS = ['AUREO', 'AUDIO', 'UNIAO', 'OUVIA', 'APOIE', 'ODEIA', 'OUSEI', 'UREIA', 'RAIOU', 'ATEOU', 'ZOEIA', 'MEIAO'];
const VOWEL_OPENER_GOAL = 10;

/**
 * Sequência de vitórias abertas com uma dessas palavras ('abreAlas' = {seq, best}).
 * Só zera quando a partida começa com outra palavra; perder abrindo com uma delas não soma nem zera.
 * Coop, versus, partidas personalizadas, com efeito secreto e o Modo Frase não mexem nela.
 */
function recordVowelOpener() {
  if (game.coop || game.vs || game.custom || game.fx || game.frase) return;
  const s = { seq: 0, best: 0, ...store.get('abreAlas', {}) };
  if (!VOWEL_OPENERS.includes(game.g[0])) s.seq = 0;
  else if (game.won) s.seq += 1;
  s.best = Math.max(s.best, s.seq);
  store.set('abreAlas', s);
}

/** Nome e cor de cada nível (do 1º ao 6º). */
const ACHIEVEMENT_TIERS = [
  { name: 'Bronze', color: '#b87333' },
  { name: 'Prata', color: '#9aa4ad' },
  { name: 'Ouro', color: '#d4a017' },
  { name: 'Platina', color: '#4fb3a9' },
  { name: 'Diamante', color: '#5b8def' },
  { name: 'Lendário', color: '#b45cd6' },
];

/** Soma de uma conta feita em cada modo das estatísticas, menos a Palavra do dia (que tem as próprias conquistas). */
const sumModes = (stats, fn) => Object.entries(stats).reduce((total, [id, s]) => total + (s && id !== 'daily' ? fn(s) || 0 : 0), 0);
/** Acertos em até "n" tentativas num modo. */
const winsUpTo = (s, n) => Object.entries(s.dist || {}).reduce((t, [k, v]) => t + (Number(k) <= n ? v : 0), 0);
/** Modos de tema já abertos (os "em breve" não contam). */
const openThemes = () => MODES.filter(m => m.theme && !m.lock && !m.off);
/** Modos que dá para jogar sozinho e entram nas estatísticas (fora a Palavra do dia). */
const statModes = () => MODES.filter(m => !m.lock && !m.hidden && !m.off && m.id !== 'daily');

/**
 * Lista de conquistas.
 *   value(c)  número que a pessoa já tem (ex.: palavras na coleção)
 *   goals     meta de cada nível, em ordem; o nível é quantas metas já passou
 *   desc(g)   o que fazer para chegar à meta g
 *   secret    nome e descrição escondidos até sair o 1º nível
 *   hint      enigma da secreta (versos separados por \n), um só e de dificuldade fixa: fica numa
 *             linha que se abre no lugar do "???" e continua lá, com "Resolvido!", depois de descoberta.
 *             Nunca traz a palavra nem o nome da conquista ou do tema.
 *   quip      frase engraçada que vem antes do ícone no aviso e aparece no cartão
 *   hidden    nem o "???" aparece: só entra na lista (e na conta de níveis) depois de conquistada
 */
const ACHIEVEMENTS = [
  // ----- Palavra do dia
  { id: 'colecao', group: 'Palavra do dia', icon: '📚', name: 'Colecionador', goals: [5, 10, 25, 50, 100, 200],
    value: c => c.won, desc: g => `Junte ${g} palavras na coleção` },
  { id: 'constancia', group: 'Palavra do dia', icon: '🔥', name: 'Constância', goals: [3, 7, 15, 30, 60, 100],
    value: c => (c.stats.daily && c.stats.daily.best) || 0, desc: g => `Acerte ${g} Palavras do dia seguidas` },
  { id: 'frequencia', group: 'Palavra do dia', icon: '📅', name: 'Frequentador', goals: [7, 30, 90, 180, 365],
    value: c => (c.stats.daily && c.stats.daily.played) || 0, desc: g => `Jogue ${g} Palavras do dia` },
  { id: 'mosca', group: 'Palavra do dia', icon: '🎯', name: 'Na mosca', goals: [1, 3, 10],
    value: c => (c.stats.daily && c.stats.daily.dist && c.stats.daily.dist[1]) || 0,
    desc: g => (g === 1 ? 'Acerte a Palavra do dia de primeira' : `Acerte ${g} Palavras do dia de primeira`) },
  // ----- outros modos (sem a Palavra do dia: cada acerto conta num lugar só)
  { id: 'vitorias', group: 'Outros modos', icon: '🏆', name: 'Vencedor', goals: [10, 50, 100, 250, 500, 1000],
    value: c => sumModes(c.stats, s => s.wins), desc: g => `Vença ${g} partidas` },
  { id: 'afiado', group: 'Outros modos', icon: '🧠', name: 'Afiado', goals: [10, 50, 200],
    value: c => sumModes(c.stats, s => winsUpTo(s, 3)), desc: g => `Acerte ${g} vezes em até 3 tentativas` },
  { id: 'primeira', group: 'Outros modos', icon: '⚡', name: 'De primeira', goals: [1, 5, 20],
    value: c => sumModes(c.stats, s => winsUpTo(s, 1)),
    desc: g => (g === 1 ? 'Acerte uma palavra na 1ª tentativa' : `Acerte ${g} palavras na 1ª tentativa`) },
  { id: 'malabarista', group: 'Outros modos', icon: '🧩', name: 'Malabarista', goals: [1, 10, 50],
    value: c => ((c.stats.dupla || {}).wins || 0) + ((c.stats.quadra || {}).wins || 0),
    desc: g => (g === 1 ? 'Vença uma partida na Dupla ou na Quadra' : `Vença ${g} partidas na Dupla ou na Quadra`) },
  { id: 'tematico', group: 'Outros modos', icon: '🗂️', name: 'Temático', goals: [5, 25, 100],
    value: c => openThemes().reduce((t, m) => t + ((c.stats[m.id] || {}).wins || 0), 0), desc: g => `Acerte ${g} palavras nos temas` },
  { id: 'explorador', group: 'Outros modos', icon: '🧭', name: 'Explorador', goals: [3, 5],
    value: c => statModes().filter(m => (c.stats[m.id] || {}).played).length, desc: g => `Jogue ${g} modos diferentes` },
  // ----- Speedrun (corrida.js)
  { id: 'corrida', group: 'Speedrun', icon: '🏁', name: 'Corredor', goals: [1, 10, 50],
    value: c => c.corrida.terminadas, desc: g => (g === 1 ? 'Termine uma corrida no Speedrun' : `Termine ${g} corridas no Speedrun`) },
  { id: 'relampago', group: 'Speedrun', icon: '⏱️', name: 'Relâmpago', goals: [1],
    value: c => c.corrida.relampago, desc: () => 'Faça 5 palavras em menos de 2 minutos no Speedrun (sem pulos)' },
  // ----- com amigos (coop e versus, online ou no mesmo aparelho)
  { id: 'parceria', group: 'Com amigos', icon: '🤝', name: 'Parceria', goals: [1, 10, 50, 100],
    value: c => c.social.jogos || 0, desc: g => (g === 1 ? 'Jogue uma partida de coop ou versus' : `Jogue ${g} partidas de coop ou versus`) },
  { id: 'duelista', group: 'Com amigos', icon: '⚔️', name: 'Duelista', goals: [1, 10, 50],
    value: c => c.social.versus || 0, desc: g => (g === 1 ? 'Vença um versus online' : `Vença ${g} versus online`) },
  { id: 'equipe', group: 'Com amigos', icon: '🧑‍🤝‍🧑', name: 'Trabalho em equipe', goals: [1, 10, 50],
    value: c => c.social.coop || 0, desc: g => (g === 1 ? 'Acerte uma palavra no coop' : `Acerte ${g} palavras no coop`) },
  // ----- secretas (uma por palavra secreta; o nome só aparece depois)
  { id: 's-letrada', group: 'Secretas', secret: true, icon: '💚', name: 'Fã número um', goals: [1],
    hint: 'No dicionário, sou a moça que leu a estante inteira;\nna tela, sou quem te recebe logo na primeira.\nVocê me visita todo dia e nunca me chamou pelo nome:\nescreva quem te hospeda, que a anfitriã não some.',
    value: c => c.found('LETRADA'), desc: () => 'Digitou o nome do jogo' },
  { id: 's-myusei', group: 'Secretas', secret: true, icon: '💌', name: 'Bilhete do autor', goals: [1],
    hint: 'Pintor assina no canto do quadro; aqui, quem fez\nassinou Sobre si mesmo, lá no fim dos ajustes, de uma vez.\nEntre dois parênteses ficou o apelido, quietinho:\ncopie a assinatura e ganhe um bilhete com carinho.',
    value: c => c.found('MYUSEI'), desc: () => 'Encontrou o recado de quem fez o jogo' },
  { id: 's-wordle', group: 'Secretas', secret: true, icon: '😉', name: 'Jogo errado', goals: [1],
    hint: 'Antes de mim, um primo estrangeiro pintava quadradinhos de verde e amarelo;\nfez tanto sucesso lá fora que virou mania e modelo.\nO nome dele é "palavra" na língua dele, com um rabinho de duas letras:\nchame-me por ele e eu te corrijo com uma piscadela discreta.',
    value: c => c.found('WORDLE'), desc: () => 'Confundiu com o primo famoso de fora' },
  { id: 's-termo', group: 'Secretas', secret: true, icon: '🔁', name: 'Primo distante', goals: [1],
    hint: 'Sou palavra que quer dizer palavra; sou o ponto final de um prazo;\nalém do oceano, guardo o café quente sem atraso.\nCinco letras, e por aqui sou o primo mais conhecido da brincadeira:\ndiga meu nome e eu levo um susto de primeira.',
    value: c => c.found('TERMO'), desc: () => 'Confundiu com o primo brasileiro' },
  { id: 's-raio', group: 'Secretas', secret: true, icon: '⚡', name: 'Choque', goals: [1],
    hint: 'Esta não tem enigma, e o silêncio já é a pista:\nfoi febre de quem colecionava na infância, e quem viveu não esquece.\nSete letras que não posso dizer: quem sabe, sabe;\nescreva, e o céu da tela relampeja.',
    value: c => c.found('POKEMON'), desc: () => 'Fez chover raios na tela' },
  { id: 's-caos', group: 'Secretas', secret: true, icon: '🌀', name: 'Caótico', goals: [1],
    hint: 'Os gregos juravam que vim antes de tudo, quando nada tinha lugar;\nsou quarto de quem não arruma e trânsito na hora de voltar.\nTenho só quatro letras, mas desarrumo o alfabeto inteiro:\nescreva-me, e cada tecla foge do seu canteiro.',
    value: c => c.found('CAOS'), desc: () => 'Bagunçou o teclado inteiro' },
  { id: 's-glitch', group: 'Secretas', secret: true, icon: '📺', name: 'Defeito de fábrica', goals: [1],
    hint: 'Não sou erro grave, sou soluço de máquina: um pulo, um chiado,\numa cor no lugar errado e o quadro meio embaralhado.\nQuem joga lá fora me chama com seis letras e uma vogal só,\num i espremido entre consoantes, feito nó.',
    value: c => c.found('GLITCH'), desc: () => 'Fez o jogo dar defeito de propósito' },
  { id: 's-espelho', group: 'Secretas', secret: true, icon: '🪞', name: 'Do outro lado', goals: [1],
    hint: 'Faço o canhoto virar destro sem bisturi nem demora;\nna frente da ambulância, escrevem para mim, não para quem passa lá fora.\nSete letras, e tudo o que mostro está trocado de lado:\nescreva-me, e o tabuleiro inverte o itinerário.',
    value: c => c.found('ESPELHO'), desc: () => 'Virou o tabuleiro de trás para frente' },
  { id: 's-neblina', group: 'Secretas', secret: true, icon: '🌫️', name: 'Na névoa', goals: [1],
    hint: 'Sou nuvem sem diploma de altura, rebaixada ao rés do chão;\nCuritiba me recebe cedo, de casaco, e eu sumo com o quarteirão.\nTenho primas de nome mais curto e de nome mais chique;\nsou a de sete letras, e apago o que ficou para trás do clique.',
    value: c => c.found('NEBLINA'), desc: () => 'Jogou sem enxergar o passado' },
  { id: 's-neon', group: 'Secretas', secret: true, icon: '🌃', name: 'Luz de madrugada', goals: [1],
    hint: 'Moro no número dez de um prédio feito de colunas,\nnobre demais para dividir elétron com pessoa alguma.\nMas, preso num tubo de vidro, passo a madrugada acordado,\ncorando em cima da porta de quem vende pastel e salgado.',
    value: c => c.found('NEON'), desc: () => 'Acendeu o tema Neon' },
  { id: 's-sepia', group: 'Secretas', secret: true, icon: '📷', name: 'Foto antiga', goals: [1],
    hint: 'Molusco de dez braços, me defendo borrando o mar;\nemprestei meu nome a uma tinta e a um filtro de recordar.\nCinco letras, sem o acento que a gramática me daria:\nescreva, e o jogo envelhece cem anos num só dia.',
    value: c => c.found('SEPIA'), desc: () => 'Revelou o tema Sépia' },
  { id: 's-megacidade', group: 'Secretas', secret: true, icon: '🌆', name: 'Chuva de néon', goals: [1],
    hint: 'Alta tecnologia, vida baixa: chove luz sobre quem não tem nada.\nO gênero tem nome em inglês, de máquina e rebeldia misturada.\nNove letras: a primeira metade navega na rede,\na segunda grita de jaqueta e alfinete, encostada na parede.',
    value: c => c.found('CYBERPUNK'), desc: () => 'Entrou na Megacidade' },
  { id: 's-cassino', group: 'Secretas', secret: true, icon: '🎰', name: 'Noite de sorte', goals: [1],
    hint: 'Nasci na mesa de pôquer: só um par de valetes abria a rodada,\ne o pote crescia, crescia, enquanto ninguém levava nada.\nHoje moro atrás de três janelinhas e só grito se as três combinam:\nsou inglês e tenho sete letras, que as luzes todas iluminam.',
    value: c => c.found('JACKPOT'), desc: () => 'Entrou no Cassino' },
  { id: 's-distopia', group: 'Secretas', secret: true, icon: '📹', name: 'Cidadão monitorado', goals: [1],
    hint: 'Existe um nome para a ilha perfeita que não existe;\neu sou o avesso dela, a cidade vigiada, carimbada e triste.\nGuarde o lugar, que é grego, e troque só o começo\npelo prefixo de tudo o que funciona do avesso.',
    value: c => c.found('DISTOPIA'), desc: () => 'Passou pela inspeção da Distopia' },
  { id: 's-resistencia', group: 'Secretas', secret: true, icon: '✊', name: 'Muro pichado', goals: [1],
    hint: 'No latim, meu começo era livro e era livre ao mesmo tempo;\nno hino, abro as asas sobre nós e não peço consentimento.\nNove letras: quem me perde conta os dias na parede da cela;\nescreva, e o concreto vira muro de tinta, grito e janela.',
    value: c => c.found('LIBERDADE'), desc: () => 'Levantou a Resistência' },
  { id: 's-aureo', group: 'Secretas', secret: true, hidden: true, icon: '👀', name: 'Abre-alas', goals: [VOWEL_OPENER_GOAL],
    quip: 'Achou que eu não ia perceber?',
    value: c => c.abreAlas, desc: g => `Venceu ${g} partidas seguidas abrindo com uma palavra cheia de vogais` },
  { id: 's-detetive', group: 'Secretas', secret: true, icon: '🕵️', name: 'Detetive', goals: [Object.keys(SECRETS).length],
    hint: 'Não tenho palavra minha: sou feita de todas as demais.\nCada interrogação aqui é pista, e pista não se deixa para trás.\nQuando nenhuma sobrar acima de mim, chego de lupa na mão\npara fechar o caso com carimbo e conclusão.',
    value: c => Object.keys(SECRETS).filter(w => c.found(w)).length, desc: () => 'Encontrou todas as palavras secretas' },
];

/** Tudo de que as conquistas precisam, lido uma vez por verificação. */
function achievementContext() {
  return {
    stats: store.get('stats', {}),
    social: store.get('social', {}),
    won: parseCollection().filter(e => e.won).length,
    found: word => (secrets.found.includes(word) ? 1 : 0),
    abreAlas: store.get('abreAlas', {}).best || 0,
    corrida: raceTotals(),
  };
}

/** Nível alcançado (0 = nenhum) de uma conquista com o valor atual. */
const levelFor = (a, value) => a.goals.filter(g => value >= g).length;

/** Níveis guardados: {id: [nível, 'AAAA-MM-DD']} (o dia em que subiu para esse nível). */
function savedAchievements() {
  const saved = store.get('conquistas', {});
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
}
const savedLevel = (saved, id) => (Array.isArray(saved[id]) ? Number(saved[id][0]) || 0 : 0);

/**
 * Confere o que subiu de nível e guarda. Com "quiet", não avisa
 * (ao abrir o jogo, para quem já tinha feito antes de as conquistas existirem).
 * Nível nunca desce: se as estatísticas forem apagadas, a conquista fica.
 */
function checkAchievements(quiet = false) {
  const context = achievementContext(), saved = savedAchievements(), fresh = [];
  for (const a of ACHIEVEMENTS) {
    const level = levelFor(a, a.value(context));
    if (level > savedLevel(saved, a.id)) {
      saved[a.id] = [level, brasiliaDate()];
      fresh.push([a, level]);
    }
  }
  if (!fresh.length) return;
  store.set('conquistas', saved);
  syncPublicAchievements();
  if (quiet) return;
  // no máximo dois avisos; o resto vira "+N"
  fresh.slice(0, 2).forEach(([a, level], i) => setTimeout(() =>
    toast(`${a.quip ? `${a.quip} ` : ''}${a.icon} ${a.name}${a.goals.length > 1 ? ` · ${ACHIEVEMENT_TIERS[level - 1].name}` : ''}`, 2600), 400 + i * 2800));
  if (fresh.length > 2) setTimeout(() => toast(`+${fresh.length - 2} conquistas novas`, 2200), 6000);
}

/**
 * As conquistas mais perto do próximo nível, da mais perto para a mais longe (a fração já feita e,
 * no empate, o que falta). As secretas e as ocultas ficam de fora: nunca entregam um segredo. Só
 * entram as que já começaram (valor acima de zero).
 * @param {number} [limit] quantas no máximo
 * @returns {Array<{a: object, icon: string, name: string, level: number, value: number, goal: number, ratio: number}>}
 */
function nearAchievements(limit = Infinity) {
  const context = achievementContext(), saved = savedAchievements(), list = [];
  for (const a of ACHIEVEMENTS) {
    if (a.secret || a.hidden) continue;
    const level = savedLevel(saved, a.id);
    if (level >= a.goals.length) continue;
    const goal = a.goals[level], value = Math.min(a.value(context), goal);
    if (value <= 0 || value >= goal) continue;
    list.push({ a, icon: a.icon, name: a.name, level, value, goal, ratio: value / goal });
  }
  return list.sort((x, y) => y.ratio - x.ratio || (x.goal - x.value) - (y.goal - y.value)).slice(0, limit);
}

/**
 * A conquista mais perto do próximo nível, para o fim da partida e o menu ☰ ("Próxima conquista:
 * Constância, 1/3"). Devolve null quando não há nenhuma.
 * @returns {{icon: string, name: string, value: number, goal: number} | null}
 */
const nextAchievement = () => nearAchievements(1)[0] || null;

/* ---------- no cartão do jogador (o que os outros veem) ---------- */

const PUBLIC_ACHIEVEMENTS = 3;
let publicSyncTimer = null;

/**
 * O que aparece no cartão: as 3 de nível mais alto e o total de níveis.
 * As secretas ficam de fora, para o cartão não entregar os segredos.
 */
function publicAchievements() {
  const saved = savedAchievements(), open = ACHIEVEMENTS.filter(a => !a.secret);
  const order = id => open.findIndex(a => a.id === id);
  const list = open.filter(a => savedLevel(saved, a.id)).map(a => [a.id, savedLevel(saved, a.id)])
    .sort((x, y) => y[1] - x[1] || order(x[0]) - order(y[0])).slice(0, PUBLIC_ACHIEVEMENTS);
  return { t: open.reduce((total, a) => total + savedLevel(saved, a.id), 0), l: list };
}

/** Manda para o servidor (só com conta, só se mudou, e espera um pouco para juntar mudanças). */
function syncPublicAchievements() {
  if (typeof signedIn !== 'function' || !signedIn() || !account) return;
  const data = publicAchievements(), stamp = `${account.id}:${JSON.stringify(data)}`;
  if (stamp === store.get('conqPub', '')) return;
  clearTimeout(publicSyncTimer);
  publicSyncTimer = setTimeout(async () => {
    try {
      const r = await rpc('mostrar_conquistas', { dados: data });
      if (r && r.ok) store.set('conqPub', stamp);
    } catch (e) { /* sem internet: tenta de novo na próxima conquista ou ao entrar */ }
  }, 1500);
}

/** Seção "Conquistas" do cartão de outro jogador (painel): as 3 de nível mais alto, com o nível. */
function cardAchievementsHtml(data) {
  if (!data || !Array.isArray(data.l) || !data.l.length) return '';
  const rows = data.l.map(([id, level]) => {
    const a = ACHIEVEMENTS.find(x => x.id === id && !x.secret);
    if (!a) return '';
    const reached = Math.min(Math.max(Number(level) || 1, 1), a.goals.length);
    return panelRow({ emoji: a.icon, title: escapeHtml(a.name), sub: a.goals.length > 1 ? '' : 'Conquistada',
      end: a.goals.length > 1 ? achievementLevelHtml(a, reached) : '' });
  }).join('');
  if (!rows) return '';
  const total = Number(data.t) || 0;
  return panelSection(`Conquistas · ${total} ${total === 1 ? 'nível' : 'níveis'}`, rows, 'conquistas');
}

/** Junta as conquistas do aparelho e da nuvem: fica o nível maior (e a data dele). */
function mergeAchievements(a = {}, b = {}) {
  const merged = { ...(b || {}) };
  for (const [id, entry] of Object.entries(a || {})) {
    if (!Array.isArray(entry)) continue;
    const other = merged[id];
    if (!Array.isArray(other) || entry[0] > other[0] || (entry[0] === other[0] && entry[1] < other[1])) merged[id] = entry;
  }
  return merged;
}

/** Cor e nome de um nível (1 = Bronze). */
const tierOf = level => ACHIEVEMENT_TIERS[Math.min(Math.max(level, 1), ACHIEVEMENT_TIERS.length) - 1];

/**
 * Nível alcançado, no fim da linha: um ponto por nível (os alcançados na cor de cada um) e o nome
 * do nível atual. Os pontos são enfeite; o nome e o rótulo dizem o nível ao leitor de tela.
 */
function achievementLevelHtml(a, level) {
  const tier = tierOf(level);
  const dots = a.goals.map((g, i) => (i < level ? `<b style="--ponto:${tierOf(i + 1).color}"></b>` : '<b></b>')).join('');
  return `<span class="ach-nivel" style="--tier:${tier.color}"><span class="ach-pontos" aria-hidden="true">${dots}</span>`
    + `<small class="ach-tier">${tier.name}<span class="u-sr-h">, nível ${level} de ${a.goals.length}</span></small></span>`;
}

/** Enigma de uma secreta em HTML: um verso por linha (o verso que quebra continua recuado). */
const riddleHtml = text => text.split('\n').map(line => `<span class="ach-verso">${escapeHtml(line)}</span>`).join('');

/**
 * Linha de uma secreta com enigma: abre e fecha no lugar (<details>, como "Créditos e licenças"), sem
 * sair da aba. Fechada, é a linha de sempre com a seta; aberta, mostra o enigma e, depois de
 * descoberta, "Resolvido!" junto dele. O leitor de tela ouve o estado (aberto ou fechado) pelo <summary>.
 * @param {object} row  mesmos campos de panelRow (textos já escapados) mais o enigma (`hint`) e `solved`
 */
function riddleRow({ emoji, title, sub, extra = '', end = '', tone = '', cls = '', hint, solved }) {
  const toneAttr = tone ? ` data-tone="${tone}"` : '';
  return `<details class="pn-det ach-enigma${solved ? ' ach-resolvida' : ''}">`
    + `<summary class="pn-linha pn-toque${cls ? ` ${cls}` : ''}"><i class="pn-ic pn-emoji"${toneAttr} aria-hidden="true">${emoji}</i>`
    + `<span class="pn-tx"><b>${title}</b><small>${sub}</small>${extra}</span>`
    + `<span class="pn-fim">${end}${svgIcon(CHEVRON_DOWN, 'pn-seta')}</span></summary>`
    + `<p class="note ach-enigma-tx">${solved ? '<strong class="ach-resolvido">Resolvido!</strong>' : ''}${riddleHtml(hint)}</p></details>`;
}

/** Quantas conquistas aparecem em "Quase lá". */
const NEAR_SHOWN = 3;

/**
 * Corpo da aba Conquistas: resumo, "Quase lá" (as mais perto do próximo nível, com barra),
 * "Conquistadas" (com o nível) e "Ainda não". Cada conquista aparece uma vez só. As secretas
 * aparecem como "???", com o enigma numa linha que se abre, até sair; as ocultas (Abre-alas) nem isso.
 */
function achievementsHtml() {
  const context = achievementContext(), saved = savedAchievements();
  const shown = ACHIEVEMENTS.filter(a => !a.hidden || savedLevel(saved, a.id));   // as ocultas só depois de conquistadas
  const levelOf = a => savedLevel(saved, a.id);
  const levels = shown.reduce((t, a) => t + a.goals.length, 0);
  const reached = shown.reduce((t, a) => t + levelOf(a), 0);
  const got = shown.filter(levelOf);
  const near = nearAchievements(NEAR_SHOWN), nearIds = near.map(n => n.a.id);
  const progressText = a => {          // "10/50 · nível 2 de 6" rumo ao próximo nível
    const level = levelOf(a), next = a.goals[level], value = Math.min(a.value(context), next);
    return `${value}/${next}${a.goals.length > 1 ? ` · nível ${level + 1} de ${a.goals.length}` : ''}`;
  };
  const quip = a => (a.quip ? `<small class="ach-quip">“${escapeHtml(a.quip)}”</small>` : '');
  const nearRow = ({ a, level, value, goal }) => panelRow({
    emoji: a.icon, title: escapeHtml(a.name), sub: escapeHtml(a.desc(goal)), tone: 'ok',
    extra: `${panelProgress(value, goal, escapeHtml(a.name))}<small class="ach-n">${progressText(a)}</small>`,
    end: level && a.goals.length > 1 ? achievementLevelHtml(a, level) : '',
  });
  const gotRow = a => {
    const level = levelOf(a), maxed = level >= a.goals.length;
    const when = shortDate(saved[a.id][1] + 'T12:00:00-03:00');
    const row = {
      emoji: a.icon, title: escapeHtml(a.name), tone: 'ok', sub: `${escapeHtml(a.desc(a.goals[level - 1]))} · ${when}`,
      extra: quip(a) + (maxed ? '' : `<small class="ach-n">${progressText(a)}</small>`),
      end: a.goals.length > 1 ? achievementLevelHtml(a, level) : '',
    };
    if (a.secret && a.hint) return riddleRow({ ...row, extra: `${row.extra}<small class="ach-n">Enigma resolvido</small>`, hint: a.hint, solved: true });
    return panelRow(row);
  };
  const notYetRow = a => {
    if (a.secret && a.hint) {
      return riddleRow({ emoji: '❔', title: '???', cls: 'pn-mudo ach-secreta', sub: 'Conquista secreta · toque para ver o enigma', hint: a.hint });
    }
    if (a.secret) return panelRow({ emoji: '❔', title: '???', cls: 'pn-mudo ach-secreta', sub: 'Conquista secreta' });
    const value = Math.min(a.value(context), a.goals[0]);
    return panelRow({ emoji: a.icon, title: escapeHtml(a.name), sub: escapeHtml(a.desc(a.goals[0])), cls: 'pn-mudo',
      extra: value > 0 ? `<small class="ach-n">${progressText(a)}</small>` : '' });
  };
  const gotList = got.filter(a => !nearIds.includes(a.id));
  const notYet = shown.filter(a => !levelOf(a) && !nearIds.includes(a.id)).sort((x, y) => Number(!!x.secret) - Number(!!y.secret));
  const summary = `<div class="pn-cartao ach-resumo">${panelStats([
    [`${got.length}<small> de ${shown.length}</small>`, got.length === 1 ? 'conquistada' : 'conquistadas'],
    [`${reached}<small> de ${levels}</small>`, 'níveis'],
  ])}</div>${got.length ? '' : '<p class="note ach-comeco">Cada partida conta: a primeira conquista chega rápido.</p>'}`;
  return summary
    + (near.length ? panelSection('Quase lá', near.map(nearRow), 'quase') : '')
    + (gotList.length ? panelSection('Conquistadas', gotList.map(gotRow), 'conquistadas') : '')
    + (notYet.length ? panelSection('Ainda não', notYet.map(notYetRow), 'ainda') : '')
    + '<p class="note ach-pe">Ficam guardadas junto do seu progresso, e um nível conquistado não se perde. Com conta, as 3 de nível mais alto aparecem no seu cartão no ranking (as secretas, não).</p>';
}
