"""
Letrada: baixa do Wikcionário os verbetes das palavras MENOS COMUNS do jogo
e gera significados.json (classe, divisão silábica, significado, origem,
sinônimos e antônimos).

Como usar (precisa de Python 3 e internet, não precisa instalar nada):
    python baixar_verbetes.py                 # as 2500 respostas mais raras
    python baixar_verbetes.py --quantas 4000  # mais palavras
    python baixar_verbetes.py --diarias       # as candidatas a Palavra do dia,
                                              # juntando ao significados.json que já existe

O script procura o palavras.json ao lado dele ou na pasta acima (a raiz do
repositório). Se não achar, baixa a lista do site do jogo. As respostas
ficam em ordem de frequência, da mais comum para a mais rara; o script pega as
últimas da lista. Plurais ficam de fora.

O arquivo significados.json aparece na raiz do repositório, ao lado do
index.html (ou ao lado do script, se ele estiver numa pasta sozinho). Envie-o junto com o resto e o jogo passa a mostrar o verbete no fim
da partida quando a resposta for uma dessas palavras.

Boas maneiras com o Wikcionário: o script se identifica, guarda cada página em
cache (pasta cache_wikcionario) e espera um pouco entre as chamadas. Se a
internet cair no meio, rode de novo: ele continua de onde parou. Na primeira
vez leva uns 15 a 20 minutos.

Licença: o texto do Wikcionário é CC BY-SA 4.0. O jogo mostra o crédito e o
link de cada verbete, e o significados.json fica sob a mesma licença.
"""
import argparse
import html
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
PASTA_CACHE = os.path.join(AQUI, "cache_wikcionario")
API = "https://pt.wiktionary.org/w/api.php"
SITE = "https://miusei.github.io/Letrada/"
AGENTE = "LetradaBot/1.0 (jogo de palavras; https://github.com/miusei/Letrada)"
PAUSA = 0.25          # segundos entre chamadas novas
MAX_DEF = 2           # significados por palavra
MAX_CHARS = 200       # tamanho máximo de cada significado
MAX_SIN = 4           # sinônimos/antônimos mostrados

# Rótulos que tiram um significado do jogo (linguagem chula, ofensiva etc.).
RECUSAR = re.compile(r"^\(?\s*(chulo|vulgar|obsceno|obscenidade|pejorativo|depreciativo|ofensivo|tabuísmo|calão)", re.I)
# Significados que só remetem a outra forma da palavra.
SO_FLEXAO = re.compile(r"^(plural|feminino|masculino|diminutivo|aumentativo|superlativo|forma|flexão|conjugação|"
                       r"primeira|segunda|terceira|grafia|variante|particípio|gerúndio)\b", re.I)
# Sentidos antigos (ex.: "pera" = "para") e remissões ("ver lóbi", "o mesmo que isto").
ANTIGO = re.compile(r"^\((arcaico|antigo|obsoleto|desusado|antiquado)\)", re.I)
REMISSAO = re.compile(r"^(\([^)]*\)\s*)?(ver|o mesmo que)\s", re.I)
CLASSES = {"substantivo", "adjetivo", "verbo", "advérbio", "pronome", "interjeição", "preposição",
           "conjunção", "numeral", "artigo", "locução substantiva", "locução adjetiva", "contração"}



def aceitavel(definicao):
    """Recusa sentidos ofensivos, antigos, remissões e simples flexões."""
    d = definicao.strip()
    return not (RECUSAR.search(d) or SO_FLEXAO.search(d) or ANTIGO.search(d) or REMISSAO.search(d))

def normalizar(palavra):
    sem_acento = unicodedata.normalize("NFD", palavra)
    return "".join(c for c in sem_acento if unicodedata.category(c) != "Mn").upper()


def limpar(texto):
    texto = re.sub(r"\[\d+\]", "", texto)        # chamadas de nota: [1]
    texto = re.sub(r"\s+", " ", texto).strip()
    texto = re.sub(r"\s+([,.;:)])", r"\1", texto)
    return texto.strip(" ;")


class LeitorVerbete(HTMLParser):
    """Lê o HTML de uma página do Wikcionário e guarda só a seção Português.

    A página é percorrida em ordem: os títulos (h1, h2, h3) dizem em que parte
    estamos; o primeiro parágrafo em negrito de cada classe é a divisão
    silábica; os itens da lista numerada são os significados (os exemplos,
    que vêm em listas dentro deles, são ignorados).
    """
    IGNORAR = {"style", "script", "table", "sup", "math"}
    VAZIAS = {"br", "img", "link", "meta", "hr", "wbr", "input", "source"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.lingua = self.secao = self.subsecao = ""
        self.em_titulo = None
        self.titulo = []
        self.ignorando = 0
        self.pilha_listas = []          # tipos das listas abertas (ol, ul, dl)
        self.item = None                # texto do item de lista de primeiro nível
        self.paragrafo = None
        self.negrito = None
        self.tonica = False
        self.silaba_atual = []
        self.resultado = {"classes": [], "silabas": None, "tonica": None, "etim": None, "sin": [], "ant": []}

    # --- utilidades ---
    def portugues(self):
        return self.lingua.lower().startswith("português")

    def classe_atual(self):
        nome = re.sub(r"\d+$", "", self.secao.lower()).strip()
        return nome if nome in CLASSES else None

    # --- eventos ---
    def handle_starttag(self, tag, attrs):
        if tag in self.VAZIAS:
            if tag == "br" and not self.ignorando:
                self.handle_data(" ")
            return
        if self.ignorando:                  # dentro de algo ignorado: só conta a profundidade
            self.ignorando += 1
            return
        if tag in self.IGNORAR or "noprint" in (dict(attrs).get("class") or ""):
            self.ignorando = 1
            return
        if tag in ("h1", "h2", "h3", "h4"):
            self.em_titulo, self.titulo = tag, []
        elif tag in ("ol", "ul", "dl"):
            self.pilha_listas.append(tag)
        elif tag in ("li", "dd") and len(self.pilha_listas) == 1:
            self.item = []
        elif tag == "p":
            self.paragrafo = []
        elif tag == "b" and self.paragrafo is not None:
            self.negrito = []
        elif tag == "u" and self.negrito is not None:
            self.tonica = True

    def handle_endtag(self, tag):
        if tag in self.VAZIAS:
            return
        if self.ignorando:
            self.ignorando -= 1
            return
        if tag == self.em_titulo:
            texto = limpar("".join(self.titulo))
            if tag == "h1":
                self.lingua, self.secao, self.subsecao = texto, "", ""
            elif tag == "h2":
                self.secao, self.subsecao = texto, ""
            else:
                self.subsecao = texto
            self.em_titulo = None
        elif tag in ("ol", "ul", "dl"):
            if self.pilha_listas:
                self.pilha_listas.pop()
        elif tag in ("li", "dd") and len(self.pilha_listas) == 1 and self.item is not None:
            self.fechar_item(tag, limpar("".join(self.item)))
            self.item = None
        elif tag == "b" and self.negrito is not None:
            self.fechar_negrito()
        elif tag == "p" and self.paragrafo is not None:
            texto = limpar("".join(self.paragrafo))
            if self.portugues() and self.secao.lower() == "etimologia" and texto and not self.resultado["etim"]:
                self.resultado["etim"] = texto
            self.paragrafo = None
        elif tag == "u":
            self.tonica = False

    def handle_data(self, data):
        if self.ignorando:
            return
        if self.em_titulo:
            self.titulo.append(data)
            return
        if self.item is not None:
            if len(self.pilha_listas) == 1:     # texto do próprio item, não dos exemplos
                self.item.append(data)
            return
        if self.negrito is not None:
            self.negrito.append(data)
            if self.tonica:
                self.silaba_atual.append(data)
        if self.paragrafo is not None:
            self.paragrafo.append(data)

    # --- guarda o que interessa ---
    def fechar_negrito(self):
        texto = limpar("".join(self.negrito))
        if (self.portugues() and self.classe_atual() and not self.resultado["silabas"]
                and "." in texto and " " not in texto):
            self.resultado["silabas"] = texto
            if self.silaba_atual:
                self.resultado["tonica"] = limpar("".join(self.silaba_atual))
        self.negrito, self.silaba_atual = None, []

    def fechar_item(self, tag, texto):
        if not self.portugues() or not texto:
            return
        secao, sub = self.secao.lower(), self.subsecao.lower()
        classe = self.classe_atual()
        if sub.startswith("sinônimo") and classe:
            self.resultado["sin"].extend(p.strip() for p in texto.split(","))
        elif sub.startswith("antônimo") and classe:
            self.resultado["ant"].extend(p.strip() for p in texto.split(","))
        elif secao == "etimologia":
            if not self.resultado["etim"]:
                self.resultado["etim"] = texto
        elif classe and not sub and self.pilha_listas == ["ol"]:
            entrada = next((c for c in self.resultado["classes"] if c["classe"] == classe), None)
            if not entrada:
                entrada = {"classe": classe, "defs": []}
                self.resultado["classes"].append(entrada)
            entrada["defs"].append(texto)


def montar_verbete(palavra, html_pagina):
    """Transforma o HTML da página no verbete enxuto que o jogo mostra (ou None)."""
    leitor = LeitorVerbete()
    leitor.feed(html_pagina)
    r = leitor.resultado
    for entrada in r["classes"]:
        boas = [d.rstrip(" :;") for d in entrada["defs"] if aceitavel(d)]
        if not boas:
            continue
        defs = []
        for d in boas[:MAX_DEF]:
            d = d[0].upper() + d[1:]
            if len(d) > MAX_CHARS:
                d = d[:MAX_CHARS].rsplit(" ", 1)[0].rstrip(",;:") + "…"
            defs.append(d)
        verbete = {"w": palavra, "classe": entrada["classe"], "defs": defs}
        if r["silabas"]:
            verbete["silabas"] = r["silabas"].replace(".", "·")
            if r["tonica"]:
                verbete["tonica"] = r["tonica"]
        if r["etim"] and len(r["etim"]) <= 220 and not RECUSAR.search(r["etim"]):
            verbete["etim"] = r["etim"]
        sin = [s for s in dict.fromkeys(r["sin"]) if s and len(s) <= 24][:MAX_SIN]
        ant = [s for s in dict.fromkeys(r["ant"]) if s and len(s) <= 24][:MAX_SIN]
        if sin:
            verbete["sin"] = sin
        if ant:
            verbete["ant"] = ant
        return verbete
    return None


def buscar_pagina(palavra):
    """HTML da página da palavra (usando o cache), ou '' se ela não existir."""
    os.makedirs(PASTA_CACHE, exist_ok=True)
    arquivo = os.path.join(PASTA_CACHE, urllib.parse.quote(palavra, safe="") + ".html")
    if os.path.exists(arquivo):
        with open(arquivo, encoding="utf-8") as f:
            return f.read()
    parametros = urllib.parse.urlencode({
        "action": "parse", "page": palavra, "prop": "text", "format": "json", "formatversion": 2,
        "redirects": 1, "disableeditsection": 1, "disabletoc": 1, "maxlag": 5,
    })
    pedido = urllib.request.Request(f"{API}?{parametros}", headers={"User-Agent": AGENTE})
    for tentativa in range(5):
        try:
            with urllib.request.urlopen(pedido, timeout=30) as resposta:
                dados = json.load(resposta)
            break
        except (urllib.error.URLError, TimeoutError) as erro:
            espera = 5 * (tentativa + 1)
            print(f"   erro de rede ({erro}); tentando de novo em {espera}s")
            time.sleep(espera)
    else:
        sys.exit("Não consegui falar com o Wikcionário. Verifique a internet e rode de novo.")
    if "error" in dados:
        codigo = dados["error"].get("code")
        if codigo == "maxlag":
            time.sleep(5)
            return buscar_pagina(palavra)
        texto = ""                      # página não existe
    else:
        texto = dados["parse"]["text"]
    with open(arquivo, "w", encoding="utf-8") as f:
        f.write(texto)
    time.sleep(PAUSA)
    return texto


def achar_palavras(caminho):
    """Lê a lista de respostas: do caminho dado, de perto do script ou do site do jogo."""
    candidatos = [caminho] if caminho else [os.path.join(AQUI, "palavras.json"), os.path.join(RAIZ, "palavras.json")]
    for arquivo in candidatos:
        if os.path.exists(arquivo):
            with open(arquivo, encoding="utf-8") as f:
                return json.load(f)["respostas"].split()
    if caminho:
        sys.exit(f"Não achei o arquivo {caminho}.")
    print("palavras.json não está nesta pasta; baixando a lista do site do jogo...")
    pedido = urllib.request.Request(SITE + "palavras.json", headers={"User-Agent": AGENTE})
    with urllib.request.urlopen(pedido, timeout=60) as resposta:
        return json.load(resposta)["respostas"].split()


def achar_diarias():
    """Candidatas a Palavra do dia: ferramentas/diarias.txt do projeto, ao lado do script ou do GitHub."""
    for arquivo in (os.path.join(AQUI, "diarias.txt"), os.path.join(RAIZ, "ferramentas", "diarias.txt")):
        if os.path.exists(arquivo):
            with open(arquivo, encoding="utf-8") as f:
                return f.read().split()
    print("diarias.txt não está nesta pasta; baixando do GitHub...")
    url = "https://raw.githubusercontent.com/miusei/Letrada/main/ferramentas/diarias.txt"
    pedido = urllib.request.Request(url, headers={"User-Agent": AGENTE})
    with urllib.request.urlopen(pedido, timeout=60) as resposta:
        return resposta.read().decode("utf-8").split()


def main():
    args = argparse.ArgumentParser(description="Gera significados.json a partir do Wikcionário.")
    args.add_argument("--quantas", type=int, default=2500, help="quantas respostas mais raras (padrão: 2500)")
    args.add_argument("--palavras", default=None, help="caminho do palavras.json (opcional)")
    args.add_argument("--saida", default=None, help="arquivo a gerar (opcional)")
    args.add_argument("--diarias", action="store_true",
                      help="busca as candidatas a Palavra do dia e junta ao significados.json existente")
    opcoes = args.parse_args()

    if not opcoes.saida:                # dentro do projeto: na raiz; sozinho: ao lado do script
        no_projeto = os.path.exists(os.path.join(RAIZ, "index.html"))
        opcoes.saida = os.path.join(RAIZ if no_projeto else AQUI, "significados.json")

    verbetes, sem = {}, []
    if opcoes.diarias:
        # junta ao arquivo que já existe (as raras continuam lá)
        if os.path.exists(opcoes.saida):
            with open(opcoes.saida, encoding="utf-8") as f:
                verbetes = json.load(f).get("verbetes", {})
            print(f"{len(verbetes)} verbetes já existentes em {opcoes.saida}")
        else:
            print(f"Aviso: {opcoes.saida} não existe; vou criar só com as palavras do dia.")
        raras = [w for w in achar_diarias() if normalizar(w) not in verbetes]
    else:
        respostas = achar_palavras(opcoes.palavras)
        raras = [w for w in respostas if not w.endswith("*")][-opcoes.quantas:]
    print(f"{len(raras)} palavras para buscar (cache em {PASTA_CACHE})")

    for i, palavra in enumerate(raras, 1):
        verbete = montar_verbete(palavra, buscar_pagina(palavra))
        if verbete:
            verbetes[normalizar(palavra)] = verbete
        else:
            sem.append(palavra)
        if i % 100 == 0 or i == len(raras):
            print(f"   {i}/{len(raras)}  ({len(verbetes)} com verbete)")

    saida = {
        "versao": 1,
        "fonte": "Wikcionário (https://pt.wiktionary.org), com cortes e adaptações.",
        "licenca": "CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Detalhes em LICENCAS/LEIAME.txt.",
        "verbetes": verbetes,
    }
    with open(opcoes.saida, "w", encoding="utf-8") as f:
        json.dump(saida, f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(os.path.dirname(opcoes.saida), "sem_verbete.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(sem))
    tamanho = os.path.getsize(opcoes.saida) / 1024
    print(f"\nPronto: {len(verbetes)} verbetes em {opcoes.saida} ({tamanho:.0f} KB).")
    print(f"{len(sem)} palavras ficaram sem verbete (lista em sem_verbete.txt, na mesma pasta).")


if __name__ == "__main__":
    main()
