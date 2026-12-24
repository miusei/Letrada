"""Aplica às listas de palavras do jogo as listas de ferramentas/:
  bloqueio.txt     fora de tudo (nem palpite, nem resposta)
  so-palpite.txt   aceita como palpite, nunca resposta nem Palavra do dia

    python ferramentas/filtra_palavras.py             # aplica e mostra o que mudou
    python ferramentas/filtra_palavras.py --conferir  # só confere (sai com erro se algo precisa mudar)

Muda, no lugar:
  palavras.json          palpites aceitos (4 a 6 letras) e respostas do Clássico
  palavras-7.json, -8    palpites aceitos de 7 e 8 letras
  significados.json      verbetes (só os das palavras tiradas das respostas)
  ferramentas/diarias.txt  candidatas a Palavra do dia

Rode de novo sempre que a lista de bloqueio ou as listas de palavras mudarem
(por exemplo, depois de ferramentas/gera_palavras.py). Depois, para os servidores:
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
SO_PALPITE = os.path.join(RAIZ, "ferramentas", "so-palpite.txt")


def normaliza(texto):
    sem_acento = "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")
    return re.sub(r"[^A-Z]", "", sem_acento.upper())


def _lista(caminho):
    """Palavras de um arquivo de lista, normalizadas (sem acento, maiúsculas), sem os comentários."""
    palavras = set()
    with open(caminho, encoding="utf-8") as f:
        for linha in f:
            palavras.update(normaliza(w) for w in linha.split("#", 1)[0].split())
    palavras.discard("")
    return palavras


def bloqueadas():
    """Palavras de bloqueio.txt: fora de todas as listas."""
    return _lista(BLOQUEIO)


def so_palpite():
    """Palavras de so-palpite.txt: aceitas como palpite, nunca resposta."""
    so = _lista(SO_PALPITE)
    repetidas = so & bloqueadas()
    if repetidas:
        sys.exit(f"{len(repetidas)} palavras em bloqueio.txt e em so-palpite.txt ao mesmo tempo: escolha uma das duas")
    return so


def nunca_resposta():
    """Tudo o que não pode sair como resposta nem como Palavra do dia."""
    return bloqueadas() | so_palpite()


def ler_json(nome):
    with open(os.path.join(RAIZ, nome), encoding="utf-8") as f:
        return json.load(f)


def gravar_json(nome, dados):
    # mesmo formato do gerador: compacto, com acentos, sem quebra de linha no fim
    with open(os.path.join(RAIZ, nome), "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, separators=(",", ":"))


def filtra_sequencia(sequencia, tamanho, fora, entram, saidas):
    """Lista empacotada ("CASAGATO…", blocos de `tamanho` letras, em ordem alfabética) sem as
    palavras de `fora` e com as de `entram` desse tamanho."""
    palavras = {sequencia[i:i + tamanho] for i in range(0, len(sequencia), tamanho)}
    ficam = (palavras - fora) | {p for p in entram if len(p) == tamanho}
    saidas[f"aceitas {tamanho}: saíram"] += len(palavras - ficam)
    saidas[f"aceitas {tamanho}: entraram (só palpite)"] += len(ficam - palavras)
    return "".join(sorted(ficam))


def main():
    conferir = "--conferir" in sys.argv
    fora, so = bloqueadas(), so_palpite()
    nao_responde = fora | so
    saidas = collections.Counter()
    mudados = {}

    dados = ler_json("palavras.json")
    for tamanho, sequencia in dados["aceitas"].items():
        dados["aceitas"][tamanho] = filtra_sequencia(sequencia, int(tamanho), fora, so, saidas)
    respostas = dados["respostas"].split(" ")
    ficam = [w for w in respostas if normaliza(w) not in nao_responde]
    for w in respostas:
        if normaliza(w) in nao_responde:
            saidas[f"respostas {len(normaliza(w))}"] += 1
    dados["respostas"] = " ".join(ficam)
    mudados["palavras.json"] = dados

    for tamanho in dados.get("extras", []):
        nome = f"palavras-{tamanho}.json"
        extra = ler_json(nome)
        extra["aceitas"] = filtra_sequencia(extra["aceitas"], tamanho, fora, so, saidas)
        mudados[nome] = extra

    significados = ler_json("significados.json")
    verbetes = significados["verbetes"]
    tirar = [k for k in verbetes if normaliza(k) in nao_responde]   # verbete só aparece para a resposta
    for k in tirar:
        del verbetes[k]
    saidas["significados"] += len(tirar)
    mudados["significados.json"] = significados

    caminho_diarias = os.path.join(RAIZ, "ferramentas", "diarias.txt")
    with open(caminho_diarias, encoding="utf-8") as f:
        diarias = f.read().split()
    ficam_diarias = [w for w in diarias if normaliza(w) not in nao_responde]
    saidas["diarias.txt"] += len(diarias) - len(ficam_diarias)

    total = sum(saidas.values())
    for chave in sorted(saidas):
        if saidas[chave]:
            print(f"{chave}: {saidas[chave]}")
    if conferir:
        print("listas em dia" if not total else f"{total} mudanças pendentes nas listas")
        return 1 if total else 0
    if not total:
        print("nada a mudar: as listas já estão em dia")
        return 0
    for nome, conteudo in mudados.items():
        gravar_json(nome, conteudo)
    with open(caminho_diarias, "w", encoding="utf-8") as f:
        f.write(" ".join(ficam_diarias) + "\n")
    print(f"{total} mudanças gravadas. Agora: python ferramentas/gera_supabase.py e node ferramentas/respostas_servidor.mjs")
    return 0


if __name__ == "__main__":
    sys.exit(main())
