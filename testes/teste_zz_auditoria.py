from teste_servidor import entrar

TELAS = [
    ("01-jogo", ""),
    ("02-como-jogar", "showHelp()"),
    ("03-como-jogar-tudo", "showHelp(true)"),
    ("04-estat-numeros", "showStats('numeros')"),
    ("05-estat-colecao", "showStats('colecao')"),
    ("06-estat-conquistas", "showStats('conquistas')"),
    ("07-config-geral", "showSettings('geral')"),
    ("08-config-acesso", "showSettings('acesso')"),
    ("09-config-dados", "showSettings('dados')"),
    ("10-config-sobre", "showSettings('sobre')"),
    ("11-aparencia", "showAppearance()"),
    ("11b-temas", "showThemes()"),
    ("12-modos", "showModesMenu()"),
    ("13-novidades", "showNews()"),
    ("14-apoio", "showDonation()"),
    ("15-sugestao", "showFeedback()"),
    ("16-online-versus", "showOnlineSetup('versus')"),
    ("17-torneios", "showTournaments()"),
]

def foto(pg, nome, js, pasta):
    pg.evaluate("closeModal()")
    pg.wait_for_timeout(250)
    if js:
        pg.evaluate(js)
    pg.wait_for_timeout(700)
    pg.screenshot(path=f"{pasta}/{nome}.png")

def teste_auditoria(t):
    for esquema in ("light", "dark"):
        ctx = t.contexto(largura=390, altura=800, color_scheme=esquema)
        pg = t.pagina(ctx)
        entrar(t, pg)
        for nome, js in TELAS:
            foto(pg, nome, js, f"/tmp/aud/{esquema}")
        # partida: com palpites, vitória e derrota
        pg.evaluate("closeModal(); setMode('classic'); newGame('classic')")
        pg.wait_for_timeout(800)
        t.palpitar(pg, t.outra_palavra(pg), esperar=2200)
        t.palpitar(pg, t.outra_palavra(pg), esperar=2200)
        pg.screenshot(path=f"/tmp/aud/{esquema}/18-partida.png")
        t.palpitar(pg, t.resposta(pg), esperar=3800)
        pg.screenshot(path=f"/tmp/aud/{esquema}/19-vitoria.png")
        pg.evaluate("closeModal(); newGame('classic')")
        pg.wait_for_timeout(800)
        for _ in range(6):
            t.palpitar(pg, t.outra_palavra(pg), esperar=1800)
        pg.wait_for_timeout(2500)
        pg.screenshot(path=f"/tmp/aud/{esquema}/20-derrota.png")
    ctx = t.contexto(largura=1280, altura=800)
    pg = t.pagina(ctx)
    entrar(t, pg)
    for nome, js in [("01-jogo", ""), ("04-estat-numeros", "showStats('numeros')"), ("11-aparencia", "showAppearance()"), ("07-config-geral", "showSettings('geral')")]:
        foto(pg, nome, js, "/tmp/aud/pc")
