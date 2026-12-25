/**
 * Letrada — painéis: o padrão das janelas secundárias (Configurações, Conquistas, Amigos…),
 * no mesmo jeito da gaveta de modos e do menu ☰, e a confirmação curta.
 *
 * - openPanel: gaveta que sobe de baixo no celular e fica centrada no computador, com o
 *   cabeçalho fixo (alça, título, fechar e, se houver, "‹ Voltar" e a fila de atalhos).
 * - Peças de HTML: panelSection, panelRow, panelToggle, panelSegment, panelStat, panelStats, panelTabs,
 *   panelProgress e panelAvatar.
 * - confirmDialog: pergunta curta antes de uma ação (alertdialog).
 * - messageDialog: recado curto no mesmo cartão (comemorações: Tema novo, Um recado, Mensagem enviada).
 *
 * Tudo abre por openModal (js/janelas.js): foco preso, Esc fecha e o foco volta a quem abriu.
 * O visual fica em css/paineis.css. Como usar: guia/aparencia.md ("Painéis").
 *
 * Depende de: tela.js (svgIcon) e janelas.js (openModal, closeModal).
 */

/* =====================================================================
   PAINEL
   ===================================================================== */

/** Ícones dos painéis (traços de 24×24). */
const PANEL_ICONS = {
  back: '<path d="M15 6l-6 6 6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  warning: '<path d="M12 8v5M12 16.5v.01M10.3 3.9L2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
};

/** Distância (px) entre o alto da área que rola e a seção, ao chegar nela por um atalho. */
const PANEL_SCROLL_GAP = 8;

/**
 * Seção pedida por um atalho: fica marcada (mesmo se não chega ao alto) até a pessoa rolar por conta
 * própria. panelWantedTop é a rolagem que o atalho pediu; panelWantedReached diz se ela já chegou lá
 * (a rolagem suave passa por outras posições no caminho).
 */
let panelWanted = '';
let panelWantedTop = 0;
let panelWantedReached = false;
/** O que fazer no "‹ Voltar" do painel aberto. */
let panelOnBack = null;

/** "Conta e dados" → "conta-e-dados": id de seção a partir do título. */
const panelSlug = text => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/<[^>]*>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'secao';

/**
 * Abre um painel (janela secundária no padrão novo).
 * @param {object} options
 * @param {string} options.title título (texto já escapado), em Fraunces no cabeçalho fixo
 * @param {string} options.body conteúdo (HTML), em geral panelSection(...) em sequência
 * @param {Array<[string, string]>} [options.nav] atalhos [id da seção, rótulo]: rolam até a seção e
 *   marcam a que está à vista
 * @param {string} [options.back] rótulo do "‹ Voltar" (sem ele, não há voltar)
 * @param {Function} [options.onBack] o que o "‹ Voltar" faz
 * @param {boolean} [options.wide] mais largo no computador
 * @param {string} [options.id] nome do painel (data-painel): o redesenho do mesmo painel mantém a rolagem
 * @param {string} [options.start] id da seção onde o painel abre (rola até ela, sem animação)
 * @param {boolean} [options.keep] redesenho: mantém o clique da janela (como o keepHandler de openModal)
 * @param {string} [options.head] HTML fixo no cabeçalho, embaixo do título e dos atalhos, que fica à vista
 *   enquanto o corpo rola: abas (panelTabs), filtros (panelSegment sem a linha), o cartão do perfil ou a
 *   prévia do tema. Com abas, o corpo (ou o [role="tabpanel"] que ele tiver) fica ligado à aba marcada
 * @param {string} [options.foot] HTML fixo no pé do painel (o botão principal de um formulário: Jogar, Pronto, Enviar)
 */
function openPanel({ title, body, nav = [], head = '', foot = '', back = '', onBack = null, wide = false, id = '', start = '', keep = false }) {
  const old = $('#md .pn');
  const sameId = old && id && old.dataset.painel === id;
  const scroll = sameId ? old.querySelector('.pn-corpo').scrollTop : 0;
  if (!sameId) panelWanted = '';
  panelOnBack = onBack;
  const backHtml = back
    ? `<button class="backb pn-voltar" data-panel-back>${svgIcon(PANEL_ICONS.back)}${back}</button>` : '';
  const navHtml = nav.length
    ? `<nav class="pn-atalhos" aria-label="Seções">${nav.map(([sec, label]) =>
      `<button class="pn-atalho" data-panel-go="${sec}">${label}</button>`).join('')}</nav>` : '';
  openModal(`<div class="pn${wide ? ' pn-larga' : ''}"${id ? ` data-painel="${id}"` : ''}>
    <header class="pn-topo">${backHtml}<div class="pn-linha-titulo"><h2 class="pn-titulo">${title}</h2>
      <button class="ib pn-x" data-close aria-label="Fechar">${svgIcon(PANEL_ICONS.close)}</button></div>${navHtml}${head ? `<div class="pn-cabeca">${head}</div>` : ''}</header>
    <div class="pn-corpo">${body}</div>${foot ? `<footer class="pn-pe">${foot}</footer>` : ''}</div>`, keep, 'painel');
  const panel = $('#md .pn'), area = panel.querySelector('.pn-corpo');
  linkPanelTabs(panel, area);
  if (start) panelScrollTo(start, false);
  else if (sameId) area.scrollTop = scroll;
  area.addEventListener('scroll', () => requestAnimationFrame(markPanelSection), { passive: true });
  panel.addEventListener('click', onPanelClick);
  markPanelSection();
}

/**
 * Abas no cabeçalho (panelTabs no `head`): liga cada aba ao painel delas. O painel é o
 * [role="tabpanel"] que o corpo já tiver (Torneios: a aba se desenha depois, quando o servidor
 * responde) ou, sem ele, o próprio corpo que rola (Estatísticas). As setas, o Tab só na marcada e os
 * ids das abas vêm de openModal (enhanceModalTabs).
 * @param {HTMLElement} panel o .pn aberto
 * @param {HTMLElement} area o corpo que rola (.pn-corpo)
 */
function linkPanelTabs(panel, area) {
  const tabs = [...panel.querySelectorAll('.pn-cabeca [role="tab"]')];
  if (!tabs.length) return;
  let target = area.querySelector('[role="tabpanel"]');
  if (!target) {
    target = area;
    area.setAttribute('role', 'tabpanel');
  }
  if (!target.id) target.id = 'pnAbaCorpo';
  tabs.forEach(tab => tab.setAttribute('aria-controls', target.id));
  const selected = tabs.find(tab => tab.getAttribute('aria-selected') === 'true') || tabs[0];
  target.setAttribute('aria-labelledby', selected.id);
}

/** Cliques do cabeçalho do painel: atalho para a seção e "‹ Voltar". */
function onPanelClick(event) {
  const go = event.target.closest('[data-panel-go]');
  if (go) {
    panelScrollTo(go.dataset.panelGo, true);
    const heading = $(`#md #pn-${go.dataset.panelGo}-t`);
    if (heading) heading.focus({ preventScroll: true });   // teclado e leitor de tela seguem para a seção
    return;
  }
  if (event.target.closest('[data-panel-back]') && panelOnBack) panelOnBack();
}

/**
 * Rola o painel aberto até a seção (pelo id dado a panelSection) e marca o atalho dela.
 * @param {string} sec id da seção
 * @param {boolean} [smooth] rolagem suave (nunca com "Reduzir animações" nem nos testes rápidos)
 * @returns {boolean} achou a seção
 */
function panelScrollTo(sec, smooth = false) {
  const area = $('#md .pn-corpo'), target = $(`#md #pn-${sec}`);
  if (!area || !target) return false;
  const top = target.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop - PANEL_SCROLL_GAP;
  const still = !smooth || FAST_TESTS || document.documentElement.dataset.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  panelWanted = sec;
  panelWantedTop = Math.round(Math.min(Math.max(0, top), area.scrollHeight - area.clientHeight));
  panelWantedReached = false;
  area.scrollTo({ top: Math.max(0, top), behavior: still ? 'instant' : 'smooth' });
  markPanelSection();
  return true;
}

/**
 * Marca o atalho da seção à vista (aria-current) e põe a sombra do cabeçalho quando a lista rolou.
 * A seção à vista é a última que já passou do alto (no fim da lista, a última). A pedida por um
 * atalho vence (as últimas seções podem não chegar ao alto) até a pessoa rolar para outro lugar ou
 * ela sair de vista: aí volta a valer a seção do alto.
 */
function markPanelSection() {
  const panel = $('#md .pn');
  if (!panel) return;
  const area = panel.querySelector('.pn-corpo'), box = area.getBoundingClientRect();
  panel.classList.toggle('pn-rolou', area.scrollTop > 0);
  const links = [...panel.querySelectorAll('[data-panel-go]')];
  if (!links.length) return;
  const sections = links.map(link => panel.querySelector(`#pn-${link.dataset.panelGo}`));
  let current = 0;
  sections.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().top - box.top <= PANEL_SCROLL_GAP * 3) current = i; });
  if (area.scrollTop > 0 && area.scrollTop + area.clientHeight >= area.scrollHeight - 2) current = links.length - 1;   // no fim, a última
  if (panelWanted) {                                // a pessoa rolou depois do atalho: ele deixa de valer
    const there = Math.abs(area.scrollTop - panelWantedTop) <= 2;
    if (there) panelWantedReached = true;
    else if (panelWantedReached) panelWanted = '';
  }
  const wanted = links.findIndex(link => link.dataset.panelGo === panelWanted);
  if (wanted >= 0 && sections[wanted]) {
    const r = sections[wanted].getBoundingClientRect();
    if (r.top < box.bottom && r.bottom > box.top) current = wanted;
    else panelWanted = '';
  }
  links.forEach((link, i) => {
    if (i === current) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  const active = links[current], nav = active.parentElement;
  if (nav.scrollWidth > nav.clientWidth) {          // atalho marcado sempre à vista na fila
    const left = active.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + active.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = left - PANEL_SCROLL_GAP;
  }
}

/* =====================================================================
   PEÇAS DE HTML
   ===================================================================== */

/**
 * Seção do painel: rótulo em maiúsculas pequenas e um cartão com as linhas.
 * @param {string} title rótulo (texto já escapado)
 * @param {string|string[]} content linhas (panelRow, panelToggle, panelSegment…) ou outro HTML
 * @param {string} [id] id para os atalhos e o `start` (sem ele, sai do título: "Conta e dados" → "conta-e-dados")
 * @param {string} [after] HTML depois do cartão (uma nota curta, por exemplo)
 */
function panelSection(title, content, id = '', after = '') {
  const sec = id || panelSlug(title);
  const html = Array.isArray(content) ? content.join('') : content;
  return `<section class="pn-sec" id="pn-${sec}" aria-labelledby="pn-${sec}-t">
    <h3 class="pn-rotulo" id="pn-${sec}-t" tabindex="-1">${title}</h3><div class="pn-cartao">${html}</div>${after}</section>`;
}

/** Fim da linha: 'seta' (›), 'externo' (↗), '' (nada) ou HTML (interruptor, botão, selo). */
function panelRowEnd(end) {
  if (end === 'seta') return `<span class="pn-fim">${svgIcon(PANEL_ICONS.chevron, 'pn-seta')}</span>`;
  if (end === 'externo') return `<span class="pn-fim">${svgIcon(PANEL_ICONS.external, 'pn-seta')}<span class="u-sr-h">(abre em outra aba)</span></span>`;
  return end ? `<span class="pn-fim">${end}</span>` : '';
}

/**
 * Linha do painel (56 px ou mais): ícone, título, linha de apoio e, no fim, seta, interruptor ou botão.
 * - Com `attrs` (data-*), a linha toda é um botão, com seta no fim; `end` em HTML (um selo, um
 *   contador) entra antes da seta. Botão de ligar e desligar (`aria-pressed` em `attrs`) não tem seta.
 * - Com `href`, a linha é um link (`external`: abre em outra aba, com ↗).
 * - Com um controle no fim (`end` com um .sw ou um .btn), a linha é só o texto e o controle.
 * @param {object} row
 * @param {string} row.title título (texto já escapado)
 * @param {string} [row.sub] linha de apoio (texto já escapado)
 * @param {string} [row.icon] traços do ícone (24×24), como em MORE_ICONS
 * @param {string} [row.emoji] no lugar do ícone, um emoji (texto já escapado), num quadrado maior
 * @param {''|'ok'|'perigo'} [row.tone] cor do fundo do ícone
 * @param {string} [row.end] 'seta', 'externo', '' (nada) ou HTML
 * @param {string} [row.attrs] atributos da linha clicável (ex.: 'data-backup')
 * @param {string} [row.href] link
 * @param {boolean} [row.external] o link abre em outra aba
 * @param {boolean} [row.danger] ação perigosa (título e ícone em --perigo-tx)
 * @param {string} [row.subId] id da linha de apoio (para aria-describedby do controle do fim)
 * @param {string} [row.extra] HTML embaixo da linha de apoio (uma barra de progresso, outra linha)
 * @param {string} [row.cls] classes a mais na linha ('pn-mudo': ainda não alcançada, ícone apagado)
 */
function panelRow({ title, sub = '', icon = '', emoji = '', tone = '', end, attrs = '', href = '', external = false, danger = false, subId = '', extra = '', cls: more = '' }) {
  const toneAttr = tone ? ` data-tone="${tone}"` : '';
  const iconHtml = emoji ? `<i class="pn-ic pn-emoji"${toneAttr} aria-hidden="true">${emoji}</i>`
    : icon ? `<i class="pn-ic"${toneAttr} aria-hidden="true">${svgIcon(icon)}</i>` : '';
  const text = `<span class="pn-tx"><b>${title}</b>${sub ? `<small${subId ? ` id="${subId}"` : ''}>${sub}</small>` : ''}${extra}</span>`;
  const cls = `pn-linha${danger ? ' pn-perigo' : ''}${more ? ` ${more}` : ''}`;
  const control = typeof end === 'string' && /<(button|a|input|select)\b/.test(end);
  if (href) {
    const target = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a class="${cls} pn-toque" href="${href}"${target}${attrs ? ` ${attrs}` : ''}>${iconHtml}${text}${panelRowEnd(end === undefined ? (external ? 'externo' : 'seta') : end)}</a>`;
  }
  if (attrs && !control) {
    const endHtml = end && end !== 'seta' ? end : '';
    const arrow = end === '' || /\baria-pressed=/.test(attrs) ? '' : svgIcon(PANEL_ICONS.chevron, 'pn-seta');
    return `<button class="${cls} pn-toque" ${attrs}>${iconHtml}${text}${endHtml || arrow ? `<span class="pn-fim">${endHtml}${arrow}</span>` : ''}</button>`;
  }
  return `<div class="${cls}">${iconHtml}${text}${panelRowEnd(end || '')}</div>`;
}

/**
 * Linha com interruptor (.sw, role="switch"). A linha de apoio descreve o interruptor.
 * @param {object} row
 * @param {string} row.title título e nome do interruptor (texto já escapado)
 * @param {boolean} row.on ligado?
 * @param {string} row.attrs atributos do interruptor (ex.: 'data-sw="hard"')
 * @param {string} [row.sub] linha de apoio
 * @param {string} [row.icon] ícone
 */
function panelToggle({ title, on, attrs, sub = '', icon = '' }) {
  const subId = sub ? `pn-d-${panelSlug(title)}` : '';
  return panelRow({
    title, sub, icon, subId,
    end: `<button class="sw" role="switch" aria-checked="${!!on}" aria-label="${title}"${subId ? ` aria-describedby="${subId}"` : ''} ${attrs}></button>`,
  });
}

/**
 * Linha com escolha de uma opção entre poucas (botões com aria-pressed, como `segmented`).
 * Os botões levam data-set="name" data-v="valor" (applyFormClick entende).
 * @param {object} row
 * @param {string} row.title título (texto já escapado)
 * @param {string} row.name chave do valor
 * @param {Array<[string|number, string]>} row.options [valor, rótulo]
 * @param {string|number} row.value valor marcado
 * @param {string} [row.sub] linha de apoio
 */
function panelSegment({ title, name, options, value, sub = '' }) {
  const buttons = options.map(([v, label]) =>
    `<button data-set="${name}" data-v="${v}" aria-pressed="${v === value}">${label}</button>`).join('');
  return `<div class="pn-linha pn-linha-seg"><span class="pn-tx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>
    <div class="seg pn-seg" role="group" aria-label="${title}">${buttons}</div></div>`;
}

/**
 * Um número em destaque com o rótulo embaixo (estatísticas, conquistas).
 * @param {string|number} value número (já formatado)
 * @param {string} label rótulo (texto já escapado)
 */
const panelStat = (value, label) => `<div class="pn-num"><b>${value}</b><span>${label}</span></div>`;

/** Fileira de números (panelStat), dentro de uma seção ou solta no corpo. */
const panelStats = items => `<div class="pn-nums">${items.map(([value, label]) => panelStat(value, label)).join('')}</div>`;

/**
 * Abas para o cabeçalho do painel (openPanel({ head })): role="tablist", só a marcada no Tab e as
 * setas ←/→ trocam (openModal). Quem abre o painel trata o clique (o atributo `attr` leva o id).
 * @param {Array<[string, string]>} items [id, rótulo (texto já escapado)]
 * @param {string} current id da aba marcada
 * @param {string} attr atributo de cada aba (ex.: 'data-stats-tab')
 * @param {string} [label] nome do grupo de abas para o leitor de tela
 */
const panelTabs = (items, current, attr, label = '') => `<div class="stabs pn-abas" role="tablist"${label ? ` aria-label="${label}"` : ''}>${items
  .map(([id, text]) => `<button role="tab" ${attr}="${id}" aria-selected="${id === current}">${text}</button>`).join('')}</div>`;

/**
 * Barra de progresso fina (conquistas, metas), com o valor para o leitor de tela.
 * @param {number} value quanto já tem
 * @param {number} max meta
 * @param {string} label nome da barra (texto já escapado)
 */
function panelProgress(value, max, label) {
  const now = Math.max(0, Math.min(value, max));
  return `<span class="pn-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${now}" aria-label="${label}"><i style="width:${max ? Math.round((now / max) * 100) : 0}%"></i></span>`;
}

/**
 * Bolinha com a inicial de uma pessoa (amigos, perfil). Só enfeite: o nome vem escrito ao lado.
 * @param {string} name nome (texto puro: a inicial é escapada aqui)
 * @param {boolean} [mine] a da própria pessoa (no verde do tema)
 */
const panelAvatar = (name, mine = false) => {
  const letter = [...String(name || '').trim()][0] || '?';
  return `<span class="pn-av"${mine ? ' data-tone="ok"' : ''} aria-hidden="true">${escapeHtml(letter.toUpperCase())}</span>`;
};

/* =====================================================================
   CONFIRMAÇÃO CURTA
   ===================================================================== */

/**
 * Pergunta curta antes de uma ação (alertdialog): ícone, título, frase e dois botões.
 * Perigosa: o botão de confirmar fica em vermelho (--perigo) e o foco começa em Cancelar.
 * Cancelar (ou Esc, ou tocar fora) fecha; onCancel, se houver, decide para onde voltar.
 * @param {object} options
 * @param {string} options.title pergunta (texto já escapado)
 * @param {string} [options.text] frase com a consequência (texto já escapado)
 * @param {string} [options.confirm] rótulo do botão de confirmar
 * @param {string} [options.cancel] rótulo do botão de cancelar
 * @param {boolean} [options.danger] ação perigosa (apagar, abandonar)
 * @param {string} [options.icon] traços do ícone; perigosa sem ícone usa o aviso (⚠)
 * @param {string} [options.extra] HTML entre a frase e os botões (um resumo, uma caixa "Não perguntar de novo")
 * @param {Function} options.onConfirm o que fazer ao confirmar (a confirmação já fechou); recebe a janela,
 *   para ler o que estiver em `extra` (ela continua no documento até a próxima janela abrir)
 * @param {Function} [options.onCancel] o que fazer ao cancelar (sem ele, só fecha)
 */
function confirmDialog({ title, text = '', confirm = 'Confirmar', cancel = 'Cancelar', danger = false, icon = '', extra = '', onConfirm, onCancel = null }) {
  const iconPaths = icon || (danger ? PANEL_ICONS.warning : '');
  openModal(`<div class="cf${danger ? ' cf-perigo' : ''}">
    ${iconPaths ? `<i class="cf-ic" aria-hidden="true">${svgIcon(iconPaths)}</i>` : ''}
    <h2 class="cf-titulo">${title}</h2>${text ? `<p class="cf-tx" id="cfTexto">${text}</p>` : ''}
    ${extra ? `<div class="cf-extra">${extra}</div>` : ''}
    <div class="cf-btns"><button class="btn" data-cf-cancel${danger ? ' autofocus' : ''}>${cancel}</button>
      <button class="btn ${danger ? 'perigo' : 'pri'}" data-cf-ok${danger ? '' : ' autofocus'}>${confirm}</button></div></div>`, false, 'confirmar');
  $('#md').onclick = event => {
    if (event.target.closest('[data-cf-ok]')) { const box = $('#md'); closeModal(); onConfirm(box); }
    else if (event.target.closest('[data-cf-cancel]')) { if (onCancel) onCancel(); else closeModal(); }
  };
}

/* =====================================================================
   RECADO CURTO (comemorações e avisos de uma tela só)
   ===================================================================== */

/** Ícones das confirmações e dos recados (traços de 24×24; o coração é o ICONS.heart de tela.js). */
const DIALOG_ICONS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7.3" r="1"/><circle cx="14.5" cy="7.3" r="1"/>',
  login: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l4-4-4-4M14 12H4"/>',
  swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
};

/**
 * Recado curto no mesmo cartão da confirmação (comemoração: Tema novo, Um recado, Mensagem enviada):
 * ícone, título em Fraunces, frase, um conteúdo livre e o botão principal (que fecha, por padrão).
 * É um `dialog` comum (não um alertdialog): Esc, tocar fora e o botão fecham.
 * @param {object} options
 * @param {string} options.title título (texto já escapado)
 * @param {string} [options.text] frase (texto já escapado)
 * @param {string} [options.body] HTML depois da frase (um cartão, a amostra de um tema)
 * @param {string} [options.icon] traços do ícone (DIALOG_ICONS ou outro de 24×24)
 * @param {string} [options.button] rótulo do botão principal
 * @param {string} [options.attrs] atributos do botão principal (o padrão, data-close, só fecha)
 * @param {string} [options.more] outro botão (HTML), antes do principal
 */
function messageDialog({ title, text = '', body = '', icon = '', button = 'Fechar', attrs = 'data-close', more = '' }) {
  openModal(`<div class="cf cf-recado">
    ${icon ? `<i class="cf-ic" aria-hidden="true">${svgIcon(icon)}</i>` : ''}
    <h2 class="cf-titulo">${title}</h2>${text ? `<p class="cf-tx">${text}</p>` : ''}${body}
    <div class="cf-btns">${more}<button class="btn pri" ${attrs} autofocus>${button}</button></div></div>`, false, 'recado');
}
