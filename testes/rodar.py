"""Roda todos os testes do Letrada.

Uso (na pasta do projeto):
    python testes/rodar.py              # todos os testes
    python testes/rodar.py diaria       # só os arquivos/testes com "diaria" no nome

Antes, uma vez só:
    pip install -r testes/requisitos.txt
    python -m playwright install chromium

O script sobe um servidor local com o jogo, abre um Chromium invisível e
executa cada função que começa com "teste_" nos arquivos testes/teste_*.py.
No fim mostra o resumo; se algo falhar, sai com código 1 (útil no GitHub).
"""
import functools
import http.server
import importlib.util
import os
import socket
import sys
import threading
import time
import traceback

from playwright.sync_api import sync_playwright

PASTA = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(PASTA)
sys.path.insert(0, PASTA)
from apoio import Teste  # noqa: E402


def subir_servidor():
    """Servidor HTTP do jogo numa porta livre, em segundo plano."""
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        porta = s.getsockname()[1]

    class Silencioso(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    servidor = http.server.ThreadingHTTPServer(("127.0.0.1", porta), functools.partial(Silencioso, directory=RAIZ))
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    return servidor, f"http://127.0.0.1:{porta}/index.html"


def carregar_testes(filtro):
    testes = []
    for nome in sorted(os.listdir(PASTA)):
        if not (nome.startswith("teste_") and nome.endswith(".py")):
            continue
        spec = importlib.util.spec_from_file_location(nome[:-3], os.path.join(PASTA, nome))
        modulo = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(modulo)
        for atributo in dir(modulo):
            funcao = getattr(modulo, atributo)
            if atributo.startswith("teste_") and callable(funcao):
                titulo = f"{nome[6:-3]} › {atributo[6:].replace('_', ' ')}"
                if not filtro or filtro.lower() in titulo.lower():
                    testes.append((titulo, funcao, funcao.__code__.co_firstlineno))
    return sorted(testes, key=lambda x: (x[0].split(" › ")[0], x[2]))


def main():
    filtro = sys.argv[1] if len(sys.argv) > 1 else ""
    testes = carregar_testes(filtro)
    if not testes:
        sys.exit(f"Nenhum teste encontrado com '{filtro}'.")
    servidor, url = subir_servidor()
    falhas, inicio = [], time.time()
    print(f"Rodando {len(testes)} testes…\n")
    with sync_playwright() as p:
        navegador = p.chromium.launch()
        for titulo, funcao, _ in testes:
            t = Teste(navegador, url)
            comeco = time.time()
            try:
                funcao(t)
                t.fechar()
                print(f"  ✓ {titulo}  ({time.time() - comeco:.1f}s)")
            except Exception as erro:
                try:
                    t.fechar()
                except Exception:
                    pass
                falhas.append((titulo, erro))
                print(f"  ✗ {titulo}\n      {erro}")
                if not isinstance(erro, AssertionError):
                    print("      " + traceback.format_exc().strip().splitlines()[-1])
        navegador.close()
    servidor.shutdown()
    total = time.time() - inicio
    print(f"\n{len(testes) - len(falhas)} de {len(testes)} passaram em {total:.0f}s.")
    if falhas:
        print("Falharam:\n" + "\n".join(f"  - {titulo}" for titulo, _ in falhas))
        sys.exit(1)


if __name__ == "__main__":
    main()
