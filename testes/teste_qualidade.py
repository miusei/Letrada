"""Qualidade do código: regras do ESLint (eslint.config.mjs) e organização do HTML/CSS."""
import os
import re
import shutil
import subprocess

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def teste_codigo_passa_no_eslint(t):
    """Nenhum aviso do ESLint no jogo, no painel, no service worker e no servidor de teste."""
    eslint = shutil.which("eslint")
    if not eslint:
        return                                   # máquina sem ESLint: o teste não se aplica
    env = dict(os.environ)
    if os.path.isdir("/opt/node-tools/node_modules"):
        env["NODE_PATH"] = "/opt/node-tools/node_modules"
    r = subprocess.run([eslint, "js", "sw.js", "testes/mock_supabase.js"], cwd=RAIZ, capture_output=True, text=True, env=env)
    t.confere(r.returncode == 0, "ESLint reclamou:\n" + (r.stdout or r.stderr)[-1500:])


def teste_html_sem_estilo_ou_script_embutido(t):
    """Estilos ficam nos arquivos .css e scripts nos .js (as páginas só apontam para eles)."""
    for pagina in ("index.html", "painel.html", "privacidade.html"):
        html = open(os.path.join(RAIZ, pagina), encoding="utf-8").read()
        t.confere("<style" not in html, f"{pagina} tem <style> embutido")
        t.confere(not re.search(r"<script(?![^>]*\bsrc=)", html), f"{pagina} tem <script> embutido")
        t.confere(not re.search(r"\son[a-z]+=", html), f"{pagina} tem evento inline (onclick=...)")
        t.confere(not re.search(r'\sstyle="', html), f"{pagina} tem style= escrito no HTML")


def teste_estilos_do_js_so_com_valores_calculados(t):
    """No HTML montado pelo JavaScript, style= só para valores calculados (cor da insígnia, largura de barra)."""
    for arquivo in ("js/interface.js", "js/painel.js"):
        codigo = open(os.path.join(RAIZ, arquivo), encoding="utf-8").read()
        fixos = [s for s in re.findall(r'style="([^"]*)"', codigo) if "${" not in s]
        t.igual(fixos, [], f"estilos fixos em {arquivo} (use uma classe do CSS)")
