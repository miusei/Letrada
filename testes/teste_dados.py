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


def teste_lista_de_palavras(t):
    dados = json.loads(ler("palavras.json"))
    respostas = [w.rstrip("*") for w in dados["respostas"].split()]
    t.confere(len(respostas) > 5000, "poucas respostas no palavras.json")
    t.igual(len(respostas), len(set(map(normalizar, respostas))), "respostas repetidas")
    for tamanho, sequencia in dados["aceitas"].items():
        t.igual(len(sequencia) % int(tamanho), 0, f"lista de {tamanho} letras com tamanho quebrado")
    for tamanho in dados.get("extras", []):
        extra = json.loads(ler(f"palavras-{tamanho}.json"))["aceitas"]
        t.igual(len(extra) % tamanho, 0, f"palavras-{tamanho}.json com tamanho quebrado")


def teste_palavras_do_dia(t):
    diarias = ler("ferramentas/diarias.txt").split()
    t.confere("diarias" not in json.loads(ler("palavras.json")), "candidatas do dia não podem ir no jogo")
    t.confere(len(diarias) >= 1000, "lista da Palavra do dia curta demais")
    t.confere(all(len(normalizar(w)) == 5 for w in diarias), "Palavra do dia fora de 5 letras")
    t.igual(len(diarias), len(set(diarias)), "Palavra do dia repetida")


def teste_respostas_sem_palavras_excluidas(t):
    script = ler("ferramentas/gera_palavras.py")
    fora = set(re.search(r'RESPOSTAS_FORA=set\("""(.*?)"""', script, re.S).group(1).split())
    respostas = {w.rstrip("*") for w in json.loads(ler("palavras.json"))["respostas"].split()}
    sobrando = sorted(fora & respostas)
    t.confere(not sobrando, f"palavras excluídas ainda saem como resposta: {sobrando[:10]}")


def teste_service_worker_lista_arquivos_existentes(t):
    sw = ler("sw.js")
    arquivos = re.findall(r"'([^']+\.(?:html|json|js|css|png|svg|webmanifest))'", sw)
    faltando = [a for a in arquivos if not os.path.exists(os.path.join(RAIZ, a))]
    t.confere(not faltando, f"o sw.js guarda arquivos que não existem: {faltando}")
    t.confere(re.search(r"VERSAO = 'letrada-\d+\.\d+\.\d+'", sw), "o sw.js precisa de uma VERSAO no formato letrada-1.2.3")


def teste_novidades_em_ordem(t):
    datas = re.findall(r"data: '([^']+)'", ler("js/novidades.js"))
    t.confere(datas, "nenhuma novidade encontrada")
    t.igual(datas, sorted(datas, reverse=True), "as novidades devem estar da mais nova para a mais antiga")


def teste_versao_igual_no_versao_json_e_no_sw(t):
    versao = json.loads(ler("versao.json"))["versao"]
    t.confere(re.fullmatch(r"\d+\.\d+\.\d+", versao), f"versão fora do formato 1.2.3: {versao!r}")
    sw = re.search(r"VERSAO = 'letrada-([^']+)'", ler("sw.js")).group(1)
    t.igual(sw, versao, "a versão do sw.js precisa ser a mesma do versao.json")


def teste_sem_nomes_de_pessoas_nas_respostas(t):
    import json, os
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    respostas = {w.rstrip("*") for w in json.load(open(os.path.join(raiz, "palavras.json"), encoding="utf-8"))["respostas"].split()}
    nomes = {"nando", "caio", "paulo", "josé", "tiago", "lúcia", "chico", "maria", "pedro", "lucas"}
    t.igual(sorted(respostas & nomes), [], "nomes de pessoas não podem ser resposta")
    t.confere({"clara", "glória", "lima", "pele", "violeta"} <= respostas, "palavras comuns que também são nomes continuam")
