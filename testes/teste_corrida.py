"""Modo Speedrun (js/corrida.js): cronômetro, divisões, recordes e layout. Tudo local."""


def _corrida(t, pg, cat="5", letras=5, pular=False):
    """Abre o Speedrun na categoria pedida, com a lista completa já carregada."""
    pg.wait_for_function("fullDictionary", timeout=15000)
    pg.evaluate(f"""closeModal(); Object.assign(raceCfg, {{ cat: '{cat}', len: {letras}, pular: {'true' if pular else 'false'} }});
      store.set('corridaCfg', raceCfg); setMode('corrida')""")
    pg.wait_for_timeout(300)


def _acertar(pg, esperar=700):
    """Digita a resposta da palavra da vez e envia."""
    pg.keyboard.type(pg.evaluate("game.ans.n"))
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(esperar)


def _terminar(t, pg, palavras):
    for _ in range(palavras):
        _acertar(pg)
    pg.wait_for_function("isModalOpen() && document.querySelector('.cr-fim')", timeout=5000)


def _tempo(pg):
    return pg.inner_text("#crTempo")


def teste_cronometro_parado_ate_a_primeira_letra(t):
    pg = t.pagina()
    _corrida(t, pg)
    t.igual(_tempo(pg), "00:00.00", "antes de digitar, o cronômetro fica parado")
    t.confere("O tempo começa na primeira letra" in pg.inner_text("#corrida"), "a dica aparece no painel")
    t.esperar_relogio(pg, 700)                          # relógio de verdade: o cronômetro usa performance.now()
    t.igual(_tempo(pg), "00:00.00", "esperar não faz o tempo andar")
    t.igual(pg.evaluate("game.corrida.fase"), "pronto", "a corrida ainda não começou")
    t.confere(pg.evaluate("document.querySelector('#hints').style.display === 'none'"), "sem dicas no Speedrun")
    pg.keyboard.type("A")
    t.esperar_relogio(pg, 600)
    t.igual(pg.evaluate("game.corrida.fase"), "correndo", "a primeira letra começa a corrida")
    primeiro = _tempo(pg)
    t.confere(primeiro != "00:00.00", f"o cronômetro anda depois da primeira letra: {primeiro}")
    t.esperar_relogio(pg, 500)
    t.confere(_tempo(pg) > primeiro, "e continua andando (requestAnimationFrame)")
    t.confere(len(_tempo(pg)) == 8 and _tempo(pg)[2] == ":" and _tempo(pg)[5] == ".", f"formato mm:ss.cc: {_tempo(pg)}")


def teste_primeira_letra_pelo_teclado_da_tela(t):
    pg = t.pagina()
    _corrida(t, pg)
    pg.click("#kb [data-k=E]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.corrida.fase"), "correndo", "o teclado da tela também começa a corrida")


def teste_acertar_cria_divisao_e_terminar_grava_recorde(t):
    pg = t.pagina()
    _corrida(t, pg)
    antes = pg.evaluate("JSON.stringify(store.get('stats', {}))")
    _acertar(pg)
    t.igual(pg.evaluate("game.corrida.divs.length"), 1, "acertar cria uma divisão")
    t.igual(pg.evaluate("game.g.length"), 0, "a próxima palavra vem na hora")
    t.confere(not pg.evaluate("game.over"), "a corrida continua")
    t.confere(pg.evaluate("document.querySelectorAll('#corrida .cr-curta .cr-div').length") >= 1, "a divisão aparece no painel")
    _terminar(t, pg, 4)
    texto = t.texto_modal(pg)
    t.confere("NOVO RECORDE!" in texto, f"a primeira corrida terminada é recorde: {texto[:200]!r}")
    rec = pg.evaluate("store.get('corrida')['5-5']")
    t.igual(len(rec["pb"]["divs"]), 5, "o recorde guarda as 5 divisões")
    t.igual(rec["corridas"], 1, "conta a corrida")
    t.igual(rec["terminadas"], 1, "e a corrida terminada")
    t.igual(len(rec["ultimos"]), 1, "guarda o tempo nos últimos")
    t.igual(len(rec["ouro"]), 5, "guarda a melhor divisão de cada posição")
    t.igual(pg.evaluate("JSON.stringify(store.get('stats', {}))"), antes, "não mexe nas estatísticas do Clássico")
    t.confere(pg.evaluate("store.get('game', {}).mode") != "corrida", "a corrida nunca é guardada como partida")
    compartilhado = pg.evaluate("raceShareText()")
    t.confere(compartilhado.startswith("Letrada · Speedrun · 5 palavras · 5 letras"), compartilhado)
    palavras = pg.evaluate("game.corrida.divs.map(d => d.w)")
    t.confere(not any(p in compartilhado.upper() for p in palavras), "o texto não mostra as palavras")
    t.confere(all(p in texto for p in palavras), "a janela de fim mostra a palavra de cada divisão")
    t.confere(pg.evaluate("ACHIEVEMENTS.some(a => a.id === 'corrida') && savedAchievements().corrida"), "conquista Corredor")
    pg.wait_for_timeout(1200)
    pg.screenshot(path="/tmp/speedrun-fim.png")


def teste_segunda_corrida_mostra_diferenca_e_divisao_de_ouro(t):
    pg = t.pagina()
    _corrida(t, pg)
    # recorde de mentira: divisões lentas (5 s cada) e uma melhor divisão inalcançável na 2ª posição
    pg.evaluate("""store.set('corrida', { '5-5': { pb: { ms: 25000, n: 5, divs: [5000, 10000, 15000, 20000, 25000], palavras: [], d: '2026-12-20' },
      ouro: [4000, 1, 4000, 4000, 4000], corridas: 1, terminadas: 1, ultimos: [] } }); newGame('corrida')""")
    pg.wait_for_timeout(200)
    _acertar(pg)
    linha = pg.query_selector("#corrida .cr-curta .cr-div")
    t.confere("cr-ouro" in linha.get_attribute("class"), "mais rápido que a melhor divisão: ouro")
    t.confere(pg.inner_text("#corrida .cr-curta .cr-div .cr-d").startswith("−"), "à frente do recorde: diferença negativa")
    _acertar(pg)
    segunda = pg.query_selector_all("#corrida .cr-curta .cr-div")[1]
    classe = segunda.get_attribute("class")
    t.confere("cr-frente" in classe and "cr-ouro" not in classe, f"sem ouro, mas na frente (verde): {classe}")
    cor = pg.evaluate("getComputedStyle(document.querySelectorAll('#corrida .cr-curta .cr-div .cr-d')[1]).color")
    t.igual(cor, "rgb(74, 222, 128)", "a diferença à frente fica verde")
    # agora atrás do recorde: um recorde rapidíssimo
    pg.evaluate("""store.set('corrida', { '5-5': { pb: { ms: 5, n: 5, divs: [1, 2, 3, 4, 5], palavras: [], d: '2026-12-20' },
      ouro: [1, 1, 1, 1, 1], corridas: 1, terminadas: 1, ultimos: [] } }); newGame('corrida')""")
    pg.wait_for_timeout(200)
    _acertar(pg)
    linha = pg.query_selector("#corrida .cr-curta .cr-div")
    t.confere("cr-atras" in linha.get_attribute("class"), f"atrás do recorde: vermelho: {linha.get_attribute('class')} {pg.evaluate('JSON.stringify(game.corrida.divs)')}")
    t.confere(pg.inner_text("#corrida .cr-curta .cr-div .cr-d").startswith("+"), "diferença positiva")
    cor = pg.evaluate("getComputedStyle(document.querySelector('#corrida .cr-curta .cr-div .cr-d')).color")
    t.igual(cor, "rgb(255, 118, 118)", "a diferença atrás fica vermelha")


def teste_errar_perde_a_corrida(t):
    pg = t.pagina()
    _corrida(t, pg)
    _acertar(pg)
    for _ in range(pg.evaluate("availableRows()")):
        t.palpitar(pg, t.outra_palavra(pg), esperar=700)
    pg.wait_for_function("isModalOpen() && document.querySelector('.cr-fim')", timeout=5000)
    texto = t.texto_modal(pg)
    t.confere("Corrida perdida" in texto and "A palavra era" in texto, f"fim com a palavra: {texto[:200]!r}")
    rec = pg.evaluate("store.get('corrida')['5-5']")
    t.igual(rec["terminadas"], 0, "corrida perdida não conta como terminada")
    t.igual(rec["pb"], None, "nem vira recorde")
    t.igual(pg.evaluate("document.querySelector('#hAgain').innerText.trim()"), "Correr de novo", "botão para correr de novo")


def teste_pular_com_penalidade(t):
    pg = t.pagina()
    _corrida(t, pg, pular=True)
    for _ in range(pg.evaluate("availableRows()")):
        t.palpitar(pg, t.outra_palavra(pg), esperar=900)
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.corrida.divs.length"), 1, "a palavra errada vira uma divisão pulada")
    t.confere(pg.evaluate("game.corrida.divs[0].p && game.corrida.divs[0].ms >= 30000"), "com +30 s")
    t.confere(pg.evaluate("game.corrida.fase === 'correndo' && !game.over"), "e a corrida segue")


def teste_recomecar(t):
    pg = t.pagina()
    _corrida(t, pg)
    _acertar(pg)
    pg.click("#corrida [data-cr-restart]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.corrida.fase"), "pronto", "Recomeçar volta ao começo")
    t.igual(_tempo(pg), "00:00.00", "com o cronômetro zerado")
    pg.keyboard.type("AB")
    pg.evaluate("game.corrida.t0 -= 61000")                # já passou de 1 minuto
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    t.confere("Recomeçar a corrida?" in t.texto_modal(pg), f"depois de 1 minuto, Esc pede confirmação: {pg.evaluate('[game.corrida.fase, raceNow(game.corrida), isModalOpen()]')}")
    pg.click("#md [data-cf-ok]")
    pg.wait_for_timeout(200)
    t.igual(pg.evaluate("game.corrida.fase"), "pronto", "confirmado, recomeça")
    pg.keyboard.type("A")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    t.confere(not pg.evaluate("isModalOpen()") and pg.evaluate("game.corrida.fase") == "pronto", "antes de 1 minuto, Esc recomeça na hora")


def _errar(t, pg):
    """Gasta as tentativas da palavra da vez."""
    for _ in range(pg.evaluate("availableRows()")):
        t.palpitar(pg, t.outra_palavra(pg), esperar=700)
    pg.wait_for_function("isModalOpen() && document.querySelector('.cr-fim')", timeout=5000)


def teste_sobrevivencia_acaba_na_primeira_palavra_nao_acertada(t):
    pg = t.pagina()
    _corrida(t, pg, cat="sob", pular=True)
    t.confere(not pg.evaluate("game.corrida.pular"), "não há pulo na Sobrevivência")
    t.confere("O tempo começa na primeira letra" in pg.inner_text("#corrida"), "a dica aparece")
    vistas = []
    for _ in range(3):
        vistas.append(pg.evaluate("game.ans.n"))
        _acertar(pg)
    t.igual(pg.inner_text("#corrida .cr-feitas"), "3", "acertadas em destaque")
    texto = pg.inner_text("#corrida").lower()
    t.confere("média" in texto and "recorde" in texto, f"tempo médio e recorde no painel: {texto!r}")
    vistas.append(pg.evaluate("game.ans.n"))
    derrubou = pg.evaluate("wordDisplay(game.ans)")
    _errar(t, pg)
    t.igual(len(set(vistas)), 4, f"sem repetição: {vistas}")
    fim = t.texto_modal(pg)
    for trecho in ("Novo recorde!", "3 palavras", "Quem derrubou você", "média", "Correr de novo", "Compartilhar"):
        t.confere(trecho.lower() in fim.lower(), f"o fim mostra {trecho!r}: {fim[:300]!r}")
    t.confere(pg.evaluate("!!document.querySelector('#md .verbete')"), "com o significado da palavra")
    t.confere(derrubou.upper() in fim.upper().replace("\n", ""), f"a palavra {derrubou} aparece")
    rec = pg.evaluate("store.get('corrida')['sob-5']")
    t.igual([rec["pb"]["n"], rec["corridas"], rec["terminadas"], len(rec["ultimos"])], [3, 1, 0, 1], "recorde guardado no aparelho")
    texto = pg.evaluate("survivalShareText()")
    t.confere(texto.startswith("Letrada · Speedrun · Sobrevivência · 5 letras") and "🟩🟩🟩❌" in texto, texto)
    t.confere(not any(v in texto for v in vistas), "sem entregar as palavras")
    pg.click("#md [data-cr-rec]")
    pg.wait_for_timeout(200)
    recordes = t.texto_modal(pg)
    t.confere("3 palavras · média" in recordes and "Sobrevivência" in recordes, f"aparece nos recordes: {recordes[:300]!r}")
    t.confere("Pulos" not in recordes and "Divisões do recorde" not in recordes, "sem pulo nem divisões")


def teste_sobrevivencia_nao_repete_palavra(t):
    pg = t.pagina()
    _corrida(t, pg, cat="sob", letras=4)
    repetidas = pg.evaluate("""(() => { const vistas = [game.ans.n];
      for (let i = 0; i < 200; i++) { setRaceWord(); vistas.push(game.ans.n); }
      return vistas.length - new Set(vistas).size + vistas.filter(v => v.length !== 4).length; })()""")
    t.igual(repetidas, 0, "200 palavras de 4 letras, nenhuma repetida")
    # as duas últimas palavras da lista: a corrida termina em vez de repetir
    pg.evaluate("""newGame('corrida'); const todas = racePool(4).map(x => x.n).filter(n => n !== game.ans.n);
      game.corrida.usadas.push(...todas)""")
    _acertar(pg)
    pg.wait_for_function("isModalOpen() && document.querySelector('.cr-fim')", timeout=5000)
    t.confere("1 palavra" in t.texto_modal(pg), "acabaram as palavras: fim da corrida")


def teste_sobrevivencia_desistir_e_nao_parar_fora_da_aba(t):
    pg = t.pagina()
    _corrida(t, pg, cat="sob")
    _acertar(pg)
    antes = pg.evaluate("raceNow(game.corrida)")
    pg.evaluate("""Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'))""")
    t.esperar_relogio(pg, 600)
    pg.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))")
    t.confere(pg.evaluate("raceNow(game.corrida)") - antes >= 550, "o cronômetro não para fora da aba")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    t.confere("Recomeçar a corrida?" in t.texto_modal(pg), "com palavra acertada, Esc pede confirmação")
    pg.evaluate("closeModal()")
    pg.click("#corrida [data-cr-desistir]")
    t.confere("Desistir?" in t.texto_modal(pg), "desistir pede confirmação")
    pg.click("#md [data-cf-ok]")
    pg.wait_for_function("isModalOpen() && document.querySelector('.cr-fim')", timeout=5000)
    t.confere("Você desistiu nesta palavra" in t.texto_modal(pg), "o fim diz que desistiu")
    t.igual(pg.evaluate("store.get('corrida')['sob-5'].pb.n"), 1, "o que foi acertado vale")
    pg.click("#md [data-cr-again]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("[game.corrida.fase, game.corrida.divs.length, game.corrida.ref.n]"), ["pronto", 0, 1], "correr de novo")
    t.confere(pg.evaluate("!document.querySelector('#corrida [data-cr-desistir]')"), "antes de começar não há Desistir")


def teste_sobrevivencia_recorde_e_desempate(t):
    pg = t.pagina()
    _corrida(t, pg, cat="sob")

    def corrida(pb_n, pb_ms):
        pg.evaluate(f"""closeModal(); store.set('corrida', {{ 'sob-5': {{ pb: {{ n: {pb_n}, ms: {pb_ms}, d: '2026-12-01' }},
          ouro: [], corridas: 1, terminadas: 0, ultimos: [] }} }}); newGame('corrida')""")
        pg.wait_for_timeout(200)
        _acertar(pg)
        _errar(t, pg)
        return pg.evaluate("[game.corrida.novoRecorde, store.get('corrida')['sob-5'].pb.n, store.get('corrida')['sob-5'].pb.ms]")

    t.igual(corrida(2, 900000), [False, 2, 900000], "menos palavras não bate o recorde")
    novo = corrida(1, 900000)
    t.confere(novo[0] and novo[1] == 1 and novo[2] < 900000, f"empate em palavras com média menor: {novo}")
    t.igual(corrida(1, 1), [False, 1, 1], "empate com média maior fica o antigo")
    # outro número de letras tem recorde próprio
    t.igual(pg.evaluate("raceRecord('sob-6').pb"), None, "recorde por número de letras")


def teste_sobrevivencia_lista_limitada(t):
    pg = t.pagina(largura=1366, altura=768)
    _corrida(t, pg, cat="sob")
    for _ in range(8):
        _acertar(pg)
    linhas = pg.evaluate("[...document.querySelectorAll('#corrida .cr-toda .cr-div')].map(x => x.querySelector('.cr-n').textContent)")
    t.igual(linhas, ["5", "6", "7", "8", "9"], "só as últimas, com a atual")
    t.confere(pg.evaluate("document.querySelector('#corrida .cr-toda .cr-vez').offsetHeight > 0"), "a atual à vista")
    t.igual(pg.evaluate("document.querySelectorAll('#corrida .cr-curta .cr-div').length"), 2, "no celular, a última e a atual")
    t.igual(pg.inner_text("#corrida .cr-feitas"), "8", "o total continua contando")


def teste_tres_minutos_e_uma_palavra(t):
    pg = t.pagina()
    _corrida(t, pg, cat="3m")
    t.igual(_tempo(pg), "03:00.00", "os 3 minutos contam para baixo")
    _acertar(pg)
    pg.evaluate("game.corrida.t0 -= 181000")
    pg.wait_for_function("isModalOpen() && document.querySelector('.cr-fim')", timeout=4000)
    t.confere("1 palavra" in t.texto_modal(pg), "no fim, quantas palavras")
    t.igual(pg.evaluate("store.get('corrida')['3m-5'].pb.n"), 1, "recorde em palavras")
    _corrida(t, pg, cat="1")
    t.confere(pg.evaluate("document.querySelector('#corrida').classList.contains('cr-uma')"), "1 palavra: painel mínimo")
    _acertar(pg)
    pg.wait_for_function("isModalOpen() && document.querySelector('.cr-fim')", timeout=4000)
    t.igual(pg.evaluate("store.get('corrida')['1-5'].pb.divs.length"), 1, "1 palavra tem recorde próprio")


def teste_recordes_e_zerar(t):
    pg = t.pagina()
    _corrida(t, pg)
    pg.evaluate("""store.set('corrida', { '5-5': { pb: { ms: 25000, n: 5, divs: [5000, 10000, 15000, 20000, 25000], palavras: ['A','B','C','D','E'], d: '2026-12-20' },
      ouro: [4000, 4000, 4000, 4000, 4000], corridas: 3, terminadas: 2, ultimos: [{ ms: 25000, n: 5, d: '2026-12-20' }] } })""")
    pg.click("#corrida [data-cr-rec]")
    pg.wait_for_timeout(200)
    texto = t.texto_modal(pg)
    t.confere("25.00" in texto and "20.00" in texto and "3 · 2 terminadas" in texto, f"recorde, melhor possível e contagem: {texto[:300]!r}")
    pg.click("#md [data-cr-zerar]")
    t.confere("Zerar recordes?" in t.texto_modal(pg), "pede confirmação")
    pg.click("#md [data-cf-ok]")
    pg.wait_for_timeout(200)
    t.confere("5-5" not in pg.evaluate("store.get('corrida')"), "a categoria foi zerada")


def teste_nao_chama_o_servidor(t):
    ctx = t.contexto()
    pedidos = []
    ctx.on("request", lambda r: pedidos.append(r.url))
    pg = t.pagina(ctx)
    _corrida(t, pg)
    pg.wait_for_timeout(3000)                          # chamadas da abertura do jogo (visita, preço) já passaram
    pg.evaluate("window.__pedidos = []; const original = window.fetch; window.fetch = (...a) => { window.__pedidos.push(String((a[0] && a[0].url) || a[0])); return original(...a); }")
    pedidos.clear()
    _terminar(t, pg, 5)
    pg.wait_for_timeout(500)
    servidor = pg.evaluate("window.__pedidos.filter(u => u.includes(SERVER.url) || /rpc|supabase|workers\\.dev/.test(u))")
    t.igual(servidor, [], f"nenhum fetch ao servidor durante a corrida (houve: {pg.evaluate('window.__pedidos')})")
    fora = [u for u in pedidos if "supabase" in u or "workers.dev" in u or u.startswith("ws")]
    t.igual(fora, [], "nenhum pedido ao servidor")


def teste_versao_parada_com_reduzir_animacoes(t):
    pg = t.pagina()
    pg.evaluate("a11y.motion = true; applyAccessibility()")
    _corrida(t, pg)
    t.igual(pg.evaluate("raceRevealMs()"), pg.evaluate("animationMs(90)"), "sem animação, as peças não esperam")
    _acertar(pg, esperar=300)
    t.confere(not pg.evaluate("document.querySelector('#board').classList.contains('cr-troca')"), "a troca de palavra é direta")
    pg.evaluate("""store.set('corrida', {}); game.corrida.ref = null""")
    _terminar(t, pg, 4)
    anim = pg.evaluate("getComputedStyle(document.querySelector('.cr-novo .cr-fim-titulo'), '::after').display")
    t.igual(anim, "none", "o brilho do NOVO RECORDE some")
    t.confere("NOVO RECORDE!" in t.texto_modal(pg), "mas o destaque continua")


def _medidas(pg):
    return pg.evaluate("""(() => {
      const r = s => document.querySelector(s).getBoundingClientRect();
      const cr = r('#corrida'), board = r('#board'), kb = r('#kb'), wrap = r('#wrap');
      // .sr: rótulos só para o leitor de tela (recortados de propósito)
      const fora = [...document.querySelectorAll('#corrida *:not(.sr)')].filter(el => {
        const b = el.getBoundingClientRect();
        return b.width && (b.left < cr.left - 0.5 || b.right > cr.right + 0.5 || el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis');
      }).map(el => el.className);
      return { cr: cr.height, crBottom: cr.bottom, boardTop: board.top, boardBottom: board.bottom, kbTop: kb.top, kbBottom: kb.bottom,
        tile: parseFloat(getComputedStyle(document.querySelector('#board')).getPropertyValue('--t')), fora, altura: innerHeight, wrapBottom: wrap.bottom };
    })()""")


def teste_layout_no_celular(t):
    for largura, altura in ((360, 640), (390, 844), (430, 932)):
        pg = t.pagina(largura=largura, altura=altura)
        pg.wait_for_function("fullDictionary", timeout=15000)
        pg.wait_for_timeout(300)
        classico = _medidas(pg)["tile"]
        _corrida(t, pg)
        pg.keyboard.type("A")
        pg.evaluate("game.corrida.t0 -= 42170")
        pg.keyboard.press("Backspace")
        _acertar(pg)
        _acertar(pg)
        m = _medidas(pg)
        t.confere(m["fora"] == [], f"{largura}x{altura}: nada sai do painel: {m['fora']}")
        t.confere(m["crBottom"] <= m["boardTop"] + 1, f"{largura}x{altura}: o painel não cobre o tabuleiro")
        t.confere(m["boardBottom"] <= m["kbTop"] + 1 and m["kbBottom"] <= m["altura"], f"{largura}x{altura}: tabuleiro e teclado inteiros: {m}")
        t.confere(m["cr"] <= 84, f"{largura}x{altura}: painel compacto ({m['cr']}px)")
        # o Clássico ganhou a altura da linha de modo única e das dicas em pílulas; o painel do Speedrun
        # ocupa uma linha a mais (sem dicas): até 4 px menor, nunca menos
        t.confere(m["tile"] >= classico - 4, f"{largura}x{altura}: o tabuleiro não encolhe ({m['tile']} contra {classico} no Clássico)")
        if largura == 390:
            pg.screenshot(path="/tmp/speedrun-celular-390.png")


def teste_fora_do_modo_nada_muda(t):
    pg = t.pagina()
    pg.wait_for_function("fullDictionary", timeout=15000)
    antes = pg.evaluate("[document.querySelector('#board').getBoundingClientRect().height, document.querySelector('.bar').getBoundingClientRect().height]")
    t.confere(pg.evaluate("document.querySelector('#corrida').hidden"), "fora do modo, o painel fica escondido")
    _corrida(t, pg)
    t.confere(pg.evaluate("document.querySelector('.app').classList.contains('modo-corrida')"), "no modo, a classe própria liga o layout")
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(400)
    depois = pg.evaluate("[document.querySelector('#board').getBoundingClientRect().height, document.querySelector('.bar').getBoundingClientRect().height]")
    t.igual(depois, antes, "de volta ao Clássico, o tabuleiro e a barra têm a mesma altura")
    t.confere(not pg.evaluate("document.querySelector('.app').classList.contains('modo-corrida')"), "e a classe sai")
    t.confere(pg.evaluate("!document.documentElement.dataset.corrida"), "e a marca na raiz também")


def teste_sair_no_meio_perde_a_corrida(t):
    pg = t.pagina()
    _corrida(t, pg)
    _acertar(pg)
    pg.keyboard.type("AB")
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(300)
    t.confere("corrida" not in pg.evaluate("store.get('paused', {})"), "a corrida não fica pausada")
    pg.evaluate("setMode('corrida')")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.corrida.fase"), "pronto", "voltar começa uma corrida nova")
    t.igual(pg.evaluate("game.corrida.divs.length"), 0, "sem as divisões da anterior")


def teste_no_menu_de_modos_e_nos_temas(t):
    pg = t.pagina()
    pg.click("[data-more]")
    pg.click("#md [data-pick=corrida]")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.mode"), "corrida", "o Speedrun está nos Modos de jogo")
    t.igual(pg.inner_text("#modes .modo-nome").strip(), "Speedrun", "o botão de modos mostra o nome do modo atual")
    for tema, escuro in (("realeza", False), ("prancheta", False), ("neon", True)):
        pg.evaluate(f"applySkin('{tema}'); applyTheme('{'dark' if escuro else 'light'}')")
        pg.wait_for_timeout(300)
        fundo = pg.evaluate("getComputedStyle(document.querySelector('#corrida')).backgroundColor")
        t.confere(fundo.startswith("rgba(12, 14, 19"), f"{tema}: painel escuro semitransparente: {fundo}")
    pg.evaluate("applySkin('realeza'); applyTheme('light')")
    pg.wait_for_timeout(300)
    pg.screenshot(path="/tmp/speedrun-pronto.png")


# Sobreposição medida na página: cada quadrado e cada tecla inteiros na tela e por cima de tudo no
# próprio centro (elementFromPoint), nenhum quadrado sob tecla ou sob o painel, o cronômetro à vista e
# a lua e os pinheiros do tema longe do tabuleiro e das teclas.
SOBREPOSICAO = """(() => {
  const problemas = [], R = el => el.getBoundingClientRect();
  const vis = el => { const r = R(el); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const cruza = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const fora = r => r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5;
  const noCentro = (el, r) => { const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && el.contains(h); };
  const casas = [...document.querySelectorAll('#board .tile')].filter(vis), teclas = [...document.querySelectorAll('#kb .k')].filter(vis);
  const painel = document.querySelector('#corrida:not([hidden])');
  for (const c of casas) {
    const r = R(c);
    if (fora(r)) { problemas.push('quadrado fora da tela'); break; }
    if (teclas.some(k => cruza(r, R(k)))) { problemas.push('quadrado sob tecla'); break; }
    if (painel && cruza(r, R(painel))) { problemas.push('quadrado sob o painel'); break; }
    if (!noCentro(c, r)) { problemas.push('quadrado coberto'); break; }
  }
  for (const k of teclas) {
    const r = R(k);
    if (fora(r) || !noCentro(k, r)) { problemas.push('tecla fora da tela ou coberta'); break; }
  }
  if (painel) {
    const p = R(painel), tempo = document.querySelector('#crTempo'), rt = R(tempo);
    if (fora(p)) problemas.push('painel fora da tela');
    if (teclas.some(k => cruza(p, R(k)))) problemas.push('painel sobre o teclado');
    if (!vis(tempo) || fora(rt) || !tempo.contains(document.elementFromPoint(rt.left + 4, rt.top + rt.height / 2))) problemas.push('cronômetro escondido');
  }
  for (const d of [...document.querySelectorAll('.skin-decor .moon, .skin-decor .tree')].filter(vis)) {
    if ([...casas, ...teclas].some(x => cruza(R(d), R(x)))) problemas.push('decoração atrás do tabuleiro: ' + d.className);
  }
  const decor = document.querySelector('.skin-decor');
  if (decor && +getComputedStyle(decor).zIndex >= 0) problemas.push('decoração na frente do jogo');
  return { problemas, peca: casas.length ? R(casas[0]).height : 0 };
})()"""

NATAL = "2026-12-25T15:50:00-03:00"

# Coluna da direita como no site, no pior caso: anúncio pedido (de mentira, já "processado"),
# sequência, ranking cheio com a linha da própria pessoa e o "Avisar".
COLUNA_CHEIA = """(() => {
  ADS.slot = '123'; adBlocked = false; adsChecked = true; adState.last = {}; store.set('adblockAviso', true);
  window.adsbygoogle = { loaded: true, push() { document.querySelectorAll('ins.adsbygoogle').forEach(i => i.setAttribute('data-adsbygoogle-status', 'done')); } };
  startSideAd();
  currentStreak = () => 12;
  sideRank.at = Date.now();
  sideRank.rows = [1, 2, 3, 9].map(p => ({ posicao: p, nome: 'Nome bem comprido ' + p, tentativas: 4, segundos: 99, eu: p === 9 }));
  document.querySelector('#bReport').hidden = false;
  renderSide();
})()"""

# Três colunas: onde está cada coisa e o que está mesmo à vista (elementFromPoint no centro).
COLUNAS = """(() => {
  const R = s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height }; };
  const aVista = s => { const el = document.querySelector(s), r = el.getBoundingClientRect();
    const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5 && !!h && el.contains(h); };
  const tips = document.querySelector('.tips');
  return { painel: document.querySelector('#corrida').hidden ? null : R('#corrida'), modos: R('#modes .modo-btn'), board: R('#board'), kb: R('#kb'),
    anuncio: R('#sideAd'), resumo: R('#side'), avisar: R('#bReport'),
    vistos: { anuncio: aVista('#sideAd'), resumo: aVista('#side'), avisar: aVista('#bReport') },
    rolaPagina: document.querySelector('.app').getBoundingClientRect().height > innerHeight + 0.5,
    rolaColuna: tips.scrollHeight - tips.clientHeight };
})()"""


def _confere_colunas(t, pg, onde, classico):
    """No computador, o painel à esquerda (abaixo do botão de modos) e a coluna da direita igual à
    do Clássico, inteira na tela."""
    m = pg.evaluate(COLUNAS)
    t.confere(all(m["vistos"].values()), f"{onde}: anúncio, resumo do dia e Avisar à vista: {m['vistos']}")
    t.confere(not m["rolaPagina"] and m["rolaColuna"] <= 0, f"{onde}: sem rolagem na página nem na coluna ({m['rolaColuna']})")
    for parte in ("anuncio", "resumo", "avisar"):
        t.igual(m[parte], classico[parte], f"{onde}: {parte} no mesmo lugar do Clássico")
    painel = m["painel"]
    if painel:
        t.confere(painel["r"] <= m["board"]["l"] and painel["r"] <= m["kb"]["l"], f"{onde}: o painel fica à esquerda do jogo")
        t.confere(painel["t"] >= m["modos"]["b"] and painel["b"] <= pg.viewport_size["height"], f"{onde}: o painel abaixo do botão de modos, dentro da tela")
        if pg.evaluate("document.querySelector('#hAgain').hidden"):
            t.confere(painel["t"] - m["modos"]["b"] <= 32, f"{onde}: o painel logo abaixo do botão ({painel['t'] - m['modos']['b']:.0f} px)")


def teste_layout_sem_sobreposicao_em_varios_tamanhos(t):
    """Celular, celular deitado, tablet e computador, com 5 palavras (antes e com 2 feitas): nada do
    tabuleiro sob o teclado ou o painel, nada fora da tela, o cronômetro à vista. De 1280 px em
    diante, o painel à esquerda e a coluna da direita (anúncio, resumo e Avisar) como no Clássico.
    Inclui o caso relatado: tema Natal com o zoom de 125% do Windows (1536×696 de área útil)."""
    casos = ((360, 640, None, 1), (844, 390, None, 1), (768, 1024, None, 1), (1024, 768, NATAL, 1), (1280, 600, None, 1),
             (1280, 720, NATAL, 1), (1366, 768, None, 1), (1536, 696, NATAL, 1.25), (1536, 864, None, 1),
             (1920, 870, NATAL, 1), (1920, 1080, None, 1), (2560, 1300, NATAL, 1))
    for largura, altura, data, escala in casos:
        onde = f"{largura}x{altura}" + (" Natal" if data else "") + (f" ({escala:g}x)" if escala != 1 else "")
        pg = t.pagina(largura=largura, altura=altura, data=data, device_scale_factor=escala, color_scheme="dark" if data else "light")
        pg.wait_for_function("fullDictionary", timeout=15000)
        tres_colunas = largura >= 1280 and altura >= 700
        if tres_colunas:
            pg.evaluate(COLUNA_CHEIA)
            pg.wait_for_timeout(300)
            coluna = pg.evaluate(COLUNAS)
        classico = pg.evaluate(SOBREPOSICAO)["peca"]
        _corrida(t, pg)
        if data:
            t.igual(pg.evaluate("document.documentElement.dataset.skin"), "natal", f"{onde}: tema Natal")
        antes = pg.evaluate(SOBREPOSICAO)
        t.confere(antes["problemas"] == [], f"{onde}, antes de começar: {antes['problemas']}")
        _acertar(pg)
        _acertar(pg)
        pg.keyboard.type("AB")
        durante = pg.evaluate(SOBREPOSICAO)
        t.confere(durante["problemas"] == [], f"{onde}, com 2 palavras feitas: {durante['problemas']}")
        if tres_colunas:
            _confere_colunas(t, pg, onde, coluna)
        if largura >= 1280:
            t.confere(durante["peca"] >= classico - 1, f"{onde}: peça não menor que no Clássico ({durante['peca']:.0f} contra {classico:.0f} px)")
        pg.context.close()


def teste_layout_sem_sobreposicao_na_sobrevivencia(t):
    casos = ((360, 640, 1), (390, 844, 1), (844, 390, 1), (1024, 768, 1), (1366, 768, 1), (1536, 696, 1.25))
    for largura, altura, escala in casos:
        onde = f"Sobrevivência {largura}x{altura} ({escala:g}x)"
        pg = t.pagina(largura=largura, altura=altura, device_scale_factor=escala)
        pg.wait_for_function("fullDictionary", timeout=15000)
        tres_colunas = largura >= 1280 and altura >= 690
        if tres_colunas:
            pg.evaluate(COLUNA_CHEIA)
            pg.wait_for_timeout(300)
            coluna = pg.evaluate(COLUNAS)
        _corrida(t, pg, cat="sob", letras=8 if largura == 360 else 5)
        pg.evaluate("""(() => { const all = raceRecords(); all[raceKey('sob', game.corrida.len)] =
          { pb: { n: 128, ms: 6000000, d: '2026-12-01' }, ouro: [], corridas: 3, terminadas: 0, ultimos: [] };
          store.set('corrida', all); newGame('corrida'); })()""")
        pg.wait_for_timeout(300)
        for momento in ("antes de começar", "com 6 palavras"):
            if momento == "com 6 palavras":
                for _ in range(6):
                    _acertar(pg)
                pg.keyboard.type("AB")
                pg.evaluate("game.corrida.t0 -= 3600000")
                pg.wait_for_timeout(200)
            m = pg.evaluate(SOBREPOSICAO)
            t.confere(m["problemas"] == [], f"{onde}, {momento}: {m['problemas']}")
            fora = _medidas(pg)["fora"]
            t.confere(fora == [], f"{onde}, {momento}: nada sai do painel: {fora}")
            if largura < 600:
                t.confere(_medidas(pg)["cr"] <= 84, f"{onde}, {momento}: painel compacto ({_medidas(pg)['cr']} px)")
        if tres_colunas:
            _confere_colunas(t, pg, onde, coluna)
        if (largura, altura) in ((390, 844), (1366, 768)):
            pg.evaluate("game.corrida.t0 += 3600000")
            pg.wait_for_timeout(200)
            pg.screenshot(path=f"/tmp/sobrevive-{largura}x{altura}.png")
        pg.context.close()


def teste_uma_palavra_e_fim_sem_sobreposicao(t):
    """1 palavra, 10 palavras e o fim da corrida (janela fechada) no tamanho relatado: a lista rola
    dentro do painel com a palavra da vez à vista, os avisos curtos não caem sobre o painel e a
    coluna da direita continua inteira."""
    pg = t.pagina(largura=1536, altura=696, data=NATAL, device_scale_factor=1.25, color_scheme="dark")
    pg.evaluate(COLUNA_CHEIA)
    pg.wait_for_timeout(300)
    coluna = pg.evaluate(COLUNAS)
    _corrida(t, pg, cat="1")
    t.confere(pg.evaluate(SOBREPOSICAO)["problemas"] == [], "1 palavra, antes de começar")
    _terminar(t, pg, 1)
    pg.evaluate("closeModal()")
    pg.wait_for_timeout(300)
    t.confere(pg.evaluate(SOBREPOSICAO)["problemas"] == [], "1 palavra, no fim")
    _confere_colunas(t, pg, "1 palavra, no fim", coluna)
    _corrida(t, pg, cat="10")
    for _ in range(7):
        _acertar(pg)
    t.confere(pg.evaluate(SOBREPOSICAO)["problemas"] == [], "10 palavras, com 7 feitas")
    _confere_colunas(t, pg, "10 palavras, com 7 feitas", coluna)
    vez = pg.evaluate("""(() => { const l = document.querySelector('#corrida .cr-toda'), v = l.querySelector('.cr-vez');
      const a = l.getBoundingClientRect(), b = v.getBoundingClientRect(); return { cabe: l.scrollHeight <= l.clientHeight, ok: b.top >= a.top - 1 && b.bottom <= a.bottom + 1 }; })()""")
    t.confere(vez["ok"], f"a palavra da vez fica à vista na lista: {vez}")
    for _ in range(3):
        _acertar(pg)
    pg.wait_for_function("isModalOpen() && document.querySelector('.cr-fim')", timeout=5000)
    pg.evaluate("closeModal(); document.querySelector('#toasts').replaceChildren()")
    pg.wait_for_timeout(300)
    t.confere(pg.evaluate(SOBREPOSICAO)["problemas"] == [], "10 palavras, no fim")
    _confere_colunas(t, pg, "10 palavras, no fim", coluna)
    pg.evaluate("toast('Resultado copiado', 60000)")
    pg.wait_for_timeout(300)
    folga = pg.evaluate("document.querySelector('#toasts .toast').getBoundingClientRect().top - document.querySelector('#corrida').getBoundingClientRect().bottom")
    t.confere(folga >= 0, f"o aviso curto fica abaixo do painel ({folga:.0f} px)")


def teste_aviso_de_bloqueador_nunca_no_meio_da_corrida(t):
    """No Speedrun cada palavra começa sem palpites: o que vale é o cronômetro correndo."""
    pg = t.pagina()
    _corrida(t, pg)
    _acertar(pg)
    t.igual(pg.evaluate("[game.g.length, game.corrida.fase]"), [0, "correndo"], "palavra nova, corrida em andamento")
    pg.evaluate("store.set('adblockAviso', false); showAdBlockNotice()")
    pg.wait_for_timeout(300)
    t.confere(not pg.evaluate("isModalOpen()"), "nenhuma janela por cima da corrida")
