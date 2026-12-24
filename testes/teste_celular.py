"""Layout do celular em pé (css/celular.css): nada estoura, camadas por cima sem tampar o jogo,
tabuleiro com tamanho mínimo e o espaço de anúncio só para quem tem anúncios."""

TAMANHOS = ((360, 640), (390, 844), (430, 932))

# o que estiver fora da tela, à direita ou à esquerda (cenário dos temas fica de fora: é decoração)
FORA_DA_TELA = """(() => {
  const fora = [];
  for (const el of document.querySelectorAll('.app *')) {
    if (el.closest('.skin-decor, .reacts') || !el.getClientRects().length) continue;
    const r = el.getBoundingClientRect();
    if (r.width && (r.right > innerWidth + 1 || r.left < -1)) fora.push((el.id || el.className || el.tagName) + ' ' + Math.round(r.left) + '–' + Math.round(r.right));
  }
  return { rola: document.documentElement.scrollWidth > innerWidth, fora: fora.slice(0, 5) };
})()"""

CAIXA = "(sel => { const el = document.querySelector(sel); if (!el || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, h: r.height, w: r.width }; })"

# linhas do tabuleiro "em uso": as jogadas e a que está sendo escrita
LINHAS_EM_USO = """(() => [...document.querySelectorAll('#board .row')].filter(r => r.classList.contains('edit') || r.querySelector('.tile.c, .tile.p, .tile.a'))
  .map(r => { const b = r.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right }; }))()"""


def _cruza(a, b):
    return not (a["r"] <= b["l"] or a["l"] >= b["r"] or a["b"] <= b["t"] or a["t"] >= b["b"])


def _versus_com_tempo(pg):
    pg.evaluate("closeModal(); leaveOnline(true); versusRules = { ...versusRules, dm: true }; mode = 'versus'; game = null;"
                " startMatch({ type: 'local', names: ['Ana', 'Bia'], turn: 0 })")
    pg.wait_for_timeout(700)
    pg.evaluate("closeModal()")


def _casa(pg):
    return pg.evaluate("parseFloat(getComputedStyle(document.querySelector('#board')).getPropertyValue('--t'))")


def teste_nada_estoura_e_tabuleiro_com_tamanho_minimo(t):
    """Do dia, Clássico, Frase e versus com tempo, nos três tamanhos: nada sai da tela e as casas ficam grandes."""
    for largura, altura in TAMANHOS:
        pg = t.pagina(t.contexto(largura=largura, altura=altura))
        for modo in ("daily", "classic", "frase", "versus"):
            if modo == "versus":
                _versus_com_tempo(pg)
            else:
                pg.evaluate(f"closeModal(); setMode('{modo}')")
                if modo == "frase":
                    # a frase é sorteada e o tamanho da palavra muda o tabuleiro (8 letras é limitado pela
                    # largura): sorteia de novo até cair numa de 5, para comparar sempre a mesma coisa
                    pg.evaluate("for (let i = 0; i < 60 && game.L !== 5; i++) newGame('frase')")
                pg.wait_for_timeout(400)
                pg.evaluate("closeModal()")
            t.palpitar(pg, t.outra_palavra(pg), esperar=1900)
            fora = pg.evaluate(FORA_DA_TELA)
            t.confere(not fora["rola"] and not fora["fora"], f"{modo} em {largura}x{altura}: {fora}")
            minimo = 30 if altura < 700 else 44
            t.confere(_casa(pg) >= minimo, f"{modo} em {largura}x{altura}: casa de {_casa(pg)} px (mínimo {minimo})")
            kb, wrap = pg.evaluate(CAIXA + "('#kb')"), pg.evaluate(CAIXA + "('#board')")
            t.confere(wrap["b"] <= kb["t"], f"{modo} em {largura}x{altura}: tabuleiro não encosta no teclado")
            t.confere(kb["b"] <= altura, f"{modo} em {largura}x{altura}: teclado inteiro na tela")
            t.confere(pg.evaluate("document.querySelector('#kb .k').getBoundingClientRect().height") >= 40,
                      f"{modo} em {largura}x{altura}: teclas confortáveis")


def teste_relogio_nao_fica_numa_linha_so_para_ele(t):
    """O relógio divide a linha com a barra de tempo ou com as informações (antes gastava uma linha inteira)."""
    for largura, altura in TAMANHOS:
        pg = t.pagina(t.contexto(largura=largura, altura=altura))
        _versus_com_tempo(pg)
        sozinho = pg.evaluate("""(() => {
          const c = document.querySelector('#clock').getBoundingClientRect();
          return ![...document.querySelectorAll('.bar > :not(#clock)')].some(el => {
            if (!el.getClientRects().length) return false;
            const r = el.getBoundingClientRect(), meio = (r.top + r.bottom) / 2;
            return meio >= c.top && meio <= c.bottom;
          });
        })()""")
        t.confere(not sozinho, f"{largura}x{altura}: o relógio não fica sozinho numa linha")


def teste_pontos_do_versus_no_placar_sem_tampar_o_jogo(t):
    """O "+4" aparece sobre o cartão de quem pontuou; os avisos rápidos ficam abaixo do cabeçalho."""
    for largura, altura in TAMANHOS:
        pg = t.pagina(t.contexto(largura=largura, altura=altura))
        _versus_com_tempo(pg)
        t.palpitar(pg, t.outra_palavra(pg), esperar=2200)
        pg.evaluate("scoreNotice('+4 para Bia', 1); toast('Aviso de teste', 3000); toast('Outro aviso', 3000); toast('Mais um', 3000)")
        pg.wait_for_timeout(350)
        selo, cartao = pg.evaluate(CAIXA + "('.score-pop.p1')"), pg.evaluate(CAIXA + "('.pc.p1')")
        t.confere(selo and _cruza(selo, cartao), f"{largura}x{altura}: o +4 fica no cartão de quem pontuou")
        t.igual(pg.text_content(".score-pop.p1"), "+4 para Bia", "o leitor de tela ouve o aviso inteiro")
        t.igual(pg.locator("#toasts .toast").count(), 2, f"{largura}x{altura}: no máximo dois avisos de cada vez")
        kb = pg.evaluate(CAIXA + "('#kb')")
        for caixa in pg.evaluate("[...document.querySelectorAll('.score-pop, #toasts .toast')].map(e => { const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right }; })"):
            t.confere(not _cruza(caixa, kb), f"{largura}x{altura}: aviso sobre o teclado {caixa}")
            for linha in pg.evaluate(LINHAS_EM_USO):
                t.confere(not _cruza(caixa, linha), f"{largura}x{altura}: aviso {caixa} tampa a linha {linha}")


def teste_aviso_e_promocao_flutuam_sem_mudar_o_tabuleiro(t):
    for largura, altura in TAMANHOS:
        pg = t.pagina(t.contexto(largura=largura, altura=altura))
        antes = pg.evaluate(CAIXA + "('#board')")
        pg.evaluate("showAnnouncementBar({ id: 901, titulo: 'Manutenção', texto: 'Hoje às 22h o jogo fica fora do ar por alguns minutos.', botao: null })")
        pg.wait_for_timeout(400)
        aviso = pg.evaluate(CAIXA + "('#ann')")
        t.igual(pg.evaluate(CAIXA + "('#board')"), antes, f"{largura}x{altura}: o aviso não mexe no tabuleiro")
        for linha in pg.evaluate(LINHAS_EM_USO):
            t.confere(not _cruza(aviso, linha), f"{largura}x{altura}: o aviso tampa a linha em uso")
        t.confere(pg.is_visible("#ann [data-ann-close]"), "dá para fechar o aviso")
        pg.click("#ann [data-ann-close]")
        # a promoção que chega depois de o jogo abrir não mexe no tabuleiro: vira só o selo do coração
        pg.evaluate("""store.set('precoApoio', { preco: 19.99, promo: { id: 7, preco: 9.99 },
          aviso: { id: 7, texto: 'Sem anúncios pela metade do preço!', nome: 'Lançamento', estilo: 'festa', contagem: true,
                   fim: new Date(Date.now() + 2 * 864e5).toISOString() } }); syncPromo()""")
        pg.wait_for_timeout(600)
        t.confere(pg.is_hidden("#promo") and pg.evaluate("document.getElementById('bSupport').dataset.selo"),
                  f"{largura}x{altura}: a promoção que chega depois vira o selo do coração")
        t.igual(pg.evaluate(CAIXA + "('#board')"), antes, f"{largura}x{altura}: a promoção não mexe no tabuleiro")
        # já pronta ao abrir: uma linha no lugar logo abaixo do cabeçalho, sem cobrir nada (teste_controles)
        pg.reload()
        pg.wait_for_function(t.PRONTO, timeout=15000)
        pg.evaluate("closeModal(); if (game.mode === 'daily') setMode('classic')")
        pg.wait_for_timeout(400)
        promo = pg.evaluate(CAIXA + "('#promo')")
        t.confere(promo, f"{largura}x{altura}: a faixa da promoção aparece")
        antes = pg.evaluate(CAIXA + "('#board')")
        t.palpitar(pg, t.outra_palavra(pg), esperar=1900)
        t.igual(pg.evaluate(CAIXA + "('#board')"), antes, f"{largura}x{altura}: a promoção não mexe no tabuleiro durante a partida")
        for linha in pg.evaluate(LINHAS_EM_USO):
            t.confere(not _cruza(promo, linha), f"{largura}x{altura}: a promoção {promo} tampa a linha em uso {linha}")
        for controle in ("#modes", "#lens"):
            t.confere(not _cruza(promo, pg.evaluate(CAIXA + f"('{controle}')")), f"{largura}x{altura}: a promoção tampa {controle}")
        t.confere(pg.evaluate(CAIXA + "('#promo .pr-ver')") and pg.is_visible("#promo [data-promo-fechar]"), "seta e X à vista")


def teste_espaco_de_anuncio_do_celular(t):
    """Altura fixa abaixo do teclado, vazio durante a partida, só em tela alta e nunca para quem tem "sem anúncios"."""
    pg = t.pagina(t.contexto(largura=390, altura=844))
    pg.evaluate("ADS.slot = '123'; window.adsbygoogle = { push() {} }; adsChecked = true; render()")
    t.confere(pg.is_visible("#phoneAd"), "tela alta com anúncios: o espaço existe")
    altura = pg.evaluate(CAIXA + "('#phoneAd')")["h"]
    kb = pg.evaluate(CAIXA + "('#kb')")
    t.confere(pg.evaluate(CAIXA + "('#phoneAd')")["t"] - kb["b"] >= 10, "margem entre o teclado e o anúncio")
    t.palpitar(pg, t.outra_palavra(pg), esperar=1900)
    t.igual(pg.locator("#phoneAd ins").count(), 0, "partida em andamento: espaço vazio")
    tabuleiro = pg.evaluate(CAIXA + "('#board')")
    t.palpitar(pg, t.resposta(pg), esperar=500)
    t.igual(pg.locator("#phoneAd ins").count(), 0, "antes da janela de fim, nada")
    pg.wait_for_function("isModalOpen()", timeout=8000)
    pg.evaluate("closeModal()")
    t.igual(pg.locator("#phoneAd ins").count(), 0, "logo depois do fim, ainda não (contra toque sem querer)")
    pg.wait_for_timeout(2800)
    t.igual(pg.locator("#phoneAd ins").count(), 1, "partida acabada e janela fechada: o anúncio aparece")
    t.confere("publicidade" in pg.inner_text("#phoneAd").lower(), "com o rótulo Publicidade")
    t.igual(pg.evaluate(CAIXA + "('#phoneAd')")["h"], altura, "altura fixa")
    t.igual(pg.evaluate(CAIXA + "('#board')"), tabuleiro, "o anúncio não mexe no tabuleiro")
    pg.evaluate("showStats()")
    t.igual(pg.locator("#phoneAd ins").count(), 0, "com janela aberta, sai")
    pg.evaluate("closeModal(); newGame()")
    pg.wait_for_timeout(300)
    t.igual(pg.locator("#phoneAd ins").count(), 0, "partida nova: sai na hora")
    pg.evaluate("store.set('semAnuncios', true); removeAds()")
    t.confere(pg.is_hidden("#phoneAd"), "conta sem anúncios: sem o espaço")
    t.confere(pg.evaluate(CAIXA + "('#board')")["h"] >= tabuleiro["h"], "e o tabuleiro fica com a altura")
    pg.evaluate("store.set('semAnuncios', false); ADS.celular = false; syncPhoneAd()")
    t.confere(pg.is_hidden("#phoneAd"), "ADS.celular desligado: sem o espaço")
    baixo = t.pagina(t.contexto(largura=360, altura=640))
    baixo.evaluate("ADS.slot = '123'; window.adsbygoogle = { push() {} }; adsChecked = true; render()")
    t.confere(baixo.is_hidden("#phoneAd"), "tela baixa: o espaço não tira altura do tabuleiro")


def teste_linha_extra_so_no_modo_corrida(t):
    """A linha acima do tabuleiro é a do painel do Speedrun: só existe no modo, sem sobrar altura fora dele."""
    pg = t.pagina()
    pg.wait_for_function("fullDictionary", timeout=15000)
    antes = pg.evaluate(CAIXA + "('#board')")
    t.igual(pg.evaluate(CAIXA + "('#linhaExtra')"), None, "fora do modo: nem altura nem margem")
    t.confere(pg.evaluate("!!document.querySelector('#linhaExtra > #corrida')"), "o painel do Speedrun mora na linha extra")
    pg.evaluate("setMode('corrida')")
    pg.wait_for_timeout(300)
    linha, tabuleiro, barra = (pg.evaluate(CAIXA + f"('{s}')") for s in ("#linhaExtra", "#board", ".bar"))
    t.confere(linha and linha["h"] > 0 and linha["b"] <= tabuleiro["t"] and linha["t"] >= barra["b"] - 1,
              f"no Speedrun: linha entre a barra e o tabuleiro ({barra}, {linha}, {tabuleiro})")
    t.confere(barra["h"] <= 1, f"no Speedrun, a barra vazia não ocupa altura: {barra}")
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate(CAIXA + "('#linhaExtra')"), None, "de volta ao Clássico, a linha some")
    t.igual(pg.evaluate(CAIXA + "('#board')"), antes, "e o tabuleiro volta ao mesmo lugar e tamanho")


def teste_sala_online_no_celular(t):
    """Deathmatch online: os botões da linha de informações ficam inteiros na tela nos três tamanhos."""
    a = t.pagina(t.contexto(online=True))
    b = t.pagina(t.contexto(online=True))
    a.evaluate("versusRules = { ...versusRules, dm: true }; store.set('vs', versusRules)")
    for pg, nome in ((a, "Nyullie"), (b, "Myusei")):
        pg.click("[data-more]")
        pg.click("[data-view=versus]")
        pg.click("[data-view=online-versus]")
        if pg.locator("[data-in=me]").count():
            pg.fill("[data-in=me]", nome)
        if pg is a:
            pg.click("#md [data-create-room]")
            pg.click("#md [data-host]")
            pg.wait_for_selector("#croom .code")
            codigo = pg.inner_text("#croom .code")
        else:
            pg.fill("#jcode", codigo)
            pg.click("[data-join]")
    b.wait_for_function("isOnline()", timeout=10000)
    a.wait_for_function("isOnline()", timeout=10000)
    a.wait_for_timeout(1500)
    for largura, altura in TAMANHOS:
        for pg in (a, b):
            pg.set_viewport_size({"width": largura, "height": altura})
        b.wait_for_timeout(400)
        for sel in ("#info [data-leave-room]", "#info [data-react-open]", "#clock"):
            caixa = b.evaluate(CAIXA + f"('{sel}')")
            t.confere(caixa and caixa["l"] >= 0 and caixa["r"] <= largura and caixa["b"] <= altura, f"{sel} inteiro em {largura}x{altura}: {caixa}")
        fora = b.evaluate(FORA_DA_TELA)
        t.confere(not fora["rola"] and not fora["fora"], f"online em {largura}x{altura}: {fora}")
        t.confere(_casa(b) >= (30 if altura < 700 else 44), f"online em {largura}x{altura}: casa de {_casa(b)} px")
