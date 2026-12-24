"""O jogo abre antes de a lista de palavras chegar (internet lenta)."""
import re

from apoio import PACOTE_JS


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


def teste_tabuleiro_aparece_antes_da_lista_e_enter_espera(t):
    ctx = _lenta(t)
    pg = t.pagina(ctx, esperar=900, inicio=True)
    t.confere(pg.evaluate("document.querySelectorAll('#board .tile').length > 0 && !fullDictionary"),
              "o tabuleiro deveria aparecer antes de a lista chegar")
    t.igual(pg.evaluate("game.mode"), "daily", "abre na Palavra do dia mesmo com a lista a caminho")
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


MUDANCAS = """window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) __cls += e.value; }))
  .observe({ type: 'layout-shift', buffered: true });"""


def teste_abertura_nao_pula(t):
    """Primeira visita, no celular e no computador: nada muda de lugar enquanto o jogo abre (CLS bem abaixo de 0,1)."""
    for largura, altura in ((390, 844), (1366, 768)):
        ctx = t.contexto(largura=largura, altura=altura, armazenamento="", rapido=False)
        ctx.add_init_script(MUDANCAS)
        pg = t.pagina(ctx, inicio=True)
        pg.wait_for_timeout(1200)
        cls = pg.evaluate("__cls")
        t.confere(cls < 0.05, f"{largura}px: mudança de layout na abertura {cls:.3f}")


def teste_fontes_do_proprio_site_e_substituta_acertada(t):
    """Inter, Lexend e Fraunces vêm de fontes/; a substituta da Inter tem a mesma largura média que ela."""
    pg = t.pagina()
    origens = pg.evaluate("performance.getEntriesByType('resource').filter(r => /woff2|fonts\\.g/.test(r.name)).map(r => new URL(r.name).pathname)")
    t.confere(origens and all(o.startswith("/fontes/") for o in origens), f"fontes pedidas: {origens}")
    t.confere(pg.evaluate("document.fonts.check('400 16px Inter') && document.fonts.check('700 16px Lexend')"), "Inter e Lexend prontas")
    # a mesma frase na Inter e na substituta acertada (Liberation Sans, igual à Arial): larguras quase iguais
    larguras = pg.evaluate("""(() => {
      const frase = 'Escreva uma palavra que exista e envie. Cada letra ganha uma cor.';
      const medir = familia => { const s = document.createElement('span'); s.style.font = `16px ${familia}`; s.textContent = frase;
        document.body.append(s); const w = s.getBoundingClientRect().width; s.remove(); return w; };
      return [medir('Inter'), medir('"Inter reserva"'), medir('"Liberation Sans"')];
    })()""")
    t.confere(abs(larguras[0] - larguras[1]) / larguras[0] < 0.04, f"substituta acertada perto da Inter: {larguras}")
    t.confere(abs(larguras[0] - larguras[1]) < abs(larguras[0] - larguras[2]), f"mais perto que a letra do sistema sem ajuste: {larguras}")


def teste_espacos_de_anuncio_reservados_desde_a_abertura(t):
    """Os espaços do painel lateral e do texto já nascem com a altura do anúncio: ele chega sem empurrar nada."""
    import os
    ctx = t.contexto(largura=1366, altura=768)
    pacote = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), *PACOTE_JS.split("/"))
    ctx.route(f"**/{PACOTE_JS}", lambda rota: rota.fulfill(path=pacote))     # com o número da unidade de anúncio, como no site
    ctx.add_init_script(MUDANCAS)
    pg = t.pagina(ctx, inicio=True)
    t.confere(pg.evaluate("adsReady()"), "jogo com anúncios")
    alturas = pg.evaluate("['sideAd', 'articleAd', 'articleAd2'].map(id => Math.round(document.getElementById(id).getBoundingClientRect().height))")
    t.igual(alturas, [272, 272, 272], "espaços reservados com a altura do anúncio desde a abertura")
    t.confere(pg.evaluate("__cls") < 0.02, f"a abertura com os espaços não pula: {pg.evaluate('__cls'):.3f}")
    pg.evaluate("window.adsbygoogle = { loaded: true, push() {} }; adState.last = {}")
    abaixo = "Math.round(document.querySelector('.kbhelp').getBoundingClientRect().top)"
    antes = pg.evaluate(abaixo)
    pg.evaluate("startSideAd()")
    t.confere(pg.query_selector("#sideAd ins"), "anúncio do painel lateral pedido")
    t.igual(pg.evaluate(abaixo), antes, "o anúncio chegou e o que vem abaixo não mexeu")
    pg.evaluate("document.querySelector('#sideAd ins').style.height = '250px'")
    t.igual(pg.evaluate("Math.round(document.getElementById('sideAd').getBoundingClientRect().height)"), 272, "altura fixa com o anúncio")


def teste_bloqueador_encolhe_o_espaco_so_fora_da_tela(t):
    """Com bloqueador, o espaço do texto vira uma linha só quando está fora da tela (nada pula diante da pessoa)."""
    pg = t.pagina(t.contexto(largura=1366, altura=768))
    pg.evaluate("ADS.slot = '123'; adState.last = {}; reserveAdSpaces(); adBlocked = true")
    pg.evaluate("document.getElementById('articleAd').previousElementSibling.scrollIntoView({ block: 'center' })")
    pg.evaluate("startArticleAd()")
    pg.wait_for_timeout(300)
    t.confere("libere o jogo" in pg.inner_text("#articleAd"), "no lugar do anúncio, a linha discreta")
    t.igual(pg.evaluate("Math.round(document.getElementById('articleAd').getBoundingClientRect().height)"), 272, "na tela: o espaço fica")
    pg.evaluate("document.querySelector('.sobre-pe').scrollIntoView()")
    pg.wait_for_timeout(300)
    t.confere("libere o jogo" in pg.inner_text("#articleAd2"), "o do fim também vira a linha")
    pg.evaluate("window.scrollTo(0, 0)")
    pg.evaluate("ADS.slot = '123'; document.getElementById('articleAd2').replaceChildren(); document.getElementById('articleAd2').classList.add('ad-reservado'); "
                "adState.last = {}; releaseAdSpace(document.getElementById('articleAd2'))")
    t.confere(pg.evaluate("document.getElementById('articleAd2').getBoundingClientRect().height") < 272, "fora da tela: encolhe")


def teste_partes_sob_demanda(t):
    """js/modulos.js: cada parte sob demanda fica fora da abertura e traz as funções que promete."""
    import os
    import re
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ler = lambda c: open(os.path.join(raiz, c), encoding="utf-8").read()
    index = ler("index.html")
    pg = t.pagina()
    partes = pg.evaluate("LAZY_MODULES")
    t.confere(partes, "há partes sob demanda")
    for parte, nomes in partes.items():
        t.confere(f'src="js/{parte}.js"' not in index, f"js/{parte}.js fora das tags do index.html")
        codigo = ler(f"js/{parte}.js")
        for nome in nomes:
            t.confere(re.search(rf"^(?:async\s+)?function\s+{nome}\b", codigo, re.M), f"js/{parte}.js declara {nome}")
            t.confere(pg.evaluate(f"lazyBridges.has(window.{nome})"), f"antes de usar, {nome} é a ponte")
    # sem internet: avisa, não quebra, e tenta de novo no próximo toque
    pg.route("**/js/imagem.js", lambda r: r.abort())
    pg.evaluate("shareResultImage()")
    pg.wait_for_timeout(300)
    t.confere("Sem conexão" in pg.inner_text("#toasts"), "sem a parte: avisa")
    pg.unroute("**/js/imagem.js")
    pg.evaluate("loadModule('imagem')")
    t.confere(pg.evaluate("!lazyBridges.has(window.shareResultImage) && typeof drawShareImage === 'function'"), "na segunda vez carrega")


def teste_abertura_num_pacote_so(t):
    """A abertura baixa um script e um estilo do jogo (pacote/, gerado por ferramentas/juntar.py), nenhum
    arquivo solto de js/ ou css/, e um erro no pacote chega ao painel com o nome do arquivo de verdade."""
    pg = t.pagina()
    pedidos = pg.evaluate("performance.getEntriesByType('resource').filter(r => r.name.startsWith(location.origin))"
                          ".map(r => new URL(r.name).pathname.split('/').slice(-2).join('/'))")
    t.igual(sorted(p for p in pedidos if p.startswith("pacote/")), ["pacote/letrada.css", "pacote/letrada.js"], "os dois pacotes")
    soltos = [p for p in pedidos if re.match(r"(js|css)/[^/]+\.(js|css)$", p)]
    t.igual(soltos, [], "nenhum arquivo solto de js/ ou css/ na abertura")
    t.igual(pg.evaluate("[...document.querySelectorAll('script[src]')].map(s => s.getAttribute('src')).filter(s => !/^(https?:|js\\/temas\\/)/.test(s))"), ["pacote/letrada.js"],
            "uma tag de script do jogo (fora o efeito do tema e o anúncio)")
    # os scripts continuam no mesmo escopo global, na ordem: o de baixo enxerga o de cima e vice-versa
    t.confere(pg.evaluate("typeof game !== 'undefined' && typeof DONATION === 'object' && typeof LAZY_MODULES === 'object' && typeof setMode === 'function'"),
              "nomes do topo de cada arquivo continuam globais")
    t.igual(pg.evaluate("document.styleSheets.length && [...document.styleSheets].filter(s => s.href && s.href.includes('pacote/')).length"), 1, "um estilo do jogo")
    partes = pg.evaluate("BUNDLE_PARTS")
    tela = next(p for p in partes if p[1] == "js/tela.js")
    base = t.url.rsplit("/", 1)[0] + "/"
    t.igual(pg.evaluate(f"errorWhere({base + 'pacote/letrada.js'!r}, {tela[0] + 1}, 77)"), "js/tela.js:2:77", "linha do pacote → arquivo de verdade")
    t.igual(pg.evaluate(f"errorWhere({base + 'js/imagem.js'!r}, 5, 3)"), "js/imagem.js:5:3", "arquivo sob demanda: como antes")
