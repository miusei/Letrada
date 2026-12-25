/**
 * Letrada — notificações que chegam com o jogo fechado (além do Lembrete diário, em lembrete.js).
 *
 * Todas opcionais e desligadas de início, cada uma com o seu interruptor no bloco "Notificações"
 * das Configurações (logo depois de Jogo). Ao ligar a primeira, o navegador pede a permissão.
 * - "Nova Palavra do dia" (sem conta): à 00:00 de Brasília, quando a palavra nova sai. Inscrição
 *   anônima no servidor de salas, como o lembrete (`/lembrete/nova`).
 * - Pedido de amizade recebido (e convite para jogar, no mesmo interruptor "Amigos: pedidos e
 *   convites"), pedido aceito e resposta da equipe no "Fale com a gente" (só com conta): a
 *   inscrição vai ao servidor de salas com a sessão da conta (salas/src/avisos.js), que
 *   pergunta ao Supabase quem é. Quando alguém manda um pedido, aceita ou a equipe responde, o
 *   aparelho de quem fez pede o aviso (`pushAlertNotify`), e o servidor só manda se o Supabase
 *   confirmar que aquilo aconteceu agora mesmo entre os dois.
 * A inscrição do navegador é uma só para tudo (a mesma do lembrete). O texto chega criptografado e o
 * sw.js mostra; tocar abre o jogo no lugar certo (`?abrir=pedidos|resposta|dia|convite`, ou uma
 * mensagem do sw.js com o jogo já aberto). O convite, com o jogo aberto, aparece na hora em que a
 * notificação chega (o sw.js avisa a janela, que confere os convites: `checkInvitesNow`).
 *
 * Guardado: 'avisosPush' = { tipos: { pedido, aceito, resposta }, endpoint, conta } enquanto algum
 * estiver ligado ('pedido' vale também para os convites; a chave não mudou); 'novaPalavra' =
 * { endpoint }; 'avisosSair' = endpoint que ainda precisa ser desligado no servidor (ficou sem
 * internet na hora).
 * Depende de: util.js, config.js, salas.js (roomServerOn, roomServerHttp), servidor.js (accessToken,
 * signedIn, profile, hasSavedSession, waitForSavedSession, openLatestReplies), jogo.js (setMode),
 * lembrete.js (reminderSupported, reminderNeedsInstall, reminderCall, reminderKeyBytes, reminderSummary),
 * paineis.js (panelSection, panelToggle, panelRow), aparencia.js (SETTINGS_ICONS), torneios.js (showAccount),
 * convites.js (checkInvitesNow)
 */

/** [tipo, título do interruptor, linha de apoio] das notificações da conta. */
const PUSH_TYPES = [
  ['pedido', 'Amigos: pedidos e convites', 'Quando alguém quiser ser seu amigo ou te chamar para jogar'],
  ['aceito', 'Pedidos aceitos', 'Quando aceitarem um pedido seu'],
  ['resposta', 'Respostas da equipe', 'Quando responderem a sua mensagem no Fale com a gente'],
];
const PUSH_KEY = 'avisosPush';
const PUSH_UNLINK_KEY = 'avisosSair';
const NEW_WORD_KEY = 'novaPalavra';
const PUSH_PLACES = ['pedidos', 'resposta', 'dia', 'convite'];

const pushAlertsSaved = () => store.get(PUSH_KEY, null);
/** Este tipo da conta está ligado neste aparelho? */
const pushAlertOn = type => !!(pushAlertsSaved() && pushAlertsSaved().tipos[type]);
/** Algum tipo da conta ligado? */
const pushAlertsOn = () => PUSH_TYPES.some(([type]) => pushAlertOn(type));
/** A "Nova Palavra do dia" está ligada? */
const newWordAlertOn = () => !!store.get(NEW_WORD_KEY, null);
/** Alguém ainda usa a inscrição do navegador? (sem ninguém, ela é cancelada) */
const pushSubscriptionInUse = () => !!store.get('lembrete', null) || pushAlertsOn() || newWordAlertOn();

/** Pedido ao servidor de salas (texto simples: o navegador não precisa perguntar antes). Devolve o status. */
async function pushCall(action, body) {
  const response = await fetch(`${roomServerHttp()}/aviso/${action}`, { method: 'POST', body: JSON.stringify(body) });
  return response.status;
}

/** A inscrição do navegador (a mesma do lembrete); com `create`, cria se ainda não houver. */
async function pushSubscription(create) {
  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription && create) {
    const { chave } = await reminderCall('chave');
    subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: reminderKeyBytes(chave) });
  }
  return subscription;
}

/** As chaves da inscrição (o servidor criptografa o texto com elas). */
const pushKeys = subscription => {
  const keys = (subscription.toJSON && subscription.toJSON().keys) || {};
  return { p256dh: keys.p256dh, auth: keys.auth };
};

/** Sem inscrição em uso, cancela a do navegador. */
async function dropUnusedSubscription() {
  try {
    if (pushSubscriptionInUse() || !('serviceWorker' in navigator)) return;
    const subscription = await pushSubscription(false);
    if (subscription) await subscription.unsubscribe();
  } catch (e) { /* o servidor apaga sozinho quando o aviso voltar como cancelado */ }
}

/** Navegador pronto e permissão dada? Devolve '' ou o motivo para mostrar (o navegador pergunta na 1ª vez). */
async function askPushPermission() {
  if (!reminderSupported()) return 'Este navegador não recebe notificações.';
  if (reminderNeedsInstall()) return 'No iPhone, adicione o Letrada à tela de início e abra por lá para receber notificações.';
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  return permission === 'granted' ? '' : 'As notificações estão bloqueadas para o Letrada nas configurações do navegador.';
}

const PUSH_OFFLINE = 'Não deu para mudar as notificações agora. Confira a internet e tente de novo.';

/** Liga ou desliga a "Nova Palavra do dia". Devolve '' ou o motivo. */
async function setNewWordAlert(on) {
  if (!on) {
    const saved = store.get(NEW_WORD_KEY, null);
    store.del(NEW_WORD_KEY);
    try { if (saved) await reminderCall('nova', { endpoint: saved.endpoint, liga: false }); } catch (e) { /* apaga quando o aviso voltar */ }
    await dropUnusedSubscription();
    return '';
  }
  const problem = await askPushPermission();
  if (problem) return problem;
  try {
    const subscription = await pushSubscription(true);
    await reminderCall('nova', { endpoint: subscription.endpoint, chaves: pushKeys(subscription), liga: true });
    store.set(NEW_WORD_KEY, { endpoint: subscription.endpoint });
    return '';
  } catch (e) {
    return PUSH_OFFLINE;
  }
}

/** Manda ao servidor os tipos da conta ligados neste aparelho, com a sessão. Devolve '' ou o motivo. */
async function registerPushAlerts(types) {
  try {
    const subscription = await pushSubscription(true);
    const token = await accessToken();
    if (!token) return 'Entre de novo na conta e tente outra vez.';
    const status = await pushCall('inscrever', { endpoint: subscription.endpoint, chaves: pushKeys(subscription), tipos: types, token });
    if (status === 403) return 'Sua sessão terminou. Entre de novo na conta e tente outra vez.';
    if (status !== 200) throw new Error('aviso ' + status);
    store.set(PUSH_KEY, { tipos: types, endpoint: subscription.endpoint, conta: (profile && profile.codigo) || '' });
    store.del(PUSH_UNLINK_KEY);
    return '';
  } catch (e) {
    return PUSH_OFFLINE;
  }
}

/** Liga ou desliga um tipo da conta. Devolve '' ou o motivo para mostrar. */
async function setPushAlert(type, on) {
  const saved = pushAlertsSaved();
  const types = Object.fromEntries(PUSH_TYPES.map(([t]) => [t, t === type ? on : !!(saved && saved.tipos[t])]));
  if (!Object.values(types).some(Boolean)) {
    await unlinkPushAlerts();
    return '';
  }
  if (!signedIn()) return 'Entre com Google para receber notificações de amigos.';
  return (await askPushPermission()) || registerPushAlerts(types);
}

/**
 * Desliga as notificações da conta neste aparelho e tira a ligação com ela no servidor (desligou os
 * três, saiu da conta ou apagou a conta). Sem internet, tenta de novo na próxima vez que o jogo abrir.
 * A "Nova Palavra do dia" e o lembrete não dependem da conta e continuam.
 */
async function unlinkPushAlerts() {
  const saved = pushAlertsSaved();
  const endpoint = (saved && saved.endpoint) || store.get(PUSH_UNLINK_KEY, '');
  store.del(PUSH_KEY);
  if (!endpoint || !roomServerOn()) return;
  try {
    if (await pushCall('sair', { endpoint }) !== 200) throw new Error('sair');
    store.del(PUSH_UNLINK_KEY);
  } catch (e) {
    store.set(PUSH_UNLINK_KEY, endpoint);
  }
  await dropUnusedSubscription();
}

/**
 * Pede ao servidor que avise a outra pessoa (ela só recebe se ligou aquele tipo, e o servidor só
 * manda se o Supabase confirmar). Não espera nem mostra nada: a notificação é um extra.
 * @param {'pedido'|'aceito'|'convite'} type
 * @param {string} target ID público de quem recebe
 */
async function pushAlertNotify(type, target) {
  if (!roomServerOn() || !signedIn()) return;
  try {
    const token = await accessToken();
    if (token) await pushCall('avisar', { tipo: type, alvo: String(target), token });
  } catch (e) { /* sem internet: o aviso aparece no jogo de qualquer jeito */ }
}

/**
 * Bloco "Notificações" das Configurações (logo depois de Jogo): Nova Palavra do dia, Lembrete diário
 * e, com conta, os avisos de amigos e da equipe; sem conta, uma linha discreta para entrar.
 * Vazio se o navegador não recebe notificações.
 */
function notificationsSection() {
  if (!reminderSupported()) return '';
  const rows = [
    panelToggle({ title: 'Nova Palavra do dia', on: newWordAlertOn(), attrs: 'data-push="nova"', sub: 'À meia-noite, quando a palavra nova sai' }),
    panelRow({ title: 'Lembrete diário', sub: escapeHtml(reminderSummary()), icon: SETTINGS_ICONS.bell, attrs: 'data-reminder' }),
  ];
  const account = serverEnabled() && signedIn();
  if (account) PUSH_TYPES.forEach(([type, title, sub]) => rows.push(panelToggle({ title, on: pushAlertOn(type), attrs: `data-push="${type}"`, sub })));
  const iphone = reminderNeedsInstall() ? '<p class="note">No iPhone, as notificações só chegam com o Letrada na tela de início.</p>' : '';
  const rules = account ? '<p class="note">Chegam com o jogo fechado. Das 22h às 8h, os avisos de amigos e da equipe esperam até as 8h e os convites para jogar não chegam; no máximo 3 por dia.</p>'
    : serverEnabled() ? '<div class="pn-links"><button class="pn-link" data-login>Entre para receber avisos de amigos</button></div>' : '';
  return panelSection('Notificações', rows, 'notificacoes', `${rules}${iphone}<p class="note pn-erro" id="pushMsg" role="status" hidden></p>`);
}

/** Toque num interruptor de notificação nas Configurações. */
async function togglePushAlert(button) {
  const type = button.dataset.push, on = button.getAttribute('aria-checked') !== 'true';
  const message = $('#pushMsg');
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  const problem = type === 'nova' ? await setNewWordAlert(on) : await setPushAlert(type, on);
  button.disabled = false;
  button.removeAttribute('aria-busy');
  if (message) {
    message.textContent = problem;
    message.hidden = !problem;
  }
  if (!problem) button.setAttribute('aria-checked', String(on));
}

/** Entrou na conta: se outra conta tinha ligado as notificações neste aparelho, passa para esta. */
async function refreshPushAlerts() {
  const saved = pushAlertsSaved();
  if (!saved || !profile || !profile.codigo || saved.conta === profile.codigo || !reminderSupported()) return;
  if (Notification.permission !== 'granted') return unlinkPushAlerts();
  if (await registerPushAlerts(saved.tipos)) store.set(PUSH_KEY, { ...saved, conta: '' });   // tenta de novo na próxima vez
}

/**
 * Tocou na notificação: abre o jogo no lugar certo.
 * @param {string} place 'pedidos' (Amigos e conta), 'resposta' (a resposta da equipe), 'dia' (Palavra do dia)
 *   ou 'convite' (confere os convites na hora e mostra a janela do convite)
 */
async function openFromPush(place) {
  if (!PUSH_PLACES.includes(place)) return;
  if (place === 'dia') {
    closeModal();
    if (!game || game.mode !== 'daily') setMode('daily');
    return;
  }
  await waitForSavedSession();
  if (place === 'convite') return signedIn() ? checkInvitesNow() : showSettings('conta');
  if (place === 'pedidos') return signedIn() ? showAccount('pedidos') : showSettings('conta');
  return openLatestReplies();
}

/** Ao abrir o jogo: o lugar pedido pela notificação, a ligação que ficou para desfazer e as mensagens do sw.js. */
function initPushAlerts() {
  const params = new URLSearchParams(location.search);
  const place = params.get('abrir');
  if (place) {
    params.delete('abrir');
    const rest = params.toString();
    history.replaceState(null, '', location.pathname + (rest ? `?${rest}` : '') + location.hash);
    setTimeout(() => openFromPush(place), 0);
  }
  if (store.get(PUSH_UNLINK_KEY, '') || (pushAlertsSaved() && !hasSavedSession())) unlinkPushAlerts();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', event => {
      if (!event.data) return;
      if (event.data.convite === true && signedIn()) checkInvitesNow();     // chegou a notificação de convite
      if (PUSH_PLACES.includes(event.data.abrir)) openFromPush(event.data.abrir);
    });
  }
}
