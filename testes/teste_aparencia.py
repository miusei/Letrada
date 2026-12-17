"""Menu de Aparência: temas, estilos de animação e sons não quebram o jogo."""


def teste_menu_troca_tema_animacao_e_som(t):
    pg = t.pagina()
    pg.click("#bSet")
    pg.click("[data-appearance]")
    pg.wait_for_timeout(300)
    pg.click("[data-look-skin=terminal]")
    pg.click("[data-look-anim=maquina]")
    pg.click("[data-look-sound]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("[document.documentElement.dataset.skin, document.documentElement.dataset.anim, soundOn]"),
            ["terminal", "maquina", True], "escolhas aplicadas")
    pg.wait_for_selector("canvas.coderain", state="attached")
    t.confere(pg.locator("canvas.coderain").count() == 1, "o tema Terminal deveria ter a chuva de letras")
    pg.reload()
    pg.wait_for_timeout(2600)
    t.igual(pg.evaluate("[document.documentElement.dataset.skin, document.documentElement.dataset.anim]"),
            ["terminal", "maquina"], "as escolhas ficam salvas")


def teste_cada_animacao_joga_uma_partida(t):
    pg = t.pagina()
    for estilo in ("padrao", "maquina", "mecanico", "caligrafia"):
        pg.evaluate(f"store.set('anim', '{estilo}'); applyAnim('{estilo}'); newGame()")
        t.palpitar(pg, t.resposta(pg), esperar=3200)
        t.confere(pg.evaluate("game.won"), f"partida com a animação {estilo} não terminou em vitória")
        pg.evaluate("closeModal()")


def teste_reduzir_animacoes_deixa_a_chuva_parada(t):
    """Tema animado sempre tem versão parada: no Terminal, a chuva de letras é desenhada uma vez e fica imóvel."""
    ctx = t.contexto(reduced_motion="reduce")
    pg = t.pagina(ctx)
    pg.evaluate("store.set('skin', 'terminal'); applySkin('terminal')")
    pg.wait_for_selector("canvas.coderain", state="attached")
    t.igual(pg.locator("canvas.coderain").count(), 1, "a chuva continua de enfeite, parada")
    antes = pg.evaluate("document.querySelector('canvas.coderain').toDataURL()")
    pg.wait_for_timeout(600)
    t.igual(pg.evaluate("document.querySelector('canvas.coderain').toDataURL()"), antes, "sem movimento")
