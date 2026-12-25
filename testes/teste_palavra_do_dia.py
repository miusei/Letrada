"""Palavra do dia: conferida no servidor, uma por dia, horário de Brasília e sequência."""

from playwright.sync_api import TimeoutError as TempoEsgotado

from teste_servidor import entrar

DIA1 = "2026-12-09T10:00:00-03:00"


def abrir_diaria(t, data, **opcoes):
    pg = t.pagina(data=data, **opcoes)
    t.modo(pg, "daily")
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
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.outra_palavra(pg))
    t.modo(pg, "classic")
    pg.wait_for_timeout(300)
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.g.length"), 1, "palpite mantido ao trocar de modo")
    t.confere(pg.is_hidden("#bNew"), "na Palavra do dia, sem \"Nova partida\" ao lado das dicas")
    t.menu(pg, "Nova partida")
    t.igual(pg.evaluate("game.g.length"), 1, "a Nova partida do menu não pode reiniciar a Palavra do dia")
    t.palpitar(pg, t.resposta(pg), esperar=3500)
    pg.reload()
    pg.wait_for_timeout(2800)
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    t.confere(pg.evaluate("mode === 'daily' && game.over && game.won"), "depois de recarregar, a de hoje continua terminada")


def teste_horario_de_brasilia_em_outro_fuso(t):
    ctx = t.contexto(data="2026-12-10T23:30:00-03:00", timezone_id="Asia/Tokyo")
    pg = t.pagina(ctx)
    t.igual(pg.evaluate("todayNumber()"), 2, "dia pelo horário de Brasília (no Japão já é dia 11)")
    minutos = pg.evaluate("secondsToNextDay()") / 60          # a página leva alguns segundos para abrir
    t.confere(29 <= minutos <= 30, f"deveriam faltar uns 30 minutos para a meia-noite de Brasília, faltam {minutos:.1f}")


def teste_virada_da_meia_noite_com_o_jogo_aberto(t):
    pg = abrir_diaria(t, "2026-12-09T23:59:53-03:00")         # abre 1 a 3 s depois, ainda no dia 1
    t.igual(pg.evaluate("game.day"), 1, "antes da meia-noite")
    try:                                                      # o relógio de verdade precisa passar da meia-noite
        pg.wait_for_function("game.day === 2", timeout=12000, polling=100)
    except TempoEsgotado:
        pass
    t.igual(pg.evaluate("game.day"), 2, "a palavra nova deveria entrar sozinha depois da meia-noite")


def teste_sequencia_de_dias(t):
    ctx = t.contexto(data="2026-12-10T08:00:00-03:00", armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:stats',JSON.stringify({daily:{played:1,wins:1,streak:1,best:1,dist:{'2':1},last:1}}));"))
    pg = t.pagina(ctx)
    t.modo(pg, "daily")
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
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("mode"), "classic", "sem a lista, a Palavra do dia não deveria abrir")


def teste_abre_na_palavra_do_dia_e_convida_para_o_classico(t):
    ctx = t.contexto(data=DIA1)
    pg = t.pagina(ctx, inicio=True)
    t.igual(pg.evaluate("game.mode"), "daily", "o jogo abre na Palavra do dia")
    t.confere("Jogar mais no Clássico" in pg.inner_text("#lens"), "deveria convidar para o Clássico")
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    t.confere("Jogar mais no Clássico" in t.texto_modal(pg), "o fim da Palavra do dia lembra do Clássico")
    t.confere(pg.locator("#md .end-btns .btn.pri[data-share]").count() == 1, "na Palavra do dia, Compartilhar é o botão principal")
    pg.evaluate("closeModal()")
    pg.reload()
    pg.wait_for_timeout(2600)
    t.igual(pg.evaluate("game.mode"), "classic", "já jogou hoje: abre no Clássico")


def teste_link_do_classico(t):
    pg = t.pagina(inicio=True, data=DIA1)
    pg.click("[data-go-classic]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.mode"), "classic", "o convite leva ao Clássico")


def teste_no_meio_do_classico_continua_no_classico(t):
    ctx = t.contexto(data=DIA1)
    pg = t.pagina(ctx)
    t.palpitar(pg, t.outra_palavra(pg))
    pg.reload()
    pg.wait_for_timeout(2600)
    t.confere(pg.evaluate("game.mode === 'classic' && game.g.length === 1"), "quem estava no meio do Clássico continua nele")


def teste_colecao_de_palavras(t):
    """A Palavra do dia entra na coleção com o significado; um dia só conta uma vez e vai no backup."""
    ctx = t.contexto(data="2026-12-10T08:00:00-03:00", armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:colecao',JSON.stringify('1-sábio lixo 1+outra'));"))
    pg = t.pagina(ctx)
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.resposta(pg), esperar=3500)
    colecao = pg.evaluate("parseCollection()")
    t.igual([(e["day"], e["won"]) for e in colecao], [(2, True), (1, False)], "dia novo entra no topo, e o texto estragado é ignorado")
    t.igual(colecao[0]["w"], pg.evaluate("game.ans.w"), "guarda a palavra com acento")
    pg.click("#md .end-est summary")                 # a coleção fica nas Estatísticas do fim
    t.confere("Nova na sua coleção" in t.texto_modal(pg), "o fim da partida avisa que entrou na coleção")
    pg.click("#md [data-collection]")
    pg.wait_for_timeout(300)
    texto = t.texto_modal(pg)
    t.confere("Coleção (1)" in texto and "1 palavra conquistada" in texto and "1 escapou" in texto, f"aba da coleção: {texto[:160]!r}")
    t.confere("miss" in pg.get_attribute("#md [data-col-day='1']", "class"), "a que escapou aparece apagada")
    pg.click("#md [data-col-day='2']")
    pg.wait_for_timeout(300)
    texto = t.texto_modal(pg)
    t.confere("Palavra do dia nº 2" in texto and "Você acertou" in texto, f"detalhe da palavra: {texto[:120]!r}")
    pg.click("#md [data-panel-back]")
    pg.wait_for_timeout(200)
    t.confere("Coleção (1)" in t.texto_modal(pg) and pg.get_attribute("#md [data-stats-tab=colecao]", "aria-selected") == "true",
              "‹ Coleção retorna à coleção")

    pg.evaluate("addToCollection(2, false, { w: 'outra' })")
    t.igual(pg.evaluate("parseCollection()[0].won"), True, "o mesmo dia não é registrado de novo")
    t.igual(pg.evaluate("mergeCollections('2-abc 5+dedo', '2+abc 3+gato')"), "5+dedo 3+gato 2+abc", "juntar aparelho e nuvem: acertar vence")
    t.confere("colecao" in pg.evaluate("Object.keys(backupData().dados)"), "a coleção vai no Guardar progresso")


def teste_colecao_lembra_de_guardar(t):
    """Sem conta e com 20 palavras ou mais, a coleção lembra de guardar o progresso."""
    muitas = " ".join(f"{d}+palavra" for d in range(1, 21))
    ctx = t.contexto(data="2026-12-10T08:00:00-03:00", armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        f"localStorage.setItem('palpite:colecao',JSON.stringify('{muitas}'));"))
    pg = t.pagina(ctx)
    pg.evaluate("showStats('colecao')")
    pg.wait_for_timeout(200)
    t.confere("fica só neste aparelho" in t.texto_modal(pg), "lembrete para quem não tem conta")


def teste_conquistas(t):
    """Conquistas com níveis: as antigas entram sem aviso, as novas avisam, nível não desce e as secretas ficam escondidas."""
    ctx = t.contexto(data="2026-12-10T08:00:00-03:00", armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:stats',JSON.stringify({classic:{played:12,wins:10,streak:3,best:3,dist:{'3':10}}}));"))
    pg = t.pagina(ctx)
    pg.wait_for_timeout(500)
    salvo = pg.evaluate("store.get('conquistas', {})")
    t.igual(salvo.get("vitorias", [0])[0], 1, "10 vitórias de antes: Vencedor nível 1 ao abrir")
    t.igual(salvo.get("afiado", [0])[0], 1, "10 acertos em até 3 tentativas: Afiado nível 1")
    t.confere("Vencedor" not in pg.inner_text("#toasts"), "sem aviso para o que já tinha")
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.resposta(pg), esperar=3500)
    salvo = pg.evaluate("store.get('conquistas', {})")
    t.confere(salvo.get("mosca", [0])[0] == 1, f"acertou a do dia de primeira: {salvo}")
    t.confere("primeira" not in salvo, "a Palavra do dia não conta nas conquistas dos outros modos")
    pg.wait_for_timeout(600)
    t.confere("Na mosca" in pg.inner_text("#toasts"), "a conquista nova avisa")

    pg.evaluate("closeModal(); showStats('conquistas')")
    pg.wait_for_timeout(200)
    texto = t.texto_modal(pg)
    t.confere("Conquista secreta" in texto and "Fã número um" not in texto, "secretas escondidas até sair")
    t.confere("10/50 · nível 2 de 6" in texto, f"próxima meta do Vencedor (sem a do dia): {texto[texto.find('Vencedor'):][:120]!r}")
    secoes = [s.strip().lower() for s in pg.locator("#md .pn-rotulo").all_inner_texts()]
    t.igual(secoes, ["quase lá", "conquistadas", "ainda não"], "seções do desenho: Quase lá, Conquistadas e Ainda não")
    t.confere("Parceria" in pg.inner_text("#md #pn-ainda"), "as partidas com amigos também aparecem")
    t.confere("Vencedor" in pg.inner_text("#md #pn-conquistadas"), "o Vencedor (nível 1) fica em Conquistadas")
    t.confere("BRONZE" in texto.upper(), "nível com nome")

    pg.evaluate("store.set('stats', {}); checkAchievements()")
    t.igual(pg.evaluate("store.get('conquistas').vitorias[0]"), 1, "apagar as estatísticas não tira o nível")
    pg.evaluate("closeModal()")
    pg.keyboard.type("letrada")
    pg.wait_for_timeout(300)
    t.confere("s-letrada" in pg.evaluate("store.get('conquistas', {})"), "palavra secreta libera a conquista")
    pg.evaluate("showStats('conquistas')")
    pg.wait_for_timeout(200)
    t.confere("Fã número um" in t.texto_modal(pg), "secreta aparece depois de descoberta")
    t.igual(pg.evaluate("mergeAchievements({a: [2, '2026-12-10'], b: [1, '2026-12-01']}, {a: [1, '2026-12-05'], b: [1, '2026-11-30']})"),
            {"a": [2, "2026-12-10"], "b": [1, "2026-11-30"]}, "juntar aparelhos: fica o nível maior")
    t.confere("conquistas" in pg.evaluate("Object.keys(backupData().dados)"), "as conquistas vão no Guardar progresso")
    t.confere(len(pg.evaluate("JSON.stringify(store.get('conquistas'))")) < 600, "guardado ocupa pouco")


def teste_conquistas_com_amigos(t):
    """Coop e versus contam a partida inteira; vitória de versus só vale online."""
    pg = t.pagina(data="2026-12-10T08:00:00-03:00")
    pg.evaluate("""(() => {
      const keep = game;
      game = { coop: { type: 'local' }, won: true };                       recordSocial();   // coop acertado
      game = { coop: { type: 'local' }, vs: { matchOver: false } };        recordSocial();   // rodada do meio: não conta
      game = { coop: { type: 'local' }, vs: { matchOver: true, champ: 0 } }; recordSocial(); // versus no mesmo aparelho
      game = keep;
      checkAchievements(true);
    })()""")
    t.igual(pg.evaluate("store.get('social')"), {"jogos": 2, "versus": 0, "coop": 1}, "contadores das partidas com amigos")
    ganhas = pg.evaluate("store.get('conquistas')")
    t.confere("parceria" in ganhas and "equipe" in ganhas and "duelista" not in ganhas, f"conquistas com amigos: {list(ganhas)}")


def teste_aviso_do_ranking_sem_conta_e_some_com_conta(t):
    """Sem conta, a Palavra do dia avisa de leve que o ranking precisa dela; tocar abre as Configurações.
    Depois de entrar na conta, o aviso some (também ao abrir de novo)."""
    pg = t.pagina(inicio=True)
    t.igual(pg.evaluate("game.mode"), "daily", "abre na Palavra do dia")
    t.confere("para o ranking" in pg.inner_text("#lens") and "Jogar mais no Clássico" in pg.inner_text("#lens"), "aviso ao lado do número, sem tirar o convite do Clássico")
    pg.click("#lens [data-rank-login]")
    t.confere(pg.query_selector("#md [data-login]") is not None, "abre onde se entra com a conta")
    pg.evaluate("closeModal()")
    entrar(t, pg)
    pg.evaluate("closeModal(); setMode('daily')")
    pg.wait_for_timeout(300)
    t.confere("para o ranking" not in pg.inner_text("#lens"), "com conta: sem aviso")
    pg.reload()
    pg.wait_for_timeout(2500)
    t.confere("para o ranking" not in pg.inner_text("#lens"), "ao abrir de novo com a conta: sem aviso")
