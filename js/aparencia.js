/**
 * Letrada — configurações, acessibilidade e aparência: temas (SKINS), efeitos dos
 * temas baixados sob demanda (THEME_FX), temas da época, prévia de tema, estilos de
 * animação e sons.
 *
 * Depende de: tela.js, janelas.js.
 */

/* =====================================================================
   CONFIGURAÇÕES, TEMA E ACESSIBILIDADE
   ===================================================================== */

/** Aplica o tema escolhido no jogo. Usa um atributo próprio (data-mode) que vence o do visualizador. */
/* =====================================================================
   APARÊNCIA: tema visual, estilo de animação e sons
   ===================================================================== */

/*
 * Temas. `dark: true`: tema que nasceu escuro (a ideia dele é a noite, como Neon, Terminal e
 * Ano Novo) fica sempre escuro, mesmo com o aparelho ou o jogo no modo claro. Os outros seguem
 * o modo escolhido. Todo tema precisa de `mark`: a cor que o identifica no selo do placar online
 * (o teste de qualidade falha se faltar). `sample` são as cores da prévia: certo, outra posição, fora, fundo.
 */
const SKINS = [
  { id: 'papel', name: 'Papel e tinta', mark: '#2a2620', desc: 'Creme e nanquim, letras como peças', sample: ['#3a8452', '#cf9a2e', '#7e7569', '#faf6ee'], fx: 'papel' },
  { id: 'classico', name: 'Clássico', mark: '#787c7e', desc: 'O visual original, limpo e neutro', sample: ['#28855a', '#d6a020', '#787c7e', '#ffffff'] },
  { id: 'terminal', name: 'Terminal', mark: '#1fbf55', desc: 'Fósforo verde e letras caindo', sample: ['#1fbf55', '#d9a514', '#1b2a1f', '#020604'], fx: 'terminal', dark: true, fonts: ['JetBrains Mono'] },
  // exclusivas: liberadas por insígnias (o dono escolhe no painel qual insígnia libera qual)
  { id: 'dourado', name: 'Dourado', mark: '#c9930f', desc: 'Salão de gala: folhas de ouro, luz e medalhão', sample: ['#3c844c', '#d4a017', '#81755c', '#fbf4e2'], exclusive: true, badge: 'Apoiador', fx: 'dourado' },
  { id: 'aurora', name: 'Aurora', mark: '#7f6fd0', desc: 'Aurora boreal ondulando no céu, lilás e verde-água', sample: ['#2b8373', '#d39a2c', '#7a728c', '#f6f4fb'], exclusive: true, badge: 'Testador', fx: 'aurora' },
  { id: 'prancheta', name: 'Prancheta', mark: '#1b6fa8', desc: 'Mesa de projeto: réguas, linhas-guia e notas a lápis', sample: ['#28855f', '#d4a32a', '#68788a', '#eef5fb'], exclusive: true, badge: 'Beta tester', fx: 'prancheta' },
  // hidden: só aparece na lista para quem tem (a equipe e o dono); para os outros, nem bloqueado
  { id: 'equipe', name: 'Equipe', mark: '#1f3a6e', desc: 'Azul-marinho e prata, com escudo e radar', sample: ['#2d8466', '#d1a02a', '#6c768b', '#eef2f8'], exclusive: true, hidden: true, fx: 'equipe' },
  { id: 'realeza', name: 'Realeza', mark: '#7a1f3d', desc: 'Vinho e ouro, coroa e arabescos, só do dono', sample: ['#3a8456', '#d9a521', '#8a6f78', '#f7efe9'], exclusive: true, hidden: true, fx: 'realeza' },
  // secretas: liberadas por palavra secreta (efeitos.js); só aparecem na lista depois
  // datas comemorativas: animados (com versão parada para "Reduzir animações"), liberados por insígnia
  { id: 'natal', name: 'Natal', mark: '#c0392b', desc: 'Neve caindo, pisca-pisca e verde de pinheiro', sample: ['#2f7d4f', '#d9a426', '#7a766d', '#fbf6ee'], exclusive: true, badge: 'Natal', fx: 'natal', event: '2026-12-24' },
  // comemorativo liberado para todos (sem insígnia), no grupo das datas comemorativas
  { id: 'fim-6x1', name: 'Fim da 6x1', mark: '#e8804f', desc: 'A escala 5x2, desde 16/12/2026: um amanhecer de sábado de folga', sample: ['#29855c', '#e0a32a', '#7d737d', '#fff7ef'], fx: 'fim-6x1', event: '2026-12-16' },
  { id: 'carnaval-2027', name: 'Carnaval 2027', mark: '#c2177d', desc: 'Serpentinas, confete e brilho de lantejoula', sample: ['#128571', '#e0a314', '#7d7286', '#fbf5ff'], exclusive: true, badge: 'Carnaval 2027', fx: 'carnaval-2027', event: '2027-02-06' },
  { id: 'pascoa-2027', name: 'Páscoa 2027', mark: '#a8577a', desc: 'Tons pastel, ovos pintados e florzinhas', sample: ['#408361', '#d9a23a', '#7d746b', '#fdf8f1'], exclusive: true, badge: 'Páscoa 2027', fx: 'pascoa-2027', event: '2027-03-26' },
  { id: 'maes-2027', name: 'Dia das Mães 2027', mark: '#c2577a', desc: 'Pétalas caindo e um obrigado escrito à mão', sample: ['#3a8364', '#d79a2e', '#807276', '#fff6f7'], exclusive: true, badge: 'Dia das Mães 2027', fx: 'maes-2027', event: '2027-05-08' },
  { id: 'namorados-2027', name: 'Dia dos Namorados 2027', mark: '#c42b52', desc: 'Corações de luz subindo', sample: ['#2c8563', '#d69a26', '#857179', '#fff5f6'], exclusive: true, badge: 'Dia dos Namorados 2027', fx: 'namorados-2027', event: '2027-06-12' },
  { id: 'junina-2027', name: 'Festa Junina 2027', mark: '#e76f2e', desc: 'Bandeirinhas e fogueira numa noite de arraial', sample: ['#3fa56a', '#e8a63a', '#4a3f4c', '#141019'], exclusive: true, badge: 'Festa Junina 2027', fx: 'junina-2027', event: '2027-06-23', dark: true },
  { id: 'pais-2027', name: 'Dia dos Pais 2027', mark: '#2a6f97', desc: 'Pipas no céu com a rabiola balançando', sample: ['#2c8560', '#d39b28', '#6d7783', '#f5f8fb'], exclusive: true, badge: 'Dia dos Pais 2027', fx: 'pais-2027', event: '2027-08-07' },
  { id: 'independencia-2027', name: 'Independência 2027', mark: '#1f8a52', desc: 'Fitas verde e amarela e estrelas', sample: ['#1e8750', '#d7a61f', '#6c7970', '#f6faf5'], exclusive: true, badge: 'Independência 2027', fx: 'independencia-2027', event: '2027-09-07' },
  { id: 'criancas-2027', name: 'Dia das Crianças 2027', mark: '#ff6b6b', desc: 'Bolhas de sabão e aviõezinhos de papel', sample: ['#1c8566', '#e09f1a', '#6d7785', '#f4fbff'], exclusive: true, badge: 'Dia das Crianças 2027', fx: 'criancas-2027', event: '2027-10-12' },
  { id: 'natal-2027', name: 'Natal 2027', mark: '#b3261e', desc: 'Bolas penduradas, luzinhas e a estrela guia', sample: ['#1f6f4a', '#d4a12a', '#847367', '#fdf7ef'], exclusive: true, badge: 'Natal 2027', fx: 'natal-2027', event: '2027-12-24' },
  { id: 'anonovo-2028', name: 'Ano Novo 2028', mark: '#c9a227', desc: 'Espumante, confete prata e o 2028 em dourado', sample: ['#2fa684', '#e2b93f', '#3d3a44', '#0e0d12'], exclusive: true, badge: 'Ano Novo 2028', fx: 'anonovo-2028', event: '2027-12-31', dark: true },
  { id: 'anonovo', name: 'Ano Novo', mark: '#c9a227', desc: 'Noite de festa com fogos e brilho dourado', sample: ['#1f9e86', '#e0b528', '#6f7892', '#0f1630'], exclusive: true, badge: 'Ano Novo', fx: 'anonovo', dark: true, event: '2026-12-31' },
  { id: 'neon', name: 'Neon', mark: '#ff2fa3', desc: 'Letreiro de madrugada, rosa e ciano', sample: ['#19d3c5', '#ffb21a', '#4a3f6b', '#120d22'], exclusive: true, hidden: true, secret: true, fx: 'neon', dark: true },
  { id: 'sepia', name: 'Sépia', mark: '#7a5230', desc: 'Fotografia antiga, tons de café com leite', sample: ['#667e37', '#c08a2e', '#7d756d', '#f1e6d2'], exclusive: true, hidden: true, secret: true, fx: 'sepia' },
  { id: 'megacidade', name: 'Megacidade', mark: '#f5e400', desc: 'Chuva sobre prédios sem fim, letreiros que falham e teclas de vidro', sample: ['#2ee86f', '#f5e400', '#2a3350', '#070a14'], exclusive: true, hidden: true, secret: true, fx: 'megacidade', dark: true },
  { id: 'cassino', name: 'Cassino', mark: '#e0263a', desc: 'Salão de Las Vegas: roleta de letras, néon e jogos que sorteiam bônus nas dicas', sample: ['#1fae62', '#f2b632', '#4a3a40', '#16060c'], exclusive: true, hidden: true, secret: true, fx: 'cassino', dark: true },
  { id: 'resistencia', name: 'Resistência', mark: '#e0452b', desc: 'O mesmo concreto, pichado: cartazes, câmeras quebradas e carimbos de liberdade', sample: ['#4fae6a', '#f0b429', '#423a37', '#151314'], exclusive: true, hidden: true, secret: true, fx: 'resistencia', dark: true },
  { id: 'distopia', name: 'Distopia', mark: '#d08a2a', desc: 'Concreto, câmeras de vigilância e carimbos oficiais', sample: ['#7f9c55', '#d08a2a', '#403d39', '#141516'], exclusive: true, hidden: true, secret: true, fx: 'distopia', dark: true },
];
/** Aparências exclusivas que a conta liberou (guardado no aparelho para abrir já certo). */
const unlockedLooks = () => store.get('looks', []);

/* ---------- aparências criadas no painel ---------- */

const CUSTOM_COLOR_KEYS = ['bg', 'ink', 'mute', 'line', 'surf', 'key', 'ok', 'mid', 'no', 'face'];

/**
 * Junta à lista de temas as aparências criadas no painel (vêm do servidor; a última lista
 * fica guardada para funcionar sem internet). Todas são exclusivas: liberadas por insígnia.
 */
function setCustomLooks(list) {
  const valid = (Array.isArray(list) ? list : []).filter(a => /^[a-z][a-z0-9-]{2,23}$/.test(a.id || '')
    && !SKINS.some(s => s.id === a.id && !s.custom)
    && CUSTOM_COLOR_KEYS.every(k => isHexColor(a.claro && a.claro[k]) && isHexColor(a.escuro && a.escuro[k])));
  for (let i = SKINS.length - 1; i >= 0; i--) if (SKINS[i].custom) SKINS.splice(i, 1);
  valid.forEach(a => SKINS.push({
    id: a.id, name: String(a.nome || a.id).slice(0, 24), desc: String(a.descricao || 'Aparência especial').slice(0, 80),
    mark: safeColor(a.marca), sample: [a.claro.ok, a.claro.mid, a.claro.no, a.claro.bg], exclusive: true, custom: true,
    colors: { claro: a.claro, escuro: a.escuro },
  }));
  store.set('customLooks', valid);
}

/** Luminância relativa (WCAG) de uma cor #rrggbb ou #rgb. */
function hexLuminance(hex) {
  const h = hex.slice(1).length === 3 ? [...hex.slice(1)].map(c => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map(i => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Letra legível sobre uma cor de fundo: branco ou a letra escura, a que tiver mais contraste. */
function readableOn(hex) {
  const lum = hexLuminance(safeColor(hex));
  const dark = '#1d1a14';
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / (hexLuminance(dark) + 0.05) ? '#ffffff' : dark;
}

/** Letra sobre cada estado nas aparências do painel (o painel só escolhe as cores de fundo). */
const CUSTOM_ON_KEYS = { 'on-ok': 'ok', 'on-mid': 'mid', 'on-no': 'no' };

/** Liga (ou desliga, com null) as cores de uma aparência do painel, como variáveis do CSS. */
function applyCustomColors(skin) {
  const style = document.documentElement.style;
  CUSTOM_COLOR_KEYS.forEach(k => {
    if (skin) style.setProperty('--' + k, `light-dark(${safeColor(skin.colors.claro[k])}, ${safeColor(skin.colors.escuro[k])})`);
    else style.removeProperty('--' + k);
  });
  Object.entries(CUSTOM_ON_KEYS).forEach(([k, base]) => {
    if (skin) style.setProperty('--' + k, `light-dark(${readableOn(skin.colors.claro[base])}, ${readableOn(skin.colors.escuro[base])})`);
    else style.removeProperty('--' + k);
  });
}

/** O tema que esta pessoa está usando (só um que ela tem de verdade). */
const myLook = () => { const id = currentSkin(); return lookAvailable(id) ? id : 'papel'; };

/* ---------- temas da época (ligados para todos nas datas comemorativas) ---------- */

/**
 * Nestas datas (horário de Brasília), o tema da festa liga sozinho para todo mundo, mesmo sem a
 * insígnia. Quem escolher outro tema durante a festa fica com a escolha até a próxima festa.
 * Passada a data, volta o tema de antes (quem ganhou a insígnia pode continuar usando).
 * As datas batem com as das insígnias Natal e Ano Novo no servidor.
 */
/*
 * Temas de data: cada ano tem os seus (Natal 2026 ≠ Natal 2027), ligados para todos nos dias
 * da festa (as mesmas datas da insígnia automática no servidor: privado.insignias.entrega_de/ate).
 * Datas no horário de Brasília. Para um ano novo: tema em SKINS (com `event`), cores em
 * css/datas.css, cenário em js/temas + css/temas, linha aqui e a insígnia em supabase/estrutura.sql.
 */
const SEASONAL_SKINS = [
  { id: 'natal', name: 'Natal', icon: '🎄', from: '2026-12-24', to: '2026-12-25' },
  { id: 'anonovo', name: 'Ano Novo', icon: '🎆', from: '2026-12-31', to: '2027-01-01' },
  { id: 'carnaval-2027', name: 'Carnaval 2027', icon: '🎭', from: '2027-02-06', to: '2027-02-09' },
  { id: 'pascoa-2027', name: 'Páscoa 2027', icon: '🥚', from: '2027-03-26', to: '2027-03-28' },
  { id: 'maes-2027', name: 'Dia das Mães 2027', icon: '💐', from: '2027-05-08', to: '2027-05-09' },
  { id: 'namorados-2027', name: 'Dia dos Namorados 2027', icon: '💌', from: '2027-06-12', to: '2027-06-12' },
  { id: 'junina-2027', name: 'Festa Junina 2027', icon: '🔥', from: '2027-06-23', to: '2027-06-24' },
  { id: 'pais-2027', name: 'Dia dos Pais 2027', icon: '🪁', from: '2027-08-07', to: '2027-08-08' },
  { id: 'independencia-2027', name: 'Independência 2027', icon: '🇧🇷', from: '2027-09-07', to: '2027-09-07' },
  { id: 'criancas-2027', name: 'Dia das Crianças 2027', icon: '🫧', from: '2027-10-12', to: '2027-10-12' },
  { id: 'natal-2027', name: 'Natal 2027', icon: '🌟', from: '2027-12-24', to: '2027-12-25' },
  { id: 'anonovo-2028', name: 'Ano Novo 2028', icon: '🥂', from: '2027-12-31', to: '2028-01-01' },
];

/** O tema da época de hoje (com `key`, usada para lembrar se a pessoa preferiu outro), ou null. */
function seasonalSkin() {
  const today = brasiliaDate();
  const s = SEASONAL_SKINS.find(x => today >= x.from && today <= x.to);
  return s ? { ...s, key: `${s.id}-${s.from.slice(0, 4)}` } : null;
}

/** O tema que vale agora: o da época (se a pessoa não escolheu outro nesta festa) ou o escolhido. */
function currentSkin() {
  const season = seasonalSkin();
  if (season && store.get('seasonOff', '') !== season.key) return season.id;
  return store.get('skin', 'papel');
}
/** Guarda a escolha de um tema. Numa festa, a escolha da pessoa vence o tema da data até a próxima. */
function chooseLook(id) {
  const season = seasonalSkin();
  if (season) store.set('seasonOff', id === season.id ? '' : season.key);
  if (!season || id !== season.id) store.set('skin', id);
}

/** A escolha de tema como está guardada agora (para "Desfazer"). */
const saveLookChoice = () => ({
  skin: store.get('skin'),
  seasonOff: store.get('seasonOff'),
  online: isOnline() && game.coop.looks ? game.coop.looks[myIndex] : undefined,
});

/** Devolve a escolha guardada por saveLookChoice (o que não existia volta a não existir). */
function restoreLookChoice(choice) {
  ['skin', 'seasonOff'].forEach(key => (choice[key] === undefined ? store.del(key) : store.set(key, choice[key])));
}

/** No online, a tela segue o tema de quem está na vez: atualiza o meu nesta partida, neste aparelho. */
function setMyOnlineLook(id) {
  if (id && isOnline() && game.coop.looks) game.coop.looks[myIndex] = id;
}

/** Tema vindo do outro aparelho: só se este jogo conhecer (versão mais antiga = visual neutro, sem nada). */
const knownLook = id => (SKINS.some(s => s.id === id) ? id : null);

/** Tema de um jogador no online (null fora do online ou se esta versão não conhece o tema). */
function onlineLook(i) {
  const id = game && game.coop && game.coop.type === 'online' && game.coop.looks ? knownLook(game.coop.looks[i]) : null;
  return (id && SKINS.find(s => s.id === id)) || null;
}

/** Tema raro: de insígnia, secreto ou de data. Ganha selo e moldura especiais no online. */
const rareLook = skin => Boolean(skin && (skin.exclusive || skin.secret || skin.hidden));

/**
 * Selo com o tema de um jogador no online: bolinha com as cores do tema e o nome.
 * Mostra quem é quem sem mudar as cores do tabuleiro e do teclado de ninguém.
 */
function lookChipHtml(i) {
  const skin = onlineLook(i);
  if (!skin) return '';
  return `<span class="lk${rareLook(skin) ? ' rare' : ''}" data-look="${skin.id}" style="--lkc:${safeColor(skin.mark)};--lkb:${safeColor(skin.sample[3])}" title="Tema ${escapeHtml(skin.name)}"><i></i><span>${escapeHtml(skin.name)}</span></span>`;
}

/**
 * Moldura do cartão de um jogador no placar online, com a cor e um detalhe do tema dele
 * (estilos pequenos em css/extras.css: o outro aparelho não precisa baixar o tema).
 * Na primeira vez que o placar de uma sala aparece, os cartões entram com o efeito do tema.
 */
let lookIntroRoom = null;
function lookFrameAttrs(i) {
  const skin = onlineLook(i);
  if (!skin) return { cls: '', attrs: '' };
  const intro = lookIntroRoom === lookRoom();
  return {
    cls: ` framed${rareLook(skin) ? ' rare' : ''}${intro ? ' intro' : ''}`,
    attrs: ` data-look="${skin.id}" style="--lkc:${safeColor(skin.mark)};--lkb:${safeColor(skin.sample[3])}"`,
  };
}
const lookRoom = () => (game.coop && (game.coop.room || roomCode)) || '';
/** Marca a sala atual para a entrada com efeito (uma vez por sala). Diz se a entrada está acontecendo. */
function queueLookIntro() {
  const room = lookRoom();
  if (!game.coop || game.coop.type !== 'online' || !room || lookIntroRoom === `done:${room}`) return false;
  if (lookIntroRoom === room) return true;
  lookIntroRoom = room;
  setTimeout(() => { if (lookIntroRoom === room) lookIntroRoom = `done:${room}`; }, 1600);
  return true;
}

/** A pessoa pode usar este visual? (os exclusivos dependem de insígnia) */
const lookAvailable = id => {
  const s = SKINS.find(x => x.id === id);
  const season = seasonalSkin();
  return !!s && (!s.exclusive || unlockedLooks().includes(id) || (s.secret && secrets.unlocked.includes(id)) || (season && season.id === id));
};
const ANIMS = [
  { id: 'padrao', name: 'Padrão', desc: 'Rápida e discreta' },
  { id: 'maquina', name: 'Máquina de escrever', desc: 'O tipo bate no papel e o carro volta', fonts: ['Special Elite'] },
  { id: 'mecanico', name: 'Teclado mecânico', desc: 'As casas afundam como teclas' },
  { id: 'caligrafia', name: 'Caligrafia', desc: 'Escrita à mão e marca-texto', fonts: ['Caveat'] },
];
let soundOn = store.get('sound', true);
/**
 * Efeitos dos temas animados. Cada um mora em js/temas/<id>.js e css/temas/<id>.css
 * e só é baixado quando alguém usa o tema: tema novo (eventos do ano, insígnias)
 * não pesa para quem não usa. O arquivo do tema se registra aqui:
 *   THEME_FX.<id> = { start(layer) { ...; return stop }, sound, moment, stamp }
 * "layer" é a camada de cenário atrás do jogo; "stop" (opcional) desliga o que ficou rodando.
 * Opcionais, valem só enquanto o tema está na tela (shownThemeFx):
 *   sound(kind, kit)      sons próprios ('key', 'erase', 'enter', 'error', 'win'); devolver false
 *                         usa o som comum. kit = { ctx, t, tone, noise } (veja playSound)
 *   words                 { PALAVRA: fn }: eventos de cenário ao digitar a palavra (themeWord)
 *   moment(name)          reação a um momento da partida: 'erro' (palpite recusado), 'palpite' (palpite
 *                         revelado), 'vitoria', 'derrota'
 *   celebrate(row)        comemoração própria, no lugar do confete (celebrateWin); row = linha certa
 *   beforeEnd(next)       fim da partida, antes do resultado: devolver true quando o tema mostra algo
 *                         antes (o interrogatório da Distopia) e chama next() depois
 *   hint(kind)            uma dica foi pedida ('letter', 'elim', 'ctx') e vai funcionar: devolver true quando o
 *                         tema assume a cobrança (chargeHint) e a entrega dela (os jogos do Cassino)
 *   stamp(tries, rows)    carimbo próprio da vitória: { cls, html } (showStamp, em tela.js)
 * Regra: todo tema animado tem versão parada e bonita para "Reduzir animações" (motionReduced, em animacoes.js).
 */
const THEME_FX = {};
const themeFxFiles = {};
let themeFxStop = null;

/** Baixa (uma vez) o estilo e o código do efeito de um tema. */
function loadThemeFx(id) {
  if (!themeFxFiles[id]) {
    const file = (tag, attrs) => new Promise((resolve, reject) => {
      const el = Object.assign(document.createElement(tag), attrs, { onload: resolve, onerror: reject });
      document.head.append(el);
    });
    // tema de festa: a base comum (festa.js) vem antes, porque o arquivo do tema já a usa
    const base = SKINS.some(s => s.id === id && s.event) ? loadThemeFx('festa') : Promise.resolve();
    themeFxFiles[id] = base.then(() => Promise.all([
      file('link', { rel: 'stylesheet', href: `css/temas/${id}.css` }),
      file('script', { src: `js/temas/${id}.js` }),
    ])).catch(err => { delete themeFxFiles[id]; throw err; });   // sem internet: tenta de novo na próxima vez
  }
  return themeFxFiles[id];
}

/** Efeito (já baixado) do tema cujo cenário está na tela agora, ou null. */
function shownThemeFx() {
  const layer = document.querySelector('.skin-decor:not(.decor-out)');
  return (layer && THEME_FX[layer.dataset.kind]) || null;
}

/** Avisa o tema da tela de um momento da partida ('erro', 'palpite', 'vitoria', 'derrota'), se ele reage a isso. */
function themeMoment(name) {
  const fx = shownThemeFx();
  if (!fx || !fx.moment) return;
  try { fx.moment(name); } catch (e) { /* enfeite: nunca atrapalha a partida */ }
}

/** O tema da tela assume esta dica? (só uma que funcionaria: hintWouldWork, em recompensa.js) */
function themeHint(kind) {
  const fx = shownThemeFx();
  return !!(fx && fx.hint && hintWouldWork(kind) && fx.hint(kind));
}

/** Alguma palavra aceita nesta partida começa assim? */
function canStartWord(prefix) {
  const fits = word => word.length === game.L && word.startsWith(prefix);
  if (game.src !== 'classic') return WORD_SOURCES[game.src].items.some(item => fits(item.n));
  return [fullDictionary && loadedLengths.has(game.L) ? fullDictionary : FALLBACK_ACCEPTED].some(list => [...list].some(fits));
}

/**
 * Palavra que o tema da tela reconhece (THEME_FX.<id>.words), digitada no começo da linha (a que
 * não cabe na linha vale pelas últimas letras). É só efeito de cenário: como nos outros segredos,
 * a linha é limpa sem gastar tentativa, a não ser que ainda possa virar uma palavra da partida.
 */
function themeWord(typed) {
  const fx = shownThemeFx();
  if (!fx || !fx.words) return;
  const row = currentCells().join('').trimEnd();
  const word = Object.keys(fx.words).find(w => typed.endsWith(w) && (row === w || w.length > game.L));
  if (!word) return;
  try { fx.words[word](); } catch (e) { /* enfeite: nunca atrapalha a partida */ }
  if (canStartWord(row)) return;
  setCurrentCells(Array(game.L).fill(' '));
  game.pos = 0;
  afterRowEdit();
}

/**
 * Fim da partida: o tema da tela pode mostrar algo antes do resultado (THEME_FX.<id>.beforeEnd).
 * @param {Function} next abre o resultado
 */
function themeBeforeEnd(next) {
  const fx = shownThemeFx();
  try {
    if (fx && fx.beforeEnd && fx.beforeEnd(next)) return;
  } catch (e) { /* enfeite: nunca atrapalha a partida */ }
  next();
}

/** Visual do jogo: 'papel' (padrão), 'classico' ou 'terminal'. */
function applySkin(choice) {
  if (!lookAvailable(choice)) choice = 'papel';          // exclusiva sem a insígnia: volta ao padrão
  setSkinColors(choice);
  if (turnLookKey) { turnLookKey = '-'; syncTurnLook(); return; }   // online: o cenário é o de quem está na vez
  const skin = SKINS.find(s => s.id === choice);
  setSkinDecor(skin && skin.fx);
}

/** Liga as cores de um tema na página (sem guardar nem checar se a pessoa tem o tema). */
function setSkinColors(id) {
  const root = document.documentElement;
  const custom = SKINS.find(s => s.id === id && s.custom);
  applyCustomColors(custom);
  if (id !== 'papel') root.dataset.skin = custom ? 'custom' : id;
  else delete root.dataset.skin;
  const skin = SKINS.find(s => s.id === id);
  if (skin && skin.fonts) ensureFonts(...skin.fonts);
  if (skin && skin.dark) root.dataset.alwaysDark = '';     // tema que nasceu escuro: sempre escuro
  else delete root.dataset.alwaysDark;
  $('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor);
}

/**
 * Cenário do tema atual, atrás do jogo. Baixa o efeito na primeira vez; se o jogador
 * trocar de tema enquanto baixa, o cenário antigo não aparece. force: recomeça o mesmo
 * cenário (por exemplo, quando "Reduzir animações" muda).
 */
async function setSkinDecor(kind, force = false) {
  const old = document.querySelector('.skin-decor:not(.decor-out)');
  if (old && old.dataset.kind === kind && !force) return;
  const stopOld = themeFxStop;
  themeFxStop = null;
  if (old) {
    // o cenário antigo some devagar enquanto o novo aparece (vez no online, troca de tema)
    const fade = !motionReduced() && !force;
    old.classList.add('decor-out');
    setTimeout(() => { old.remove(); if (stopOld) stopOld(); }, fade ? 600 : 0);
  } else if (stopOld) stopOld();
  if (!kind) return;
  const layer = document.createElement('div');
  layer.className = `skin-decor decor-${kind}`;
  layer.dataset.kind = kind;
  layer.setAttribute('aria-hidden', 'true');
  document.body.prepend(layer);
  try {
    await loadThemeFx(kind);
  } catch {
    return;                                    // sem o arquivo (offline na primeira vez): fica só com as cores
  }
  if (!layer.isConnected || !THEME_FX[kind]) return;   // trocou de tema enquanto baixava
  themeFxStop = THEME_FX[kind].start(layer) || null;
}

/** Estilo de animação ao digitar e revelar. */
function applyAnim(choice) {
  document.documentElement.dataset.anim = ANIMS.some(a => a.id === choice) ? choice : 'padrao';
  ensureFonts(...((ANIMS.find(a => a.id === choice) || {}).fonts || []));
}

/* ---------- sons sintetizados (sem arquivos de áudio) ---------- */
let audio = null;

/**
 * Toca um som curto: 'key', 'erase' (só nos temas com som próprio), 'enter', 'error', 'turn' ou 'win'.
 * Só com o som ligado. O tema da tela pode ter os sons dele (THEME_FX.<id>.sound).
 */
function playSound(kind) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const style = document.documentElement.dataset.anim || 'padrao', t = audio.currentTime;
    // to: frequência no fim (desliza até ela)
    const tone = (freq, dur, vol, type = 'sine', at = 0, to = 0) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t + at);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + at + dur);
      g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      o.connect(g).connect(audio.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
    };
    const noise = (dur, vol, freq, q = 1, at = 0, filterType = 'bandpass') => {
      const length = Math.floor(audio.sampleRate * dur), buffer = audio.createBuffer(1, length, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = audio.createBufferSource(), filter = audio.createBiquadFilter(), g = audio.createGain();
      src.buffer = buffer; filter.type = filterType; filter.frequency.value = freq; filter.Q.value = q;
      g.gain.value = vol;
      src.connect(filter).connect(g).connect(audio.destination); src.start(t + at);
    };
    const themed = shownThemeFx();
    if (themed && themed.sound && themed.sound(kind, { ctx: audio, t, tone, noise }) !== false) return;
    if (kind === 'key') {
      if (style === 'maquina') { noise(0.04, 0.9, 2400, 1.2); tone(130, 0.05, 0.25, 'triangle'); }
      else if (style === 'mecanico') { noise(0.025, 0.6, 4200, 0.8); tone(190, 0.06, 0.3, 'triangle'); }
      else if (style === 'caligrafia') noise(0.09, 0.18, 6500, 0.7);
      else tone(880, 0.03, 0.06);
    } else if (kind === 'enter') {
      if (style === 'maquina') { noise(0.22, 0.25, 1200, 0.6); tone(2093, 0.9, 0.12, 'sine', 0.18); tone(4186, 0.6, 0.04, 'sine', 0.18); }
      else if (style === 'mecanico') { noise(0.03, 0.7, 3000, 0.8); tone(140, 0.09, 0.35, 'triangle'); }
      else tone(520, 0.08, 0.08, 'triangle');
    } else if (kind === 'error') {
      tone(140, 0.16, 0.12, 'square');
    } else if (kind === 'turn') {
      tone(660, 0.14, 0.07, 'triangle'); tone(990, 0.22, 0.06, 'triangle', 0.12);   // online: chegou a sua vez
    } else if (kind === 'win') {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 0.08, 'triangle', 0.9 + i * 0.09));
    }
  } catch (e) { /* sem áudio: segue em silêncio */ }
}

/** A faixa de prévia (digita LETRA e revela) do alto das janelas de aparência e de temas. */
const lookDemoHtml = () => `<div class="demo" id="demo" aria-hidden="true"><div class="row" id="demoRow">${'<div class="tile"></div>'.repeat(5)}</div><span class="demo-name" id="demoName">Seu tema: ${escapeHtml(shownSkinName())}</span></div>`;

/** Amostra das cores de um tema (fundo e três letras). */
const skinSwatch = s => `<span class="swatch" style="background:${safeColor(s.sample[3])}">${s.sample.slice(0, 3).map(c => `<i style="background:${safeColor(c)}"></i>`).join('')}</span>`;

/** Aviso do tema da festa de hoje (null fora das datas). */
const seasonNote = (season, skin) => (season
  ? `<p class="note season-note">${season.icon} Hoje o tema ${season.name} está liberado para todos${skin === season.id ? '. Escolha outro, se preferir' : ''}.</p>` : '');

/** Linha que abre a janela de temas: amostra das cores, nome do tema e quantos a pessoa tem. */
function themeRowHtml(skin, owned) {
  return `<button class="pn-linha pn-toque pn-tema" data-look-themes>${skinSwatch(skin)}`
    + `<span class="pn-tx"><b>${escapeHtml(skin.name)}</b><small>${owned} ${owned === 1 ? 'tema seu' : 'temas seus'} · ver todos</small></span>`
    + `<span class="pn-fim">${svgIcon(PANEL_ICONS.chevron, 'pn-seta')}</span></button>`;
}

/** Painel de Aparência: tema (abre a janela de temas), animação, sons e online, com a prévia fixa no alto. */
function showAppearance() {
  ensureFonts(...ANIMS.flatMap(a => a.fonts || []));   // a prévia dos estilos mostra a letra de cada um
  const draw = (first = false) => {
    const skin = SKINS.find(s => s.id === myLook()) || SKINS[0], anim = store.get('anim', 'padrao');
    const owned = SKINS.filter(s => lookAvailable(s.id)).length;
    const animCard = a => `<button class="look${a.id === anim ? ' on' : ''}" data-look-anim="${a.id}" aria-pressed="${a.id === anim}">
      <b>${a.name}</b><small>${a.desc}</small></button>`;
    openPanel({
      id: 'aparencia', title: 'Aparência', back: 'Configurações', onBack: () => showSettings('visual'), keep: !first, head: lookDemoHtml(),
      body: panelSection('Tema', themeRowHtml(skin, owned), 'tema', seasonNote(seasonalSkin(), currentSkin()))
        + panelSection('Animação', `<div class="pn-grade looks two">${ANIMS.map(animCard).join('')}</div>`, 'animacao')
        + panelSection('Sons', panelToggle({ title: 'Sons ao digitar', on: soundOn, attrs: 'data-look-sound', sub: 'Gerados pelo próprio jogo, de acordo com a animação' }), 'sons')
        + panelSection('Online', panelToggle({ title: 'Tema de quem está na vez', on: store.get('turnLook', true), attrs: 'data-look-turn',
          sub: 'Na vez de cada um, a tela fica com o tema dele. As cores das letras jogadas continuam as suas' }), 'online'),
    });
  };
  draw(true);
  $('#md').onclick = e => {
    const el = e.target.closest('[data-look-themes],[data-look-anim],[data-look-sound],[data-look-turn]');
    if (!el) return;
    if ('lookThemes' in el.dataset) return showThemes();
    if (el.dataset.lookAnim) { store.set('anim', el.dataset.lookAnim); applyAnim(el.dataset.lookAnim); }
    if ('lookSound' in el.dataset) { soundOn = !soundOn; store.set('sound', soundOn); }
    if ('lookTurn' in el.dataset) { store.set('turnLook', !store.get('turnLook', true)); turnLookKey = '-'; syncTurnLook(); }
    draw();
    playDemo();
  };
  playDemo();
}

/**
 * Janela de temas (à parte, porque a lista cresce). Mostra os temas que a pessoa tem, em grupos,
 * e os de apoiador trancados (dá para ver a prévia; tocar explica como ganhar).
 */
function showThemes() {
  const skin = currentSkin(), season = seasonalSkin();
  const skinCard = s => {
    const on = s.id === skin;
    return `<button class="look look-c${on ? ' on' : ''}" data-look-preview="${s.id}" data-look-skin="${s.id}" aria-pressed="${on}" title="${escapeHtml(s.desc)}">
      ${skinSwatch(s)}<b>${escapeHtml(s.name)}</b></button>`;
  };
  const lockedCard = s => `<button class="look look-c locked" style="--lk:${safeColor(s.mark)}" data-look-preview="${s.id}" data-look-locked="${s.id}" title="${escapeHtml(s.desc)}">
      ${skinSwatch(s)}<b>${escapeHtml(s.name)}</b><small class="lock-line">${svgIcon('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>')}Para apoiadores</small></button>`;
  // tema secreto por descobrir: só um "???", sem nome, cor nem pista (o enigma de cada um está em Conquistas)
  const mysteryCard = () => `<button class="look look-c misterio" data-look-mystery title="Tema secreto: as pistas estão nas conquistas secretas">
      <span class="swatch"><i></i><i></i><i></i></span><b>???</b><small class="lock-line">Ver as pistas</small></button>`;
  const mine = SKINS.filter(s => lookAvailable(s.id));
  const unfound = SKINS.filter(s => s.secret && !lookAvailable(s.id));
  const forSupporters = SKINS.filter(s => s.badge === 'Apoiador' && !s.hidden && !lookAvailable(s.id));
  const groups = [
    ['basicos', 'Básicos', mine.filter(s => !s.exclusive && !s.event && !s.secret), skinCard],
    ['insignias', 'Das suas insígnias', mine.filter(s => s.exclusive && !s.event && !s.secret), skinCard],
    ['datas', 'Datas comemorativas', mine.filter(s => s.event), skinCard],
    ['secretos', 'Secretos', [...mine.filter(s => s.secret), ...unfound], s => (unfound.includes(s) ? mysteryCard() : skinCard(s))],
    ['apoiadores', 'Para apoiadores', forSupporters, lockedCard],
  ].filter(([, , list]) => list.length);
  const lookGroups = groups.map(([id, title, list, card]) =>
    panelSection(`${title} <span class="pn-qtd">${list.length}</span>`, `<div class="pn-grade looks">${list.map(s => card(s)).join('')}</div>`, id)).join('');
  const hint = matchMedia('(hover: hover)').matches ? 'Passe o mouse sobre um tema para ver como fica' : 'Segure o dedo sobre um tema para ver a tela com ele';
  openPanel({
    id: 'temas', title: 'Temas', back: 'Aparência', onBack: () => { clearLookPreview(); showAppearance(); }, keep: true, head: lookDemoHtml(),
    body: `<p class="note pn-intro look-hint">${hint}. Novos temas chegam com insígnias e nas datas comemorativas.</p>${seasonNote(season, skin)}${lookGroups}`,
  });
  bindLookPreview();
  $('#md').onclick = e => {
    if (lookPreview.swallowClick) { lookPreview.swallowClick = false; return; }   // soltou o dedo depois de espiar
    if (e.target.closest('[data-look-mystery]')) { clearLookPreview(); return showStats('conquistas'); }
    const el = e.target.closest('[data-look-skin],[data-look-locked]');
    if (!el) return;
    if (el.dataset.lookLocked) { clearLookPreview(); return showSupporterLook(el.dataset.lookLocked); }
    const chosen = el.dataset.lookSkin;
    if (lookPreview.id) { clearTimeout(lookPreview.timer); lookPreview.id = null; applySkin(currentSkin()); }   // desfaz a prévia: o círculo sai do tema atual
    if (chosen === currentSkin()) return;
    // o tema novo se espalha num círculo a partir do toque (animacoes.js)
    withThemeTransition(e, () => {
      chooseLook(chosen);
      applySkin(chosen); showThemes(); playDemo();
    });
  };
  playDemo();
}

const SUPPORTER_PEEK_MS = 3500;

/** Ícones do tema de apoiador trancado (traços de 24×24). */
const SUPPORTER_ICONS = {
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
};

/** Tema de apoiador trancado: conta como ganhar, deixa ver como fica e leva ao apoio. */
function showSupporterLook(id) {
  const s = SKINS.find(x => x.id === id);
  if (!s) return showThemes();
  openPanel({
    id: 'tema-apoio', title: escapeHtml(s.name), back: 'Temas', onBack: () => showThemes(),
    body: panelSection('Para apoiadores', [
      `<div class="pn-bloco supporter-look">${skinSwatch(s)}<p>${escapeHtml(s.desc)}.</p></div>`,
      `<div class="pn-bloco"><p class="pn-texto">Este tema é de quem apoia o Letrada. Apoie pelo Pix com o seu ID no comentário e ganhe a insígnia de Apoiador, que libera o tema na sua conta.</p></div>`,
      panelRow({ title: 'Ver como fica', sub: 'A tela fica com o tema por alguns segundos', icon: SUPPORTER_ICONS.eye, attrs: 'data-look-peek', end: '' }),
    ], 'apoio')
      + (hasDonationMethods() ? '<div class="pn-acoes"><button class="btn pri" data-look-donate>Quero apoiar</button></div>' : ''),
  });
  $('#md').onclick = e => {
    if (e.target.closest('[data-look-peek]')) {               // mostra a tela com o tema por alguns segundos
      clearTimeout(lookPreview.timer);
      peekLook(id);
      lookPreview.timer = setTimeout(clearLookPreview, SUPPORTER_PEEK_MS);
    } else if (e.target.closest('[data-look-donate]')) showDonation();
  };
}

/**
 * Prévia de tema no menu de Aparência. Com o mouse, passar sobre um tema mostra a tela
 * inteira com ele; no toque, segurar o dedo esconde a janela e mostra a tela com o tema
 * (soltar volta). Só olha, não escolhe nada. Ao escolher, a tela volta ao tema atual no
 * mesmo quadro e o escolhido se espalha no círculo (withThemeTransition), então a
 * prévia não apaga o efeito da troca.
 */
// timer: espera do mouse e do "Ver como fica"; hold: espera do dedo segurando (um não cancela o outro)
const lookPreview = { id: null, peek: false, timer: 0, hold: 0, swallowClick: false };

/** Mouse: mostra a tela com o tema (cores e cenário), sem guardar a escolha. */
function previewLook(id) {
  const skin = SKINS.find(s => s.id === id);
  if (!skin || lookPreview.id === id) return;
  lookPreview.id = id;
  setSkinColors(id);
  setSkinDecor(skin.fx);
  const demo = $('#demo');
  if (!demo) return;
  demo.classList.add('previewing');
  $('#demoName').textContent = `Prévia: ${skin.name}`;
  playDemo(true);
}

/** Toque: mostra a tela inteira com o tema enquanto o dedo segura (cores e cenário). */
function peekLook(id) {
  const skin = SKINS.find(s => s.id === id);
  if (!skin) return;
  lookPreview.id = id;
  lookPreview.peek = true;
  setSkinColors(id);
  setSkinDecor(skin.fx);
  document.documentElement.classList.add('look-peek');
}

/** Nome do tema que está na tela (o guardado, ou Papel e tinta se ele não está liberado). */
function shownSkinName() {
  const id = currentSkin();
  return (SKINS.find(s => s.id === (lookAvailable(id) ? id : 'papel')) || SKINS[0]).name;
}

/** Desfaz a prévia e volta ao tema escolhido. */
function clearLookPreview() {
  clearTimeout(lookPreview.timer);
  cancelLookHold();
  document.documentElement.classList.remove('look-peek');
  if (!lookPreview.id) return;
  lookPreview.id = null;
  lookPreview.peek = false;
  applySkin(currentSkin());
  const demo = $('#demo');
  if (!demo) return;
  demo.classList.remove('previewing');
  $('#demoName').textContent = `Seu tema: ${shownSkinName()}`;
  playDemo(true);
}

/** Desiste de espiar antes de o tempo de segurar acabar. */
function cancelLookHold() {
  clearTimeout(lookPreview.hold);
  lookPreview.hold = 0;
}

/** Liga a prévia aos cartões de tema da janela (mouse: passar; toque: segurar). */
function bindLookPreview() {
  const md = $('#md');
  const card = e => e.target.closest && e.target.closest('[data-look-preview]');
  // Com o dedo segurando, o mouse não manda: o navegador avisa "passou por cima" ou "saiu" até com
  // o mouse parado, quando a tela muda embaixo dele (computador com tela de toque).
  const byMouse = e => e.pointerType === 'mouse' && !lookPreview.hold
    && !document.documentElement.classList.contains('look-peek');
  md.onpointerover = e => {
    if (!byMouse(e)) return;
    const c = card(e);
    if (!c) return;
    clearTimeout(lookPreview.timer);
    lookPreview.timer = setTimeout(() => previewLook(c.dataset.lookPreview), 160);
  };
  md.onpointerout = e => {
    if (!byMouse(e) || !card(e)) return;
    const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-look-preview]');
    if (!to) clearLookPreview();
  };
  md.onpointerdown = e => {
    if (e.pointerType === 'mouse') return;
    const c = card(e);
    if (!c) return;
    clearTimeout(lookPreview.timer);
    cancelLookHold();
    lookPreview.hold = setTimeout(() => {
      lookPreview.hold = 0;
      peekLook(c.dataset.lookPreview);
      lookPreview.swallowClick = true;
    }, 380);
  };
  const release = e => {
    if (e.pointerType === 'mouse') return;
    cancelLookHold();
    if (document.documentElement.classList.contains('look-peek')) clearLookPreview();
  };
  md.onpointerup = release;
  md.onpointercancel = release;
  md.oncontextmenu = e => { if (card(e)) e.preventDefault(); };   // segurar não abre o menu do aparelho
}

/** Prévia: digita LETRA e revela, com o estilo escolhido. */
let demoTimers = [];
/** Animação de exemplo na tela de aparência (quiet: sem sons, para a prévia ao passar o mouse). */
function playDemo(quiet = false) {
  demoTimers.forEach(clearTimeout); demoTimers = [];
  const row = $('#demoRow');
  if (!row) return;
  const word = 'LETRA', states = ['c', 'p', 'a', 'c', 'c'];
  if (quiet) {                                     // prévia de tema: já vira as letras, sem digitar
    row.className = 'row';
    void row.offsetWidth;                          // recomeça a virada
    row.className = 'row flip';
    [...row.children].forEach((tile, i) => { tile.style.setProperty('--i', i); tile.textContent = word[i]; tile.className = 'tile ' + states[i]; });
    return;
  }
  row.className = 'row';
  [...word].forEach((ch, i) => demoTimers.push(setTimeout(() => {
    if (!$('#demoRow')) return;
    const tile = row.children[i];
    tile.className = 'tile f nw'; tile.textContent = ch;
    if (!quiet) playSound('key');
  }, 250 + i * 170)));
  demoTimers.push(setTimeout(() => {
    if (!$('#demoRow')) return;
    if (!quiet) playSound('enter');
    row.className = 'row flip';
    [...row.children].forEach((tile, i) => { tile.style.setProperty('--i', i); tile.className = 'tile ' + states[i]; });
  }, 250 + word.length * 170 + 250));
}

/** Aplica o tema claro, escuro ou automático. */
function applyTheme(choice) {
  const root = document.documentElement;
  if (choice === 'light' || choice === 'dark') root.dataset.mode = choice;
  else delete root.dataset.mode;
  $('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor);
}

/** Liga as classes de acessibilidade no <html>. */
function applyAccessibility() {
  const data = document.documentElement.dataset;
  const set = (key, on, value = '1') => { if (on) data[key] = value; else delete data[key]; };
  set('cb', a11y.cb);
  set('sym', a11y.sym);
  set('motion', a11y.motion);
  set('text', a11y.text === 'lg', 'lg');
}

const LOGO_SVG = '<svg viewBox="0 0 512 512" aria-hidden="true"><rect x="24" y="24" width="464" height="464" rx="104" fill="#2f7a4a"/><rect x="24" y="24" width="464" height="430" rx="104" fill="#3d8b56"/><path fill="#faf6ee" d="M150 118h138v34h-36v202h118l12-58h40l-8 98H150v-34h36V152h-36z"/><circle cx="372" cy="150" r="30" fill="#e3ad3c"/></svg>';

/** Seções das Configurações (lista única), na ordem: [id, rótulo do atalho]. */
const SETTINGS_SECTIONS = [['jogo', 'Jogo'], ['visual', 'Visual'], ['acesso', 'Acessibilidade'], ['conta', 'Conta'], ['dados', 'Dados'], ['sobre', 'Sobre']];
/**
 * Nomes antigos que ainda chegam a showSettings: rolam até a seção nova. 'geral' e 'conta' levam à
 * linha "Amigos e conta" (tudo da conta mora lá); 'dados', a Guardar progresso e Apagar estatísticas.
 */
const SETTINGS_ALIASES = { geral: 'conta', acessibilidade: 'acesso', notificacao: 'notificacoes', amigos: 'conta' };
/** Seções que existem fora dos atalhos (o bloco Notificações, de notificacoes.js). */
const SETTINGS_EXTRA_SECTIONS = ['notificacoes'];

/** Ícones das linhas das Configurações (traços de 24×24). */
const SETTINGS_ICONS = {
  look: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="11" r="1"/><circle cx="11" cy="7.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17.5 18zM12 15V10M9.5 12.5L12 10l2.5 2.5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6z"/>',
};

/**
 * Seção "Conta": uma linha só. Com conta, "Amigos e conta" (com a bolinha dos pedidos de amizade);
 * sem conta, "Entrar com Google", que abre Amigos e conta com o convite e o motivo. Tudo da conta
 * (perfil, amigos, insígnias, online, ranking, sair e apagar) mora em Amigos e conta (torneios.js).
 */
function settingsAccountRow() {
  if (!serverEnabled()) return '';
  if (!signedIn()) {
    return panelRow({ title: 'Entrar com Google', sub: 'Ranking, amigos e progresso em qualquer aparelho. É opcional', icon: SETTINGS_ICONS.person, tone: 'ok', attrs: 'data-account-open data-account' });
  }
  const who = profile ? `${nameHtml(profile.nome, profile.selo)}${profile.codigo ? ` · #${escapeHtml(profile.codigo)}` : ''}` : 'Carregando…';
  const badge = friendRequests
    ? `<span class="badge" aria-label="${plural(friendRequests, 'pedido de amizade', 'pedidos de amizade')}">${friendRequests}</span>` : '';
  return panelRow({ title: 'Amigos e conta', sub: who, icon: SETTINGS_ICONS.person, tone: 'ok', attrs: 'data-account-open data-account', end: badge });
}

/** Seção "Dados": guardar o progresso (sem conta) e apagar as estatísticas deste aparelho. */
const settingsDataRows = () => [
  panelRow({ title: 'Guardar progresso', sub: 'Leve estatísticas, sequências e preferências para outro aparelho, sem conta', icon: SETTINGS_ICONS.cloud, attrs: 'data-backup' }),
  panelRow({ title: 'Apagar estatísticas', sub: 'Zera os números de todos os modos', icon: SETTINGS_ICONS.trash, attrs: 'data-reset', danger: true }),
];

/** Seção "Sobre", enxuta: versão, quem fez, Privacidade, créditos e links pequenos. */
function settingsAboutSection() {
  const replies = store.get('fbReplies', []).length;
  const links = [
    latestNews() ? '<button class="pn-link" data-news>Novidades</button>' : '',
    serverEnabled() ? '<button class="pn-link" data-feedback>Enviar sugestão ou erro</button>' : '',
    serverEnabled() && replies ? `<button class="pn-link" data-replies>${replies === 1 ? 'Ver 1 resposta recebida' : `Ver ${replies} respostas recebidas`}</button>` : '',
    hasDonationMethods() ? `<button class="pn-link" data-donate>Apoiar pelo ${escapeHtml(donationSummary())}</button>` : '',
  ].filter(Boolean);
  const version = appVersion ? ` <span class="ver">v${escapeHtml(appVersion.versao)}</span>` : '';
  return panelSection('Sobre', [
    `<div class="pn-bloco pn-sobre">${LOGO_SVG}<span class="pn-tx"><b>Letrada${version}</b><small>Desenvolvido por Raphael V. (Myusei)</small></span></div>`,
    panelRow({ title: 'Privacidade', sub: 'O que o jogo guarda e por quê', icon: SETTINGS_ICONS.shield, href: 'privacidade.html', external: true }),
    `<details class="pn-det"><summary class="pn-linha pn-toque"><i class="pn-ic" aria-hidden="true">${svgIcon(ICONS.book)}</i>`
      + `<span class="pn-tx"><b>Créditos e licenças</b><small>Palavras, verbetes e bibliotecas</small></span><span class="pn-fim">${svgIcon(CHEVRON_DOWN, 'pn-seta')}</span></summary>`
      + `<p class="note credits">${credits()}</p></details>`,
  ], 'sobre', links.length ? `<div class="pn-links">${links.join('')}</div>` : '');
}

/**
 * Configurações: painel com uma lista única (Jogo, Notificações, Visual, Acessibilidade, Conta, Dados,
 * Sobre) e atalhos no alto. Com `section` (ou um nome antigo: 'geral'), abre rolando até ela.
 */
function showSettings(section) {
  const known = SETTINGS_SECTIONS.some(([id]) => id === section) || SETTINGS_EXTRA_SECTIONS.includes(section);
  const start = SETTINGS_ALIASES[section] || (known ? section : '');
  const c = { ...a11y, cb: !!a11y.cb, textLg: a11y.text === 'lg', theme: store.get('theme', 'auto'), skin: currentSkin() };
  const skinInfo = SKINS.find(s => s.id === c.skin) || SKINS[0];
  const animName = (ANIMS.find(a => a.id === store.get('anim', 'padrao')) || ANIMS[0]).name;
  const body = () => [
    panelSection('Jogo', [
      panelToggle({ title: 'Modo difícil', on: c.hard, attrs: 'data-sw="hard"', sub: 'Letras descobertas entram nos próximos palpites. No Modo Frase, a frase fica toda escondida e sem dicas' }),
      panelToggle({ title: 'Vibração', on: c.vib, attrs: 'data-sw="vib"', sub: 'Ao errar, ao acertar, quando o tempo está acabando e na sua vez' }),
    ], 'jogo'),
    notificationsSection(),                // notificacoes.js: Nova Palavra do dia, Lembrete diário e avisos de amigos
    panelSection('Visual', [
      panelSegment({ title: 'Tema', name: 'theme', value: c.theme, options: [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']],
        sub: skinInfo.dark ? `O tema ${escapeHtml(skinInfo.name)} é sempre escuro` : '' }),
      panelRow({ title: 'Aparência', sub: `${escapeHtml(skinInfo.name)} · animação ${escapeHtml(animName)}${soundOn ? ' · com som' : ''}`, icon: SETTINGS_ICONS.look, attrs: 'data-appearance' }),
    ], 'visual'),
    panelSection('Acessibilidade', [
      panelToggle({ title: 'Alto contraste', on: c.cb, attrs: 'data-sw="cb"',
        sub: c.cb ? 'Laranja: posição certa. Azul: outra posição' : 'Laranja e azul no lugar do verde e do amarelo' }),
      panelToggle({ title: 'Símbolos nas letras', on: c.sym, attrs: 'data-sw="sym"', sub: '✓ na posição certa e ⇄ em outra posição, além da cor' }),
      panelToggle({ title: 'Texto grande', on: c.textLg, attrs: 'data-sw="textLg"', sub: 'Letras maiores nas janelas e nos textos' }),
      panelToggle({ title: 'Reduzir animações', on: c.motion, attrs: 'data-sw="motion"', sub: 'Desliga giros, tremidas e transições' }),
      panelToggle({ title: 'Tempo extra', on: c.extra, attrs: 'data-sw="extra"', sub: '+50% nos temporizadores, jogando sozinho ou em dupla' }),
    ], 'acesso', '<p class="note">O jogo também funciona com leitor de tela: o resultado de cada palpite é lido em voz alta.</p>'),
    serverEnabled() ? panelSection('Conta', settingsAccountRow(), 'conta') : '',
    panelSection('Dados', settingsDataRows(), 'dados',
      `<p class="note">${signedIn() ? 'Com a conta conectada, o progresso também é guardado na nuvem no fim de cada partida.' : 'Sem conta, tudo fica só neste aparelho. Entrando com Google, o progresso vai junto para qualquer aparelho.'}</p>`),
    settingsAboutSection(),
  ].join('');
  const nav = serverEnabled() ? SETTINGS_SECTIONS : SETTINGS_SECTIONS.filter(([id]) => id !== 'conta');
  const draw = (first = false) => openPanel({ id: 'config', title: 'Configurações', nav, body: body(), start: first ? start : '', keep: !first });
  draw(true);
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (button && 'reminder' in button.dataset) return showReminder();           // lembrete.js
    if (button && button.dataset.push) return togglePushAlert(button);           // notificacoes.js
    if (!button || !applyFormClick(c, button.dataset)) return;
    const themeChanged = c.theme !== store.get('theme', 'auto');
    store.set('theme', c.theme);

    if (themeChanged) withThemeTransition(event, () => applyTheme(c.theme));
    else applyTheme(c.theme);
    const { theme, skin, textLg, ...options } = c;
    const motionChanged = !!a11y.motion !== !!options.motion;
    a11y = { ...options, cb: !!options.cb, text: textLg ? 'lg' : 'normal' };
    store.set('a11y', a11y);
    applyAccessibility();
    if (motionChanged) { const fx = document.querySelector('.skin-decor:not(.decor-out)'); if (fx) setSkinDecor(fx.dataset.kind, true); }   // efeitos: parado ↔ animado
    if (button.dataset.sw === 'vib' && c.vib) vibrate(40);
    if (game) renderKeys();
    draw();
  };
}
