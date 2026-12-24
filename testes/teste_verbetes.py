"""Verbetes: o fim da partida mostra o verbete das palavras pouco comuns. O significados.json só é
baixado a partir do 1º palpite (quem só abre o jogo não paga os ~150 KB)."""


def _pedidos_de_verbetes(ctx):
    """Lista que vai juntando os pedidos do significados.json feitos no aparelho."""
    pedidos = []
    ctx.on("request", lambda r: pedidos.append(r.url) if r.url.endswith("/significados.json") else None)
    return pedidos


def teste_verbetes_so_no_primeiro_palpite(t):
    ctx = t.contexto()
    pedidos = _pedidos_de_verbetes(ctx)
    pg = t.pagina(ctx)
    t.esperar_relogio(pg, 1500)
    t.igual(len(pedidos), 0, "ao abrir, o significados.json não é baixado")
    t.confere(pg.evaluate("meanings === null"), "sem verbetes antes do 1º palpite")
    t.palpitar(pg, t.outra_palavra(pg))
    pg.wait_for_function("meanings !== null")
    t.igual(len(pedidos), 1, "o 1º palpite baixa o significados.json")
    t.palpitar(pg, t.outra_palavra(pg))
    t.igual(len(pedidos), 1, "baixado uma vez só")


def teste_verbete_aparece_no_fim(t):
    pg = t.pagina()
    pg.evaluate("loadMeanings()")
    t.confere(pg.evaluate("Object.keys(meanings || {}).length") > 1000, "significados.json não carregou")
    chave = pg.evaluate("Object.keys(meanings).find(k => k.length === 5 && (meanings[k].sin || []).length)")
    v = pg.evaluate(f"meanings['{chave}']")
    pg.evaluate(f"newGame('classic'); game.ans = {{ w: meanings['{chave}'].w, n: '{chave}' }}")
    t.palpitar(pg, chave, esperar=3200)
    pg.click("#md .end-sig summary")          # a linha "O que significa X" abre o verbete
    texto = t.texto_modal(pg)
    t.confere(v["sin"][0] in texto and v["defs"][0][:30] in texto,
              f"verbete de {chave} deveria aparecer: {texto[:300]!r}")


def teste_fim_antes_dos_verbetes_mostra_carregando(t):
    """Acertou antes de o arquivo chegar: "Carregando o significado…" e, quando chega, o verbete no lugar."""
    ctx = t.contexto()
    presos = []
    ctx.route("**/significados.json", lambda rota: presos.append(rota))
    pg = t.pagina(ctx)
    t.palpitar(pg, t.resposta(pg), esperar=3200)
    pg.wait_for_function("isModalOpen()")
    t.confere(presos, "o palpite pediu os verbetes")
    pg.click("#md .end-sig summary")
    t.confere(pg.locator("#md .verbete.carregando").count() == 1, "verbetes a caminho: o cartão diz que está carregando")
    t.confere("Carregando o significado" in t.texto_modal(pg), "texto de carregando à vista")
    for rota in presos:
        rota.continue_()
    pg.wait_for_function("meanings !== null && !document.querySelector('#md .verbete.carregando')")
    t.confere(pg.locator("#md .end-sig .verbete").count() == 1, "o cartão do verbete (ou o link do dicionário) entrou no lugar")
    t.confere(pg.evaluate("document.querySelector('#md .end-sig').open"), "a linha continua aberta")


def teste_palavra_comum_nao_tem_verbete(t):
    pg = t.pagina()
    pg.evaluate("loadMeanings()")
    v = pg.evaluate("meaningOf({ n: 'CASA' })")
    # CASA não tem verbete; no máximo aparece "pode ser uma forma de casar" (e é: ele casa), nunca com certeza
    t.confere(v is None or v.get("base") == "talvez", f"palavra comum sem verbete próprio: {v}")
