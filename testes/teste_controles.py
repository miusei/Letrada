"""Controles do jogo que custam algo ao jogador e descoberta: trocar o número de letras, dicas,
avisos rápidos, faixa da promoção no celular, online (nome pelo link, o outro saiu, sem internet),
painel do Speedrun, tour dos ícones, selo "Novo" e sugestão de modo."""

from teste_extras import PROMO_NO_AR
from teste_online import montar_sala

DIA_PROMO = "2026-12-12T10:00:00-03:00"       # a promoção de PROMO_NO_AR está no ar
SEM_CONFIRMAR = ("localStorage.setItem('palpite:seen','true');"
                 "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));")   # nunca usou dica


def _caixa(pg, seletor):
    return pg.evaluate(f"(() => {{ const r = document.querySelector({seletor!r}).getBoundingClientRect(); return {{ top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height }}; }})()")


# ---------- trocar o número de letras (UX-005) ----------

def teste_trocar_letras_guarda_a_partida_e_volta(t):
    """O chip "5 letras ⌄" guarda a partida em andamento naquele tamanho e volta a ela."""
    pg = t.pagina()
    t.palpitar(pg, t.outra_palavra(pg))
    antes = pg.evaluate("[game.L, game.g.slice(), game.ans.n]")
    t.tamanho(pg, 6)
    t.confere(not pg.evaluate("isModalOpen()"), "guardar não precisa de pergunta")
    t.igual(pg.evaluate("[game.L, game.g.length]"), [6, 0], "6 letras, tabuleiro novo")
    t.confere("classic@5" in pg.evaluate("Object.keys(store.get('paused', {}))"), "a de 5 letras ficou guardada")
    t.tamanho(pg, 5)
    t.igual(pg.evaluate("[game.L, game.g.slice(), game.ans.n]"), antes, "volta à mesma partida de 5 letras")
    t.confere("partida retomada" in pg.inner_text("#toasts"), "avisa que retomou")
    t.confere("classic@5" not in pg.evaluate("Object.keys(store.get('paused', {}))"), "e ela sai da lista de guardadas")
    # sem palpite nem dica: troca direto, sem guardar nada
    pg.evaluate("newGame('classic')")
    t.tamanho(pg, 6)
    t.confere(not pg.evaluate("isModalOpen()") and "classic@5" not in pg.evaluate("Object.keys(store.get('paused', {}))"),
              "partida sem palpite: só troca")


def teste_trocar_letras_sem_poder_guardar_pergunta_antes(t):
    """Se a partida não puder ser guardada, a troca pergunta, com a mesma regra da Nova partida."""
    pg = t.pagina()
    t.palpitar(pg, t.outra_palavra(pg))
    pg.evaluate("canPauseGame = () => false")
    t.tamanho(pg, 6)
    t.confere("Abandonar esta partida?" in t.texto_modal(pg), "pergunta antes de descartar")
    pg.click("#md [data-keep]")
    t.igual(pg.evaluate("[game.L, game.g.length]"), [5, 1], "Continuar jogando: nada muda")
    t.tamanho(pg, 6)
    pg.click("#md [data-restart]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("[game.L, game.g.length, lengthPref.classic]"), [6, 0, 6], "Trocar: 6 letras")


# ---------- dicas (UX-007) ----------

def teste_primeira_dica_pede_confirmacao(t):
    """A primeira dica pergunta o custo; "Agora não" não gasta; com "Não perguntar de novo", a próxima vai direto."""
    pg = t.pagina(armazenamento=SEM_CONFIRMAR)
    pg.click("#hLetter")
    pg.wait_for_selector("#md [data-hint-yes]")
    t.confere("Usar a dica?" in t.texto_modal(pg) and "Revelar uma letra custa 1 tentativa" in t.texto_modal(pg), t.texto_modal(pg))
    t.confere(pg.is_checked("#hintNoAsk"), "\"Não perguntar de novo\" vem marcado")
    t.igual(pg.evaluate("document.querySelector('label.ask-again input') === document.getElementById('hintNoAsk')"), True,
            "a caixa tem rótulo ligado")
    pg.click("#md [data-keep]")
    t.igual(pg.evaluate("[game.hints, game.blocked]"), [0, 0], "Agora não: nada gasto")
    pg.click("#hElim")
    pg.wait_for_selector("#md [data-hint-yes]")
    t.confere("Eliminar letras custa 1 tentativa" in t.texto_modal(pg), "o texto diz qual dica")
    pg.click("#md [data-hint-yes]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("[game.hints, game.blocked, isModalOpen()]"), [1, 1, False], "Usar a dica: gasta uma tentativa")
    pg.click("#hLetter")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("[game.hints, isModalOpen()]"), [2, False], "a próxima vai direto")


def teste_dica_desmarcada_continua_perguntando_e_versus_fala_em_pontos(t):
    pg = t.pagina(armazenamento=SEM_CONFIRMAR)
    pg.click("#hLetter")
    pg.uncheck("#hintNoAsk")
    pg.click("#md [data-hint-yes]")
    pg.wait_for_timeout(300)
    pg.click("#hLetter")
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("isModalOpen()"), "desmarcado: pergunta de novo")
    pg.evaluate("closeModal(); newGame('versus', {type: 'local', names: ['Ana', 'Bia'], turn: 0})")
    pg.wait_for_timeout(300)
    pg.click("#hLetter")
    pg.wait_for_selector("#md [data-hint-yes]")
    t.confere("custa 2 pontos" in t.texto_modal(pg), "no versus por pontos, a dica custa pontos: " + t.texto_modal(pg))


def teste_dicas_longe_do_teclado_no_celular(t):
    """No celular, pelo menos 16 px entre as dicas e a fileira de cima do teclado."""
    for largura, altura in ((390, 844), (360, 640)):
        pg = t.pagina(largura=largura, altura=altura)
        vao = pg.evaluate("document.querySelector('#kb [data-k]').getBoundingClientRect().top - document.getElementById('hLetter').getBoundingClientRect().bottom")
        t.confere(vao >= 16, f"{largura}x{altura}: vão de {vao} px entre a dica e o teclado")


# ---------- avisos rápidos (UX-009) ----------

def teste_trocar_de_modo_sem_aviso_e_avisos_iguais_nao_empilham(t):
    pg = t.pagina(largura=1366, altura=768)
    pg.evaluate("setMode('dupla')")
    pg.wait_for_timeout(300)
    t.confere("Modo" not in pg.inner_text("#toasts"), "sem o aviso \"Modo Dupla\": " + pg.inner_text("#toasts"))
    pg.evaluate("toast('Vez de Beto'); toast('Vez de Beto'); toast('Outro aviso')")
    textos = pg.evaluate("[...document.querySelectorAll('#toasts .toast')].map(e => e.textContent)")
    t.igual(sorted(textos), ["Outro aviso", "Vez de Beto"], "o aviso igual não se repete")


def teste_avisos_nao_cobrem_cronometro_nem_frase(t):
    """No celular, os avisos ficam abaixo do painel do Speedrun e da linha da frase."""
    pg = t.pagina()
    pg.evaluate("setMode('corrida')")
    pg.wait_for_timeout(300)
    pg.evaluate("toast('⚡ De primeira · Bronze')")
    t.confere(_caixa(pg, "#toasts .toast")["top"] >= _caixa(pg, "#corrida")["bottom"], "Speedrun: o aviso fica abaixo do cronômetro")
    pg.evaluate("setMode('frase')")
    pg.wait_for_timeout(300)
    pg.evaluate("toast('Outro aviso')")
    t.confere(_caixa(pg, "#toasts .toast:last-child")["top"] >= _caixa(pg, ".frase-strip")["bottom"], "Frase: o aviso fica abaixo da frase")
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(300)
    pg.evaluate("toast('No Clássico')")
    t.confere(_caixa(pg, "#toasts .toast:last-child")["top"] <= _caixa(pg, "#board")["top"], "no resto, logo abaixo do cabeçalho, como antes")


# ---------- faixa da promoção no celular (UX-009) ----------

def _promo_no_celular(t, largura=390, altura=844, cedo=True):
    ctx = t.contexto(data=DIA_PROMO, largura=largura, altura=altura)
    pg = t.pagina(ctx)
    pg.evaluate(PROMO_NO_AR + "; store.del('precoApoio'); priceFetched = false")
    if cedo:                       # o preço já guardado: a faixa está pronta quando o jogo abre
        pg.evaluate("refreshAdFreePrice()")
        pg.wait_for_function("!!store.get('precoApoio', {}).promo", timeout=5000)
    pg.reload()
    pg.wait_for_function(t.PRONTO, timeout=15000)
    pg.wait_for_timeout(400)
    pg.evaluate("if (game.mode === 'daily') setMode('classic')")
    pg.wait_for_timeout(300)
    return pg


def teste_faixa_da_promocao_numa_linha_sem_cobrir_os_controles(t):
    for largura, altura in ((390, 844), (360, 640), (320, 568)):
        pg = _promo_no_celular(t, largura, altura)
        t.confere(pg.is_visible("#promo .pr-faixa"), f"{largura}: faixa à vista antes da primeira partida")
        faixa = _caixa(pg, "#promo")
        t.confere(faixa["height"] <= 48, f"{largura}: uma linha só ({faixa['height']} px)")
        t.confere(faixa["bottom"] <= _caixa(pg, "#modes [data-more]")["top"] + 1, f"{largura}: não cobre o botão de modo")
        t.confere(faixa["bottom"] <= _caixa(pg, "#modes [data-tam]")["top"], f"{largura}: nem o chip de tamanho")
        for estado in ("normal", "urgente"):
            if estado == "urgente":
                pg.evaluate("promoAtual.fim = new Date(Date.now() + 5 * 36e5 + 3e5).toISOString(); promoContar()")
            tempo, faixa_in = _caixa(pg, "#promo [data-pr-tempo]"), _caixa(pg, "#promo .pr-faixa")
            cortado = pg.evaluate("(e => e.scrollWidth > e.clientWidth + 1)(document.querySelector('#promo [data-pr-tempo]'))")
            t.confere(not cortado and tempo["right"] <= faixa_in["right"], f"{largura} {estado}: a contagem nunca é cortada")
            t.confere(pg.is_visible("#promo .pr-novo") and pg.is_visible("#promo .pr-ver"), f"{largura} {estado}: preço e seta à vista")
            t.confere(any(ch.isdigit() for ch in pg.inner_text("#promo [data-pr-tempo]")), "a contagem tem o prazo")


def teste_faixa_da_promocao_recolhe_para_o_selo_do_coracao(t):
    """Na primeira partida a faixa fica (parada, sem mexer no tabuleiro); na seguinte, vira o selo do coração."""
    pg = _promo_no_celular(t)
    casa = pg.evaluate("getComputedStyle(document.getElementById('board')).getPropertyValue('--t')")
    t.palpitar(pg, t.outra_palavra(pg))
    t.confere(pg.is_visible("#promo"), "na primeira partida ela continua (o tabuleiro não muda no meio da partida)")
    t.igual(pg.evaluate("getComputedStyle(document.getElementById('board')).getPropertyValue('--t')"), casa, "mesmo tamanho de casa")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('#promo .pr-selo')).animationName"), "none", "parada durante a partida")
    t.confere(not pg.evaluate("document.getElementById('bSupport').dataset.selo"), "sem selo no coração enquanto a faixa está à vista")
    pg.evaluate("newGame('classic')")
    pg.wait_for_timeout(300)
    t.confere(pg.is_hidden("#promo"), "na partida seguinte, recolhe")
    t.igual(pg.evaluate("document.getElementById('bSupport').dataset.selo"), "−50%", "o coração do topo ganha o selo do desconto")
    t.confere("−50%" in pg.evaluate("document.getElementById('bSupport').getAttribute('aria-label')"), "o selo também no nome do botão")
    pg.evaluate("newGame('classic')")
    pg.wait_for_timeout(300)
    t.confere(pg.is_hidden("#promo"), "não volta nesta abertura")
    pg.click("#bSupport")
    pg.wait_for_selector("#md [data-pix-choice=sem][aria-pressed=true]", timeout=5000)
    t.igual(pg.evaluate("__mockSrv.state.promos[0].cliques"), 1, "o toque no selo conta como clique na promoção")


def teste_faixa_que_chega_depois_vira_so_o_selo(t):
    """Sem o preço guardado, a faixa chegaria depois e a tela pularia: no celular, só o selo."""
    pg = _promo_no_celular(t, cedo=False)
    pg.wait_for_function("document.getElementById('bSupport').dataset.selo === '−50%'", timeout=8000)
    t.confere(pg.is_hidden("#promo"), "a faixa não aparece depois de o jogo abrir")


# ---------- online (UX-020, UX-021, UX-027) ----------

def teste_outro_jogador_saiu_mostra_o_placar_final(t):
    a, b = montar_sala(t, "versus")
    t.palpitar(a, t.outra_palavra(a))
    a.click("[data-leave-room]")
    a.click("#md [data-leave-yes]")
    b.wait_for_selector("#md:has-text('Ana saiu da sala')", timeout=6000)
    texto = t.texto_modal(b)
    t.confere("Placar final" in texto and "Ana" in texto and "Beto" in texto, f"placar final: {texto!r}")
    t.confere("Voltar ao Clássico" in texto and "Próxima rodada" not in texto and "Revanche" not in texto,
              f"só \"Voltar ao Clássico\": {texto!r}")
    t.confere(b.evaluate("!isOnline() && game.mode === 'classic'"), "o convidado já está no Clássico")
    b.click("#md [data-keep]")
    t.confere(not b.evaluate("isModalOpen()"), "fecha")


def teste_online_pede_nome_e_nunca_mostra_jogador(t):
    pg = t.pagina(online=True)
    t.igual(pg.evaluate("[coopRules.me, versusRules.me]"), ["", ""], "sem nome de exemplo guardado")
    pg.click("[data-more]")
    pg.click("[data-view=coop]")
    pg.click("[data-view=online-coop]")
    t.igual(pg.input_value("[data-in=me]"), "", "o campo começa vazio (com \"Seu nome\" de exemplo)")
    pg.fill("#jcode", "ABCDE")
    pg.click("[data-join]")
    t.confere("Escreva seu nome" in pg.inner_text("#cst"), "sem nome não entra: " + pg.inner_text("#cst"))
    t.igual(pg.get_attribute("[data-in=me]", "aria-invalid"), "true", "o campo fica marcado")


def teste_sem_internet_selo_e_linha_no_online(t):
    pg = t.pagina()
    t.confere(pg.is_hidden("#semNet"), "com internet, sem selo")
    pg.context.set_offline(True)
    pg.wait_for_timeout(200)
    t.confere(pg.is_visible("#semNet") and pg.inner_text("#semNet") == "Sem internet", "selo \"Sem internet\"")
    t.igual(pg.get_attribute("#semNet", "role"), "status", "o leitor de tela fica sabendo")
    t.confere(_caixa(pg, "#semNet")["bottom"] <= _caixa(pg, "#modes [data-more]")["top"] + 1, "não cobre o botão de modo")
    pg.click("[data-more]")
    pg.click("[data-view=versus]")
    pg.click("[data-view=online-versus]")
    t.igual(pg.inner_text("#cst"), "Partidas online precisam de internet", "a tela do online explica")
    pg.context.set_offline(False)
    pg.wait_for_timeout(200)
    t.confere(pg.is_hidden("#semNet") and pg.inner_text("#cst") == "", "a conexão voltou: some")


# ---------- Speedrun (UX-024) ----------

def teste_speedrun_divisoes_com_cabecalho_e_categoria_em_botao(t):
    pg = t.pagina()
    pg.evaluate("setMode('corrida')")
    pg.wait_for_timeout(300)
    cat = _caixa(pg, "#corrida [data-cr-cat]")
    t.confere("Trocar" in pg.get_attribute("#corrida [data-cr-cat]", "aria-label") and cat["height"] >= 24,
              f"categoria é um botão de verdade, que diz \"Trocar\" ({cat['height']} px)")
    t.confere(pg.is_visible("#corrida .cr-trocar-ic"), "no celular estreito, o ícone de troca no lugar da palavra")
    t.palpitar(pg, pg.evaluate("boardAnswer(0).n"))
    pg.wait_for_function("game.corrida.divs.length === 1", timeout=4000)
    cab = pg.inner_text("#corrida .cr-curta .cr-cab")
    t.confere(all(p in cab for p in ("nº", "tempo", "total", "dif.")), f"cabeçalho: {cab!r}")
    t.igual(pg.get_attribute("#corrida .cr-curta .cr-cab", "aria-hidden"), "true", "o cabeçalho não se repete no leitor de tela")
    linha = pg.evaluate("document.querySelector('#corrida .cr-curta .cr-div').textContent")
    t.confere("Palavra" in linha and "tempo" in linha and "total" in linha, f"cada linha diz o que é cada número: {linha!r}")
    t.confere(pg.is_visible("#corrida .cr-curta .cr-div .cr-s"), "os números continuam à vista")
    pg.set_viewport_size({"width": 1366, "height": 768})
    pg.wait_for_timeout(200)
    t.confere(pg.is_visible("#corrida .cr-trocar") and pg.inner_text("#corrida .cr-trocar") == "Trocar", "com espaço, a palavra \"Trocar\" à vista")
    t.confere(pg.is_visible("#corrida .cr-toda .cr-cab") and "palavra" in pg.inner_text("#corrida .cr-toda .cr-cab"), "no computador, o cabeçalho da lista inteira")


# ---------- descoberta (UX-039, UX-040) ----------

def teste_tour_dos_icones_na_primeira_visita(t):
    pg = t.pagina(armazenamento="localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));", inicio=True)
    t.confere("Como jogar" in t.texto_modal(pg), "primeiro o Como jogar")
    t.confere(pg.is_hidden("#tour") if pg.locator("#tour").count() else True, "o tour espera o Como jogar fechar")
    pg.evaluate("closeModal()")
    pg.wait_for_selector("#tour:not([hidden])", timeout=3000)
    t.confere("1 de 3" in pg.inner_text("#tour") and "Estatísticas" in pg.inner_text("#tour"), pg.inner_text("#tour"))
    t.confere(pg.evaluate("document.getElementById('bStats').classList.contains('tour-alvo')"), "o ícone da vez fica destacado")
    t.igual(pg.evaluate("document.activeElement.dataset.tourNext !== undefined"), True, "o foco vai para Próximo")
    t.igual(pg.get_attribute("#tour", "role"), "dialog", "papel de diálogo")
    seta = pg.evaluate("(() => { const b = document.getElementById('tour').getBoundingClientRect(), i = document.getElementById('bStats').getBoundingClientRect(); return [b.top >= i.bottom, b.left >= 0, b.right <= innerWidth]; })()")
    t.igual(seta, [True, True, True], "balão abaixo do ícone e dentro da tela")
    pg.click("#tour [data-tour-next]")
    t.confere("Mais opções" in pg.inner_text("#tour"), "passo 2: o menu ☰")
    t.confere(pg.evaluate("document.getElementById('bMenu').classList.contains('tour-alvo')"), "aponta para o ☰")
    pg.click("#tour [data-tour-next]")
    t.confere("Modos de jogo" in pg.inner_text("#tour") and "3 de 3" in pg.inner_text("#tour"), "passo 3: o botão de modo")
    t.confere(pg.evaluate("document.querySelector('#modes [data-more]').classList.contains('tour-alvo')"), "aponta para o botão de modo")
    pg.click("#modes [data-more]")                   # tocou no próprio botão: a janela abre e o tour sai da frente
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("isModalOpen()") and pg.is_hidden("#tour"), "uma janela aberta fecha o tour")
    pg.evaluate("closeModal(); startIconTour()")
    pg.click("#tour [data-tour-skip]")
    t.confere(pg.is_hidden("#tour") and not pg.locator(".tour-alvo").count(), "Pular fecha")
    pg.reload()
    pg.wait_for_function(t.PRONTO, timeout=15000)
    pg.wait_for_timeout(600)
    t.confere(not pg.locator("#tour:not([hidden])").count(), "não volta")


def teste_selo_novo_no_speedrun_ate_7_de_janeiro(t):
    for data, esperado in (("2027-01-07T23:00:00-03:00", True), ("2027-01-08T08:00:00-03:00", False)):
        pg = t.pagina(data=data)
        pg.click("[data-more]")
        tem = pg.locator("#md [data-pick=corrida] .tag-novo").count() == 1
        t.igual(tem, esperado, f"\"Novo\" no Speedrun em {data[:10]}")
        t.igual(pg.locator("#md .tag-novo").count(), 1 if esperado else 0, "só no Speedrun")


def teste_sugestao_de_modo_por_dia(t):
    pg = t.pagina()
    sugestoes = pg.evaluate("[...Array(12).keys()].map(d => suggestModeHtml(d).match(/data-pick=\"(\\w+)\"/)[1])")
    t.igual(len(set(sugestoes[:6])), 6, f"um modo diferente por dia, em rodízio: {sugestoes}")
    t.igual(sugestoes[:6], sugestoes[6:], "o rodízio se repete")
    t.confere(all(m not in ("classic", "daily", "coop", "versus", "torneio") for m in sugestoes), "nunca o Clássico, o próprio dia ou modo escondido")
    t.confere("Hoje experimente: " in pg.evaluate("suggestModeHtml()"), "o texto")


def teste_sugestao_de_modo_abre_o_modo(t):
    """O botão da sugestão abre o modo com um toque (o coordenador encaixa a linha na janela do fim)."""
    pg = t.pagina()
    pg.evaluate("openModal(suggestModeHtml())")
    modo = pg.get_attribute("#md .sugere-modo [data-pick]", "data-pick")
    pg.click("#md .sugere-modo [data-pick]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("[game.mode, isModalOpen()]"), [modo, False], "o toque abre o modo sugerido e fecha a janela")
