"""O básico do Clássico: abrir, acertar, errar, palpite inválido, tamanho e nova partida."""
import re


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


def teste_trocar_de_modo_nao_perde_a_partida(t):
    pg = t.pagina()
    t.palpitar(pg, t.outra_palavra(pg))
    resposta = t.resposta(pg)
    pg.evaluate("setMode('dupla')")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.mode"), "dupla", "foi para a Dupla")
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.g.length"), 1, "o palpite do Clássico voltou")
    t.igual(t.resposta(pg), resposta, "mesma palavra")
    t.confere("partida retomada" in pg.inner_text("#toasts"), "avisa que retomou")
    pg.evaluate("setMode('dupla')")
    pg.wait_for_timeout(300)
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.g.length"), 1, "de novo, depois de ir e voltar")


def teste_dica_do_tema_so_nos_temas(t):
    pg = t.pagina()
    t.confere(pg.is_hidden("#hCtx"), "no Clássico a dica do tema some")
    pg.evaluate("setMode('food')")
    pg.wait_for_timeout(400)
    t.confere(pg.is_visible("#hCtx"), "nos temas aparece")


def teste_custo_da_dica_em_tela_baixa(t):
    pg = t.pagina(t.contexto(largura=360, altura=640))
    t.confere(pg.is_visible("#hLetter .cs") and pg.inner_text("#hLetter .cs") == "−1", "mostra −1 em tela baixa")
    nome = pg.evaluate("""(() => { const b = document.querySelector('#hLetter');
      return [...b.querySelectorAll('b, .cl')].map(e => e.textContent).join(' '); })()""")
    t.igual(nome, "Revelar letra −1 tentativa", "o leitor de tela ouve a palavra tentativa")
    t.confere(pg.get_attribute("#hLetter .cs", "aria-hidden") == "true", "o −1 curto fica fora do leitor de tela")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('#hLetter .cl')).display") != "none", "texto longo continua no leitor de tela")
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
        frente = rgb(pg.evaluate("getComputedStyle(document.querySelector('#hLetter small')).color"))
        fundo = rgb(pg.evaluate("getComputedStyle(document.querySelector('#hLetter')).backgroundColor"))
        a, b = sorted([lum(frente), lum(fundo)])
        razao = (b + 0.05) / (a + 0.05)
        t.confere(razao >= 4.5, f"contraste do −1 no tema {tema}: {razao:.1f}")


def teste_letras_digitadas_voltam_ao_trocar_de_modo(t):
    pg = t.pagina()
    pg.keyboard.type("CAS")
    pg.evaluate("setMode('dupla')")
    pg.wait_for_timeout(300)
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.cur"), "CAS", "as letras ainda não enviadas continuam lá")


def teste_dica_diminui_as_tentativas_e_leitor_no_singular(t):
    pg = t.pagina()
    t.confere("6 tentativas" in pg.inner_text("#info"), "começa com 6")
    pg.click("#hLetter")
    pg.wait_for_timeout(500)
    t.confere("5 tentativas" in pg.inner_text("#info"), f"depois da dica: {pg.inner_text('#info')!r}")
    for _ in range(4):
        t.palpitar(pg, t.outra_palavra(pg), esperar=2200)
    t.confere("Resta 1 tentativa." in pg.inner_text("#sr"), f"leitor de tela no singular: {pg.inner_text('#sr')[-60:]!r}")


def teste_grafico_da_dupla_vai_ate_7(t):
    pg = t.pagina()
    html = pg.evaluate("statsHtml('dupla')")
    t.confere("<span>7</span>" in html and "<span>8</span>" not in html, "Dupla: barras de 1 a 7")
    t.confere("<span>9</span>" in pg.evaluate("statsHtml('quadra')"), "Quadra: até 9")


def teste_teclado_limpo_ao_sair_da_palavra_do_dia(t):
    pg = t.pagina(data="2026-12-09T10:00:00-03:00")
    pg.click("[data-m=daily]")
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


def teste_limite_de_dicas_aparece_na_tela(t):
    pg = t.pagina()
    t.confere(pg.is_hidden("#hintNote"), "sem aviso antes de usar dica")
    pg.click("#hLetter")
    pg.wait_for_timeout(300)
    t.igual(pg.inner_text("#hintNote"), "1 de 2 dicas usadas", "conta as dicas")
    pg.click("#hElim")
    pg.wait_for_timeout(300)
    t.confere(pg.is_disabled("#hLetter"), "dicas apagadas")
    t.igual(pg.inner_text("#hintNote"), "Limite de 2 dicas por partida", "diz o motivo na tela")


def teste_leitor_de_tela_na_letra_revelada(t):
    pg = t.pagina()
    pg.click("#hLetter")
    pg.wait_for_timeout(300)
    i = pg.evaluate("Object.keys(game.rev)[0]")
    rotulo = pg.get_attribute(f".row.edit .tile[data-i='{i}']", "aria-label")
    t.confere("dica:" in rotulo and "vazia" not in rotulo, f"casa com letra revelada: {rotulo!r}")


def teste_dica_de_letra_conta_a_dica_do_tema(t):
    pg = t.pagina()
    pg.evaluate("setMode('food')")
    pg.wait_for_timeout(400)
    sem = pg.evaluate("possibleAnswers()")
    pg.click("#hCtx")
    pg.wait_for_timeout(300)
    com = pg.evaluate("possibleAnswers()")
    t.confere(com < sem, f"a dica do tema reduz as respostas possíveis ({sem} → {com})")
    t.igual(com, pg.evaluate("WORD_SOURCES[game.src].items.filter(x => x.n.length === game.L && x.ctx === game.ans.ctx).length"), "só as do mesmo grupo")


def teste_grafico_dos_temas_vai_ate_a_palavra_mais_longa(t):
    pg = t.pagina()
    maior = pg.evaluate("Math.max(...WORD_SOURCES.places.items.map(x => ATTEMPTS_BY_LENGTH[x.n.length] || 6))")
    html = pg.evaluate("statsHtml('places')")
    t.confere(f"<span>{maior}</span>" in html and maior >= 7, f"Lugares: barras até {maior}")
