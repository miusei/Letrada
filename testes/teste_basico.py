"""O básico do Clássico: abrir, acertar, errar, palpite inválido, tamanho e nova partida."""


def teste_abre_sem_erros(t):
    pg = t.pagina()
    t.confere(pg.evaluate("!!game && !!fullDictionary"), "o jogo não carregou a lista completa de palavras")
    t.igual(pg.evaluate("mode"), "classic", "modo inicial")
    t.igual(pg.evaluate("game.L"), 5, "tamanho inicial")


def teste_vitoria(t):
    pg = t.pagina()
    t.palpitar(pg, t.resposta(pg), esperar=3200)
    t.confere("acertou" in t.texto_modal(pg).lower(), "a janela de vitória não apareceu")
    stats = pg.evaluate("store.get('stats').classic")
    t.igual((stats["played"], stats["wins"]), (1, 1), "estatísticas depois da vitória")


def teste_palavra_invalida_nao_gasta_tentativa(t):
    pg = t.pagina()
    t.palpitar(pg, "XQZWK", esperar=600)
    t.igual(pg.evaluate("game.g.length"), 0, "palpites depois de uma palavra inválida")


def teste_derrota_mostra_resposta(t):
    pg = t.pagina()
    pg.evaluate("game.blocked = game.rows - 1; render()")      # só sobra uma tentativa
    t.palpitar(pg, t.outra_palavra(pg), esperar=3200)
    t.confere(pg.evaluate("game.over && !game.won"), "a partida deveria ter acabado em derrota")
    t.confere(pg.evaluate("answerDisplay()") in t.texto_modal(pg).replace("\n", ""), "a resposta não aparece no fim")


def teste_seletor_de_tamanho(t):
    pg = t.pagina()
    pg.click("[data-l=next]")
    pg.wait_for_timeout(200)
    t.igual(pg.evaluate("game.L"), 6, "depois de ›")
    for _ in range(3):
        pg.click("[data-l=prev]", force=True)
        pg.wait_for_timeout(150)
    t.igual(pg.evaluate("game.L"), 4, "não pode passar de 4")
    t.confere(pg.is_disabled("[data-l=prev]"), "a seta ‹ deveria ficar desligada em 4 letras")


def teste_nova_partida_pede_confirmacao(t):
    pg = t.pagina()
    resposta = t.resposta(pg)
    t.palpitar(pg, t.outra_palavra(pg))
    pg.click("#bNew")
    pg.wait_for_timeout(300)
    t.confere("Abandonar" in t.texto_modal(pg), "deveria perguntar antes de abandonar a partida")
    pg.click("[data-keep]")
    t.igual(t.resposta(pg), resposta, "continuar jogando manteve a palavra")
    pg.click("#bNew")
    pg.wait_for_timeout(300)
    pg.click("[data-restart]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.g.length"), 0, "a partida nova começa sem palpites")


def teste_tocar_na_letra_apaga(t):
    pg = t.pagina()
    pg.keyboard.type("CAS")
    pg.click("#board [data-i='1']")
    pg.wait_for_timeout(150)
    t.igual(pg.evaluate("game.cur.trimEnd()"), "C S", "tocar na 2ª letra apaga só ela")
    t.igual(pg.evaluate("cursorIndex()"), 1, "a casa tocada fica selecionada")
