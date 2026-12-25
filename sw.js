// Letrada: guarda o jogo no aparelho para funcionar offline.
// Ao publicar uma versão nova, troque o número aqui E no versao.json (os dois iguais):
// é isso que faz os jogadores receberem a atualização e verem o aviso de versão nova.
const VERSAO = 'letrada-1.58.0';
const ARQUIVOS = ['./', 'index.html', 'privacidade.html', 'versao.json', 'palavras.json', 'manifest.webmanifest', 'pacote/letrada.css', 'css/privacidade.css',
  'pacote/letrada.js', 'js/imagem.js', 'js/vendor/qrcode.js',
  'fontes/inter.woff2', 'fontes/lexend.woff2', 'fontes/fraunces.woff2',
  'icones/letrada.svg', 'icones/letrada-192.png', 'icones/letrada-512.png', 'icones/letrada-maskable-192.png', 'icones/letrada-maskable-512.png', 'LICENCAS/LEIAME.txt', 'LICENCAS/OFL-fontes.txt'];

// Cópia guardada vem primeiro: abrir o jogo de novo é quase instantâneo, até no 3G.
// Cada versão tem a sua caixa (VERSAO). Quando sai versão nova, o navegador baixa este arquivo
// mudado, o service worker novo guarda tudo de novo e apaga a caixa antiga; a partir daí o jogo
// abre na versão nova. Cada arquivo é conferido com o site ('no-cache'): o que não mudou volta
// como "igual ao que você tem" (304, sem baixar de novo) e o que mudou vem inteiro. Assim a
// primeira visita não baixa tudo duas vezes e a atualização só baixa o que mudou.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(ARQUIVOS.map(f => new Request(f, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});

// Avisos. Vazio: o lembrete diário (js/lembrete.js), com o texto montado aqui. Com conteúdo
// (criptografado pelo servidor de salas e aberto pelo navegador): a "Nova Palavra do dia"
// ({ tipo: 'nova', dia }) ou as notificações de amizade, de respostas e de convites
// ({ titulo, texto, tag, abrir }; js/notificacoes.js). Tocar abre o jogo no lugar certo (ou avisa a janela já aberta). O convite, com
// o jogo aberto, avisa a janela assim que chega ({ convite: true }), para ela mostrar sem esperar a busca.
const DIA_1 = Date.UTC(2026, 11, 9);         // primeiro dia (DAILY.start em js/config.js)
const LANCAMENTO = Date.UTC(2027, 0, 1);     // volta a ser nº 1 (DAILY.launch)
const LUGARES = { pedidos: './?abrir=pedidos', resposta: './?abrir=resposta', dia: './?abrir=dia', convite: './?abrir=convite' };
const ICONES = { icon: 'icones/letrada-192.png', badge: 'icones/letrada-maskable-192.png' };
/** Dia interno da Palavra do dia (1 = DIA_1) pela data de Brasília. */
const diaDeHoje = () => Math.floor((Date.now() - 3 * 3600000 - DIA_1) / 86400000) + 1;   // Brasília: UTC−3
/** Número que o jogador vê (recomeça no lançamento). */
const numeroVisto = dia => {
  const data = DIA_1 + (dia - 1) * 86400000;
  return data >= LANCAMENTO ? Math.round((data - LANCAMENTO) / 86400000) + 1 : dia;
};
/** O conteúdo do aviso (null quando vem vazio, como o do lembrete). */
function lerAviso(e) {
  try { return e.data ? e.data.json() : null; } catch (erro) { return null; }
}
self.addEventListener('push', e => {
  const aviso = lerAviso(e);
  let titulo = 'Letrada', opcoes;
  if (aviso && aviso.tipo === 'nova') {
    const dia = Number.isInteger(aviso.dia) && aviso.dia > 0 ? aviso.dia : diaDeHoje();
    opcoes = { body: `Palavra do dia nº ${numeroVisto(dia)} já está disponível`, tag: 'nova-palavra', data: { abrir: 'dia' } };
  } else if (aviso && typeof aviso.titulo === 'string' && typeof aviso.texto === 'string') {
    titulo = aviso.titulo.slice(0, 60);
    opcoes = { body: aviso.texto.slice(0, 200), tag: /^[a-z-]{1,20}$/.test(aviso.tag) ? aviso.tag : 'letrada', renotify: true,
      data: { abrir: LUGARES[aviso.abrir] ? aviso.abrir : '' } };
  } else {
    opcoes = { body: `A Palavra do dia nº ${numeroVisto(diaDeHoje())} está esperando por você.`, tag: 'palavra-do-dia', data: { url: './' } };
  }
  const mostrar = self.registration.showNotification(titulo, { ...ICONES, ...opcoes });
  const avisarJanelas = opcoes.data && opcoes.data.abrir === 'convite'
    ? self.clients.matchAll({ type: 'window' }).then(janelas => janelas.forEach(j => j.postMessage({ convite: true })))
    : null;
  e.waitUntil(Promise.all([mostrar, avisarJanelas]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const abrir = (e.notification.data && e.notification.data.abrir) || '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(janelas => {
    const aberta = janelas.find(j => new URL(j.url).origin === location.origin);
    if (!aberta) return self.clients.openWindow(LUGARES[abrir] || './');
    if (abrir) aberta.postMessage({ abrir });
    return aberta.focus();
  }));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(chaves => Promise.all(chaves.filter(k => k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/** Baixa da internet e guarda na caixa desta versão. */
function buscarEGuardar(req) {
  return fetch(req).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(req, copia)); }
    return r;
  });
}

// Arquivos do próprio site: a cópia guardada desta versão; o que ainda não foi guardado
// (efeitos dos temas, listas de 7 e 8 letras, verbetes) vem da internet e fica guardado.
// O versao.json sempre vai à internet: é ele que avisa que saiu versão nova. O painel também.
// As fontes do jogo (fontes/) são do próprio site e ficam na caixa; as de alguns temas (Google)
// e as bibliotecas de outros sites não passam por aqui.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // versao.json e o painel (que só funciona com internet) vêm sempre da internet; a cópia é só reserva
  if (url.pathname.endsWith('versao.json') || /\/(painel\.html|js\/painel\/|css\/painel\.css)/.test(url.pathname)) {
    e.respondWith(buscarEGuardar(e.request).catch(() => caches.match(e.request)));
    return;
  }
  const pagina = e.request.mode === 'navigate';      // index.html, também com ?sala=...
  e.respondWith(
    caches.match(e.request, { ignoreSearch: pagina })
      .then(guardada => guardada || buscarEGuardar(e.request))
      .catch(() => caches.match('index.html'))
      .then(r => r || caches.match('index.html'))
  );
});
