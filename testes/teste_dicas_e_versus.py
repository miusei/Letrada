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


# o teto de 6 pontos por palpite e as letras já vistas: em testes/logica.test.mjs (sem navegador)


def teste_versus_acerto_de_primeira_e_quem_comeca_alterna(t):
    pg = t.pagina()
    abrir_versus(pg)
    t.palpitar(pg, t.resposta(pg), esperar=3200)
    # 3 de base + 1 por posição ainda desconhecida (5 letras)
    t.igual(pg.evaluate("game.vs.rp"), [8, 0], "pontos de quem acertou de primeira")
    pg.evaluate("closeModal(); nextRound()")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.coop.turn"), 1, "na rodada 2 começa o outro jogador")
