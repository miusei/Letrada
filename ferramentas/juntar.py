"""Junta e encolhe os scripts e estilos da abertura do jogo num arquivo só de cada tipo.

O site é publicado como está (GitHub Pages, sem passo de build): o index.html carrega
pacote/letrada.js e pacote/letrada.css, que este script gera a partir dos arquivos de js/ e css/
listados, NA ORDEM, em ferramentas/pacote.json. Os arquivos de js/ e css/ continuam sendo os que se
editam; os de pacote/ são gerados, vão para o git e nunca se editam à mão.

    python3 ferramentas/juntar.py              # gera o que estiver desatualizado (rápido se nada mudou)
    python3 ferramentas/juntar.py --forcar     # gera tudo de novo
    python3 ferramentas/juntar.py --conferir   # só confere (não precisa do esbuild); sai com 1 se algo
                                               # estiver desatualizado ou fora do lugar
    python3 ferramentas/juntar.py --onde js/tela.js:1:2345
                                               # mostra o trecho do código de um erro do painel

Como junta: cada arquivo é encolhido sozinho pelo esbuild (sem mudar nomes do topo, que os outros
arquivos usam) e os pedaços são emendados, na ordem, um por linha. Os scripts continuam clássicos e
no mesmo escopo global: o pacote roda como se fossem os arquivos, um depois do outro. A 1ª linha do
pacote guarda uma impressão dos arquivos-fonte (fontes:...): é ela que o --conferir compara, então
outra versão do esbuild não conta como "desatualizado". A 2ª linha (BUNDLE_PARTS) diz em que linha
começa cada arquivo, para os erros mandados ao painel virem com o nome do arquivo de verdade.

Precisa do esbuild (versão abaixo). Procura em $ESBUILD, node_modules/.bin, no PATH e, por fim,
baixa pelo npx (npx --yes esbuild@VERSAO).
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LISTA = "ferramentas/pacote.json"
ESBUILD_VERSAO = "0.28.2"
FORMATO = "1"          # mude se mudar o jeito de juntar: obriga a gerar de novo
OPCOES = {
    # es2020: o esbuild não troca o código por sintaxe mais nova do que a que o jogo já usa
    "js": ["--minify", "--loader=js", "--target=es2020", "--charset=utf8", "--legal-comments=none", "--log-level=warning"],
    "css": ["--minify", "--loader=css", "--charset=utf8", "--legal-comments=none", "--log-level=warning"],
}
CABECALHO = "/*! Letrada: gerado por ferramentas/juntar.py a partir de {lista}. Não edite: edite os arquivos e rode o script. fontes:{marca} */\n"
MARCA = re.compile(r"fontes:([0-9a-f]{16})")


def ler(caminho, modo="r"):
    with open(os.path.join(RAIZ, caminho), modo, **({} if "b" in modo else {"encoding": "utf-8"})) as f:
        return f.read()


def carregar_lista():
    return json.loads(ler(LISTA))


def marca(tipo, arquivos):
    """Impressão dos arquivos-fonte, na ordem (muda se qualquer um mudar, entrar, sair ou trocar de lugar)."""
    h = hashlib.sha256(f"formato {FORMATO} {tipo}\n".encode())
    for arq in arquivos:
        h.update(arq.encode() + b"\0" + ler(arq, "rb") + b"\0")
    return h.hexdigest()[:16]


def marca_gravada(saida):
    caminho = os.path.join(RAIZ, saida)
    if not os.path.isfile(caminho):
        return None
    with open(caminho, encoding="utf-8") as f:
        m = MARCA.search(f.readline())
    return m.group(1) if m else None


# ---------- esbuild ----------
def achar_esbuild():
    candidatos = [os.environ.get("ESBUILD"), os.path.join(RAIZ, "node_modules", ".bin", "esbuild"), shutil.which("esbuild")]
    for cand in filter(None, candidatos):
        if os.path.isfile(cand) and os.access(cand, os.X_OK):
            versao = subprocess.run([cand, "--version"], capture_output=True, text=True).stdout.strip()
            if versao == ESBUILD_VERSAO:
                return [cand]
            print(f"aviso: {cand} é o esbuild {versao}; o projeto usa o {ESBUILD_VERSAO}", file=sys.stderr)
    npx = shutil.which("npx")
    if npx:
        return [npx, "--yes", f"esbuild@{ESBUILD_VERSAO}"]
    sys.exit("Não achei o esbuild nem o npx. Instale o Node.js (que traz o npx) e rode de novo.")


def encolher(esbuild, tipo, arquivo):
    r = subprocess.run(esbuild + OPCOES[tipo], input=ler(arquivo, "rb"), capture_output=True)
    if r.returncode != 0:
        sys.exit(f"esbuild falhou em {arquivo}:\n{r.stderr.decode(errors='replace')}")
    codigo = r.stdout.decode("utf-8")
    return codigo if codigo.endswith("\n") else codigo + "\n"


def gerar(esbuild, tipo, saida, arquivos):
    pedacos = [encolher(esbuild, tipo, arq) for arq in arquivos]
    texto = CABECALHO.format(lista=LISTA, marca=marca(tipo, arquivos))
    if tipo == "js":
        # linha 1: cabeçalho; linha 2: em que linha começa cada arquivo; daí em diante, os arquivos
        inicio, partes = 3, []
        for arq, pedaco in zip(arquivos, pedacos):
            partes.append([inicio, arq])
            inicio += pedaco.count("\n")
        texto += f"globalThis.BUNDLE_PARTS={json.dumps(partes, separators=(',', ':'))};\n"
    texto += "".join(pedacos)
    caminho = os.path.join(RAIZ, saida)
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    base, ext = os.path.splitext(caminho)
    temporario = f"{base}.novo{ext}"
    with open(temporario, "w", encoding="utf-8", newline="\n") as f:
        f.write(texto)
    if tipo == "js" and shutil.which("node"):
        r = subprocess.run(["node", "--check", temporario], capture_output=True, text=True)
        if r.returncode != 0:      # ex.: o mesmo nome declarado com const/let em dois arquivos
            os.remove(temporario)
            sys.exit(f"O pacote não passou no node --check:\n{r.stderr}")
    os.replace(temporario, caminho)


# ---------- conferências ----------
def problemas_de_lugar(lista):
    """O que está fora do lugar: arquivos que faltam, tags velhas no index.html, sw.js, arquivos novos esquecidos."""
    erros = []
    index, sw = ler("index.html"), ler("sw.js")
    try:
        preguicosos = re.findall(r"^\s+(\w+): \[", ler("js/modulos.js").split("LAZY_MODULES = {")[1].split("};")[0], re.M)
    except IndexError:
        preguicosos = []
    fora = {t: set(lista.get("fora", {}).get(t, [])) for t in ("js", "css")}
    fora["js"] |= {f"js/{m}.js" for m in preguicosos}
    for tipo, pasta, tag in (("js", "js", r'<script\b[^>]*\bsrc="{}"'), ("css", "css", r'<link\b[^>]*\bhref="{}"')):
        saida, arquivos = lista[tipo]["saida"], lista[tipo]["arquivos"]
        repetidos = sorted({a for a in arquivos if arquivos.count(a) > 1})
        if repetidos:
            erros.append(f"{LISTA}: repetidos na lista de {tipo}: {repetidos}")
        erros += [f"{LISTA}: {a} não existe" for a in arquivos if not os.path.isfile(os.path.join(RAIZ, a))]
        if len(re.findall(tag.format(re.escape(saida)), index)) != 1:
            erros.append(f"index.html: precisa carregar {saida} uma vez só")
        for a in arquivos:
            if re.search(tag.format(re.escape(a)), index):
                erros.append(f"index.html: {a} já vem no pacote; tire a tag dele")
        for a in sorted(set(re.findall(tag.format(rf"({pasta}/[^/\"]+\.{tipo})"), index)) - set(arquivos)):
            erros.append(f"index.html: tire a tag de {a} e acrescente-o à lista de {tipo} em {LISTA} (no lugar certo da ordem)")
        if f"'{saida}'" not in sw:
            erros.append(f"sw.js: {saida} precisa estar na lista ARQUIVOS")
        erros += [f"sw.js: {a} já vem no pacote; tire-o da lista ARQUIVOS" for a in arquivos if f"'{a}'" in sw]
        soltos = sorted(f"{pasta}/{n}" for n in os.listdir(os.path.join(RAIZ, pasta)) if n.endswith(f".{tipo}"))
        for a in soltos:
            if a not in arquivos and a not in fora[tipo]:
                erros.append(f"{a} não está em {LISTA}: acrescente-o à lista de {tipo} (ou a \"fora\", se não for da abertura)")
    return erros


def desatualizados(lista):
    return [(t, lista[t]["saida"]) for t in ("js", "css")
            if marca_gravada(lista[t]["saida"]) != marca(t, lista[t]["arquivos"])]


def onde(local):
    """js/tela.js:1:2345 (como vem no painel) → o trecho do pacote naquele ponto."""
    m = re.match(r"^(.+?):(\d+):(\d+)$", local)
    if not m:
        sys.exit("Use: --onde js/arquivo.js:linha:coluna")
    arq, linha, coluna = m.group(1), int(m.group(2)), int(m.group(3))
    texto = ler(carregar_lista()["js"]["saida"]).split("\n")
    partes = json.loads(texto[1][len("globalThis.BUNDLE_PARTS="):-1])
    inicio = dict((a, i) for i, a in partes).get(arq)
    if inicio is None:
        sys.exit(f"{arq} não está no pacote")
    codigo = texto[inicio - 1 + linha - 1]
    print(f"{arq}, perto da coluna {coluna} (código encolhido; procure o trecho no arquivo):")
    print("  …" + codigo[max(0, coluna - 120):coluna + 120] + "…")


def main():
    args = sys.argv[1:]
    if "--onde" in args:
        return onde(args[args.index("--onde") + 1])
    lista = carregar_lista()
    erros = problemas_de_lugar(lista)
    if "--conferir" in args:
        erros += [f"{saida} está desatualizado: rode python3 ferramentas/juntar.py" for _, saida in desatualizados(lista)]
        for e in erros:
            print("✗ " + e)
        if not erros:
            print("pacote em dia com os arquivos-fonte")
        return 1 if erros else 0
    if erros:
        for e in erros:
            print("✗ " + e)
        return 1
    fazer = [(t, lista[t]["saida"]) for t in ("js", "css")] if "--forcar" in args else desatualizados(lista)
    if not fazer:
        print("pacote em dia")
        return 0
    esbuild = achar_esbuild()
    for tipo, saida in fazer:
        gerar(esbuild, tipo, saida, lista[tipo]["arquivos"])
        print(f"gerado {saida} ({os.path.getsize(os.path.join(RAIZ, saida)) // 1024} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
