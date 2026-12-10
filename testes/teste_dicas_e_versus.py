"""Dicas (efeito mostrado na hora e resumo no fim) e a pontuação do versus."""


def teste_dica_eliminar_mostra_quanto_ajudou(t):
    pg = t.pagina()
    t.palpitar(pg, t.outra_palavra(pg))
    pg.click("#hElim")
    pg.wait_for_timeout(300)
    aviso = pg.inner_text("#toasts")
    t.confere("respostas possíveis" in aviso or "Sem " in aviso, f"aviso da dica inesperado: {aviso!r}")
    t.igual(pg.evaluate("game.elim.length"), 4, "letras eliminadas")
    t.confere(pg.evaluate("game.elim.every(ch => !game.ans.n.includes(ch))"), "nenhuma letra eliminada pode estar na resposta")
    t.igual(pg.evaluate("game.blocked"), 1, "a dica custa uma tentativa")


def teste_resumo_das_dicas_no_fim(t):
    pg = t.pagina()
    pg.click("#hLetter")
    pg.wait_for_timeout(1500)
    t.palpitar(pg, t.resposta(pg), esperar=3500)
    t.confere("Dica usada" in t.texto_modal(pg), "o fim deveria mostrar a dica usada")


def abrir_versus(pg):
    pg.evaluate("closeModal(); newGame('versus', {type: 'local', names: ['Ana', 'Bia'], turn: 0})")
    pg.wait_for_timeout(300)


def teste_versus_acerto_de_primeira(t):
    pg = t.pagina()
    abrir_versus(pg)
    t.palpitar(pg, t.resposta(pg), esperar=3200)
    # 3 de base + 1 por posição ainda desconhecida (5 letras)
    t.igual(pg.evaluate("game.vs.rp"), [8, 0], "pontos de quem acertou de primeira")


def teste_versus_teto_por_palpite(t):
    pg = t.pagina()
    abrir_versus(pg)
    resposta = t.resposta(pg)
    palpite = pg.evaluate(f"""WORD_SOURCES.classic.items.map(x => x.n).find(n => n.length === 5 && n !== '{resposta}'
        && evaluate(n, '{resposta}').filter(s => s === 'c').length >= 4)""")
    if not palpite:
        return   # palavra sem vizinha com 4 verdes: nada a testar desta vez
    t.palpitar(pg, palpite)
    t.igual(pg.evaluate("game.vs.rp[0]"), 6, "um palpite não pode render mais de 6 pontos de descoberta")


def teste_quem_comeca_alterna(t):
    pg = t.pagina()
    abrir_versus(pg)
    t.palpitar(pg, t.resposta(pg), esperar=3200)
    pg.evaluate("closeModal(); nextRound()")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.coop.turn"), 1, "na rodada 2 começa o outro jogador")
