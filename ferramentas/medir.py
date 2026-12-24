"""Mede o jogo como num celular: quanto tempo leva para abrir e se as animações ficam lisas.

  python ferramentas/medir.py abertura          # 1ª vez, em 4G bom, 4G fraco e 3G (com gzip, como no GitHub)
  python ferramentas/medir.py fluidez           # quadros por segundo de cada tema ao revelar um palpite
  python ferramentas/medir.py fluidez dourado,natal
  python ferramentas/medir.py vitais            # 1ª visita no celular simples (4G fraco, CPU 4x): pedidos,
                                                # bytes com gzip, FCP, LCP e TBT (mediana de 5)

Abertura: até o tabuleiro aparecer e até a lista completa de palavras chegar (mediana de 3).
Fluidez: [quadros por segundo, quadros lentos (> 34 ms), percentil 95 em ms], com o processador
4x mais lento. 60 é o ideal; abaixo de ~50 dá para sentir engasgo.
Obs.: o servidor local baixa no máximo 6 arquivos por vez; o GitHub baixa todos juntos,
então no site real a 1ª abertura tende a ser um pouco mais rápida que a medida aqui.
"""
import functools
import gzip
import http.server
import os
import socket
import statistics
import sys
import threading
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "testes"))
from apoio import MOCK_SUPABASE, data_fixa  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

PERFIS = [
    ("Celular bom, 4G", dict(latency=80, downloadThroughput=12e6 / 8, uploadThroughput=4e6 / 8), 3),
    ("Celular simples, 4G fraco", dict(latency=180, downloadThroughput=4e6 / 8, uploadThroughput=1e6 / 8), 6),
    ("Celular simples, 3G", dict(latency=400, downloadThroughput=1.4e6 / 8, uploadThroughput=0.6e6 / 8), 6),
]
ABRIU = "() => typeof game !== 'undefined' && game && game.ans && document.querySelectorAll('#board .tile').length > 0"
LISTA = "() => typeof fullDictionary !== 'undefined' && fullDictionary !== null"
QUADROS = """async () => {
  const q = []; let ant = performance.now(); const fim = ant + 3000;
  game.cur = 'PRATO'; game.pos = 4; submitGuess();
  await new Promise(r => { const f = t => { q.push(t - ant); ant = t; if (t < fim) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  q.sort((a, b) => a - b);
  return [Math.round(q.length / 3), q.filter(x => x > 34).length, Math.round(q[Math.floor(q.length * 0.95)])];
}"""


def servidor():
    """Serve a pasta do projeto com gzip (como o GitHub Pages) numa porta livre."""
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        porta = s.getsockname()[1]

    class Gzip(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            caminho = os.path.join(RAIZ, self.path.split("?")[0].lstrip("/") or "index.html")
            if os.path.isfile(caminho) and "gzip" in self.headers.get("Accept-Encoding", ""):
                dados = gzip.compress(open(caminho, "rb").read())
                self.send_response(200)
                self.send_header("Content-Type", self.guess_type(caminho))
                self.send_header("Content-Encoding", "gzip")
                self.send_header("Content-Length", str(len(dados)))
                self.end_headers()
                self.wfile.write(dados)
                return
            super().do_GET()

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", porta), functools.partial(Gzip, directory=RAIZ))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, porta


def contexto(nav, **extra):
    """Aparelho novo, sem service worker, com o servidor de mentira e sem internet de fora."""
    ctx = nav.new_context(viewport={"width": 390, "height": 800}, service_workers="block", bypass_csp=True, **extra)
    ctx.add_init_script(data_fixa("2026-12-17T10:00:00-03:00"))
    ctx.add_init_script(MOCK_SUPABASE)
    ctx.route(lambda u: "127.0.0.1" not in u, lambda r: r.abort())
    return ctx


def abertura(nav, porta):
    for nome, rede, cpu in PERFIS:
        abriu, lista = [], []
        for _ in range(3):
            ctx = contexto(nav)
            pg = ctx.new_page()
            cdp = ctx.new_cdp_session(pg)
            cdp.send("Network.enable")
            cdp.send("Network.emulateNetworkConditions", dict(offline=False, **rede))
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": cpu})
            t0 = time.perf_counter()
            pg.goto(f"http://127.0.0.1:{porta}/index.html", wait_until="commit")
            pg.wait_for_function(ABRIU, timeout=90000, polling=20)
            abriu.append(time.perf_counter() - t0)
            pg.wait_for_function(LISTA, timeout=90000, polling=20)
            lista.append(time.perf_counter() - t0)
            ctx.close()
        print(f"{nome}: abre {statistics.median(abriu):.1f}s · lista completa {statistics.median(lista):.1f}s", flush=True)


# Observa, desde antes do jogo rodar, o maior desenho (LCP) e as tarefas longas (TBT).
VITAIS_JS = """window.__lcp = 0; window.__longas = [];
new PerformanceObserver(l => l.getEntries().forEach(e => { window.__lcp = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true });
new PerformanceObserver(l => l.getEntries().forEach(e => window.__longas.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });"""
VITAIS = """() => {
  const fcp = (performance.getEntriesByName('first-contentful-paint')[0] || {}).startTime || 0;
  const nav = performance.getEntriesByType('navigation')[0];
  const recursos = performance.getEntriesByType('resource');
  const bytes = recursos.reduce((s, r) => s + r.transferSize, nav.transferSize);
  const tbt = __longas.filter(([ini]) => ini >= fcp).reduce((s, [, d]) => s + Math.max(0, d - 50), 0);
  const maior = Math.max(0, ...__longas.map(([, d]) => d));
  return { pedidos: recursos.length + 1, kb: bytes / 1024, fcp, lcp: __lcp, tbt, maior };
}"""


def vitais(nav, porta, vezes=5):
    """1ª visita no celular simples: o que o Lighthouse chama de FCP, LCP e TBT, medidos pela Performance API."""
    nome, rede, _ = PERFIS[1]
    medidas = []
    for _ in range(vezes):
        ctx = contexto(nav, is_mobile=True, has_touch=True, device_scale_factor=2)
        ctx.add_init_script(VITAIS_JS)
        pg = ctx.new_page()
        cdp = ctx.new_cdp_session(pg)
        cdp.send("Network.enable")
        cdp.send("Network.emulateNetworkConditions", dict(offline=False, **rede))
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        pg.goto(f"http://127.0.0.1:{porta}/index.html", wait_until="commit")
        pg.wait_for_function(ABRIU, timeout=90000, polling=20)
        abriu = pg.evaluate("performance.now()")
        pg.wait_for_function(LISTA, timeout=90000, polling=20)
        lista = pg.evaluate("performance.now()")
        pg.wait_for_timeout(3000)            # tarefas longas que chegam logo depois
        medidas.append(dict(pg.evaluate(VITAIS), tabuleiro=abriu, lista=lista))
        ctx.close()
    med = {k: statistics.median(m[k] for m in medidas) for k in medidas[0]}
    print(f"{nome}, CPU 4x, 1ª visita (mediana de {vezes}): {med['pedidos']:.0f} pedidos · {med['kb']:.0f} KB com gzip · "
          f"FCP {med['fcp'] / 1000:.2f}s · LCP {med['lcp'] / 1000:.2f}s · TBT {med['tbt']:.0f}ms (maior tarefa {med['maior']:.0f}ms) · "
          f"tabuleiro {med['tabuleiro'] / 1000:.2f}s · lista {med['lista'] / 1000:.2f}s", flush=True)


def fluidez(nav, porta, temas):
    for tema in temas:
        ctx = contexto(nav, device_scale_factor=2)
        ctx.add_init_script("localStorage.setItem('palpite:mode', JSON.stringify('classic'));"
                            "localStorage.setItem('palpite:seen','true');"
                            "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'))")
        pg = ctx.new_page()
        ctx.new_cdp_session(pg).send("Emulation.setCPUThrottlingRate", {"rate": 4})
        pg.goto(f"http://127.0.0.1:{porta}/index.html")
        pg.wait_for_timeout(2500)
        pg.evaluate(f"closeModal(); setSkinColors('{tema}'); setSkinDecor((SKINS.find(s => s.id === '{tema}') || {{}}).fx)")
        pg.wait_for_timeout(3500)
        print(tema, pg.evaluate(QUADROS), flush=True)
        ctx.close()


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in ("abertura", "fluidez", "vitais"):
        print(__doc__)
        return
    srv, porta = servidor()
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        if sys.argv[1] == "abertura":
            abertura(nav, porta)
        elif sys.argv[1] == "vitais":
            vitais(nav, porta)
        else:
            temas = sys.argv[2].split(",") if len(sys.argv) > 2 else None
            if not temas:
                pg = contexto(nav).new_page()
                pg.goto(f"http://127.0.0.1:{porta}/index.html")
                pg.wait_for_function(LISTA, timeout=15000)
                temas = pg.evaluate("SKINS.filter(s => !s.custom).map(s => s.id)")
            fluidez(nav, porta, temas)
        nav.close()
    srv.shutdown()


if __name__ == "__main__":
    main()
