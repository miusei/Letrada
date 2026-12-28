"""Cassino (tema secreto): cenário, versão parada, eventos por palavra, sons, vitória e o caça-níquel das dicas
(prêmios, onde ele não aparece, resultado que não se perde nem se repete e o giro a mais vendo anúncio).
A palavra secreta fica montada em teste_segredos_e_novidades.py."""

from teste_recompensa import ANUNCIO_FALSO

LIGAR = """closeModal(); setMode('classic'); secrets.unlocked.push('cassino'); store.set('secrets', secrets);
  store.set('skin', 'cassino'); setSkinColors('cassino'); setSkinDecor('cassino', true)"""
PRONTO = "THEME_FX.cassino && shownThemeFx() === THEME_FX.cassino && !document.querySelector('.decor-out')"


def _abrir(t, falso=False, **opcoes):
    ctx = t.contexto(**opcoes)
    if falso:
        ctx.add_init_script(ANUNCIO_FALSO)
    pg = t.pagina(ctx)
    pg.evaluate(LIGAR)
    pg.wait_for_function(PRONTO, timeout=8000)
    return pg


def _dica(pg, premio, tipo="letter"):
    """Usa uma dica com o sorteio combinado (três símbolos ou a letra da roleta) e espera o jogo."""
    pg.evaluate("""(r) => { const fila = Array.isArray(r) ? r.map(id => CS_STRIP.indexOf(id)) : [CS_ALPHABET.indexOf(r)];
      window.__sorteio = window.__sorteio || csRandomInt; csRandomInt = n => (fila.length ? fila.shift() : window.__sorteio(n)); }""", premio)
    pg.evaluate(f"useHint('{tipo}')")
    pg.wait_for_selector("#md .cs-maquina", timeout=6000)


def _girar(pg):
    pg.click("#md .cs-girar")
    pg.wait_for_selector("#md [data-cs-voltar]", timeout=12000)


def teste_cassino_cenario_e_versao_parada(t):
    """O salão em 3D na versão certa para a tela (em pé ou deitada), com as lâmpadas em cima; parado, nada se mexe."""
    pg = _abrir(t, largura=390, altura=844)
    imagem = "(() => { const i = document.querySelector('.decor-cassino .cs-cena img'); return [i.getAttribute('src'), i.naturalWidth > 0]; })()"
    pg.wait_for_selector(".decor-cassino .cs-cena.pronta", state="attached", timeout=8000)
    t.igual(pg.evaluate(imagem), ["img/temas/cassino-alta.webp", True], "celular em pé: imagem alta")
    t.igual(pg.evaluate("document.documentElement.scrollWidth"), 390, "nada passa da largura")
    pg.set_viewport_size({"width": 1920, "height": 960})
    pg.wait_for_selector(".decor-cassino .cs-cena.pronta:not(.alta)", state="attached", timeout=8000)
    t.igual(pg.evaluate(imagem), ["img/temas/cassino-larga.webp", True], "computador: imagem larga")
    for largura, altura in ((1920, 960), (1024, 1000), (844, 390), (390, 844), (360, 640)):
        pg.set_viewport_size({"width": largura, "height": altura})
        pg.wait_for_timeout(150)
        t.confere(pg.evaluate("""(() => { const r = document.querySelector('.decor-cassino .cs-cena').getBoundingClientRect();
          return r.left <= 0.5 && r.top <= 0.5 && r.right >= innerWidth - 0.5 && r.bottom >= innerHeight - 0.5; })()"""), f"a imagem cobre {largura}x{altura}")
    t.confere(pg.evaluate("[...document.querySelectorAll('.cs-cintila')].length === 3 && document.querySelector('.cs-cintila').style.background.includes('gradient')"), "lâmpadas cintilando")
    pg.evaluate("a11y.motion = true; applyAccessibility(); setSkinDecor('cassino', true)")
    pg.wait_for_function(PRONTO, timeout=8000)
    t.igual(pg.evaluate("[...document.querySelectorAll('.decor-cassino *')].filter(e => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).display !== 'none').length"), 0, "parado")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('.decor-cassino .cs-feixe')).display") == "none", "parado: sem holofotes")


def teste_cassino_sorteio_justo(t):
    """As chances da tabela são contadas na fita, somam 100% e batem com o que sai em muitos sorteios de verdade."""
    pg = _abrir(t)
    t.igual(pg.evaluate("CS_ODDS.map(n => +n.toFixed(4))"), [0.8, 0.8, 0.8, 2.7, 9.6, 9.6, 18.9], "chances contadas nas 1.000 combinações")
    t.confere(pg.evaluate("Math.abs(CS_ODDS.reduce((s, n) => s + n, 0) + CS_NOTHING - 100) < 1e-9"), "somam 100%")
    fora = pg.evaluate("""(() => { const N = 60000, n = CS_PRIZES.map(() => 0);
      for (let i = 0; i < N; i++) { csNewSpin('rolos'); const p = csPrizeOf(game.giro.paradas.map(k => CS_STRIP[k])); if (p >= 0) n[p]++; }
      // 5 desvios padrão: um sorteio honesto fica dentro praticamente sempre
      return n.map((q, i) => { const c = CS_ODDS[i] / 100; return Math.abs(q - N * c) > 5 * Math.sqrt(N * c * (1 - c)); }); })()""")
    t.igual(fora, [False] * 7, "60 mil giros seguem a tabela")
    fora = pg.evaluate("""(() => { const N = 52000, n = {}; for (let i = 0; i < N; i++) { csNewSpin('roleta'); n[game.giro.letra] = (n[game.giro.letra] || 0) + 1; }
      return [...CS_ALPHABET].filter(ch => Math.abs((n[ch] || 0) - 2000) > 5 * Math.sqrt(2000)); })()""")
    t.igual(fora, [], "52 mil bolas: as 26 letras com a mesma chance")


def teste_cassino_o_que_aparece_e_o_que_foi_sorteado(t):
    """A linha do meio dos rolos mostra as casas sorteadas, e a bola para em cima da letra que saiu."""
    pg = _abrir(t)
    pg.evaluate("useHint('letter')")
    pg.wait_for_selector("#md .cs-maquina")
    _girar(pg)
    t.confere(pg.evaluate("""[...document.querySelectorAll('.cs-fita')].every((f, i) => {
      const janela = f.parentElement.getBoundingClientRect(), meio = janela.top + janela.height / 2;
      const s = [...f.children].find(e => { const r = e.getBoundingClientRect(); return r.top <= meio && r.bottom >= meio; });
      const modelo = document.createElement('div'); modelo.innerHTML = csSymbol(CS_STRIP[game.giro.paradas[i]]);
      return s.innerHTML === modelo.firstChild.innerHTML; })"""), "símbolos da linha = casas sorteadas")
    pg.click("[data-cs-voltar]")
    for letra in "AHRZ":
        pg.evaluate("newGame('classic')")
        _dica(pg, letra, "elim")
        _girar(pg)
        erro = pg.evaluate("""(() => { const p = document.querySelector('.cs-pano .cs-roleta').getBoundingClientRect(), b = document.querySelector('.cs-pano .cs-bola').getBoundingClientRect();
          const dx = b.left + b.width / 2 - p.left - p.width / 2, dy = b.top + b.height / 2 - p.top - p.height / 2;
          const bola = Math.atan2(dx, -dy) * 180 / Math.PI, m = new DOMMatrix(getComputedStyle(document.querySelector('.cs-pano .cs-prato')).transform);
          const prato = Math.atan2(m.b, m.a) * 180 / Math.PI, letra = CS_ALPHABET.indexOf(game.giro.letra) * 360 / 26 + CS_WHEEL_TILT + prato;
          return Math.abs(((bola - letra) % 360 + 540) % 360 - 180); })()""")
        t.confere(erro < 2, f"bola na letra {letra} (erro de {erro:.1f} graus)")
        pg.click("[data-cs-voltar]")


def teste_cassino_cada_premio_entrega_o_que_promete(t):
    pg = _abrir(t)
    casos = [(["sete"] * 3, 0, 2, 0), (["sino"] * 3, 0, 1, 4), (["ferradura"] * 3, 0, 1, 2), (["cereja"] * 3, 0, 1, 0), (["sete", "limao", "sete"], 1, 1, 4),
             (["sino", "sino", "cereja"], 1, 1, 3), (["cereja", "cereja", "sete"], 1, 1, 2), (["ferradura", "ferradura", "limao"], 1, 1, 0), (["sete", "sino", "limao"], 1, 1, 0)]
    estado = "[game.blocked, Object.keys(game.rev).length, game.elim.length]"
    for trio, perdidas, letras, eliminadas in casos:
        pg.evaluate("newGame('classic')")
        _dica(pg, trio)
        t.igual(pg.evaluate(estado), [1, 1, 0], f"{trio}: só a dica antes de girar")
        t.confere("18,9%" in t.texto_modal(pg) and "0,8%" in t.texto_modal(pg), "as chances ficam à vista")
        _girar(pg)
        t.igual(pg.evaluate(estado), [perdidas, letras, eliminadas], f"{trio}: resultado")
        t.confere(pg.evaluate("game.elim.every(ch => !game.ans.n.includes(ch))"), "só elimina letra que não está na palavra")
        t.confere(not pg.evaluate("!!document.querySelector('[data-cs-mais]')"), "sem anúncio ligado, nada de jogada a mais")
        pg.click("[data-cs-voltar]")
        t.confere(not pg.evaluate("isModalOpen()"), "volta ao jogo")


def teste_cassino_roleta_testa_a_letra_na_palavra(t):
    pg = _abrir(t)
    pg.evaluate("newGame('classic')")
    letra = pg.evaluate("game.ans.n[2]")
    _dica(pg, letra, "elim")
    _girar(pg)
    t.confere(letra in pg.evaluate("Object.values(game.rev).join('')") and "tem na palavra" in t.texto_modal(pg), "está na palavra: aparece no lugar")
    pg.click("[data-cs-voltar]")
    pg.evaluate("newGame('classic')")
    _dica(pg, "Y", "elim")
    _girar(pg)
    t.confere(pg.evaluate("game.elim.includes('Y') && game.elim.length === 5"), "não está: sai do teclado, além das 4 da dica")
    pg.click("[data-cs-voltar]")
    pg.evaluate("newGame('classic')")
    ja = pg.evaluate("csElimOptions()[0]")
    _dica(pg, ja, "elim")
    _girar(pg)
    t.confere("já conhecia" in t.texto_modal(pg) and pg.evaluate("game.elim.length") == 4, "já conhecida: não ganha nada")


def teste_cassino_fechar_ou_recarregar_nao_perde_nem_repete_o_giro(t):
    pg = _abrir(t)
    _dica(pg, ["cereja"] * 3)
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("[game.blocked, game.giro.pago]"), [0, True], "fechou sem girar: o prêmio sai do mesmo jeito")
    # a partida só é retomada depois do primeiro palpite (startApp, em js/main.js)
    pg.evaluate("newGame('classic'); game.g = ['AAAAA']; game.e = [[...'aaaaa']]; game.who = [0]; render()")
    _dica(pg, ["cereja"] * 3)
    pg.reload()
    pg.wait_for_function(PRONTO, timeout=10000)
    pg.wait_for_function("game.giro && game.giro.pago", timeout=6000)
    t.igual(pg.evaluate("game.blocked"), 0, "recarregou: o prêmio guardado sai uma vez")
    t.confere(not pg.evaluate("isModalOpen()"), "e a máquina não volta para girar de novo")


def teste_cassino_sem_maquina_fora_do_jogo_sozinho(t):
    pg = _abrir(t)
    for ajuste in ("mode: 'daily'", "mode: 'torneio'", "coop: {}", "vs: {}", "corrida: {}", "xa: [{}]", "over: true", "arb: true"):
        t.confere(not pg.evaluate(f"csCanSpin({{ ...game, {ajuste} }})"), f"sem giro com {ajuste}")
    t.confere(pg.evaluate("csCanSpin(game)"), "Clássico sozinho: tem giro")
    pg.evaluate("setSkinColors('neon'); setSkinDecor('neon', true)")
    pg.wait_for_function("shownThemeFx() === THEME_FX.neon", timeout=8000)
    pg.evaluate("newGame('classic'); useHint('letter')")
    pg.wait_for_timeout(1200)
    t.confere(not pg.evaluate("isModalOpen() || !!game.giro"), "outro tema: a dica é a de sempre")


def teste_cassino_giro_a_mais_com_anuncio(t):
    """Com o anúncio com recompensa ligado: as chances aparecem antes do anúncio e são no máximo 2 giros a mais."""
    pg = _abrir(t, falso=True)
    pg.evaluate("ADS.recompensa = true; render()")
    _dica(pg, ["sete", "sino", "limao"])
    _girar(pg)
    for n in (1, 2):
        pg.click("[data-cs-mais]")
        pg.wait_for_selector("#md [data-reward-yes]")
        texto = t.texto_modal(pg)
        t.confere("pode não sair nada" in texto and "0,8%" in texto and "18,9%" in texto, "chances à vista antes do anúncio")
        pg.click("#md [data-reward-yes]")
        pg.wait_for_selector("#md [data-cs-voltar]", timeout=12000)
        t.igual(pg.evaluate("game.giro.extras"), n, f"giro a mais {n}")
    t.confere(not pg.evaluate("!!document.querySelector('[data-cs-mais]')"), "acabaram os giros a mais")
    t.igual(pg.evaluate("window.__anuncios.breaks.filter(b => b === 'reward:dica-giro').length"), 2, "um anúncio por giro")


def teste_cassino_eventos_sons_erro_e_vitoria(t):
    pg = _abrir(t)
    pg.evaluate("""window.__sons = []; { const fx = THEME_FX.cassino, orig = fx.sound;
      fx.sound = (kind, kit) => { window.__sons.push(kind); return orig.call(fx, kind, kit); }; } void 0""")
    antes = pg.evaluate("[game.g.length, secrets.found.length]")
    for palavra, som in (("DADOS", "dados"), ("BLEFE", "cartas"), ("BINGO", "bingo"), ("SORTE", "fichas"), ("ROLETA", "roleta"), ("VEGAS", "luzes")):
        pg.evaluate("setCurrentCells(Array(game.L).fill(' ')); game.pos = 0; render()")
        pg.keyboard.type(palavra)
        t.confere(som in pg.evaluate("window.__sons"), f"{palavra}: evento com som")
    t.igual(pg.evaluate("[game.g.length, secrets.found.length]"), antes, "eventos não gastam tentativa nem contam como segredo")
    t.igual(pg.evaluate("Object.keys(CS_SOUNDS).filter(k => { playSound(k); return !window.__sons.includes(k); })"), [], "todos os sons tocam")
    pg.evaluate("setCurrentCells(Array(game.L).fill(' ')); game.pos = 0; render()")
    pg.keyboard.type("QQQQQ")
    pg.keyboard.press("Enter")
    t.confere(pg.evaluate("!!document.querySelector('#board .row.cs-trava')"), "palpite recusado: o rolo emperra")
    for _ in range(5):
        pg.keyboard.press("Backspace")
    t.palpitar(pg, t.resposta(pg), esperar=0)
    pg.wait_for_selector(".stamp.stamp-cs", state="attached", timeout=6000)
    t.confere("JACKPOT" in pg.evaluate("document.querySelector('.stamp-cs').textContent"), "carimbo próprio da vitória")
