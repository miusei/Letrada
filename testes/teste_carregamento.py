"""O jogo abre antes de a lista de palavras chegar (internet lenta)."""


def _lenta(t, atraso=4.0, falha=False, **opcoes):
    """Atrasa (ou derruba) a chegada do palavras.json, como numa internet lenta."""
    ctx = t.contexto(**opcoes)
    ctx.add_init_script(f"""(() => {{
      const real = window.fetch.bind(window);
      window.fetch = (url, opts) => /palavras\\.json$/.test(String(url))
        ? new Promise((ok, erro) => setTimeout(() => {str(falha).lower()} ? erro(new TypeError('offline')) : real(url, opts).then(ok, erro), {int(atraso * 1000)}))
        : real(url, opts);
    }})();""")
    return ctx


def teste_tabuleiro_aparece_antes_da_lista(t):
    ctx = _lenta(t)
    pg = t.pagina(ctx, esperar=900, inicio=True)
    t.confere(pg.evaluate("document.querySelectorAll('#board .tile').length > 0 && !fullDictionary"),
              "o tabuleiro deveria aparecer antes de a lista chegar")
    t.igual(pg.evaluate("game.mode"), "daily", "abre na Palavra do dia mesmo com a lista a caminho")


def teste_enter_espera_a_lista_e_confere(t):
    ctx = _lenta(t)
    pg = t.pagina(ctx, esperar=900, inicio=True)
    pg.evaluate("setMode('classic')")
    pg.keyboard.type("CASAS")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.g.length"), 0, "antes da lista, o palpite espera")
    pg.wait_for_function("!!fullDictionary", timeout=15000)
    pg.wait_for_timeout(2800)
    t.igual(pg.evaluate("game.g.length"), 1, "com a lista, o palpite entra sozinho")
    t.confere(not pg.evaluate("game.fb"), "a palavra sorteada já é da lista completa")


def teste_sem_lista_a_palavra_do_dia_volta_ao_classico(t):
    ctx = _lenta(t, atraso=1.0, falha=True)
    pg = t.pagina(ctx, esperar=2500, inicio=True)
    t.igual(pg.evaluate("game.mode"), "classic", "sem a lista, a Palavra do dia não abre")
    t.confere("internet" in pg.inner_text("#toasts"), "deveria avisar")
