/**
 * Letrada — conta, apelido e ranking (as chamadas ao servidor ficam em servidor.js)
 * e os torneios: oficiais, entre amigos (chaveamento) e neste aparelho.
 *
 * Depende de: tela.js, janelas.js, servidor.js.
 */

/* =====================================================================
   CONTA, APELIDO E RANKING (o servidor fica em servidor.js)
   ===================================================================== */

const GOOGLE_G = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.8 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';

/** Ícones da janela Amigos e conta (traços de 24×24). */
const ACCOUNT_ICONS = {
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  badge: '<circle cx="12" cy="9" r="5"/><path d="M8.5 13.2L7 21l5-2.5 5 2.5-1.5-7.8"/>',
  online: '<circle cx="12" cy="12" r="4"/><path d="M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.4-7 10-4-1.6-7-5.5-7-10V6z"/>',
  exit: '<path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M10 8l-4 4 4 4M6 12h10"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
};

/** Última lista de amigos e pedidos (redesenhar a janela não pede de novo ao servidor). */
let accountFriends = null;

/** Cartão do perfil no cabeçalho fixo: inicial, apelido com as insígnias, ID e "Copiar ID". */
function accountProfileHtml() {
  const name = profile ? nameHtml(profile.nome, profile.selo) : 'Carregando…';
  const code = profile && profile.codigo
    ? `<small>Seu ID: <b>#${escapeHtml(profile.codigo)}</b></small>` : '';
  const copy = profile && profile.codigo ? '<button class="btn" data-copy-id aria-label="Copiar seu ID">Copiar ID</button>' : '';
  return `<div class="pn-perfil">${panelAvatar(profile ? profile.nome : '', true)}<span class="pn-tx"><b>${name}</b>${code}</span>`
    + `${copy ? `<span class="pn-fim">${copy}</span>` : ''}</div>`;
}

/** Seção "Conta": apelido, insígnias, online, notificações, ranking, painel da equipe, sair e apagar. */
function accountSectionHtml() {
  const online = profile ? panelToggle({ title: 'Mostrar quando estou online', on: profile.mostrar_online !== false, attrs: 'data-online-sw',
    icon: ACCOUNT_ICONS.online, sub: 'Seus amigos veem a bolinha verde e podem te chamar para jogar. Desligando, você também não vê a deles' }) : '';
  return panelSection('Conta', [
    panelRow({ title: 'Mudar apelido', sub: 'O nome que aparece no ranking', icon: ACCOUNT_ICONS.pencil, attrs: 'data-nick' }),
    badgeChooserHtml(),
    online,
    reminderSupported()                                 // lembrete.js: sem notificações no navegador, a linha não aparece
      ? panelRow({ title: 'Notificações', sub: 'Pedidos de amizade, convites e respostas da equipe', icon: SETTINGS_ICONS.bell, attrs: 'data-account-alerts' }) : '',
    panelRow({ title: 'Ver o ranking', sub: 'Quem foi melhor na Palavra do dia', icon: ICONS.trophy, attrs: 'data-ranking' }),
    profile && profile.equipe
      ? panelRow({ title: 'Painel da equipe', sub: 'Moderação, mensagens e finanças', icon: ACCOUNT_ICONS.shield, href: 'painel.html', external: true, attrs: 'data-staff-link' }) : '',
    panelRow({ title: 'Sair da conta', sub: 'O progresso deste aparelho continua aqui', icon: ACCOUNT_ICONS.exit, attrs: 'data-logout', danger: true, end: '' }),
    panelRow({ title: 'Apagar minha conta', sub: 'Tira do servidor a conta, o apelido e o progresso salvo', icon: ACCOUNT_ICONS.trash, attrs: 'data-delacct', danger: true }),
  ], 'conta', `<p class="note">Conectado com Google${account.email ? ` · ${escapeHtml(account.email)}` : ''}. O progresso é guardado na nuvem no fim de cada partida.</p>`);
}

/**
 * Amigos e conta sem conta: o convite para entrar, com o motivo (ranking, amigos e progresso em
 * qualquer aparelho) e o aviso de que é opcional; o ranking continua à mão.
 */
function accountSignedOutHtml() {
  const login = serverEnabled()
    ? `<button class="btn pri gbtn" data-login>${GOOGLE_G}<span>Entrar com Google</span></button>`
    : '<p class="note">A conta precisa de internet e do servidor, que não está disponível agora.</p>';
  return `<div class="pn-vazio"><i class="pn-vazio-ic" aria-hidden="true">${svgIcon(FRIEND_ICONS.people)}</i>`
    + '<h3>Jogue junto com seus amigos</h3>'
    + '<p>Entrando com sua conta Google, você aparece no ranking, adiciona amigos e leva o progresso para qualquer aparelho.</p>'
    + `${login}</div>`
    + panelSection('Com uma conta', [
      panelRow({ title: 'Ranking da Palavra do dia', sub: 'Seu apelido na lista de hoje, da semana e do mês', icon: ICONS.trophy }),
      panelRow({ title: 'Amigos', sub: 'Adicione pelo ID, veja quem está online e chame para jogar', icon: FRIEND_ICONS.people }),
      panelRow({ title: 'Progresso em qualquer aparelho', sub: 'Estatísticas, sequências e conquistas guardadas na nuvem', icon: SETTINGS_ICONS.cloud }),
    ], 'vantagens', '<p class="note">É opcional: sem conta, tudo continua funcionando e fica guardado neste aparelho. Seu nome e seu e-mail nunca aparecem, só o apelido que você escolher.</p>')
    + (serverEnabled() ? panelSection('Ranking', panelRow({ title: 'Ver o ranking', sub: 'Quem foi melhor na Palavra do dia', icon: ICONS.trophy, attrs: 'data-ranking' }), 'ranking') : '');
}

/**
 * Desenha a janela Amigos e conta com o que já se sabe (os amigos vêm de accountFriends).
 * @param {object} [options]
 * @param {boolean} [options.first] primeira vez (sem manter o clique da janela)
 * @param {string} [options.start] seção onde abrir ('pedidos', 'amigos', 'conta')
 * @param {string} [options.error] erro do campo "ID do amigo"
 */
function drawAccount({ first = false, start = '', error = '' } = {}) {
  const typed = $('#fid') ? $('#fid').value : '';     // o que já foi digitado continua no redesenho
  const on = signedIn();
  openPanel({
    id: 'conta', title: 'Amigos e conta', back: 'Configurações', onBack: () => showSettings('conta'),
    start: on ? start : '', keep: !first, head: on ? accountProfileHtml() : '',
    body: `<div data-account-view>${on ? friendSectionsHtml(accountFriends, error) + accountSectionHtml() : accountSignedOutHtml()}</div>`,
  });
  const input = $('#fid');
  if (!input) return;
  if (typed) input.value = typed;
  input.addEventListener('keydown', event => {           // Enter no campo adiciona o amigo
    if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); addFriendFromField(); }
  });
  if (error) input.focus();
}

/**
 * Pede a lista de amigos ao servidor (meus_amigos, uma chamada) e redesenha a tela aberta: Amigos e
 * conta ou "Seus amigos". A lista fica guardada enquanto a janela está aberta.
 */
async function refreshAccountFriends({ start = '', error = '' } = {}) {
  try { accountFriends = await loadFriends(); } catch (e) { accountFriends = { semRede: true }; }
  if ($('#md [data-painel="conta"]')) drawAccount({ start, error });
  else if ($('#md [data-painel="amigos"]')) drawFriendsList();
}

/**
 * Janela "Amigos e conta" (o desenho aprovado): o perfil com o ID no cabeçalho fixo; pedidos, uma
 * prévia dos amigos, adicionar pelo ID e, no fim, tudo o que é da conta. Sem conta, o convite para
 * entrar e o ranking.
 * @param {string} [section] 'pedidos', 'amigos' ou 'conta': abre rolando até a seção
 */
function showAccount(section = '') {
  accountFriends = null;
  drawAccount({ first: true, start: section });
  $('#md').onclick = onAccountClick;
  if (signedIn()) refreshAccountFriends({ start: section });
}

/**
 * Volta para Amigos e conta de uma tela dela (a lista de amigos, insígnias, apelido) com a lista já
 * guardada; sem ela (outra tela mudou a lista), pede de novo. O foco vai para quem abriu a tela.
 * @param {string} [focus] seletor do controle que recebe o foco ao voltar
 */
function backToAccount(focus = '[data-friends-all]') {
  if (!signedIn() || !accountFriends || accountFriends.semRede) return showAccount();
  drawAccount({ first: true });
  $('#md').onclick = onAccountClick;
  const target = $(`#md ${focus}`);
  if (target) { target.scrollIntoView({ block: 'nearest' }); target.focus({ preventScroll: true }); }
}

/** Redesenha a janela aberta (o perfil mudou ou a pessoa entrou ou saiu da conta). */
function redrawAccount() {
  if (signedIn() && !accountFriends) return showAccount();
  drawAccount();
}

/** Cliques da janela Amigos e conta e da lista de amigos (os comuns, como data-nick e data-logout, ficam em MODAL_ACTIONS). */
async function onAccountClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  if ('onlineSw' in button.dataset) {                   // convites.js; depois a lista mostra (ou não) quem está online
    await toggleOnlineStatus(button);
    return refreshAccountFriends();
  }
  if ('accountAlerts' in button.dataset) return showSettings('notificacoes');
  onFriendClick(button.dataset);                        // avisos.js
}

/**
 * Volta das telas da conta (insígnias, apelido, apagar): para "Amigos e conta", com a lista guardada.
 * @param {string} [focus] seletor da linha que abriu a tela (recebe o foco)
 */
const showAccountHome = (focus = '[data-nick]') => backToAccount(focus);

/** Insígnias que aparecem agora (ids, na ordem). */
function shownBadgeIds() {
  if (!profile || !profile.selo) return [];
  const names = [profile.selo.n, ...(profile.selo.mais || []).map(b => b.n)];
  return names.map(n => (profile.insignias.find(o => o.n === n) || {}).id).filter(Boolean);
}

/* =====================================================================
   TORNEIOS: oficiais (servidor), chaveamento entre amigos (servidor)
   e neste aparelho (sem internet). Os três jogam no modo 'torneio'.
   ===================================================================== */

const TOUR_TABS = [['oficiais', 'Oficiais'], ['amigos', 'Entre amigos'], ['aparelho', 'Neste aparelho']];
const TOUR_ROUNDS = [3, 5, 10];
const LOCAL_MAX_PLAYERS = 6;
const MEDALS = ['🥇', '🥈', '🥉'];
const tourLoading = '<p class="note loading">Carregando…</p>';
let tourTab = 'oficiais';
let tournamentsCache = [];

/** Data e hora curtas no horário de Brasília. */
const tourDate = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
/** Número com a palavra no singular ou no plural. */
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Quanto falta até uma data: "2 dias", "5 h", "20 min". */
function timeUntil(date) {
  const minutes = Math.max(1, Math.round((new Date(date) - Date.now()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`;
  return plural(Math.round(minutes / 1440), 'dia', 'dias');
}

/** Iniciais para o avatar (até duas letras). */
const initials = name => String(name).trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';

/** Avatar redondo com as iniciais; a cor vem da posição (para distinguir os jogadores). */
const avatarHtml = (name, index) => `<span class="tav" data-c="${index % 6}" aria-hidden="true">${escapeHtml(initials(name))}</span>`;

/** Fatos de um cartão (rótulo pequeno em cima, valor embaixo). */
const factsHtml = facts => `<dl class="tfacts">${facts.filter(Boolean).map(([label, value]) =>
  `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

/** Barra de progresso com legenda. */
const progressHtml = (done, total, caption) => `<div class="tprog">
    <div class="tprog-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="width:${Math.round(100 * done / Math.max(total, 1))}%"></i></div>
    <span>${caption}</span></div>`;

/** Tela "Torneios" (painel), com as três abas fixas no cabeçalho. */
function showTournaments(tab) {
  const before = tourTab;
  if (TOUR_TABS.some(([id]) => id === tab)) tourTab = tab;
  openPanel({
    id: 'torneios', title: 'Torneios', back: MODES_TITLE, onBack: () => showModesMenu('root'), keep: true,
    head: panelTabs(TOUR_TABS, tourTab, 'data-ttab', 'Tipo de torneio'),
    body: `<div class="stab-body tour-body" role="tabpanel" id="tourBody">${tourLoading}</div>`,
  });
  if (before !== tourTab) $('#md .pn-corpo').scrollTop = 0;   // outra aba começa no alto
  $('#md').onclick = onTournamentClick;
  ({ oficiais: drawOfficialTab, amigos: drawFriendsTab, aparelho: drawLocalTab })[tourTab]();
}

/** Painel de uma tela de torneio que volta para uma aba da lista (classificação, chave). */
const openTourPanel = (title, body, tab) => openPanel({
  id: `torneio-${tab}`, title, body, back: 'Torneios', onBack: () => showTournaments(tab), keep: true,
});

/** Mostra o conteúdo da aba, se ela ainda estiver aberta (a resposta do servidor pode chegar depois). */
function setTourBody(html, tab) {
  const body = $('#tourBody');
  if (body && tourTab === tab) body.innerHTML = html;
}

/** Cliques de todas as telas de torneio. */
function onTournamentClick(event) {
  const button = event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  const findOfficial = id => tournamentsCache.find(t => t.id === +id);
  if (data.ttab) return showTournaments(data.ttab);
  if (data.tourPlay) return startTournament(findOfficial(data.tourPlay));
  if (data.tourRank) return showTournamentRanking(findOfficial(data.tourRank));
  if ('bracketNew' in data) return createBracket();
  if ('bracketJoin' in data) return joinBracket();
  if (data.bracketOpen) return showBracket(data.bracketOpen);
  if (data.bkSize) return chooseBracketSize(+data.bkSize);
  if ('localAdd' in data) return changeLocalPlayers(+1);
  if ('localRemove' in data) return changeLocalPlayers(-1);
  if (data.localRounds) { readLocalNames(); localSetup.rounds = +data.localRounds; return drawLocalTab(); }
  if ('localStart' in data) return startLocalTournament(readLocalNames());
  if ('localNext' in data) return startLocalTurn();
  if ('localEnd' in data) return confirmEndLocalTournament();
}

/* ---------- oficiais ---------- */

const OFFICIAL_STATUS = { aberto: ['on', 'Aberto'], em_breve: ['soon', 'Em breve'], encerrado: ['off', 'Encerrado'] };

/** Cartão de um torneio oficial. */
function officialCardHtml(t) {
  const [statusClass, statusLabel] = OFFICIAL_STATUS[t.situacao];
  const mine = t.eu, done = mine ? mine.jogadas : 0;
  const when = t.situacao === 'aberto' ? ['Termina em', `<span title="${tourDate(t.fim)}">${timeUntil(t.fim)}</span>`]
    : t.situacao === 'em_breve' ? ['Começa em', `<span title="${tourDate(t.inicio)}">${timeUntil(t.inicio)}</span>`]
    : ['Terminou', tourDate(t.fim)];
  let action = '';
  if (t.situacao === 'aberto' && done < t.quantidade) {
    action = !signedIn() ? '<button class="btn pri" data-login>Entrar para jogar</button>'
      : t.conta_nova ? '<p class="tnote">Sua conta foi criada depois do início, então fica para o próximo torneio.</p>'
      : `<button class="btn pri" data-tour-play="${t.id}">${done ? 'Continuar' : 'Jogar'}</button>`;
  } else if (mine && done >= t.quantidade && t.situacao === 'aberto') {
    action = '<p class="tnote">Você já jogou todas as palavras. A classificação fecha no fim do prazo.</p>';
  }
  const footer = action + (t.participantes ? `<button class="btn" data-tour-rank="${t.id}">Classificação</button>` : '');
  return `<article class="tcard ${statusClass}">
      <header class="thead">
        <span class="ticon" aria-hidden="true">${svgIcon(ICONS.trophy)}</span>
        <div class="ttitle"><h3>${escapeHtml(t.nome)}</h3>${t.descricao ? `<p>${escapeHtml(t.descricao)}</p>` : ''}</div>
        <span class="tstat ${statusClass}">${statusLabel}</span>
      </header>
      ${factsHtml([['Palavras', t.quantidade], ['Jogadores', t.participantes], when,
        t.premio && ['Prêmio', `${escapeHtml(t.premio.i)} ${escapeHtml(t.premio.n)}`]])}
      ${mine ? progressHtml(done, t.quantidade, `Você: ${done} de ${t.quantidade} · ${plural(mine.pontos, 'ponto', 'pontos')} · <b>${mine.posicao}º</b>`) : ''}
      ${t.campeao ? `<p class="tchamp">${svgIcon(ICONS.trophy)}Campeão: <b>${escapeHtml(t.campeao)}</b></p>` : ''}
      ${footer ? `<footer class="tactions">${footer}</footer>` : ''}
    </article>`;
}

async function drawOfficialTab() {
  try { tournamentsCache = await rpc('torneios'); } catch (e) { tournamentsCache = null; }
  if (!tournamentsCache) return setTourBody('<p class="note">Sem conexão. Os torneios oficiais precisam de internet.</p>', 'oficiais');
  setTourBody(`<p class="tintro">Todo mundo joga as mesmas palavras, dentro do prazo. Cada acerto vale de 6 pontos (na 1ª tentativa) a 1 (na 6ª); no empate, vence quem gastou menos tempo.</p>
    ${tournamentsCache.length ? tournamentsCache.map(officialCardHtml).join('')
      : `<div class="tempty">${svgIcon(ICONS.trophy)}<b>Nenhum torneio no momento</b><span>Quando abrir um, ele aparece aqui e nas novidades.</span></div>`}
    ${signedIn() ? '' : '<p class="note">É preciso entrar com a conta Google para participar.</p>'}`, 'oficiais');
}

/** Classificação de um torneio oficial: pódio, lista dos 50 primeiros e a sua posição. */
async function showTournamentRanking(t) {
  openTourPanel(escapeHtml(t.nome), tourLoading, 'oficiais');
  let rows;
  try { rows = await rpc('ranking_torneio', { torneio: t.id }); } catch (e) { rows = null; }
  const time = s => (s >= 60 ? `${Math.floor(s / 60)}min ${String(s % 60).padStart(2, '0')}s` : `${s}s`);
  const name = r => `<button class="rk-name" data-card="${r.id}">${nameHtml(r.nome, r.selo)}</button>`;
  const podium = (rows || []).filter(r => r.posicao <= 3);
  const rest = (rows || []).filter(r => r.posicao > 3);
  const podiumHtml = podium.length ? `<div class="tpodium">${[podium[1], podium[0], podium[2]].filter(Boolean).map(r =>
      `<div class="tstep p${r.posicao}${r.eu ? ' me' : ''}"><span class="tmedal">${MEDALS[r.posicao - 1]}</span>${name(r)}
        <b>${plural(r.pontos, 'pt', 'pts')}</b><small>${r.acertos}/${r.jogadas} · ${time(r.segundos)}</small></div>`).join('')}</div>` : '';
  const list = rest.map(r => `<li class="${r.eu ? 'me' : ''}"${highlightAttrs(r.selo)}><span class="pos">${r.posicao}º</span>
      <span class="nm">${name(r)}${r.eu ? ' <em>(você)</em>' : ''}</span>
      <span class="sc">${r.pontos} pts · ${r.acertos}/${r.jogadas} · ${time(r.segundos)}</span></li>`).join('');
  openTourPanel(escapeHtml(t.nome), `${rows === null ? '<p class="note">Sem conexão.</p>'
      : rows.length ? `${podiumHtml}${list ? `<ol class="rank">${list}</ol>` : ''}`
      : `<div class="tempty">${svgIcon(ICONS.trophy)}<b>Ninguém jogou ainda</b><span>Seja a primeira pessoa a pontuar.</span></div>`}
    <p class="note">Pontos · palavras acertadas/jogadas · tempo somado.</p>`, 'oficiais');
  $('#md').onclick = event => {
    const card = event.target.closest('button[data-card]');
    if (card) return showPlayerCard(+card.dataset.card, () => showTournamentRanking(t));
    onTournamentClick(event);
  };
}

/* ---------- chaveamento entre amigos ---------- */

const BRACKET_SITUATION = {
  inscricao: 'Esperando inscrições', jogar: 'Sua vez de jogar', aguardando: 'Esperando o adversário',
  eliminado: 'Você foi eliminado', campeao: '🏆 Você foi campeão!',
};
const BRACKET_ERRORS = {
  nao_existe: 'Código não encontrado (confira as letras)', nao_amigo: 'Só amigos de quem criou a chave podem entrar',
  cheia: 'Essa chave já está completa', dados: 'Dê um nome de 3 a 30 letras', nome_bloqueado: 'Escolha outro nome para a chave',
  limite: 'Você já criou 3 chaves nos últimos 30 dias', ja_comecou: 'A chave já começou', rede: 'Sem conexão. Tente de novo.',
};
/** Mensagem para um erro do chaveamento. */
const bracketError = r => BRACKET_ERRORS[r && r.erro] || 'Não deu certo agora. Tente de novo.';
/** Nome da rodada do mata-mata (Quartas, Semifinal, Final). */
const roundName = (r, total) => (r === total ? 'Final' : r === total - 1 ? 'Semifinal' : 'Quartas');
const newBracket = { nome: '', tamanho: 4 };

/** Escolhe 4 ou 8 jogadores para a chave nova (sem apagar o nome digitado). */
function chooseBracketSize(size) {
  newBracket.tamanho = size;
  $('#tourBody').querySelectorAll('[data-bk-size]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.bkSize === size));
}

/** Aba "Entre amigos": criar, entrar e listar chaves. */
async function drawFriendsTab() {
  const intro = '<p class="tintro">Mata-mata de 4 ou 8 amigos. Em cada confronto os dois jogam uma palavra, cada um quando puder (até 48 horas); passa quem acertar com menos tentativas.</p>';
  if (!signedIn()) return setTourBody(`${intro}<button class="btn pri btn-block" data-login>Entrar com Google para jogar</button>`, 'amigos');
  let list;
  try { list = await rpc('minhas_chaves'); } catch (e) { list = null; }
  const card = c => `<article class="tcard ${c.situacao === 'jogar' ? 'on' : c.comecou ? '' : 'soon'}">
      <header class="thead">
        <span class="ticon" aria-hidden="true">${svgIcon(ICONS.versus)}</span>
        <div class="ttitle"><h3>${escapeHtml(c.nome)}</h3><p>${BRACKET_SITUATION[c.situacao] || ''}</p></div>
        <span class="tcode">${escapeHtml(c.codigo)}</span>
      </header>
      ${c.comecou ? '' : progressHtml(c.inscritos, c.tamanho, `${c.inscritos} de ${c.tamanho} inscritos`)}
      <footer class="tactions"><button class="btn${c.situacao === 'jogar' ? ' pri' : ''}" data-bracket-open="${escapeHtml(c.codigo)}">${c.situacao === 'jogar' ? 'Jogar' : 'Abrir a chave'}</button></footer>
    </article>`;
  setTourBody(`${intro}
    <section class="tform">
      <h3>Criar uma chave</h3>
      <input type="text" class="in" id="bkName" maxlength="30" placeholder="Nome (ex.: Turma da faculdade)" aria-label="Nome da chave" value="${escapeHtml(newBracket.nome)}">
      <div class="seg" role="group" aria-label="Jogadores">${[4, 8].map(n => `<button data-bk-size="${n}" aria-pressed="${newBracket.tamanho === n}">${n} jogadores</button>`).join('')}</div>
      <button class="btn pri btn-block" data-bracket-new>Criar e pegar o código</button>
    </section>
    <section class="tform">
      <h3>Entrar com um código</h3>
      <div class="tjoin"><input type="text" class="in tcode-in" id="bkCode" maxlength="6" placeholder="K7Q2PX" aria-label="Código da chave" autocapitalize="characters" autocomplete="off" spellcheck="false">
        <button class="btn" data-bracket-join>Entrar</button></div>
      <p class="tnote">Só entra quem é amigo de quem criou a chave.</p>
    </section>
    ${list === null ? '<p class="note">Sem conexão.</p>' : list.length ? `<h3 class="tsec">Suas chaves</h3>${list.map(card).join('')}` : ''}`, 'amigos');
}

/** Cria uma chave e abre a tela com o código para os amigos. */
async function createBracket() {
  newBracket.nome = $('#bkName').value.trim();
  let r;
  try { r = await rpc('criar_chave', { nome: newBracket.nome, tamanho: newBracket.tamanho }); } catch (e) { r = { erro: 'rede' }; }
  if (!r || r.erro) return toast(bracketError(r), 2800);
  newBracket.nome = '';
  showBracket(r.codigo);
}

/** Entra numa chave pelo código. */
async function joinBracket() {
  const code = $('#bkCode').value.trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) return toast('O código tem 6 letras ou números', 2400);
  let r;
  try { r = await rpc('entrar_chave', { codigo: code }); } catch (e) { r = { erro: 'rede' }; }
  if (!r || r.erro) return toast(bracketError(r), 2800);
  showBracket(r.codigo);
}

/** Código da chave em quadradinhos, como as casas do tabuleiro. */
const codeTilesHtml = code => `<div class="tcode-big" aria-label="Código ${escapeHtml(code)}">${[...String(code)].map(ch =>
  `<span aria-hidden="true">${escapeHtml(ch)}</span>`).join('')}</div>`;

/** Desenho do mata-mata: uma coluna por rodada, com linhas ligando cada par ao próximo confronto. */
function bracketTreeHtml(k) {
  const byId = Object.fromEntries(k.jogadores.map(j => [j.id, j]));
  const who = id => (id && byId[id] ? nameHtml(byId[id].nome, byId[id].selo) : '<span class="tbd">a definir</span>');
  const score = (m, id) => {
    const p = m.placar && m.placar[id];
    return p ? `<small>${p.g ? `${p.t}/6` : 'X/6'}</small>` : '';
  };
  const slot = (m, id) => `<div class="bk-slot${m.v && m.v === id ? ' win' : m.v ? ' lose' : ''}${id && id === k.eu.id ? ' me' : ''}">
      <span class="bk-n">${who(id)}</span>${score(m, id)}</div>`;
  const match = m => `<div class="bk-match">${slot(m, m.a)}${slot(m, m.b)}
      ${!m.v && m.a && m.b ? `<div class="bk-due">até ${tourDate(m.prazo)}</div>` : ''}</div>`;
  const columns = [];
  for (let r = 1; r <= k.rodadas; r++) {
    const games = k.mesas.filter(m => m.r === r);
    const pairs = [];
    for (let i = 0; i < games.length; i += 2) pairs.push(games.slice(i, i + 2));
    const body = r === k.rodadas ? `<div class="bk-pair last">${games.map(match).join('')}</div>`
      : pairs.map(pair => `<div class="bk-pair">${pair.map(match).join('')}</div>`).join('');
    columns.push(`<div class="bk-col${r > 1 ? ' joins' : ''}"><h4>${roundName(r, k.rodadas)}</h4><div class="bk-games">${body}</div></div>`);
  }
  return `<div class="bk-tree" style="--cols:${k.rodadas}">${columns.join('')}</div>`;
}

/** Uma chave: inscritos (antes de começar) ou o chaveamento com os resultados. */
async function showBracket(code) {
  openTourPanel('Chave', tourLoading, 'amigos');
  let k;
  try { k = await rpc('ver_chave', { codigo: code }); } catch (e) { k = { erro: 'rede' }; }
  if (!k || k.erro) return openTourPanel('Chave', `<p class="note">${bracketError(k)}</p>`, 'amigos');
  const me = k.eu;
  let body;
  if (!k.comecou) {
    const free = k.tamanho - k.jogadores.length;
    body = `<p class="tintro">Mande o código para os amigos (eles precisam ser seus amigos no Letrada). A chave começa sozinha quando lotar.</p>
      <section class="tform tcenter">${codeTilesHtml(k.codigo)}<button class="btn pri btn-block" data-bk-share>Convidar amigos</button></section>
      ${progressHtml(k.jogadores.length, k.tamanho, `${k.jogadores.length} de ${k.tamanho} inscritos`)}
      <ul class="tplayers">${k.jogadores.map((j, i) => `<li>${avatarHtml(j.nome, i)}${nameHtml(j.nome, j.selo)}</li>`).join('')}
        ${Array.from({ length: free }, () => '<li class="empty"><span class="tav" aria-hidden="true">?</span>vaga aberta</li>').join('')}</ul>
      <button class="btn danger btn-block" data-bk-leave>${k.dono ? 'Cancelar a chave' : 'Sair da chave'}</button>`;
  } else {
    body = `<div class="bk-status ${me.situacao}">${BRACKET_SITUATION[me.situacao] || ''}${me.situacao === 'jogar' ? ` · ${roundName(me.rodada, k.rodadas)}` : ''}</div>
      ${me.situacao === 'jogar' ? `<button class="btn pri btn-block" data-bk-play>${me.palpites.length ? 'Continuar minha partida' : 'Jogar minha partida'}</button>` : ''}
      ${bracketTreeHtml(k)}
      <p class="note">X/6 = não acertou. O placar de cada confronto aparece quando os dois terminam. Quem não jogar em 48 horas perde para quem jogou.</p>`;
  }
  openTourPanel(escapeHtml(k.nome), body, 'amigos');
  $('#md').onclick = event => {
    if (event.target.closest('[data-bk-play]')) return startBracketMatch(k);
    if (event.target.closest('[data-bk-share]')) return shareInvite(`Entra na minha chave "${k.nome}" no Letrada! Código: ${k.codigo}\n${SITE.url}`);
    if (event.target.closest('[data-bk-leave]')) return confirmLeaveBracket(k, code);
    const card = event.target.closest('button[data-card]');
    if (card) return showPlayerCard(+card.dataset.card, () => showBracket(code));
    onTournamentClick(event);
  };
}

/** Antes de sair da chave (ou de cancelar a chave, para quem criou): pergunta. Cancelar volta para a chave. */
function confirmLeaveBracket(k, code) {
  confirmDialog({
    title: k.dono ? 'Cancelar a chave?' : 'Sair da chave?',
    text: k.dono ? `A chave <b>${escapeHtml(k.nome)}</b> deixa de existir para todo mundo que já entrou.`
      : `Sua vaga na chave <b>${escapeHtml(k.nome)}</b> fica aberta para outra pessoa.`,
    confirm: k.dono ? 'Cancelar a chave' : 'Sair', cancel: 'Voltar', danger: true,
    onConfirm: async () => {
      let r;
      try { r = await rpc('sair_chave', { codigo: k.codigo }); } catch (e) { r = { erro: 'rede' }; }
      if (!r || r.erro) { toast(bracketError(r), 2600); return showBracket(code); }
      showTournaments('amigos');
    },
    onCancel: () => showBracket(code),
  });
}

/** Convite para a chave: compartilha (ou copia, onde não há compartilhamento). */
async function shareInvite(text) {
  try {
    if (navigator.share) return await navigator.share({ text });
    await navigator.clipboard.writeText(text);
    toast('Copiado! Cole na conversa com os amigos', 2400);
  } catch (e) { /* a pessoa cancelou */ }
}

/* ---------- neste aparelho ---------- */

const localSetup = { names: ['Jogador 1', 'Jogador 2'], rounds: 3 };

/** Os nomes digitados (vazios viram "Jogador N"). */
function readLocalNames() {
  const inputs = [...document.querySelectorAll('#tourBody [data-local-name]')];
  if (inputs.length) localSetup.names = inputs.map((input, i) => input.value.trim().slice(0, 16) || `Jogador ${i + 1}`);
  return localSetup.names;
}

/** Põe ou tira um jogador no torneio neste aparelho. */
function changeLocalPlayers(delta) {
  const names = readLocalNames();
  if (delta > 0 && names.length < LOCAL_MAX_PLAYERS) names.push(`Jogador ${names.length + 1}`);
  if (delta < 0 && names.length > 2) names.pop();
  drawLocalTab();
}

/** Etiqueta do torneio local acima do tabuleiro: a rodada atual ou, no fim da vez, quem joga depois. */
function localTurnLabel(t) {
  const state = store.get('localTour', null);
  if (!game.over || !state) return `Rodada <b>${t.rodada} de ${t.total}</b>`;
  if (state.done) return '<b>Torneio encerrado</b>';
  return `Próxima: <b>${escapeHtml(state.players[state.turn])}</b> · rodada ${state.round + 1} de ${state.rounds}`;
}

/** Placar do torneio local, do primeiro para o último, com barra relativa ao líder. */
function localStandingsHtml(t) {
  const best = Math.max(1, ...t.scores), top = Math.max(...t.scores);
  const order = t.players.map((name, i) => ({ name, i, pts: t.scores[i] })).sort((a, b) => b.pts - a.pts);
  // empate divide a posição: 12, 12, 6 pontos = 1º, 1º, 3º
  const position = p => 1 + order.filter(o => o.pts > p.pts).length;
  return `<ol class="tscore">${order.map(p => `<li${p.pts === top && p.pts > 0 ? ' class="lead"' : ''}>
      <span class="pos">${position(p)}º</span>${avatarHtml(p.name, p.i)}
      <span class="nm">${escapeHtml(p.name)}<i style="width:${Math.round(100 * p.pts / best)}%"></i></span>
      <b>${plural(p.pts, 'ponto', 'pontos')}</b></li>`).join('')}</ol>`;
}

/** Aba "Neste aparelho": montar o torneio ou continuar o que está em andamento. */
function drawLocalTab() {
  const saved = store.get('localTour', null);
  if (saved && !saved.done) {
    return setTourBody(`${progressHtml(saved.round, saved.rounds, `Rodada ${saved.round + 1} de ${saved.rounds}`)}
      ${localStandingsHtml(saved)}
      <div class="btns"><button class="btn danger" data-local-end>Encerrar</button>
        <button class="btn pri" data-local-next>Continuar · vez de ${escapeHtml(saved.players[saved.turn])}</button></div>`, 'aparelho');
  }
  setTourBody(`<p class="tintro">De 2 a ${LOCAL_MAX_PLAYERS} pessoas passando o aparelho. Cada um joga uma palavra própria por rodada, sem dicas; acertar na 1ª vale 6 pontos, na 6ª vale 1. Não precisa de internet nem de conta.</p>
    <section class="tform">
      <h3>Jogadores</h3>
      <div class="local-names">${localSetup.names.map((name, i) => `<label class="local-name">${avatarHtml(name, i)}
        <input type="text" class="in" maxlength="16" data-local-name value="${escapeHtml(name)}" aria-label="Nome do jogador ${i + 1}"></label>`).join('')}</div>
      <div class="tactions"><button class="btn" data-local-remove ${localSetup.names.length <= 2 ? 'disabled' : ''}>− Tirar</button>
        <button class="btn" data-local-add ${localSetup.names.length >= LOCAL_MAX_PLAYERS ? 'disabled' : ''}>+ Jogador</button></div>
    </section>
    <section class="tform">
      <h3>Rodadas</h3>
      <div class="seg" role="group" aria-label="Rodadas">${TOUR_ROUNDS.map(n => `<button data-local-rounds="${n}" aria-pressed="${localSetup.rounds === n}">${n}</button>`).join('')}</div>
    </section>
    <button class="btn pri btn-block" data-local-start>Começar o torneio</button>`, 'aparelho');
}

/** Encerrar antes do fim: pergunta e, confirmando, mostra a classificação com o que foi jogado. */
function confirmEndLocalTournament() {
  const state = store.get('localTour', null);
  if (!state) return drawLocalTab();
  confirmDialog({
    title: 'Encerrar o torneio?',
    text: 'As rodadas que faltam não serão jogadas. A classificação fica com os pontos de agora.',
    extra: localStandingsHtml(state),
    confirm: 'Encerrar', cancel: 'Continuar o torneio', danger: true,
    onConfirm: () => {
      const ended = { ...state, done: true, early: true };
      store.set('localTour', ended);
      showLocalHandoff(ended);
    },
    onCancel: () => showTournaments('aparelho'),
  });
}

/** Tela entre as vezes do torneio local (passe o aparelho) e o pódio no fim. */
function showLocalHandoff(t) {
  if (!t) return showTournaments('aparelho');
  if (t.done) {
    const best = Math.max(...t.scores);
    const champions = t.players.filter((_, i) => t.scores[i] === best);
    openModal(`<div class="tresult win"><span class="tbadge">🏆</span>
        <h2>${champions.length > 1 ? 'Empate!' : `${escapeHtml(champions[0])} venceu!`}</h2>
        <p>${champions.length > 1 ? `${champions.map(escapeHtml).join(' e ')} com ${plural(best, 'ponto', 'pontos')}` : `${plural(best, 'ponto', 'pontos')} em ${plural(t.early ? t.round + (t.turn ? 1 : 0) : t.rounds, 'rodada', 'rodadas')}`}${t.early ? ' · encerrado antes do fim' : ''}</p></div>
      ${localStandingsHtml(t)}
      <div class="btns end-btns"><button class="btn" data-local-again>Novo torneio</button><button class="btn pri" data-close>Fechar</button></div>`);
    $('#md').onclick = event => { if (event.target.closest('[data-local-again]')) { store.del('localTour'); showTournaments('aparelho'); } };
    return;
  }
  openModal(`<div class="thandoff">
      <span class="tround">Rodada ${t.round + 1} de ${t.rounds}</span>
      ${avatarHtml(t.players[t.turn], t.turn)}
      <p>Passe o aparelho para</p>
      <h2>Vez de ${escapeHtml(t.players[t.turn])}</h2>
    </div>
    ${localStandingsHtml(t)}
    <div class="btns end-btns"><button class="btn pri" data-local-next>Estou pronto</button></div>`);
  $('#md').onclick = onTournamentClick;
}

/** Cabeçalho do resultado de uma palavra de torneio. */
const resultHeadHtml = (won, title, subtitle) => `<div class="tresult ${won ? 'win' : 'lose'}">
    <span class="tbadge">${won ? '✓' : '✕'}</span><h2>${title}</h2><p>${subtitle}</p></div>`;

/** Bolinhas de progresso das palavras (feitas, a atual e as que faltam). */
const wordDotsHtml = (current, total) => `<div class="tdots" aria-label="Palavra ${current} de ${total}">${Array.from({ length: total }, (_, i) =>
  `<i class="${i < current ? 'done' : ''}"></i>`).join('')}</div>`;

/** Fim de cada palavra de torneio: resultado, pontos e o próximo passo. */
function showTournamentStep() {
  const t = game.tor;
  if (t.kind === 'local') return showLocalWordEnd(t);
  const title = game.won ? 'Você acertou!' : 'Não foi dessa vez';
  if (t.kind === 'chave') {
    openModal(`${resultHeadHtml(game.won, title, `${escapeHtml(t.nome)} · ${roundName(t.rodada, t.total)}`)}
      ${answersHtml(!game.won)}${verbeteHtml(game.ans)}
      <p class="note tcenter">${game.won ? `Você acertou com ${plural(game.g.length, 'tentativa', 'tentativas')}.` : 'Você não acertou.'} O resultado do confronto sai quando o adversário jogar.</p>
      <div class="btns end-btns"><button class="btn pri" data-bk-back>Ver a chave</button></div>`);
    $('#md').onclick = event => { if (event.target.closest('[data-bk-back]')) showBracket(t.codigo); };
    return;
  }
  const last = t.ordem >= t.total;
  const meta = { id: t.id, nome: t.nome, quantidade: t.total };
  openModal(`${resultHeadHtml(game.won, title, `${escapeHtml(t.nome)} · palavra ${t.ordem} de ${t.total}`)}
    ${wordDotsHtml(t.ordem, t.total)}
    ${answersHtml(!game.won)}${verbeteHtml(game.ans)}
    <div class="stats"><div><b>+${t.ganhos}</b><span>Nesta palavra</span></div><div><b>${t.pontos}</b><span>No torneio</span></div></div>
    <p class="note tcenter">${last ? 'Você terminou o torneio! Veja como ficou a classificação.' : 'Sua pontuação já está guardada: dá para continuar depois, até o fim do prazo.'}</p>
    <div class="btns end-btns">${last ? '' : '<button class="btn" data-tour-rank-now>Classificação</button>'}
      <button class="btn pri" data-tour-next>${last ? 'Ver a classificação' : `Próxima palavra (${t.ordem + 1} de ${t.total})`}</button></div>`);
  $('#md').onclick = event => {
    if (event.target.closest('[data-tour-next]')) return last ? showTournamentRanking(meta) : startTournament(meta);
    if (event.target.closest('[data-tour-rank-now]')) showTournamentRanking(meta);
  };
}

/** Fim da palavra de um jogador no torneio local. */
function showLocalWordEnd(t) {
  const state = store.get('localTour', null);
  if (!state) return;
  openModal(`${resultHeadHtml(game.won, game.won ? 'Acertou!' : 'Não foi dessa vez', `${escapeHtml(t.nome)} · +${plural(t.ganhos, 'ponto', 'pontos')}`)}
    ${answersHtml(!game.won)}${verbeteHtml(game.ans)}
    <div class="btns end-btns"><button class="btn pri" data-local-handoff>${state.done ? 'Ver o resultado' : 'Continuar'}</button></div>`);
  $('#md').onclick = event => { if (event.target.closest('[data-local-handoff]')) showLocalHandoff(state); };
}
