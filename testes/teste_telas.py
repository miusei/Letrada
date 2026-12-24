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


def teste_configuracoes_em_abas(t):
    pg = t.pagina()
    t.menu(pg, "Configurações")
    t.confere("Tema" in t.texto_modal(pg) and "Cores das letras" not in t.texto_modal(pg), "abre na aba Geral")
    pg.click("[data-stab=acesso]")
    t.confere("Cores das letras" in t.texto_modal(pg) and "Tema" not in t.texto_modal(pg), "aba Acessibilidade")
    pg.click("[data-sw=sym]")
    t.confere(pg.get_attribute("[data-stab=acesso]", "aria-selected") == "true", "mudar uma opção não troca de aba")
    pg.click("[data-stab=sobre]")
    pg.click("#md .x")
    pg.wait_for_timeout(300)
    t.menu(pg, "Configurações")
    t.confere(pg.get_attribute("[data-stab=sobre]", "aria-selected") == "true", "reabre na última aba usada")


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
    pg.click("#md [data-view=root]")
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
    t.igual(itens, ["Nova partida", "Novidades", "Como jogar", "Conquistas", "Aparência", "Amigos e conta", "Configurações",
                    "Apoiar o Letrada"], "itens na ordem do desenho")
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
