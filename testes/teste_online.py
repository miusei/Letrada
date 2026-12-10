"""Modo online entre duas abas, com um PeerJS de mentira (sem internet nem servidor)."""


def montar_sala(t, tipo, palavras=1):
    ctx = t.contexto(online=True)
    anfitriao, convidado = t.pagina(ctx), t.pagina(ctx)
    anfitriao.click("[data-more]")
    anfitriao.click(f"[data-view={tipo}]")
    anfitriao.click(f"[data-view=online-{tipo}]")
    if palavras > 1:
        anfitriao.click(f"[data-set=words][data-v='{palavras}']")
    anfitriao.fill("[data-in=me]", "Ana")
    anfitriao.click("[data-host]")
    anfitriao.wait_for_timeout(500)
    codigo = anfitriao.inner_text("#croom .code")
    convidado.click("[data-more]")
    convidado.click(f"[data-view={tipo}]")
    convidado.click(f"[data-view=online-{tipo}]")
    convidado.fill("[data-in=me]", "Beto")
    convidado.fill("#jcode", codigo)
    convidado.click("[data-join]")
    convidado.wait_for_timeout(1000)
    return anfitriao, convidado


def teste_coop_online_sincroniza(t):
    a, b = montar_sala(t, "coop")
    t.igual(a.evaluate("game.ans.n"), b.evaluate("game.ans.n"), "as duas abas deveriam ter a mesma palavra")
    t.palpitar(a, t.outra_palavra(a))
    t.igual(b.evaluate("game.g.length"), 1, "o palpite do anfitrião deveria aparecer para o convidado")
    t.palpitar(b, t.outra_palavra(b, exceto=[b.evaluate("game.ans.n"), b.evaluate("game.g[0]")]))
    t.igual(a.evaluate("game.g.length"), 2, "o palpite do convidado deveria aparecer para o anfitrião")


def teste_versus_online_com_duas_palavras(t):
    a, b = montar_sala(t, "versus", palavras=2)
    respostas = a.evaluate("allAnswers().map(x => x.n)")
    t.igual(b.evaluate("document.querySelectorAll('#board .bd').length"), 2, "tabuleiros que o convidado vê")
    t.palpitar(a, respostas[0])
    t.palpitar(b, respostas[1], esperar=3500)
    t.confere(b.evaluate("game.vs.roundOver"), "a rodada deveria ter acabado para o convidado")
    t.igual(a.evaluate("game.vs.bs"), b.evaluate("game.vs.bs"), "placar de palavras igual nas duas abas")
