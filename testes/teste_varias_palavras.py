"""Dupla, Quadra e a opção de várias palavras no coop e no versus (mesmo aparelho)."""


def abrir_modo(pg, modo):
    pg.click("[data-more]")
    pg.click("[data-view=multi]")
    pg.click(f"[data-pick={modo}]")
    pg.wait_for_timeout(400)


def teste_dupla_vitoria(t):
    pg = t.pagina()
    abrir_modo(pg, "dupla")
    respostas = pg.evaluate("allAnswers().map(x => x.n)")
    t.igual(len(respostas), 2, "palavras na Dupla")
    t.igual(pg.evaluate("game.rows"), 7, "tentativas na Dupla com 5 letras")
    t.palpitar(pg, respostas[1])
    t.confere(pg.evaluate("isSolved(1) && !isSolved(0) && !game.over"), "só a 2ª palavra deveria estar resolvida")
    t.palpitar(pg, respostas[0], esperar=3200)
    t.confere(pg.evaluate("game.over && game.won"), "a Dupla deveria terminar em vitória")
    t.confere("2/2 palavras" in pg.evaluate("shareText()"), "o compartilhar deveria dizer 2/2 palavras")


def teste_quadra_derrota_parcial(t):
    pg = t.pagina()
    abrir_modo(pg, "quadra")
    respostas = pg.evaluate("allAnswers().map(x => x.n)")
    t.igual(pg.evaluate("game.rows"), 9, "tentativas na Quadra com 5 letras")
    t.palpitar(pg, respostas[2])
    pg.evaluate("game.blocked = game.rows - game.g.length - 1; render()")
    t.palpitar(pg, t.outra_palavra(pg), esperar=3200)
    t.confere("Acertou 1 de 4" in t.texto_modal(pg), "o fim deveria dizer quantas palavras acertou")


def teste_coop_com_quatro_palavras(t):
    pg = t.pagina()
    pg.click("[data-more]")
    pg.click("[data-view=coop]")
    pg.click("[data-view=local-coop]")
    pg.click("[data-set=words][data-v='4']")
    pg.click("#md .btn.pri")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("[game.mode, boardCount(), game.maxH]"), ["coop", 4, 0], "coop com 4 palavras e sem dicas")
    for palavra in pg.evaluate("allAnswers().map(x => x.n)"):
        t.palpitar(pg, palavra)
    pg.wait_for_timeout(800)
    t.confere(pg.evaluate("game.won"), "o coop deveria terminar em vitória")


def teste_versus_com_duas_palavras(t):
    pg = t.pagina()
    pg.click("[data-more]")
    pg.click("[data-view=versus]")
    pg.click("[data-view=local-versus]")
    pg.click("[data-set=words][data-v='2']")
    pg.click("[data-set=fmt][data-v=best]")
    pg.click("#md .btn.pri")
    pg.wait_for_timeout(400)
    a, b = pg.evaluate("allAnswers().map(x => x.n)")
    t.palpitar(pg, a)                       # jogador 1 resolve uma
    t.palpitar(pg, b, esperar=3500)         # jogador 2 resolve a outra
    t.igual(pg.evaluate("game.vs.bs"), [1, 1], "palavras resolvidas por cada um")
    t.confere(pg.evaluate("game.vs.roundOver"), "a rodada deveria ter acabado")
