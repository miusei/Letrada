"""Roda os testes do Letrada.

Uso (na pasta do projeto):
    python testes/rodar.py              # todos os testes
    python testes/rodar.py diaria       # só os arquivos/testes com "diaria" no nome

Antes, uma vez só:
    pip install -r testes/requisitos.txt
    python -m playwright install chromium

O script sobe um servidor local com o jogo, abre um Chromium invisível e
executa cada função que começa com "teste_" nos arquivos testes/teste_*.py.
No fim mostra o resumo; se algo falhar, sai com código 1 (útil no GitHub).

Modo trabalhador (usado por testes/tudo.sh para rodar grupos em paralelo):
    python testes/rodar.py --fila PASTA grupo1 grupo2 ...
pega da fila, um de cada vez, um grupo (arquivo teste_<grupo>.py) que nenhum outro
trabalhador pegou e grava a saída em PASTA/<grupo>.txt. O mesmo navegador, o mesmo
servidor do jogo e o mesmo servidor de salas servem a todos os grupos do trabalhador.
"""
import functools
import http.server
import importlib.util
import os
import socket
import subprocess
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


def carregar_testes(filtro="", grupo=None):
    """Testes cujo título ("grupo › nome") contém `filtro`; com `grupo`, só os do arquivo teste_<grupo>.py."""
    testes = []
    for nome in sorted(os.listdir(PASTA)):
        if not (nome.startswith("teste_") and nome.endswith(".py")):
            continue
        if grupo is not None and nome != f"teste_{grupo}.py":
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


class Executor:
    """Um navegador e um servidor do jogo, reaproveitados por todos os testes que passarem por aqui."""

    def __init__(self, playwright):
        self.playwright = playwright
        self.servidor, self.url = subir_servidor()
        self.navegador = playwright.chromium.launch()

    def rodar(self, testes, escrever):
        """Roda a lista e escreve o relatório com `escrever`; devolve os títulos que falharam."""
        falhas, inicio = [], time.time()
        escrever(f"Rodando {len(testes)} testes…\n")
        for titulo, funcao, _ in testes:
            if not self.navegador.is_connected():          # o navegador caiu: abre outro
                self.navegador = self.playwright.chromium.launch()
            t = Teste(self.navegador, self.url)
            comeco = time.time()
            try:
                funcao(t)
                t.fechar()
                escrever(f"  ✓ {titulo}  ({time.time() - comeco:.1f}s)")
            except Exception as erro:
                try:
                    t.fechar()
                except Exception:
                    pass
                falhas.append(titulo)
                escrever(f"  ✗ {titulo}\n      {erro}")
                if not isinstance(erro, AssertionError):
                    escrever("      " + traceback.format_exc().strip().splitlines()[-1])
        total = time.time() - inicio
        escrever(f"\n{len(testes) - len(falhas)} de {len(testes)} passaram em {total:.0f}s.")
        if falhas:
            escrever("Falharam:\n" + "\n".join(f"  - {titulo}" for titulo in falhas))
        return falhas

    def fechar(self):
        self.navegador.close()
        self.servidor.shutdown()


def pegar(fila, grupo):
    """Reserva o grupo para este trabalhador (criar uma pasta é atômico: só um consegue)."""
    try:
        os.mkdir(os.path.join(fila, grupo + ".pego"))
        return True
    except FileExistsError:
        return False


def trabalhador(fila, grupos):
    falhou = False
    with sync_playwright() as p:
        executor = Executor(p)
        for grupo in grupos:
            if not pegar(fila, grupo):
                continue
            with open(os.path.join(fila, grupo + ".parcial"), "w", encoding="utf-8") as saida:
                def escrever(texto):
                    saida.write(texto + "\n")
                    saida.flush()
                testes = carregar_testes(grupo=grupo)
                if not testes:
                    escrever(f"Nenhum teste no grupo '{grupo}'.")
                    falhou = True
                elif executor.rodar(testes, escrever):
                    falhou = True
            os.replace(os.path.join(fila, grupo + ".parcial"), os.path.join(fila, grupo + ".txt"))
        executor.fechar()
    sys.exit(1 if falhou else 0)


def juntar():
    """Os testes rodam no que o jogador recebe: gera de novo o pacote (pacote/) se os arquivos de js/ ou css/ mudaram."""
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "ferramentas", "juntar.py")], cwd=RAIZ)
    if r.returncode != 0:
        sys.exit("ferramentas/juntar.py falhou: o pacote não corresponde aos arquivos (veja acima).")


def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--fila":      # testes/tudo.sh já gerou o pacote
        return trabalhador(sys.argv[2], sys.argv[3:])
    juntar()
    filtro = sys.argv[1] if len(sys.argv) > 1 else ""
    testes = carregar_testes(filtro)
    if not testes:
        sys.exit(f"Nenhum teste encontrado com '{filtro}'.")
    with sync_playwright() as p:
        executor = Executor(p)
        falhas = executor.rodar(testes, lambda texto: print(texto, flush=True))
        executor.fechar()
    if falhas:
        sys.exit(1)


if __name__ == "__main__":
    main()
