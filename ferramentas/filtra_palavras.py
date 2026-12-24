"""Tira das listas de palavras do jogo as palavras de ferramentas/bloqueio.txt.

    python ferramentas/filtra_palavras.py             # filtra e mostra quantas saíram
    python ferramentas/filtra_palavras.py --conferir  # só confere (sai com erro se alguma ainda está lá)

Filtra, no lugar:
  palavras.json          palpites aceitos (4 a 6 letras) e respostas do Clássico
  palavras-7.json, -8    palpites aceitos de 7 e 8 letras
  significados.json      verbetes (só os das palavras tiradas)
  ferramentas/diarias.txt  candidatas a Palavra do dia

Rode de novo sempre que a lista de bloqueio ou as listas de palavras mudarem
(por exemplo, depois de ferramentas/gera_palavras.py). Depois, para o servidor:
  python ferramentas/gera_supabase.py        (palavras.sql: palpites aceitos na Palavra do dia)
  node ferramentas/respostas_servidor.mjs    (respostas do servidor de salas)
"""
import collections
import json
import os
import re
import sys
import unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLOQUEIO = os.path.join(RAIZ, "ferramentas", "bloqueio.txt")


def normaliza(texto):
    sem_acento = "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")
    return re.sub(r"[^A-Z]", "", sem_acento.upper())


def bloqueadas():
    """Conjunto das palavras de bloqueio.txt, normalizadas (sem acento, maiúsculas)."""
    palavras = set()
    with open(BLOQUEIO, encoding="utf-8") as f:
        for linha in f:
            palavras.update(normaliza(w) for w in linha.split("#", 1)[0].split())
    palavras.discard("")
    return palavras


def ler_json(nome):
    with open(os.path.join(RAIZ, nome), encoding="utf-8") as f:
        return json.load(f)


def gravar_json(nome, dados):
    # mesmo formato do gerador: compacto, com acentos, sem quebra de linha no fim
    with open(os.path.join(RAIZ, nome), "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))


def filtra_sequencia(sequencia, tamanho, fora, saidas):
    """Lista empacotada ("CASAGATO…", blocos de `tamanho` letras) sem as palavras de `fora`."""
    palavras = [sequencia[i:i + tamanho] for i in range(0, len(sequencia), tamanho)]
    ficam = [p for p in palavras if p not in fora]
    saidas[f"aceitas {tamanho}"] += len(palavras) - len(ficam)
    return "".join(ficam)


def main():
    conferir = "--conferir" in sys.argv
    fora = bloqueadas()
    saidas = collections.Counter()
    mudados = {}

    dados = ler_json("palavras.json")
    for tamanho, sequencia in dados["aceitas"].items():
        dados["aceitas"][tamanho] = filtra_sequencia(sequencia, int(tamanho), fora, saidas)
    respostas = dados["respostas"].split(" ")
    ficam = [w for w in respostas if normaliza(w) not in fora]
    for w in respostas:
        if normaliza(w) in fora:
            saidas[f"respostas {len(normaliza(w))}"] += 1
    dados["respostas"] = " ".join(ficam)
    mudados["palavras.json"] = dados

    for tamanho in dados.get("extras", []):
        nome = f"palavras-{tamanho}.json"
        extra = ler_json(nome)
        extra["aceitas"] = filtra_sequencia(extra["aceitas"], tamanho, fora, saidas)
        mudados[nome] = extra

    significados = ler_json("significados.json")
    verbetes = significados["verbetes"]
    tirar = [k for k in verbetes if normaliza(k) in fora]
    for k in tirar:
        del verbetes[k]
    saidas["significados"] += len(tirar)
    mudados["significados.json"] = significados

    caminho_diarias = os.path.join(RAIZ, "ferramentas", "diarias.txt")
    with open(caminho_diarias, encoding="utf-8") as f:
        diarias = f.read().split()
    ficam_diarias = [w for w in diarias if normaliza(w) not in fora]
    saidas["diarias.txt"] += len(diarias) - len(ficam_diarias)

    total = sum(saidas.values())
    for chave in sorted(saidas):
        if saidas[chave]:
            print(f"{chave}: {saidas[chave]}")
    if conferir:
        print("listas limpas" if not total else f"{total} palavras bloqueadas ainda nas listas")
        return 1 if total else 0
    if not total:
        print("nada a tirar: as listas já estão limpas")
        return 0
    for nome, conteudo in mudados.items():
        gravar_json(nome, conteudo)
    with open(caminho_diarias, "w", encoding="utf-8") as f:
        f.write(" ".join(ficam_diarias) + "\n")
    print(f"{total} saídas gravadas. Agora: python ferramentas/gera_supabase.py e node ferramentas/respostas_servidor.mjs")
    return 0


if __name__ == "__main__":
    sys.exit(main())
