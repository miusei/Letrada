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


def teste_pacote_em_dia_com_os_arquivos_fonte(t):
    """pacote/letrada.js e pacote/letrada.css (o que o jogador recebe) correspondem aos arquivos de js/ e css/,
    na ordem de ferramentas/pacote.json, e nada ficou fora do lugar (tag velha no index.html, arquivo novo
    esquecido fora da lista, sw.js guardando o arquivo solto)."""
    import json
    r = subprocess.run(["python3", os.path.join(RAIZ, "ferramentas", "juntar.py"), "--conferir"], capture_output=True, text=True)
    t.confere(r.returncode == 0, "rode python3 ferramentas/juntar.py:\n" + r.stdout[-1500:])
    lista = json.load(open(os.path.join(RAIZ, "ferramentas", "pacote.json"), encoding="utf-8"))
    with open(os.path.join(RAIZ, lista["js"]["saida"]), encoding="utf-8") as f:
        f.readline()
        partes = json.loads(f.readline().strip()[len("globalThis.BUNDLE_PARTS="):-1])
    t.igual([a for _, a in partes], lista["js"]["arquivos"], "cada arquivo da lista está no pacote, na ordem")


def teste_regras_puras_sem_navegador(t):
    """Cores do palpite e pontos do versus, conferidos no node (testes/logica.test.mjs), sem abrir página."""
    r = subprocess.run(["node", os.path.join(RAIZ, "testes", "logica.test.mjs")], capture_output=True, text=True)
    falhas = [linha for linha in r.stdout.splitlines() if linha.startswith("not ok")]
    t.confere(r.returncode == 0, "regras puras: " + ("; ".join(falhas) or r.stderr.strip()[-400:]))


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
    import glob
    for arquivo in [f"js/{n}.js" for n in ("tela", "janelas", "aparencia", "torneios", "avisos", "servicos")] + sorted(os.path.relpath(f, RAIZ) for f in glob.glob(os.path.join(RAIZ, "js", "painel", "*.js"))):
        codigo = open(os.path.join(RAIZ, arquivo), encoding="utf-8").read()
        fixos = [s for s in re.findall(r'style="([^"]*)"', codigo) if "${" not in s]
        t.igual(fixos, [], f"estilos fixos em {arquivo} (use uma classe do CSS)")


def teste_partes_da_estrutura_cabem_no_editor_e_estao_em_dia(t):
    """As partes do estrutura.sql cabem no SQL Editor e são iguais ao arquivo original."""
    import sys
    sys.path.insert(0, os.path.join(RAIZ, "ferramentas"))
    from divide_estrutura import dividir, LIMITE
    original = open(os.path.join(RAIZ, "supabase", "estrutura.sql"), encoding="utf-8").read()
    esperadas = dividir(original)
    for n, parte in enumerate(esperadas, 1):
        caminho = os.path.join(RAIZ, "supabase", f"estrutura-parte{n}.sql")
        t.confere(os.path.exists(caminho), f"falta {caminho}: rode ferramentas/divide_estrutura.py")
        gravada = open(caminho, encoding="utf-8").read()
        t.confere(len(gravada) < 95_000, f"parte {n} grande demais para o editor")
        t.confere(parte.rstrip("\n") in gravada, f"parte {n} desatualizada: rode ferramentas/divide_estrutura.py")
    t.confere(LIMITE < 95_000, "limite das partes")


def teste_todo_tema_tem_cor_de_identidade(t):
    """Cada tema tem `mark` (#rrggbb): é a cor do selo dele no placar online."""
    codigo = open(os.path.join(RAIZ, "js", "aparencia.js"), encoding="utf-8").read()
    bloco = codigo[codigo.index("const SKINS = ["):codigo.index("];", codigo.index("const SKINS = ["))]
    temas = re.findall(r"\{ id: '([a-z]+)'[^\n]*", bloco)
    sem = [linha.split("'")[1] for linha in re.findall(r"\{ id: '[a-z]+'[^\n]*", bloco) if not re.search(r"mark: '#[0-9a-fA-F]{6}'", linha)]
    t.confere(len(temas) >= 8, f"temas encontrados: {temas}")
    t.igual(sem, [], "temas sem cor de identidade (mark)")


def teste_nomes_do_topo_nao_se_repetem_entre_scripts(t):
    """Os scripts dividem o mesmo espaço de nomes: o mesmo const/let/function em dois arquivos quebra o jogo."""
    vistos, repetidos = {}, []
    pastas = [os.path.join(RAIZ, "js"), os.path.join(RAIZ, "js", "temas")]
    for pasta in pastas:
        for nome in sorted(os.listdir(pasta)):
            if not nome.endswith(".js"):
                continue
            codigo = open(os.path.join(pasta, nome), encoding="utf-8").read()
            for m in re.finditer(r"^(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)", codigo, re.M):
                if m.group(1) in vistos and vistos[m.group(1)] != nome:
                    repetidos.append(f"{m.group(1)} ({vistos[m.group(1)]} e {nome})")
                vistos.setdefault(m.group(1), nome)
    t.igual(repetidos, [], "nomes declarados em mais de um script")


def teste_light_dark_so_em_cores(t):
    """light-dark() só funciona com cores: em opacidade, filtro ou tamanho, o navegador ignora a regra inteira."""
    ruins = []
    for pasta in ("css", os.path.join("css", "temas")):
        for nome in sorted(os.listdir(os.path.join(RAIZ, pasta))):
            if not nome.endswith(".css"):
                continue
            for n, linha in enumerate(open(os.path.join(RAIZ, pasta, nome), encoding="utf-8"), 1):
                if re.match(r"\s*(opacity|filter|width|height|top|left|right|bottom|transform|font-size)\s*:\s*light-dark\(", linha):
                    ruins.append(f"{nome}:{n}")
    t.igual(ruins, [], "light-dark() fora de cor")


def teste_animacoes_dos_temas_nao_redesenham_a_tela(t):
    """Nos efeitos dos temas, animação contínua só com transform e opacity (o celular move sem redesenhar).
    Mexer em top/left/box-shadow/background-position a cada quadro deixa o jogo travado (o Dourado chegou a 32 qps)."""
    proibidas = re.compile(r"^\s*(top|left|right|bottom|width|height|margin|box-shadow|background-position|background)\s*:")
    ruins = []
    pasta = os.path.join(RAIZ, "css", "temas")
    for nome in sorted(os.listdir(pasta)):
        css = open(os.path.join(pasta, nome), encoding="utf-8").read()
        for m in re.finditer(r"@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}", css):
            for linha in m.group(2).splitlines():
                if proibidas.match(linha):
                    ruins.append(f"{nome} › {m.group(1)}: {linha.strip()}")
    t.igual(ruins, [], "propriedades que redesenham a tela dentro de @keyframes")



def teste_painel_sem_dialogos_do_navegador(t):
    """O painel não usa alert, confirm nem prompt: erro junto do campo e confirmação numa janela própria (js/painel/base.js)."""
    import glob
    achados = []
    for arquivo in sorted(glob.glob(os.path.join(RAIZ, "js", "painel", "*.js"))):
        for n, linha in enumerate(open(arquivo, encoding="utf-8"), 1):
            if re.search(r"(?<![\w.])(alert|confirm|prompt)\(", linha):
                achados.append(f"{os.path.relpath(arquivo, RAIZ)}:{n}")
    t.igual(achados, [], "diálogos do navegador no painel")


# ---------- escala de design (tokens em css/base.css) ----------

TAMANHOS_DA_ESCALA = {11, 12, 13, 14, 15, 16, 18, 22, 28, 36}     # px, sempre em rem: var(--t-*)
RAIOS_DA_ESCALA = {4, 8, 12, 16, 999}                             # px: var(--r-*)

# Casos antigos e justificados fora da escala: (seletor, motivo). Vale para qualquer valor nesse seletor.
# Valor novo fora da escala vira falha: use um token (--t-*, --r-*) ou acrescente aqui, com o motivo.
EXCECOES_ESCALA = [
    (r"\.brand\b", "logotipo: tamanho fixo em px, que não cresce com o texto grande (o cabeçalho precisa caber)"),
    (r"(^|[\s,])\.k\b", "teclas: px de propósito, o teclado se ajusta à tela (só cresce um pouco no texto grande)"),
    (r"\.stamp\b", "carimbo da Prancheta: enfeite"),
    (r"^\.md$", "raio da janela (20 px), mais aberto que o dos cartões"),
    (r"\.cr-tempo|\.cr-fim-tempo|\.code\b|\.tcode-big|\.pc b|\.pc-i|\.pcard h2|\.md h2$|\.sobre h2|\.inv-|\.react-pop"
     r"|\.adblock-icon|\.tmedal|\.ach-ic|\.step ", "números grandes, emojis e títulos de destaque (24 a 44 px)"),
    (r"\.score-pop|\.prize|\.streak b|\.side h4|\.side-rank h4|\.frase-strip|\.md h2\.sec",
     "títulos pequenos de 17 a 19 px (Lexend e Fraunces), entre dois passos da escala"),
    (r"\.ad-label|\.pr-oque|\.cr-n::after", "etiquetas minúsculas (9 e 10 px) de enfeite"),
]


def valores_fora_da_escala():
    """Tamanhos de letra e raios em css/*.css (fora o painel e a página de privacidade, que têm estilo
    próprio, e os cenários de css/temas) que não estão na escala de css/base.css."""
    achados = []
    for nome in sorted(os.listdir(os.path.join(RAIZ, "css"))):
        if not nome.endswith(".css") or nome in ("painel.css", "privacidade.css"):
            continue
        css = re.sub(r"/\*.*?\*/", "", open(os.path.join(RAIZ, "css", nome), encoding="utf-8").read(), flags=re.S)
        for regra in re.finditer(r"([^{}]+)\{([^{}]*)\}", css):
            seletor = " ".join(regra.group(1).split())
            for d in re.finditer(r"(font-size|font|border-radius)\s*:\s*([^;]+);", regra.group(2)):
                prop, valor = d.group(1), " ".join(d.group(2).split())
                if prop == "border-radius":
                    m = re.match(r"(\d+)px\s*(!important)?$", valor)
                    if m and int(m.group(1)) not in RAIOS_DA_ESCALA:
                        achados.append((nome, seletor, f"{prop}: {valor}"))
                    continue
                padrao = r"(?:(?:italic|normal|[1-9]00)\s+)*([\d.]+)(px|rem)\b" if prop == "font" else r"([\d.]+)(px|rem)\s*(!important)?$"
                m = re.match(padrao, valor)
                if not m:
                    continue                                    # var(--t-*), calc(), clamp(), em...
                px = float(m.group(1)) * (16 if m.group(2) == "rem" else 1)
                if m.group(2) == "px" or px not in TAMANHOS_DA_ESCALA:
                    achados.append((nome, seletor, f"{prop}: {valor}"))
    return achados


def teste_valores_fora_da_escala_de_design(t):
    """Letra e raio pelos tokens de css/base.css (--t-*, --r-*). Os casos antigos e justificados ficam em
    EXCECOES_ESCALA e só aparecem como aviso; um valor novo fora da escala falha."""
    novos, tolerados = [], 0
    for nome, seletor, declaracao in valores_fora_da_escala():
        if any(re.search(padrao, seletor) for padrao, _ in EXCECOES_ESCALA):
            tolerados += 1
        else:
            novos.append(f"{nome} › {seletor} › {declaracao}")
    if tolerados:
        print(f"      aviso: {tolerados} valores fora da escala, tolerados (lista EXCECOES_ESCALA)")
    t.igual(novos, [], "valor fora da escala (use var(--t-*) ou var(--r-*), ou justifique em EXCECOES_ESCALA)")


def teste_pesos_de_letra_so_os_carregados(t):
    """Inter 400–600, Lexend 500–700 e Fraunces 600–700: peso fora disso (650, 800...) o navegador simula."""
    ruins = []
    for pasta in ("css", os.path.join("css", "temas")):
        for nome in sorted(os.listdir(os.path.join(RAIZ, pasta))):
            if not nome.endswith(".css"):
                continue
            for n, linha in enumerate(open(os.path.join(RAIZ, pasta, nome), encoding="utf-8"), 1):
                if re.search(r"font-weight\s*:\s*(?!400|500|600|700)\d+|^\s*(?:font:\s*)?(?:italic\s+)?(?!400|500|600|700)[1-9]00\s+[\w(]", linha):
                    ruins.append(f"{nome}:{n}: {linha.strip()}")
    t.igual(ruins, [], "pesos de letra que não são carregados")
