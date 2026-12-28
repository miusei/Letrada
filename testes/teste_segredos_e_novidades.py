"""Palavras com efeito escondido e o aviso de novidades."""
from apoio import JA_JOGOU


def teste_palavras_com_efeito(t):
    """POKEMON só faz o efeito (sem tema, texto ou tentativa); TERMO continua um palpite normal."""
    pg = t.pagina()
    t.confere(not pg.evaluate("MODES.some(m => m.id === 'pokemon') || 'pokemon' in WORD_SOURCES"), "não pode existir tema Pokémon")
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    pg.keyboard.type("POKEMON")
    pg.wait_for_timeout(500)
    t.confere(not pg.evaluate("isModalOpen()"), "não deveria abrir janela nenhuma")
    t.igual(pg.evaluate("game.g.length"), 0, "não pode gastar tentativa")
    t.confere("pok" not in pg.inner_text("body").lower(), "nenhum texto sobre Pokémon na tela")
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(300)
    pg.keyboard.type("TERMO")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.cur"), "TERMO", "TERMO é palavra válida e deveria continuar na linha")


def teste_primeira_visita_ve_como_jogar(t):
    pg = t.pagina(armazenamento="")
    t.igual(pg.inner_text("#md h2"), "Como jogar", "primeira visita")
    t.confere(not pg.is_visible("#bMenu .dot"), "na primeira visita não há novidade pendente")


def teste_quem_ja_jogava_recebe_novidades(t):
    pg = t.pagina(armazenamento="localStorage.setItem('palpite:seen','true');")
    t.igual(pg.inner_text("#md h2"), "Novidades", "quem já jogava antes do aviso existir")


def teste_novidades_uma_vez_por_dia(t):
    ctx = t.contexto(armazenamento=JA_JOGOU.replace("2099-01-01", "2026-01-01"))
    pg = t.pagina(ctx)
    t.igual(pg.inner_text("#md h2"), "Novidades", "há novidade não vista")
    pg.click("[data-keep]")
    pg.reload()
    pg.wait_for_timeout(2600)
    t.confere(not pg.evaluate("isModalOpen()"), "no mesmo dia, o aviso não abre de novo")
    t.menu(pg, "Novidades")
    pg.wait_for_timeout(200)
    t.igual(pg.inner_text("#md h2"), "Novidades", "o botão abre a lista quando a pessoa quiser")


def teste_modos_secretos_temporarios(t):
    """CAOS, GLITCH, ESPELHO e NEBLINA mudam a partida atual, somem na próxima e nunca valem na Palavra do dia."""
    pg = t.pagina()
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(300)
    teclas = pg.evaluate("[...document.querySelectorAll('#kb [data-k]')].map(k => k.dataset.k).join('')")
    pg.keyboard.type("CAOS")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("secretMode"), "caos", "CAOS ligado")
    t.confere(pg.is_visible("#fx") and "CAOS" in pg.inner_text("#fx"), "selo mostrando o efeito ativo")
    t.igual(pg.evaluate("game.g.length"), 0, "a palavra secreta não gasta tentativa")
    embaralhado = pg.evaluate("[...document.querySelectorAll('#kb [data-k]')].map(k => k.dataset.k).join('')")
    t.confere(embaralhado != teclas and sorted(embaralhado) == sorted(teclas), "teclado embaralhado com as mesmas teclas")
    t.igual(pg.evaluate("document.querySelector('#kb .kr:last-child [data-k]').dataset.k"), "Enter", "enviar continua no lugar")
    fisico = pg.evaluate("chaosPhysicalLetter('Q')")
    t.igual(fisico, pg.evaluate("document.querySelector('#kb [data-k]').dataset.k"), "tecla física Q escreve a letra que está no lugar do Q")
    pg.evaluate("(() => { const r = Math.random; Math.random = () => 0.1; game.pos = 0; game.cur = '     '; typeLetter('A'); Math.random = r; })()")
    t.confere(pg.evaluate("game.cur.indexOf('A')") > 0, "a letra pode fugir para outra casa vazia")
    pg.evaluate("chaosSwapTick()")
    trocado = pg.evaluate("[...document.querySelectorAll('#kb [data-k]')].map(k => k.dataset.k).join('')")
    t.igual(sum(1 for x, y in zip(trocado, embaralhado) if x != y), 2, "de tempos em tempos, duas teclas trocam de lugar")
    pg.evaluate("game.g.push('XXXXX'); game.e.push(['a','a','a','a','a']); renderKeys()")
    depois = pg.evaluate("[...document.querySelectorAll('#kb [data-k]')].map(k => k.dataset.k).join('')")
    t.confere(depois != trocado, "embaralha de novo a cada palpite")
    pg.evaluate("game.over = true; game.won = true; game.g.push(game.ans.w); recordStats()")
    t.confere(not pg.evaluate("(store.get('stats', {}).classic || {}).played"), "partida com efeito fica fora das estatísticas")
    pg.evaluate("newGame('classic')")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("secretMode"), None, "nova partida desliga o efeito")
    t.confere(not pg.is_visible("#fx"), "selo some")

    pg.keyboard.type("ESPELHO")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('#board .row')).direction"), "rtl", "ESPELHO vira o tabuleiro")
    pg.evaluate("setMode('dupla')")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("document.documentElement.dataset.fx || null"), None, "trocar de modo desliga")

    pg.evaluate("setMode('classic'); newGame('classic')")
    pg.wait_for_timeout(300)
    pg.keyboard.type("NEBLINA")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.outra_palavra(pg))
    t.palpitar(pg, t.outra_palavra(pg))
    t.igual(pg.evaluate("document.querySelectorAll('#board .row.fog').length"), 1, "NEBLINA esconde os palpites antigos, menos o último")

    pg.evaluate("newGame('classic')")
    pg.wait_for_timeout(300)
    pg.keyboard.type("GLITCH")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.outra_palavra(pg))
    pg.evaluate("glitchTick()")
    t.igual(pg.evaluate("document.querySelectorAll('#board .tile.glitch').length"), 1, "GLITCH tira o sinal de uma casa")

    pg.evaluate("setMode('daily')")
    pg.wait_for_timeout(300)
    pg.keyboard.type("CAOS")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("secretMode"), None, "na Palavra do dia o efeito não liga")
    t.confere("sozinho nos modos livres" in pg.inner_text("#toasts"), "avisa onde funciona")
    pg.reload()
    pg.wait_for_timeout(1500)
    t.igual(pg.evaluate("document.documentElement.dataset.fx || null"), None, "recarregar desliga")


def teste_temas_secretos(t):
    """NEON e SEPIA liberam um tema para sempre; antes disso ele nem aparece na lista."""
    pg = t.pagina()
    pg.evaluate("setMode('classic'); showThemes()")
    pg.wait_for_timeout(200)
    t.confere("Neon" not in t.texto_modal(pg), "tema secreto escondido antes de liberar")
    pg.evaluate("closeModal()")
    pg.keyboard.type("NEON")
    pg.wait_for_timeout(300)
    t.confere("Tema Neon ativado" in pg.inner_text("#toasts"), "aviso do tema ativado")
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "neon", "digitar já liga o tema")
    t.confere(pg.evaluate("lookAvailable('neon')"), "tema liberado")
    pg.reload()
    pg.wait_for_timeout(1500)
    t.confere(pg.evaluate("lookAvailable('neon')"), "continua liberado depois de recarregar")
    pg.evaluate("closeModal(); showThemes()")
    pg.click("#md [data-look-skin='neon']")
    pg.wait_for_timeout(200)
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "neon", "tema Neon em uso")
    t.confere("s-neon" in pg.evaluate("store.get('conquistas', {})"), "conquista secreta do tema")


def teste_temas_secretos_megacidade_e_distopia(t):
    """As duas palavras novas liberam a Megacidade e a Distopia: antes nem aparecem em Temas e a conquista é
    ??? com o enigma; depois aparecem, a conquista ganha o nome e o tema funciona. As palavras ficam montadas
    aqui, para o teste não ter o texto inteiro."""
    pg = t.pagina()
    for palavra, tema, nome, conquista, titulo in (
            ("CYBER" + "PUNK", "megacidade", "Megacidade", "s-megacidade", "Chuva de néon"),
            ("JACK" + "POT", "cassino", "Cassino", "s-cassino", "Noite de sorte"),
            ("DIS" + "TOPIA", "distopia", "Distopia", "s-distopia", "Cidadão monitorado")):
        pg.evaluate("closeModal(); setMode('classic'); showThemes()")
        pg.wait_for_timeout(200)
        t.confere(nome not in t.texto_modal(pg), f"{nome}: escondido em Temas antes de liberar")
        antes = pg.evaluate("achievementsHtml()")
        t.confere(titulo not in antes, f"{nome}: conquista sem o nome antes")
        t.confere(pg.evaluate(f"(ACHIEVEMENTS.find(a => a.id === '{conquista}').hint || '').length > 10"), f"{nome}: conquista com enigma")
        t.confere(pg.evaluate(f"achievementsHtml().includes(riddleHtml(ACHIEVEMENTS.find(a => a.id === '{conquista}').hint))"),
                  f"{nome}: o enigma aparece no lugar do ???")
        t.confere(not pg.evaluate(f"lookAvailable('{tema}')"), f"{nome}: trancado antes")
        pg.evaluate("closeModal()")
        pg.keyboard.type(palavra)
        pg.wait_for_timeout(300)
        t.confere(f"Tema {nome} ativado" in pg.inner_text("#toasts"), f"{nome}: aviso do tema ativado")
        t.igual(pg.evaluate("document.documentElement.dataset.skin"), tema, f"{nome}: liga na hora")
        pg.wait_for_selector(f".decor-{tema}", state="attached", timeout=8000)
        pg.click("#toasts .toast-action button")
        pg.wait_for_timeout(900)
        t.confere(pg.evaluate(f"document.documentElement.dataset.skin !== '{tema}'"), f"{nome}: Desfazer sai do tema")
        t.confere(pg.evaluate(f"lookAvailable('{tema}')"), f"{nome}: liberado")
        t.confere(titulo in pg.evaluate("achievementsHtml()"), f"{nome}: a conquista ganha o nome")
        t.confere(conquista in pg.evaluate("store.get('conquistas', {})"), f"{nome}: conquista secreta guardada")
        pg.evaluate("closeModal(); showThemes()")
        pg.wait_for_timeout(200)
        t.confere(nome in t.texto_modal(pg), f"{nome}: aparece em Temas, nos Secretos")
        pg.click(f"#md [data-look-skin='{tema}']")
        pg.wait_for_timeout(900)
        t.igual(pg.evaluate("document.documentElement.dataset.skin"), tema, f"{nome} em uso")
        pg.wait_for_selector(f".decor-{tema}", state="attached", timeout=8000)
    pg.reload()
    pg.wait_for_timeout(1500)
    t.confere(pg.evaluate("lookAvailable('megacidade') && lookAvailable('distopia')"), "continuam liberados depois de recarregar")


def teste_palavra_secreta_ativa_na_hora_e_desfaz(t):
    """Digitar a palavra liga o tema na hora, sem mexer na partida; "Desfazer" volta ao tema de antes;
    digitar de novo liga outra vez; repetir com o aviso na tela não perde o tema para onde voltar."""
    pg = t.pagina()
    pg.evaluate("closeModal(); newGame('classic'); store.set('skin', 'classico'); applySkin(currentSkin())")
    resp = t.resposta(pg)
    palpite = pg.evaluate("(r) => WORD_SOURCES.classic.items.find(x => x.n.length === 5 && x.n !== r).n", resp)
    t.palpitar(pg, palpite)
    partida = "JSON.stringify([game.id || game.mode, game.g, game.over])"
    antes = pg.evaluate(partida)
    skin = "document.documentElement.dataset.skin || 'papel'"
    botao = "#toasts .toast-action button"

    pg.keyboard.type("NEON")
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate(skin), "neon", "ativa na hora")
    t.confere(pg.evaluate("'alwaysDark' in document.documentElement.dataset"), "tema escuro")
    t.igual(pg.evaluate(partida), antes, "a partida continua igual")
    pg.keyboard.type("AB")
    t.igual(pg.evaluate("game.cur.trim().slice(-2)"), "AB", "o teclado continua no jogo")
    pg.keyboard.press("Backspace")
    pg.keyboard.press("Backspace")
    pg.click(botao)
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate(skin), "classico", "Desfazer volta ao tema anterior")
    t.confere(pg.evaluate("!('alwaysDark' in document.documentElement.dataset)"), "e ao claro ou escuro de antes")
    t.confere(pg.evaluate("lookAvailable('neon')"), "o tema continua liberado")
    t.igual(pg.evaluate(partida), antes, "partida intacta depois de desfazer")

    pg.keyboard.type("NEON")
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate(skin), "neon", "digitar de novo ativa")
    t.confere("Tema Neon ativado" in pg.inner_text("#toasts"), "com o mesmo aviso")
    pg.keyboard.type("NEON")
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate("document.querySelectorAll('.toast-action').length"), 1, "um aviso com botão só")
    pg.click(botao)
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate(skin), "classico", "Desfazer ainda volta ao de antes da primeira")

    pg.evaluate("a11y.motion = true; applyAccessibility()")
    pg.keyboard.type("DIS" + "TOPIA")
    pg.wait_for_selector(".decor-distopia > *", state="attached", timeout=8000)
    rodando = pg.evaluate("[...document.querySelectorAll('.decor-distopia *')].filter(e => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).animationPlayState === 'running').length")
    t.igual(rodando, 0, "Reduzir animações: versão parada")
    t.igual(t.erros, [], "sem erros")


def teste_palavra_secreta_vence_o_tema_da_data(t):
    """Numa festa, a palavra secreta vence o tema da data na hora; "Desfazer" devolve o tema da data."""
    natal = t.contexto(data="2026-12-24T10:00:00-03:00", armazenamento=(
        "if (!localStorage.getItem('palpite:seen')) {"
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:skin',JSON.stringify('classico'));}"))
    pg = t.pagina(natal)
    skin = "document.documentElement.dataset.skin || 'papel'"
    t.igual(pg.evaluate(skin), "natal", "começa no tema da data")
    pg.keyboard.type("SEPIA")
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate(skin), "sepia", "o secreto vence a data")
    pg.click("#toasts .toast-action button")
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate(skin), "natal", "Desfazer devolve o tema da data")
    t.igual(pg.evaluate("[store.get('skin'), store.get('seasonOff', null)]"), ["classico", None], "como estava guardado")
    pg.keyboard.type("SEPIA")
    pg.wait_for_timeout(900)
    pg.reload()
    pg.wait_for_timeout(1500)
    t.igual(pg.evaluate(skin), "sepia", "sem desfazer, a escolha fica na festa")


def teste_enigmas_das_secretas(t):
    """Toda secreta (menos a oculta) tem um enigma só, que abre no lugar do ??? sem entregar nada; depois de
    descoberta, a linha mostra "Resolvido!" com o mesmo enigma. A palavra fica montada aqui."""
    pg = t.pagina()   # 390×844
    secretas = pg.evaluate("ACHIEVEMENTS.filter(a => a.secret && !a.hidden).map(a => [a.id, a.name, a.hint || ''])")
    t.confere(all(len(h) > 40 and h.count("\n") >= 2 for _, _, h in secretas), "cada secreta visível tem um enigma de alguns versos")
    t.confere(not pg.evaluate("ACHIEVEMENTS.find(a => a.hidden).hint"), "a oculta continua sem enigma")
    # nada do que é segredo dentro dos enigmas: nem a palavra, nem o nome da conquista ou do tema
    proibidos = pg.evaluate("""[...Object.keys(SECRETS), ...ACHIEVEMENTS.filter(a => a.secret).map(a => a.name),
      ...SKINS.filter(s => s.secret).map(s => s.name)].map(normalizeWord)""")
    for aid, _, dica in secretas:
        limpa = pg.evaluate("t => normalizeWord(t)", dica)
        vazou = [p for p in proibidos if p in limpa]
        t.confere(not vazou, f"{aid}: o enigma não entrega {vazou}")
    pg.evaluate("setMode('classic'); showStats('conquistas')")
    pg.wait_for_timeout(200)
    linhas = pg.locator("#md #pn-ainda details.ach-enigma")
    t.igual(linhas.count(), len(secretas), "um enigma no lugar de cada ???")
    texto = t.texto_modal(pg)
    t.confere(not [n for _, n, _ in secretas if n in texto], "nenhum nome secreto à vista antes")
    primeiro = secretas[0][2].split("\n")[0]
    t.confere(primeiro not in texto, "fechado, o enigma não aparece")
    resumo = linhas.first.locator("summary")
    t.confere("toque para ver o enigma" in resumo.inner_text(), "a linha diz que abre o enigma")
    resumo.focus()
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(150)
    t.confere(linhas.first.evaluate("d => d.open"), "Enter no teclado abre o enigma")
    t.confere(primeiro in t.texto_modal(pg), "aberto, o enigma aparece")
    t.confere(pg.evaluate("(() => { const md = document.getElementById('md'); return md.scrollWidth <= md.clientWidth + 1; })()"),
              "o enigma aberto cabe na largura")
    pg.screenshot(path="/tmp/enigma-390x844.png")
    resumo.click()
    t.confere(not linhas.first.evaluate("d => d.open"), "um toque fecha de novo")
    # descobre um segredo: a linha ganha o nome e guarda o enigma com "Resolvido!"
    pg.evaluate("closeModal()")
    pg.keyboard.type("CA" + "OS")
    pg.wait_for_timeout(300)
    pg.evaluate("closeModal(); showStats('conquistas')")
    pg.wait_for_timeout(200)
    caos = [s for s in secretas if s[0] == "s-caos"][0]
    feito = pg.locator("#md #pn-conquistadas details.ach-resolvida")
    t.igual(feito.count(), 1, "a descoberta vai para Conquistadas, ainda com o enigma")
    t.confere(caos[1] in feito.locator("summary").inner_text(), "com o nome da conquista")
    feito.locator("summary").click()
    aberto = feito.locator(".ach-enigma-tx").inner_text()
    t.confere(aberto.startswith("Resolvido!") and caos[2].split("\n")[0] in aberto, f"Resolvido! com o enigma guardado: {aberto!r}")
    t.igual(pg.locator("#md #pn-ainda details.ach-enigma").count(), len(secretas) - 1, "um ??? a menos")


def teste_animacoes_de_entrada_e_erro(t):
    """Nova partida, troca de letras e palavra inválida animam; com Reduzir animações, nada anima."""
    pg = t.pagina()
    # na mesma chamada: no modo rápido a onda acaba logo, e um timer entre duas chamadas já tirava a classe
    t.confere(pg.evaluate("setMode('classic'); newGame('classic'); document.querySelector('#board').classList.contains('intro-new')"),
              "nova partida entra numa onda")
    pg.wait_for_timeout(1000)
    t.confere(not pg.evaluate("document.querySelector('#board').className.includes('intro')"), "a animação termina sozinha")
    pg.evaluate("""window.__intros = []; new MutationObserver(() => __intros.push(document.querySelector('#board').className))
      .observe(document.querySelector('#board'), { attributes: true, attributeFilter: ['class'] })""")
    pg.click("#modes [data-tam]")
    pg.click("#tamMenu [data-tam-op='6']")   # duas etapas (chip e opção): confere pela classe que passou, não pela que sobrou
    t.confere(pg.evaluate("__intros.some(c => c.includes('intro-grow'))"), "mais letras: entram da esquerda")
    pg.wait_for_timeout(1000)
    # o balanço é curto (no modo rápido, quase nada): anota toda classe "bad" que aparecer, em vez de olhar depois
    pg.evaluate("""window.__ruins = []; new MutationObserver(ms => ms.forEach(m => m.target.classList.contains('bad')
        && __ruins.push(m.target.matches('#kb [data-k=Enter]') ? 'enter' : m.target.matches('#board .row.edit') ? 'linha' : 'outro')))
      .observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true })""")
    pg.keyboard.type("XQZWKA")
    pg.keyboard.press("Enter")
    pg.wait_for_function("__ruins.includes('linha') && __ruins.includes('enter')", timeout=5000)
    t.confere(pg.evaluate("__ruins.includes('linha')"), "palavra inválida: a linha fica vermelha e balança")
    t.confere(pg.evaluate("__ruins.includes('enter')"), "a tecla de enviar também balança")
    pg.evaluate("a11y.motion = true; applyAccessibility(); newGame('classic')")
    t.confere(not pg.evaluate("document.querySelector('#board').className.includes('intro')"), "Reduzir animações: sem animação de entrada")


def teste_tema_da_epoca_liga_sozinho(t):
    """No Natal o tema liga para todos; quem escolhe outro fica com a escolha; passada a data, volta o de antes."""
    natal = t.contexto(data="2026-12-24T10:00:00-03:00", armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:skin',JSON.stringify('classico'));"))
    pg = t.pagina(natal)
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "natal", "no Natal o tema liga sozinho")
    pg.wait_for_selector(".decor-natal .flake", state="attached")
    t.confere(pg.evaluate("document.querySelectorAll('.decor-natal').length") == 1, "com o cenário de neve")
    pg.evaluate("closeModal(); showThemes()")
    t.confere("liberado para todos" in t.texto_modal(pg), "Temas explica o tema da época")
    pg.click("#md [data-look-skin='classico']")
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "classico", "escolheu outro: respeita")
    pg.reload()
    pg.wait_for_timeout(1500)
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "classico", "e continua com a escolha depois de recarregar")

    virada = t.contexto(data="2027-01-01T10:00:00-03:00", armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:skin',JSON.stringify('classico'));"))
    pg2 = t.pagina(virada)
    t.igual(pg2.evaluate("seasonalSkin().key"), "anonovo-2026", "1º de janeiro ainda é a festa de Ano Novo de 2026")
    t.igual(pg2.evaluate("document.documentElement.dataset.skin"), "anonovo", "na virada, o tema de Ano Novo")

    depois = t.contexto(data="2027-01-05T10:00:00-03:00", armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:skin',JSON.stringify('classico'));"))
    pg3 = t.pagina(depois)
    t.igual(pg3.evaluate("document.documentElement.dataset.skin"), "classico", "passada a data, volta o tema de antes")
    t.confere(not pg3.evaluate("lookAvailable('natal')"), "sem a insígnia, o tema da festa volta a ser trancado")
