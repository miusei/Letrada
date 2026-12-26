"""Distopia (tema secreto): a vigilância das aberturas cheias de vogais.

A escada dentro da partida (1 a 6 e a quebra), a ficha do cidadão entre partidas, o interrogatório (três
respostas, uma vez por etapa), a Resistência por etapas até a pista e a variante liberada pela palavra
nova, a versão parada, nada fora do tema e o teclado sempre usável. As palavras secretas ficam montadas
aqui, para o teste não ter o texto inteiro.

O cenário (.decor-distopia) fica atrás do jogo; o que aparece na frente (.ds-hud) é preso às partes dele.
Nada do jogo pode sair do lugar com a escada.
"""

ABERTURAS = ["AUREO", "AUDIO", "UNIAO", "OUVIA", "APOIE", "OUSEI"]

# carimbos que entram no #wrap (os do tema somem rápido no modo rápido: o teste anota cada um)
ANOTAR = """() => { window.__carimbos = []; window.__sons = [];
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.classList && (n.classList.contains('ds-aviso') || n.classList.contains('stamp'))) {
      const partes = [...n.querySelectorAll('b, small, em')].map(x => x.textContent);
      __carimbos.push((partes.length ? partes.join(' ') : n.textContent).replace(/\\s+/g, ' ').trim()); }
  }))).observe(document.querySelector('#wrap'), { childList: true });
  const tocar = playSound; playSound = kind => { __sons.push(kind); tocar(kind); }; }"""
CAMADA = "document.querySelector('.decor-distopia:not(.decor-out)')"
NIVEL = f"(() => {{ const c = {CAMADA}; return [1, 2, 3, 4, 5, 6].filter(i => c.classList.contains('nv' + i)).length; }})()"
MONITOR = f"{CAMADA}.querySelector('.ds-status').textContent"
CAMERA = "document.querySelector('.ds-hud .ds-cam')"
# nas telas sem o monitor e as placas, a tarja acima do tabuleiro (o texto que se lê nela)
TARJA = "(document.querySelector('.ds-hud.ds-tarja') || { innerText: '' }).innerText.replace(/\\s+/g, ' ')"
FICHA = f"{CAMADA}.querySelector('[data-ds-ficha]').textContent"


def _abrir(t, tema="distopia", largura=390, altura=844, ficha=None, **opcoes):
    """Jogo aberto no tema, com a ficha pedida e os carimbos e sons anotados."""
    pg = t.pagina(t.contexto(largura=largura, altura=altura, **opcoes))
    pg.evaluate(f"""closeModal(); secrets.unlocked.push('{tema}'); store.set('secrets', secrets);
      {"store.set('cidadao', " + ficha + ");" if ficha else "store.del('cidadao');"}
      store.set('skin', '{tema}'); applySkin('{tema}')""")
    cenario = f" && !!document.querySelector('.decor-{tema}:not(.decor-out) .ds-plate')" if tema in ("distopia", "resistencia") else ""
    pg.wait_for_function(f"shownThemeFx() === THEME_FX['{tema}']{cenario}", timeout=8000)
    pg.evaluate(ANOTAR)
    return pg


def _partida(pg, resposta="PRATO"):
    """Partida nova do Clássico com a resposta escolhida."""
    pg.evaluate(f"closeModal(); newGame('classic'); game.ans = {{ w: '{resposta.lower()}', n: '{resposta}' }}; __carimbos.length = 0; __sons.length = 0")
    pg.wait_for_timeout(100)


def _teclado_usavel(t, pg, quando):
    """Digitar e apagar continuam funcionando (nada trava o teclado)."""
    pg.keyboard.type("QZ")
    t.igual(pg.evaluate("game.cur.replace(/ /g, '')"), "QZ", f"{quando}: o teclado continua no jogo")
    pg.keyboard.press("Backspace")
    pg.keyboard.press("Backspace")
    t.igual(pg.evaluate("game.cur.replace(/ /g, '')"), "", f"{quando}: apagar funciona")


def _aparece(pg, seletor):
    """A peça pinta alguma coisa na tela? Fotografa o lugar dela com e sem ela: escondida atrás do tabuleiro,
    do teclado ou fora da tela, as duas fotos saem iguais."""
    caixa = pg.evaluate("""s => { const r = [...document.querySelectorAll(s)].map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
      if (!r.length) return null;
      const x = Math.max(0, Math.min(...r.map(a => a.left))), y = Math.max(0, Math.min(...r.map(a => a.top)));
      const w = Math.min(innerWidth, Math.max(...r.map(a => a.right))) - x, h = Math.min(innerHeight, Math.max(...r.map(a => a.bottom))) - y;
      return w >= 1 && h >= 1 ? { x, y, width: w, height: h } : null; }""", seletor)
    if not caixa:
        return False
    com = pg.screenshot(clip=caixa)
    esconder = pg.add_style_tag(content=f"{seletor} {{ visibility: hidden !important }}")
    sem = pg.screenshot(clip=caixa)
    esconder.evaluate("e => e.remove()")
    return com != sem


# o que precisa estar à vista em cada degrau: (nome, seletor nas telas largas, seletor nas demais)
EFEITOS = {
    1: [("câmera mirando", ".ds-hud .ds-cam:not(.c2)", None),
        ("texto do monitor", ".decor-distopia .ds-status", ".ds-hud [data-ds-tarja-cam]"),
        ("ficha do cidadão", ".decor-distopia .ds-plate.id", ".ds-hud [data-ds-tarja-ficha]")],
    2: [("faixa do alto-falante", ".ds-hud .ds-falante", None)],
    3: [("segunda câmera", ".ds-hud .ds-cam.c2", None)],
    4: [("holofote", ".decor-distopia .ds-spot", ".decor-distopia .ds-spot, .ds-hud .ds-spot")],
    5: [("faixas de alerta", ".decor-distopia .ds-hazard", None), ("sirene vermelha", ".decor-distopia .ds-siren.red", None)],
    6: [("apagão", ".decor-distopia .ds-dark", None)],
}
# retângulos das partes do jogo
LUGARES = """() => ['.topbar', '.brand', '#modes', '.bar', '#wrap', '#board', '#board .row:last-child', '#kb', "#kb .k[data-k='A']",
  "#kb .k[data-k='B']"].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [s, r.x, r.y, r.width, r.height].join(' '); })"""


def teste_nada_do_jogo_sai_do_lugar_e_os_efeitos_aparecem(t):
    """Do 1º ao 6º degrau, no celular e num computador com a escala em 125%: cabeçalho, modos, tabuleiro e
    teclado ficam exatamente onde estavam (deslocamento de layout zero, inclusive quando o aviso das dicas
    aparece no 5º palpite) e os efeitos de cada degrau aparecem de fato na tela, sem criar rolagem de lado."""
    for largura, altura, escala in ((390, 844, 1), (1536, 696, 1.25)):
        tela = f"{largura}×{altura}"
        pg = _abrir(t, largura=largura, altura=altura, device_scale_factor=escala)
        _partida(pg, ABERTURAS[5])                       # acerta no 6º: chega à Operação Vogal sem a resposta sob o tabuleiro
        # o relógio do monitor anda sozinho; a faixa fica parada no meio para a foto
        pg.add_style_tag(content="[data-ds-clock] { visibility: hidden !important } .ds-hud .ds-falante.on { animation: none !important; transform: none !important }")
        pg.evaluate("""() => { window.__saltos = []; new PerformanceObserver(l => l.getEntries().forEach(e =>
          __saltos.push((e.sources || []).map(s => s.node && (s.node.id || s.node.className || s.node.textContent)).join(', '))))
          .observe({ type: 'layout-shift' }); }""")
        antes = pg.evaluate(LUGARES)
        for degrau, palavra in enumerate(ABERTURAS, 1):
            t.palpitar(pg, palavra)
            t.igual(pg.evaluate(NIVEL), degrau, f"{tela}: {degrau}º degrau")
            t.igual(pg.evaluate(LUGARES), antes, f"{tela}, {degrau}º degrau: nada do jogo sai do lugar")
            t.igual(pg.evaluate("__saltos"), [], f"{tela}, {degrau}º degrau: sem deslocamento de layout")
            t.confere(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{tela}, {degrau}º degrau: sem rolagem de lado")
            for nome, largo, estreito in EFEITOS[degrau]:
                seletor = largo if largura >= 1280 or not estreito else estreito
                t.confere(_aparece(pg, seletor), f"{tela}, {degrau}º degrau: {nome} à vista")
            if degrau == 2:                              # a faixa já passou (parada no meio, taparia as câmeras)
                pg.add_style_tag(content=".ds-hud .ds-trilho { display: none }")
        t.confere([c for c in pg.evaluate("__carimbos") if "FUGIU" in c], f"{tela}: carimbo da fuga")


def teste_escada_de_um_a_seis_e_a_quebra(t):
    """Cada palpite seguido com uma abertura tática sobe um degrau (câmera, faixa, segunda câmera e vogais
    rastreadas, holofote, último aviso com alarme e a Operação Vogal); errar o 6º dá DETIDO. Uma palavra fora
    da lista quebra a sequência e o cenário desce aos poucos."""
    pg = _abrir(t)
    _partida(pg)
    t.palpitar(pg, ABERTURAS[0])
    t.igual(pg.evaluate(NIVEL), 1, "1º degrau")
    t.igual(pg.evaluate(MONITOR), "PADRÃO SUSPEITO", "o monitor desconfia")
    t.confere(pg.evaluate(f"getComputedStyle({CAMERA}.querySelector('.ds-head')).animationName") == "none", "a câmera para de girar e mira o tabuleiro")
    t.igual(pg.evaluate("__carimbos"), ["INFRAÇÃO REGISTRADA ABERTURA VOCÁLICA"], "carimbo da infração na abertura")
    _teclado_usavel(t, pg, "1º degrau")

    t.palpitar(pg, ABERTURAS[1])
    t.igual(pg.evaluate(NIVEL), 2, "2º degrau")
    t.confere(pg.evaluate("document.querySelector('.ds-hud .ds-falante.on') !== null"), "a faixa do alto-falante passa")
    t.igual(pg.evaluate("document.querySelector('.ds-hud .ds-falante').textContent"), "CIDADÃO, MANTENHA AS CONSOANTES.", "fala da faixa")
    t.igual(pg.evaluate(FICHA), "SOB OBSERVAÇÃO", "a placa: sob observação")
    t.confere("SOB OBSERVAÇÃO" in pg.evaluate(TARJA), "no celular, a tarja mostra a ficha do cidadão")

    t.palpitar(pg, ABERTURAS[2])
    t.igual(pg.evaluate(NIVEL), 3, "3º degrau")
    pg.wait_for_function("getComputedStyle(document.querySelector('.ds-hud .ds-cam.c2')).opacity === '1'", timeout=3000)
    t.confere(pg.evaluate("'dsRastreio' in document.documentElement.dataset"), "vogais rastreadas")
    etiqueta = "(k) => getComputedStyle(document.querySelector(`#kb .k[data-k='${k}']`), '::before').content"
    t.igual(pg.evaluate(etiqueta, "A"), '"◉"', "a vogal ganha a etiqueta (celular: só o sinal)")
    t.igual(pg.evaluate(etiqueta, "B"), "none", "consoante sem etiqueta")
    t.confere(pg.evaluate("document.querySelector('#kb .k[data-k=\"U\"]').className.split(' ').some(c => ['c', 'p', 'a'].includes(c))"),
              "a cor de estado da vogal continua")
    pg.click("#kb .k[data-k='A']")
    t.igual(pg.evaluate("game.cur.replace(/ /g, '')"), "A", "a tecla da vogal funciona")
    pg.keyboard.press("Backspace")
    pg.set_viewport_size({"width": 1366, "height": 768})
    t.igual(pg.evaluate(etiqueta, "E"), '"RASTREADA"', "no computador, a etiqueta inteira")
    pg.set_viewport_size({"width": 390, "height": 844})

    t.palpitar(pg, ABERTURAS[3])
    t.igual(pg.evaluate(NIVEL), 4, "4º degrau")
    t.confere(pg.evaluate(MONITOR).startswith("ROSTO RECONHECIDO · "), "rosto reconhecido, com o ID")
    t.confere(pg.evaluate(f"getComputedStyle({CAMADA}.querySelector('.ds-spot')).animationName") == "ds-spot", "o holofote varre o tabuleiro")

    t.palpitar(pg, ABERTURAS[4])
    t.igual(pg.evaluate(NIVEL), 5, "5º degrau")
    t.igual(pg.evaluate(MONITOR), "ÚLTIMO AVISO", "último aviso")
    t.confere("ÚLTIMO AVISO" in pg.evaluate("__carimbos"), "carimbo do último aviso")
    t.confere("alarme" in pg.evaluate("__sons"), "alarme curto")
    t.confere(pg.evaluate(f"getComputedStyle({CAMADA}.querySelector('.ds-hazard')).animationName") == "ds-pisca", "as faixas piscam")
    _teclado_usavel(t, pg, "5º degrau")
    pg.evaluate("soundOn = false; __sons.length = 0")

    t.palpitar(pg, ABERTURAS[5])
    t.igual(pg.evaluate(NIVEL), 6, "Operação Vogal")
    t.confere(pg.evaluate(f"getComputedStyle({CAMADA}.querySelector('.ds-dark')).opacity") != "0", "as luzes apagam")
    t.confere("DETIDO" in " ".join(pg.evaluate("__carimbos")), "errou o 6º: DETIDO")
    t.confere(not [c for c in pg.evaluate("__carimbos") if "REPROVADO" in c], "sem o REPROVADO por cima")
    ficha = pg.evaluate("store.get('cidadao')")
    t.confere(ficha["n"] >= 10 and ficha["pendente"] == "inimigo", f"a ficha vai a inimigo, com interrogatório: {ficha}")
    pg.wait_for_selector("#md .ds-interrog", timeout=6000)

    # a quebra: fora da lista, desce um degrau por vez
    _partida(pg)
    t.igual(pg.evaluate(NIVEL), 0, "partida nova: cenário normal")
    t.palpitar(pg, ABERTURAS[0])
    t.palpitar(pg, ABERTURAS[1])
    t.palpitar(pg, ABERTURAS[2])
    t.igual(pg.evaluate(NIVEL), 3, "três seguidas")
    t.palpitar(pg, "PRATA")
    t.igual(pg.evaluate(NIVEL), 2, "fora da lista: desce um degrau de cada vez")
    pg.wait_for_function(f"{NIVEL} === 0", timeout=6000)
    t.confere(pg.evaluate("!('dsRastreio' in document.documentElement.dataset)"), "as vogais deixam de ser rastreadas")
    t.palpitar(pg, ABERTURAS[3])
    t.igual(pg.evaluate(NIVEL), 1, "recomeça do 1º")
    t.igual(t.erros, [], "sem erros")


def teste_fugiu_da_vigilancia(t):
    """Acertar no 6º com as seis aberturas: carimbo "Fugiu da vigilância", as câmeras perdem o sinal e a
    ficha ganha o status FORAGIDO, que vence os outros; sem interrogatório."""
    pg = _abrir(t, ficha="{n: 6}")
    _partida(pg, ABERTURAS[5])
    for palavra in ABERTURAS[:5]:
        t.palpitar(pg, palavra)
    t.palpitar(pg, ABERTURAS[5])
    t.confere([c for c in pg.evaluate("__carimbos") if "FUGIU" in c and "vigilância" in c], f"carimbo da fuga: {pg.evaluate('__carimbos')}")
    t.confere(pg.evaluate(f"{CAMADA}.classList.contains('fugiu')"), "as câmeras perdem o sinal")
    t.igual(pg.evaluate(MONITOR), "SEM SINAL", "monitor sem sinal")
    t.igual(pg.evaluate("store.get('cidadao').foragido"), True, "ficha: foragido")
    t.igual(pg.evaluate(FICHA), "FORAGIDO", "FORAGIDO na placa")
    pg.wait_for_function("isModalOpen()", timeout=6000)
    t.confere(not pg.evaluate("!!document.querySelector('#md .ds-interrog')"), "foragido não passa pelo interrogatório")


def teste_ficha_do_cidadao_e_status(t):
    """Cada abertura tática entre partidas conta na ficha e muda o status da placa: advertido (1), sob
    observação (3), suspeito (5), inimigo do vocabulário (10); FORAGIDO vence os outros. Abrir com outra
    palavra não conta."""
    pg = _abrir(t, largura=1366, altura=768)
    for antes, depois, status in ((0, 1, "ADVERTIDO"), (1, 2, "ADVERTIDO"), (2, 3, "SOB OBSERVAÇÃO"),
                                  (4, 5, "SUSPEITO"), (9, 10, "INIMIGO DO VOCABULÁRIO")):
        pg.evaluate(f"store.set('cidadao', {{n: {antes}, interrog: {{suspeito: 'confesso', inimigo: 'confesso'}}}})")
        _partida(pg)
        t.palpitar(pg, ABERTURAS[0])
        t.igual(pg.evaluate("store.get('cidadao').n"), depois, f"{antes} → {depois} aberturas")
        t.igual(pg.evaluate(FICHA), status, f"{depois}: {status}")
        t.confere("INFRAÇÃO REGISTRADA ABERTURA VOCÁLICA" in pg.evaluate("__carimbos"), f"{depois}: carimbo da infração")
    _partida(pg)
    t.palpitar(pg, "PRATA")
    t.palpitar(pg, ABERTURAS[0])
    t.igual(pg.evaluate("store.get('cidadao').n"), 10, "abertura tática só conta no 1º palpite")
    pg.evaluate("store.set('cidadao', {n: 10, foragido: true, mentiroso: true})")
    _partida(pg)
    t.igual(pg.evaluate(FICHA), "FORAGIDO · MENTIROSO", "FORAGIDO vence os outros (com a marca de mentiroso)")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('.decor-distopia .ds-plate.id')).display") != "none", "placa à vista")


def _vencer_com_tatica(t, pg):
    """Abre com uma abertura tática e acerta no 2º palpite."""
    _partida(pg)
    t.palpitar(pg, ABERTURAS[0])
    t.palpitar(pg, "PRATO")


def teste_interrogatorio_tres_respostas_sem_repetir(t):
    """Ficha em "suspeito" e vitória com a tática: o interrogatório abre no fim, antes do resultado, no
    cartão do recado, com foco e teclado; cada resposta tem carimbo e fala e fica guardada; a mesma etapa
    não pergunta de novo; fechar segue para o resultado."""
    pg = _abrir(t, ficha="{n: 4}")
    _vencer_com_tatica(t, pg)
    pg.wait_for_selector("#md .ds-interrog", timeout=6000)
    t.igual(pg.evaluate("document.getElementById('md').getAttribute('role')"), "dialog", "janela com papel de diálogo")
    t.igual(pg.evaluate("document.getElementById(document.getElementById('md').getAttribute('aria-labelledby')).textContent"),
            "Sala de interrogatório", "nome da janela")
    t.confere("Por que tantas vogais, cidadão?" in pg.evaluate("document.getElementById(document.getElementById('md').getAttribute('aria-describedby')).textContent"),
              "a pergunta descreve a janela")
    t.confere(pg.evaluate("document.querySelector('#md .ds-cena').getAttribute('aria-hidden')") == "true", "a cena é enfeite")
    respostas = pg.evaluate("[...document.querySelectorAll('#md [data-ds-resp]')].map(b => b.textContent)")
    t.igual(respostas, ["Foi coincidência.", "Eu confesso.", "As vogais são do povo!"], "três respostas")
    t.igual(pg.evaluate("document.activeElement.dataset.dsResp"), "coincidencia", "o foco começa na primeira resposta")
    for _ in range(6):
        pg.keyboard.press("Tab")
    t.confere(pg.evaluate("document.getElementById('md').contains(document.activeElement)"), "o foco fica na janela")
    pg.evaluate("document.querySelector('#md [data-ds-resp=coincidencia]').focus()")
    pg.keyboard.press("Enter")
    pg.wait_for_selector("#md .ds-carimbo-cena", timeout=3000)
    t.igual(pg.evaluate("document.querySelector('#md .ds-carimbo-cena').textContent"), "MENTIROSO", "carimbo da coincidência")
    t.confere("“Claro. Coincidência.”" in t.texto_modal(pg), "fala do fiscal")
    pg.wait_for_function("document.getElementById('sr').textContent.includes('Claro. Coincidência.')", timeout=2000)  # lido pelo leitor de tela
    ficha = pg.evaluate("store.get('cidadao')")
    t.confere(ficha["interrog"] == {"suspeito": "coincidencia"} and ficha["mentiroso"], f"a escolha fica guardada: {ficha}")
    pg.keyboard.press("Enter")
    pg.wait_for_selector("#md .end-top", timeout=4000)
    t.confere(not pg.evaluate("!!document.querySelector('#md .ds-interrog')"), "segue para o resultado")
    t.igual(pg.evaluate(FICHA), "SUSPEITO · MENTIROSO", "a ficha marcada como mentiroso")

    _vencer_com_tatica(t, pg)
    pg.wait_for_selector("#md .end-top", timeout=6000)
    t.confere(not pg.evaluate("!!document.querySelector('#md .ds-interrog')"), "a mesma etapa não pergunta de novo")

    # próxima etapa (inimigo): confessa pelo teclado e a ficha volta a advertido
    pg.evaluate("store.set('cidadao', Object.assign(store.get('cidadao'), {n: 9}))")
    _vencer_com_tatica(t, pg)
    pg.wait_for_selector("#md .ds-interrog", timeout=6000)
    pg.keyboard.press("Tab")
    t.igual(pg.evaluate("document.activeElement.dataset.dsResp"), "confesso", "Tab leva à segunda resposta")
    pg.keyboard.press("Enter")
    pg.wait_for_selector("#md .ds-carimbo-cena", timeout=3000)
    t.igual(pg.evaluate("document.querySelector('#md .ds-carimbo-cena').textContent"), "PERDOADO", "carimbo da confissão")
    t.confere("Confissão aceita. Volte às consoantes, cidadão." in t.texto_modal(pg), "fala da confissão")
    ficha = pg.evaluate("store.get('cidadao')")
    t.confere(ficha["n"] == 1 and not ficha["mentiroso"] and ficha["interrog"]["inimigo"] == "confesso", f"perdoado: {ficha}")
    pg.keyboard.press("Escape")
    pg.wait_for_selector("#md .end-top", timeout=4000)
    t.igual(pg.evaluate(FICHA), "ADVERTIDO", "volta a advertido")

    # a escolha rebelde, em outro aparelho
    pg2 = _abrir(t, ficha="{n: 4}")
    _vencer_com_tatica(t, pg2)
    pg2.wait_for_selector("#md .ds-interrog", timeout=6000)
    pg2.click("#md [data-ds-resp=povo]")
    pg2.wait_for_selector("#md .ds-carimbo-cena", timeout=3000)
    t.igual(pg2.evaluate("document.querySelector('#md .ds-carimbo-cena').textContent"), "SUBVERSIVO", "carimbo da rebeldia")
    t.confere("Silêncio! Ninguém aqui ouviu isso." in t.texto_modal(pg2), "fala da rebeldia")
    t.igual(pg2.evaluate("store.get('cidadao').resist"), 0, "a Resistência começa")
    pg2.screenshot(path="/tmp/disto-interrogatorio.png")
    t.igual(t.erros, [], "sem erros")


def teste_interrogatorio_fechado_sem_resposta_volta_depois(t):
    """Detido na Operação Vogal: o interrogatório abre no fim; fechar sem responder segue para o resultado e
    ele volta no próximo fim de partida (nunca no meio dela)."""
    pg = _abrir(t)
    _partida(pg)
    for palavra in ABERTURAS:
        t.palpitar(pg, palavra)
    pg.wait_for_selector("#md .ds-interrog", timeout=6000)
    pg.keyboard.press("Escape")
    pg.wait_for_selector("#md .end-top", timeout=4000)
    t.igual(pg.evaluate("store.get('cidadao').pendente"), "inimigo", "fica pendente")
    _partida(pg)
    t.palpitar(pg, "PRATA")
    t.confere(not pg.evaluate("isModalOpen()"), "nada abre no meio da partida")
    t.palpitar(pg, "PRATO")
    pg.wait_for_selector("#md .ds-interrog", timeout=6000)
    t.confere(pg.evaluate("game.over"), "abre só com a partida acabada")


def teste_resistencia_por_etapas_palavra_nova_e_variante(t):
    """Depois da escolha rebelde, uma etapa por partida: pichação, outra pichação e a câmera falhando, a
    câmera quebrada com faísca, a placa riscada e a pichação com a pista. A palavra nova liga a variante
    Resistência na hora (com Desfazer), com cartazes e carimbos próprios e sem vigilância."""
    pg = _abrir(t, ficha="{n: 5, interrog: {suspeito: 'povo'}, resist: 0}")
    visivel = "(sel) => getComputedStyle(document.querySelector(sel)).display !== 'none'"
    _partida(pg)
    t.confere(not pg.evaluate(visivel, ".decor-distopia .ds-pich.g1"), "antes da primeira partida, nada pichado")
    esperado = {
        1: (".decor-distopia .ds-pich.g1", "AS VOGAIS SÃO DO POVO"),
        2: (".decor-distopia .ds-pich.g2", "A, E, I, O, U LIVRES"),
        3: (".ds-hud .ds-faisca", ""),
        4: (".ds-hud .ds-setor", "SETOR 7"),
        5: (".ds-hud .ds-pista", "_ I _ E _ _ A _ E"),
    }
    for etapa in range(1, 7):
        t.palpitar(pg, "PRATO")
        pg.wait_for_selector("#md .end-top", timeout=6000)
        _partida(pg)
        t.igual(pg.evaluate("store.get('cidadao').resist"), min(etapa, 5), f"partida {etapa}: etapa da Resistência")
        sel, texto = esperado[min(etapa, 5)]
        t.confere(pg.evaluate(f"{CAMADA}.classList.contains('rs{min(etapa, 5)}')"), f"etapa {etapa} no cenário")
        t.confere(pg.evaluate(visivel, sel), f"etapa {etapa}: {sel} à vista")
        if texto:
            t.confere(texto in pg.evaluate(f"document.querySelector('{sel}').innerText.replace(/\\s+/g, ' ')"), f"etapa {etapa}: {texto}")
        if etapa == 2:
            t.igual(pg.evaluate(f"getComputedStyle({CAMERA}).animationName"), "ds-falha", "a câmera falha")
        if etapa == 3:
            t.igual(pg.evaluate(MONITOR), "SEM SINAL", "câmera quebrada: sem sinal")
            t.igual(pg.evaluate(f"getComputedStyle({CAMERA}.querySelector('.led')).opacity"), "0", "sem a luz de gravação")
        if etapa == 4:
            t.confere(pg.evaluate(f"getComputedStyle(document.querySelector('{sel}'), '::after').content") != "none", "placa riscada")
            t.confere(_aparece(pg, sel), "a placa riscada à vista no celular")
    t.confere("ESCREVA O RESTO" in pg.evaluate(TARJA), "a pista diz o que fazer")
    t.confere(_aparece(pg, ".ds-hud .ds-pista"), "no celular, a pista à vista (não atrás do teclado)")

    pg.keyboard.type("LIBER" + "DADE")
    pg.wait_for_timeout(300)
    t.confere("Tema Resistência ativado" in pg.inner_text("#toasts"), "aviso do tema ativado, com Desfazer")
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "resistencia", "liga na hora")
    pg.wait_for_function("shownThemeFx() === THEME_FX.resistencia && !!document.querySelector('.decor-resistencia.ds-resistencia .ds-cartaz')", timeout=8000)
    t.confere("s-resistencia" in pg.evaluate("store.get('conquistas', {})"), "conquista secreta")
    t.igual(pg.evaluate("game.cur.trim()"), "", "a palavra não gasta tentativa")
    pg.set_viewport_size({"width": 1366, "height": 768})
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('.ds-resistencia .ds-cartaz.c1')).display") != "none", "cartazes nas telas largas")
    pg.screenshot(path="/tmp/disto-resistencia-1366x768.png")
    pg.evaluate("__carimbos.length = 0; store.set('cidadao', Object.assign(store.get('cidadao'), {n: 5}))")
    _partida(pg)
    pg.keyboard.type("QQQQQ")
    pg.keyboard.press("Enter")
    t.igual(pg.evaluate("__carimbos"), ["CENSURADO"], "CENSURADO no lugar de NEGADO")
    for _ in range(5):
        pg.keyboard.press("Backspace")
    t.palpitar(pg, ABERTURAS[0])
    t.igual(pg.evaluate("document.querySelector('.decor-resistencia').classList.contains('nv1')"), False, "na variante, sem vigilância")
    t.igual(pg.evaluate("store.get('cidadao').n"), 5, "a ficha não conta na variante")
    t.palpitar(pg, "PRATO")
    t.confere([c for c in pg.evaluate("__carimbos") if "LIBERTO" in c], f"LIBERTO no lugar de APROVADO: {pg.evaluate('__carimbos')}")
    pg.wait_for_selector("#md .end-top", timeout=6000)
    t.confere(not pg.evaluate("!!document.querySelector('#md .ds-interrog')"), "sem interrogatório na variante")
    t.igual(t.erros, [], "sem erros")


def teste_versao_parada_mostra_textos_sem_movimento(t):
    """Com "Reduzir animações": a escada, a ficha e a Resistência mostram os mesmos textos e carimbos, sem nada
    se mexendo (holofote parado sobre o tabuleiro, faixa parada, sem faísca)."""
    pg = _abrir(t, ficha="{n: 5, interrog: {suspeito: 'povo'}, resist: 5}")
    pg.evaluate("a11y.motion = true; applyAccessibility()")
    _partida(pg)
    t.confere("_ I _ E _ _ A _ E" in pg.evaluate(TARJA), "a pista à vista no celular")
    animando = f"[...{CAMADA}.querySelectorAll('*'), ...document.querySelectorAll('.ds-hud, .ds-hud *')].filter(e => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).display !== 'none').length"
    for palavra in ABERTURAS[:5]:
        t.palpitar(pg, palavra)
    t.igual(pg.evaluate(NIVEL), 5, "5º degrau parado")
    t.igual(pg.evaluate(animando), 0, "nada se mexe no 5º degrau")
    t.confere("ÚLTIMO AVISO" in pg.evaluate("__carimbos"), "o carimbo aparece, parado")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('.ds-hud .ds-faisca')).display") == "none", "sem faísca")
    t.confere("PALPITES" not in pg.evaluate(TARJA) and "ÚLTIMO AVISO" in pg.evaluate(TARJA), "na suspeita, a tarja mostra o degrau")

    t.palpitar(pg, ABERTURAS[5])
    t.confere("DETIDO" in " ".join(pg.evaluate("__carimbos")), "DETIDO parado")
    t.igual(pg.evaluate(animando), 0, "nada se mexe na Operação Vogal")
    pg.wait_for_selector("#md .ds-interrog", timeout=6000)
    t.igual(pg.evaluate("[...document.querySelectorAll('#md .ds-interrog *')].filter(e => getComputedStyle(e).animationName !== 'none').length"), 0,
            "interrogatório parado")


def teste_nada_fora_do_tema_distopia(t):
    """Com outro tema, as aberturas táticas não mexem em nada (nem ficha, nem teclado, nem interrogatório);
    trocar de tema no meio da escada tira as etiquetas das vogais."""
    pg = _abrir(t, tema="neon", ficha=None)
    _partida(pg)
    for palavra in ABERTURAS[:3]:
        t.palpitar(pg, palavra)
    t.palpitar(pg, "PRATO")
    pg.wait_for_selector("#md .end-top", timeout=6000)
    t.igual(pg.evaluate("store.get('cidadao', null)"), None, "outro tema: nenhuma ficha")
    t.confere(pg.evaluate("!('dsRastreio' in document.documentElement.dataset)"), "outro tema: teclado comum")
    pg.evaluate("secrets.unlocked.push('distopia'); store.set('skin', 'distopia'); applySkin('distopia')")
    pg.wait_for_function("shownThemeFx() === THEME_FX.distopia", timeout=8000)
    _partida(pg)
    for palavra in ABERTURAS[:3]:
        t.palpitar(pg, palavra)
    t.confere(pg.evaluate("'dsRastreio' in document.documentElement.dataset"), "Distopia: vogais rastreadas")
    pg.evaluate("store.set('skin', 'neon'); applySkin('neon')")
    pg.wait_for_function("shownThemeFx() === THEME_FX.neon", timeout=8000)
    pg.wait_for_timeout(800)
    t.confere(pg.evaluate("!('dsRastreio' in document.documentElement.dataset)"), "trocou de tema: etiquetas somem")
    t.igual(pg.evaluate("document.querySelectorAll('.ds-hud').length"), 0, "trocou de tema: nada da Distopia sobre o jogo")
    pg.evaluate("store.set('secrets', secrets); store.set('skin', 'distopia'); applySkin('distopia')")
    pg.reload()
    pg.wait_for_function("!!document.querySelector('.ds-hud.ds-tarja:not([hidden]) b') && document.querySelector('.ds-hud.ds-tarja b').textContent !== ''", timeout=8000)
    t.igual(pg.evaluate("document.querySelectorAll('.ds-hud').length"), 3, "reabrindo no tema: as peças entram uma vez só")
    pg.evaluate("store.set('skin', 'neon'); applySkin('neon')")
    pg.wait_for_function("shownThemeFx() === THEME_FX.neon && !document.querySelector('.ds-hud')", timeout=8000)
    pg.evaluate("closeModal(); setMode('classic')")
    pg.wait_for_timeout(300)
    _teclado_usavel(t, pg, "depois de trocar de tema")


def teste_contraste_das_pecas_da_vigilancia(t):
    """Texto das peças novas sobre o fundo delas: etiqueta das vogais, placa do cidadão, faixa, ficha da cena
    e carimbos do interrogatório (4,5:1)."""
    pg = _abrir(t, ficha="{n: 4}")
    contraste = """([sel, pseudo]) => { const e = document.querySelector(sel), s = getComputedStyle(e, pseudo || null);
      const rgb = c => c.match(/[\\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
      const lum = c => { const [r, g, b] = rgb(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      let fundo = s.backgroundColor, el = e;
      while (/rgba\\(.*, 0\\)|transparent/.test(fundo) && el.parentElement) { el = el.parentElement; fundo = getComputedStyle(el).backgroundColor; }
      const [a, b] = [lum(s.color), lum(fundo)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); }"""
    _partida(pg)
    for palavra in ABERTURAS[:3]:
        t.palpitar(pg, palavra)
    pecas = [("#kb .k[data-k='A']", "::before"), (".decor-distopia .ds-plate.id em", ""), (".ds-hud .ds-falante b", ""),
             (".ds-hud [data-ds-tarja-cam]", ""), (".ds-hud [data-ds-tarja-ficha]", "")]
    for sel, pseudo in pecas:
        r = pg.evaluate(contraste, [sel, pseudo])
        t.confere(r >= 4.5, f"{sel}{pseudo}: contraste {r:.2f}")
    t.palpitar(pg, "PRATO")
    pg.wait_for_selector("#md .ds-interrog", timeout=6000)
    for sel in ("#md .ds-pasta", "#md .cf-tx"):
        r = pg.evaluate(contraste, [sel, ""])
        t.confere(r >= 4.5, f"{sel}: contraste {r:.2f}")
    for resp in ("coincidencia",):
        pg.click(f"#md [data-ds-resp={resp}]")
        pg.wait_for_selector("#md .ds-carimbo-cena", timeout=3000)
        r = pg.evaluate(contraste, ["#md .ds-carimbo-cena", ""])
        t.confere(r >= 4.5, f"carimbo {resp}: contraste {r:.2f}")
