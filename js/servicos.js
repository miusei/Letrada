/**
 * Letrada — guardar progresso (exportar e importar), versão e aviso de atualização,
 * novidades, efeitos escondidos, sugestões e erros, e apoio (doações).
 *
 * Depende de: tela.js, janelas.js, servidor.js.
 */

/* =====================================================================
   GUARDAR PROGRESSO (EXPORTAR E IMPORTAR)
   Tudo fica no aparelho: o jogador baixa um arquivo pequeno ou copia um
   código, e no outro aparelho importa. Não passa por servidor nenhum.
   A partida em andamento fica de fora; o resto (estatísticas, sequências,
   segredos, aparência, ajustes) vai junto e substitui o que houver.
   ===================================================================== */

const BACKUP_KEYS = ['stats', 'daily', 'colecao', 'conquistas', 'social', 'secrets', 'abreAlas', 'theme', 'skin', 'anim', 'sound', 'a11y',
  'solo', 'coop', 'vs', 'lens', 'mode', 'seen', 'newsSeen'];
const BACKUP_PREFIX = 'LETRADA1.';

/** Tudo o que vai na cópia de segurança do progresso. */
function backupData() {
  const dados = {};
  for (const key of BACKUP_KEYS) {
    const value = store.get(key, undefined);
    if (value !== undefined) dados[key] = value;
  }
  return { app: 'letrada', formato: 1, data: brasiliaDate(), versao: appVersion ? appVersion.versao : '', dados };
}

/** A cópia de segurança em forma de código para colar em outro aparelho. */
function backupCode() {
  const bytes = new TextEncoder().encode(JSON.stringify(backupData()));
  let binary = '';
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  return BACKUP_PREFIX + btoa(binary);
}

/** Lê um arquivo ou código de progresso. Devolve o objeto ou null se não for válido. */
function parseBackup(text) {
  try {
    text = String(text || '').trim();
    let json = text;
    if (text.startsWith(BACKUP_PREFIX)) {
      const binary = atob(text.slice(BACKUP_PREFIX.length).replace(/\s+/g, ''));
      json = new TextDecoder().decode(Uint8Array.from(binary, ch => ch.charCodeAt(0)));
    }
    const data = JSON.parse(json);
    if (!data || data.app !== 'letrada' || typeof data.dados !== 'object' || !data.dados) return null;
    if (data.formato > 1) return { tooNew: true };
    return data;
  } catch (e) {
    return null;
  }
}

/** Resumo legível do que está num progresso (para o jogador confirmar antes de importar). */
function backupSummary(data) {
  const stats = data.dados.stats || {};
  const played = Object.values(stats).reduce((sum, s) => sum + ((s && s.played) || 0), 0);
  const daily = stats.daily;
  const parts = [`${played} ${played === 1 ? 'partida' : 'partidas'}`];
  if (daily && daily.best) parts.push(`melhor sequência do dia: ${daily.best}`);
  const [y, m, d] = String(data.data || '').split('-');
  return { when: d ? `${d}/${m}/${y}` : 'data desconhecida', text: parts.join(' · ') };
}

/** Baixa a cópia de segurança como arquivo. */
function downloadBackup() {
  const blob = new Blob([JSON.stringify(backupData(), null, 1)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `letrada-progresso-${brasiliaDate()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  toast('Arquivo salvo');
}

/** Restaura uma cópia de segurança. */
function applyBackup(data) {
  for (const key of BACKUP_KEYS) {
    try { localStorage.removeItem('palpite:' + key); } catch (e) { /* ignora */ }
  }
  for (const [key, value] of Object.entries(data.dados)) {
    if (BACKUP_KEYS.includes(key)) store.set(key, value);
  }
  try { localStorage.removeItem('palpite:game'); } catch (e) { /* ignora */ }
  location.reload();
}

/** Ícones da janela Guardar progresso (traços de 24×24). */
const BACKUP_ICONS = {
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19h14"/>',
};

/** Confirmação antes de importar: o resumo do progresso e o aviso de que ele substitui o deste aparelho. */
function confirmImportBackup(data) {
  const sum = backupSummary(data);
  confirmDialog({
    title: 'Importar progresso?',
    text: `Progresso salvo em <b>${escapeHtml(sum.when)}</b>: ${escapeHtml(sum.text)}.`,
    extra: '<p class="note">Isso <b>substitui</b> as estatísticas e os ajustes deste aparelho. A partida em andamento é encerrada.</p>',
    confirm: 'Importar', danger: true,
    onConfirm: () => applyBackup(data),
    onCancel: () => showBackup(),
  });
}

/** Janela de exportar e importar o progresso (painel: Exportar e Importar). */
function showBackup() {
  const row = (title, sub, icon, attrs) => panelRow({ title, sub, icon, attrs, end: '' });
  openPanel({
    id: 'backup', title: 'Guardar progresso', back: 'Configurações', onBack: () => showSettings('dados'),
    body: `<p class="note">Leva suas estatísticas, sequências e aparência para outro aparelho. Fica tudo com você: nada passa por servidor.</p>
      ${panelSection('Exportar deste aparelho', [
        row('Baixar arquivo', 'Um arquivo pequeno para guardar ou mandar para o outro aparelho', BACKUP_ICONS.download, 'data-bk-file'),
        row('Copiar código', 'Um texto que começa com LETRADA1.', ICONS.copy, 'data-bk-copy'),
      ], 'exportar')}
      ${panelSection('Importar em outro aparelho', [
        row('Escolher arquivo', 'O arquivo baixado no outro aparelho', BACKUP_ICONS.upload, 'data-bk-pick'),
        `<div class="pn-bloco"><label class="field-label" for="bkCode">…ou cole aqui o código</label>
          <textarea id="bkCode" rows="3" placeholder="LETRADA1.…" spellcheck="false" autocomplete="off"></textarea>
          <button class="btn pri btn-block" data-bk-code>Importar código</button></div>`,
      ], 'importar')}
      <input type="file" id="bkFile" accept=".json,application/json,text/plain" hidden>`,
  });
  const useText = text => {
    const data = parseBackup(text);
    if (!data) return toast('Esse não é um progresso válido do Letrada', 2600);
    if (data.tooNew) return toast('Esse progresso é de uma versão mais nova. Atualize o jogo primeiro', 3000);
    confirmImportBackup(data);
  };
  $('#bkFile').onchange = event => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (file.size > 2e6) return toast('Esse arquivo não é de progresso do Letrada');
    file.text().then(useText);
  };
  $('#md').onclick = event => {
    const data = (event.target.closest('button') || {}).dataset;
    if (!data) return;
    if ('bkFile' in data) downloadBackup();
    else if ('bkCopy' in data) {
      const code = backupCode();
      const showInBox = () => { const box = $('#bkCode'); box.value = code; box.select(); toast('Copie o código que apareceu na caixa', 2600); };
      if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => toast('Código copiado. Guarde em um lugar seguro', 2400), showInBox);
      else showInBox();
    }
    else if ('bkPick' in data) $('#bkFile').click();
    else if ('bkCode' in data) useText($('#bkCode').value);
  };
}

/* =====================================================================
   MUDANÇA DE ENDEREÇO
   O que fica salvo no navegador pertence a um endereço só. Quem abre o
   jogo por um endereço antigo (SITE.oldHosts) é levado ao oficial
   (SITE.url) assim que ele estiver no ar, com tudo o que é "palpite:*"
   compactado depois do # do link (o # não vai para servidor nenhum).
   - Só a primeira ida leva o progresso: depois, o endereço antigo fica
     marcado e só redireciona, para uma cópia velha nunca chegar depois.
   - No endereço oficial, o progresso entra sozinho se ali ainda não há
     partidas; se já há, o jogador escolhe qual manter.
   - Partida online em andamento não é interrompida: a ida fica para depois.
   - A sessão da conta não vai junto (basta entrar de novo).
   ===================================================================== */

const MOVE_HASH = '#mudanca=';
const MOVE_PREFIX = 'palpite:';
const MOVE_DONE_KEY = 'palpite:mudou';         // no endereço antigo: o progresso já foi levado
const MOVE_ARRIVED_KEY = 'mudancaChegou';      // no oficial: mostra o aviso depois de recarregar
const MOVE_CHECK_MS = 5000;
const MOVE_MAX_CHARS = 1500000;                // limite de segurança para o tamanho do link
const MOVE_KEY_RE = /^[A-Za-z0-9_]{1,40}$/;
let moving = false;
const MOVE_START_SEARCH = location.search;     // ?sala=... (o convite apaga do endereço ao entrar na sala)
let pendingMove = null;                        // progresso trazido, à espera da escolha do jogador

const onOldSite = () => SITE.oldHosts.includes(location.hostname) && !/painel\.html$/.test(location.pathname);
const arrivingWithProgress = () => location.hash.startsWith(MOVE_HASH);

/** Bytes → base64 que pode ir num link (sem + / =). */
function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, ch => ch.charCodeAt(0));
}

const runThrough = (bytes, stream) => new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();

/** Tudo o que o jogo guarda neste endereço, compactado para ir no link. */
async function packProgress() {
  const keys = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(MOVE_PREFIX) && key !== MOVE_DONE_KEY) keys[key.slice(MOVE_PREFIX.length)] = localStorage.getItem(key);
  }
  const bytes = new TextEncoder().encode(JSON.stringify({ app: 'letrada', formato: 1, chaves: keys }));
  if (typeof CompressionStream === 'function') return 'z.' + toBase64Url(new Uint8Array(await runThrough(bytes, new CompressionStream('deflate-raw'))));
  return 'j.' + toBase64Url(bytes);
}

/** Lê o que veio no link. Devolve {chave: texto} ou null se não for válido. */
async function unpackProgress(text) {
  if (text.length > MOVE_MAX_CHARS) return null;
  const kind = text.slice(0, 2);
  let bytes = fromBase64Url(text.slice(2));
  if (kind === 'z.') bytes = new Uint8Array(await runThrough(bytes, new DecompressionStream('deflate-raw')));
  else if (kind !== 'j.') return null;
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (!data || data.app !== 'letrada' || data.formato !== 1 || !data.chaves || typeof data.chaves !== 'object') return null;
  const keys = {};
  for (const [key, value] of Object.entries(data.chaves)) {
    if (MOVE_KEY_RE.test(key) && typeof value === 'string') keys[key] = value;
  }
  return keys;
}

/** Partidas jogadas em um conjunto de estatísticas (para comparar os dois endereços). */
function gamesPlayed(stats) {
  return Object.values(stats || {}).reduce((sum, s) => sum + ((s && s.played) || 0), 0);
}

function gamesInPack(keys) {
  try { return gamesPlayed(JSON.parse(keys.stats || 'null')); } catch (e) { return 0; }
}

/** O endereço oficial responde? (sem ler a resposta: basta o servidor atender com o certificado certo) */
async function newSiteIsUp() {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), MOVE_CHECK_MS);
  try {
    await fetch(SITE.url + 'versao.json', { mode: 'no-cors', cache: 'no-store', signal: stop.signal });
    return true;
  } catch (e) {
    return false;                                // ainda não está no ar (ou sem internet)
  } finally {
    clearTimeout(timer);
  }
}

/** No endereço antigo: vai para o oficial, levando o progresso na primeira vez. */
async function moveToNewSite() {
  if (moving || !onOldSite() || !(await newSiteIsUp())) return;
  if (isOnline() && game && !game.over) return;   // tenta de novo ao voltar para o jogo
  moving = true;
  let hash = '';
  try {
    if (!localStorage.getItem(MOVE_DONE_KEY)) {
      const packed = await packProgress();
      if (packed.length <= MOVE_MAX_CHARS) hash = MOVE_HASH + packed;
      localStorage.setItem(MOVE_DONE_KEY, String(Date.now()));
    }
  } catch (e) { hash = ''; }                       // sem acesso ao armazenamento: só muda de endereço
  location.replace(SITE.url + MOVE_START_SEARCH + hash);
}

/** Grava o progresso trazido, substituindo o deste endereço (a sessão da conta fica como está). */
function writeMovedProgress(keys) {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key && key.startsWith(MOVE_PREFIX)) localStorage.removeItem(key);
  }
  for (const [key, value] of Object.entries(keys)) localStorage.setItem(MOVE_PREFIX + key, value);
  store.set(MOVE_ARRIVED_KEY, true);
}

/**
 * No endereço oficial, chegando de um antigo. Devolve true quando gravou o progresso
 * (aí o jogo recarrega para abrir com ele).
 */
async function receiveMovedProgress() {
  const text = location.hash.slice(MOVE_HASH.length);
  history.replaceState(null, '', location.pathname + location.search);
  let keys = null;
  try { keys = await unpackProgress(text); } catch (e) { keys = null; }
  if (!keys || !Object.keys(keys).length) return false;
  if (gamesPlayed(store.get('stats', {})) > 0 && gamesInPack(keys) > 0) {
    pendingMove = keys;                            // os dois têm partidas: o jogador escolhe
    return false;
  }
  try { writeMovedProgress(keys); return true; } catch (e) { return false; }
}

/** Depois de abrir no endereço oficial: avisa que o progresso veio, ou pergunta qual manter. */
function afterMove() {
  if (store.get(MOVE_ARRIVED_KEY, false)) {
    store.del(MOVE_ARRIVED_KEY);
    toast(`O Letrada mudou para ${new URL(SITE.url).hostname} e o seu progresso veio junto. Se ele estava na tela inicial, adicione de novo`, 7000);
    return;
  }
  if (!pendingMove) return;
  const here = gamesPlayed(store.get('stats', {}));
  const there = gamesInPack(pendingMove);
  const count = n => `${n} ${n === 1 ? 'partida' : 'partidas'}`;
  confirmDialog({
    title: 'Qual progresso manter?',
    text: 'O Letrada mudou de endereço e este aparelho tem progresso nos dois. O que você não escolher será substituído.',
    extra: `<p><b>Endereço antigo:</b> ${count(there)}<br><b>Este endereço:</b> ${count(here)}</p>`,
    icon: DIALOG_ICONS.swap, confirm: 'Trazer o antigo', cancel: 'Manter o daqui',
    onConfirm: () => {
      try { writeMovedProgress(pendingMove); } catch (e) { toast('Não deu para trazer o progresso'); return; }
      location.reload();
    },
    onCancel: () => { pendingMove = null; closeModal(); },
  });
}

/* =====================================================================
   VERSÃO E AVISO DE ATUALIZAÇÃO
   versao.json diz a versão publicada. O jogo guarda a versão com que abriu
   e, de tempos em tempos, confere se saiu outra; se saiu, mostra um aviso
   discreto com o botão Atualizar. Numa partida online, espera a rodada acabar.
   ===================================================================== */

let appVersion = null;          // { versao, data } com que este jogo abriu
let newerVersion = null;        // versão nova encontrada, à espera de ser mostrada

/** Lê o versao.json publicado (sem usar a cópia guardada). */
async function fetchVersion() {
  try {
    const response = await fetch('versao.json', { cache: 'no-store' });
    return response.ok ? await response.json() : null;
  } catch (e) { return null; }
}

/** Confere se há versão nova publicada (chamado ao abrir, a cada 10 min e ao voltar para o jogo). */
async function checkForUpdate() {
  const latest = await fetchVersion();
  if (!latest) return;
  if (!appVersion) { appVersion = latest; return; }
  if (latest.versao !== appVersion.versao) { newerVersion = latest; showUpdateBar(); }
}

/**
 * O jogo abre pela cópia guardada, então o código que está rodando pode ser mais antigo que o
 * versao.json. Quando o service worker da versão nova termina de guardar tudo e assume esta
 * página, avisa (só se já havia um antes: na primeira visita não há nada para atualizar).
 */
function watchServiceWorkerUpdates() {
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
  navigator.serviceWorker.addEventListener('controllerchange', async () => {
    newerVersion = (await fetchVersion()) || { versao: '' };
    showUpdateBar();
  });
}

/** Mostra o aviso, a menos que haja uma partida online em andamento. */
function showUpdateBar() {
  const bar = $('#upd');
  if (!newerVersion || !bar) return;
  if (isOnline() && game && !game.over) return;            // não interrompe a partida online
  bar.innerHTML = `<span>Nova versão${newerVersion.versao ? ' ' + escapeHtml(newerVersion.versao) : ''} disponível</span>
    <button class="ub" data-update>Atualizar</button><button class="ux" data-update-later aria-label="Agora não">✕</button>`;
  bar.hidden = false;
}

/**
 * Recarrega o jogo com a versão nova (a partida em andamento fica salva). O jogo abre
 * pela cópia guardada, então antes de recarregar espera o service worker novo guardar
 * a versão nova e assumir (no máximo 10 s; sem service worker, recarrega na hora).
 */
async function applyUpdate() {
  saveGame();
  const bar = $('#upd span');
  if (bar) bar.textContent = 'Baixando a versão nova…';
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) {
      await reg.update();
      if (reg.installing || reg.waiting) {
        await new Promise(resolve => {
          navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
          setTimeout(resolve, 10000);
        });
      }
    }
  } catch (e) { /* sem conexão ou sem suporte: recarrega assim mesmo */ }
  location.reload();
}

/* =====================================================================
   NOVIDADES (lista em js/novidades.js)
   ===================================================================== */

/** A novidade mais recente. */
const latestNews = () => (typeof NOVIDADES !== 'undefined' && NOVIDADES[0]) || null;
/** Há novidade que a pessoa ainda não viu? */
const hasUnseenNews = () => !!latestNews() && store.get('newsSeen', '') < latestNews().data;

/** Há novidade ou aviso no ar que a pessoa ainda não viu? (A bolinha do ☰ e do item Novidades.) */
const newsPending = () => hasUnseenNews() || activeAnnouncements.some(a => !seenAnnouncements().includes(a.id));

/** Mostra ou esconde a bolinha do menu ☰ do cabeçalho (Novidades fica dentro dele). */
function renderNewsButton() {
  const button = $('#bMenu'), pending = newsPending();
  button.querySelector('.dot').hidden = !pending;
  button.classList.toggle('has-new', pending);   // anima para chamar a atenção
  button.setAttribute('aria-label', pending ? 'Mais opções: há novidades' : 'Mais opções');
}

/** Quadro de avisos: todos os avisos no ar, para reler depois de fechar. */
function noticeBoardHtml() {
  if (!activeAnnouncements.length) return '<p class="note dist-empty">Nenhum aviso no momento.</p>';
  return noticeListHtml(activeAnnouncements);   // os mais novos abertos, o resto recolhido (avisos.js)
}

/** Data 'AAAA-MM-DD' por extenso curto: '9 de dezembro'. */
function newsDate(iso) {
  const months = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} de ${months[m - 1]}${y !== brasiliaNow().y ? ' de ' + y : ''}`;
}

/** Janela de novidades. */
function showNews(tab) {
  const seenBefore = store.get('newsSeen', '');
  const hasBoard = activeAnnouncements.length > 0;
  const current = hasBoard && tab !== 'novidades' ? 'avisos' : 'novidades';
  const version = appVersion ? `<p class="sub ver-line">Você está na versão ${escapeHtml(appVersion.versao)}</p>` : '';
  const tabs = hasBoard ? `<div class="stabs" role="tablist">${[['avisos', `Avisos (${activeAnnouncements.length})`], ['novidades', 'Novidades']].map(([id, label]) =>
    `<button role="tab" data-news-tab="${id}" aria-selected="${current === id}">${label}</button>`).join('')}</div>` : '';
  const body = current === 'avisos' ? noticeBoardHtml() : `${version}${newsListHtml(NOVIDADES, seenBefore)}`;
  openModal(`<h2>${hasBoard ? 'Avisos e novidades' : 'Novidades'}</h2>${tabs}<div class="stab-body">${body}</div>
    <div class="btns"><button class="btn pri" data-keep>Bora jogar</button></div>`);
  $('#md').onclick = event => {
    const t = event.target.closest('[data-news-tab]');
    if (t) return showNews(t.dataset.newsTab);
    const vote = event.target.closest('[data-vote]');
    if (vote) return handleVote(vote, () => showNews('avisos'));
    const go = event.target.closest('[data-ann-go]');
    if (go) runAnnouncementAction(go.dataset.annGo);
  };
  if (current === 'avisos') activeAnnouncements.forEach(a => markAnnouncementSeen(a.id));
  else if (latestNews()) store.set('newsSeen', latestNews().data);
  store.set('newsDay', brasiliaDate());
  renderNewsButton();
}

/** Ao abrir o jogo: mostra as novidades sozinhas no máximo uma vez por dia, se houver algo novo. */
function maybeShowNews(firstVisit) {
  if (firstVisit && latestNews()) store.set('newsSeen', latestNews().data);  // primeira visita: só o "Como jogar"
  renderNewsButton();
  if (!latestNews() || isModalOpen()) return;
  if (hasUnseenNews() && store.get('newsDay', '') !== brasiliaDate()) showNews('novidades');
}

/* =====================================================================
   EFEITOS ESCONDIDOS
   ===================================================================== */

/** Chuva de letras (ou de um símbolo) caindo pela tela. Respeita "Reduzir animações". */
function letterRain(symbol, color) {
  if (a11y.motion || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'rain';
  layer.setAttribute('aria-hidden', 'true');
  const letters = 'LETRADA';
  for (let i = 0; i < 36; i++) {
    const drop = document.createElement('span');
    drop.textContent = symbol && i % 3 === 0 ? symbol : letters[i % letters.length];
    if (color && i % 3 !== 0) drop.style.color = color;
    drop.style.left = Math.random() * 100 + '%';
    drop.style.animationDelay = (Math.random() * 1.2).toFixed(2) + 's';
    drop.style.fontSize = (16 + Math.random() * 22).toFixed(0) + 'px';
    if (i % 4 === 1) drop.className = 'p';
    else if (i % 4 === 2) drop.className = 'c';
    layer.appendChild(drop);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 3600);
}

/** Mensagem de quem faz o jogo. */
function showDevMessage() {
  messageDialog({
    title: 'Um recado', icon: ICONS.heart, button: 'Valeu!',
    body: `<div class="about">${LOGO_SVG}<div><b>Raphael V.</b><div class="sub">Myusei · desenvolvedor do Letrada</div></div></div>
      <p class="cf-tx">${escapeHtml(DEV_MESSAGE)}</p>`,
  });
}

/* =====================================================================
   SUGESTÕES E ERROS
   ===================================================================== */

let feedbackDraft = { tipo: 'sugestao', texto: '' };
let feedbackBack = () => showSettings('sobre');   // para onde o "‹ Voltar" leva (Configurações, Como jogar, resultado da partida…)
let feedbackBackLabel = 'Configurações';          // rótulo do "‹ Voltar" (vazio: sem voltar, só o fechar)

/**
 * Janela "Sugestão ou erro" (painel, com "Enviar" fixo no pé).
 * @param {{tipo: string, texto: string}|null} [prefill] começa preenchido (só se não houver rascunho)
 * @param {Function} [back] janela do "‹ Voltar"
 * @param {string} [backLabel] rótulo do voltar ('' = sem voltar); vale junto com `back`
 */
function showFeedback(prefill, back, backLabel = '') {
  if (back) { feedbackBack = back; feedbackBackLabel = backLabel; }
  if (prefill && !feedbackDraft.texto.trim()) feedbackDraft = { tipo: prefill.tipo, texto: prefill.texto };
  const f = feedbackDraft;
  const types = [['sugestao', 'Sugestão'], ['erro', 'Erro'], ['outro', 'Outro']];
  const hint = { sugestao: 'Qual é a sua ideia?', erro: 'O que aconteceu? Se puder, conte o que você fez antes.', outro: 'Escreva sua mensagem' };
  const typeRow = `<div class="pn-linha pn-linha-seg"><span class="pn-tx"><b>Tipo</b></span>
    <div class="seg pn-seg" role="group" aria-label="Tipo">${types.map(([v, l]) =>
      `<button data-fb-type="${v}" aria-pressed="${f.tipo === v}">${l}</button>`).join('')}</div></div>`;
  const textBlock = `<div class="pn-bloco"><label class="field-label" for="fbText">Mensagem</label>
    <textarea id="fbText" rows="6" maxlength="1000" placeholder="${hint[f.tipo]}" aria-describedby="fbCount">${escapeHtml(f.texto)}</textarea>
    <div class="fb-count sub" id="fbCount">${f.texto.length}/1000</div></div>`;
  const replies = store.get('fbReplies', []), unread = unreadReplies();
  const repliesSection = replies.length ? panelSection('Respostas', panelRow({
    title: replies.length === 1 ? 'Ver 1 resposta recebida' : `Ver ${replies.length} respostas recebidas`,
    sub: unread ? (unread === 1 ? '1 ainda não lida' : `${unread} ainda não lidas`) : 'Tudo lido', icon: ICONS.megaphone, tone: unread ? 'ok' : '',
    attrs: 'data-fb-replies' }), 'respostas') : '';
  openPanel({
    id: 'sugestao', title: 'Sugestão ou erro', back: feedbackBackLabel, keep: true,
    onBack: () => { f.texto = $('#fbText').value; feedbackBack(); },
    body: panelSection('Sua mensagem', [typeRow, textBlock], 'mensagem',
      `<p class="note">Junto vão a versão do jogo, o tipo de aparelho e navegador e o tamanho da tela, para ajudar a achar erros. Nada pessoal${signedIn() ? '; como você está com conta, seu apelido e ID aparecem para quem lê' : ''}. Se houver resposta, ela aparece aqui no jogo${signedIn() ? '' : ', neste aparelho'}.</p>`) + repliesSection,
    foot: '<button class="btn pri" data-fb-send>Enviar</button>',
  });
  const area = $('#fbText');
  if (prefill) { area.focus(); area.setSelectionRange(area.value.length, area.value.length); }
  area.oninput = () => { f.texto = area.value; $('#fbCount').textContent = `${area.value.length}/1000`; };
  $('#md').onclick = async event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.fbType) { f.texto = area.value; f.tipo = button.dataset.fbType; return showFeedback(); }
    if ('fbReplies' in button.dataset) { f.texto = area.value; return showReplies(replies, false, () => showFeedback(), 'Sugestão ou erro'); }
    if (!('fbSend' in button.dataset)) return;
    const text = area.value.trim();
    if (text.length < 3) { toast('Escreva um pouco mais', 2200); return area.focus(); }
    button.disabled = true;
    button.textContent = 'Enviando…';
    const r = await sendFeedback(f.tipo, text);
    if (r.ok) {
      feedbackDraft = { tipo: 'sugestao', texto: '' };
      messageDialog({ title: 'Mensagem enviada', text: 'Obrigado! Toda mensagem é lida.', icon: DIALOG_ICONS.check });
      return;
    }
    button.disabled = false;
    button.textContent = 'Enviar';
    toast(r.erro, 3000);
  };
}

const FB_TYPES = { sugestao: 'Sua sugestão', erro: 'O erro que você avisou', outro: 'Sua mensagem' };
/** Data curta (dd/mm) no horário de Brasília. */
const shortDate = d => new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });

const REPLIES_READ_KEY = 'fbLidas';   // ids das respostas já mostradas neste aparelho

/** Quantas respostas guardadas ainda não foram lidas (a bolinha de "Fale com a gente", no menu ☰). */
function unreadReplies() {
  const read = store.get(REPLIES_READ_KEY, []);
  return store.get('fbReplies', []).filter(r => !read.includes(r.id)).length;
}

/**
 * Mostra respostas (painel) e as marca como lidas.
 * @param {Array} list respostas
 * @param {boolean} fresh acabaram de chegar (senão é a releitura, com voltar)
 * @param {Function} [back] para onde o voltar leva (o padrão é Configurações → Sobre)
 * @param {string} [backLabel] rótulo do voltar
 */
function showReplies(list, fresh, back = () => showSettings('sobre'), backLabel = 'Configurações') {
  store.set(REPLIES_READ_KEY, [...new Set([...store.get(REPLIES_READ_KEY, []), ...list.map(r => r.id)])].slice(-20));
  const sections = list.map((r, i) => panelSection(`${FB_TYPES[r.tipo] || 'Sua mensagem'} · ${shortDate(r.criado)}`,
    `<div class="pn-bloco reply"><blockquote>${escapeHtml(r.texto)}</blockquote>
      <div class="sub">Resposta · ${shortDate(r.respondida_em)}</div><p>${escapeHtml(r.resposta)}</p></div>`, `resposta-${i}`));
  openPanel({
    id: 'respostas', title: fresh ? (list.length === 1 ? 'Você recebeu uma resposta' : 'Você recebeu respostas') : 'Respostas recebidas',
    back: fresh ? '' : backLabel, onBack: back,
    body: sections.join(''),
    foot: fresh ? '<button class="btn pri" data-close>Fechar</button>' : '',
  });
}

/** Espera nenhuma janela estar aberta para não atrapalhar (desiste depois de 2 minutos). */
function showRepliesWhenFree(list, tries = 0) {
  const read = store.get(REPLIES_READ_KEY, []);
  if (list.every(r => read.includes(r.id))) return;   // já abertas por outro caminho (a notificação, por exemplo)
  if (isModalOpen()) {
    if (tries < 80) setTimeout(() => showRepliesWhenFree(list, tries + 1), 1500);
    else repliesChecked = false;
    return;
  }
  showReplies(list, true);
  rememberReplies(list);
}

/* =====================================================================
   APOIO (DOAÇÕES)
   Os dados ficam em config.js (DONATION). Sem dados, nada aparece além
   do aviso "em breve" nas Configurações.
   ===================================================================== */

/** Links de apoio válidos (só http e https). */
const donationLinks = () => DONATION.links.filter(link => link.url && /^https?:\/\//.test(link.url));
/** Há chave Pix configurada? */
const hasPix = () => !!DONATION.pix.key.trim();
/** Há alguma forma de apoio configurada? */
const hasDonationMethods = () => hasPix() || donationLinks().length > 0;
/** A oferta de pagar para tirar os anúncios está ligada? (config.js: DONATION.semAnuncios) */
const adFreeOfferOn = () => DONATION.semAnuncios === true;
/** "Pix", "Pix ou Ko-fi", "Ko-fi ou Apoia.se": só o que está configurado de verdade. */
const donationSummary = () => {
  const names = [...(hasPix() ? ['Pix'] : []), ...donationLinks().map(link => link.label || link.name || 'link')];
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} ou ${names[names.length - 1]}` : names[0] || '';
};

/** Mostra o botão de coração no topo quando há alguma forma de apoio configurada. */
function renderSupportButton() {
  $('#bSupport').hidden = !hasDonationMethods();
}

/** Lembrete discreto no fim de partida, só quando há formas de apoio. */
const supportNudge = () => (hasDonationMethods()
  ? `<button class="nudge" data-donate>${svgIcon(ICONS.heart)}Curtiu? Apoie o Letrada</button>` : '');

/** Ícone de "já sem anúncios" na janela de apoio (traços de 24×24). */
const DONATION_OK_ICON = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';

/**
 * Como ganhar a insígnia de Apoiador: o ID do jogador no comentário do Pix (só o ID,
 * sem nome). A insígnia é dada à mão, pela ficha do jogador no painel. O apoio a partir do
 * preço do momento deixa a conta sem anúncios para sempre (sem_anuncios é permanente no servidor).
 */
function supporterBadgeNote() {
  const code = profile && profile.codigo;
  const price = priceHtml(adFreePrice());
  const ask = code ? 'Escreva seu ID no comentário do Pix'
    : serverEnabled() ? 'Entre com Google e escreva seu ID no comentário do Pix'
      : '<b>Entre com sua conta</b> e escreva seu ID no comentário do Pix';
  const row = code
    ? panelRow({ title: `Seu ID: #${escapeHtml(code)}`, sub: 'Cole no comentário do Pix', icon: ICONS.copy,
      end: '<button class="btn" data-copy-player-id aria-label="Copiar seu ID">Copiar</button>' })
    : serverEnabled()
      ? `<button class="pn-linha pn-toque pix-login" data-login><i class="pn-ic" aria-hidden="true">${GOOGLE_G}</i>`
        + `<span class="pn-tx"><b>Entrar com Google</b><small>Para o apoio chegar na sua conta</small></span>`
        + `<span class="pn-fim">${svgIcon(PANEL_ICONS.chevron, 'pn-seta')}</span></button>` : '';
  const oferta = adFreeOfferOn() ? ` e, a partir de <b>${price}</b>, sua conta fica <b>sem anúncios para sempre</b> (liberado em até 1 dia)` : '';
  return `<div class="pixbadge"><div class="pn-bloco"><p>${ask}: ganha a insígnia de Apoiador${oferta}.</p></div>${row}</div>`;
}

/**
 * Janela de apoio ao jogo (painel): Pix e links. O aviso da insígnia vem logo no começo e o
 * QR Code encolhe conforme a altura da tela (css/apoio.css), para tudo caber sem rolar.
 */
function showDonation(choice = donationChoice) {
  if (!hasDonationMethods()) return toast('Em breve');
  const price = adFreePrice(), offer = adFreeOfferOn() && serverEnabled() && hasPix() && !accountAdFree();
  donationChoice = offer ? choice : 'livre';
  const pixCode = hasPix() ? buildPixCode(DONATION.pix, donationChoice === 'sem' ? price.vale : 0) : '';
  const links = donationLinks().map(link => panelRow({ title: escapeHtml(link.label), href: escapeHtml(link.url), external: true }));
  const adFree = pixCode && accountAdFree()
    ? panelRow({ title: 'Sua conta já está sem anúncios', sub: 'Obrigado pelo apoio!', icon: DONATION_OK_ICON, tone: 'ok' }) : '';
  const choiceRow = offer ? `<div class="pn-linha pn-linha-seg"><div class="seg pn-seg pix-choice" role="group" aria-label="Valor do Pix">
        <button data-pix-choice="sem" aria-pressed="${donationChoice === 'sem'}">Sem anúncios · <b>${formatPrice(price.vale)}</b></button>
        <button data-pix-choice="livre" aria-pressed="${donationChoice === 'livre'}">Valor livre</button></div></div>` : '';
  const pix = pixCode ? panelSection('Pix', [
    choiceRow,
    `<div class="pn-bloco pix pix-lado"><div class="qr" id="pixQr" aria-label="QR Code do Pix"></div>
      <div class="pix-acoes"><p class="sub pix-how">Aponte a câmera do app do banco ou copie o código.</p>
        <button class="btn pri copy" data-copy-pix>${svgIcon(ICONS.copy)}Copiar Pix copia e cola</button></div>
      <div class="pixkey"><span class="pix-chave"><span class="sub">Chave</span><b>${escapeHtml(DONATION.pix.key)}</b></span><button class="pn-ib" data-copy-key aria-label="Copiar chave">${svgIcon(ICONS.copy)}</button></div></div>`,
  ], 'pix') : '';
  openPanel({
    id: 'apoio', title: 'Apoie o Letrada', keep: false,
    body: `<p class="pn-intro donate-msg">${escapeHtml(DONATION.message)}</p>`
      + (pixCode ? panelSection(adFreeOfferOn() ? 'Insígnia e sem anúncios' : 'Insígnia', [adFree, supporterBadgeNote()], 'insignia') : '')
      + pix
      + (links.length ? panelSection(pixCode ? 'Outras formas' : 'Formas de apoio', links, 'links') : '')
      + '<p class="note donate-foot">Obrigado! Todo apoio vai para o desenvolvimento do jogo.</p>',
  });
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.pixChoice) return showDonation(button.dataset.pixChoice);
    if ('copyPix' in button.dataset) copyText(pixCode, 'Código Pix copiado');
    if ('copyKey' in button.dataset) copyText(DONATION.pix.key, 'Chave Pix copiada');
    if ('copyPlayerId' in button.dataset) copyText(`#${profile.codigo}`, 'ID copiado');
  };
  if (pixCode) drawPixQr(pixCode);
  if (offer) refreshAdFreePrice();
}

/* ---------- "sem anúncios para sempre": preço e promoção (definidos no painel) ---------- */

const AD_FREE_DEFAULT = { preco: 19.99, promo: null, promo_ate: null, vale: 19.99 };
let donationChoice = 'sem';        // na janela de apoio: Pix com o valor de "sem anúncios" ou valor livre
let priceFetched = false;

/** Preço guardado da última vez (abre a janela na hora; o servidor confirma em seguida). */
const adFreePrice = () => ({ ...AD_FREE_DEFAULT, ...store.get('precoApoio', {}) });
const formatPrice = value => `R$ ${Number(value).toFixed(2).replace('.', ',')}`;
/** Desconto da promoção, em porcentagem inteira (o painel guarda o valor; a porcentagem sai daqui). */
const discountPercent = p => Math.round((1 - p.promo / p.preco) * 100);
/** Preço para mostrar: na promoção, o normal riscado, o novo, a porcentagem e até quando vale. */
function priceHtml(p) {
  if (!p.promo) return `<b>${formatPrice(p.preco)}</b>`;
  const until = p.promo_ate ? ` até ${p.promo_ate.slice(8, 10)}/${p.promo_ate.slice(5, 7)}` : '';
  return `<s>${formatPrice(p.preco)}</s> <b>${formatPrice(p.promo)}</b> (−${discountPercent(p)}%${until})`;
}

/** Busca o preço do momento uma vez por abertura do jogo; se mudou, redesenha a janela. */
async function refreshAdFreePrice() {
  if (priceFetched) return;
  priceFetched = true;
  try {
    const fresh = await rpc('preco_apoio');
    if (!fresh || !fresh.vale) return;
    const changed = JSON.stringify(fresh) !== JSON.stringify(store.get('precoApoio', null));
    store.set('precoApoio', fresh);
    if (changed && $('#md [data-pix-choice]')) showDonation(donationChoice);
    if (changed) syncPromo();
  } catch (e) { priceFetched = false; }   // sem internet: tenta na próxima vez
}

/** Desenha o QR Code do Pix em SVG. O gerador (js/vendor/qrcode.js) só carrega quando a janela abre. */
function drawPixQr(code) {
  const box = $('#pixQr');
  const draw = () => {
    if (!box.isConnected) return;
    const qr = QRCodeEncoder.create(code), quiet = 2, size = qr.size + quiet * 2;
    let path = '';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) if (qr.isDark(r, c)) path += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
    box.innerHTML = `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code do Pix"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
  };
  if (window.QRCodeEncoder) return draw();
  const script = document.createElement('script');
  script.src = 'js/vendor/qrcode.js';
  script.onload = draw;
  script.onerror = () => box.remove();   // sem o gerador, fica só o copia e cola
  document.head.append(script);
}

/**
 * Monta o "Pix copia e cola" (BR Code estático, padrão EMV do Banco Central)
 * a partir da chave, nome e cidade. Sem valor, quem paga escolhe; com valor, já vem preenchido.
 */
function buildPixCode({ key, name, city }, amount = 0) {
  const field = (id, value) => id + String(value.length).padStart(2, '0') + value;
  const clean = (text, max) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 .-]/g, '').trim().slice(0, max) || 'NA';
  const account = field('00', 'br.gov.bcb.pix') + field('01', key.trim());
  const payload = field('00', '01')
    + field('26', account)
    + field('52', '0000')            // categoria do comerciante: não informada
    + field('53', '986')             // moeda: real
    + (amount > 0 ? field('54', Number(amount).toFixed(2)) : '')   // valor (só no Pix de "sem anúncios")
    + field('58', 'BR')
    + field('59', clean(name, 25))
    + field('60', clean(city, 15))
    + field('62', field('05', '***'))
    + '6304';
  return payload + crc16(payload);
}

/** CRC16-CCITT (polinômio 0x1021, início 0xFFFF), exigido no fim do BR Code. */
function crc16(text) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
