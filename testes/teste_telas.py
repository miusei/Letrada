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
