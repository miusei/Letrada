"""Palavra do dia: conferida no servidor, uma por dia, horário de Brasília e sequência."""

DIA1 = "2026-12-09T10:00:00-03:00"


def abrir_diaria(t, data, **opcoes):
    pg = t.pagina(data=data, **opcoes)
    pg.click("[data-m=daily]")
    pg.wait_for_timeout(300)
    return pg


def teste_palavra_nao_fica_no_aparelho(t):
    pg = abrir_diaria(t, "2026-12-15T08:00:00-03:00")
    t.igual(pg.evaluate("game.day"), 7, "número do dia")
    t.igual(pg.evaluate("game.ans.n"), "", "a palavra não pode estar no aparelho antes do fim")
    t.palpitar(pg, t.outra_palavra(pg))
    t.igual(pg.evaluate("game.ans.n"), "", "nem depois de um palpite errado")
    t.igual(len(pg.evaluate("game.e[0]")), 5, "as cores vieram do servidor")
    pg.evaluate("game.e[0][0] = 'c'; renderBoard()")       # letra certa antes de saber a resposta
    t.confere("undefined" not in pg.inner_text("#board"), "letra certa sem a resposta deveria mostrar a letra digitada")
    t.palpitar(pg, t.resposta(pg), esperar=3500)
    t.confere(pg.evaluate("game.over && game.won && game.ans.n === __mockSrv.answerFor(7).n"), "no fim, a palavra chega do servidor")


def teste_sem_internet_nao_gasta_tentativa(t):
    pg = abrir_diaria(t, DIA1)
    pg.evaluate("__mockSrv.offline = true")
    t.palpitar(pg, t.outra_palavra(pg), esperar=800)
    t.igual(pg.evaluate("game.g.length"), 0, "sem internet o palpite não pode contar")
    t.confere("internet" in pg.inner_text("#toasts"), "deveria avisar que precisa de internet")
    pg.evaluate("__mockSrv.offline = false")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(2600)
    t.igual(pg.evaluate("game.g.length"), 1, "com a internet de volta, o mesmo palpite vale")


def teste_progresso_salvo_e_sem_reinicio(t):
    ctx = t.contexto(data=DIA1)
    pg = t.pagina(ctx)
    pg.click("[data-m=daily]")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.outra_palavra(pg))
    pg.click("[data-m=classic]")
    pg.wait_for_timeout(300)
    pg.click("[data-m=daily]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.g.length"), 1, "palpite mantido ao trocar de modo")
    pg.click("#bNew")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.g.length"), 1, "o ↻ não pode reiniciar a Palavra do dia")
    t.palpitar(pg, t.resposta(pg), esperar=3500)
    pg.reload()
    pg.wait_for_timeout(2800)
    t.confere(pg.evaluate("mode === 'daily' && game.over && game.won"), "depois de recarregar, a de hoje continua terminada")


def teste_horario_de_brasilia_em_outro_fuso(t):
    ctx = t.contexto(data="2026-12-10T23:30:00-03:00", timezone_id="Asia/Tokyo")
    pg = t.pagina(ctx)
    t.igual(pg.evaluate("todayNumber()"), 2, "dia pelo horário de Brasília (no Japão já é dia 11)")
    minutos = pg.evaluate("secondsToNextDay()") / 60          # a página leva alguns segundos para abrir
    t.confere(29 <= minutos <= 30, f"deveriam faltar uns 30 minutos para a meia-noite de Brasília, faltam {minutos:.1f}")


def teste_virada_da_meia_noite_com_o_jogo_aberto(t):
    pg = abrir_diaria(t, "2026-12-09T23:59:50-03:00")         # abre ~3 s depois, ainda no dia 1
    t.igual(pg.evaluate("game.day"), 1, "antes da meia-noite")
    pg.wait_for_timeout(8000)
    t.igual(pg.evaluate("game.day"), 2, "a palavra nova deveria entrar sozinha depois da meia-noite")


def teste_sequencia_de_dias(t):
    ctx = t.contexto(data="2026-12-10T08:00:00-03:00", armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:stats',JSON.stringify({daily:{played:1,wins:1,streak:1,best:1,dist:{'2':1},last:1}}));"))
    pg = t.pagina(ctx)
    pg.click("[data-m=daily]")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.resposta(pg), esperar=3500)
    stats = pg.evaluate("store.get('stats').daily")
    t.igual((stats["streak"], stats["last"]), (2, 2), "sequência depois de jogar dois dias seguidos")


def teste_data_especial(t):
    pg = abrir_diaria(t, "2026-12-25T10:00:00-03:00")
    t.palpitar(pg, "NATAL", esperar=3500)
    t.confere(pg.evaluate("game.won && game.ans.w === 'natal' && game.deco === '🎄'"), "palavra e enfeite do Natal vindos do servidor")


def teste_sem_lista_completa_nao_abre(t):
    ctx = t.contexto()
    ctx.route("**/palavras.json", lambda rota: rota.abort())
    pg = t.pagina(ctx, esperar=3200)
    pg.click("[data-m=daily]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("mode"), "classic", "sem a lista, a Palavra do dia não deveria abrir")
