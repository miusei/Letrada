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
    pg.click("#bSet")
    t.confere("Tema" in t.texto_modal(pg) and "Cores das letras" not in t.texto_modal(pg), "abre na aba Geral")
    pg.click("[data-stab=acesso]")
    t.confere("Cores das letras" in t.texto_modal(pg) and "Tema" not in t.texto_modal(pg), "aba Acessibilidade")
    pg.click("[data-sw=sym]")
    t.confere(pg.get_attribute("[data-stab=acesso]", "aria-selected") == "true", "mudar uma opção não troca de aba")
    pg.click("[data-stab=sobre]")
    pg.click("#md .x")
    pg.wait_for_timeout(300)
    pg.click("#bSet")
    t.confere(pg.get_attribute("[data-stab=sobre]", "aria-selected") == "true", "reabre na última aba usada")


def teste_coluna_lateral_no_computador(t):
    """Abas inteiras, seletor de tamanho dentro da coluna e etiquetas das dicas longe do painel."""
    pg = t.pagina(t.contexto(largura=1280, altura=800))
    for modo in ("places", "food", "dupla"):
        pg.evaluate(f"setMode('{modo}')")
        pg.wait_for_timeout(300)
        cabe = pg.evaluate("(() => { const e = document.querySelector('.chip.more span'); return e.scrollWidth <= e.clientWidth; })()")
        t.confere(cabe, f"aba de {modo} inteira")
        dentro = pg.evaluate("document.querySelector('.lens').getBoundingClientRect().right <= document.querySelector('.modes').getBoundingClientRect().right + 1")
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
