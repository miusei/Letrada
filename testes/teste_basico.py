"""O básico do Clássico: abrir, acertar, errar, palpite inválido, tamanho e nova partida."""
import re


def teste_abre_sem_erros_e_vitoria(t):
    pg = t.pagina()
    t.confere(pg.evaluate("!!game && !!fullDictionary"), "o jogo não carregou a lista completa de palavras")
    t.igual(pg.evaluate("mode"), "classic", "modo inicial")
    t.igual(pg.evaluate("game.L"), 5, "tamanho inicial")
    t.palpitar(pg, t.resposta(pg), esperar=3200)
    t.confere("acertou" in t.texto_modal(pg).lower(), "a janela de vitória não apareceu")
    stats = pg.evaluate("store.get('stats').classic")
    t.igual((stats["played"], stats["wins"]), (1, 1), "estatísticas depois da vitória")


def teste_palavra_invalida_ou_repetida_nao_gasta_tentativa(t):
    """Palavra fora da lista e palavra já tentada: o jogo avisa e não gasta a tentativa."""
    pg = t.pagina()
    t.palpitar(pg, "XQZWK", esperar=600)
    t.igual(pg.evaluate("game.g.length"), 0, "palpites depois de uma palavra inválida")
    for _ in range(5):
        pg.keyboard.press("Backspace")
    palavra = t.outra_palavra(pg)
    t.palpitar(pg, palavra)
    t.palpitar(pg, palavra, esperar=900)
    t.igual(pg.evaluate("game.g.length"), 1, "a repetida não entrou")
    t.confere("já tentou" in pg.inner_text("#toasts"), "e o jogo avisa")


def teste_derrota_mostra_resposta(t):
    pg = t.pagina()
    pg.evaluate("game.blocked = game.rows - 1; render()")      # só sobra uma tentativa
    t.palpitar(pg, t.outra_palavra(pg), esperar=3200)
    t.confere(pg.evaluate("game.over && !game.won"), "a partida deveria ter acabado em derrota")
    t.confere(pg.evaluate("answerDisplay()") in t.texto_modal(pg).replace("\n", ""), "a resposta não aparece no fim")


def teste_seletor_de_tamanho(t):
    """Chip "5 letras ⌄": abre a escolha de 4 a 8 letras, com o tamanho atual marcado."""
    pg = t.pagina()
    t.tamanho(pg, 6)
    t.igual(pg.evaluate("game.L"), 6, "depois de escolher 6")
    t.igual(pg.inner_text("#modes [data-tam]").strip(), "6 letras", "o chip mostra o tamanho")
    pg.click("#modes [data-tam]")
    t.igual(pg.evaluate("[...document.querySelectorAll('#tamMenu [data-tam-op]')].map(b => b.dataset.tamOp)"),
            ["4", "5", "6", "7", "8"], "de 4 a 8 letras no Clássico")
    t.igual(pg.get_attribute("#tamMenu [data-tam-op='6']", "aria-pressed"), "true", "o atual marcado")
    pg.click("#tamMenu [data-tam-op='4']")
    pg.wait_for_timeout(200)
    t.igual(pg.evaluate("game.L"), 4, "4 letras")
    t.confere(not pg.locator("#tamMenu").count(), "escolheu: o menu fecha")


def teste_nova_partida_pede_confirmacao(t):
    pg = t.pagina()
    resposta = t.resposta(pg)
    t.palpitar(pg, t.outra_palavra(pg))
    pg.click("#bNew")
    pg.wait_for_timeout(300)
    t.confere("Abandonar" in t.texto_modal(pg), "deveria perguntar antes de abandonar a partida")
    pg.click("[data-cf-cancel]")
    t.igual(t.resposta(pg), resposta, "continuar jogando manteve a palavra")
    pg.click("#bNew")
    pg.wait_for_timeout(300)
    pg.click("[data-cf-ok]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.g.length"), 0, "a partida nova começa sem palpites")


def teste_tocar_na_letra_apaga(t):
    pg = t.pagina()
    pg.keyboard.type("CAS")
    pg.click("#board [data-i='1']")
    pg.wait_for_timeout(150)
    t.igual(pg.evaluate("game.cur.trimEnd()"), "C S", "tocar na 2ª letra apaga só ela")
    t.igual(pg.evaluate("cursorIndex()"), 1, "a casa tocada fica selecionada")
    t.igual(pg.evaluate("document.querySelector('#board .tile.er .er-l')?.textContent"), "A", "a letra apagada some com animação")
    pg.keyboard.press("Backspace")         # a casa selecionada está vazia: apaga a anterior (o C)
    pg.wait_for_timeout(50)
    t.igual(pg.evaluate("[...document.querySelectorAll('#board .tile.er')].map(e => e.dataset.i + e.textContent).join()"), "0C",
            "só a casa apagada anima")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('#board .er-l')).opacity"), "0", "depois da animação a letra não aparece mais")


def teste_custo_da_dica_em_tela_baixa(t):
    pg = t.pagina(t.contexto(largura=360, altura=640))
    t.confere(pg.is_visible("#hLetter .custo") and pg.inner_text("#hLetter .custo") == "−1", "mostra −1 em tela baixa")
    t.igual(pg.get_attribute("#hLetter", "aria-label"), "Revelar uma letra, custa 1 tentativa", "o leitor de tela ouve o custo inteiro")
    def rgb(css):
        nums = [float(x) for x in re.findall(r"[\d.]+", css)][:3]
        return nums if css.startswith("rgb") else [x * 255 for x in nums]
    def lum(c):
        c = [x / 255 for x in c]
        c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    for tema in ("light", "dark"):
        pg.evaluate(f"applyTheme('{tema}')")
        pg.wait_for_timeout(400)
        frente = rgb(pg.evaluate("getComputedStyle(document.querySelector('#hLetter .custo')).color"))
        fundo = rgb(pg.evaluate("getComputedStyle(document.querySelector('#hLetter')).backgroundColor"))
        a, b = sorted([lum(frente), lum(fundo)])
        razao = (b + 0.05) / (a + 0.05)
        t.confere(razao >= 4.5, f"contraste do −1 no tema {tema}: {razao:.1f}")


def teste_teclado_limpo_ao_sair_da_palavra_do_dia(t):
    pg = t.pagina(data="2026-12-09T10:00:00-03:00")
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.outra_palavra(pg))
    t.palpitar(pg, t.resposta(pg), esperar=3500)
    pg.click("#md [data-exit]")                    # "Jogar mais no Clássico"
    pg.wait_for_timeout(500)
    t.igual(pg.evaluate("game.mode"), "classic", "foi para o Clássico")
    t.igual(pg.evaluate("document.querySelectorAll('#kb .k.c, #kb .k.p, #kb .k.a').length"), 0, "teclado sem as cores da Palavra do dia")
    pg.evaluate("setMode('food')")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("document.querySelectorAll('#kb .k.c, #kb .k.p, #kb .k.a').length"), 0, "nem nos temas")


def teste_trocar_de_modo_guarda_a_partida(t):
    """Palpites e letras ainda não enviadas voltam quando o jogador retorna ao modo."""
    pg = t.pagina()
    t.palpitar(pg, t.outra_palavra(pg))
    resposta = t.resposta(pg)
    pg.keyboard.type("CAS")
    pg.evaluate("setMode('dupla')")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.mode"), "dupla", "foi para a Dupla")
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.g.length"), 1, "o palpite do Clássico voltou")
    t.igual(t.resposta(pg), resposta, "mesma palavra")
    t.igual(pg.evaluate("game.cur"), "CAS", "as letras ainda não enviadas continuam lá")
    t.confere("partida retomada" in pg.inner_text("#toasts"), "avisa que retomou")
    pg.evaluate("setMode('dupla')")
    pg.wait_for_timeout(300)
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.g.length"), 1, "de novo, depois de ir e voltar")


def teste_dicas_no_classico(t):
    """Contagem e limite de dicas na tela, tentativas descontadas, leitor de tela."""
    pg = t.pagina()
    t.confere(pg.is_hidden("#hCtx"), "no Clássico a dica do tema some")
    t.confere(pg.is_hidden("#hintNote"), "sem aviso antes de usar dica")
    t.confere("6 tentativas" in pg.inner_text("#info"), "começa com 6")
    pg.click("#hLetter")
    pg.wait_for_timeout(300)
    t.igual(pg.inner_text("#hintNote"), "1 de 2 dicas usadas", "conta as dicas")
    t.confere("5 tentativas" in pg.inner_text("#info"), f"a dica gasta uma tentativa: {pg.inner_text('#info')!r}")
    i = pg.evaluate("Object.keys(game.rev)[0]")
    rotulo = pg.get_attribute(f".row.edit .tile[data-i='{i}']", "aria-label")
    t.confere("dica:" in rotulo and "vazia" not in rotulo, f"leitor de tela na letra revelada: {rotulo!r}")
    pg.click("#hElim")
    pg.wait_for_timeout(300)
    t.confere(pg.is_disabled("#hLetter"), "dicas apagadas")
    t.igual(pg.inner_text("#hintNote"), "Limite de 2 dicas por partida", "diz o motivo na tela")
    for _ in range(3):
        t.palpitar(pg, t.outra_palavra(pg), esperar=2200)
    t.confere("Resta 1 tentativa." in pg.inner_text("#sr"), f"leitor de tela no singular: {pg.inner_text('#sr')[-60:]!r}")


def teste_dicas_e_graficos_nos_temas(t):
    """Dica do tema aparece e entra na conta; gráficos vão até a última tentativa possível."""
    pg = t.pagina()
    pg.evaluate("""const v = { played: 1, wins: 1, streak: 1, best: 1, dist: { 3: 1 } };
      store.set('stats', { dupla: v, quadra: v, places: v })""")
    html = pg.evaluate("statsSectionsHtml('dupla')")
    t.confere("<span>7</span>" in html and "<span>8</span>" not in html, "Dupla: barras de 1 a 7")
    t.confere("<span>9</span>" in pg.evaluate("statsSectionsHtml('quadra')"), "Quadra: até 9")
    maior = pg.evaluate("Math.max(...WORD_SOURCES.places.items.map(x => ATTEMPTS_BY_LENGTH[x.n.length] || 6))")
    t.confere(f"<span>{maior}</span>" in pg.evaluate("statsSectionsHtml('places')") and maior >= 7, f"Lugares: barras até {maior}")
    pg.evaluate("setMode('food')")
    pg.wait_for_timeout(400)
    t.confere(pg.is_visible("#hCtx"), "nos temas a dica do tema aparece")
    sem = pg.evaluate("possibleAnswers()")
    pg.click("#hCtx")
    pg.wait_for_timeout(300)
    com = pg.evaluate("possibleAnswers()")
    t.confere(com < sem, f"a dica do tema reduz as respostas possíveis ({sem} → {com})")
    t.igual(com, pg.evaluate("WORD_SOURCES[game.src].items.filter(x => x.n.length === game.L && x.ctx === game.ans.ctx).length"), "só as do mesmo grupo")


def teste_modo_dificil(t):
    """Modo difícil: letra verde precisa ficar no lugar; desligado, vale qualquer palavra. O resultado leva *."""
    pg = t.pagina()
    pg.evaluate("a11y.hard = true; newGame('classic')")
    pg.wait_for_timeout(600)
    resp = t.resposta(pg)
    mesma_inicial = pg.evaluate(f"WORD_SOURCES.classic.items.find(x => x.n.length === {len(resp)} && x.n[0] === '{resp[0]}' && x.n !== '{resp}').n")
    outra_inicial = pg.evaluate(f"WORD_SOURCES.classic.items.find(x => x.n.length === {len(resp)} && x.n[0] !== '{resp[0]}').n")
    t.palpitar(pg, mesma_inicial)
    t.palpitar(pg, outra_inicial, esperar=900)
    t.igual(pg.evaluate("game.g.length"), 1, "palpite sem a letra verde no lugar é recusado")
    t.confere(f"1ª letra precisa ser {resp[0]}" in pg.inner_text("#toasts"), "e o aviso diz qual letra")
    pg.keyboard.press("Backspace")
    for _ in range(len(resp)):
        pg.keyboard.press("Backspace")
    t.palpitar(pg, resp, esperar=3500)
    t.confere(pg.evaluate("game.won"), "acertou no modo difícil")
    t.confere(pg.evaluate("shareText()").split("\n")[0].endswith("*"), "o resultado compartilhado leva *")
    pg.evaluate("closeModal(); a11y.hard = false; newGame('classic')")
    pg.wait_for_timeout(600)
    resp = t.resposta(pg)
    mesma_inicial = pg.evaluate(f"WORD_SOURCES.classic.items.find(x => x.n.length === {len(resp)} && x.n[0] === '{resp[0]}' && x.n !== '{resp}').n")
    outra_inicial = pg.evaluate(f"WORD_SOURCES.classic.items.find(x => x.n.length === {len(resp)} && x.n[0] !== '{resp[0]}' && x.n !== '{mesma_inicial}').n")
    t.palpitar(pg, mesma_inicial)
    t.palpitar(pg, outra_inicial)
    t.igual(pg.evaluate("game.g.length"), 2, "desligado: vale qualquer palavra")
