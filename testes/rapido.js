/* Modo rápido dos testes (apoio.py injeta antes de a página abrir; nunca chega a jogadores).
   1. Liga window.__letradaRapido: o jogo encurta as animações e as esperas que as acompanham.
   2. Classe "teste-rapido" na raiz: animações e transições do CSS com duração zero, terminam na
      hora (o nome da animação continua o mesmo, então os testes que conferem animationName passam;
      zero, e não 1ms, para não criar transição onde o jogo não tem nenhuma).
   3. Anota o que a página ainda tem para fazer (setTimeout marcados, pedidos de rede, mensagens
      do servidor de salas, animações finitas rodando) para apoio.py esperar a página assentar em
      vez de esperar um tempo fixo: window.__letradaAssentou(prazo, soCurtos). */
(() => {
  window.__letradaRapido = true;

  const CSS = `
    html.teste-rapido *, html.teste-rapido *::before, html.teste-rapido *::after,
    html.teste-rapido::view-transition-group(*), html.teste-rapido::view-transition-old(*),
    html.teste-rapido::view-transition-new(*) {
      animation-duration: 0s !important; animation-delay: 0s !important;
      transition-duration: 0s !important; transition-delay: 0s !important;
    }`;
  const ligarRaiz = () => {
    if (!document.documentElement) return false;
    document.documentElement.classList.add('teste-rapido');
    return true;
  };
  try {
    const folha = new CSSStyleSheet();
    folha.replaceSync(CSS);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, folha];
  } catch (e) { /* navegador sem folhas construídas: só o JS fica rápido */ }
  if (!ligarRaiz()) {
    const vigia = new MutationObserver(() => { if (ligarRaiz()) vigia.disconnect(); });
    vigia.observe(document, { childList: true });
  }

  // ---- o que ainda está para acontecer ----
  const agora = () => performance.timeOrigin + performance.now();   // mesma base em toda página (e no Python)
  const pendentes = new Map();        // id do setTimeout → {quando, curto}
  const CURTO_MS = 100;               // no modo rápido, viradas e esperas do fim ficam abaixo disso
  const original = { set: window.setTimeout, clear: window.clearTimeout, clearIv: window.clearInterval };
  window.setTimeout = function (funcao, ms, ...args) {
    if (typeof funcao !== 'function') return original.set.call(window, funcao, ms, ...args);
    const atraso = Math.max(0, Number(ms) || 0);
    const id = original.set.call(window, function (...a) {
      pendentes.delete(id);
      return funcao.apply(this, a);
    }, ms, ...args);
    pendentes.set(id, { quando: agora() + atraso, curto: atraso <= CURTO_MS });
    return id;
  };
  window.clearTimeout = id => { pendentes.delete(id); return original.clear.call(window, id); };
  window.clearInterval = id => { pendentes.delete(id); return original.clearIv.call(window, id); };

  let pedidos = 0;
  if (window.fetch) {
    const buscar = window.fetch;
    window.fetch = function (...a) {
      pedidos++;
      let fim = false;
      const acabou = () => { if (!fim) { fim = true; pedidos--; } };
      try {
        return buscar.apply(this, a).finally(acabou);
      } catch (e) { acabou(); throw e; }
    };
  }
  const enviar = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...a) {
    pedidos++;
    this.addEventListener('loadend', () => { pedidos--; }, { once: true });
    return enviar.apply(this, a);
  };

  // servidor de salas: uma mensagem pode estar a caminho logo depois de outra ir ou vir
  const SILENCIO_WS_MS = 150;
  let ultimoWs = 0;
  const marcar = () => { ultimoWs = agora(); };
  if (window.WebSocket) {
    const Original = window.WebSocket;
    window.WebSocket = class extends Original {
      constructor(...a) {
        super(...a);
        marcar();
        ['open', 'message', 'close', 'error'].forEach(ev => this.addEventListener(ev, marcar));
      }
      send(dados) { marcar(); return super.send(dados); }
    };
  }

  const animacaoFinitaRodando = () => document.getAnimations().some(a => {
    if (a.playState !== 'running' || !a.effect) return false;
    return Number.isFinite(a.effect.getComputedTiming().endTime);
  });

  /** A página assentou? Nada marcado para antes do `prazo` (ms desde 1970), nenhum pedido no ar,
      servidor de salas quieto e nenhuma animação finita rodando. soCurtos: só conta os setTimeout
      curtos (as esperas que acompanham animação), não os avisos que somem sozinhos. */
  window.__letradaAssentou = (prazo, soCurtos) => {
    if (document.readyState !== 'complete' || pedidos > 0) return false;
    if (agora() - ultimoWs < SILENCIO_WS_MS) return false;
    for (const p of pendentes.values()) if (p.quando <= prazo && (!soCurtos || p.curto)) return false;
    return !animacaoFinitaRodando();
  };
})();
