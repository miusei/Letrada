"""Layout do computador (css/computador.css) e anúncios (js/publicidade.js): três colunas sem esticar o
celular, coluna lateral com resumo, anúncio fixo de altura reservada e ranking resumido; anúncio nunca
durante a partida no celular, nada para contas sem anúncios e um bloco do AdSense por espaço."""
import os
import re

from apoio import PACOTE_JS

TAMANHOS = ((1366, 768), (1440, 900), (1920, 1080))

CAIXA = "(sel => { const el = document.querySelector(sel); if (!el || !el.getClientRects().length) return null; const r = el.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, h: r.height, w: r.width }; })"

# como no site: o Google "carregou" e cada pedido fica contado
ANUNCIO_DE_MENTIRA = "ADS.slot = '123'; window.__pedidos = 0; window.adsbygoogle = { loaded: true, push() { window.__pedidos++; } }; adBlocked = false; adsChecked = true; adState.last = {};"

MUDANCAS = """window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) __cls += e.value; }))
  .observe({ type: 'layout-shift', buffered: true });"""


def _cruza(a, b):
    return not (a["r"] <= b["l"] or a["l"] >= b["r"] or a["b"] <= b["t"] or a["t"] >= b["b"])


def teste_computador_em_tres_colunas_sem_esticar(t):
    """1366, 1440 e 1920: controles à esquerda, tabuleiro e teclado no centro, coluna lateral à direita;
    nada passa da tela, nada se cruza e o teclado não estica."""
    for largura, altura in TAMANHOS:
        pg = t.pagina(t.contexto(largura=largura, altura=altura))
        pg.evaluate(ANUNCIO_DE_MENTIRA + " startSideAd()")
        t.palpitar(pg, t.outra_palavra(pg))
        caixa = {s: pg.evaluate(CAIXA + f"('{s}')") for s in ("#modes", "#hints", "#board", "#kb", ".tips", "#side", "#sideAd")}
        onde = f"{largura}x{altura}"
        t.confere(all(caixa.values()), f"{onde}: todas as regiões à vista: {[k for k, v in caixa.items() if not v]}")
        t.confere(caixa["#modes"]["r"] <= caixa["#board"]["l"] and caixa["#hints"]["r"] <= caixa["#kb"]["l"], f"{onde}: modos e dicas à esquerda do jogo")
        t.confere(caixa["#board"]["r"] <= caixa[".tips"]["l"] and caixa["#kb"]["r"] <= caixa[".tips"]["l"], f"{onde}: coluna lateral à direita do jogo")
        t.confere(caixa["#kb"]["w"] <= 561, f"{onde}: teclado sem esticar ({caixa['#kb']['w']:.0f} px)")
        t.confere(caixa["#board"]["b"] <= caixa["#kb"]["t"], f"{onde}: tabuleiro acima do teclado")
        t.confere(caixa["#kb"]["t"] - caixa["#board"]["b"] <= 80, f"{onde}: sem vão grande entre o tabuleiro e o teclado ({caixa['#kb']['t'] - caixa['#board']['b']:.0f} px)")
        t.confere(caixa["#kb"]["b"] <= altura and caixa[".tips"]["b"] <= altura + 1, f"{onde}: cabe na altura da tela")
        t.confere(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{onde}: sem rolagem para o lado")
        anuncio = caixa["#sideAd"]
        t.confere(anuncio["b"] <= altura, f"{onde}: o anúncio inteiro à vista")
        t.confere(anuncio["l"] - caixa["#kb"]["r"] >= 40, f"{onde}: anúncio longe do teclado")
        t.confere(not _cruza(anuncio, caixa["#side"]), f"{onde}: anúncio não cobre o resumo do dia")
        t.igual(pg.evaluate("getComputedStyle(document.getElementById('sideAd')).position"), "sticky", f"{onde}: anúncio parado (sticky)")
        esperado = 622 if altura >= 1040 else 272
        t.igual(round(anuncio["h"]), esperado, f"{onde}: altura reservada do anúncio")
        t.igual(pg.evaluate("document.querySelector('#sideAd ins').style.height"), f"{esperado - 22}px", f"{onde}: unidade do tamanho do espaço")


def teste_anuncio_lateral_reservado_e_sem_pulo(t):
    """O espaço lateral nasce reservado e o anúncio chegar não mexe em nada; o ranking chega abaixo dele."""
    pacote = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), *PACOTE_JS.split("/"))
    with open(pacote, encoding="utf-8") as arquivo:
        # com o número da unidade, como no site (o config.js vem dentro do pacote); sem servidor de salas
        codigo = re.sub(r"""url:\s*(['"])wss://[^'"]*\1""", "url:''", arquivo.read())
    for largura, altura in ((1366, 768), (1920, 1080)):
        ctx = t.contexto(largura=largura, altura=altura, armazenamento="", rapido=False)
        ctx.route(f"**/{PACOTE_JS}", lambda rota: rota.fulfill(body=codigo, content_type="text/javascript"))
        ctx.add_init_script(MUDANCAS)
        pg = t.pagina(ctx, inicio=True)
        pg.wait_for_timeout(1200)
        antes = {s: pg.evaluate(CAIXA + f"('{s}')") for s in ("#sideAd", "#side", "#board")}
        pg.evaluate("window.adsbygoogle = { loaded: true, push() {} }; adState.last = {}; startSideAd()")
        t.confere(pg.query_selector("#sideAd ins"), f"{largura}: anúncio pedido")
        for s, caixa in antes.items():
            t.igual(pg.evaluate(CAIXA + f"('{s}')"), caixa, f"{largura}: {s} não mexeu com o anúncio")
        t.confere(pg.evaluate("__cls") < 0.02, f"{largura}: abertura sem pulo (CLS {pg.evaluate('__cls'):.3f})")


def teste_anuncio_lateral_so_quando_a_vista_e_uma_vez(t):
    """Coluna escondida (tela baixa): nada é pedido. Visível: um pedido só, que nunca recarrega sozinho."""
    pg = t.pagina(t.contexto(largura=1366, altura=640))
    pg.evaluate(ANUNCIO_DE_MENTIRA + " startSideAd()")
    t.igual(pg.evaluate("window.__pedidos"), 0, "coluna escondida (tela baixa): nenhum pedido")
    pg.set_viewport_size({"width": 1366, "height": 768})
    pg.wait_for_function("window.__pedidos === 1", timeout=5000)
    t.igual(pg.locator("#sideAd ins").count(), 1, "a coluna apareceu: um anúncio")
    pg.evaluate("startSideAd(); render()")
    t.palpitar(pg, t.outra_palavra(pg))
    t.igual(pg.evaluate("window.__pedidos"), 1, "jogar e redesenhar não pede outro")


def teste_conta_sem_anuncios_nao_tem_espaco(t):
    """Conta sem anúncios: nenhum espaço no computador (nem o reservado) e a coluna fecha o buraco."""
    ctx = t.contexto(largura=1440, altura=900)
    ctx.add_init_script("localStorage.setItem('palpite:semAnuncios', 'true')")
    pg = t.pagina(ctx)
    t.confere(pg.evaluate("accountAdFree()"), "conta marcada sem anúncios neste aparelho")
    pg.evaluate("ADS.slot = '123'; window.adsbygoogle = { loaded: true, push() {} }; adState.last = {}; startSideAd(); syncPhoneAd()")
    t.confere(pg.evaluate(CAIXA + "('#sideAd')") is None, "sem espaço lateral")
    t.igual(pg.locator("ins.adsbygoogle").count(), 0, "nenhum anúncio na página")
    lado, rank = pg.evaluate(CAIXA + "('#side')"), pg.evaluate(CAIXA + "('#sideRank')")
    if rank:
        t.confere(rank["t"] - lado["b"] <= 24, "o ranking sobe para o lugar do anúncio")
    pg.evaluate("document.getElementById('articleAd').scrollIntoView(); startArticleAd()")
    pg.wait_for_timeout(300)
    t.confere(pg.evaluate("['articleAd', 'articleAd2'].every(id => document.getElementById(id).hidden)"), "sem espaços no texto")


def teste_cada_espaco_usa_o_proprio_bloco_com_reserva(t):
    """ADS.slots: cada espaço com o bloco dele; sem ele, o de reserva (ADS.slot)."""
    pg = t.pagina(t.contexto(largura=1366, altura=768))
    pg.evaluate(ANUNCIO_DE_MENTIRA + " ADS.slot = '6266841979'")
    t.igual(pg.evaluate("Object.keys(ADS.slots).sort()"), ["artigo1", "artigo2", "celular", "janelas", "lateral"], "um campo por espaço")
    t.igual(pg.evaluate("['lateral', 'articleAd', 'articleAd2', 'celular', 'fim'].map(adSlotFor)"), ["6266841979"] * 5, "sem bloco próprio: a reserva")
    pg.evaluate("ADS.slots = { lateral: '111', artigo1: '222', artigo2: '333', celular: '444', janelas: '555' }")
    t.igual(pg.evaluate("['lateral', 'articleAd', 'articleAd2', 'celular', 'fim'].map(adSlotFor)"), ["111", "222", "333", "444", "555"], "com bloco próprio")
    pg.evaluate("startSideAd()")
    t.igual(pg.evaluate("document.querySelector('#sideAd ins').dataset.adSlot"), "111", "o anúncio lateral pede o bloco dele")
    pg.evaluate("ADS.slot = ''; ADS.slots = { lateral: '', artigo1: '', artigo2: '', celular: '', janelas: '' }")
    t.confere(not pg.evaluate("adsReady()"), "sem nenhum número: nenhum anúncio")
    t.igual(pg.evaluate("ADS.modais"), False, "anúncio nas janelas continua desligado")


def teste_celular_nunca_tem_anuncio_durante_a_partida(t):
    """No celular, a tela do jogo só tem o espaço abaixo do teclado, vazio do primeiro toque ao último palpite,
    e nenhum anúncio aparece em janela (modos, menu, fim) nem no lugar do lateral."""
    pg = t.pagina(t.contexto(largura=390, altura=844))
    pg.evaluate(ANUNCIO_DE_MENTIRA + " startSideAd(); render()")
    t.confere(pg.evaluate(CAIXA + "('#sideAd')") is None and pg.evaluate(CAIXA + "('#sideRank')") is None, "nada da coluna do computador")
    for _ in range(2):
        t.palpitar(pg, t.outra_palavra(pg), esperar=1900)
        t.igual(pg.locator("#phoneAd ins").count(), 0, "partida em andamento: sem anúncio")
    for janela in ("showSettings()", "showStats()", "showHelp()"):
        pg.evaluate(f"closeModal(); adState.last = {{}}; {janela}")
        pg.wait_for_timeout(200)
        t.igual(pg.locator("ins.adsbygoogle").count(), 0, f"{janela}: nenhum anúncio")
        t.confere(pg.evaluate("document.getElementById('mdAd').hidden"), f"{janela}: nenhum cartão de anúncio")
    pg.evaluate("closeModal()")
    pg.click("#modes button[aria-haspopup]")
    pg.wait_for_timeout(200)
    t.igual(pg.locator("ins.adsbygoogle").count(), 0, "escolha de modos: nenhum anúncio")


def teste_ranking_resumido_na_coluna(t):
    """Top 3 e a linha da pessoa; abre o ranking inteiro; um pedido só ao servidor enquanto não vence o prazo."""
    pg = t.pagina(t.contexto(largura=1440, altura=900))
    pg.evaluate(ANUNCIO_DE_MENTIRA + " startSideAd()")
    pg.evaluate("""window.__rk = 0; loadRanking = async () => { window.__rk++; return [
      { posicao: 1, nome: 'Ana', tentativas: 2, segundos: 40 }, { posicao: 2, nome: 'Bia', tentativas: 3, segundos: 61 },
      { posicao: 3, nome: '<b>Cau</b>', tentativas: 3, segundos: 90 }, { posicao: 4, nome: 'Duda', tentativas: 4, segundos: 99 },
      { posicao: 12, nome: 'Eu', tentativas: 5, segundos: 200, eu: true } ]; };
      sideRank.at = 0; renderSide()""")
    pg.wait_for_function("document.querySelectorAll('#sideRank li').length === 4", timeout=5000)
    texto = pg.inner_text("#sideRank")
    t.confere("Ana" in texto and "Bia" in texto and "<b>Cau</b>" in texto, "os 3 primeiros, com o nome escapado")
    t.confere("Duda" not in texto, "só os 3 primeiros")
    t.confere("Eu" in texto and "(você)" in texto, "e a linha da pessoa")
    pg.evaluate("render(); renderSide(); renderSide()")
    t.igual(pg.evaluate("window.__rk"), 1, "redesenhar não pede de novo ao servidor")
    caixa = pg.evaluate(CAIXA + "('#sideRank')")
    t.confere(caixa["t"] >= pg.evaluate(CAIXA + "('#sideAd')")["b"], "o ranking fica abaixo do anúncio (chegar não empurra o anúncio)")
    pg.click("#sideRank [data-side-ranking]")
    t.confere("Ranking" in t.texto_modal(pg), "Ver tudo abre o ranking")
    estreito = t.pagina(t.contexto(largura=390, altura=844))
    estreito.evaluate("window.__rk = 0; loadRanking = async () => { window.__rk++; return []; }; sideRank.at = 0; renderSide()")
    estreito.wait_for_timeout(300)
    t.igual(estreito.evaluate("window.__rk"), 0, "no celular, nada é pedido ao servidor")


def teste_atalhos_de_teclado_no_computador(t):
    """Digitar, apagar e enviar pelo teclado físico continuam funcionando no layout de três colunas."""
    pg = t.pagina(t.contexto(largura=1366, altura=768))
    palavra = t.outra_palavra(pg)
    pg.keyboard.type(palavra[:3])
    pg.keyboard.press("Backspace")
    t.igual(pg.evaluate("game.cur.replace(/ /g, '').length"), 2, "digitou e apagou")
    pg.keyboard.type(palavra[2:])
    pg.keyboard.press("Enter")
    pg.wait_for_function("game.g.length === 1", timeout=5000)
    t.igual(pg.evaluate("game.g.length"), 1, "Enter enviou o palpite")


def teste_janela_do_fim_deixa_tabuleiro_e_anuncio_a_vista(t):
    """1280 px ou mais: a janela do fim abre sobre a coluna da esquerda, sem cobrir o tabuleiro nem a coluna lateral."""
    for largura, altura in ((1366, 768), (1920, 1080)):
        pg = t.pagina(t.contexto(largura=largura, altura=altura))
        pg.evaluate(ANUNCIO_DE_MENTIRA + " startSideAd()")
        t.palpitar(pg, t.resposta(pg))
        pg.wait_for_selector("#md .end-top", timeout=8000)
        md, tabuleiro, lado = (pg.evaluate(CAIXA + f"('{s}')") for s in ("#md", "#board", ".tips"))
        t.confere(not _cruza(md, tabuleiro), f"{largura}: a janela do fim não cobre o tabuleiro")
        t.confere(not _cruza(md, lado), f"{largura}: nem a coluna lateral")


def teste_coluna_da_esquerda_com_o_cabecalho_novo(t):
    """1280 px ou mais: o botão de modo ocupa a linha (o nome não corta), o chip de tamanho vem embaixo
    e abre o menu para dentro da tela, as pílulas e "Nova partida" ficam na coluna, e as peças crescem
    até 104 px em tela grande."""
    for largura, altura, peca in ((1366, 768, None), (1920, 1080, 104)):
        onde = f"{largura}x{altura}"
        pg = t.pagina(t.contexto(largura=largura, altura=altura))
        t.palpitar(pg, t.outra_palavra(pg))
        modos, botao, chip, nome = (pg.evaluate(CAIXA + f"('{s}')") for s in ("#modes", "#modes .modo-btn", "#modes [data-tam]", "#modes .modo-nome"))
        t.confere(abs(botao["w"] - modos["w"]) <= 1, f"{onde}: o botão de modo ocupa a linha toda")
        t.confere(chip["t"] >= botao["b"], f"{onde}: o chip de tamanho fica embaixo do botão")
        t.confere(pg.evaluate("(e => e.scrollWidth <= e.clientWidth)(document.querySelector('#modes .modo-nome'))"), f"{onde}: o nome do modo não corta ({nome['w']:.0f} px)")
        dicas, nova, tabuleiro = (pg.evaluate(CAIXA + f"('{s}')") for s in ("#hints .dicas", "#bNew", "#board"))
        t.confere(nova and nova["t"] >= dicas["b"] - 1 and abs(nova["l"] - dicas["l"]) <= 8, f"{onde}: Nova partida embaixo das pílulas, alinhada à esquerda")
        t.confere(nova["r"] <= tabuleiro["l"] and dicas["r"] <= tabuleiro["l"], f"{onde}: dicas e Nova partida na coluna da esquerda")
        pg.click("#modes [data-tam]")
        menu = pg.evaluate(CAIXA + "('#tamMenu')")
        t.confere(menu and menu["l"] >= 0 and menu["r"] <= largura, f"{onde}: o menu do chip abre para dentro da tela: {menu}")
        pg.keyboard.press("Escape")
        if peca:
            t.igual(pg.evaluate("getComputedStyle(document.getElementById('board')).getPropertyValue('--t')"), f"{peca}px", f"{onde}: peças grandes")
        t.palpitar(pg, t.resposta(pg))
        pg.wait_for_selector("#md .end-top", timeout=8000)
        pg.evaluate("closeModal()")
        de_novo = pg.evaluate(CAIXA + "('#hAgain')")
        t.confere(de_novo and abs(de_novo["w"] - modos["w"]) <= 1 and de_novo["r"] <= tabuleiro["l"], f"{onde}: no fim, o botão de Nova partida ocupa a coluna")
