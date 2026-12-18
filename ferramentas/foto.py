"""Tira uma foto do jogo para conferir o visual, sem precisar escrever script.

Exemplos (da pasta do projeto):
  python ferramentas/foto.py                                  # celular, claro, tema padrão
  python ferramentas/foto.py --tema dourado --escuro --largura 1280
  python ferramentas/foto.py --tema natal --parado            # versão de "Reduzir animações"
  python ferramentas/foto.py --palpites PRATO,LIVRO --recorte 0,200,390,600
  python ferramentas/foto.py --js "showAppearance()" --saida /tmp/aparencia.png

O jogo abre com o servidor de mentira (testes/mock_supabase.js), já no Clássico e sem
janelas abertas. A foto sai em /tmp/foto.png (ou --saida). --recorte x,y,largura,altura
deixa a imagem menor e só com o que interessa.
"""
import argparse
import functools
import http.server
import os
import socket
import sys
import threading

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "testes"))
from apoio import JA_JOGOU, MOCK_SUPABASE, data_fixa  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

PRONTO = ("() => typeof game !== 'undefined' && game && typeof fullDictionary !== 'undefined'"
          " && fullDictionary !== null && !(typeof runningIntro !== 'undefined' && runningIntro)")


def servidor():
    """Serve a pasta do projeto numa porta livre."""
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        porta = s.getsockname()[1]

    class Quieto(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", porta), functools.partial(Quieto, directory=RAIZ))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, porta


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--tema", help="id do tema (papel, dourado, prancheta, natal...)")
    p.add_argument("--escuro", action="store_true", help="modo escuro")
    p.add_argument("--parado", action="store_true", help="Reduzir animações ligado")
    p.add_argument("--largura", type=int, default=390)
    p.add_argument("--altura", type=int, default=800)
    p.add_argument("--data", default="2026-12-16T10:00:00-03:00", help="data e hora fingidas")
    p.add_argument("--palpites", default="", help="palavras separadas por vírgula (ex.: PRATO,LIVRO)")
    p.add_argument("--js", default="", help="código para rodar antes da foto (ex.: showAppearance())")
    p.add_argument("--esperar", type=int, default=1200, help="ms antes da foto (deixa animações andarem)")
    p.add_argument("--recorte", default="", help="x,y,largura,altura")
    p.add_argument("--saida", default="/tmp/foto.png")
    a = p.parse_args()

    srv, porta = servidor()
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        ctx = nav.new_context(viewport={"width": a.largura, "height": a.altura}, bypass_csp=True,
                              color_scheme="dark" if a.escuro else "light")
        ctx.add_init_script(data_fixa(a.data))
        ctx.add_init_script(JA_JOGOU)
        ctx.add_init_script(MOCK_SUPABASE)
        if a.parado:
            ctx.add_init_script("localStorage.setItem('palpite:a11y', JSON.stringify({motion: true}))")
        pg = ctx.new_page()
        pg.goto(f"http://127.0.0.1:{porta}/index.html")
        pg.wait_for_function(PRONTO, timeout=15000, polling=50)
        pg.evaluate("closeModal(); if (game.mode === 'daily' && !game.g.length) setMode('classic')")
        if a.tema:   # mostra o tema mesmo sem a insígnia (só para a foto)
            pg.evaluate(f"setSkinColors('{a.tema}'); setSkinDecor((SKINS.find(s => s.id === '{a.tema}') || {{}}).fx)")
        for palavra in filter(None, a.palpites.split(",")):
            pg.evaluate(f"game.cur = '{palavra.strip().upper()}'; game.pos = game.L - 1; submitGuess()")
            pg.wait_for_timeout(1800)
        if a.js:
            pg.evaluate(a.js)
        if a.tema:   # de novo: com "Reduzir animações" a abertura pode reaplicar o tema salvo depois
            pg.wait_for_timeout(300)
            pg.evaluate(f"setSkinColors('{a.tema}'); setSkinDecor((SKINS.find(s => s.id === '{a.tema}') || {{}}).fx)")
        pg.wait_for_timeout(a.esperar)
        opcoes = {"path": a.saida}
        if a.recorte:
            x, y, w, h = map(int, a.recorte.split(","))
            opcoes["clip"] = {"x": x, "y": y, "width": w, "height": h}
        pg.screenshot(**opcoes)
        nav.close()
    srv.shutdown()
    print(a.saida)


if __name__ == "__main__":
    main()
