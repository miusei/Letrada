/**
 * Letrada — avisos para todos (escritos no painel), enquetes e o quadro de avisos.
 *
 * Depende de: tela.js, janelas.js, servidor.js.
 */

/* =====================================================================
   AVISOS PARA TODOS (escritos no painel)
   "janela": aparece uma vez por aparelho; "faixa": fica no topo até a pessoa fechar.
   ===================================================================== */

const SEEN_ANNOUNCEMENTS_KEEP = 50;
let announcementBar = null;
let activeAnnouncements = [];        // os que estão no ar agora (para o quadro de avisos)

/** Avisos já vistos neste aparelho (só os ids mais recentes). */
const seenAnnouncements = () => store.get('anunciosVistos', []);
function markAnnouncementSeen(id) {
  store.set('anunciosVistos', [id, ...seenAnnouncements().filter(x => x !== id)].slice(0, SEEN_ANNOUNCEMENTS_KEEP));
}

/** Botão do aviso (abrir torneios, ir para o Clássico ou um link https). */
function announcementButtonHtml(a) {
  if (!a.botao || !a.acao) return '';
  if (a.acao === 'link') {
    if (!/^https:\/\/[^\s<>"']+$/.test(a.link || '')) return '';
    return `<a class="btn pri ann-go" href="${escapeHtml(a.link)}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.botao)}</a>`;
  }
  return `<button class="btn pri ann-go" data-ann-go="${a.acao === 'torneios' ? 'torneios' : 'classico'}">${escapeHtml(a.botao)}</button>`;
}

/* ---------- enquetes ---------- */

const pollVotes = () => store.get('votos', {});       // {id do aviso: opção escolhida} neste aparelho
const pollResults = {};                                // contagens que o servidor devolveu (só nesta visita)

/** Opções da enquete; depois do voto, marca a escolhida e mostra o resultado se o aviso permitir. */
function pollHtml(a) {
  if (!Array.isArray(a.opcoes) || !a.opcoes.length) return '';
  const mine = pollVotes()[a.id];
  const counts = pollResults[a.id];
  const total = counts ? counts.reduce((x, y) => x + y, 0) : 0;
  const options = a.opcoes.map((text, i) => {
    const pct = counts && total ? Math.round((counts[i] / total) * 100) : 0;
    return `<button class="poll-op${mine === i ? ' on' : ''}" data-vote="${a.id}:${i}" aria-pressed="${mine === i}">
      ${counts ? `<i class="poll-bar" style="width:${pct}%"></i>` : ''}<span>${escapeHtml(text)}</span>${counts ? `<b>${pct}%</b>` : ''}</button>`;
  }).join('');
  const note = mine === undefined ? 'Toque numa opção para votar.'
    : counts ? `${total === 1 ? '1 voto' : total + ' votos'} até agora · toque em outra opção para trocar.`
      : 'Voto registrado. Para trocar, toque em outra opção.';
  return `<div class="poll" role="group" aria-label="Enquete">${options}</div><p class="note poll-note" aria-live="polite">${note}</p>`;
}

/** Trata o toque numa opção de enquete; "redraw" redesenha a janela aberta. */
async function handleVote(button, redraw) {
  const [id, option] = button.dataset.vote.split(':').map(Number);
  const group = button.closest('.poll');
  group.querySelectorAll('button').forEach(b => { b.disabled = true; });
  const r = await sendVote(id, option);
  if (!r.ok) {
    group.querySelectorAll('button').forEach(b => { b.disabled = false; });
    return toast(r.erro, 2600);
  }
  store.set('votos', { ...pollVotes(), [id]: option });
  if (r.votos) pollResults[id] = r.votos;
  redraw();
}

/** O que o botão do aviso faz (o link abre sozinho, é um <a>). */
function runAnnouncementAction(action) {
  closeModal();
  if (action === 'torneios') showTournaments('oficiais');
  if (action === 'classico') setMode('classic');
}

/** Mostra os avisos que a pessoa ainda não viu. */
function showAnnouncements(list) {
  activeAnnouncements = list;
  renderNewsButton();
  const seen = seenAnnouncements();
  const fresh = list.filter(a => !seen.includes(a.id));
  const bar = fresh.find(a => a.formato === 'faixa');
  const windows = fresh.filter(a => a.formato === 'janela');
  if (bar) showAnnouncementBar(bar);
  if (windows.length) showAnnouncementWhenFree(windows[0]);
}

/** Faixa no topo, com o título, o texto e um X para fechar. */
function showAnnouncementBar(a) {
  const el = $('#ann');
  announcementBar = a;
  el.innerHTML = `<div class="ann-tx"><b>${escapeHtml(a.titulo)}</b><span>${escapeHtml(a.texto)}</span></div>
    ${announcementButtonHtml(a).replace('btn pri', 'btn pri sm')}
    <button class="ann-x" data-ann-close aria-label="Fechar aviso">${svgIcon('<path d="M6 6l12 12M18 6L6 18"/>')}</button>`;
  el.hidden = false;
  fitBoard();
}

/** Fecha a faixa (e não mostra mais este aviso). */
function closeAnnouncementBar() {
  if (announcementBar) markAnnouncementSeen(announcementBar.id);
  announcementBar = null;
  $('#ann').hidden = true;
  fitBoard();
}

/** Janela de aviso, quando nenhuma outra janela estiver aberta. */
function showAnnouncementWhenFree(a, tries = 0) {
  if (isModalOpen()) {
    if (tries < 80) setTimeout(() => showAnnouncementWhenFree(a, tries + 1), 1500);
    return;
  }
  markAnnouncementSeen(a.id);
  showAnnouncementWindow(a);
}

/** Desenha a janela do aviso (de novo também, depois de um voto na enquete). */
function showAnnouncementWindow(a) {
  const poll = Array.isArray(a.opcoes) && a.opcoes.length > 0;
  const voted = pollVotes()[a.id] !== undefined;
  openModal(`<div class="ann-head"><span class="ann-ic" aria-hidden="true">${svgIcon(ICONS.megaphone)}</span><span class="sub">${poll ? 'Enquete' : 'Aviso'}</span></div>
    <h2>${escapeHtml(a.titulo)}</h2>
    <p class="ann-body">${escapeHtml(a.texto)}</p>
    ${pollHtml(a)}
    <div class="btns">${poll ? `<button class="btn${voted ? ' pri' : ''}" data-close>${voted ? 'Fechar' : 'Agora não'}</button>`
      : `${a.botao ? '<button class="btn" data-close>Agora não</button>' : ''}${announcementButtonHtml(a) || '<button class="btn pri" data-close>Entendi</button>'}`}</div>`);
  $('#md').onclick = event => {
    const vote = event.target.closest('[data-vote]');
    if (vote) return handleVote(vote, () => showAnnouncementWindow(a));
    const go = event.target.closest('[data-ann-go]');
    if (go) runAnnouncementAction(go.dataset.annGo);
    if (event.target.closest('a.ann-go')) closeModal();
  };
}

/** Ícones do cartão do jogador e das insígnias (traços de 24×24). */
const CARD_ICONS = {
  friend: '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20c.8-3.5 3.3-5.5 6.5-5.5 1.6 0 3 .5 4.1 1.4M18 14v6M15 17h6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  none: '<circle cx="12" cy="12" r="8.5"/><path d="M6 18L18 6"/>',
};

/**
 * Cartão do jogador (painel): insígnias (com o que cada uma significa), os números da Palavra do
 * dia e as conquistas. Pelo ranking vem o número do jogador; pelo online, o ID público (byCode), e
 * o cartão ganha a linha de amizade conforme a relação ('amigo', 'enviado', 'recebido', 'eu' ou '').
 * "‹ Voltar" (backLabel) chama `back`.
 */
async function showPlayerCard(id, back, { byCode = false, backLabel = 'Ranking' } = {}) {
  const open = (title, body) => openPanel({ id: 'cartao', title, body, back: escapeHtml(backLabel), onBack: back });
  open('Jogador', panelSection('Carregando', '<p class="pn-bloco note loading">Carregando…</p>', 'carregando'));
  let c = null;
  try { c = byCode ? await rpc('cartao_codigo', { codigo: id }) : await rpc('cartao', { jogador: id }); } catch (e) { /* sem internet */ }
  if (!$('#md [data-painel="cartao"]')) return;                    // fechou enquanto carregava
  if (!c) { toast('Não deu para abrir o cartão', 2200); return back(); }
  const first = c.insignias[0];
  const winRate = c.jogos ? Math.round(100 * c.vitorias / c.jogos) : 0;
  const badges = c.insignias.map(b => panelRow({ emoji: `<span class="pc-i" style="--sc:${safeColor(b.c)}">${escapeHtml(b.i)}</span>`,
    title: escapeHtml(b.n), sub: b.d ? escapeHtml(b.d) : '' }));
  open(`<span class="pc-nome">${nameHtml(c.nome, first ? { ...first, mais: c.insignias.slice(1) } : null)}</span>`,
    panelSection(`Palavra do dia · #${escapeHtml(c.codigo || '')}`, panelStats([[c.jogos, 'Partidas'], [`${winRate}%`, 'Vitórias'],
      [c.sequencia, 'Sequência'], [c.melhor, 'Melhor']]), 'numeros')
    + (badges.length ? panelSection('Insígnias', badges, 'insignias') : '')
    + cardAchievementsHtml(c.conquistas)
    + (byCode ? friendActionHtml(c) : ''));
  $('#md').onclick = async event => {
    const button = event.target.closest('[data-card-friend]');
    if (!button) return;
    button.disabled = true;
    if (button.dataset.cardFriend === 'aceitar') {
      const r = await answerFriend(c.codigo, true);
      if (r.erro) { button.disabled = false; return toast(r.erro, 3200); }
      toast('Agora vocês são amigos');
    } else {
      const r = await addFriend(c.codigo);
      if (r.erro) { button.disabled = false; return toast(r.erro, 3200); }
      toast(r.amigos ? 'Agora vocês são amigos' : 'Pedido de amizade enviado');
    }
    showPlayerCard(id, back, { byCode, backLabel });
  };
}

/** Seção de amizade no cartão aberto pelo online. */
function friendActionHtml(c) {
  if (c.relacao === 'eu') return '';
  const section = row => panelSection('Amizade', row, 'amizade');
  if (!c.conta) return section('<p class="pn-bloco note">Entre com sua conta para adicionar amigos.</p>');
  if (c.relacao === 'amigo') return section(panelRow({ title: 'Vocês são amigos', icon: CARD_ICONS.check, tone: 'ok' }));
  if (c.relacao === 'enviado') return section(panelRow({ title: 'Pedido de amizade enviado', sub: 'Falta a outra pessoa aceitar', icon: CARD_ICONS.friend, attrs: 'data-card-friend="enviado" disabled', end: '' }));
  if (c.relacao === 'recebido') return section(panelRow({ title: 'Aceitar pedido de amizade', icon: CARD_ICONS.friend, tone: 'ok', attrs: 'data-card-friend="aceitar"' }));
  return section(panelRow({ title: 'Adicionar aos amigos', sub: 'Vocês aparecem juntos na aba Amigos do ranking', icon: CARD_ICONS.friend, tone: 'ok', attrs: 'data-card-friend="adicionar"' }));
}

/**
 * Na conta: a linha das insígnias que aparecem ao lado do nome. A escolha em si fica numa janela
 * própria (showBadgePicker), que aguenta muitas insígnias sem virar bagunça.
 */
function badgeChooserHtml() {
  const options = (profile && profile.insignias) || [];
  if (!options.length) return '';
  const shown = shownBadgeIds().map(id => options.find(o => o.id === id)).filter(Boolean);
  return panelRow({
    title: 'Insígnias ao lado do nome', icon: ACCOUNT_ICONS.badge, attrs: 'data-badge-picker',
    sub: shown.length ? shown.map(o => `${escapeHtml(o.i)} ${escapeHtml(o.n)}`).join(' · ') : 'Nenhuma',
    end: `<span>${options.length}<span class="u-sr-h"> ${options.length === 1 ? 'insígnia' : 'insígnias'} ao todo</span></span>`,
  });
}

/**
 * Insígnias (painel): todas as que a pessoa tem, em grupos; até 3 aparecem ao lado do nome (a 1ª dá
 * a cor). Cada linha liga e desliga (aria-pressed, data-selo, tratado em MODAL_ACTIONS) e mostra a
 * ordem. "‹ Amigos e conta" volta (sem conta, as Configurações).
 */
function showBadgePicker() {
  const options = (profile && profile.insignias) || [];
  const shown = shownBadgeIds();
  const isDate = o => Boolean(o.v && SKINS.some(s => s.id === o.v && s.event));
  const row = o => {
    const pos = shown.indexOf(o.id);
    return panelRow({
      emoji: `<span class="pc-i" style="--sc:${safeColor(o.c)}">${escapeHtml(o.i)}</span>`, title: escapeHtml(o.n), sub: o.d ? escapeHtml(o.d) : '',
      attrs: `data-selo="${o.id}" aria-pressed="${pos >= 0}" style="--bc:${safeColor(o.c)}"`, cls: 'selo-linha',
      end: `<i class="bpos" aria-hidden="true">${pos >= 0 ? pos + 1 : ''}</i>${pos >= 0 ? `<span class="u-sr-h">, ${pos + 1}ª</span>` : ''}`,
    });
  };
  const chosen = shown.map(id => options.find(o => o.id === id)).filter(Boolean);
  const groups = [
    ['Equipe e conquistas', options.filter(o => !isDate(o))],
    ['Datas comemorativas', options.filter(isDate)],
  ].filter(([, list]) => list.length);
  openPanel({
    id: 'insignias', title: 'Insígnias', back: 'Amigos e conta', onBack: () => showAccountHome('[data-badge-picker]'),
    body: panelSection('Ao lado do nome', [
      panelRow({ title: chosen.length ? chosen.map(o => `${escapeHtml(o.i)} ${escapeHtml(o.n)}`).join(' · ') : 'Nenhuma',
        sub: 'Toque nas insígnias abaixo para escolher até 3. A primeira dá a cor; tocar de novo tira.' }),
      panelRow({ title: 'Não mostrar nenhuma', icon: CARD_ICONS.none, attrs: `data-selo="0"${shown.length ? '' : ' disabled'}`, end: '' }),
    ], 'escolhidas') + groups.map(([title, list]) => panelSection(`${title} · ${list.length}`, list.map(row), panelSlug(title))).join(''),
  });
}

/** Liga ou desliga uma insígnia na lista das que aparecem. */
function toggleBadge(id) {
  if (!id) return chooseBadges([]);
  const shown = shownBadgeIds();
  if (shown.includes(id)) return chooseBadges(shown.filter(x => x !== id));
  if (shown.length >= 3) return toast('No máximo 3 insígnias', 2200);
  chooseBadges([...shown, id]);
}

/** Temas liberados por insígnia que a pessoa ainda não foi avisada (mostrados uma vez só). */
let pendingLookNews = [];

/**
 * Compara os temas liberados agora com os já avisados ('looksAvisados'). Na primeira vez
 * (aparelho novo ou versão anterior) só anota, para não anunciar o que a pessoa já tinha.
 */
function noteUnlockedLooks(looks) {
  if (!profile) return;
  const known = store.get('looksAvisados', null);
  store.set('looksAvisados', [...new Set([...(known || []), ...looks])]);
  if (!known) return;
  const fresh = looks.filter(id => !known.includes(id) && SKINS.some(s => s.id === id) && !pendingLookNews.includes(id));
  if (!fresh.length) return;
  pendingLookNews.push(...fresh);
  setTimeout(() => showUnlockedLooksWhenFree(), 0);   // se vier junto com o aviso da insígnia, entra nele
}

/** Parte da janela que conta o tema liberado e onde ele fica (e já tira da fila). */
function unlockedLooksHtml() {
  const skins = pendingLookNews.map(id => SKINS.find(s => s.id === id)).filter(Boolean);
  pendingLookNews = [];
  if (!skins.length) return '';
  const names = skins.map(s => `<b>${escapeHtml(s.name)}</b>`).join(skins.length === 2 ? ' e ' : ', ');
  return `<div class="look-unlock">
      <div class="look-unlock-sw">${skins.map(s => `<span style="--lkc:${safeColor(s.mark)}"></span>`).join('')}</div>
      <p>${skins.length > 1 ? `Os temas ${names} foram liberados` : `O tema ${names} foi liberado`} para você.</p>
      <p class="note">Fica em <b>Mais opções (☰) → Aparência → Temas</b>.</p>
      <button class="btn btn-block" data-unlock-try="${escapeHtml(skins[0].id)}">Usar ${skins.length > 1 ? `o ${escapeHtml(skins[0].name)}` : 'agora'}</button>
    </div>`;
}

/** Janela própria para o tema liberado (quando não veio junto de outro aviso). */
function showUnlockedLooksWhenFree(tries = 0, freeBefore = false) {
  if (!pendingLookNews.length) return;
  // nunca no meio da partida; e a tela precisa estar livre em duas olhadas seguidas
  // (logo depois do último palpite a janela do resultado ainda vai abrir)
  const free = !isModalOpen() && !animating && !(game && !game.over && game.g.length);
  if (!free || !freeBefore) {
    if (tries < 200) setTimeout(() => showUnlockedLooksWhenFree(tries + 1, free), 1500);
    return;
  }
  const body = unlockedLooksHtml();
  if (!body) return;
  messageDialog({ title: 'Tema novo!', icon: DIALOG_ICONS.palette, body, button: 'Depois' });
}

/** "Usar agora": troca para o tema liberado. */
function useUnlockedLook(id) {
  if (!lookAvailable(id)) return showThemes();
  const season = seasonalSkin();
  if (season) store.set('seasonOff', id === season.id ? '' : season.key);
  if (!season || id !== season.id) store.set('skin', id);
  applySkin(id);
  closeModal();
  toast('Tema trocado. Para mudar de novo: Mais opções ☰ → Aparência', 3200);
}

/** Efeitos das insígnias no próprio jogo: aparências liberadas e a cor da casa selecionada. */
function applyBadgePerks() {
  const root = document.documentElement;
  const looks = profile && profile.insignias ? [...new Set(profile.insignias.map(o => o.v).filter(Boolean))] : [];
  store.set('looks', looks);
  noteUnlockedLooks(looks);
  applySkin(currentSkin());
  const color = profile && profile.selo && isHexColor(profile.selo.c) ? profile.selo.c : null;
  if (color) { root.style.setProperty('--selc', color); root.dataset.seloUi = ''; }
  else { root.style.removeProperty('--selc'); delete root.dataset.seloUi; }
}

/** Avisos da moderação (apelido trocado, insígnia tirada…) com o motivo. Uma vez só. */
function showNoticesWhenFree(list, tries = 0) {
  if (isModalOpen()) {
    if (tries < 80) setTimeout(() => showNoticesWhenFree(list, tries + 1), 1500);
    return;
  }
  const prizes = list.filter(a => a.tipo === 'premio'), friends = list.filter(a => a.tipo === 'amizade');
  const penalties = list.filter(a => a.tipo !== 'premio' && a.tipo !== 'amizade');
  const title = penalties.length ? 'Aviso da moderação' : prizes.length ? 'Parabéns! 🎉' : 'Amigos 👋';
  const friendsHtml = friends.length ? `${prizes.length || penalties.length ? '<h3>Amigos</h3>' : ''}
    ${friends.map(a => `<p class="friend-note">${escapeHtml(a.texto)}</p>`).join('')}` : '';
  const pendingRequest = friends.some(a => / quer ser seu amigo\.$/.test(a.texto));
  openModal(`<h2>${title}</h2>
    ${prizes.map(a => `<p class="prize">${escapeHtml(a.texto)}</p>`).join('')}
    ${prizes.length && penalties.length ? '<h3>Moderação</h3>' : ''}
    ${penalties.map(a => `<p>${escapeHtml(a.texto)}</p>`).join('')}
    ${prizes.length ? '<p class="note">Escolha quais insígnias aparecem ao lado do seu nome em Amigos e conta.</p>' : ''}
    ${prizes.length ? unlockedLooksHtml() : ''}
    ${penalties.length ? '<p class="note">Se achar que foi um engano, mande uma mensagem em Mais opções ☰ → Fale com a gente.</p>' : ''}
    ${friendsHtml}
    <div class="btns">${friends.length ? `<button class="btn" data-friends="${pendingRequest ? 'pedidos' : 'amigos'}">${pendingRequest ? 'Ver pedidos' : 'Ver amigos'}</button>` : ''}<button class="btn pri" data-close>${penalties.length ? 'Entendi' : prizes.length ? 'Oba!' : 'Fechar'}</button></div>`);
  noticesSeen(list.map(a => a.id));
}

/** Atualiza as telas que mostram a conta, se estiverem abertas. */
function renderAccountViews() {
  if (!isModalOpen()) return;
  if ($('#md [data-painel="insignias"]')) showBadgePicker();
  else if ($('#md [data-account-view]')) redrawAccount();
  else if ($('#md [data-account]')) showSettings();
  else if ($('#md [data-painel^="ranking-"]')) showRanking($('#md [data-rank][aria-pressed="true"]')?.dataset.rank || 'dia');
}

/**
 * Escolher ou trocar o apelido do ranking (painel). Na primeira vez (logo depois de entrar), sem
 * voltar e com "Depois"; trocando, com "‹ Amigos e conta".
 * @param {boolean} first primeira escolha, logo depois de entrar
 */
function showNickname(first) {
  const current = profile && profile.nome_escolhido ? profile.nome : '';
  const back = first ? {} : { back: 'Amigos e conta', onBack: () => showAccountHome() };
  // ainda no prazo entre trocas: explica em vez de abrir o campo
  if (!first && profile && profile.troca_em && new Date(profile.troca_em) > Date.now()) {
    openPanel({
      id: 'apelido', title: 'Mudar apelido', ...back,
      body: panelSection('Apelido', `<div class="pn-bloco"><p class="pn-espera">${escapeHtml(nicknameWaitText(profile.troca_em))}</p></div>`, 'apelido',
        '<p class="note">Para o ranking ficar fácil de acompanhar, cada um troca o apelido no máximo uma vez a cada 30 dias.</p>'),
    });
    return;
  }
  const rule = first
    ? 'Escolha com calma: nas primeiras 24 horas dá para corrigir uma vez; depois, o apelido só muda a cada 30 dias.'
    : profile && profile.correcao_ate && new Date(profile.correcao_ate) > Date.now()
      ? 'Esta é a sua correção grátis. Depois dela, o apelido só muda a cada 30 dias.'
      : 'Depois de trocar, a próxima troca só daqui a 30 dias.';
  openPanel({
    id: 'apelido', title: first ? 'Boas-vindas ao ranking!' : 'Mudar apelido', ...back,
    body: `<p class="note pn-intro">${first ? 'Escolha como você vai aparecer no ranking. ' : ''}Seu nome e seu e-mail do Google nunca aparecem: só o apelido.</p>`
      + panelSection('Apelido', `<div class="pn-bloco pn-campo"><label for="nick">Seu apelido</label>
        <input id="nick" class="inp" maxlength="20" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="Seu apelido" aria-describedby="nickRegra nickErr" value="${escapeHtml(current)}">
        <p class="note" id="nickRegra">${rule}</p><p class="note pn-erro" id="nickErr" role="alert"></p></div>`, 'apelido')
      + `<div class="pn-acoes">${first ? '<button class="btn" data-keep>Depois</button>' : ''}<button class="btn pri" data-nick-save>Salvar</button></div>`,
  });
  const input = $('#nick');
  setTimeout(() => input.focus(), 50);
  const save = async () => {
    const r = await setNickname(input.value);
    if (r.erro) {
      $('#nickErr').textContent = r.erro;
      input.setAttribute('aria-invalid', 'true');
      return;
    }
    if (r.trocado) {
      messageDialog({
        title: 'Esse apelido não pode 🙈', icon: PANEL_ICONS.warning, button: 'Entendi', attrs: 'data-keep',
        text: `Apelidos com palavrões, ofensas ou nomes reservados não entram no ranking. Por enquanto, você ficou como <b>${escapeHtml(r.nome)}</b>.`,
        body: '<p class="note">Dá para escolher outro quando quiser, em Amigos e conta → Mudar apelido.</p>',
      });
      return;
    }
    toast('Apelido salvo');
    if (first) closeModal(); else showAccountHome();
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.stopPropagation(); save(); } });
  $('#md').onclick = event => {
    if (event.target.closest('[data-nick-save]')) save();
  };
}

/** Confirmação antes de zerar as estatísticas (não dá para desfazer). Cancelar volta às Configurações. */
function confirmResetStats() {
  const stats = store.get('stats', {});
  const played = Object.values(stats).reduce((sum, s) => sum + ((s && s.played) || 0), 0);
  confirmDialog({
    title: 'Apagar as estatísticas?',
    text: `Zera vitórias, sequências e gráficos de todos os modos${played ? ` (${plural(played, 'partida', 'partidas')} registradas)` : ''}${signedIn() ? ', aqui e na cópia da nuvem' : ''}. Não dá para desfazer. O ranking da Palavra do dia não muda.`,
    confirm: 'Apagar tudo',
    danger: true,
    onConfirm: () => {
      store.set('stats', {});
      if (signedIn()) syncProgress();              // sem isso a nuvem devolveria os números antigos
      toast('Estatísticas apagadas');
      showSettings('dados');
    },
    onCancel: () => showSettings('dados'),
  });
}

/** Confirmação antes de apagar a conta. Cancelar volta para "Amigos e conta". */
function confirmDeleteAccount() {
  confirmDialog({
    title: 'Apagar sua conta?',
    text: 'Isso apaga do servidor sua conta, seu apelido, suas partidas da Palavra do dia e o progresso salvo na nuvem. Não dá para desfazer. O progresso deste aparelho continua aqui.',
    confirm: 'Apagar',
    danger: true,
    onConfirm: () => deleteAccount(),
    onCancel: () => showAccountHome('[data-delacct]'),
  });
}

/** Segundos em "45s", "3min 05s" ou "1h02". */
const formatDuration = s => (s == null ? '' : s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}min ${String(s % 60).padStart(2, '0')}s` : `${Math.floor(s / 3600)}h${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`);

/** Nome com a insígnia (ícone + cor do nome), quando a pessoa tem uma à mostra. */
function nameHtml(name, selo) {
  if (!selo || !isHexColor(selo.c)) return escapeHtml(name);
  const all = [selo, ...(selo.mais || [])];
  const icons = all.map(b => `<span class="selo-i" role="img" aria-label="${escapeHtml(b.n)}" title="${escapeHtml(b.n)}">${escapeHtml(b.i)}</span>`).join('');
  return `<span class="selo${selo.o ? ' dono' : ''}" style="--sc:${safeColor(selo.c)}">${icons} <span class="selo-n">${escapeHtml(name)}</span></span>`;
}

/** Linha de quem tem insígnia: fundo e borda na cor dela (ranking e amigos). */
const highlightAttrs = selo => (selo && isHexColor(selo.c) ? ` data-selo-row${selo.o ? ' data-dono' : ''} style="--sc:${selo.c}"` : '');

/** Linhas de um ranking (posição, nome, insígnias e números). */
function rankingRows(kind, rows, friendsOnly) {
  if (!rows.length) {
    const text = friendsOnly
      ? (kind === 'dia' ? 'Nenhum amigo seu acertou hoje ainda.' : 'Nada por aqui ainda.') + ' Adicione amigos em Amigos e conta.'
      : kind === 'dia' ? 'Ninguém acertou a Palavra do dia ainda. Que tal ser a primeira pessoa?' : 'Ainda não tem ninguém aqui.';
    return `<p class="pn-bloco note loading">${text}</p>`;
  }
  const detail = r => (kind === 'dia' ? `${r.tentativas}/6 · ${formatDuration(r.segundos)}`
    : kind === 'semana' || kind === 'mes' ? `${r.pontos} pts · ${r.dias} ${r.dias === 1 ? 'dia' : 'dias'}`
    : `${r.sequencia} ${r.sequencia === 1 ? 'dia' : 'dias'}`);
  const mine = rows.find(r => r.eu);
  const top = rows.filter(r => r.posicao <= 50);
  const outside = mine && mine.posicao > 50 ? mine : null;
  const medal = p => (p === 1 ? '🥇' : p === 2 ? '🥈' : p === 3 ? '🥉' : p);
  const flag = r => (signedIn() && !r.eu && r.id ? `<button class="rk-flag" data-report="${r.id}" data-name="${escapeHtml(r.nome)}" aria-label="Denunciar o apelido ${escapeHtml(r.nome)}" title="Denunciar apelido">⚑</button>` : '');
  const row = r => `<li class="${r.eu ? 'me' : ''}"${highlightAttrs(r.selo)}><span class="pos">${medal(r.posicao)}</span><span class="nm">${r.id ? `<button class="rk-name" data-card="${r.id}" aria-label="Ver o cartão de ${escapeHtml(r.nome)}">${nameHtml(r.nome, r.selo)}</button>` : nameHtml(r.nome, r.selo)}${r.eu ? ' <em>(você)</em>' : ''}</span><span class="dt">${detail(r)}</span>${flag(r)}</li>`;
  const you = mine ? `<p class="pn-bloco rk-you">Você está em <b>${mine.posicao}º</b></p>` : '';
  return `${you}<ol class="rank">${top.map(row).join('')}${outside ? `<li class="gap" aria-hidden="true">⋯</li>${row(outside)}` : ''}</ol>`;
}

/** Confirmação antes de denunciar um apelido. */
function confirmReport(id, name, kind) {
  confirmDialog({
    title: 'Denunciar apelido?',
    text: `O apelido <b>${escapeHtml(name)}</b> é ofensivo ou impróprio?`,
    extra: '<p class="note">Quando várias pessoas denunciam o mesmo apelido, ele é trocado na hora por um apelido neutro. Denúncias falsas não adiantam: uma pessoa sozinha não troca nada.</p>',
    icon: ICONS.flag, confirm: 'Denunciar', danger: true,
    onConfirm: async () => { await reportNickname(id); showRanking(kind); },
    onCancel: () => showRanking(kind),
  });
}

/** Ícones das linhas de amigos (traços de 24×24). */
const FRIEND_ICONS = {
  decline: '<path d="M6 6l12 12M18 6L6 18"/>',
  remove: '<path d="M16 19c-.8-2.6-2.7-4-5-4s-4.2 1.4-5 4M11 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM16 9h5"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.8-3.5 3.2-5.5 6-5.5s5.2 2 6 5.5M16 6.5a3 3 0 0 1 0 5.5M18 14.5c1.7.6 2.7 2.4 3 5.5"/>',
  sent: '<path d="M4 12l16-8-6 16-3-7zM11 13l9-9"/>',
};

/** Amigos que aparecem em Amigos e conta; com mais, "Ver todos os amigos" abre a tela própria. */
const FRIEND_PREVIEW = 5;
/** Com mais amigos que isso, a tela "Seus amigos" ganha a busca. */
const FRIEND_SEARCH_FROM = 10;
/** A partir de quantos amigos o campo de adicionar mostra "N de 50". */
const FRIEND_COUNT_FROM = 40;
/** "Visto há pouco": até uma semana (depois disso a situação nem aparece). */
const FRIEND_RECENT_MS = 7 * 86400000;

/**
 * Linha de uma pessoa (pedido, amigo, pedido enviado): inicial, nome com o ID (o nome abre o cartão), situação embaixo e
 * os botões no fim (sem espaço, eles descem; o nome nunca fica espremido).
 * @param {object} p pessoa ({ nome, codigo, selo })
 * @param {string} buttons HTML dos botões do fim
 * @param {string} [meta] situação (HTML já escapado)
 * @param {string} [attrs] atributos a mais no <li>
 */
const friendRowHtml = (p, buttons, meta = '', attrs = '') => `<li class="pn-linha pn-pessoa"${highlightAttrs(p.selo)}${attrs ? ` ${attrs}` : ''}>${panelAvatar(p.nome)}`
  + `<span class="pn-tx"><b>${p.codigo
    ? `<button class="rk-name" data-fcard="${escapeHtml(p.codigo)}" aria-label="Ver o cartão de ${escapeHtml(p.nome)}">${nameHtml(p.nome, p.selo)}</button>`
    : nameHtml(p.nome, p.selo)} <em>#${escapeHtml(p.codigo)}</em></b>${meta ? `<small>${meta}</small>` : ''}</span>`
  + `<span class="pn-fim">${buttons}</span></li>`;

/** O amigo está com o jogo aberto agora? (o "Jogar" dele fica em destaque) */
const friendOnline = p => Boolean(p.visto && Date.now() - new Date(p.visto).getTime() < ONLINE_WINDOW_MS);

/** Quando o amigo foi visto, se foi há pouco (0 se não foi ou se ele não mostra). */
const friendSeenRecently = p => {
  const at = p.visto ? new Date(p.visto).getTime() : 0;
  return at && Date.now() - at < FRIEND_RECENT_MS ? at : 0;
};

/** Ordem dos amigos: online, depois os vistos há pouco (do mais recente) e o resto em ordem alfabética. */
const sortFriends = list => [...list].sort((a, b) => (friendOnline(b) - friendOnline(a))
  || (friendSeenRecently(b) - friendSeenRecently(a))
  || String(a.nome).localeCompare(String(b.nome), 'pt-BR', { sensitivity: 'base' }));

/** Texto de busca de um amigo: apelido e ID, sem acento nem maiúscula. */
const friendSearchText = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[#\s]+/g, ' ').trim();

/** Lista de linhas de pessoas dentro do cartão da seção. */
const friendListHtml = (rows, attrs = '') => `<ul class="pn-lista pn-amigos"${attrs ? ` ${attrs}` : ''}>${rows.join('')}</ul>`;

/** Linha de um amigo: situação, "Jogar" (em destaque se está online) e remover. */
function friendItemHtml(p) {
  const code = escapeHtml(p.codigo), name = escapeHtml(p.nome);
  const meta = [friendStatusHtml(p.visto).replace(/\s*·\s*$/, ''), p.jogou_hoje ? '✓ jogou hoje' : '', p.sequencia ? `🔥 ${p.sequencia}` : ''].filter(Boolean).join(' · ');
  return friendRowHtml(p,
    `<button class="btn${friendOnline(p) ? ' pri' : ''}" data-finvite="${code}" data-fname="${name}" aria-label="Chamar ${name} para jogar">Jogar</button>`
    + `<button class="pn-ib" data-fremove="${code}" data-fname="${name}" aria-label="Remover ${name} dos amigos">${svgIcon(FRIEND_ICONS.remove)}</button>`,
    meta, `data-busca="${escapeHtml(friendSearchText(`${p.nome} ${p.codigo}`))}"`);
}

/** Linha de um pedido enviado, com "Cancelar". */
const sentRequestHtml = p => friendRowHtml(p,
  `<button class="btn" data-fcancel="${escapeHtml(p.codigo)}" aria-label="Cancelar o pedido para ${escapeHtml(p.nome)}">Cancelar</button>`, 'Esperando a resposta');

/**
 * Seções de amigos da janela Amigos e conta: pedidos para você (sempre no topo), uma prévia com até
 * 5 amigos (com mais, "Ver todos os amigos") e adicionar pelo ID. Os pedidos enviados ficam na tela
 * "Seus amigos". `r` é a resposta de loadFriends (null enquanto carrega).
 * @param {object|null} r lista do servidor ({ recebidos, amigos, enviados } ou { semRede })
 * @param {string} [error] erro do campo "ID do amigo"
 */
function friendSectionsHtml(r, error = '') {
  let sections = '';
  const ready = r && !r.semRede;
  if (!ready) {
    sections = panelSection('Seus amigos', `<div class="pn-bloco note">${r ? 'Sem conexão agora.' : 'Carregando…'}</div>`, 'amigos');
  } else {
    if (r.recebidos.length) {
      sections += panelSection(`Pedidos para você (${r.recebidos.length})`, friendListHtml(r.recebidos.map(p => friendRowHtml(p,
        `<button class="btn pri" data-faccept="${escapeHtml(p.codigo)}" aria-label="Aceitar o pedido de ${escapeHtml(p.nome)}">Aceitar</button>`
        + `<button class="pn-ib" data-fdecline="${escapeHtml(p.codigo)}" aria-label="Recusar o pedido de ${escapeHtml(p.nome)}">${svgIcon(FRIEND_ICONS.decline)}</button>`,
        'Pedido de amizade'))), 'pedidos');
    }
    const total = r.amigos.length;
    const preview = total ? friendListHtml(sortFriends(r.amigos).slice(0, FRIEND_PREVIEW).map(friendItemHtml))
      : '<div class="pn-bloco note">Nenhum ainda. Passe o seu ID e adicione o dos amigos aqui embaixo.</div>';
    const more = total > FRIEND_PREVIEW
      ? panelRow({ title: `Ver todos os amigos (${total})`, sub: r.enviados.length ? `Com a busca e os pedidos enviados (${r.enviados.length})` : 'Com a busca por apelido ou ID',
        icon: FRIEND_ICONS.people, attrs: 'data-friends-all' })
      : r.enviados.length
        ? panelRow({ title: `Pedidos enviados (${r.enviados.length})`, sub: 'Esperando a resposta', icon: FRIEND_ICONS.sent, attrs: 'data-friends-all="enviados"' }) : '';
    sections += panelSection(`Seus amigos (${total})`, preview + more, 'amigos');
  }
  const count = ready ? r.amigos.length : 0;
  const counter = count >= FRIEND_COUNT_FROM
    ? `<p class="note pn-contador" id="fCount">${count > FRIEND_LIMIT ? `${count} amigos (o limite agora é ${FRIEND_LIMIT})` : `${count} de ${FRIEND_LIMIT} amigos`}</p>` : '';
  const field = `<div class="pn-bloco pn-campo"><label for="fid">ID do amigo</label>
    <div class="pn-campo-linha"><input id="fid" class="inp" placeholder="#ABC123" maxlength="8" autocomplete="off" spellcheck="false" autocapitalize="characters"
      inputmode="text" enterkeyhint="go" aria-describedby="${counter ? 'fCount ' : ''}fErr" aria-invalid="${error ? 'true' : 'false'}"><button class="btn pri" data-fadd>Adicionar</button></div>
    ${counter}<p class="note pn-erro" id="fErr" role="alert">${escapeHtml(error)}</p></div>`;
  return sections + panelSection('Adicionar amigo', field, 'adicionar',
    '<p class="note">Passe o seu ID para os amigos e adicione o deles. Amigos aparecem juntos na aba <b>Amigos</b> do ranking.</p>');
}

/**
 * Corpo da tela "Seus amigos": a lista completa (online, vistos há pouco, depois em ordem
 * alfabética) e, embaixo, os pedidos enviados recolhidos.
 * @param {object|null} r lista do servidor
 * @param {boolean} sentOpen abre os pedidos enviados
 */
function friendsListBodyHtml(r, sentOpen) {
  if (!r || r.semRede) return panelSection('Amigos', `<div class="pn-bloco note">${r ? 'Sem conexão agora.' : 'Carregando…'}</div>`, 'lista');
  const list = r.amigos.length
    ? friendListHtml(sortFriends(r.amigos).map(friendItemHtml), 'id="fLista"')
      + '<p class="pn-bloco note" id="fNada" hidden>Nenhum amigo encontrado. Confira o apelido ou o ID.</p>'
    : '<div class="pn-bloco note">Nenhum amigo ainda. Adicione pelo ID em Amigos e conta.</div>';
  let html = panelSection(`Amigos (${r.amigos.length})`, list, 'lista');
  if (r.enviados.length) {
    html += panelSection('Esperando resposta', `<details class="pn-det" id="fEnviados"${sentOpen ? ' open' : ''}>`
      + `<summary class="pn-linha pn-toque"><i class="pn-ic" aria-hidden="true">${svgIcon(FRIEND_ICONS.sent)}</i>`
      + `<span class="pn-tx"><b>Pedidos enviados (${r.enviados.length})</b><small>Cancele os que não quer mais</small></span><span class="pn-fim">${svgIcon(CHEVRON_DOWN, 'pn-seta')}</span></summary>`
      + friendListHtml(r.enviados.map(sentRequestHtml)) + '</details>', 'enviados');
  }
  return html;
}

/** Busca da tela "Seus amigos" (com mais de 10): no cabeçalho fixo, filtra na hora, sem servidor. */
const friendSearchHtml = total => `<div class="pn-campo pn-busca"><label for="fBusca">Procurar entre os amigos</label>
  <input id="fBusca" class="inp" type="search" placeholder="Apelido ou #ID" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-describedby="fBuscaN">
  <p class="note" id="fBuscaN" role="status" aria-live="polite">${plural(total, 'amigo', 'amigos')}</p></div>`;

/** Filtra a lista aberta pelo que foi digitado e conta os encontrados (para quem lê e para o leitor de tela). */
function filterFriendList(query) {
  const term = friendSearchText(query);
  const rows = [...document.querySelectorAll('#fLista > li[data-busca]')];
  let shown = 0;
  rows.forEach(row => {
    const match = !term || row.dataset.busca.includes(term);
    row.hidden = !match;
    if (match) shown++;
  });
  const none = $('#fNada'), count = $('#fBuscaN');
  if (none) none.hidden = shown > 0;
  if (count) count.textContent = !term ? plural(rows.length, 'amigo', 'amigos')
    : shown ? `${plural(shown, 'amigo encontrado', 'amigos encontrados')}` : 'Nenhum amigo encontrado';
}

/**
 * Desenha a tela "Seus amigos" com a lista guardada (accountFriends, torneios.js): ir e voltar entre
 * as telas não pergunta de novo ao servidor.
 * @param {object} [options]
 * @param {boolean} [options.first] primeira vez (sem manter o clique da janela)
 * @param {boolean} [options.sent] abre os pedidos enviados e rola até eles
 */
function drawFriendsList({ first = false, sent = false } = {}) {
  const r = accountFriends;
  const query = $('#fBusca') ? $('#fBusca').value : '';
  const search = r && !r.semRede && r.amigos.length > FRIEND_SEARCH_FROM;
  openPanel({
    id: 'amigos', title: 'Seus amigos', back: 'Amigos e conta', onBack: () => backToAccount(),
    head: search ? friendSearchHtml(r.amigos.length) : '', body: friendsListBodyHtml(r, sent),
    start: sent ? 'enviados' : '', keep: !first,
  });
  const input = $('#fBusca');
  if (!input) return;
  input.addEventListener('input', () => filterFriendList(input.value));
  input.addEventListener('keydown', event => {          // Esc limpa a busca antes de fechar a janela
    if (event.key === 'Escape' && input.value) { event.preventDefault(); event.stopPropagation(); input.value = ''; filterFriendList(''); }
  });
  if (query) { input.value = query; filterFriendList(query); }
}

/**
 * Tela própria da lista de amigos (painel "Seus amigos", com "‹ Amigos e conta"). Usa a lista que
 * a janela Amigos e conta já pediu; aberta de fora (sem a lista), pede uma vez.
 * @param {object} [options]
 * @param {boolean} [options.sent] abre os pedidos enviados
 */
function showFriendsList({ sent = false } = {}) {
  if (!signedIn()) return showAccount();
  const cached = accountFriends && !accountFriends.semRede;
  drawFriendsList({ first: true, sent });
  $('#md').onclick = onAccountClick;                    // torneios.js: os mesmos botões de Amigos e conta
  if (!cached) refreshAccountFriends();
}

/** Adiciona o amigo pelo ID digitado no campo da janela Amigos e conta. */
async function addFriendFromField() {
  const input = $('#fid');
  const code = input ? input.value.trim() : '';
  if (!code) return;
  if (accountFriends && accountFriends.amigos && accountFriends.amigos.length >= FRIEND_LIMIT) {   // nem pergunta ao servidor
    return drawAccount({ error: FRIEND_ERRORS.limite_amigos });
  }
  const r = await addFriend(code);
  if (r.erro) return refreshAccountFriends({ error: r.erro });
  if ($('#fid')) $('#fid').value = '';
  toast(r.amigos ? 'Agora vocês são amigos' : 'Pedido enviado', 2200);
  refreshAccountFriends();
}

/** Botões das linhas de amigos e do campo "ID do amigo" (data-* do botão tocado). */
async function onFriendClick(data) {
  if ('fadd' in data) return addFriendFromField();
  if ('friendsAll' in data) return showFriendsList({ sent: data.friendsAll === 'enviados' });
  if (data.faccept) {
    const r = await answerFriend(data.faccept, true);
    if (r.erro) { toast(r.erro, 3200); return refreshAccountFriends(); }
    toast('Agora vocês são amigos');
    return refreshAccountFriends();
  }
  if (data.fdecline) { await answerFriend(data.fdecline, false); return refreshAccountFriends(); }
  if (data.fcancel) { await removeFriend(data.fcancel); return refreshAccountFriends(); }
  if (data.fcard) {
    const fromList = !!$('#md [data-painel="amigos"]');
    return showPlayerCard(data.fcard, () => (fromList ? showFriendsList() : backToAccount()),
      { byCode: true, backLabel: fromList ? 'Seus amigos' : 'Amigos e conta' });
  }
  if (data.fremove) {
    const name = data.fname || 'essa pessoa';
    const fromList = !!$('#md [data-painel="amigos"]');
    const back = () => (fromList ? showFriendsList() : backToAccount());
    return confirmDialog({
      title: `Remover ${escapeHtml(name)}?`,
      text: 'Vocês deixam de aparecer juntos no ranking dos amigos. Para voltar, é preciso um pedido novo.',
      confirm: 'Remover', danger: true,
      onConfirm: async () => {
        await removeFriend(data.fremove);
        accountFriends = null;                          // a lista mudou: as duas telas pedem de novo
        back();
      },
      onCancel: back,
    });
  }
  if (data.finvite) showInviteChooser(data.finvite, data.fname || 'seu amigo');   // convites.js
}

/** Amigos: abre a tela própria da lista de amigos (de fora, pede a lista ao servidor uma vez). */
function showFriends() {
  if (!isModalOpen()) accountFriends = null;            // janela fechada: a lista guardada já pode estar velha
  showFriendsList();
}

const RANKING_NOTES = {
  dia: 'Quem acertou a Palavra do dia, por tentativas e depois pelo tempo entre o primeiro e o último palpite.',
  semana: 'Últimos 7 dias. Acertar em 1 tentativa vale 6 pontos; em 6, vale 1. Jogar todo dia conta mais.',
  mes: 'Do dia 1 até hoje, com os mesmos pontos da semana. Dá tempo de alcançar quem começou antes.',
  seq: 'Quem está há mais dias seguidos acertando a Palavra do dia.',
};

/** Rótulo da lista de cada ranking. */
const RANKING_TITLES = { dia: 'Palavra do dia · hoje', semana: 'Últimos 7 dias', mes: 'Este mês', seq: 'Dias seguidos acertando' };

let rankingFriends = false;

/**
 * Ranking da Palavra do dia (painel): período (Hoje, Semana, Mês, Sequências) e, com conta, Todos ou
 * Amigos no cabeçalho fixo; a lista rola embaixo. Tocar num nome abre o cartão (‹ Ranking volta).
 */
async function showRanking(kind = 'dia', friendsOnly = rankingFriends && signedIn()) {
  rankingFriends = friendsOnly;
  const periods = Object.entries(RANKINGS).map(([id, r]) => `<button data-rank="${id}" aria-pressed="${id === kind}">${r.label}</button>`).join('');
  const scope = signedIn()
    ? `<div class="seg pn-seg rk-scope" role="group" aria-label="Quem aparece"><button data-scope="todos" aria-pressed="${!friendsOnly}">Todos</button><button data-scope="amigos" aria-pressed="${friendsOnly}">Amigos</button></div>` : '';
  const login = serverEnabled() && !signedIn()
    ? panelSection('Aparecer no ranking', panelRow({ title: 'Entre com Google para aparecer aqui', sub: 'Só o apelido aparece, nunca o seu nome ou e-mail',
      end: `<button class="btn gbtn u-fixed" data-login>${GOOGLE_G}<span>Entrar</span></button>` }), 'entrar') : '';
  openPanel({
    id: `ranking-${kind}`, title: 'Ranking',
    head: `<div class="seg pn-seg rk-periodo" role="group" aria-label="Período">${periods}</div>${scope}`,
    body: panelSection(RANKING_TITLES[kind], '<div id="rkBody"><p class="pn-bloco note loading">Carregando…</p></div>', 'lista',
      `<p class="note">${RANKING_NOTES[kind]}</p>`) + login,
  });
  modalAd('ranking');
  $('#md').onclick = event => {
    const button = event.target.closest('button[data-rank]');
    if (button) return showRanking(button.dataset.rank, friendsOnly);
    const scopeButton = event.target.closest('button[data-scope]');
    if (scopeButton) return showRanking(kind, scopeButton.dataset.scope === 'amigos');
    const report = event.target.closest('button[data-report]');
    if (report) return confirmReport(+report.dataset.report, report.dataset.name, kind);
    const card = event.target.closest('button[data-card]');
    if (card) showPlayerCard(+card.dataset.card, () => showRanking(kind, friendsOnly));
  };
  let rows;
  try { rows = await loadRanking(kind, friendsOnly); } catch (e) { rows = null; }
  const body = $('#rkBody');
  if (!body || !$(`#md [data-rank="${kind}"][aria-pressed="true"]`) || rankingFriends !== friendsOnly) return;   // trocou de aba ou fechou
  body.innerHTML = rows ? rankingRows(kind, rows, friendsOnly) : '<p class="pn-bloco note loading">Sem conexão com o ranking agora.</p>';
}

/* =====================================================================
   JANELA DE NOVIDADES E AVISOS: listas curtas
   As mais recentes ficam abertas; o resto, recolhido (por mês, nas novidades).
   ===================================================================== */

/** Quantas novidades ficam abertas no topo (as não vistas sempre ficam, mesmo passando disso). */
const NEWS_OPEN = 3;
/** Quantos avisos ficam abertos (os não vistos sempre ficam). */
const NOTICES_OPEN = 3;
const MONTH_NAMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Uma novidade: título, data e os itens. A não vista leva o selo "novo" e o destaque. */
function newsEntryHtml(n, unseen, top) {
  return `<section class="news${top ? ' top' : ''}${unseen ? ' nova' : ''}">
    <div class="nh"><b>${escapeHtml(n.titulo)}</b>${unseen ? '<span class="tag">novo</span>' : ''}<small>${newsDate(n.data)}</small></div>
    <ul>${n.itens.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul></section>`;
}

/** "Dezembro de 2026" a partir de 'AAAA-MM-DD…'. */
const monthLabel = iso => {
  const name = MONTH_NAMES[Number(iso.slice(5, 7)) - 1];
  return `${name[0].toUpperCase()}${name.slice(1)} de ${iso.slice(0, 4)}`;
};

/**
 * Lista de novidades curta: as 3 mais recentes abertas (mais as não vistas, que vêm no topo, com
 * destaque) e o resto em "Ver anteriores", agrupado por mês, cada mês recolhível.
 * @param {Array} list NOVIDADES (da mais nova para a mais antiga)
 * @param {string} seenBefore data da última novidade vista ('' na primeira vez)
 */
function newsListHtml(list, seenBefore) {
  const isUnseen = n => !!seenBefore && n.data > seenBefore;
  const open = Math.max(NEWS_OPEN, list.filter(isUnseen).length);
  const recent = list.slice(0, open).map((n, i) => newsEntryHtml(n, isUnseen(n), i === 0)).join('');
  const older = list.slice(open);
  if (!older.length) return recent;
  const months = [];
  older.forEach(n => {
    const key = n.data.slice(0, 7);
    if (!months.length || months[months.length - 1].key !== key) months.push({ key, items: [] });
    months[months.length - 1].items.push(n);
  });
  const monthsHtml = months.map((m, i) => `<details class="news-mes"${i === 0 ? ' open' : ''}>
      <summary>${monthLabel(m.key)} <small>${plural(m.items.length, 'novidade', 'novidades')}</small></summary>
      ${m.items.map(n => newsEntryHtml(n, false, false)).join('')}</details>`).join('');
  return `${recent}<details class="news-old"><summary>Ver anteriores <small>(${older.length})</small></summary>${monthsHtml}</details>`;
}

/** Um aviso do quadro, com a enquete e o botão dele. */
function noticeCardHtml(a, seen) {
  return `<section class="news ann-card${seen ? '' : ' nova'}">
      <div class="nh"><b>${escapeHtml(a.titulo)}</b>${seen ? '' : '<span class="tag">novo</span>'}<small>até ${tourDate(a.fim)}</small></div>
      <p class="ann-body">${escapeHtml(a.texto)}</p>
      ${pollHtml(a)}
      ${announcementButtonHtml(a).replace('btn pri', 'btn pri sm')}
    </section>`;
}

/** Quadro de avisos curto, na ordem de sempre: os 3 primeiros e os não vistos abertos; o resto em "Ver outros avisos". */
function noticeListHtml(list) {
  const seen = seenAnnouncements();
  const html = a => noticeCardHtml(a, seen.includes(a.id));
  const isOpen = (a, i) => i < NOTICES_OPEN || !seen.includes(a.id);
  const rest = list.filter((a, i) => !isOpen(a, i));
  return list.filter(isOpen).map(html).join('')
    + (rest.length ? `<details class="news-old"><summary>Ver outros avisos <small>(${rest.length})</small></summary>${rest.map(html).join('')}</details>` : '');
}
