// Letrada: guarda o jogo no aparelho para funcionar offline.
// Ao publicar uma versão nova, troque o número aqui E no versao.json (os dois iguais):
// é isso que faz os jogadores receberem a atualização e verem o aviso de versão nova.
const VERSAO = 'letrada-1.18.0';
const ARQUIVOS = ['./', 'index.html', 'privacidade.html', 'versao.json', 'palavras.json', 'palavras-7.json', 'palavras-8.json', 'manifest.webmanifest', 'css/letrada.css', 'css/privacidade.css',
  'js/util.js', 'js/config.js', 'js/novidades.js', 'js/dados.js', 'js/jogo.js', 'js/online.js', 'js/servidor.js', 'js/interface.js', 'js/animacoes.js', 'js/efeitos.js', 'js/conquistas.js', 'js/convites.js', 'js/main.js', 'js/vendor/qrcode.js',
  'icones/letrada.svg', 'icones/letrada-192.png', 'icones/letrada-512.png', 'icones/letrada-maskable-192.png', 'icones/letrada-maskable-512.png', 'LICENCAS/LEIAME.txt'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(chaves => Promise.all(chaves.filter(k => k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Arquivos do próprio site: usa a internet quando há, e a cópia guardada quando não há.
// Os efeitos dos temas (js/temas, css/temas) não estão na lista acima: são guardados aqui
// na primeira vez que o tema é usado, e depois funcionam offline também.
// Fontes e a biblioteca do modo online vêm de outros sites e não passam por aqui.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); } return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
