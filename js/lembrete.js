/**
 * Letrada — lembrete diário da Palavra do dia.
 *
 * Opcional e desligado de início (Configurações, seção Jogo → Lembrete diário). Liga as
 * notificações do navegador e manda a inscrição ao servidor de salas
 * (salas/src/lembretes.js), que avisa na hora escolhida (Brasília) se a pessoa
 * ainda não jogou o dia. O aviso chega vazio e o texto é montado aqui no
 * aparelho, pelo service worker (sw.js). Nada da pessoa vai junto.
 *
 * Guardado: 'lembrete' = { hora, endpoint } enquanto ligado.
 * Depende de: util.js, config.js (ROOMS), jogo.js (todayNumber), salas.js
 * (roomServerHttp), janelas.js
 */

const REMINDER_DEFAULT_HOUR = 19;
const REMINDER_HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

/** O navegador sabe receber avisos (e o jogo tem para onde mandar a inscrição)? */
const reminderSupported = () => !!(roomServerOn() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);

/** iPhone fora da tela de início: o Safari só entrega avisos ao jogo instalado. */
const reminderNeedsInstall = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
  && !(window.matchMedia && matchMedia('(display-mode: standalone)').matches) && !navigator.standalone;

/** Chave pública do servidor, no formato que o navegador pede. */
function reminderKeyBytes(text) {
  const base = (text + '='.repeat((4 - (text.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base), c => c.charCodeAt(0));
}

/** Pedido ao servidor de salas (texto simples: o navegador não precisa perguntar antes). */
async function reminderCall(action, body) {
  const response = await fetch(`${roomServerHttp()}/lembrete/${action}`, body ? { method: 'POST', body: JSON.stringify(body) } : {});
  if (!response.ok) throw new Error('lembrete ' + response.status);
  return action === 'chave' ? response.json() : response.text();
}

/** Liga (ou muda a hora). Devolve '' se deu certo, ou o motivo para mostrar. */
async function enableReminder(hour) {
  if (!reminderSupported()) return 'Este navegador não recebe lembretes.';
  if (reminderNeedsInstall()) return 'No iPhone, adicione o Letrada à tela de início e abra por lá para receber lembretes.';
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') return 'As notificações estão bloqueadas para o Letrada nas configurações do navegador.';
  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const { chave } = await reminderCall('chave');
      subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: reminderKeyBytes(chave) });
    }
    const played = dailyDoneToday() ? todayNumber() : 0;
    await reminderCall('inscrever', { endpoint: subscription.endpoint, hora: hour, jogou: played });
    store.set('lembrete', { hora: hour, endpoint: subscription.endpoint });
    return '';
  } catch (e) {
    return 'Não deu para ligar o lembrete agora. Confira a internet e tente de novo.';
  }
}

/** Desliga: cancela a inscrição no navegador e no servidor. */
async function disableReminder() {
  const saved = store.get('lembrete', null);
  store.del('lembrete');
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    const endpoint = (subscription && subscription.endpoint) || (saved && saved.endpoint);
    if (subscription && !pushSubscriptionInUse()) await subscription.unsubscribe();   // as notificações usam a mesma (notificacoes.js)
    if (endpoint) await reminderCall('remover', { endpoint });
  } catch (e) { /* sem internet: o servidor apaga sozinho quando o aviso voltar como cancelado */ }
}

/** Jogou a Palavra do dia: o lembrete de hoje não precisa tocar. */
function reminderPlayed(day) {
  const saved = store.get('lembrete', null);
  if (saved && saved.endpoint && reminderSupported()) reminderCall('jogou', { endpoint: saved.endpoint, dia: day }).catch(() => {});
}

/** Resumo para a linha das Configurações. */
function reminderSummary() {
  const saved = store.get('lembrete', null);
  return saved ? `Ligado · todo dia às ${saved.hora}h, se você ainda não jogou` : 'Um aviso por dia, na hora que você escolher';
}

/** Janela do lembrete (Configurações, seção Jogo → Lembrete diário): painel, com os botões fixos no pé. */
function showReminder(message = '') {
  const saved = store.get('lembrete', null);
  const hour = saved ? saved.hora : REMINDER_DEFAULT_HOUR;
  const options = REMINDER_HOURS.map(h => `<option value="${h}"${h === hour ? ' selected' : ''}>${h}h</option>`).join('');
  const install = reminderNeedsInstall()
    ? '<p class="note">No iPhone, os lembretes só chegam com o Letrada adicionado à tela de início (Compartilhar → Adicionar à Tela de Início).</p>' : '';
  openPanel({
    id: 'lembrete', title: 'Lembrete diário', back: 'Configurações', onBack: () => showSettings('jogo'), keep: true,
    body: `<p class="note">Um aviso por dia, no horário de Brasília, lembrando que a Palavra do dia está esperando. Se você já jogou, ele não toca.</p>
      ${panelSection('Quando', [
        panelRow({ title: '<label for="rmHour">Horário</label>', sub: saved ? 'Ligado' : 'Desligado', icon: SETTINGS_ICONS.bell, tone: saved ? 'ok' : '',
          end: `<select id="rmHour">${options}</select>` }),
      ], 'quando', `${install}<p class="note" id="rmMsg" role="status">${escapeHtml(message)}</p>`)}`,
    foot: saved
      ? '<button class="btn" data-rm-off>Desligar</button><button class="btn pri" data-rm-on>Salvar horário</button>'
      : '<button class="btn pri" data-rm-on>Ligar lembrete</button>',
  });
  $('#md').onclick = async event => {
    const button = event.target.closest('button');
    if (!button) return;
    if ('rmOff' in button.dataset) {
      await disableReminder();
      return showReminder('Lembrete desligado.');
    }
    if ('rmOn' in button.dataset) {
      button.disabled = true;
      $('#rmMsg').textContent = 'Ligando…';
      const problem = await enableReminder(Number($('#rmHour').value));
      if (problem) {
        button.disabled = false;
        $('#rmMsg').textContent = problem;
        return;
      }
      showReminder(`Pronto: todo dia às ${store.get('lembrete').hora}h, se você ainda não jogou.`);
    }
  };
}
