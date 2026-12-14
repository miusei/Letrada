"""O tabuleiro cabe na tela em celulares, tablets e PC, sem invadir o teclado."""

TELAS = [(360, 640), (390, 844), (768, 1024), (1280, 800), (1920, 1080)]


def conferir_layout(t, modo):
    for largura, altura in TELAS:
        armazenamento = ("localStorage.setItem('palpite:seen','true');"
                         "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
                         f"localStorage.setItem('palpite:mode',JSON.stringify('{modo}'));")
        pg = t.pagina(largura=largura, altura=altura, armazenamento=armazenamento)
        t.palpitar(pg, t.outra_palavra(pg))
        problema = pg.evaluate("""(() => {
          const board = $('#board').getBoundingClientRect(), kb = $('#kb').getBoundingClientRect();
          if (board.bottom > kb.top + 2) return 'o tabuleiro invade o teclado';
          if (document.documentElement.scrollWidth > innerWidth + 1) return 'a página tem rolagem para o lado';
          if (parseFloat(getComputedStyle($('#board')).getPropertyValue('--t')) < 9) return 'casas pequenas demais';
          return '';
        })()""")
        t.confere(not problema, f"{modo} em {largura}×{altura}: {problema}")
        pg.close()


def teste_classico(t):
    conferir_layout(t, "classic")


def teste_dupla(t):
    conferir_layout(t, "dupla")


def teste_quadra(t):
    conferir_layout(t, "quadra")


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


def teste_abas_no_computador_sem_corte(t):
    pg = t.pagina(t.contexto(largura=1280, altura=800))
    for modo in ("places", "food", "dupla"):
        pg.evaluate(f"setMode('{modo}')")
        pg.wait_for_timeout(300)
        cabe = pg.evaluate("(() => { const e = document.querySelector('.chip.more span'); return e.scrollWidth <= e.clientWidth; })()")
        t.confere(cabe, f"aba de {modo} inteira")
        dentro = pg.evaluate("document.querySelector('.lens').getBoundingClientRect().right <= document.querySelector('.modes').getBoundingClientRect().right + 1")
        t.confere(dentro, f"seletor de tamanho dentro da coluna em {modo}")
