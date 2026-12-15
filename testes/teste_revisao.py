"""Pontos da revisão de 15/12: cada teste garante que um problema relatado não volta."""


def _versus(pg):
    pg.evaluate("closeModal(); leaveOnline(true); mode = 'versus'; game = null; startMatch({ type: 'local', names: ['Ana', 'Bia'], turn: 0 })")
    pg.wait_for_timeout(600)
    pg.evaluate("closeModal()")


def teste_apagar_estatisticas_pede_confirmacao(t):
    pg = t.pagina()
    pg.evaluate("store.set('stats', { classic: { played: 3, wins: 2, streak: 1, best: 1, dist: { 3: 2 } } })")
    pg.click("#bSet")
    pg.click("[data-stab=dados]")
    pg.click("[data-reset]")
    t.confere("Não dá para desfazer" in t.texto_modal(pg), "pede confirmação")
    t.igual(pg.evaluate("store.get('stats').classic.played"), 3, "nada some antes de confirmar")
    pg.click("[data-settings-back]")
    t.igual(pg.evaluate("store.get('stats').classic.played"), 3, "cancelar não apaga")
    pg.click("[data-reset]")
    pg.click("[data-reset-yes]")
    t.igual(pg.evaluate("JSON.stringify(store.get('stats'))"), "{}", "confirmar apaga")


def teste_placar_do_versus_no_computador(t):
    for altura in (800, 620):
        pg = t.pagina(t.contexto(largura=1280, altura=altura))
        _versus(pg)
        sb = pg.evaluate("(() => { const r = document.querySelector('#sb').getBoundingClientRect(); return [r.width, r.height]; })()")
        bar = pg.evaluate("(() => { const r = document.querySelector('#tbar').getBoundingClientRect(); return [r.width, r.height]; })()")
        side = pg.evaluate("document.querySelector('.bar').getBoundingClientRect().width")
        t.confere(sb[0] >= side - 4, f"placar ocupa a coluna toda ({altura}px de altura): {sb} de {side}")
        t.confere(bar[0] > 100 and bar[1] <= 8, f"barra de tempo deitada ({altura}px de altura): {bar}")


def teste_pontos_do_versus_so_depois_das_letras_virarem(t):
    pg = t.pagina()
    _versus(pg)
    resposta = t.resposta(pg)
    palpite = t.outra_palavra(pg, exceto=[resposta])
    for letra in palpite:
        pg.keyboard.press(letra)
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(150)
    t.confere("para Ana" not in pg.inner_text("#toasts"), "o aviso de pontos não sai antes da animação")


def teste_quadra_no_celular_usa_a_largura(t):
    pg = t.pagina()
    pg.evaluate("setMode('quadra')")
    pg.wait_for_timeout(500)
    largura = pg.evaluate("document.querySelector('#board').getBoundingClientRect().width")
    t.confere(largura > 390 * 0.8, f"os 4 tabuleiros ocupam a largura da tela: {largura}")
    t.confere("Quadra" in pg.inner_text("#modes"), "a aba de modo diz Quadra")


def teste_verbete_da_forma_de_base(t):
    pg = t.pagina()
    r = pg.evaluate("""(() => { meanings = { MAPA: { w: 'mapa', classe: 'substantivo', defs: ['Representação de um lugar'] } };
      const v = meaningOf({ n: 'MAPAS', w: 'mapas' }); return v && v.w + ':' + v.base; })()""")
    t.igual(r, "mapa:forma", "MAPAS usa o verbete de MAPA")
    t.confere("é uma forma de" in pg.evaluate("verbeteHtml({ n: 'MAPAS', w: 'mapas' })"), "a tela avisa que é a forma de base")
    t.igual(pg.evaluate("baseFormCandidates('ACUSA').includes('ACUSAR')"), True, "verbo conjugado volta ao infinitivo")


def teste_torneio_local_nomes_iguais_e_empate(t):
    pg = t.pagina()
    pg.evaluate("closeModal(); store.del('localTour'); startLocalTournament(['Ana', 'ana'])")
    t.igual(pg.evaluate("store.get('localTour', null)"), None, "nomes repetidos não começam o torneio")
    html = pg.evaluate("localStandingsHtml({ players: ['Ana', 'Bia', 'Caio'], scores: [12, 12, 6] })")
    t.confere(html.count(">1º<") == 2 and ">3º<" in html, "empate divide a posição (1º, 1º, 3º)")


def teste_personalizar_interruptor_e_tentativas(t):
    pg = t.pagina()
    pg.evaluate("closeModal(); setMode('classic'); showSoloRules()")
    t.confere("Desligado" in t.texto_modal(pg), "desligado diz desligado")
    pg.click("#md [data-sw=custom]")
    texto = t.texto_modal(pg)
    t.confere("Ligado" in texto and "Desligado" not in texto, "ligado diz ligado")
    t.igual(pg.evaluate("document.querySelector('#md [data-step=att][data-d=\"-1\"]').disabled"), True, "no Auto, o − fica desativado")
    t.confere("Toque em + para escolher de 3 a 10" in texto, "explica o salto do Auto para 3")


def teste_acabamento(t):
    pg = t.pagina()
    pg.evaluate("closeModal(); showAppearance()")
    texto = t.texto_modal(pg)
    t.confere("Dourado" in texto and "Equipe" not in texto and "Realeza" not in texto, "visuais da equipe e do dono não aparecem para todos")
    pg.evaluate("showHelp()")
    texto = t.texto_modal(pg)
    t.confere("Torneios" in texto and "Temas" in texto and "Insígnias" in texto, "Como jogar explica torneios, temas e insígnias")
    pg.evaluate("closeModal()")
    t.confere("outras plataformas" not in pg.evaluate("donationSummary()"), "o Sobre só cita o que está configurado")
    _versus(pg)
    t.palpitar(pg, t.outra_palavra(pg, exceto=[t.resposta(pg)]))
    pg.evaluate("setMode('classic')")
    t.confere("Abandonar a disputa?" in t.texto_modal(pg), "sair do versus no meio pede confirmação")
    t.igual(pg.evaluate("mode"), "versus", "continua no versus até confirmar")
    pg.click("#md [data-leave-yes]")
    t.igual(pg.evaluate("mode"), "classic", "confirmando, sai")


def teste_avisos_curtos_nao_cobrem_o_tabuleiro_no_computador(t):
    pg = t.pagina(t.contexto(largura=1280, altura=800))
    pg.evaluate("closeModal(); toast('Mensagem de teste', 4000)")
    pg.wait_for_timeout(300)
    sobrepoe = pg.evaluate("""(() => { const a = document.querySelector('.toast').getBoundingClientRect();
      const b = document.querySelector('#board').getBoundingClientRect();
      return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom); })()""")
    t.igual(sobrepoe, False, "o aviso fica fora do tabuleiro")


def teste_emblema_beta_tester(t):
    """Beta tester libera a aparência Prancheta; sem a insígnia ela aparece bloqueada com o nome da insígnia."""
    pg = t.pagina()
    pg.evaluate("closeModal(); showAppearance()")
    t.confere("Prancheta" in t.texto_modal(pg) and "insígnia Beta tester" in t.texto_modal(pg), "Prancheta bloqueada para quem não tem")
    pg.evaluate("store.set('looks', ['prancheta']); applySkin('prancheta')")
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "prancheta", "com a insígnia, a aparência liga")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('.brand'), '::after').content"), '"β"', "marca β no topo")


def teste_textos_dos_temas_nao_vazam_do_cartao(t):
    for largura in (360, 420):
        pg = t.pagina(t.contexto(largura=largura))
        pg.evaluate("closeModal(); showAppearance()")
        vazando = pg.evaluate("""[...document.querySelectorAll('.look')].filter(c => [...c.querySelectorAll('*')]
          .some(e => e.getBoundingClientRect().right > c.getBoundingClientRect().right + 1)).map(c => c.innerText.split('\\n')[0])""")
        t.igual(vazando, [], f"nenhum texto passa da borda do cartão ({largura}px)")
