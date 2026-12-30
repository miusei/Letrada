/**
 * Letrada — janelas: abrir e fechar, fim de partida, ajuda (Como jogar),
 * estatísticas, coleção de palavras, formulários (Personalizar, coop, versus)
 * e o menu de modos.
 *
 * Depende de: tela.js (ícones, render) e o que tela.js usa.
 */

/* =====================================================================
   JANELAS
   ===================================================================== */

const CLOSE_BUTTON = `<button class="ib x" data-close aria-label="Fechar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;

/**
 * Abre a janela com o conteúdo dado.
 * Foco: ao abrir, vai para o título (ou para o campo com `autofocus`) e o que está por trás fica
 * inerte; num redesenho, volta para o mesmo controle; ao fechar, volta ao botão que abriu.
 * @param {string} html
 * @param {boolean} [keepHandler] redesenho de um formulário: mantém o clique e a rolagem
 * @param {''|'gaveta'|'menu'|'painel'|'confirmar'|'recado'} [variant] jeito da janela: 'gaveta' sobe de baixo no
 *   celular (modos); 'menu' é o painel do ☰, preso sob o botão; 'painel' é a gaveta com cabeçalho fixo
 *   (openPanel, js/paineis.js); 'confirmar' é a pergunta curta (confirmDialog); 'recado' é o recado curto
 *   no mesmo cartão (messageDialog). Sem nada, a janela comum.
 */
function openModal(html, keepHandler, variant = '') {
  const panel = $('#md'), wasOpen = isModalOpen();
  setModalVariant(variant);
  if (!keepHandler) { panel.onclick = null; clearLookPreview(); }
  const scroll = panel.scrollTop;
  const active = document.activeElement;
  const focusedKey = wasOpen && panel.contains(active) ? focusKey(active) : null;
  if (!wasOpen) modalOpener = active && active !== document.body && !$('#ov').contains(active) ? active : null;
  panel.innerHTML = CLOSE_BUTTON + html;
  if (keepHandler) panel.scrollTop = scroll;
  $('#ov').classList.add('on');
  nameModal(panel);
  describeModal(panel, variant);
  enhanceModalTabs(panel);
  setModalBackgroundInert(true);
  focusModal(panel, focusedKey);
  onModalChange();                     // anúncio: só as janelas de leitura pedem (publicidade.js)
}

/** Fecha a janela aberta (e solta o tratador de cliques dela). O foco volta a quem abriu. */
function closeModal() {
  const wasOpen = isModalOpen();
  $('#md').onclick = null;
  clearLookPreview();
  $('#ov').classList.remove('on');
  setModalVariant('');
  if (wasOpen) {
    setModalBackgroundInert(false);
    returnModalFocus();
  }
  onModalChange();
  placeToasts();                       // um aviso que ainda está na tela desce para cima do tabuleiro
}

/** Jeitos de janela além da comum (classe no #ov; o CSS fica em css/janelas.css e css/paineis.css). */
const MODAL_VARIANTS = ['gaveta', 'menu', 'painel', 'confirmar', 'recado'];
/** Jeitos que herdam outro: o painel é uma gaveta (sobe de baixo no celular) com cabeçalho fixo; o recado, o cartão da confirmação. */
const MODAL_VARIANT_BASE = { painel: 'gaveta', recado: 'confirmar' };

/** Troca o jeito da janela: só a classe do jeito pedido (e a do jeito de base dele) fica no #ov. */
function setModalVariant(variant) {
  const overlay = $('#ov');
  MODAL_VARIANTS.forEach(name => overlay.classList.toggle(`ov-${name}`, name === variant || name === MODAL_VARIANT_BASE[variant]));
}

/** Papel da janela para o leitor de tela: a confirmação é um alertdialog, descrito pela frase dela. */
function describeModal(panel, variant) {
  const text = variant === 'confirmar' && panel.querySelector('#cfTexto');
  panel.setAttribute('role', variant === 'confirmar' ? 'alertdialog' : 'dialog');
  if (text) panel.setAttribute('aria-describedby', text.id);
  else panel.removeAttribute('aria-describedby');
}

/* ---------- foco nas janelas (teclado e leitor de tela) ---------- */

/** Quem abriu a janela: o foco volta para ele ao fechar. */
let modalOpener = null;

/** O que pode receber foco com Tab (os escondidos e desligados ficam de fora). */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Controles focáveis dentro de um contêiner, na ordem do Tab. */
const focusablesIn = root => [...root.querySelectorAll(FOCUSABLE)]
  .filter(el => el.tabIndex >= 0 && !el.closest('[hidden]') && el.getClientRects().length);

/** Elementos fora da janela que continuam vivos com ela aberta (avisos e textos para o leitor de tela). */
const MODAL_BACKGROUND_KEEP = new Set(['ov', 'toasts', 'sr', 'conn', 'tip', 'upd']);

/** Deixa (ou tira) inerte tudo o que fica por trás da janela: sem foco, sem clique e fora do leitor de tela. */
function setModalBackgroundInert(on) {
  for (const el of document.body.children) {
    if (MODAL_BACKGROUND_KEEP.has(el.id) || /^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(el.tagName)) continue;
    el.inert = on;
  }
}

/** Como achar o "mesmo" controle depois de a janela ser redesenhada: o id ou os atributos data-. */
function focusKey(el) {
  if (el.id) return { id: el.id };
  const data = [...el.attributes].filter(a => a.name.startsWith('data-')).map(a => [a.name, a.value]);
  return data.length ? { tag: el.tagName, data } : null;
}

/** O controle da janela que corresponde a uma chave de focusKey (ou null). */
function findByFocusKey(panel, key) {
  if (key.id) return [...panel.querySelectorAll('[id]')].find(el => el.id === key.id) || null;
  return [...panel.querySelectorAll(key.tag)].find(el => key.data.every(([name, value]) => el.getAttribute(name) === value)) || null;
}

/** Nome da janela para o leitor de tela: o primeiro título dela. */
function nameModal(panel) {
  const title = panel.querySelector('h2') || panel.querySelector('h3');
  if (!title) {
    panel.removeAttribute('aria-labelledby');
    panel.setAttribute('aria-label', 'Janela');
    return;
  }
  if (!title.id) title.id = 'mdTitulo';
  title.tabIndex = -1;                 // recebe o foco ao abrir, sem entrar na ordem do Tab
  panel.removeAttribute('aria-label');
  panel.setAttribute('aria-labelledby', title.id);
}

/** Leva o foco para dentro da janela: o mesmo controle de antes (redesenho), um `autofocus` ou o título. */
function focusModal(panel, key) {
  let target = null;
  if (key) target = findByFocusKey(panel, key);
  if (!target || !target.getClientRects().length) {
    const titleId = panel.getAttribute('aria-labelledby');
    target = panel.querySelector('[autofocus]') || (titleId && document.getElementById(titleId)) || focusablesIn(panel)[0] || null;
  }
  if (!target || target === document.activeElement) return;
  target.focus({ preventScroll: true });
  if (target.matches('input[type="text"], input:not([type]), textarea') && target.value) {
    try { target.setSelectionRange(target.value.length, target.value.length); } catch (e) { /* campo sem seleção */ }
  }
}

/** Devolve o foco ao botão que abriu a janela (se ele ainda existe na tela). */
function returnModalFocus() {
  const back = modalOpener;
  modalOpener = null;
  if (back && back.isConnected && !back.closest('[inert], [hidden]') && back.getClientRects().length) {
    back.focus({ preventScroll: true });
  } else if ($('#ov').contains(document.activeElement)) {
    document.activeElement.blur();
  }
}

/**
 * Abas das janelas (.stabs): cada aba aponta para o painel (aria-controls), só a marcada entra
 * no Tab e as setas ←/→ (e Home/End) trocam de aba.
 */
function enhanceModalTabs(panel) {
  panel.querySelectorAll('[role="tablist"]').forEach((list, n) => {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const body = list.nextElementSibling && list.nextElementSibling.classList.contains('stab-body') ? list.nextElementSibling : null;
    const bodyId = body ? body.id || (body.id = `mdPainel${n}`) : '';
    if (body) body.setAttribute('role', 'tabpanel');
    const selected = Math.max(0, tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true'));
    tabs.forEach((tab, i) => {
      if (!tab.id) tab.id = `mdAba${n}-${i}`;
      if (bodyId) tab.setAttribute('aria-controls', bodyId);
      tab.tabIndex = i === selected ? 0 : -1;
    });
    if (body && tabs[selected]) body.setAttribute('aria-labelledby', tabs[selected].id);
  });
}

/** Teclas das janelas: Tab fica preso dentro da janela e as setas trocam de aba. */
function onModalKeydown(event) {
  if (!isModalOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
  const panel = $('#md');
  if (event.key === 'Tab') {
    const items = focusablesIn(panel), active = document.activeElement;
    if (!items.length) { event.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1];
    if (!panel.contains(active)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
    else if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
    return;
  }
  if (moveInMenu(event)) return;
  const tab = event.target.closest && event.target.closest('#md [role="tab"]');
  const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
  if (!tab || !(event.key in moves)) return;
  event.preventDefault();
  const lists = [...panel.querySelectorAll('[role="tablist"]')], listIndex = lists.indexOf(tab.closest('[role="tablist"]'));
  const tabs = [...lists[listIndex].querySelectorAll('[role="tab"]')], at = tabs.indexOf(tab), step = moves[event.key];
  const next = step === -Infinity ? 0 : step === Infinity ? tabs.length - 1 : (at + step + tabs.length) % tabs.length;
  if (next === at) return;
  tabs[next].click();                  // a janela se redesenha com a aba nova
  const fresh = $('#md').querySelectorAll('[role="tablist"]')[listIndex];
  const target = fresh && fresh.querySelectorAll('[role="tab"]')[next];
  if (target) target.focus();
}
document.addEventListener('keydown', onModalKeydown);

/**
 * Menu dentro da janela (role="menu", como o ☰): ↑/↓ andam pelos itens (e dão a volta), Home e End
 * vão ao primeiro e ao último. Devolve true se a tecla era do menu.
 */
function moveInMenu(event) {
  const menu = event.target.closest && event.target.closest('#md [role="menu"]');
  const moves = { ArrowDown: 1, ArrowUp: -1, Home: -Infinity, End: Infinity };
  if (!menu || !(event.key in moves)) return false;
  event.preventDefault();
  const items = [...menu.querySelectorAll('[role="menuitem"]')].filter(el => el.getClientRects().length);
  if (!items.length) return true;
  const at = items.indexOf(event.target.closest('[role="menuitem"]')), step = moves[event.key];
  const next = step === -Infinity ? 0 : step === Infinity ? items.length - 1 : (at + step + items.length) % items.length;
  items[next].focus();
  return true;
}

/** Há alguma janela aberta? */
const isModalOpen = () => $('#ov').classList.contains('on');

/** Resposta como deve aparecer: em maiúsculas, com acento. */
const wordDisplay = answer => displayLetters(answer.w).join('');
/** A resposta (ou as respostas, separadas por ·) como aparece no fim. */
const answerDisplay = () => allAnswers().map(wordDisplay).join(' · ');
/** Respostas com marcação de resolvida (várias palavras). */
const answersHtml = (typed = false) => {
  if (isMulti()) return `<div class="words">${allAnswers().map((a, b) => `<span class="${isSolved(b) ? 'ok' : 'miss'}">${escapeHtml(wordDisplay(a))}</span>`).join('')}</div>`;
  if (!typed) return `<div class="word">${escapeHtml(answerDisplay())}</div>`;
  // derrota: a resposta aparece "escrita", letra por letra
  return `<div class="word typed" aria-label="${escapeHtml(answerDisplay())}">${[...answerDisplay()].map((ch, i) => `<span style="--i:${i}" aria-hidden="true">${ch === ' ' ? '&nbsp;' : escapeHtml(ch)}</span>`).join('')}</div>`;
};

/** Troca cada cartão "Carregando o significado…" à vista pelo verbete, quando os verbetes chegam. */
function fillPendingVerbetes() {
  document.querySelectorAll('.verbete.carregando').forEach(card => {
    const html = verbeteHtml({ w: card.dataset.vw, n: card.dataset.vn });
    if (html) card.outerHTML = html;
    else card.remove();
  });
}

/** Cartão com o verbete da palavra (classe, sílabas, significado, origem). Vazio se não houver. */
function verbeteHtml(answer) {
  // verbetes ainda chegando (baixados a partir do 1º palpite): "carregando" agora, o cartão quando chegarem
  if (meanings === null && answer && answer.w) {
    loadMeanings().then(fillPendingVerbetes);
    return `<div class="verbete carregando" aria-busy="true" data-vw="${escapeHtml(answer.w)}" data-vn="${escapeHtml(answer.n || '')}">`
      + `<div class="vh"><span class="vs">${escapeHtml(wordDisplay(answer))}</span></div><p class="note">Carregando o significado…</p></div>`;
  }
  const v = meaningOf(answer);
  if (!v || !v.defs || !v.defs.length) {
    // sem verbete no arquivo: pelo menos o link para o dicionário (que também explica as flexões)
    if (!answer || !answer.w) return '';
    const url = 'https://pt.wiktionary.org/wiki/' + encodeURIComponent(answer.w);
    return `<div class="verbete"><div class="vh"><span class="vs">${escapeHtml(wordDisplay(answer))}</span></div>
      <a class="vf" href="${url}" target="_blank" rel="noopener">O que significa? Ver no Wikcionário ↗</a></div>`;
  }
  let tonicUsed = false;
  const syllables = (v.silabas || '').split('·').filter(Boolean).map(s => {
    if (!tonicUsed && v.tonica && s === v.tonica) { tonicUsed = true; return `<u>${escapeHtml(s)}</u>`; }
    return escapeHtml(s);
  }).join('<i>·</i>');
  const defs = v.defs.length > 1
    ? `<ol>${v.defs.map(d => `<li>${escapeHtml(d)}</li>`).join('')}</ol>`
    : `<p>${escapeHtml(v.defs[0])}</p>`;
  const extra = [
    v.etim ? `<p class="vx"><b>Origem:</b> ${escapeHtml(v.etim)}</p>` : '',
    v.sin ? `<p class="vx"><b>Sinônimos:</b> ${escapeHtml(v.sin.join(', '))}</p>` : '',
    v.ant ? `<p class="vx"><b>Antônimos:</b> ${escapeHtml(v.ant.join(', '))}</p>` : '',
  ].join('');
  const link = 'https://pt.wiktionary.org/wiki/' + encodeURIComponent(v.w);
  return `<div class="verbete">
    ${v.base ? `<p class="vbase"><b>${escapeHtml(wordDisplay(answer))}</b> ${v.base === 'forma' ? 'é uma forma de' : 'pode ser uma forma de'} <b>${escapeHtml(v.w)}</b>:</p>` : ''}
    <div class="vh"><span class="vs">${syllables || escapeHtml(v.w)}</span><span class="vc">${escapeHtml(v.classe)}</span></div>
    ${defs}${extra}
    <a class="vf" href="${link}" target="_blank" rel="noopener">Wikcionário · CC BY-SA 4.0 ↗</a>
  </div>`;
}

/** Vitórias somadas de todos os modos das estatísticas. */
const totalWins = () => Object.values(store.get('stats', {})).reduce((sum, s) => sum + ((s && s.wins) || 0), 0);

/** "Próxima conquista" e, na primeira vitória, onde trocar o visual. Vazio quando não cabe. */
function endExtrasHtml() {
  const next = nextAchievement();
  const parts = [];
  if (next) {
    parts.push(`<p class="end-next"><span aria-hidden="true">${next.icon}</span> Próxima conquista: <b>${escapeHtml(next.name)}</b>, ${next.value}/${next.goal}`
      + ` <button class="linkish end-link" data-end-ach>Ver</button></p>`);
  }
  if (game.won && totalWins() === 1) {
    parts.push('<p class="end-next">Dá para trocar o visual do jogo em <button class="linkish end-link" data-appearance>Aparência</button></p>');
  }
  return parts.join('');
}

/** Cartão do ranking no fim da Palavra do dia: ver o ranking e, sem conta, entrar para aparecer nele. */
function endRankingHtml() {
  if (!serverEnabled()) return '';
  const join = signedIn() ? '' : `<div class="end-rank-in"><span class="sub">Entre para aparecer no ranking. É rápido e opcional.</span>
    <button class="btn gbtn btn-sm" data-login>${GOOGLE_G}<span>Entrar</span></button></div>`;
  return `<div class="box end-rank"><button class="btn btn-block" data-ranking>${svgIcon(ICONS.trophy)}Ver o ranking de hoje</button>${join}</div>`;
}

/** Links pequenos do pé da janela do fim: avisar um erro e apoiar. */
function endLinksHtml() {
  const what = isMulti() ? 'estas palavras' : 'esta palavra';
  const links = [
    serverEnabled() ? `<button class="end-link" data-report-word aria-label="Algo errado com ${what}?">${svgIcon(ICONS.flag)}Algo errado?</button>` : '',
    hasDonationMethods() ? `<button class="end-link" data-donate>${svgIcon(ICONS.heart)}Apoie o Letrada</button>` : '',
  ].filter(Boolean);
  return links.length ? `<p class="end-links">${links.join('')}</p>` : '';
}

/** Ícone de compartilhar (seta saindo da caixa). */
const SHARE_ICON = '<path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>';

/** Ícones das linhas que abrem detalhes no fim (traços de 24×24). */
const END_ROW_ICONS = {
  meaning: '<path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM8 7h6"/>',
  stats: '<path d="M6 20V11M12 20V4M18 20v-6"/>',
};

/**
 * Linha do fim que abre um detalhe no lugar (details/summary: teclado e leitor de tela de graça).
 * Todas têm o mesmo `name`, então abrir uma fecha a outra e a janela continua curta.
 */
const endRowHtml = (cls, icon, label, body) => `<details class="end-row ${cls}" name="fim">
  <summary><i aria-hidden="true">${svgIcon(icon)}</i><span>${label}</span>${CHEVRON}</summary>
  <div class="end-row-body">${body}</div></details>`;

/** A sugestão do dia como linha do fim: um toque abre o modo (só na Palavra do dia). */
function endSuggestionRowHtml() {
  const m = suggestedModeOfDay();
  if (!m) return '';
  return `<div class="sugere-modo end-sug"><button class="end-row-btn" data-pick="${m.id}"><i aria-hidden="true">${svgIcon(m.icon || ICONS.themes)}</i>`
    + `<span>Hoje experimente: <b>${escapeHtml(suggestedModeName(m))}</b></span>${CHEVRON}</button></div>`;
}

/** A palavra em casas pequenas (verde na vitória; na derrota, neutra, com "A palavra era"). */
function endWordHtml() {
  if (isMulti()) return answersHtml();
  const letters = displayLetters(game.ans.w);
  const label = game.won ? `A palavra: ${wordDisplay(game.ans)}` : `A palavra era ${wordDisplay(game.ans)}`;
  const tiles = `<span class="end-pal${game.won ? ' ok' : ''}" role="img" aria-label="${escapeHtml(label)}">${letters.map(ch => `<span aria-hidden="true">${escapeHtml(ch)}</span>`).join('')}</span>`;
  return `${game.won ? '' : '<span class="end-era" aria-hidden="true">A palavra era</span>'}${tiles}`;
}

/** Os quadradinhos do resultado (uma palavra só), como no compartilhar. */
function endSquaresHtml() {
  if (isMulti() || game.frase || !game.e.length) return '';
  const names = { c: 'certa', p: 'em outro lugar', a: 'não está' };
  const label = `Seu resultado: ${game.e.map((row, i) => `palpite ${i + 1}, ${row.filter(x => x === 'c').length} certas`).join('; ')}`;
  return `<div class="end-sq" role="img" aria-label="${escapeHtml(label)}" style="--n:${game.L}">${game.e.map(row =>
    row.map(x => `<i class="${x}" title="${names[x]}"></i>`).join('')).join('')}</div>`;
}

/** Linha de 4 números do fim: Sequência, Vitórias, Melhor e, na Palavra do dia, a contagem (senão, Partidas). */
function endNumbersHtml(modeId) {
  const s = store.get('stats', {})[modeId] || emptyStats();
  const winRate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
  const last = modeId === 'daily'
    ? '<div class="end-prox"><b data-countdown></b><span>Próxima</span></div>'
    : `<div><b>${s.played}</b><span>Partidas</span></div>`;
  return `<div class="stats end-nums"><div><b>${s.streak}</b><span>Sequência</span></div><div><b>${winRate}%</b><span>Vitórias</span></div>`
    + `<div><b>${s.best}</b><span>Melhor</span></div>${last}</div>`;
}

/** Etiqueta acima do título: "Palavra do dia nº N" ou o modo. */
function endLabel() {
  if (game.mode === 'daily') return `Palavra do dia ${dailyLabel(game.day)}`;
  if (game.coop) return `${modeName(game.mode)} · ${isOnline() ? 'Online' : 'Neste aparelho'}`;
  return modeName(game.mode);
}

/**
 * Janela de fim de partida, curta (cabe sem rolar no 390×844), sempre nesta ordem: etiqueta e
 * título; o cartão do resultado (palavra, tentativas e quadradinhos); o botão principal
 * (Compartilhar na Palavra do dia, Nova partida nos outros) e, lado a lado, o outro botão e o de
 * imagem; os 4 números; linhas que abrem o verbete, as estatísticas (com ranking e próxima
 * conquista) e a sugestão do dia; no pé, links pequenos.
 */
function showGameEnd() {
  const coop = game.coop;
  const finalPlayer = coop && game.won ? playerName(game.who[game.g.length - 1]) : '';
  const guessesBy = i => game.who.filter(w => w === i).length;
  const title = game.reason === 'time' ? 'Tempo esgotado'
    : game.frase && game.won ? 'Frase completa!'
    : game.won ? (coop ? 'Vocês acertaram!' : 'Você acertou!') : 'Não foi dessa vez';
  const multi = isMulti();
  const phrase = game.frase;
  const daily = game.mode === 'daily';
  const counted = !coop && !game.custom && !game.fx;
  const summary = (phrase ? `${phrase.feitas.length} de ${phrase.alvos.length} palavras · ${plural(phrase.palpites, 'palpite', 'palpites')}`
    : game.won ? `em <b>${game.g.length} de ${availableRows()}</b> tentativas`
    : multi ? `Acertou <b>${solvedCount()} de ${boardCount()}</b> palavras` : `${attemptsText(game.g.length)}, sem acertar`)
    + (game.hints ? ` · ${game.hints} dica${game.hints > 1 ? 's' : ''}` : '')
    + (finalPlayer ? ` · palpite final de ${escapeHtml(finalPlayer)}` : '');
  const result = phrase
    ? `<div class="frase-fim">${phraseStripHtml(true)}<p class="sub">${escapeHtml(phraseOrigin())}</p>${phraseMeaning() ? `<p class="frase-sig"><b>O que quer dizer:</b> ${escapeHtml(phraseMeaning())}</p>` : ''}</div>`
      + (game.won ? '' : `<span class="end-era">A palavra era</span>${answersHtml()}`)
    : endWordHtml();
  const extraLines = [
    !multi && !phrase && game.ans.ctx ? `<p class="sub end-ctx">${escapeHtml(game.ans.ctx)}</p>` : '',
    game.hints && !game.vs ? `<p class="hintsum">${game.hints === 1 ? 'Dica usada' : 'Dicas usadas'}: ${game.log.map(escapeHtml).join(' · ')}</p>` : '',
    coop ? `<div class="team">${[0, 1].map(i =>
      `<span class="p${i}"><i></i>${escapeHtml(playerName(i))}: ${guessesBy(i)} palpite${guessesBy(i) === 1 ? '' : 's'}</span>`).join('')}</div>${roomTallyHtml()}` : '',
    !coop && !counted ? `<p class="note">${game.fx ? 'Partida com efeito secreto' : 'Partida personalizada'}: não entra nas estatísticas.</p>` : '',
  ].join('');
  // Palavra do dia: compartilhar é o principal; nos outros modos, a próxima partida
  const imageButton = `<button class="btn end-img" data-share-image aria-label="Compartilhar como imagem" title="Compartilhar como imagem">${svgIcon(ICONS.image)}</button>`;
  const actions = daily
    ? `<button class="btn pri end-main" data-share>${svgIcon(SHARE_ICON)}Compartilhar</button><button class="btn" data-exit>Jogar mais no Clássico</button>${imageButton}`
    : `<button class="btn pri end-main" data-new>Nova partida</button><button class="btn" data-share>${svgIcon(SHARE_ICON)}Compartilhar</button>${imageButton}`;
  const statsBody = counted
    ? `${distHtml(game.mode, game.won ? game.g.length : 0)}${endExtrasHtml()}${daily ? endRankingHtml() + collectionNudge() : ''}`
    : '';
  const rows = [
    multi || phrase || !game.ans.w ? '' : endRowHtml('end-sig', END_ROW_ICONS.meaning, `O que significa <b>${escapeHtml(wordDisplay(game.ans))}</b>`, verbeteHtml(game.ans)),
    counted ? endRowHtml('end-est', END_ROW_ICONS.stats, daily && serverEnabled() ? 'Estatísticas e ranking de hoje' : 'Estatísticas', statsBody) : '',
    daily ? endSuggestionRowHtml() : '',
  ].join('');
  openModal(`<p class="end-eti">${escapeHtml(endLabel())}</p><h2>${title}</h2>
    <div class="end-res">
      <div class="end-res-main">${result}<p class="end-sum">${summary}</p></div>
      ${endSquaresHtml()}
    </div>
    ${extraLines}
    <div class="btns end-btns end-top">${actions}</div>
    ${counted ? endNumbersHtml(game.mode) : ''}
    ${rows ? `<div class="end-rows">${rows}</div>` : ''}
    ${endLinksHtml()}`);
  $('#md').onclick = event => {
    if (event.target.closest('[data-end-ach]')) showStats('conquistas');
  };
  modalAd('fim');
  updateCountdowns();
  renderGameLog();                       // derrota: a resposta fica sob o tabuleiro
  if (isOnline()) updateRematchUI();     // a outra pessoa pode já ter pedido para jogar de novo
}

/**
 * Linha sob o tabuleiro: as dicas usadas e, depois de uma derrota com uma palavra só, a resposta
 * ("A palavra era FESTA · Ver significado"), que continua à vista depois de fechar a janela.
 */
function renderGameLog() {
  const log = $('#log');
  if (!log || !game) return;
  const hints = prizeNoteHtml() || game.log.map(t => `<span>${escapeHtml(t)}</span>`).join('');
  log.innerHTML = hints + lostAnswerHtml();
}

/** Pista que é prêmio dos jogos do tema Cassino (csSettle anota com 🎰 na frente). */
const isPrizeNote = text => text.startsWith('🎰');

/**
 * Quem ganhou prêmio vê uma linha só ("🎰 Prêmio: 1 revelada · 4 fora · +1 tentativa") no lugar de todas as pistas,
 * para não encolher o tabuleiro: as teclas e as casas já mostram as letras. Tocar mostra o detalhe, com as dicas.
 */
function prizeNoteHtml() {
  const notes = game.log.filter(isPrizeNote);
  if (!notes.length) return '';
  const ids = Object.keys(game.premios || {}), shown = ids.filter(id => /^\d+$/.test(id)).length, out = ids.length - shown;
  const back = notes.join().split('tentativa de volta').length - 1;
  const parts = [
    shown ? `${shown} ${shown === 1 ? 'revelada' : 'reveladas'}` : '',
    out ? `${out} fora` : '',
    back ? `+${back} ${back === 1 ? 'tentativa' : 'tentativas'}` : '',
  ].filter(Boolean).join(' · ');
  return `<button class="log-premio" data-prize-note aria-label="Prêmio: ${parts}. Ver dicas e prêmios">🎰 Prêmio: ${parts}</button>`;
}

/** "A palavra era X · Ver significado" (só depois de perder, com uma palavra só e fora do online). */
function lostAnswerHtml() {
  const show = game.over && !game.won && game.anim < 0 && !isMulti() && !game.frase && !game.corrida && !game.coop && !game.vs
    && game.ans && game.ans.w;
  if (!show) return '';
  return `<span class="lost-ans">A palavra era <b>${escapeHtml(wordDisplay(game.ans))}</b> · <button class="linkish" data-answer-meaning>Ver significado</button></span>`;
}

/** O verbete da resposta (aberto pela linha sob o tabuleiro); "Ver o resultado" volta à janela do fim. */
function showAnswerMeaning() {
  if (!game || !game.ans || !game.ans.w) return;
  openModal(`<div class="sub">A palavra era</div>
    <h2 class="col-title">${escapeHtml(wordDisplay(game.ans))}</h2>
    ${verbeteHtml(game.ans) || '<p class="note">Sem verbete para esta palavra.</p>'}
    <div class="btns"><button class="btn" data-end-back>Ver o resultado</button><button class="btn pri" data-close>Fechar</button></div>`);
  $('#md').onclick = event => { if (event.target.closest('[data-end-back]')) showGameEnd(); };
}
document.addEventListener('click', event => {
  if (event.target.closest && event.target.closest('#log [data-answer-meaning]')) showAnswerMeaning();
  if (event.target.closest && event.target.closest('#log [data-prize-note]')) toast(game.log.join(' | '), 5000);
});

/** No fim da Palavra do dia: a palavra entrou na coleção (e o lembrete de guardar, quando cabe). */
function collectionNudge() {
  const list = parseCollection();
  const today = list.find(e => e.day === game.day);
  if (!today) return '';
  const won = list.filter(e => e.won).length;
  const text = today.won ? `Nova na sua coleção · ${won} ${won === 1 ? 'palavra' : 'palavras'}` : `Registrada na coleção · ${won} ${won === 1 ? 'conquistada' : 'conquistadas'}`;
  return `<button class="col-nudge" data-collection>${svgIcon(ICONS.book)}<span>${text}</span><b>Ver</b></button>${collectionSafetyNote(list.length)}`;
}

/** Abre "Avisar um erro" já com a palavra da partida que acabou; Voltar retorna ao resultado. */
function reportWordProblem() {
  const words = (isMulti() ? allAnswers().map(wordDisplay) : [answerDisplay()]).join(', ');
  showFeedback({ tipo: 'erro', texto: `Palavra: ${words} (${modeName(game.mode)}). O problema: ` }, showGameEnd, 'Resultado');
}

/** Janela de fim de rodada do versus. */
function showRoundEnd() {
  const v = game.vs, last = v.last || { w: -1, reason: 'rows', rp: [0, 0] }, byPoints = v.cfg.fmt === 'points';
  const title = v.matchOver ? `${escapeHtml(playerName(v.champ))} venceu!`
    : last.w >= 0 ? `Rodada de ${escapeHtml(playerName(last.w))}` : 'Ninguém levou a rodada';
  const multi = isMulti();
  const why = multi && last.reason !== 'bank'
    ? `Palavras resolvidas: ${escapeHtml(playerName(0))} ${v.bs[0]} × ${v.bs[1]} ${escapeHtml(playerName(1))}`
      + (v.bs[0] === v.bs[1] && last.w >= 0 ? ' · desempate nos pontos' : '')
    : last.reason === 'solve' ? `${escapeHtml(playerName(last.w))} acertou a palavra`
    : last.reason === 'bank' ? `${escapeHtml(playerName(1 - last.w))} ficou sem tempo no banco` : 'As tentativas acabaram';
  const row = i => `<div class="rs p${i}${v.matchOver && v.champ === i ? ' champ' : ''}"><i></i><span>${escapeHtml(playerName(i))}${lookChipHtml(i)}</span>`
    + (byPoints ? `<em>${last.rp[i] >= 0 ? '+' : ''}${last.rp[i]} na rodada</em>` : '')
    + `<b>${byPoints ? v.score[i] : v.wins[i]}</b></div>`;
  const heading = v.matchOver ? 'Placar final' : byPoints ? `Placar · até ${v.cfg.target}` : `Rodadas · melhor de ${v.cfg.best}`;
  const buttons = v.matchOver
    ? '<button class="btn" data-exit>Sair</button><button class="btn pri" data-new>Revanche</button>'
    : '<button class="btn pri" data-next>Próxima rodada</button>';
  openModal(`<h2>${title}</h2><div class="sub">${why}${v.matchOver ? '' : ` · rodada ${v.round}`}</div>
    ${answersHtml()}${!multi && game.ans.ctx ? `<div class="sub">${escapeHtml(game.ans.ctx)}</div>` : ''}${multi ? '' : verbeteHtml(game.ans)}
    <h3>${heading}</h3><div class="rsl">${row(0)}${row(1)}</div>${v.matchOver ? roomTallyHtml() : ''}
    <div class="btns">${buttons}</div>`);
  modalAd('fim');
  if (v.matchOver && isOnline()) updateRematchUI();
}

/** Link do jogo para o fim de todo compartilhamento (só em http/https), para quem recebe chegar ao jogo. */
function shareLink() {
  return /^https?:$/.test(location.protocol) ? '\n' + location.origin + location.pathname.replace(/index\.html$/, '') : '';
}

/** Texto para compartilhar com os quadradinhos coloridos. */
function shareText() {
  if (game.frase) return phraseShareText();
  const squares = { c: '🟩', p: '🟨', a: '⬛' };
  const players = game.coop ? ` (${game.coop.names.join(' e ')})` : '';
  const score = `${game.won ? game.g.length : 'X'}/${availableRows()}${game.hard ? '*' : ''}`;   // * = modo difícil
  const hints = game.hints ? ` · 💡${game.hints}` : '';
  if (game.mode === 'daily') {
    return `Letrada · Palavra do dia ${dailyLabel(game.day)}${game.deco ? ' ' + game.deco : ''} · ${score}\n` + game.e.map(r => r.map(s => squares[s]).join('')).join('\n') + shareLink();
  }
  if (isMulti()) {
    const boards = boardCount(), words = ` · ${solvedCount()}/${boards} palavras`;
    const line = b => r => (boardEvals(b)[r] ? boardEvals(b)[r].map(s => squares[s]).join('') : '⬜'.repeat(game.L));
    const pair = (b1, b2) => game.g.map((_, r) => line(b1)(r) + '  ' + line(b2)(r)).join('\n');
    const grid = boards === 2 ? pair(0, 1) : pair(0, 1) + '\n\n' + pair(2, 3);
    return `Letrada · ${modeName(game.mode)}${players}${words} · ${score}\n` + grid + shareLink();
  }
  return `Letrada · ${modeName(game.mode)}${players} · ${score}${hints}\n` + game.e.map(r => r.map(s => squares[s]).join('')).join('\n') + shareLink();
}

/** No celular, o compartilhamento do sistema (WhatsApp, mensagens…); no computador, copiar é melhor. */
const prefersSystemShare = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;

/** Compartilha o resultado com os quadradinhos: no celular, pelo sistema; sem ele, copia. */
async function shareResult() {
  const text = shareText();
  if (prefersSystemShare()) {
    // o link vai no campo url (o app de mensagens monta a prévia dele); sai do texto para não aparecer duas vezes
    const tail = shareLink(), body = tail ? text.slice(0, -tail.length) : text;
    try { await navigator.share(tail ? { text: body, url: tail.trim() } : { text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }   // cancelou: nada a fazer
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Resultado copiado');
  } catch (e) {
    // sem acesso à área de transferência: mostra o texto para copiar à mão
    $('#md').insertAdjacentHTML('beforeend', `<textarea rows="${game.e.length + 2}" readonly aria-label="Resultado para copiar">${escapeHtml(text)}</textarea>`);
    $('#md textarea').select();
  }
}

/** Créditos de terceiros (resumo; o texto completo fica em LICENCAS/LEIAME.txt). */
const credits = () => 'Palavras: dicionário do LibreOffice (projeto pythonprobr/palavras, MPL-2.0) e frequências do FrequencyWords, de Hermit Dave (OpenSubtitles, CC BY-SA 4.0), com alterações. QR Code: Kazuhiko Arase (MIT). Verbetes: Wikcionário (CC BY-SA 4.0), com cortes.'
  + ' <a href="LICENCAS/LEIAME.txt" target="_blank" rel="noopener">Ver licenças</a>';

/** Seções da versão completa do Como jogar: [id, rótulo do atalho]. */
const HELP_SECTIONS = [['basico', 'Básico'], ['modos', 'Modos'], ['regras', 'Regras'], ['versus', 'Versus'], ['ajuda', 'Ajuda']];

/**
 * Como jogar (painel). Curto por padrão (o básico para a primeira partida, com o botão de jogar fixo
 * no pé); "Ver todos os modos e regras" abre a versão completa, com atalhos, o "Avisar" e os créditos
 * (que também ficam em Configurações → Sobre).
 */
function showHelp(full = false) {
  const example = (word, index, state) =>
    `<div class="ex">${[...word].map((ch, j) => `<div class="tile ${j === index ? state : ''}">${ch}</div>`).join('')}</div>`;
  const text = html => `<div class="pn-bloco pn-texto">${html}</div>`;
  const basics = panelSection('Como funciona', text(`<p>Descubra a palavra escondida. Cada palpite precisa ser uma palavra válida do modo escolhido.</p>
    ${example('TIGRE', 0, 'c')}<p><b>T</b> está na palavra e na posição certa.</p>
    ${example('PRAIA', 2, 'p')}<p><b>A</b> está na palavra, mas em outra posição.</p>
    ${example('NOITE', 3, 'a')}<p><b>T</b> não está na palavra.</p>
    <p>Não precisa digitar acentos nem ç: eles aparecem quando a letra fica verde.</p>`), 'basico')
    + panelSection('Palavra do dia', text(`<p>Uma palavra de ${DAILY.letters} letras por dia, a mesma para todo mundo, com ${DAILY.attempts} tentativas e sem dicas. Ela muda à meia-noite. Compartilhe o resultado sem entregar a resposta.</p><p>No <b>Clássico</b> e nos outros modos não tem limite: jogue quantas partidas quiser.</p>`), 'dia');
  if (!full) {
    const dailyOpen = game && game.mode === 'daily' && !game.over;
    openPanel({
      id: 'ajuda', title: 'Como jogar',
      body: basics + panelSection('Mais', panelRow({ title: 'Ver todos os modos e regras', sub: 'Dupla e Quadra, temas, torneios, dicas e versus', icon: ICONS.book, attrs: 'data-help-more' }), 'mais'),
      foot: `<button class="btn pri" data-close>${dailyOpen ? 'Jogar a Palavra do dia' : 'Voltar ao jogo'}</button>`,
    });
    return;
  }
  const topic = (title, html) => `<h4>${title}</h4>${html}`;
  openPanel({
    id: 'ajuda-toda', title: 'Como jogar', nav: HELP_SECTIONS, keep: true,
    body: basics
      + panelSection('Modos', text(topic('Várias palavras', '<p>Na Dupla e na Quadra (em Modos de jogo), cada palpite vale para duas ou quatro palavras ao mesmo tempo. O teclado mostra a cor de cada letra em cada palavra, na mesma posição dos tabuleiros. No coop e no versus, escolha "Palavras ao mesmo tempo" na hora de montar a partida.</p>')
        + topic('Temas', '<p>Em Modos de jogo, Comidas e Lugares têm a resposta sempre de um assunto, e o tamanho da palavra muda a cada partida. Nos temas existe uma dica a mais: uma pista sobre a resposta.</p>')
        + topic('Torneios', '<p>Em Modos de jogo → Torneios. <b>Oficiais:</b> todo mundo joga as mesmas palavras dentro do prazo; cada acerto vale de 6 pontos (na 1ª tentativa) a 1 (na 6ª) e o campeão ganha uma insígnia. <b>Entre amigos:</b> mata-mata de 4 ou 8, com um código para convidar; cada confronto tem 48 horas. <b>Neste aparelho:</b> de 2 a 6 pessoas passando o celular, sem internet. Os dois primeiros precisam de conta Google.</p>')), 'modos')
      + panelSection('Regras', text(topic('Escrevendo', '<p>Toque numa casa para escolher onde a próxima letra vai entrar. Tocar numa letra já digitada apaga ela e deixa a casa selecionada. No computador, as setas também movem a seleção. No coop e no versus, toque num palpite já feito para ver quem jogou.</p>')
        + topic('Modo difícil', '<p>Em Configurações, na seção Jogo. Toda letra descoberta precisa entrar nos palpites seguintes: a verde no mesmo lugar, a amarela em algum lugar. O resultado compartilhado leva um <b>*</b>.</p>')
        + topic('Dicas', '<p>Cada dica custa uma tentativa: revelar uma letra, apagar do teclado quatro das letras mais comuns que não estão na palavra ou, nos temas, ver uma pista sobre a resposta. Ao usar, o jogo mostra quantas respostas possíveis sobraram.</p>')
        + topic('Insígnias', '<p>São os símbolos ao lado de alguns nomes no ranking: da equipe, de quem ajudou a testar, de quem apoia e dos campeões de torneio. Toque no nome de alguém para ver o que cada insígnia significa. Quem tem insígnia escolhe até 3 para mostrar e algumas liberam aparências exclusivas.</p>')), 'regras')
      + panelSection('Versus', text(topic('Pontos', `<p>Os dois revezam palpites no mesmo tabuleiro, e cada palpite também ajuda o adversário. Só pontua o que é novo: posição verde descoberta <b>+${VERSUS_POINTS.green}</b>, letra amarela nova <b>+${VERSUS_POINTS.yellow}</b>, no máximo <b>+${VERSUS_POINTS.maxPerGuess}</b> por palpite. Acertar a palavra vale <b>+${VERSUS_POINTS.solve}</b> mais <b>+${VERSUS_POINTS.perUnknown}</b> por posição que ainda não era verde, então acertar cedo vale mais. Quem começa a rodada alterna. Dica custa <b>${VERSUS_POINTS.hint}</b>. Se o tempo da jogada acabar, você perde a vez.</p>`)
        + topic('Deathmatch', `<p>Cada um tem um banco de tempo que só corre na sua vez, além do limite por jogada. Estourar a jogada tira ${DEATHMATCH_PENALTY} s do banco; cada palpite devolve ${DEATHMATCH_BONUS} s. Zerou o banco, perdeu a rodada.</p>`)), 'versus')
      + panelSection('Ajuda', [
        serverEnabled() ? panelRow({ title: 'Achou um erro ou tem uma ideia?', sub: 'Uma palavra que não existe, um significado errado, algo que travou: conte para a gente', icon: ICONS.megaphone, attrs: 'data-feedback="ajuda"' }) : '',
        text(`<p class="foot">Letrada · desenvolvido por <b>Raphael V.</b> (Myusei).<br>${credits()}</p>`),
      ], 'ajuda'),
  });
}

/* ---------- estatísticas ---------- */

/** Gráfico de acertos por tentativa de um modo (a tentativa da partida que acabou em destaque). */
function distChartHtml(modeId, highlightRow) {
  const s = store.get('stats', {})[modeId] || emptyStats();
  const maxRow = Math.max(...Object.keys(s.dist).map(Number), modeRows(modeId)), top = Math.max(1, ...Object.values(s.dist));
  let bars = '';
  for (let i = 1; i <= maxRow; i++) {
    const count = s.dist[i] || 0;
    bars += `<span>${i}</span><i class="${highlightRow === i ? 'me' : count ? '' : 'z'}" style="width:${Math.max(8, (count / top) * 100)}%">${count}</i>`;
  }
  return s.wins ? `<div class="dist">${bars}</div>`
    : '<p class="note dist-empty">Seus acertos aparecem aqui, por tentativa, depois da primeira vitória.</p>';
}

/** Título e gráfico de acertos por tentativa (fim de partida). */
function distHtml(modeId, highlightRow) {
  return `<h3>Acertos por tentativa</h3>${distChartHtml(modeId, highlightRow)}`;
}

/** "1 tentativa" ou "N tentativas". */
const attemptsText = n => (n === 1 ? '1 tentativa' : `${n} tentativas`);

/** Tentativas normais de um modo (para o gráfico ir até o fim: a Dupla tem 7, a Quadra 9). */
function modeRows(modeId) {
  if (modeId === 'daily') return DAILY.attempts;
  const extra = EXTRA_ROWS[modeWords(modeId)] || 0;
  const chosen = Number(lengthPref[modeId]);
  if (chosen) return (ATTEMPTS_BY_LENGTH[chosen] || 6) + extra;
  // "qualquer tamanho" (temas): vai até a palavra mais longa que pode sair
  const items = (WORD_SOURCES[modeSource(modeId)] || {}).items || [];
  const lengths = new Set(items.map(x => x.n.length));
  const most = Math.max(6, ...[...lengths].map(n => ATTEMPTS_BY_LENGTH[n] || 6));
  return most + extra;
}

/** Grupos de modos no seletor das estatísticas. */
const STATS_GROUPS = [
  ['Diário', m => m.id === 'daily'],
  ['Palavras', m => m.id === 'classic' || m.words],
  ['Temas', m => m.theme],
];

/* ---------- coleção de palavras ---------- */

const COLLECTION_REMINDER_AT = 20;   // a partir daqui, quem não tem conta é lembrado de guardar

/** Abas da janela de estatísticas (no cabeçalho do painel). */
const statsTabs = current => panelTabs([['numeros', 'Números'], ['colecao', `Coleção (${parseCollection().filter(e => e.won).length})`],
  ['conquistas', 'Conquistas']], current, 'data-stats-tab', 'Estatísticas');

/** Lembrete para quem não tem conta: a coleção mora só neste aparelho. */
function collectionSafetyNote(count) {
  if (signedIn() || count < COLLECTION_REMINDER_AT) return '';
  return `<p class="note col-safe">Sua coleção fica só neste aparelho. ${serverEnabled() ? '<b>Entre com Google</b> (Configurações) ou ' : ''}use <b>Guardar progresso</b> para não perder.</p>`;
}

/** Corpo da aba Coleção: as palavras do dia, da mais nova para a mais antiga. */
function collectionHtml() {
  const list = parseCollection();
  if (!list.length) {
    return panelSection('Sua coleção', '<p class="pn-bloco note">Cada Palavra do dia que você terminar entra aqui, com o significado. Acertou, fica sua; se escapar, aparece apagadinha.</p>', 'colecao');
  }
  const won = list.filter(e => e.won).length, missed = list.length - won;
  return panelSection('Sua coleção', `<div class="pn-bloco">
    <p class="sub col-sum"><b>${won}</b> ${won === 1 ? 'palavra conquistada' : 'palavras conquistadas'}${missed ? ` · ${missed} ${missed === 1 ? 'escapou' : 'escaparam'}` : ''}</p>
    <div class="col-grid">${list.map(e => `<button class="col-w${e.won ? '' : ' miss'}" data-col-day="${e.day}">
      <b>${escapeHtml(wordDisplay(e))}</b><small>${dailyLabel(e.day)} · ${dayDate(e.day).slice(0, 5)}</small></button>`).join('')}</div></div>`,
  'colecao', collectionSafetyNote(list.length));
}

/** Ícones das linhas da coleção (traços de 24×24). */
const COLLECTION_ICONS = { won: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', missed: '<path d="M7 7l10 10M17 7L7 17"/>' };

/** Uma palavra da coleção: o verbete e quando foi. "‹ Coleção" volta à lista. */
function showCollectionWord(day) {
  const e = parseCollection().find(x => x.day === day);
  if (!e) return showStats('colecao');
  const answer = { w: e.w, n: normalizeWord(e.w) };
  openPanel({
    id: 'palavra', title: escapeHtml(wordDisplay(answer)), back: 'Coleção', onBack: () => showStats('colecao'),
    body: panelSection('Palavra do dia', panelRow({
      title: e.won ? 'Você acertou' : 'Essa escapou', sub: `Palavra do dia ${dailyLabel(e.day)} · ${dayDate(e.day)}`,
      icon: e.won ? COLLECTION_ICONS.won : COLLECTION_ICONS.missed, tone: e.won ? 'ok' : '',
    }), 'dia') + panelSection('Significado', verbeteHtml(answer) || '<p class="pn-bloco note">Sem verbete para esta palavra.</p>', 'significado'),
  });
}

/** Os números e o gráfico de um modo (seções do painel de estatísticas). */
function statsSectionsHtml(modeId) {
  const s = store.get('stats', {})[modeId] || emptyStats();
  const winRate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
  return panelSection('Números', panelStats([[s.played, 'Partidas'], [`${winRate}%`, 'Vitórias'], [s.streak, 'Sequência'], [s.best, 'Melhor']]), 'numeros')
    + panelSection('Acertos por tentativa', `<div class="pn-bloco">${distChartHtml(modeId)}</div>`, 'acertos',
      '<p class="note">Partidas personalizadas, coop e versus não entram aqui.</p>');
}

/** Corpo da aba Números: o modo, os números, o gráfico e o ranking. */
function statsNumbersHtml() {
  const visible = MODES.filter(m => !m.lock && !m.hidden && !m.off);
  const selected = visible.some(m => m.id === mode) ? mode : 'classic';
  const played = id => ((store.get('stats', {})[id] || {}).played || 0);
  const option = m => `<option value="${m.id}"${m.id === selected ? ' selected' : ''}>${escapeHtml(m.name)}${played(m.id) ? ` · ${played(m.id)} ${played(m.id) === 1 ? 'partida' : 'partidas'}` : ''}</option>`;
  const groups = STATS_GROUPS.map(([label, test]) => {
    const items = visible.filter(test);
    return items.length ? `<optgroup label="${label}">${items.map(option).join('')}</optgroup>` : '';
  }).join('');
  return panelSection('Modo', `<div class="pn-bloco pick"><select id="stSel" aria-label="Modo das estatísticas">${groups}</select></div>`, 'modo')
    + `<div id="stBody">${statsSectionsHtml(selected)}</div>`
    + (serverEnabled() ? panelSection('Ranking', panelRow({ title: 'Ranking da Palavra do dia', sub: 'Hoje, na semana, no mês e as sequências',
      icon: ICONS.trophy, attrs: 'data-ranking' }), 'ranking') : '');
}

/** Corpo de cada aba das estatísticas. */
const STATS_BODIES = { numeros: statsNumbersHtml, colecao: collectionHtml, conquistas: () => achievementsHtml() };

/**
 * Estatísticas: painel com três abas no cabeçalho (Números, Coleção e Conquistas). Cada aba tem a
 * própria rolagem; trocar de aba mantém o foco na aba (openModal) e o anúncio que já estava.
 * @param {'numeros'|'colecao'|'conquistas'} [tab]
 */
function showStats(tab) {
  const current = STATS_BODIES[tab] ? tab : 'numeros';
  openPanel({ id: `estatisticas-${current}`, title: 'Estatísticas', head: statsTabs(current), body: STATS_BODIES[current]() });
  modalAd('estatisticas');
  const select = $('#stSel');
  if (select) select.addEventListener('change', event => { $('#stBody').innerHTML = statsSectionsHtml(event.target.value); });
  $('#md').onclick = event => {
    const t = event.target.closest('[data-stats-tab]');
    if (t) return showStats(t.dataset.statsTab);
    const word = event.target.closest('[data-col-day]');
    if (word) showCollectionWord(Number(word.dataset.colDay));
  };
}

/* =====================================================================
   FORMULÁRIOS
   Os campos guardam o valor no objeto de regras `c` e redesenham a janela.
   data-set/data-v = opção, data-step = mais/menos, data-sw = liga/desliga.
   ===================================================================== */

/** Grupo de botões em que só um fica marcado (ex.: tamanho, tempo). */
const segmented = (c, key, options) => `<div class="seg">${options.map(([value, label]) =>
  `<button data-set="${key}" data-v="${value}" aria-pressed="${c[key] === value}">${label}</button>`).join('')}</div>`;

/** Campo numérico com botões − e +. */
const stepper = (c, key, min, max, step, format = x => x) => `<div class="step">
  <button data-step="${key}" data-d="${-step}" data-min="${min}" data-max="${max}" aria-label="Menos"${c[key] <= min ? ' disabled' : ''}>−</button>
  <output aria-live="polite">${format(c[key])}</output>
  <button data-step="${key}" data-d="${step}" data-min="${min}" data-max="${max}" aria-label="Mais"${c[key] >= max ? ' disabled' : ''}>+</button></div>`;

/** Linha com título, descrição e um interruptor. */
const toggle = (c, key, title, subtitle) => `<div class="tg"><div><b class="u-w6">${title}</b>${subtitle ? `<div class="sub">${subtitle}</div>` : ''}</div>
  <button class="sw" role="switch" aria-checked="${!!c[key]}" aria-label="${title}" data-sw="${key}"></button></div>`;

/**
 * Campo de nome. Com `id`, o rótulo é um `<label for>` visível; sem ele, o texto de exemplo
 * também serve de rótulo para leitores de tela.
 */
const nameInput = (key, value, placeholder, id = '') =>
  `<input class="in" data-in="${key}" maxlength="14" autocomplete="off" enterkeyhint="next" value="${escapeHtml(value)}" placeholder="${placeholder}"${id ? ` id="${id}"` : ` aria-label="${placeholder}"`}>`;

/** Tamanho do código de sala (online.js confere de novo ao entrar). */
const ROOM_CODE_LENGTH = 5;

/** Mostra (ou apaga) o erro logo abaixo de um campo, ligado a ele (aria-describedby e aria-invalid). */
function setFieldError(input, errorBox, text) {
  if (!input || !errorBox) return;
  errorBox.textContent = text;
  input.setAttribute('aria-invalid', text ? 'true' : 'false');
  if (text) input.focus();
}

/** Aplica o clique de um campo ao objeto de regras. Devolve true se era um campo. */
function applyFormClick(c, data) {
  if (data.set) {
    const raw = data.v;
    c[data.set] = raw === '' || isNaN(raw) ? raw : +raw;
    return true;
  }
  if (data.step) {
    const key = data.step;
    let value = c[key] + Number(data.d);
    if (key === 'att' && value > 0 && value < 3) value = Number(data.d) > 0 ? 3 : 0; // tentativas: Auto ou de 3 em diante
    c[key] = Math.min(Number(data.max), Math.max(Number(data.min), value));
    return true;
  }
  if (data.sw) { c[data.sw] = !c[data.sw]; return true; }
  return false;
}

/** Copia os nomes digitados para o objeto de regras ("names.0" ou "me"). */
function readNameInputs(c) {
  document.querySelectorAll('#md [data-in]').forEach(input => {
    const [key, index] = input.dataset.in.split('.'), value = input.value.trim().slice(0, 14);
    if (index !== undefined) c[key][+index] = value || `Jogador ${+index + 1}`;
    else c[key] = value;             // o nome do online fica vazio: o jogo pede antes de entrar (missingOnlineName)
  });
}

/**
 * Liga um formulário à janela.
 * @param {object} c objeto de regras sendo editado
 * @param {Function} draw redesenha a janela
 * @param {Object<string, Function>} actions botões com data-<ação> (ex.: data-go)
 */
function bindForm(c, draw, actions) {
  draw();
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (applyFormClick(c, button.dataset)) { readNameInputs(c); draw(); return; }
    for (const action in actions) {
      if (action in button.dataset) { readNameInputs(c); actions[action](button); return; }
    }
  };
}

/** Escolha de fonte de palavras e tamanho (coop e versus). */
function wordFields(c) {
  if (c.src === 'classic' && c.len === 'auto') c.len = 5;
  const sources = Object.entries(WORD_SOURCES).filter(([, s]) => !s.off).map(([key, s]) => [key, s.name]);
  const lengths = (c.src === 'classic' ? [] : [['auto', 'Qualquer']]).concat([4, 5, 6, 7, 8].map(n => [n, n]));
  return `<h3>Palavras</h3>${segmented(c, 'src', sources)}<h3>Tamanho</h3>${segmented(c, 'len', lengths)}`
    + `<h3>Palavras ao mesmo tempo</h3>${segmented(c, 'words', [[1, '1'], [2, '2'], [4, '4']])}`
    + (c.words > 1 ? '<p class="note">Cada palpite vale para todas as palavras. Sem dicas, com tentativas a mais.</p>' : '');
}

const HINT_OPTIONS = [[0, 'Nenhuma'], [1, '1'], [2, '2'], [3, '3']];

/** Personalizar as partidas solo (tempo, tentativas, dicas): painel com "Jogar" fixo no pé. */
function showSoloRules() {
  const c = { ...soloRules };
  const timerRow = () => {
    if (c.timer === 'game') return panelRow({ title: 'Tempo da partida', end: stepper(c, 'tGame', 60, 600, 30, formatClock) });
    if (c.timer === 'move') return panelRow({ title: 'Tempo por jogada', sub: 'Se o tempo acabar, você perde a tentativa', end: stepper(c, 'tMove', 10, 120, 5, formatSeconds) });
    return '';
  };
  const rules = () => panelSection('Regras', [
    panelToggle({ title: 'Regras personalizadas', on: c.custom, attrs: 'data-sw="custom"',
      sub: c.custom ? 'Ligado: escolha abaixo o tempo, as tentativas e as dicas' : 'Desligado: sem tempo, tentativas conforme o tamanho e 2 dicas' }),
  ], 'regras') + (c.custom ? panelSection('Tempo', [
    panelSegment({ title: 'Relógio', name: 'timer', value: c.timer, options: [['off', 'Sem tempo'], ['game', 'Por partida'], ['move', 'Por jogada']] }),
    timerRow(),
  ], 'tempo') + panelSection('Tentativas e dicas', [
    panelRow({ title: 'Tentativas', end: stepper(c, 'att', 0, 10, 1, v => v || 'Auto'), sub: c.att ? 'De 3 a 10' : 'Conforme o tamanho' }),
    panelSegment({ title: 'Dicas por partida', name: 'max', value: c.max, options: HINT_OPTIONS }),
  ], 'tentativas', `<p class="note">${c.att ? 'Tentativas de 3 a 10. Volte ao Auto tirando abaixo de 3.'
    : 'Auto: o jogo escolhe as tentativas conforme o tamanho da palavra (6 para 5 letras). Toque em + para escolher de 3 a 10.'} Partidas personalizadas não entram nas estatísticas.</p>`) : '');
  bindForm(c, () => openPanel({
    id: 'personalizar', title: 'Personalizar', keep: true,
    body: `<p class="note">Vale para o Clássico e os Temas.</p>${rules()}`,
    foot: '<button class="btn pri" data-go>Jogar</button>',
  }), { go: () => { soloRules = c; store.set('solo', c); closeModal(); newGame(); } });
}

/** Campos das regras do jogar junto. */
function coopFields(c) {
  return `${wordFields(c)}${toggle(c, 'custom', 'Personalizar', 'Padrão: sem tempo e 2 dicas')}
  ${c.custom ? `<h3>Tempo</h3>${segmented(c, 'timer', [['off', 'Sem tempo'], ['game', 'Por partida']])}
    ${c.timer === 'game' ? `<div class="u-mt10">${stepper(c, 'tGame', 60, 600, 30, formatClock)}</div>` : ''}
    <h3>Dicas por partida</h3>${segmented(c, 'max', HINT_OPTIONS)}` : ''}`;
}

/** Campos das regras do versus. */
function versusFields(c) {
  const goal = c.fmt === 'points'
    ? segmented(c, 'target', [[10, 'até 10'], [20, 'até 20'], [30, 'até 30']])
    : segmented(c, 'best', [[3, '3 rodadas'], [5, '5 rodadas']]);
  const defaults = c.dm
    ? 'Padrão: banco de 90 a 150 s e 20 a 30 s por jogada, conforme o tamanho'
    : 'Padrão: 30 a 45 s por jogada, conforme o tamanho';
  const timeFields = c.dm
    ? `<h3>Banco de cada jogador</h3>${stepper(c, 'bank', 30, 300, 15, formatSeconds)}
       <h3>Limite por jogada</h3>${stepper(c, 'dmMove', 10, 120, 5, formatSeconds)}
       <h3>Tempo devolvido por palpite</h3>${stepper(c, 'bonus', 0, 5, 1, v => v + ' s')}`
    : `<h3>Tempo por jogada</h3>${stepper(c, 'tMove', 10, 120, 5, formatSeconds)}`;
  return `<h3>Tipo</h3>${segmented(c, 'dm', [[0, 'Normal'], [1, 'Deathmatch']])}
  <p class="note u-mt8">${c.dm ? DEATHMATCH_HELP : 'Normal: tempo por jogada, sem banco de tempo.'}</p>
  <h3>Formato</h3>${segmented(c, 'fmt', [['points', 'Por pontos'], ['best', 'Melhor de']])}
  <div class="u-mt8">${goal}</div>
  ${wordFields(c)}
  ${toggle(c, 'custom', 'Personalizar tempo', defaults)}
  ${c.custom ? timeFields : ''}`;
}

/** Cópia editável das regras de coop/versus (o deathmatch vira 0/1 para os botões). */
function editableRules(kind) {
  const source = kind === 'versus' ? versusRules : coopRules;
  return { ...source, names: [...source.names], dm: source.dm ? 1 : 0 };
}

/** Guarda as regras editadas (o deathmatch volta a ser verdadeiro/falso). */
function saveRules(kind, c) {
  if (kind === 'versus') { versusRules = { ...c, dm: !!c.dm }; store.set('vs', versusRules); }
  else { coopRules = { ...c }; store.set('coop', coopRules); }
}

/** O nome usado no online vale para coop e versus. */
function saveMyName(name) {
  coopRules.me = versusRules.me = name;
  store.set('coop', coopRules);
  store.set('vs', versusRules);
}

/** Título da tela de regras conforme o tipo de partida. */
const setupTitle = kind => (kind === 'versus' ? 'Versus' : 'Jogar junto');

/** Regras do coop ou versus no mesmo aparelho. */
function showLocalSetup(kind) {
  const c = editableRules(kind);
  bindForm(c, () => openModal(`${backButton(kind, setupTitle(kind))}<h2>Neste aparelho</h2>
    <h3>Jogadores</h3><div class="two">${nameInput('names.0', c.names[0], 'Jogador 1')}${nameInput('names.1', c.names[1], 'Jogador 2')}</div>
    ${kind === 'versus' ? versusFields(c) : coopFields(c)}
    <div class="btns"><button class="btn pri" data-go>Começar</button></div>`, true),
  {
    go: () => {
      saveRules(kind, c);
      closeModal();
      leaveOnline(true);
      pauseCurrentGame();                 // a partida solo (com palpite, dica ou letras) fica guardada para voltar
      mode = kind;
      store.set('mode', mode);
      game = null;
      const players = { type: 'local', names: [...c.names], turn: 0 };
      if (kind === 'versus') startMatch(players);
      else newGame('coop', players);
      toast(`${c.names[0]} começa`);
    },
  });
}

/** Criar ou entrar numa sala online. */
function showOnlineSetup(kind) {
  if (isOnline()) {
    openModal(`${backButton(kind, setupTitle(kind))}<h2>Em aparelhos diferentes</h2>
      <p>Vocês estão na sala <b>${escapeHtml(game.coop.room || roomCode)}</b>.</p>
      <div class="btns"><button class="btn" data-leave>Sair da sala</button></div>`);
    return;
  }
  if (currentInviteTarget()) return showCreateRoom(kind);   // chamando um amigo: direto para criar a sala
  const c = editableRules(kind);
  const nick = accountNick();             // com conta, o nome na sala é sempre o apelido
  const draw = () => {
    const nameField = nick
      ? `<div class="acct-name"><b>${escapeHtml(nick)}</b><span class="sub">o apelido da sua conta</span></div>`
      : nameInput('me', c.me, 'Seu nome', 'onName');
    // tela curta: jogar agora (salas abertas), entrar com código e, numa tela à parte, criar a sala
    openModal(`${backButton(kind, setupTitle(kind))}<h2>Em aparelhos diferentes</h2>
      <h3>${nick ? 'Seu nome' : '<label for="onName">Seu nome</label>'}</h3>${nameField}
      <p class="sub u-mt8 u-ink" id="cst" aria-live="polite">${onlineOfflineNote()}</p>
      ${roomServerOn() ? `<div class="box lobby-box"><div class="box-head"><b>Jogar agora</b><button class="btn pri btn-sm" data-quick>Partida rápida</button></div>
        <div id="lobby" class="lobby" aria-live="polite"><p class="note">Procurando salas abertas…</p></div></div>` : ''}
      <div class="box"><label for="jcode"><b>Entrar com código</b></label>
        <div class="two u-mt8"><input class="in code-in" id="jcode" maxlength="${ROOM_CODE_LENGTH}" autocomplete="off" autocapitalize="characters" spellcheck="false"
          inputmode="text" enterkeyhint="go" placeholder="ABC12" aria-describedby="jcodeErr" aria-invalid="false"><button class="btn pri" data-join>Entrar</button></div>
        <p class="field-err" id="jcodeErr" role="alert"></p></div>
      ${menuItem('data-create-room', '<path d="M12 5v14M5 12h14"/>', 'Criar uma sala', 'Você escolhe as regras e passa o código', CHEVRON)}`, true);
    refreshLobby(kind);
    const codeInput = $('#jcode');
    // Enter no código entra na sala; ao digitar de novo, o erro some
    codeInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#md [data-join]').click(); } });
    codeInput.addEventListener('input', () => setFieldError(codeInput, $('#jcodeErr'), ''));
    const nameBox = $('#onName');
    if (nameBox) nameBox.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); codeInput.focus(); } });
  };
  bindForm(c, draw, {
    join: () => {
      const code = $('#jcode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== ROOM_CODE_LENGTH) return setFieldError($('#jcode'), $('#jcodeErr'), `O código tem ${ROOM_CODE_LENGTH} letras ou números`);
      setFieldError($('#jcode'), $('#jcodeErr'), '');
      saveMyName(c.me);
      joinRoom(code);
    },
    quick: () => { saveMyName(c.me); quickMatch(kind); },
    joinOpen: button => { saveMyName(c.me); joinRoom(button.dataset.joinOpen); },
    createRoom: () => { saveMyName(c.me); showCreateRoom(kind); },
  });
}

/** Criar sala (tela à parte): as regras, sala aberta ou não, e o código para passar. */
function showCreateRoom(kind) {
  const c = editableRules(kind);
  let openRoomPref = store.get('openRoom', false);
  const draw = () => {
    const createdRoom = $('#croom')?.innerHTML;   // mantém o código da sala ao redesenhar
    openModal(`<button class="backb" data-online-back>${svgIcon('<path d="M15 6l-6 6 6 6"/>')}Em aparelhos diferentes</button>
      <h2>Criar uma sala</h2>
      <p class="sub u-mt8 u-ink" id="cst" aria-live="polite"></p>
      ${currentInviteTarget() ? `<p class="inv-note">Chamando <b>${escapeHtml(inviteTarget.nome)}</b>: crie a sala e o convite vai na hora.</p>` : ''}
      ${kind === 'versus' ? versusFields(c) : coopFields(c)}
      ${canOpenPublicRoom() && !currentInviteTarget() ? `<div class="tg u-mt8"><div><b class="u-w6">Sala aberta</b><div class="sub">Aparece para quem procurar uma partida</div></div>
        <button class="sw-btn${openRoomPref ? ' on' : ''}" data-open-room role="switch" aria-checked="${openRoomPref}" aria-label="Sala aberta"><i></i></button></div>` : ''}
      <div id="croom"></div><div class="btns"><button class="btn pri" data-host>${currentInviteTarget() ? `Criar sala e chamar ${escapeHtml(inviteTarget.nome)}` : 'Criar sala'}</button></div>`, true);
    if (createdRoom) showRoomCode(null, createdRoom);
  };
  bindForm(c, draw, {
    onlineBack: () => { if (!isOnline() && roomCode) leaveOnline(true); showOnlineSetup(kind); },
    host: () => { saveRules(kind, c); hostRoom(kind, { publica: openRoomPref && !currentInviteTarget() }); },
    openRoom: () => { openRoomPref = !openRoomPref; store.set('openRoom', openRoomPref); draw(); },
    copy: button => copyText(button.dataset.copy, 'Código copiado'),
    shareRoom: button => shareRoomLink(button.dataset.shareRoom),
  });
}

/** Mostra o código da sala criada e esconde o botão "Criar sala". */
function showRoomCode(code, existingHtml) {
  const box = $('#croom');
  if (!box) return;
  box.innerHTML = existingHtml || `<div class="code">${code}</div>
    <p class="sub u-center u-mb10">Aguardando a outra pessoa entrar…</p>
    <div class="two"><button class="btn" data-copy="${code}">Copiar código</button><button class="btn pri" data-share-room="${code}">Enviar link</button></div>`;
  const createButton = $('[data-host]');
  if (createButton) createButton.parentNode.style.display = 'none';
  if (code) sendPendingInvite(code);                 // chamando um amigo da lista (convites.js)
}

/* =====================================================================
   MENU DE MODOS
   ===================================================================== */

const CHEVRON = svgIcon('<path d="M9 6l6 6-6 6"/>', 'ch');
const CHECKMARK = svgIcon('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'ok');

/** Item de menu com ícone, título, descrição e marcador à direita. */
const menuItem = (attrs, icon, title, desc, trailing) =>
  `<button class="mi" ${attrs}><i>${svgIcon(icon)}</i><span><b>${title}</b><small>${desc}</small></span>${trailing}</button>`;

/** Linha de apoio do Speedrun na gaveta de modos (o nome fica em inglês, como nas corridas ao vivo). */
const SPEEDRUN_HELP = 'Contra o relógio. Cada palavra é uma divisão';
/** Linha de apoio do Deathmatch, na escolha do tipo de versus. */
const DEATHMATCH_HELP = 'Deathmatch: cada um tem um banco de tempo que só corre na sua vez. Acabou o banco, perdeu a rodada.';

/** Botão "voltar" para outra tela do menu. */
const backButton = (view, label) =>
  `<button class="backb" data-view="${view}">${svgIcon('<path d="M15 6l-6 6 6 6"/>')}${label}</button>`;
/** "‹ Configurações" no alto da janela (o mesmo voltar das outras telas); attr = o data-* que a janela trata. */
const settingsBackLink = (attr = 'data-settings-back', label = 'Configurações') =>
  `<button class="backb" ${attr}>${svgIcon('<path d="M15 6l-6 6 6 6"/>')}${label}</button>`;

/* ---------- gaveta de modos ---------- */

/** Título da gaveta (e do "voltar" das telas que saem dela). */
const MODES_TITLE = 'Modos de jogo';
/** Ícone da Palavra do dia na gaveta (calendário). */
const DAILY_ICON = '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>';
/** Ícone do Clássico na gaveta (grade). */
const CLASSIC_ICON = '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 4v16M15 4v16M4 9h16M4 15h16"/>';

/**
 * Cartão de modo da gaveta: ícone, nome, uma linha de explicação e, à direita ou no canto, o selo.
 * O modo atual leva aria-current e a marca "Jogando".
 * @param {{attrs: string, icon: string, tone: string, name: string, desc: string, current?: boolean, tag?: string, wide?: boolean}} card
 */
function modeCardHtml({ attrs, icon, tone, name, desc, current = false, tag = '', wide = false }) {
  const mark = current ? `<small class="gv-atual">${CHECKMARK}Jogando</small>` : tag;
  // o modo atual só fecha a gaveta (escolher de novo não recomeça nem "retoma" a mesma partida)
  const action = current && attrs.startsWith('data-pick') ? attrs.replace('data-pick', 'data-close data-modo') : attrs;
  return `<button class="gv-card${wide ? ' gv-larga' : ''}${current ? ' on' : ''}" ${action}${current ? ' aria-current="true"' : ''} data-tone="${tone}">
    <i aria-hidden="true">${svgIcon(icon)}</i><span class="gv-tx"><b>${name}</b><small>${desc}</small></span>${mark}</button>`;
}

/** Os modos "À vontade": Clássico, Frase, Speedrun, Dupla e Quadra e os temas liberados. */
function freeModeCards() {
  const byId = id => MODES.find(m => m.id === id) || {};
  const multiNow = mode === 'dupla' || mode === 'quadra';
  const themes = MODES.filter(m => m.theme && !m.lock && !m.off).map(m => modeCardHtml({
    attrs: `data-pick="${m.id}"`, icon: m.icon, tone: m.id === 'places' ? 'verde' : 'terra', name: escapeHtml(m.name), desc: escapeHtml(m.desc), current: mode === m.id,
  }));
  return [
    modeCardHtml({ attrs: 'data-pick="classic"', icon: CLASSIC_ICON, tone: 'neutro', name: 'Clássico', desc: 'Quantas partidas quiser, de 4 a 8 letras', current: mode === 'classic' }),
    modeCardHtml({ attrs: 'data-pick="frase"', icon: byId('frase').icon, tone: 'ouro', name: 'Frase', desc: 'Complete ditados, uma palavra por vez', current: mode === 'frase' }),
    modeCardHtml({ attrs: 'data-pick="corrida"', icon: byId('corrida').icon, tone: 'tijolo', name: 'Speedrun', desc: SPEEDRUN_HELP, current: mode === 'corrida', tag: newModeTagHtml('corrida') }),
    modeCardHtml({ attrs: 'data-view="multi"', icon: byId('dupla').icon, tone: 'azul', name: 'Dupla e Quadra',
      desc: multiNow ? `Jogando: ${modeName(mode)}` : '2 ou 4 palavras com os mesmos palpites', current: multiNow }),
    ...themes,
  ];
}

/** Os modos "Com amigos": jogar junto, versus (com o Deathmatch) e torneios. */
function friendModeCards() {
  const where = view => (mode === view ? (isOnline() ? 'Jogando online' : 'Jogando neste aparelho') : '');
  return [
    modeCardHtml({ attrs: 'data-view="coop"', icon: ICONS.coop, tone: 'verde', name: 'Jogar junto', desc: where('coop') || 'Uma palavra, em dupla', current: mode === 'coop' }),
    modeCardHtml({ attrs: 'data-view="versus"', icon: ICONS.versus, tone: 'tijolo', name: 'Versus', desc: where('versus') || 'Por pontos ou Deathmatch', current: mode === 'versus' }),
    modeCardHtml({ attrs: 'data-tour-list', icon: ICONS.trophy, tone: 'ouro', name: 'Torneios', desc: 'Oficiais, entre amigos ou neste aparelho', current: mode === 'torneio', wide: true }),
  ];
}

/**
 * Gaveta de modos (substitui o menu "Outros modos"): no celular sobe de baixo, no computador fica
 * centrada. Grupos "Todo dia", "À vontade" e "Com amigos"; o modo atual fica marcado.
 * Abre por openModal: foco preso, Esc fecha e o foco volta ao botão que abriu.
 */
function showModesSheet() {
  const done = dailyDoneToday();
  const daily = modeCardHtml({
    attrs: 'data-pick="daily"', icon: DAILY_ICON, tone: 'dia', name: 'Palavra do dia',
    desc: `A mesma palavra para todo mundo.${serverEnabled() ? ' Vale ranking.' : ''}`, current: mode === 'daily',
    tag: mode === 'daily' ? '' : `<small class="gv-pilula">${done ? 'Jogada' : 'Jogar'}</small>`, wide: true,
  });
  openModal(`<h2>${MODES_TITLE}</h2>
    <h3 class="gv-sec">Todo dia</h3>${daily}
    <h3 class="gv-sec">À vontade</h3><div class="gv-grade">${freeModeCards().join('')}</div>
    <h3 class="gv-sec">Com amigos</h3><div class="gv-grade">${friendModeCards().join('')}</div>`, false, 'gaveta');
}

/**
 * Telas da gaveta de modos. 'root' é a gaveta; as outras são os submenus, que abrem na mesma gaveta.
 * @param {string} view 'root', 'themes', 'multi', 'coop', 'versus', 'local-coop', 'online-versus', …
 */
function showModesMenu(view = 'root') {
  const back = backButton('root', MODES_TITLE);
  if (view === 'root') {
    showModesSheet();
  } else if (view === 'themes') {
    const items = MODES.filter(m => m.theme && !m.off).map(m => menuItem(
      `data-pick="${m.id}"${m.lock ? ' aria-disabled="true"' : ''}`, m.icon, m.name, m.desc,
      m.lock ? '<small class="tag">em breve</small>' : m.id === mode ? CHECKMARK : ''));
    openModal(`${back}<h2>Temas</h2><div class="ml">${items.join('')}</div>`, false, 'gaveta');
  } else if (view === 'multi') {
    const items = MODES.filter(m => m.words).map(m => menuItem(`data-pick="${m.id}"`, m.icon, m.name, m.desc, m.id === mode ? CHECKMARK : ''));
    openModal(`${back}<h2>Dupla e Quadra</h2><p class="sub u-mb14">Cada palpite vale para todas as palavras ao mesmo tempo. Há algumas tentativas a mais e nenhuma dica.</p><div class="ml">${items.join('')}</div>`, false, 'gaveta');
  } else if (view === 'coop' || view === 'versus') {
    const intro = view === 'versus'
      ? `<p class="sub">Mesmo tabuleiro, palpites revezados. Cada palpite seu também ajuda o adversário. Por pontos, melhor de 3 ou 5, ou Deathmatch.</p>
        <p class="note u-mb14">${DEATHMATCH_HELP}</p>`
      : '<p class="sub u-mb14">Vocês dividem o tabuleiro e revezam os palpites. As dicas também são do time.</p>';
    openModal(`${back}<h2>${setupTitle(view)}</h2>${intro}<div class="ml">
      ${menuItem(`data-view="local-${view}"`, ICONS.device, 'Neste aparelho', 'Passem o celular a cada palpite', CHEVRON)}
      ${menuItem(`data-view="online-${view}"`, ICONS.link, 'Em aparelhos diferentes', 'Cada um no seu, com código de sala', isOnline() && mode === view ? CHECKMARK : CHEVRON)}</div>`, false, 'gaveta');
  } else if (view.startsWith('local-')) {
    showLocalSetup(view.slice(6));
  } else if (view.startsWith('online-')) {
    showOnlineSetup(view.slice(7));
  }
}

/* =====================================================================
   MENU ☰ DO CABEÇALHO
   ===================================================================== */

/** Ícones do menu ☰ (traços de 24×24). */
const MORE_ICONS = {
  new: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
  news: '<path d="M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
  talk: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  ach: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/>',
  look: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18c1 0 1.5-.8 1.5-1.6 0-1-.8-1.4-.8-2.4 0-1.1.9-2 2-2H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/>',
  friends: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.8-3.5 3.2-5.5 6-5.5s5.2 2 6 5.5M16 6.5a3 3 0 0 1 0 5.5M18 14.5c1.7.6 2.7 2.4 3 5.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
};

/** O que cada item do menu ☰ faz (a janela fecha antes; o foco volta ao ☰ e a próxima janela parte dele). */
const MORE_ACTIONS = {
  new: () => startNewFromHeader(),
  news: () => showNews(),
  help: () => showHelp(),
  talk: () => showFeedback(null, closeModal, ''),
  ach: () => showStats('conquistas'),
  look: () => showAppearance(),
  friends: () => showAccount(),                 // sem conta, o convite para entrar (torneios.js)
  settings: () => showSettings(),
  support: () => openSupportFromHeader(),
};

/** Item do menu ☰: ícone, nome, uma linha opcional embaixo e, à direita, a bolinha de novidade. */
const moreItemHtml = (id, icon, label, sub = '', dot = false, autofocus = false) =>
  `<button class="mais-it" role="menuitem" data-mais="${id}"${autofocus ? ' autofocus' : ''}><i aria-hidden="true">${svgIcon(icon)}</i>`
  + `<span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span>${dot ? '<em class="mais-dot" aria-hidden="true"></em><span class="sr">, não vista</span>' : ''}</button>`;

/** Põe o painel do ☰ logo abaixo do botão que abriu (sem botão à vista, no canto de cima). */
function placeMoreMenu(anchor) {
  const overlay = $('#ov');
  const rect = anchor && anchor.isConnected && anchor.getClientRects().length ? anchor.getBoundingClientRect() : null;
  overlay.style.setProperty('--mais-topo', `${rect ? Math.round(rect.bottom + 6) : 64}px`);
  overlay.style.setProperty('--mais-dir', `${rect ? Math.max(8, Math.round(innerWidth - rect.right)) : 12}px`);
}

/**
 * Menu ☰ do cabeçalho: um painel sob o botão, com papel de menu (role="menu"). ↑/↓ andam pelos
 * itens, Esc fecha e o foco volta ao ☰ (openModal com o jeito 'menu').
 */
function showMoreMenu() {
  const opener = document.activeElement;
  const news = latestNews();
  const unseen = newsPending();   // a mesma regra da bolinha do ☰ (servicos.js)
  const next = nextAchievement();
  const items = [
    moreItemHtml('new', MORE_ICONS.new, 'Nova partida', '', false, true),
    news || unseen ? moreItemHtml('news', MORE_ICONS.news, 'Novidades', news ? escapeHtml(news.titulo) : '', unseen) : '',
    moreItemHtml('help', MORE_ICONS.help, 'Como jogar'),
    serverEnabled() ? moreItemHtml('talk', MORE_ICONS.talk, 'Fale com a gente', 'Sugestão ou erro', unreadReplies() > 0) : '',
    '<div class="mais-sep" role="separator"></div>',
    moreItemHtml('ach', MORE_ICONS.ach, 'Conquistas', next ? `Próxima: ${escapeHtml(next.name)}, ${next.value}/${next.goal}` : ''),
    moreItemHtml('look', MORE_ICONS.look, 'Aparência', 'Temas, cores e letras'),
    moreItemHtml('friends', MORE_ICONS.friends, 'Amigos e conta', signedIn() ? '' : 'Entre para jogar com amigos'),
    moreItemHtml('settings', MORE_ICONS.settings, 'Configurações'),
    hasDonationMethods() ? `<div class="mais-sep" role="separator"></div>${moreItemHtml('support', ICONS.heart, 'Apoiar o Letrada',
      accountAdFree() ? 'Sua conta já está sem anúncios' : adFreeOfferOn() ? 'Sem anúncios para sempre' : 'Apoie o desenvolvimento').replace('class="mais-it"', 'class="mais-it mais-apoio"')}` : '',
  ].join('');
  placeMoreMenu(opener && opener !== document.body ? opener : null);
  openModal(`<h2 class="u-sr-h">Mais opções</h2><div class="mais" role="menu" aria-label="Mais opções">${items}</div>`, false, 'menu');
  $('#md').onclick = event => {
    const item = event.target.closest('[data-mais]');
    if (!item) return;
    closeModal();
    MORE_ACTIONS[item.dataset.mais]();
  };
}
