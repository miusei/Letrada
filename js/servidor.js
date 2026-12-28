/* =====================================================================
   SERVIDOR (Supabase)
   • Palavra do dia: o jogo manda os palpites e recebe as cores. Sem conta,
     usa conferir_dia (nada é gravado); com Google, jogar_dia (gravado,
     vale ranking). A palavra só chega quando a partida acaba.
   • Conta Google: entrar, apelido, sair, apagar.
   • Progresso na nuvem: o mesmo pacote do "Guardar progresso", juntado
     com o que já estiver salvo e enviado no fim de cada partida.
   • Ranking do dia, da semana e de sequências.

   A biblioteca do Supabase (~200 KB) só é baixada quando precisa: quem
   já entrou, quem volta do login do Google ou quem toca em "Entrar".
   Sem conta, as chamadas são um fetch simples.

   Depende de: util.js, config.js, jogo.js; as telas (tela.js e vizinhos) chamam este arquivo.
   ===================================================================== */

// Hash da biblioteca de login (SRI): se o arquivo vier adulterado de fora, o navegador recusa.
// Trocou a versão em SUPABASE_JS_URLS? Gere o novo com: openssl dgst -sha384 -binary supabase.js | openssl base64 -A
const SUPABASE_JS_SRI = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
const SUPABASE_JS_URLS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
  'https://unpkg.com/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
];
const AUTH_STORAGE_KEY = 'letrada-auth';

let sb = null;            // cliente Supabase (depois de carregado)
let sbLoading = null;
let account = null;       // { id, email } de quem entrou com Google
let profile = null;       // resposta de meu_perfil
let syncTimer = null;

/** Token da sessão (para o servidor de salas conferir a conta). Vazio sem conta. */
async function accessToken() {
  if (!sb || !account) return '';
  try { const { data } = await sb.auth.getSession(); return (data && data.session && data.session.access_token) || ''; } catch (e) { return ''; }
}

/** O servidor está configurado? */
const serverEnabled = () => !!(SERVER && SERVER.url && SERVER.key);
/** Há alguém conectado com a conta Google? */
const signedIn = () => !!account;
/** Há sessão salva no aparelho? */
const hasSavedSession = () => { try { return !!localStorage.getItem(AUTH_STORAGE_KEY); } catch (e) { return false; } };
/** A página abriu voltando do login do Google? */
const returningFromLogin = () => /[?&#](code|error_description)=/.test(location.search + location.hash);

/** Carrega um script, tentando cada endereço. */
function loadScriptFrom(urls) {
  return urls.reduce((attempt, url) => attempt.catch(() => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.integrity = SUPABASE_JS_SRI;
    script.crossOrigin = 'anonymous';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  })), Promise.reject());
}

/** Carrega a biblioteca e cria o cliente (uma vez só). */
function loadServer() {
  if (sb) return Promise.resolve(sb);
  if (sbLoading) return sbLoading;
  sbLoading = (window.supabase ? Promise.resolve() : loadScriptFrom(SUPABASE_JS_URLS)).then(() => {
    sb = window.supabase.createClient(SERVER.url, SERVER.key, {
      auth: { storageKey: AUTH_STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    });
    sb.auth.onAuthStateChange((event, session) => setTimeout(() => onAuthChange(event, session), 0));
    return sb;
  });
  sbLoading.catch(() => { sbLoading = null; });
  return sbLoading;
}

/** Chamada a uma função do servidor. Com conta usa o cliente (manda o login junto); sem conta, fetch direto. */
async function rpc(name, args = {}) {
  if (signedIn() && sb) {
    const { data, error } = await sb.rpc(name, args);
    if (error) throw Object.assign(new Error(error.message), { server: error });
    return data;
  }
  const response = await fetch(`${SERVER.url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: SERVER.key, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error((data && data.message) || 'Erro no servidor'), { server: data });
  return data;
}

/* =====================================================================
   CONTA
   ===================================================================== */

/** Código aleatório deste aparelho, só para a contagem anônima do painel
    (quantas pessoas jogam e quantas voltam). Não tem nada da pessoa. */
function visitorId() {
  let id = store.get('vid', '');
  if (!/^[0-9a-f-]{36}$/.test(id)) {
    id = window.crypto && crypto.randomUUID ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => ((Math.random() * 16) | (c === 'x' ? 0 : 8) & (c === 'x' ? 15 : 11)).toString(16));
    store.set('vid', id);
  }
  return id;
}

/* =====================================================================
   ERROS AUTOMÁTICOS
   Erro de programação no jogo vai sozinho para o painel → Erros (mensagem,
   arquivo e linha, versão e tipo de aparelho; nada da pessoa). Só erros dos
   arquivos do próprio jogo, poucos por sessão e por dia.
   ===================================================================== */
const ERROR_REPORT = { perSession: 5, perDay: 20 };
const ERROR_IGNORED = /^Script error\.?$|ResizeObserver loop|Failed to fetch|NetworkError|Load failed|network error|AbortError|The operation was aborted/i;
const reportedErrors = new Set();

/** Tipo de aparelho e navegador, curto ("Android · Chrome"). */
function deviceLabel() {
  const ua = navigator.userAgent || '';
  const os = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPhone'
    : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux|CrOS/.test(ua) ? 'Linux' : 'Outro';
  const browser = /SamsungBrowser/.test(ua) ? 'Samsung' : /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Outro';
  return `${os} · ${browser}`;
}

/** "js/tela.js:120:8" a partir de um endereço do próprio jogo; vazio se o arquivo é de fora. */
function errorWhere(file, line, col) {
  const base = location.origin + location.pathname.replace(/[^/]*$/, '');
  if (!file || !String(file).startsWith(base)) return '';
  const path = String(file).slice(base.length).split(/[?#]/)[0] || 'index.html';
  // no pacote (ferramentas/juntar.py), cada arquivo começa numa linha: o erro vem com o nome do arquivo de verdade
  // (a coluna é a do código encolhido: python3 ferramentas/juntar.py --onde mostra o trecho)
  const part = path.startsWith('pacote/') && Array.isArray(window.BUNDLE_PARTS)
    && window.BUNDLE_PARTS.filter(([start]) => start <= line).pop();
  if (part) return `${part[1]}:${line - part[0] + 1}:${col || 0}`;
  return `${path}:${line || 0}:${col || 0}`;
}

/** A primeira linha da pilha que é de um arquivo do jogo (para erros de promessas). */
function errorWhereFromStack(stack) {
  const m = String(stack || '').match(/(https?:\/\/[^\s)]+?):(\d+):(\d+)/g) || [];
  for (const item of m) {
    const [, file, line, col] = item.match(/^(.*):(\d+):(\d+)$/);
    const where = errorWhere(file, line, col);
    if (where) return where;
  }
  return '';
}

/** Manda um erro para o painel, respeitando os limites. */
function reportError(message, where) {
  message = String(message || '').slice(0, 300);
  if (!serverEnabled() || !message || !where || ERROR_IGNORED.test(message)) return;
  const key = `${message}|${where}`;
  if (reportedErrors.has(key) || reportedErrors.size >= ERROR_REPORT.perSession) return;
  const day = todayNumber(), count = store.get('errosDia', { d: 0, n: 0 });
  const sent = count.d === day ? count.n : 0;
  if (sent >= ERROR_REPORT.perDay) return;
  reportedErrors.add(key);
  store.set('errosDia', { d: day, n: sent + 1 });
  rpc('registrar_erro', { mensagem: message, onde: where, versao: (appVersion && appVersion.versao) || '', aparelho: deviceLabel() }).catch(() => {});
}

window.addEventListener('error', e => {
  if (e.error === undefined && !e.message) return;            // falha ao carregar imagem ou script: não é erro do código
  reportError(e.message, errorWhere(e.filename, e.lineno, e.colno));
});
window.addEventListener('unhandledrejection', e => {
  const r = e.reason;
  if (!(r instanceof Error)) return;
  reportError(`${r.name}: ${r.message}`, errorWhereFromStack(r.stack));
});

/** Conta esta visita (uma vez por dia por aparelho). */
function registerVisit() {
  const day = todayNumber();
  if (store.get('visitDay', 0) === day) return;
  rpc('registrar_visita', { visitante: visitorId() }).then(() => store.set('visitDay', day), () => {});
}

/** Aparências criadas no painel. Se a pessoa usa uma delas, aplica as cores novas na hora. */
async function loadCustomLooks() {
  let list;
  try { list = await rpc('aparencias'); } catch (e) { return; }
  if (!Array.isArray(list)) return;
  setCustomLooks(list);
  applySkin(currentSkin());
}

/** Avisos para todos que estão no ar (escritos no painel). Sem internet, simplesmente não aparecem. */
async function loadAnnouncements() {
  let list;
  try { list = await rpc('anuncios'); } catch (e) { return; }
  if (Array.isArray(list)) showAnnouncements(list);
}

const VOTE_ERRORS = {
  encerrada: 'Essa enquete já terminou.',
  opcao: 'Essa opção não existe mais. Abra o aviso de novo.',
  sem_aparelho: 'Não deu para votar neste aparelho.',
};

/** Voto numa enquete dos avisos. Devolve {ok, votos?} ou {erro} já em texto para mostrar. */
async function sendVote(anuncio, opcao) {
  try {
    const r = await rpc('votar', { anuncio, opcao, visitante: visitorId() });
    if (r && r.ok) return { ok: true, votos: Array.isArray(r.votos) ? r.votos : null };
    return { erro: VOTE_ERRORS[r && r.erro] || 'Não deu para votar. Tente de novo.' };
  } catch (e) {
    return { erro: 'Sem conexão. Tente de novo.' };
  }
}

/** Ao abrir o jogo: retoma a sessão salva ou termina o login que voltou do Google. */
function initServer() {
  if (!serverEnabled()) return;
  setTimeout(registerVisit, 3000);
  setTimeout(loadAnnouncements, 2000);
  setTimeout(loadCustomLooks, 1500);
  // quem já mandou sugestão sem conta: procura resposta (com conta, procura ao entrar)
  if (Date.now() - store.get('fbSent', 0) < 400 * 864e5) setTimeout(() => { if (!account) checkReplies(); }, 4000);
  if (hasSavedSession() || returningFromLogin()) {
    loadServer().catch(() => { if (returningFromLogin()) toast('Não deu para terminar de entrar. Confira a internet', 3000); });
  }
}

/** Entra com a conta Google. */
async function signInWithGoogle() {
  try {
    await loadServer();
    saveGame();
    const redirectTo = location.origin + location.pathname;
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw error;
  } catch (e) {
    toast('Não deu para abrir o Google para entrar. Confira a internet', 3000);
  }
}

/** Sai da conta. */
async function signOut() {
  store.del('comConta');                     // saiu de propósito: não avisa de sessão perdida
  unlinkPushAlerts();                        // as notificações de amigos deixam de ser desta conta (notificacoes.js)
  try { if (sb) await sb.auth.signOut(); } catch (e) { /* sai mesmo assim */ }
  account = null; profile = null;
  store.set('cloudAt', null);
  try { localStorage.removeItem(AUTH_STORAGE_KEY); } catch (e) { /* ignora */ }
  renderAccountViews();
  toast('Você saiu da conta. O progresso continua neste aparelho', 2800);
}

/** Apaga a conta e todos os dados no servidor. */
async function deleteAccount() {
  try {
    await rpc('apagar_minha_conta');
  } catch (e) {
    return toast('Não deu para apagar agora. Tente de novo', 2600);
  }
  store.del('comConta');
  unlinkPushAlerts();                        // notificacoes.js
  try { if (sb) await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* a conta já não existe */ }
  account = null; profile = null;
  store.set('cloudAt', null);
  try { localStorage.removeItem(AUTH_STORAGE_KEY); } catch (e) { /* ignora */ }
  closeModal();
  renderAccountViews();
  toast('Conta apagada. Nada seu ficou no servidor', 3000);
}

/** "Sem anúncios" vem da conta: guarda no aparelho (não pisca anúncio ao abrir) e tira os que estão na tela. */
function syncAdFree() {
  if (profile && profile.sem_anuncios) {
    store.set('semAnuncios', true);
    removeAds();                             // publicidade.js
  } else {
    store.del('semAnuncios');
  }
}

/** O aviso "Entre para o ranking" da Palavra do dia segue a conta (tela.js). */
function refreshRankHint() {
  if (game && game.mode === 'daily' && $('#lens')) renderLengthOrTurn();
}

/** Entrou, saiu ou renovou a sessão: atualiza perfil, insígnias, avisos e progresso. */
async function onAuthChange(event, session) {
  if (event === 'SIGNED_OUT' || !session) {
    if (account) {
      account = null; profile = null; store.del('semAnuncios'); applyBadgePerks(); renderAccountViews(); refreshRankHint();
      if (store.get('comConta')) toast('Sua sessão terminou. Entre de novo em Configurações para a Palavra do dia contar no ranking', 4200);
    }
    return;
  }
  const first = !account;
  account = { id: session.user.id, email: session.user.email || '' };
  store.set('comConta', true);               // a sessão caiu sem a pessoa sair? a Palavra do dia avisa (submitDailyGuess)
  if (first) refreshRankHint();
  if (returningFromLogin()) history.replaceState(null, '', location.origin + location.pathname);
  if (!first) return;
  try {
    profile = await rpc('meu_perfil');
  } catch (e) {
    if (/precisa_google/.test(e.message)) { toast('Use uma conta Google para entrar', 3000); return signOut(); }
    profile = null;
  }
  try {
    await loadFriends();
    if (friendRequests && event === 'SIGNED_IN' || friendRequests && event === 'INITIAL_SESSION') {
      toast(friendRequests === 1 ? 'Você tem 1 pedido de amizade' : `Você tem ${friendRequests} pedidos de amizade`, 2600);
    }
  } catch (e) { /* sem internet */ }
  syncAdFree();
  applyBadgePerks();
  renderAccountViews();
  refreshPushAlerts();                       // outra conta tinha ligado as notificações neste aparelho (notificacoes.js)
  checkReplies();
  if (profile && profile.avisos && profile.avisos.length) showNoticesWhenFree(profile.avisos);
  await syncProgress(true);
  syncPublicAchievements();                  // as conquistas que aparecem no cartão (conquistas.js)
  startInvitePolling();                      // amigos podem chamar para jogar (convites.js)
  if (game && game.mode === 'daily') syncDailyWithServer();
  if (profile && !profile.nome_escolhido && event === 'SIGNED_IN') showNickname(true);
}

/** Salva o apelido. Devolve { erro } ou { nome, trocado }: apelido ofensivo ou
    reservado vira um apelido fofo no servidor ("Sr(a) Coelho(a) 4821"). */
async function setNickname(name) {
  let r;
  try { r = await rpc('definir_nome', { nome: name }); } catch (e) { return { erro: 'Sem conexão. Tente de novo.' }; }
  if (r.erro === 'nome_em_uso') return { erro: 'Esse apelido já está em uso.' };
  if (r.erro === 'bloqueado') return { erro: 'Sua conta não pode mudar de apelido.' };
  if (r.erro === 'espera') { if (profile) profile.troca_em = r.troca_em; return { erro: nicknameWaitText(r.troca_em) }; }
  if (r.erro) return { erro: 'Use de 3 a 20 letras, números, espaço, ponto, - ou _.' };
  if (!r.trocado) { try { profile = await rpc('meu_perfil'); } catch (e) { /* o prazo aparece na próxima vez */ } }
  if (profile) { profile.nome = r.nome; profile.nome_escolhido = true; }
  return { nome: r.nome, trocado: !!r.trocado };
}

/** "Você poderá mudar o apelido em 12 dias (23/12)." */
function nicknameWaitText(when) {
  const date = new Date(when);
  const days = Math.max(1, Math.ceil((date - Date.now()) / 864e5));
  const day = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
  return `Você poderá mudar o apelido de novo em ${days} ${days === 1 ? 'dia' : 'dias'} (${day}).`;
}

/** Denuncia o apelido de alguém do ranking. */
async function reportNickname(id) {
  try {
    const r = await rpc('denunciar', { alvo: id });
    if (r.erro === 'limite') return toast('Você já fez muitas denúncias hoje', 2600);
    if (r.erro) return toast('Não deu para denunciar esse apelido', 2600);
    toast('Obrigado. O apelido vai ser revisado', 2600);
  } catch (e) {
    toast('Sem conexão. Tente de novo', 2400);
  }
}

/** Marca os avisos da moderação como vistos (para não aparecerem de novo). */
function noticesSeen(ids) {
  if (profile) profile.avisos = [];
  rpc('avisos_vistos', { ids }).catch(() => {});
}

/** Escolhe as insígnias que aparecem (lista de ids, na ordem; [] = nenhuma). */
async function chooseBadges(ids) {
  try {
    const r = await rpc('escolher_selos', { selos: ids });
    if (r && r.ok && profile) { profile.selos_escolhidos = r.selos; profile.selo = r.selo; applyBadgePerks(); }
  } catch (e) { toast('Sem conexão. Tente de novo', 2200); }
  renderAccountViews();
}

/* =====================================================================
   SUGESTÕES E ERROS
   ===================================================================== */

const FEEDBACK_ERRORS = {
  link: 'Links não são aceitos. Escreva sem o endereço.',
  curto: 'Escreva um pouco mais.',
  longo: 'O texto passou de 1000 caracteres.',
  limite: 'Você já enviou 5 mensagens hoje. Tente de novo amanhã.',
  cheio: 'Muitas mensagens hoje. Tente de novo amanhã.',
};

/** Dados técnicos que vão junto (nada pessoal). */
function feedbackTechInfo() {
  const ua = navigator.userAgent || '';
  const device = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
    : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : 'outro';
  const browser = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox\//.test(ua) ? 'Firefox'
    : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'outro';
  const installed = window.matchMedia && matchMedia('(display-mode: standalone)').matches;
  return {
    versao: appVersion ? appVersion.versao : '?',
    aparelho: `${device} · ${browser}${installed ? ' · instalado' : ''}`,
    tela: `${innerWidth}x${innerHeight}`,
    modo: game ? game.mode : '',
    visual: `${store.get('skin', 'papel')} · ${store.get('theme', 'auto')}`,
    idioma: navigator.language || '',
  };
}

/** Envia; devolve { ok } ou { erro: 'texto para mostrar' }. */
async function sendFeedback(tipo, texto) {
  try {
    const r = await rpc('enviar_mensagem', { tipo, texto, tecnico: feedbackTechInfo(), visitante: visitorId() });
    if (r && r.ok) { store.set('fbSent', Date.now()); return { ok: true }; }
    return { erro: FEEDBACK_ERRORS[r && r.erro] || 'Não deu para enviar. Tente de novo.' };
  } catch (e) {
    return { erro: 'Sem conexão. Tente de novo.' };
  }
}

let repliesChecked = false;

/** Procura respostas às mensagens deste aparelho/conta e mostra quando der. */
async function checkReplies() {
  if (repliesChecked || !serverEnabled()) return;
  repliesChecked = true;
  let list;
  try { list = await rpc('minhas_respostas', { visitante: visitorId() }); } catch (e) { repliesChecked = false; return; }
  if (Array.isArray(list) && list.length) showRepliesWhenFree(list);
}

/** Tocou na notificação de resposta da equipe: mostra as novas ou, se já foram vistas, as guardadas. */
async function openLatestReplies() {
  repliesChecked = true;
  let list = [];
  try { list = await rpc('minhas_respostas', { visitante: visitorId() }); } catch (e) { /* sem internet: as guardadas */ }
  if (Array.isArray(list) && list.length) {
    showReplies(list, true);
    rememberReplies(list);
    return;
  }
  const kept = store.get('fbReplies', []);
  if (kept.length) showReplies(kept, false);
  else showFeedback();
}

/** Guarda no aparelho (para reler nas Configurações) e avisa o servidor que foram vistas. */
function rememberReplies(list) {
  const kept = store.get('fbReplies', []).filter(o => !list.some(n => n.id === o.id));
  store.set('fbReplies', [...list, ...kept].slice(0, 10));
  rpc('marcar_respostas_vistas', { visitante: visitorId(), ids: list.map(r => r.id) }).catch(() => {});
}

/* =====================================================================
   PROGRESSO NA NUVEM
   Usa o mesmo pacote do "Guardar progresso" (BACKUP_KEYS). Se outro
   aparelho salvou antes, junta os dois: em cada modo fica o lado com mais
   partidas; segredos somam; a Palavra do dia mais recente vence; o resto
   (aparência, ajustes) fica como está neste aparelho.
   ===================================================================== */

/** Junta o progresso do aparelho com o da nuvem (em cada modo, fica o que tem mais partidas). */
function mergeProgress(local, cloud) {
  const merged = { ...cloud, ...local };
  const statsL = local.stats || {}, statsC = cloud.stats || {};
  merged.stats = { ...statsC };
  for (const [key, value] of Object.entries(statsL)) {
    if (!statsC[key] || (value && value.played || 0) >= (statsC[key].played || 0)) merged.stats[key] = value;
  }
  const union = (a = [], b = []) => [...new Set([...(a || []), ...(b || [])])];
  if (local.secrets || cloud.secrets) {
    const a = local.secrets || {}, b = cloud.secrets || {};
    merged.secrets = { ...b, ...a, found: union(a.found, b.found), unlocked: union(a.unlocked, b.unlocked) };
  }
  if (local.colecao || cloud.colecao) merged.colecao = mergeCollections(local.colecao, cloud.colecao);
  if (local.conquistas || cloud.conquistas) merged.conquistas = mergeAchievements(local.conquistas, cloud.conquistas);
  if (local.social || cloud.social) {        // contadores das partidas com amigos: fica o maior de cada
    const a = local.social || {}, b = cloud.social || {};
    merged.social = Object.fromEntries(['jogos', 'versus', 'coop'].map(k => [k, Math.max(a[k] || 0, b[k] || 0)]));
  }
  if (local.daily || cloud.daily) {
    const a = local.daily, b = cloud.daily;
    const score = d => (d ? d.day * 100 + (d.over ? 50 : 0) + (d.g ? d.g.length : 0) : -1);
    merged.daily = score(a) >= score(b) ? a : b;
  }
  return merged;
}

/** Dois objetos têm o mesmo conteúdo? */
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Sincroniza o progresso com a nuvem. */
async function syncProgress(afterLogin) {
  if (!signedIn()) return;
  clearTimeout(syncTimer);
  try {
    const local = backupData().dados;
    let r = await rpc('salvar_progresso', { dados: local, base: store.get('cloudAt', null) });
    if (r && r.conflito) {
      const merged = mergeProgress(local, r.dados || {});
      r = await rpc('salvar_progresso', { dados: merged, base: r.progresso_em });
      if (r && r.ok && !sameJson(merged, local)) {
        store.set('cloudAt', r.progresso_em);
        for (const key of BACKUP_KEYS) {
          if (key in merged) store.set(key, merged[key]);
        }
        if (afterLogin) {
          toast('Progresso da nuvem recuperado', 2000);
          setTimeout(() => location.reload(), 1600);   // recarrega para valer tudo (aparência, segredos…)
        }
        return;
      }
    }
    if (r && r.ok) store.set('cloudAt', r.progresso_em);
  } catch (e) { /* sem internet: tenta de novo no fim da próxima partida */ }
}

/** Chamado no fim de cada partida: guarda na nuvem uns segundos depois. */
function queueProgressSync() {
  if (!signedIn()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncProgress(false), 2500);
}

/* =====================================================================
   PALAVRA DO DIA PELO SERVIDOR
   ===================================================================== */

/**
 * Com sessão salva, a conta leva uns segundos para carregar ao abrir o jogo (a biblioteca vem
 * da internet). Um palpite nesse meio-tempo ia como "sem conta" e a partida não entrava no
 * ranking: espera a conta carregar (no máximo `ms`).
 */
async function waitForSavedSession(ms = 8000) {
  if (signedIn() || !serverEnabled() || !hasSavedSession()) return;
  loadServer().catch(() => {});
  const limite = Date.now() + ms;
  while (!signedIn() && hasSavedSession() && Date.now() < limite) await new Promise(r => setTimeout(r, 120));
}

/** Confere um palpite no servidor. Devolve { cores, fim, ganhou, palavra?, emoji?, dia } ou { erro }. */
async function checkDailyGuess(guess, allGuesses) {
  await waitForSavedSession();
  if (signedIn()) {
    // palpites feitos antes de a conta carregar sobem primeiro, para a partida da conta ficar na ordem certa
    if (game.g.length && dailySyncedDay !== game.day) await syncDailyWithServer();
    const r = await rpc('jogar_dia', { palpite: guess });
    if (r.erro) return r;
    dailySyncedDay = r.dia;
    if (Array.isArray(r.insignias_novas) && r.insignias_novas.length) celebrateNewBadges(r.insignias_novas);
    return r;
  }
  const r = await rpc('conferir_dia', { palpites: allGuesses, visitante: visitorId() });
  return r.erro ? r : { ...r, cores: r.cores[r.cores.length - 1] };
}

/**
 * Ganhou insígnia de data comemorativa (ex.: Natal) ao terminar a Palavra do dia:
 * atualiza o perfil (o tema da insígnia fica liberado na hora) e avisa depois do resultado.
 */
async function celebrateNewBadges(list) {
  try { profile = await rpc('meu_perfil'); applyBadgePerks(); syncAdFree(); } catch (e) { /* aparece ao abrir de novo */ }
  list.forEach((b, i) => setTimeout(() => {
    toast(`${b.icone} Você ganhou a insígnia ${b.nome}!`, 4200);   // o tema liberado ganha janela própria (avisos.js)
  }, 3800 + i * 4400));
}

/** Partida do dia já respondida pelo servidor: aplica a palavra e o fim. */
function applyDailyEnd(r) {
  game.ans = { w: String(r.palavra || '').toLocaleLowerCase('pt-BR'), n: normalizeWord(r.palavra || '') };
  if (r.emoji) game.deco = r.emoji;
  game.over = true;
  game.won = !!r.ganhou;
}

let dailyPending = false;
let dailySync = null;       // conversa com o servidor sobre a partida de hoje, em andamento
let dailySyncedDay = -1;    // dia em que a partida deste aparelho já bate com a da conta

/**
 * A sessão caiu sem a pessoa sair (ou ainda não voltou): antes do 1º palpite, pergunta se entra de
 * novo, para a partida contar no ranking e na sequência da conta. Devolve true para seguir sem conta.
 */
async function confirmDailyWithoutAccount() {
  if (signedIn() || !serverEnabled() || !store.get('comConta') || game.semConta || game.g.length) return true;
  await waitForSavedSession();
  if (signedIn()) return true;
  if (!game || game.mode !== 'daily') return false;   // saiu da Palavra do dia enquanto esperava
  confirmDialog({
    title: 'Você não está na sua conta',
    text: 'A sessão terminou neste aparelho. Entre de novo para esta Palavra do dia contar no ranking e na sequência da sua conta.',
    icon: DIALOG_ICONS.login, confirm: 'Entrar', cancel: 'Jogar sem contar',
    onConfirm: () => signInWithGoogle(),
    onCancel: () => { game.semConta = true; closeModal(); submitDailyGuess(); },
  });
  return false;
}

/** Enter na Palavra do dia: manda ao servidor e só então revela as cores. */
async function submitDailyGuess() {
  if (dailyPending) return;
  dailyPending = true;
  const seguir = await confirmDailyWithoutAccount();
  dailyPending = false;
  if (!seguir) return;
  const guess = game.cur, day = game.day;
  dailyPending = true; animating = true;
  $('#board').classList.add('wait');
  let r;
  try {
    r = await checkDailyGuess(guess, game.g.concat(guess));
  } catch (e) {
    r = { erro: /precisa_/.test(e.message) ? 'conta' : 'rede' };
  }
  dailyPending = false; animating = false;
  $('#board').classList.remove('wait');
  if (!game || game.mode !== 'daily' || game.day !== day) return;
  if (r.erro === 'rede') return toast('Sem conexão: a Palavra do dia precisa de internet', 2800);
  if (r.erro === 'conta') return toast('Sua sessão terminou. Entre de novo em Configurações', 3000);
  if (r.erro === 'palavra_invalida') return rejectGuess('Palavra fora da lista');
  if (r.erro === 'partida_acabou') { toast('Essa partida já terminou'); return syncDailyWithServer(); }
  if (r.erro) return toast('Não deu para conferir agora. Tente de novo', 2600);
  if (r.dia !== game.day) { toast('Virou o dia: nova Palavra do dia', 2600); return newDailyGame(); }

  if (!game.g.length) game.ini = Date.now();     // começo da partida (se subir depois, o tempo conta daqui)
  game.g.push(guess); game.who.push(0);
  game.e.push([...r.cores]);
  game.anim = game.g.length - 1; game.cur = ''; game.pos = 0;
  if (r.fim) applyDailyEnd(r);
  playSound('enter');
  animating = true;
  renderBoard();
  setTimeout(() => afterGuessRevealed(0, !!r.ganhou), flipDuration());
}

let tournamentPending = false;
const TOURNAMENT_ERRORS = {
  rede: 'Sem conexão: o torneio precisa de internet', encerrado: 'Este torneio já acabou', nao_comecou: 'O torneio ainda não começou',
  partida_acabou: 'Essa palavra já terminou', fora_de_ordem: 'Termine a palavra anterior primeiro',
  aguardando: 'Você já jogou este confronto', conta_nova: 'Contas criadas depois do início ficam para o próximo torneio', eliminado: 'Você já saiu desta chave', nao_existe: 'Torneio não encontrado',
};

/** Enter num torneio oficial ou numa chave: o servidor confere e devolve as cores (a palavra só no fim). */
async function submitTournamentGuess() {
  if (tournamentPending) return;
  const guess = game.cur, tor = game.tor;
  const call = tor.kind === 'chave'
    ? ['jogar_chave', { codigo: tor.codigo, palpite: guess }]
    : ['jogar_torneio', { torneio: tor.id, ordem: tor.ordem, palpite: guess }];
  tournamentPending = true; animating = true;
  $('#board').classList.add('wait');
  let r;
  try { r = await rpc(...call); } catch (e) { r = { erro: 'rede' }; }
  tournamentPending = false; animating = false;
  $('#board').classList.remove('wait');
  if (!game || game.tor !== tor) return;                 // a pessoa saiu do torneio enquanto esperava
  if (r.erro === 'palavra_invalida') return rejectGuess('Palavra fora da lista');
  if (r.erro) return toast(TOURNAMENT_ERRORS[r.erro] || 'Não deu para conferir agora. Tente de novo', 2800);
  game.g.push(guess); game.who.push(0);
  game.e.push([...r.cores]);
  game.anim = game.g.length - 1; game.cur = ''; game.pos = 0;
  if (r.fim) {
    game.ans = { w: String(r.palavra || '').toLocaleLowerCase('pt-BR'), n: normalizeWord(r.palavra || '') };
    game.over = true; game.won = !!r.ganhou;
    tor.ganhos = tournamentPoints(game.won, game.g.length);
    if ('pontos' in tor) tor.pontos += tor.ganhos;
  }
  playSound('enter');
  animating = true;
  renderBoard();
  setTimeout(() => afterGuessRevealed(0, !!r.ganhou), flipDuration());
}

/**
 * Com conta: junta a partida de hoje do aparelho com a da conta. Se a conta já tem palpites, eles
 * valem (para continuar em outro aparelho). Se não tem, os palpites feitos sem conta neste
 * aparelho sobem, também com a partida já terminada (a conta demorou a carregar, a sessão
 * caiu, ou a pessoa entrou depois de jogar), a não ser que ela tenha escolhido "Jogar sem contar".
 * Uma conversa por vez: quem chama de novo recebe a mesma.
 */
function syncDailyWithServer() {
  if (!signedIn() || !game || game.mode !== 'daily') return Promise.resolve();
  if (!dailySync) dailySync = pullDailyFromServer().finally(() => { dailySync = null; });
  return dailySync;
}

async function pullDailyFromServer() {
  let p;
  try { p = await rpc('partida_de_hoje'); } catch (e) { return; }
  if (!game || game.mode !== 'daily' || p.dia !== game.day) return;
  const local = game.g.length;
  if (p.palpites.length < local) {
    if (p.palpites.length || (game.over && game.semConta)) return;   // jogou com a conta em outro aparelho, ou não quis contar
    await uploadDailyGuesses();
    return;
  }
  dailySyncedDay = game.day;
  if (p.palpites.length === local && !!p.fim === !!game.over) return;
  game.g = p.palpites.slice();
  game.who = game.g.map(() => 0);
  game.e = p.cores.map(c => [...c]);
  game.cur = ''; game.pos = 0; game.anim = -1;
  if (p.fim) applyDailyEnd(p);
  saveGame();
  renderBoard(); renderKeys(); renderBar();
  if (p.fim && !local) { recordStats(); renderModes(); renderSide(); }
}

/** O servidor não conhece a função com estes parâmetros (PostgREST: PGRST202)? */
const unknownRpcSignature = e => {
  const server = e && e.server;
  return !!server && (server.code === 'PGRST202' || /could not find the function/i.test(server.message || ''));
};

/**
 * jogar_dia com a hora em que a partida começou (para o tempo do ranking ser justo). Depois de
 * publicar, o site novo pode chegar antes do SQL novo (a Action "Estrutura do servidor" roda junto
 * com o GitHub Pages): se o servidor ainda não conhece "comeco", manda de novo sem ele. O palpite
 * vale do mesmo jeito; só o tempo passa a contar do primeiro palpite, como antes.
 */
async function playDailyGuess(guess, comeco) {
  if (!comeco) return rpc('jogar_dia', { palpite: guess });
  try {
    return await rpc('jogar_dia', { palpite: guess, comeco });
  } catch (e) {
    if (!unknownRpcSignature(e)) throw e;
    return rpc('jogar_dia', { palpite: guess });
  }
}

/** Manda à conta, na ordem, os palpites de hoje feitos sem ela neste aparelho. */
async function uploadDailyGuesses() {
  const day = game.day, guesses = game.g.slice();
  const comeco = game.ini ? new Date(game.ini).toISOString() : null;
  for (const [i, guess] of guesses.entries()) {
    let r;
    try { r = await playDailyGuess(guess, i ? null : comeco); } catch (e) { return; }
    if (r.erro || r.dia !== day) return;
    if (Array.isArray(r.insignias_novas) && r.insignias_novas.length) celebrateNewBadges(r.insignias_novas);
  }
  dailySyncedDay = day;
}

/* =====================================================================
   RANKING
   ===================================================================== */

const RANKINGS = {
  dia: { label: 'Hoje', fn: 'ranking_do_dia' },
  semana: { label: 'Semana', fn: 'ranking_da_semana' },
  mes: { label: 'Mês', fn: 'ranking_do_mes' },
  seq: { label: 'Sequências', fn: 'ranking_de_sequencias' },
};

/** Ranking: os 50 primeiros e, se a pessoa estiver fora, a linha dela. Com amigos, só ela e os amigos. */
async function loadRanking(kind, friendsOnly) {
  return rpc(RANKINGS[kind].fn, friendsOnly ? { amigos: true } : {});
}

/* =====================================================================
   AMIGOS (pelo ID público, com pedido e aceite)
   ===================================================================== */

let friendRequests = 0;   // pedidos recebidos esperando resposta
let friendCount = 0;      // amigos na lista (sem amigos, nem procura convites para jogar)
/** Limite de amigos por conta (o servidor confere: adicionar_amigo e responder_pedido). */
const FRIEND_LIMIT = 50;

/** Lista de amigos e pedidos. */
async function loadFriends() {
  const r = await rpc('meus_amigos');
  friendRequests = r.recebidos.length;
  friendCount = r.amigos.length;
  return r;
}

const FRIEND_ERRORS = {
  nao_encontrado: 'Nenhum jogador com esse ID.',
  proprio: 'Esse é o seu ID 🙂',
  ja_amigos: 'Vocês já são amigos.',
  limite_amigos: `Você chegou a ${FRIEND_LIMIT} amigos. Remova alguém para adicionar outro.`,
  limite_amigos_outro: `Essa pessoa já tem ${FRIEND_LIMIT} amigos e não pode adicionar mais ninguém agora.`,
  limite_pedidos: 'Muitos pedidos hoje. Tente amanhã.',
};

/** Manda um pedido de amizade pelo código. */
async function addFriend(code) {
  try {
    const r = await rpc('adicionar_amigo', { codigo: code });
    if (r.erro) return { erro: FRIEND_ERRORS[r.erro] || 'Não deu para adicionar.' };
    pushAlertNotify(r.amigos ? 'aceito' : 'pedido', code);   // a outra pessoa recebe, se ligou (notificacoes.js)
    return { ok: true, amigos: !!r.amigos };
  } catch (e) { return { erro: 'Sem conexão. Tente de novo.' }; }
}

/**
 * Aceita ou recusa um pedido de amizade.
 * @returns {Promise<{ok?: boolean, erro?: string}>} erro já em texto (o limite de amigos, sem conexão)
 */
async function answerFriend(code, accept) {
  try {
    const r = await rpc('responder_pedido', { codigo: code, aceitar: accept });
    if (r && FRIEND_ERRORS[r.erro]) return { erro: FRIEND_ERRORS[r.erro] };
    if (accept && r && r.ok) pushAlertNotify('aceito', code);   // quem pediu recebe, se ligou (notificacoes.js)
    return { ok: true };
  } catch (e) { return { erro: 'Sem conexão. Tente de novo.' }; }
}

/** Desfaz uma amizade. */
async function removeFriend(code) {
  try { await rpc('remover_amigo', { codigo: code }); } catch (e) { toast('Sem conexão. Tente de novo'); }
}
