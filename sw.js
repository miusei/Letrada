// Letrada: guarda o jogo no aparelho para funcionar offline.
// Ao publicar uma versão nova, troque o número aqui E no versao.json (os dois iguais):
// é isso que faz os jogadores receberem a atualização e verem o aviso de versão nova.
const VERSAO = 'letrada-1.54.0';
const ARQUIVOS = ['./', 'index.html', 'privacidade.html', 'versao.json', 'palavras.json', 'manifest.webmanifest', 'css/fontes.css', 'css/base.css', 'css/tabuleiro.css', 'css/janelas.css', 'css/apoio.css', 'css/momentos.css', 'css/conta.css', 'css/torneios.css', 'css/extras.css', 'css/animacoes.css', 'css/datas.css', 'css/promocao.css', 'css/corrida.css', 'css/celular.css', 'css/computador.css', 'css/acesso.css', 'css/privacidade.css',
  'js/util.js', 'js/modulos.js', 'js/config.js', 'js/novidades.js', 'js/dados.js', 'js/jogo.js', 'js/frase.js', 'js/corrida.js', 'js/salas.js', 'js/online.js', 'js/servidor.js', 'js/tela.js', 'js/janelas.js', 'js/imagem.js', 'js/publicidade.js', 'js/lateral.js', 'js/aparencia.js', 'js/torneios.js', 'js/avisos.js', 'js/servicos.js', 'js/lembrete.js', 'js/faixa-promocao.js', 'js/promocao.js', 'js/animacoes.js', 'js/efeitos.js', 'js/conquistas.js', 'js/convites.js', 'js/main.js', 'js/vendor/qrcode.js',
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

// Lembrete diário (js/lembrete.js): o aviso chega vazio e o texto é montado aqui.
const DIA_1 = Date.UTC(2026, 11, 9);         // primeiro dia (DAILY.start em js/config.js)
const LANCAMENTO = Date.UTC(2027, 0, 1);     // volta a ser nº 1 (DAILY.launch)
self.addEventListener('push', e => {
  const agora = Date.now() - 3 * 3600000;    // Brasília: UTC−3
  const numero = Math.floor((agora - (agora >= LANCAMENTO ? LANCAMENTO : DIA_1)) / 86400000) + 1;
  e.waitUntil(self.registration.showNotification('Letrada', {
    body: `A Palavra do dia nº ${numero} está esperando por você.`,
    icon: 'icones/letrada-192.png', badge: 'icones/letrada-maskable-192.png', tag: 'palavra-do-dia', data: { url: './' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(janelas => {
    const aberta = janelas.find(j => new URL(j.url).origin === location.origin);
    return aberta ? aberta.focus() : self.clients.openWindow('./');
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
