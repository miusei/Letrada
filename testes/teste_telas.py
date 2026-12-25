"""O tabuleiro cabe na tela em celulares, tablets e PC, sem invadir o teclado."""

TELAS = [(360, 640), (390, 844), (768, 1024), (1280, 800), (1920, 1080)]


def teste_layout_em_todas_as_telas(t):
    """Clássico, Dupla e Quadra em cada tamanho de tela (uma página por tamanho)."""
    armazenamento = ("localStorage.setItem('palpite:seen','true');"
                     "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));")
    for largura, altura in TELAS:
        pg = t.pagina(largura=largura, altura=altura, armazenamento=armazenamento)
        for modo in ("classic", "dupla", "quadra"):
            pg.evaluate(f"setMode('{modo}')")
            pg.wait_for_timeout(200)
            t.palpitar(pg, t.outra_palavra(pg), esperar=1800)
            problema = pg.evaluate("""(() => {
              const board = $('#board').getBoundingClientRect(), kb = $('#kb').getBoundingClientRect();
              if (board.bottom > kb.top + 2) return 'o tabuleiro invade o teclado';
              if (document.documentElement.scrollWidth > innerWidth + 1) return 'a página tem rolagem para o lado';
              if (parseFloat(getComputedStyle($('#board')).getPropertyValue('--t')) < 9) return 'casas pequenas demais';
              return '';
            })()""")
            t.confere(not problema, f"{modo} em {largura}×{altura}: {problema}")
        pg.close()


def teste_configuracoes_em_lista_unica(t):
    """Configurações sem abas: seções Jogo, Visual, Acessibilidade, Conta, Dados e Sobre, com atalhos; todas
    as opções continuam (as da conta moram em Amigos e conta: aqui fica só a linha); mudar uma opção não
    tira a lista do lugar; textos do glossário."""
    pg = t.pagina()
    t.menu(pg, "Configurações")
    t.igual(pg.locator("#md [role=tab]").count(), 0, "sem abas")
    secoes = ["Jogo", "Visual", "Acessibilidade", "Conta", "Dados", "Sobre"]
    t.igual(pg.locator("#md .pn-atalho").all_inner_texts(), secoes, "atalhos")
    t.igual([s.strip().lower() for s in pg.locator("#md .pn-rotulo").all_inner_texts()], [s.lower() for s in secoes], "seções na ordem")
    opcoes = ["[data-sw=hard]", "[data-sw=vib]", "[data-sw=cb]", "[data-sw=sym]", "[data-sw=textLg]", "[data-sw=motion]",
              "[data-sw=extra]", "[data-set=theme][data-v=auto]", "[data-set=theme][data-v=light]", "[data-set=theme][data-v=dark]",
              "[data-appearance]", "[data-backup]", "[data-reset]", "a[href='privacidade.html']", ".pn-det summary"]
    condicionais = {"[data-reminder]": "reminderSupported()", "[data-news]": "!!latestNews()", "[data-feedback]": "serverEnabled()",
                    "[data-account-open]": "serverEnabled()",
                    "[data-donate]": "hasDonationMethods()"}
    faltando = [o for o in opcoes if pg.locator(f"#md {o}").count() != 1]
    faltando += [o for o, cond in condicionais.items() if pg.evaluate(cond) and pg.locator(f"#md {o}").count() != 1]
    t.igual(faltando, [], "opções que sumiram")
    t.confere(pg.evaluate("serverEnabled()") and pg.evaluate("!!latestNews()"), "no teste há servidor e novidades (as linhas aparecem)")
    texto = t.texto_modal(pg)
    t.confere("jogando sozinho ou em dupla" in texto and "solo e coop" not in texto, "glossário: jogando sozinho ou em dupla")
    soltos = pg.evaluate("""[...document.querySelectorAll('#md .pn *')].filter(e => !e.children.length && /·\\s*$/.test(e.textContent)).map(e => e.textContent)""")
    t.igual(soltos, [], "nada de · solto no fim")
    if pg.evaluate("hasDonationMethods()"):
        apoio = pg.inner_text("#md [data-donate]")
        t.confere(apoio.startswith("Apoiar pelo "), f"Pix numa frase clara: {apoio!r}")
    cores = pg.evaluate("""(() => { const a = document.querySelector('#md a[href="privacidade.html"]'), i = document.createElement('i');
      i.style.color = 'var(--ink)'; document.body.append(i); const r = [getComputedStyle(a).color, getComputedStyle(i).color]; i.remove(); return r; })()""")
    t.igual(cores[0], cores[1], "Privacidade na cor do tema, não no azul do navegador")
    # mudar uma opção: fica tudo no lugar (rolagem, foco e o atalho marcado)
    pg.click("#md [data-panel-go=acesso]")
    pg.wait_for_function("Math.abs(document.getElementById('pn-acesso').getBoundingClientRect().top - document.querySelector('#md .pn-corpo').getBoundingClientRect().top) < 30")
    antes = pg.evaluate("document.querySelector('#md .pn-corpo').scrollTop")
    pg.click("#md [data-sw=sym]")
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("a11y.sym") and pg.get_attribute("#md [data-sw=sym]", "aria-checked") == "true", "Símbolos ligado")
    t.igual(pg.evaluate("document.querySelector('#md .pn-corpo').scrollTop"), antes, "mudar uma opção não tira a lista do lugar")
    t.igual(pg.evaluate("document.activeElement.dataset.sw"), "sym", "o foco fica no interruptor")
    pg.click("#md [data-sw=textLg]")
    t.confere(pg.evaluate("a11y.text === 'lg' && document.documentElement.dataset.text === 'lg'"), "Texto grande liga")
    pg.click("#md [data-sw=textLg]")
    t.confere(pg.evaluate("a11y.text === 'normal' && !document.documentElement.dataset.text"), "Texto grande desliga")
    pg.click("#md [data-sw=cb]")
    t.confere(pg.evaluate("a11y.cb === true && document.documentElement.dataset.cb === '1'"), "Alto contraste liga")
    pg.click("#md [data-set=theme][data-v=dark]")
    # a troca de tema passa pela View Transition: o navegador só muda a página num quadro seguinte
    pg.wait_for_function("document.documentElement.dataset.mode === 'dark'", timeout=8000)
    t.igual(pg.evaluate("document.documentElement.dataset.mode"), "dark", "tema escuro")
    descricao = pg.evaluate("(() => { const s = document.querySelector('#md [data-sw=extra]'); return document.getElementById(s.getAttribute('aria-describedby')).textContent; })()")
    t.confere("sozinho ou em dupla" in descricao, "a linha de apoio descreve o interruptor")


def teste_configuracoes_abrem_na_secao_pedida(t):
    """showSettings('dados'), ('sobre'), ('acesso'), ('conta') e ('geral') abrem rolando até a seção (atalhos antigos)."""
    pg = t.pagina()
    for pedido, secao in (("dados", "dados"), ("sobre", "sobre"), ("acesso", "acesso"), ("conta", "conta"), ("geral", "conta"), ("amigos", "conta"), ("jogo", "jogo")):
        pg.evaluate(f"closeModal(); showSettings('{pedido}')")
        pg.wait_for_timeout(200)
        alto = pg.evaluate(f"""(() => {{ const a = document.querySelector('#md .pn-corpo'), s = document.getElementById('pn-{secao}');
          const d = s.getBoundingClientRect().top - a.getBoundingClientRect().top;
          return [Math.round(d), a.scrollTop + a.clientHeight >= a.scrollHeight - 2, s.getBoundingClientRect().top < a.getBoundingClientRect().bottom]; }})()""")
        t.confere(abs(alto[0]) <= 30 or (alto[1] and alto[2]), f"showSettings('{pedido}') rola até {secao}: {alto}")
        t.igual(pg.evaluate("document.querySelector('#md [aria-current=true]').dataset.panelGo"), secao, f"atalho de {secao} marcado")
    pg.evaluate("closeModal(); showSettings()")
    t.igual(pg.evaluate("document.querySelector('#md .pn-corpo').scrollTop"), 0, "sem seção, abre no alto")


def teste_configuracoes_cabem_no_celular_e_no_computador(t):
    """360×640 e 1366×768 (e texto grande no 360): o painel cabe na tela, nada passa para o lado, o cabeçalho
    não come a lista e cada linha tem 56 px ou mais; no computador, centrado e estreito."""
    for largura, altura, grande in ((360, 640, False), (360, 640, True), (1366, 768, False)):
        pg = t.pagina(largura=largura, altura=altura)
        if grande:
            pg.evaluate("a11y.text = 'lg'; applyAccessibility()")
        t.menu(pg, "Configurações")
        m = pg.evaluate("""(() => { const md = document.getElementById('md').getBoundingClientRect(), topo = document.querySelector('#md .pn-topo').getBoundingClientRect();
          const corpo = document.querySelector('#md .pn-corpo');
          const baixas = [...document.querySelectorAll('#md .pn-linha')].filter(l => l.getBoundingClientRect().height < 55.5 && l.getClientRects().length).length;
          return { dentro: md.left >= 0 && md.right <= innerWidth && md.top >= 0 && md.bottom <= innerHeight + 1, largura: md.width,
            centro: Math.round(md.left + md.width / 2 - innerWidth / 2), topo: topo.height / md.height,
            lado: corpo.scrollWidth > corpo.clientWidth + 1 || document.getElementById('md').scrollWidth > md.width + 1, baixas }; })()""")
        nome = f"{largura}×{altura}{' com texto grande' if grande else ''}"
        t.confere(m["dentro"], f"{nome}: o painel cabe na tela ({m})")
        t.confere(not m["lado"], f"{nome}: nada passa para o lado")
        t.confere(m["topo"] < 0.35, f"{nome}: cabeçalho com {m['topo']:.0%} da altura")
        t.igual(m["baixas"], 0, f"{nome}: linhas com menos de 56 px")
        if largura > 1000:
            t.confere(m["largura"] <= 560 and abs(m["centro"]) <= 2, f"{nome}: centrado e estreito ({m})")
        pg.close()


def teste_coluna_lateral_no_computador(t):
    """Nome do modo inteiro, chip de tamanho dentro da coluna e etiquetas das dicas longe do painel."""
    pg = t.pagina(t.contexto(largura=1280, altura=800))
    for modo in ("places", "food", "dupla"):
        pg.evaluate(f"setMode('{modo}')")
        pg.wait_for_timeout(300)
        cabe = pg.evaluate("(() => { const e = document.querySelector('#modes .modo-nome'); return e.scrollWidth <= e.clientWidth; })()")
        t.confere(cabe, f"nome de {modo} inteiro")
        dentro = pg.evaluate("document.querySelector('#modes [data-tam]').getBoundingClientRect().right <= document.querySelector('.modes').getBoundingClientRect().right + 1")
        t.confere(dentro, f"seletor de tamanho dentro da coluna em {modo}")
    for altura in (800, 700, 640):
        pg.set_viewport_size({"width": 1280, "height": altura})
        pg.evaluate("setMode('places'); newGame('places')")
        pg.wait_for_timeout(300)
        pg.click("#hCtx")
        pg.click("#hLetter")
        pg.wait_for_timeout(300)
        folga = pg.evaluate("""(() => { const fim = Math.max(...[...document.querySelectorAll('#log span')].map(e => e.getBoundingClientRect().bottom));
          const tips = document.querySelector('.tips'); if (getComputedStyle(tips).display === 'none') return 99;
          const log = document.getElementById('log').getBoundingClientRect(), painel = tips.getBoundingClientRect();
          if (painel.left >= log.right || painel.right <= log.left) return 99;   // computador largo: o painel é outra coluna
          return painel.top - fim; })()""")
        t.confere(folga >= 8, f"altura {altura}: etiquetas longe da linha do painel (folga {folga:.0f}px)")


# ---------- gaveta de modos, menu ☰ e Novidades curtas ----------

def teste_gaveta_de_modos_em_grupos(t):
    """A gaveta (showModesSheet) substitui "Outros modos": grupos Todo dia, À vontade e Com amigos,
    cartões com ícone, nome e explicação, o modo atual marcado, foco preso, Esc fecha e o foco volta."""
    pg = t.pagina()
    pg.click("#modes [data-more]")
    pg.wait_for_function("isModalOpen()")
    t.confere(pg.evaluate("document.getElementById('ov').classList.contains('ov-gaveta')"), "abre como gaveta")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md .gv-sec')].map(h => h.textContent)"),
            ["Todo dia", "À vontade", "Com amigos"], "os três grupos")
    t.igual(pg.get_attribute("#md", "aria-labelledby"), pg.evaluate("document.querySelector('#md h2').id"), "nome acessível")
    nomes = pg.evaluate("[...document.querySelectorAll('#md .gv-card b')].map(b => b.textContent)")
    t.igual(nomes, ["Palavra do dia", "Clássico", "Frase", "Speedrun", "Dupla e Quadra", "Comidas", "Lugares",
                    "Jogar junto", "Versus", "Torneios"], "cartões na ordem do desenho")
    t.confere(pg.evaluate("[...document.querySelectorAll('#md .gv-card')].every(c => c.querySelector('svg') && c.querySelector('small').textContent.trim())"),
              "todo cartão tem ícone e uma linha de explicação")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md [aria-current]')].map(c => c.querySelector('b').textContent)"),
            ["Clássico"], "o modo atual marcado")
    t.confere("Jogando" in pg.inner_text("#md [aria-current]"), "com a marca Jogando")
    t.confere(pg.locator("#md .gv-card", has_text="Nomes").count() == 0, "o tema trancado fica fora")
    t.confere(pg.evaluate("[...document.querySelectorAll('#md .gv-card')].every(c => c.getBoundingClientRect().height >= 44)"), "alvos grandes")
    # foco preso: o Tab não sai da gaveta
    dentro = []
    for _ in range(14):
        pg.keyboard.press("Tab")
        dentro.append(pg.evaluate("document.getElementById('md').contains(document.activeElement)"))
    t.confere(all(dentro), "o Tab fica dentro da gaveta")
    pg.keyboard.press("Escape")
    t.confere(not pg.evaluate("isModalOpen()"), "Esc fecha")
    t.confere(pg.evaluate("document.activeElement.matches('#modes [data-more]')"), "o foco volta ao botão de modos")
    t.confere(not pg.evaluate("document.getElementById('ov').classList.contains('ov-gaveta')"), "a classe da gaveta sai")


def teste_gaveta_escolhe_modo_e_leva_os_submenus(t):
    """Escolher um cartão troca o modo; Dupla e Quadra, Jogar junto e Versus abrem os submenus na
    própria gaveta (com o Deathmatch explicado) e o voltar retorna a ela; o atual só fecha."""
    pg = t.pagina()
    pg.evaluate("showModesSheet()")
    pg.click("#md [data-pick=frase]")
    pg.wait_for_function("!isModalOpen()")
    t.igual(pg.evaluate("game.mode"), "frase", "o cartão Frase abre o Modo Frase")
    pg.evaluate("showModesSheet()")
    t.igual(pg.evaluate("document.querySelector('#md [aria-current] b').textContent"), "Frase", "agora a Frase está marcada")
    pg.click("#md [aria-current]")
    t.confere(not pg.evaluate("isModalOpen()") and pg.evaluate("game.mode") == "frase", "tocar no modo atual só fecha")
    pg.evaluate("showModesSheet()")
    pg.click("#md [data-view=multi]")
    t.confere(pg.evaluate("document.getElementById('ov').classList.contains('ov-gaveta')"), "o submenu abre na gaveta")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md [data-pick]')].map(b => b.dataset.pick)"), ["dupla", "quadra"], "Dupla e Quadra")
    pg.click("#md [data-view=root]")
    t.confere("Modos de jogo" in t.texto_modal(pg), "voltar retorna à gaveta")
    pg.click("#md [data-view=versus]")
    t.confere("Deathmatch: cada um tem um banco de tempo" in t.texto_modal(pg), "a linha de apoio do Deathmatch")
    t.confere(pg.locator("#md [data-view=online-versus]").count() == 1 and pg.locator("#md [data-view=local-versus]").count() == 1,
              "neste aparelho e em aparelhos diferentes")
    pg.click("#md [data-view=root]")
    pg.click("#md [data-tour-list]")
    t.confere("Torneios" in t.texto_modal(pg), "Torneios abre a lista")
    pg.click("#md [data-panel-back]")
    t.confere("Modos de jogo" in t.texto_modal(pg), "o voltar dos torneios também volta à gaveta")
    pg.click("#md [data-pick=daily]")
    pg.wait_for_function("!isModalOpen()")
    t.igual(pg.evaluate("game.mode"), "daily", "a Palavra do dia em destaque abre a Palavra do dia")


def teste_gaveta_no_celular_e_no_computador(t):
    """No celular, a gaveta encosta embaixo, na largura toda; no computador, fica centrada."""
    pg = t.pagina()
    pg.evaluate("showModesSheet()")
    pg.wait_for_timeout(300)
    r = pg.evaluate("(() => { const b = document.getElementById('md').getBoundingClientRect(); return [b.left, b.right, b.bottom]; })()")
    t.igual([round(x) for x in r], [0, 390, 844], "celular: de borda a borda, encostada embaixo")
    pg.set_viewport_size({"width": 1366, "height": 768})
    pg.wait_for_timeout(200)
    r = pg.evaluate("(() => { const b = document.getElementById('md').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width]; })()")
    t.confere(abs(r[0] - 683) < 2 and abs(r[1] - 384) < 4 and r[2] <= 520, f"computador: centrada e estreita: {r}")


def teste_menu_do_cabecalho(t):
    """showMoreMenu: painel com papel de menu, os itens do desenho, setas, Esc e o foco de volta."""
    pg = t.pagina()
    t.palpitar(pg, t.resposta(pg), esperar=3800)        # uma vitória: já há uma próxima conquista
    pg.evaluate("closeModal(); store.set('newsSeen', '2000-01-01'); renderNewsButton()")
    t.confere(pg.is_visible("#bMenu .dot"), "bolinha no ☰ com novidade não vista")
    t.igual(pg.get_attribute("#bMenu", "aria-haspopup"), "menu", "o ☰ anuncia um menu")
    pg.click("#bMenu")                                   # o ☰ abre o menu de verdade
    pg.wait_for_function("isModalOpen()")
    t.igual(pg.get_attribute("#md .mais", "role"), "menu", "papel de menu")
    itens = pg.evaluate("[...document.querySelectorAll('#md [role=menuitem] b')].map(b => b.textContent)")
    t.igual(itens, ["Nova partida", "Novidades", "Como jogar", "Fale com a gente", "Conquistas", "Aparência", "Amigos e conta",
                    "Configurações", "Apoiar o Letrada"], "itens na ordem do desenho")
    t.igual(pg.inner_text("#md [data-mais=talk] small"), "Sugestão ou erro", "Fale com a gente com a linha de apoio")
    t.igual(pg.locator("#md [data-mais=talk] .mais-dot").count(), 0, "sem resposta nova, sem bolinha")
    t.confere(pg.locator("#md [data-mais=news] .mais-dot").count() == 1, "bolinha na novidade não vista")
    t.confere(pg.inner_text("#md [data-mais=news] small") == pg.evaluate("latestNews().titulo"), "uma linha do que há de novo")
    t.confere(pg.inner_text("#md [data-mais=ach] small").startswith("Próxima:"), "Conquistas com a próxima")
    t.confere(pg.evaluate("document.activeElement.dataset.mais"), "new")
    pg.keyboard.press("ArrowDown")
    t.igual(pg.evaluate("document.activeElement.dataset.mais"), "news", "↓ vai ao próximo")
    pg.keyboard.press("ArrowUp")
    pg.keyboard.press("ArrowUp")
    t.igual(pg.evaluate("document.activeElement.dataset.mais"), "support", "↑ no primeiro dá a volta")
    pg.keyboard.press("Home")
    t.igual(pg.evaluate("document.activeElement.dataset.mais"), "new", "Home volta ao primeiro")
    pos = pg.evaluate("(() => { const m = document.getElementById('md').getBoundingClientRect(), b = document.getElementById('bMenu').getBoundingClientRect(); return [m.top >= b.bottom, Math.abs(m.right - b.right) < 2]; })()")
    t.igual(pos, [True, True], "o painel abre sob o botão que o abriu")
    t.confere(pg.evaluate("[...document.querySelectorAll('#md [role=menuitem]')].every(i => i.getBoundingClientRect().height >= 44)"), "alvos de 44 px")
    pg.keyboard.press("Escape")
    t.confere(not pg.evaluate("isModalOpen()"), "Esc fecha")
    t.igual(pg.evaluate("document.activeElement.id"), "bMenu", "o foco volta ao ☰")
    # um item abre a janela dele
    pg.click("#bMenu")
    pg.keyboard.press("ArrowDown")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(300)
    t.confere("Novidades" in t.texto_modal(pg) and not pg.evaluate("document.getElementById('ov').classList.contains('ov-menu')"),
              "Novidades abre a janela de novidades")
    pg.evaluate("closeModal(); showMoreMenu()")
    pg.click("#md [data-mais=help]")
    t.confere("Como jogar" in t.texto_modal(pg), "Como jogar")
    # Fale com a gente: abre a Sugestão ou erro; resposta não lida põe a bolinha, e lê-la tira
    pg.evaluate("""closeModal(); store.set('fbReplies', [{ id: 7, tipo: 'erro', texto: 'Travou', resposta: 'Arrumado',
      criado: '2026-12-10T12:00:00Z', respondida_em: '2026-12-11T12:00:00Z' }]); showMoreMenu()""")
    t.igual(pg.locator("#md [data-mais=talk] .mais-dot").count(), 1, "bolinha com resposta não lida")
    pg.click("#md [data-mais=talk]")
    t.confere("Sugestão ou erro" in t.texto_modal(pg) and pg.locator("#md #fbText").count() == 1, "abre a janela de sugestão ou erro")
    pg.click("#md [data-fb-replies]")
    t.confere("Arrumado" in t.texto_modal(pg), "a resposta abre dali")
    pg.click("#md [data-panel-back]")
    t.confere(pg.locator("#md #fbText").count() == 1, "o voltar das respostas volta à sugestão")
    pg.evaluate("closeModal(); showMoreMenu()")
    t.igual(pg.locator("#md [data-mais=talk] .mais-dot").count(), 0, "lida, a bolinha sai")
    pg.evaluate("closeModal(); showMoreMenu()")
    pg.mouse.click(20, 800)
    t.confere(not pg.evaluate("isModalOpen()"), "tocar fora fecha")


def teste_novidades_curtas(t):
    """Novidades: as 3 mais recentes abertas e o resto em "Ver anteriores", por mês (mês recolhível);
    a não vista fica destacada no topo. Avisos demais também recolhem."""
    pg = t.pagina()
    pg.evaluate("store.set('newsSeen', NOVIDADES[1].data); showNews('novidades')")
    pg.wait_for_timeout(200)
    abertas = pg.evaluate("[...document.querySelectorAll('#md .stab-body > .news, #md > .news')].length")
    t.igual(abertas, 3, "três abertas")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md .news.nova')].map(n => n.querySelector('b').textContent)"),
            [pg.evaluate("NOVIDADES[0].titulo")], "só a não vista destacada, no topo")
    total = pg.evaluate("NOVIDADES.length")
    t.confere(f"Ver anteriores ({total - 3})" == pg.evaluate("document.querySelector('#md .news-old summary').textContent.replace(/\\s+/g, ' ').trim()"), "o resto recolhido, com a conta")
    t.confere(not pg.evaluate("document.querySelector('#md .news-old').open"), "Ver anteriores fechado")
    t.confere(not pg.is_visible("#md .news-old .news"), "as anteriores não aparecem")
    meses = pg.evaluate("[...document.querySelectorAll('#md .news-mes > summary')].map(s => s.firstChild.textContent.trim())")
    t.confere(len(meses) >= 1 and all(" de 20" in m for m in meses), f"agrupadas por mês: {meses}")
    pg.click("#md .news-old summary")
    t.confere(pg.is_visible("#md .news-mes .news"), "abrir mostra o mês mais recente")
    pg.click("#md .news-mes summary")
    t.confere(not pg.evaluate("document.querySelector('#md .news-mes').open"), "o mês recolhe")
    t.igual(pg.evaluate("store.get('newsSeen')"), pg.evaluate("NOVIDADES[0].data"), "abrir marca como vista")
    # quem não viu várias: todas as não vistas ficam abertas no topo
    pg.evaluate("closeModal(); store.set('newsSeen', NOVIDADES[4].data); showNews('novidades')")
    t.igual(pg.locator("#md .news.nova").count(), 4, "as 4 não vistas destacadas")
    t.confere(pg.locator("#md .news-old .news.nova").count() == 0, "nenhuma não vista recolhida")
    # quadro de avisos com muitos avisos: 3 abertos, o resto em "Ver outros avisos"
    pg.evaluate("""closeModal(); activeAnnouncements = [1, 2, 3, 4, 5].map(i => ({ id: 'av' + i, titulo: 'Aviso ' + i, texto: 'Texto',
      fim: '2026-12-31T00:00:00Z' })); ['av1', 'av2', 'av3', 'av4', 'av5'].forEach(markAnnouncementSeen); showNews('avisos')""")
    t.igual(pg.locator("#md .stab-body > .ann-card").count(), 3, "três avisos abertos")
    t.confere("Ver outros avisos (2)" == pg.evaluate("document.querySelector('#md .news-old summary').textContent.replace(/\\s+/g, ' ').trim()"), "o resto recolhido")
