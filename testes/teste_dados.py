"""Conferências nos arquivos de dados, sem abrir o navegador."""
import json
import os
import re
import unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def ler(caminho):
    with open(os.path.join(RAIZ, caminho), encoding="utf-8") as f:
        return f.read()


def normalizar(palavra):
    return "".join(c for c in unicodedata.normalize("NFD", palavra) if unicodedata.category(c) != "Mn").upper()


def teste_listas_de_palavras(t):
    """palavras.json, Palavra do dia, palavras excluídas e nomes de pessoas."""
    dados = json.loads(ler("palavras.json"))
    respostas = [w.rstrip("*") for w in dados["respostas"].split()]
    t.confere(len(respostas) > 5000, "poucas respostas no palavras.json")
    t.igual(len(respostas), len(set(map(normalizar, respostas))), "respostas repetidas")
    for tamanho, sequencia in dados["aceitas"].items():
        t.igual(len(sequencia) % int(tamanho), 0, f"lista de {tamanho} letras com tamanho quebrado")
    for tamanho in dados.get("extras", []):
        extra = json.loads(ler(f"palavras-{tamanho}.json"))["aceitas"]
        t.igual(len(extra) % tamanho, 0, f"palavras-{tamanho}.json com tamanho quebrado")

    # Palavra do dia: as candidatas não vão para o jogo
    diarias = ler("ferramentas/diarias.txt").split()
    t.confere("diarias" not in dados, "candidatas do dia não podem ir no jogo")
    t.confere(len(diarias) >= 1000, "lista da Palavra do dia curta demais")
    t.confere(all(len(normalizar(w)) == 5 for w in diarias), "Palavra do dia fora de 5 letras")
    t.igual(len(diarias), len(set(diarias)), "Palavra do dia repetida")

    # palavras tiradas das respostas (as duas listas do gerador)
    fora = set()
    for bloco in re.findall(r'RESPOSTAS_FORA\|?=set\("""(.*?)"""', ler("ferramentas/gera_palavras.py"), re.S):
        fora |= set(bloco.split())
    unicas = set(respostas)
    sobrando = sorted(fora & unicas)
    t.confere(not sobrando, f"palavras excluídas ainda saem como resposta: {sobrando[:10]}")
    nomes = {"nando", "caio", "paulo", "josé", "tiago", "lúcia", "chico", "maria", "pedro", "lucas"}
    t.igual(sorted(unicas & nomes), [], "nomes de pessoas não podem ser resposta")
    t.confere({"clara", "glória", "lima", "pele", "violeta"} <= unicas, "palavras comuns que também são nomes continuam")


def teste_arquivos_de_publicacao(t):
    """sw.js, versão e novidades prontos para publicar."""
    sw = ler("sw.js")
    arquivos = re.findall(r"'([^']+\.(?:html|json|js|css|png|svg|webmanifest))'", sw)
    faltando = [a for a in arquivos if not os.path.exists(os.path.join(RAIZ, a))]
    t.confere(not faltando, f"o sw.js guarda arquivos que não existem: {faltando}")
    t.confere(re.search(r"VERSAO = 'letrada-\d+\.\d+\.\d+'", sw), "o sw.js precisa de uma VERSAO no formato letrada-1.2.3")
    versao = json.loads(ler("versao.json"))["versao"]
    t.confere(re.fullmatch(r"\d+\.\d+\.\d+", versao), f"versão fora do formato 1.2.3: {versao!r}")
    t.igual(re.search(r"VERSAO = 'letrada-([^']+)'", sw).group(1), versao, "a versão do sw.js precisa ser a mesma do versao.json")
    datas = re.findall(r"data: '([^']+)'", ler("js/novidades.js"))
    t.confere(datas, "nenhuma novidade encontrada")
    t.igual(datas, sorted(datas, reverse=True), "as novidades devem estar da mais nova para a mais antiga")
