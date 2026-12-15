"""Verbetes: o fim da partida mostra o verbete das palavras pouco comuns."""


def teste_verbete_aparece_no_fim(t):
    pg = t.pagina(esperar=5000)
    t.confere(pg.evaluate("Object.keys(meanings || {}).length") > 1000, "significados.json não carregou")
    chave = pg.evaluate("Object.keys(meanings).find(k => k.length === 5 && (meanings[k].sin || []).length)")
    v = pg.evaluate(f"meanings['{chave}']")
    pg.evaluate(f"newGame('classic'); game.ans = {{ w: meanings['{chave}'].w, n: '{chave}' }}")
    t.palpitar(pg, chave, esperar=3200)
    texto = t.texto_modal(pg)
    t.confere(v["sin"][0] in texto and v["defs"][0][:30] in texto,
              f"verbete de {chave} deveria aparecer: {texto[:300]!r}")


def teste_palavra_comum_nao_tem_verbete(t):
    pg = t.pagina(esperar=5000)
    v = pg.evaluate("meaningOf({ n: 'CASA' })")
    # CASA não tem verbete; no máximo aparece "pode ser uma forma de casar" (e é: ele casa), nunca com certeza
    t.confere(v is None or v.get("base") == "talvez", f"palavra comum sem verbete próprio: {v}")
