"""Gera os arquivos de palavras do servidor (Supabase) a partir do palavras.json
e do ferramentas/diarias.txt (candidatas a Palavra do dia).

    python ferramentas/gera_supabase.py

Cria, na pasta supabase/:

  palavras.sql  — palavras aceitas como palpite e datas especiais. Nada de
                  segredo aqui (o jogo já tem essas listas); pode ir pro GitHub.
  diarias.sql   — a ORDEM SECRETA das palavras do dia, embaralhada de um jeito
                  impossível de repetir. NÃO vai pro GitHub (está no .gitignore).
                  Rode no Supabase uma vez só: rodar de novo não muda nada que
                  já está lá (só acrescenta palavras novas no fim). Se o arquivo
                  já existir, ele é mantido; use --nova-ordem para sortear outro.

Depois, cole cada arquivo no SQL Editor do Supabase e clique em Run.

    python ferramentas/gera_supabase.py --continuar

Quando a lista estiver perto do fim (veja supabase/LEIAME.md), cria
supabase/diarias-continuacao.sql: uma nova rodada, com TODAS as palavras de
ferramentas/diarias.txt (as antigas e as que você acrescentou) numa ordem
secreta nova, colocada depois da última que já está no servidor. Os dias
que já passaram não mudam. Rode no Supabase UMA vez só.
"""
import json
import os
import re
import secrets
import sys
import unicodedata

from filtra_palavras import bloqueadas, so_palpite

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, "supabase")


def normaliza(texto):
    sem_acento = "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")
    return re.sub(r"[^A-Z]", "", sem_acento.upper())


def sql_texto(texto):
    return "'" + texto.replace("'", "''") + "'"


def datas_especiais():
    """Lê o DAILY.special do js/config.js, para servidor e jogo ficarem iguais."""
    config = open(os.path.join(RAIZ, "js", "config.js"), encoding="utf-8").read()
    bloco = re.search(r"special:\s*\{(.*?)\}", config, re.S).group(1)
    return re.findall(r"'(\d\d-\d\d)':\s*\['([^']+)',\s*'([^']*)'\]", bloco)


def main():
    dados = json.load(open(os.path.join(RAIZ, "palavras.json"), encoding="utf-8"))
    aceitas = dados["aceitas"]["5"]
    validas = {aceitas[i:i + 5] for i in range(0, len(aceitas), 5)}

    fora = bloqueadas()                      # ferramentas/bloqueio.txt: nem palpite
    nunca_do_dia = fora | so_palpite()       # ferramentas/so-palpite.txt: palpite, nunca Palavra do dia
    diarias = []
    vistas = set()
    for palavra in open(os.path.join(RAIZ, "ferramentas", "diarias.txt"), encoding="utf-8").read().split():
        n = normaliza(palavra)
        if len(n) == 5 and n not in vistas and n not in nunca_do_dia:
            vistas.add(n)
            diarias.append((n, palavra.upper()))
    especiais = [(mmdd, normaliza(w), w.upper(), emoji) for mmdd, w, emoji in datas_especiais()]
    especiais = [e for e in especiais if len(e[1]) == 5]
    validas |= {n for n, _ in diarias} | {e[1] for e in especiais}
    validas -= fora                          # palavras ofensivas nunca valem como palpite
    # (as de so-palpite.txt já vêm do palavras.json e continuam valendo como palpite)

    os.makedirs(SAIDA, exist_ok=True)
    texto = "".join(sorted(validas))
    with open(os.path.join(SAIDA, "palavras.sql"), "w", encoding="utf-8") as f:
        f.write("-- Gerado por ferramentas/gera_supabase.py. Pode rodar de novo quando a lista mudar.\n")
        f.write(f"-- {len(validas)} palavras aceitas como palpite na Palavra do dia.\n\n")
        f.write("begin;\ndelete from privado.palavras_validas;\n")
        f.write("insert into privado.palavras_validas (n)\n")
        f.write(f"select substr(t, i, 5) from (select {sql_texto(texto)}::text as t) x, generate_series(1, length(t), 5) as i;\n\n")
        f.write("delete from privado.datas_especiais;\n")
        f.write("insert into privado.datas_especiais (mmdd, n, w, emoji) values\n")
        f.write(",\n".join(f"  ({sql_texto(m)}, {sql_texto(n)}, {sql_texto(w)}, {sql_texto(e)})" for m, n, w, e in especiais))
        f.write(";\ncommit;\n")

    ordem = diarias[:]
    secrets.SystemRandom().shuffle(ordem)

    if "--continuar" in sys.argv:
        destino = os.path.join(SAIDA, "diarias-continuacao.sql")
        with open(destino, "w", encoding="utf-8") as f:
            f.write("-- SEGREDO: nova rodada de palavras do dia. NÃO publique este arquivo.\n")
            f.write("-- Gerado por ferramentas/gera_supabase.py --continuar. Rode UMA vez só:\n")
            f.write("-- cada vez que roda, acrescenta mais uma rodada depois da última.\n\n")
            f.write("insert into privado.palavras_do_dia (ordem, n, w)\n")
            f.write("select (select coalesce(max(ordem), 0) from privado.palavras_do_dia) + v.i, v.n, v.w from (values\n")
            f.write(",\n".join(f"  ({i}, {sql_texto(n)}, {sql_texto(w)})" for i, (n, w) in enumerate(ordem, 1)))
            f.write("\n) as v(i, n, w);\n")
        print(f"palavras.sql: {len(validas)} palavras aceitas, {len(especiais)} datas especiais")
        print(f"diarias-continuacao.sql: nova rodada com {len(ordem)} palavras (uns {len(ordem) // 365} anos), ordem secreta")
        return

    destino = os.path.join(SAIDA, "diarias.sql")
    if os.path.exists(destino) and "--nova-ordem" not in sys.argv:
        print(f"palavras.sql: {len(validas)} palavras aceitas, {len(especiais)} datas especiais")
        print("diarias.sql:  já existe, mantido (para sortear outra ordem: --nova-ordem)")
        return
    with open(destino, "w", encoding="utf-8") as f:
        f.write("-- SEGREDO: ordem das palavras do dia. NÃO publique este arquivo.\n")
        f.write("-- Gerado por ferramentas/gera_supabase.py. Rodar de novo não muda os dias que já existem.\n\n")
        f.write("insert into privado.palavras_do_dia (ordem, n, w) values\n")
        f.write(",\n".join(f"  ({i}, {sql_texto(n)}, {sql_texto(w)})" for i, (n, w) in enumerate(ordem, 1)))
        f.write("\non conflict (ordem) do nothing;\n")

    print(f"palavras.sql: {len(validas)} palavras aceitas, {len(especiais)} datas especiais")
    print(f"diarias.sql:  {len(ordem)} palavras do dia (uns {len(ordem) // 365} anos), ordem secreta")


if __name__ == "__main__":
    sys.exit(main())
