"""Divide supabase/estrutura.sql em partes menores para colar no SQL Editor do Supabase.

O editor corta textos colados com mais de ~100 mil caracteres, então o arquivo
inteiro não cabe numa colagem. Este script corta só entre blocos (nas linhas
'/* ----'), para nenhuma função ficar pela metade, e grava
supabase/estrutura-parte1.sql, estrutura-parte2.sql, ... (rodar em ordem).

    python ferramentas/divide_estrutura.py
"""
import glob
import os

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIMITE = 90_000          # folga em relação ao limite do editor (~100 mil caracteres)


def dividir(texto, limite=LIMITE):
    """Partes com no máximo `limite` caracteres, cortadas no começo de um bloco."""
    linhas = texto.split("\n")
    inicios = [i for i, linha in enumerate(linhas) if linha.startswith("/* ----")] + [len(linhas)]
    partes, comeco, ultimo_corte = [], 0, 0
    for corte in inicios:
        if len("\n".join(linhas[comeco:corte])) > limite:
            if ultimo_corte == comeco:
                raise SystemExit(f"Um bloco sozinho passa de {limite} caracteres (linha {comeco + 1}).")
            partes.append("\n".join(linhas[comeco:ultimo_corte]))
            comeco = ultimo_corte
        ultimo_corte = corte
    partes.append("\n".join(linhas[comeco:]))
    return partes


def main():
    origem = os.path.join(RAIZ, "supabase", "estrutura.sql")
    partes = dividir(open(origem, encoding="utf-8").read())
    for velho in glob.glob(os.path.join(RAIZ, "supabase", "estrutura-parte*.sql")):
        os.remove(velho)
    for n, parte in enumerate(partes, 1):
        aviso = (f"-- LETRADA — estrutura do servidor, PARTE {n} DE {len(partes)}.\n"
                 f"-- Gerado de estrutura.sql por ferramentas/divide_estrutura.py. Rode as partes EM ORDEM\n"
                 f"-- (cada uma numa query nova do SQL Editor). Pode rodar de novo: nada é apagado.\n\n")
        with open(os.path.join(RAIZ, "supabase", f"estrutura-parte{n}.sql"), "w", encoding="utf-8") as f:
            f.write(aviso + parte.rstrip("\n") + "\n")
        print(f"estrutura-parte{n}.sql: {len(parte):,} caracteres")


if __name__ == "__main__":
    main()
