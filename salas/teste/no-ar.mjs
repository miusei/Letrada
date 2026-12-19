/**
 * Confere o servidor de salas publicado: abre uma sala como anfitrião, entra
 * como convidado e troca uma mensagem. Roda na Action depois de publicar.
 * Uso: node salas/teste/no-ar.mjs wss://letrada-salas.letrada.workers.dev https://miusei.github.io
 */
const [base, origem] = process.argv.slice(2);
const codigo = 'T' + Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, 'X');
const id = () => Math.random().toString(36).slice(2, 12).padEnd(8, 'x');

function abrir(papel) {
  return new Promise((ok, falha) => {
    const ws = new WebSocket(`${base}/sala/${codigo}?papel=${papel}&id=${id()}`, { headers: { Origin: origem } });
    const recebidas = [];
    ws.onopen = () => console.log(`${papel}: conectou`);
    ws.onmessage = e => { console.log(`${papel} recebeu: ${String(e.data).slice(0, 120)}`); recebidas.push(JSON.parse(e.data)); if (recebidas.length === 1) ok({ ws, recebidas }); };
    ws.onerror = e => console.log(`${papel}: erro ${e.message || e.type}`);
    ws.onclose = e => { console.log(`${papel}: fechou ${e.code} ${e.reason}`); falha(new Error(`${papel} fechou antes de abrir`)); };
    setTimeout(() => falha(new Error(`${papel}: nenhuma resposta em 10 s`)), 10000);
  });
}

const espera = ms => new Promise(r => setTimeout(r, ms));
try {
  const a = await abrir('anfitriao');
  const b = await abrir('convidado');
  b.ws.send(JSON.stringify({ d: { t: 'oi' } }));
  await espera(1500);
  const chegou = a.recebidas.some(m => m._ === 'dados' && m.d?.t === 'oi');
  // árbitro: sorteia sem mandar a palavra e confere um palpite
  a.ws.send(JSON.stringify({ _: 'arbitro', q: 1, p: 'sortear', src: 'classic', len: 5, words: 1 }));
  await espera(1500);
  const sorteio = a.recebidas.find(m => m._ === 'arbitro' && m.q === 1);
  if (sorteio && sorteio.id) a.ws.send(JSON.stringify({ _: 'arbitro', q: 2, p: 'conferir', id: sorteio.id, g: 'CASAS', b: [0] }));
  await espera(1500);
  const conferido = a.recebidas.find(m => m._ === 'arbitro' && m.q === 2);
  const arbitroOk = !!(sorteio && sorteio.id && !sorteio.respostas && conferido && Array.isArray(conferido.r) && conferido.r[0].length === 5);
  // saguão: a lista de salas abertas responde
  const lista = await fetch(base.replace(/^ws/, 'http') + '/salas?modo=coop', { headers: { Origin: origem } }).then(r => r.json()).catch(() => null);
  const saguaoOk = Array.isArray(lista);
  console.log(`mensagens: ${chegou ? 'ok' : 'falhou'} · árbitro: ${arbitroOk ? 'ok' : 'falhou'} · saguão: ${saguaoOk ? 'ok' : 'falhou'}`);
  const tudo = chegou && arbitroOk && saguaoOk;
  console.log(tudo ? 'servidor de salas: ok' : 'servidor de salas: com problema');
  a.ws.close(); b.ws.close();
  process.exit(tudo ? 0 : 1);
} catch (e) {
  console.log(String(e));
  process.exit(1);
}
