"""Cassino (tema secreto): cenário, versão parada, eventos por palavra, sons, vitória, a aposta das dicas (sorteio
justo, equilíbrio, nada antes do resultado, nada que se perca ou repita) e os jogos só por diversão.
A palavra secreta fica montada em teste_segredos_e_novidades.py."""

LIGAR = """closeModal(); setMode('classic'); secrets.unlocked.push('cassino'); store.set('secrets', secrets);
  store.set('skin', 'cassino'); setSkinColors('cassino'); setSkinDecor('cassino', true)"""
PRONTO = "THEME_FX.cassino && shownThemeFx() === THEME_FX.cassino && !document.querySelector('.decor-out')"


def _abrir(t, **opcoes):
    pg = t.pagina(t.contexto(**opcoes))
    pg.evaluate(LIGAR)
    pg.wait_for_function(PRONTO, timeout=8000)
    return pg


def _dica(pg, premio, tipo="letter"):
    """Pede uma dica e espera o jogo; se for apostada, sai o combinado (três símbolos ou a letra da roleta)."""
    pg.evaluate(f"useHint('{tipo}')")
    pg.wait_for_selector("#md .cs-maquina", timeout=6000)
    pg.evaluate("""(r) => { window.__sorteia = window.__sorteia || csDrawGame;
      csDrawGame = (spin, cor) => { window.__sorteia(spin, cor); if (Array.isArray(r)) spin.paradas = r.map(id => CS_STRIP.indexOf(id)); else if (r) spin.letra = r; }; }""", premio)


ESTADO = "[game.blocked, Object.keys(game.rev).length, game.elim.length]"


def _girar(pg, cor=None, apostar=False):
    """Gira; se perder a rodada 1, por padrão fica com a dica (chega ao Voltar). apostar=True aposta a dica."""
    if cor:
        pg.click(f"#md [data-cs-cor='{cor}']")
    pg.click("#md .cs-girar")
    pg.wait_for_selector("#md [data-cs-voltar], #md [data-cs-ficar-dica]", timeout=12000)
    if pg.query_selector("#md [data-cs-ficar-dica]"):
        pg.click("#md [data-cs-aposta]" if apostar else "#md [data-cs-ficar-dica]")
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
    t.confere(pg.evaluate("[...document.querySelectorAll('.cs-cintila')].length === 2 && document.querySelector('.cs-cintila').style.background.includes('gradient')"), "lâmpadas cintilando")
    pg.evaluate("a11y.motion = true; applyAccessibility(); setSkinDecor('cassino', true)")
    pg.wait_for_function(PRONTO, timeout=8000)
    t.igual(pg.evaluate("[...document.querySelectorAll('.decor-cassino *')].filter(e => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).display !== 'none').length"), 0, "parado")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('.decor-cassino .cs-feixe')).display") == "none", "parado: sem holofotes")


def teste_cassino_sorteio_justo(t):
    """As chances da tabela são contadas na fita, somam 100% e batem com o que sai em muitos sorteios de verdade."""
    pg = _abrir(t)
    t.igual(pg.evaluate("CS_ODDS.map(n => +n.toFixed(4))"), [1.5625, 0.463, 1.5625, 0.463, 0.0579, 0.0579, 14.0625, 14.0625, 6.9444, 6.9444, 1.9097, 1.9097], "chances contadas nas combinações da fita")
    t.confere(pg.evaluate("Math.abs(CS_PRIZES.reduce((s, p, i) => s + (p.gives.length ? CS_ODDS[i] : 0), 0) + CS_NOTHING - 100) < 1e-9"), "os prêmios da rodada 1 e o \"não combinou\" somam 100%")
    fora = pg.evaluate("""(() => { const N = 60000, n = CS_PRIZES.map(() => 0);
      for (let i = 0; i < N; i++) { const g = { jogo: 'rolos' }; csDrawGame(g); const p = csPrizeOf(g.paradas.map(k => CS_STRIP[k])); if (p >= 0) n[p]++; }
      // 5 desvios padrão: um sorteio honesto fica dentro praticamente sempre
      return n.map((q, i) => { const c = CS_ODDS[i] / 100; return Math.abs(q - N * c) > 5 * Math.sqrt(N * c * (1 - c)); }); })()""")
    t.igual(fora, [False] * 12, "60 mil giros seguem a tabela")
    fora = pg.evaluate("""(() => { const N = 52000, n = {}; for (let i = 0; i < N; i++) { const g = { jogo: 'roleta' }; csDrawGame(g, 'preto'); n[g.letra] = (n[g.letra] || 0) + 1; }
      return [...CS_ALPHABET].filter(ch => Math.abs((n[ch] || 0) - 2000) > 5 * Math.sqrt(2000)); })()""")
    t.igual(fora, [], "52 mil bolas: as 26 letras com a mesma chance, seja qual for a aposta")
    t.igual(pg.evaluate("CS_COLORS.map(c => [...CS_ALPHABET].filter(l => csColorOf(l) === c.id).length === c.homes && c.homes)"), [12, 12, 2], "12 vermelhas, 12 pretas e 2 verdes")


def teste_cassino_premio_grande_tem_festa(t):
    """O prêmio grande (777 no caça-níquel, verde na roleta) chama a festa de tela cheia; o pequeno, não.
    Com Reduzir animações, a festa vira só um selo parado."""
    pg = _abrir(t)
    pg.evaluate("newGame('classic')")
    _dica(pg, ["sete"] * 3)                       # três setes = prêmio grande
    pg.click("#md .cs-girar")
    pg.wait_for_selector(".cs-jackpot", timeout=12000)
    t.confere("JACKPOT" in pg.inner_text(".cs-jackpot"), "o prêmio grande toma a tela com JACKPOT")
    pg.wait_for_timeout(300)
    t.confere(pg.evaluate("document.querySelectorAll('.cs-jp-moeda').length") > 10, "chove moeda")
    pg.click("[data-cs-voltar]")
    pg.evaluate("document.querySelectorAll('.cs-frente').forEach(e => e.remove()); newGame('classic')")
    _dica(pg, ["cereja", "cereja", "sete"])       # duas cerejas = prêmio pequeno
    pg.click("#md .cs-girar")
    pg.wait_for_selector("#md [data-cs-voltar]", timeout=12000)
    t.igual(pg.evaluate("document.querySelectorAll('.cs-jackpot').length"), 0, "prêmio pequeno não toma a tela")
    pg.click("[data-cs-voltar]")
    pg.evaluate("a11y.motion = true; applyAccessibility(); newGame('classic')")
    _dica(pg, ["sete"] * 3)
    pg.click("#md .cs-girar")
    pg.wait_for_selector(".cs-jp-selo", timeout=12000)
    t.igual(pg.evaluate("document.querySelectorAll('.cs-jp-moeda').length"), 0, "parado: selo sem moedas voando")


def teste_cassino_premio_pequeno_na_media(t):
    """Quem tem o tema quase não leva vantagem: na média, os prêmios somam cerca de um décimo do valor da dica."""
    pg = _abrir(t)
    r = pg.evaluate("""(() => { const v = (jogo, g) => g.reduce((s, k) => s + CS_BONUS[jogo][k], 0) / CS_VALUE[jogo];
      return [CS_PRIZES.reduce((s, p, i) => s + CS_ODDS[i] / 100 * v('rolos', p.gives), 0), ...CS_COLORS.map(c => c.homes / 26 * v('roleta', c.gives)), 100 - CS_NOTHING]; })()""")
    for nome, x in zip(("caça-níquel", "vermelho", "preto", "verde"), r):
        t.confere(0.03 < x < 0.11, f"{nome}: soma {x:.1%} ao valor da dica")
    t.confere(20 < r[4] < 33, f"diverte: o caça-níquel premia {r[4]:.0f}% dos giros")
    # em jogo de verdade: respostas cortadas (bits) jogando sempre e pegando sempre só a dica, na mesma situação
    for tipo, cor in (("letter", None), ("elim", "vermelho")):
        dica, aposta = pg.evaluate("""([tipo, cor]) => { const itens = WORD_SOURCES.classic.items.filter(x => x.n.length === 5); let a = 0, b = 0;
          const desenha = render, salva = saveGame; render = () => {}; saveGame = () => {};
          for (let i = 0; i < 260; i++) {
            const ans = randomItem(itens), g = randomItem(itens).n, e = evaluate(g, ans.n);
            const mede = apostou => { Object.assign(game, { ans, g: [g], e: [e], rev: {}, elim: [], log: [], blocked: 1, over: false });
              const n0 = possibleAnswers(), giro = { jogo: tipo === 'elim' ? 'roleta' : 'rolos', dica: tipo, aposta: apostou, pago: false };
              if (apostou) csDrawGame(giro, cor);
              game.giro = giro; csSettle();
              return Math.log2(n0 / Math.max(1, possibleAnswers())) + (game.blocked ? 0 : CS_BONUS.rolos.back); };
            a += mede(false); b += mede(true);
          }
          render = desenha; saveGame = salva; return [a / 260, b / 260]; }""", [tipo, cor])
        t.confere(aposta < dica * 1.2, f"{tipo}: apostar {aposta:.2f} x dica {dica:.2f} bits")


def teste_cassino_ficar_com_a_dica_e_igual_aos_outros_temas(t):
    pg = _abrir(t)
    for tipo, esperado in (("letter", [1, 1, 0]), ("elim", [1, 0, 4])):
        for fechar in ("botão", "Esc"):
            pg.evaluate("newGame('classic')")
            _dica(pg, None, tipo)
            t.igual(pg.evaluate(ESTADO), [1, 0, 0], "cobrou a tentativa e ainda não mostrou nada")
            t.igual(pg.evaluate("'paradas' in game.giro || 'letra' in game.giro"), False, "nada foi sorteado antes da escolha")
            pg.click("#md [data-cs-ficar]") if fechar == "botão" else pg.keyboard.press("Escape")
            pg.wait_for_timeout(250)
            t.igual(pg.evaluate(ESTADO), esperado, f"{tipo}, {fechar}: a dica de sempre")
    pg.evaluate("setSkinColors('neon'); setSkinDecor('neon', true)")
    pg.wait_for_function("shownThemeFx() === THEME_FX.neon", timeout=8000)
    pg.evaluate("newGame('classic'); useHint('elim')")
    t.igual(pg.evaluate(ESTADO), [1, 0, 4], "em outro tema: a mesma dica, na hora")


def teste_cassino_por_diversao_nao_muda_nada(t):
    """O botão do alto abre os jogos em qualquer modo, com o aviso, sem tocar na partida nem nas estatísticas."""
    pg = _abrir(t, largura=360, altura=740)
    t.igual(pg.evaluate("document.documentElement.scrollWidth"), 360, "o botão cabe no cabeçalho")
    for modo in ("classic", "daily"):
        pg.evaluate(f"closeModal(); setMode('{modo}'); closeModal()")
        pg.wait_for_timeout(200)
        antes = pg.evaluate("JSON.stringify([game, store.get('stats', {}), store.get('conquistas', {})])")
        pg.click(".cs-entrada")
        t.confere("Só por diversão" in t.texto_modal(pg) and "Não muda nada na sua partida" in t.texto_modal(pg), f"{modo}: aviso claro")
        t.confere("tentativa de volta" not in t.texto_modal(pg) and "Sua dica" not in t.texto_modal(pg), "não promete prêmio nem fala em dica")
        _girar(pg)
        pg.click("[data-cs-denovo]")
        pg.click("[data-cs-jogo='roleta']")
        _girar(pg, "verde")
        t.confere("Deu " in t.texto_modal(pg), "a roleta diz o que deu")
        pg.click("[data-cs-voltar]")
        t.igual(pg.evaluate("JSON.stringify([game, store.get('stats', {}), store.get('conquistas', {})])"), antes, f"{modo}: nada mudou")
    pg.evaluate("setSkinColors('neon'); setSkinDecor('neon', true)")
    pg.wait_for_selector(".cs-entrada", state="detached", timeout=8000)


def teste_cassino_o_que_aparece_e_o_que_foi_sorteado(t):
    """A linha do meio dos rolos mostra as casas sorteadas, e a bola para em cima da letra que saiu."""
    pg = _abrir(t)
    _dica(pg, None)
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
        _girar(pg, "preto")
        erro = pg.evaluate("""(() => { const p = document.querySelector('.cs-pano .cs-roleta').getBoundingClientRect(), b = document.querySelector('.cs-pano .cs-bola').getBoundingClientRect();
          const dx = b.left + b.width / 2 - p.left - p.width / 2, dy = b.top + b.height / 2 - p.top - p.height / 2;
          const bola = Math.atan2(dx, -dy) * 180 / Math.PI, m = new DOMMatrix(getComputedStyle(document.querySelector('.cs-pano .cs-prato')).transform);
          const prato = Math.atan2(m.b, m.a) * 180 / Math.PI, letra = CS_ALPHABET.indexOf(game.giro.letra) * 360 / 26 + CS_WHEEL_TILT + prato;
          return Math.abs(((bola - letra) % 360 + 540) % 360 - 180); })()""")
        t.confere(erro < 2, f"bola na letra {letra} (erro de {erro:.1f} graus)")
        pg.click("[data-cs-voltar]")


def teste_cassino_cada_aposta_entrega_o_que_promete(t):
    """Nada aparece antes do resultado; cada combinação entrega a dica + o prêmio da tabela. ESTADO: [tentativas gastas, reveladas, eliminadas]."""
    pg = _abrir(t)
    quero = """(trio) => { const i = csPrizeOf(trio), all = ['letter', ...(i >= 0 ? CS_PRIZES[i].gives : [])];
      const rev = all.filter(g => g === 'letter').length + 2 * all.filter(g => g === 'letter2').length;
      const elim = all.filter(g => g.startsWith('elim')).reduce((s, g) => s + +g.slice(4), 0);
      return [all.includes('back') ? 0 : 1, rev, elim]; }"""
    for trio in (["sete"] * 3, ["sino"] * 3, ["ferradura"] * 3, ["cereja"] * 3, ["sete", "limao", "sete"], ["cereja", "cereja", "sete"], ["sino", "sino", "cereja"], ["sete", "sino", "limao"]):
        pg.evaluate("newGame('classic')")
        _dica(pg, trio)
        t.confere("Só a dica" in t.texto_modal(pg), "as chances ficam à vista")
        pg.click("#md .cs-girar")
        pg.wait_for_timeout(120)
        if pg.evaluate("document.querySelector('.cs-maquina').dataset.estado") == "girando":
            t.igual(pg.evaluate(ESTADO), [1, 0, 0], f"{trio}: girando, nada entregue")
        pg.wait_for_selector("#md [data-cs-voltar], #md [data-cs-ficar-dica]", timeout=12000)
        if pg.query_selector("#md [data-cs-ficar-dica]"):
            pg.click("#md [data-cs-ficar-dica]")
            pg.wait_for_selector("#md [data-cs-voltar]", timeout=6000)
        t.igual(pg.evaluate(ESTADO), pg.evaluate(quero, trio), f"{trio}: dica + prêmio")
        t.confere(pg.evaluate("game.elim.every(ch => !game.ans.n.includes(ch))"), "só elimina letra que não está na palavra")
        pg.click("[data-cs-voltar]")
        t.confere(not pg.evaluate("isModalOpen()"), "volta ao jogo")
    for letra, cor, esperado in (("B", "vermelho", [1, 0, 5]), ("N", "verde", [0, 0, 4]), ("C", "vermelho", [1, 0, 4])):
        pg.evaluate("newGame('classic')")
        _dica(pg, letra, "elim")
        t.confere(pg.evaluate("document.querySelector('#md .cs-girar').disabled"), "sem cor escolhida, não lança")
        _girar(pg, cor)
        t.igual(pg.evaluate(ESTADO), esperado, f"apostou {cor}, deu {letra}")
        t.confere("Sua dica: sem" in t.texto_modal(pg), "a dica vem sempre")
        pg.click("[data-cs-voltar]")


def teste_cassino_apostar_a_dica(t):
    """Perdida a rodada 1, dá para ficar com a dica OU apostá-la por um giro a mais: ganhando leva o prêmio maior, perdendo fica sem nada."""
    pg = _abrir(t)
    pg.evaluate("newGame('classic')")
    _dica(pg, ["sino", "sino", "cereja"])          # dois sinos: não paga na rodada 1, mas paga apostando
    pg.click("#md .cs-girar")
    pg.wait_for_selector("#md [data-cs-aposta]", timeout=12000)
    t.igual(pg.evaluate(ESTADO), [1, 0, 0], "perdeu a rodada 1: a dica ainda não foi entregue")
    t.confere("Se apostar a dica" in t.texto_modal(pg), "mostra o que a aposta paga")
    pg.click("#md [data-cs-aposta]")
    pg.wait_for_selector("#md [data-cs-voltar]", timeout=12000)
    t.igual(pg.evaluate(ESTADO), [1, 1, 4], "ganhou a aposta: leva o prêmio maior (1 letra + 4 fora)")
    t.confere("Prêmio" in t.texto_modal(pg) and "Sua dica" not in t.texto_modal(pg), "a dica base foi apostada, não entregue à parte")
    pg.click("[data-cs-voltar]")
    pg.evaluate("newGame('classic')")
    _dica(pg, ["sete", "sino", "cereja"])          # três diferentes: perde a aposta
    pg.click("#md .cs-girar")
    pg.wait_for_selector("#md [data-cs-aposta]", timeout=12000)
    pg.click("#md [data-cs-aposta]")
    pg.wait_for_selector("#md [data-cs-voltar]", timeout=12000)
    t.igual(pg.evaluate(ESTADO), [1, 0, 0], "perdeu a aposta: nada revelado nem eliminado, dica perdida")
    t.confere("sem nada" in t.texto_modal(pg), "avisa que apostou a dica e ficou sem nada")


def teste_cassino_aposta_da_dica_e_justa(t):
    """Apostar a dica é risco de verdade, não vantagem: na média rende menos que o valor da dica (e não é só armadilha)."""
    pg = _abrir(t)
    x = pg.evaluate("""(() => { const v = g => g.reduce((s, k) => s + CS_BONUS.rolos[k], 0);
      return CS_PRIZES.reduce((s, p, i) => s + CS_ODDS[i] / 100 * v(p.aposta), 0) / CS_VALUE.rolos; })()""")
    t.confere(0.4 < x < 0.95, f"aposta da dica rende {x:.0%} do valor da dica")


def teste_cassino_premios_chegam_inteiros_em_muitas_partidas(t):
    """600 apostas sorteadas de verdade, em situações variadas: entrega exatamente o prometido (ou tudo o que ainda
    existia para dar), só letra errada sai, só letra certa aparece, e o que foi entregue é o que está no jogo."""
    pg = _abrir(t)
    problemas = pg.evaluate("""(() => { const itens = WORD_SOURCES.classic.items.filter(x => x.n.length === 5), ruins = [], vistos = new Set();
      const desenha = render, salva = saveGame; render = () => {}; saveGame = () => {};
      for (let n = 0; n < 600; n++) {
        const ans = randomItem(itens), g = Array.from({ length: n % 4 }, () => randomItem(itens).n);
        Object.assign(game, { ans, g, e: g.map(w => evaluate(w, ans.n)), rev: {}, elim: [], log: [], premios: undefined, blocked: 1, over: false });
        const errado = csElimOptions().length, livre = csUnknown().length, giro = { jogo: n % 2 ? 'roleta' : 'rolos', dica: n % 2 ? 'elim' : 'letter', aposta: true, pago: false };
        if (!(n % 2 ? errado : livre)) continue;   // sem nada a dar, a dica nem é cobrada (teste próprio)
        csDrawGame(giro, ['vermelho', 'preto', 'verde'][n % 3]);
        if (n < 40) { if (n % 2) giro.letra = 'ANBC'[n % 4]; else giro.paradas = [0, 0, 0].map(() => CS_STRIP.indexOf(CS_PRIZES[n / 2 % 4].id)); }
        const fim = csOutcome(giro), base = n % 2 ? 'elim4' : 'letter', quer = k => [base, ...fim.gives].filter(x => x.startsWith(k)).reduce((s, x) => s + (+x.slice(k.length) || 1), 0);
        vistos.add(fim.title.replace(/ [(].[)]/, ''));
        game.giro = giro; const r = csSettle(), pos = Object.keys(game.rev);
        const certo = game.elim.length === Math.min(quer('elim'), errado) && pos.length === Math.min(quer('letter'), livre) && game.blocked === (quer('back') ? 0 : 1);
        const sobrou = !quer('elim') || errado; // sem nada para eliminar, sai outra ajuda no lugar
        if (!certo && sobrou) ruins.push([fim.title, fim.gives.join(), errado, livre, game.elim.length, pos.length, game.blocked]);
        if (game.elim.some(ch => ans.n.includes(ch)) || pos.some(i => game.rev[i] !== ans.n[i])) ruins.push(['letra trocada', ans.n]);
        const ids = fim.won ? [...r.haul.keys, ...r.haul.tiles].map(String).sort() : [];
        if (Object.keys(game.premios || {}).sort().join() !== ids.join()) ruins.push(['marca', fim.title]);
        if (sobrou && fim.won && (r.haul.keys.length + (n % 2 ? Math.min(4, errado) : 0) !== game.elim.length || r.haul.tiles.length + (n % 2 ? 0 : 1) !== pos.length || r.haul.back !== !game.blocked)) ruins.push(['animação', fim.title]);
        if (csSettle() !== null) ruins.push(['pagou duas vezes', fim.title]);
      }
      render = desenha; saveGame = salva; newGame('classic'); return [ruins.slice(0, 5), vistos.size]; })()""")
    t.igual(problemas[0], [], "todas as entregas conferem")
    t.confere(problemas[1] >= 10, f"passou por prêmios bem variados ({problemas[1]})")


def teste_cassino_dica_sem_nada_a_dar_nao_cobra(t):
    """Com todas as posições já conhecidas, Revelar só avisa, como nos outros temas: não abre o jogo nem gasta tentativa."""
    pg = _abrir(t)
    pg.evaluate("newGame('classic'); game.rev = Object.fromEntries([...game.ans.n].map((ch, i) => [i, ch])); useHint('letter')")
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate("[game.blocked || 0, isModalOpen(), !!game.giro]"), [0, False, False], "nada cobrado")
    t.confere("já são conhecidas" in pg.inner_text("#toasts"), "e o aviso aparece")


def teste_cassino_premio_diferente_da_dica_normal(t):
    """O prêmio e a dica normal se distinguem na tecla, na casa e na pista; só o prêmio tem festa no teclado."""
    pg = _abrir(t)
    classes = "[...document.querySelectorAll('#kb .k')].map(k => (k.className.match(/premio-./) || [''])[0]).filter(Boolean)"
    for letra, marca in (("B", "premio-p"), ("C", "")):
        pg.evaluate("newGame('classic')")
        _dica(pg, letra, "elim")
        _girar(pg, "vermelho")
        pg.click("[data-cs-voltar]")
        t.confere(pg.evaluate("document.querySelectorAll('.cs-quica').length") == (1 if marca else 0), "a bolinha quica no teclado só no prêmio")
        t.igual(pg.evaluate(classes), [marca] * (1 if marca else 0), f"teclas marcadas: {marca}")
        t.igual(pg.evaluate("game.log.map(x => x.split(' ').slice(0, 2).join(' ').slice(0, 9))[1] || ''"), "🎰 Prêmio" if marca else "", "o prêmio é anotado à parte")
        t.igual("🎰 Prêmio: 1 fora" == pg.inner_text("#log"), bool(marca), "sob o tabuleiro, só quem ganhou vê o resumo")
        t.confere(pg.evaluate("[...document.querySelectorAll('#kb .k[class*=premio]')].every(k => k.classList.contains('a'))"), "e continuam apagadas como letra fora")
    pg.evaluate("newGame('classic')")
    _dica(pg, ["sino"] * 3)
    _girar(pg)
    pg.click("[data-cs-voltar]")
    t.confere("+1 tentativa" in pg.evaluate("document.body.textContent"), "tentativa de volta aparece na linha")
    t.igual(pg.evaluate("document.querySelectorAll('#board .tile.ghost.premio-p').length"), 1, "das duas casas reveladas, só a do prêmio tem a marca")
    pg.evaluate("newGame('classic')")
    _dica(pg, None, "elim")
    pg.click("[data-cs-ficar]")
    pg.wait_for_timeout(200)
    t.confere(not pg.evaluate(classes) and "🎰" not in pg.inner_text("#log") and "Sem" in pg.inner_text("#log"), "dica normal: sem marca nenhuma")


def teste_cassino_premios_nao_encolhem_o_tabuleiro(t):
    """O maior prêmio possível ocupa a mesma linha de uma dica normal; tocar no resumo mostra o detalhe."""
    pg = _abrir(t)
    altura = "document.querySelector('#board .tile').getBoundingClientRect().height"
    pg.evaluate("newGame('classic')")
    _dica(pg, None, "elim")
    pg.click("[data-cs-ficar]")
    pg.wait_for_timeout(400)
    normal = pg.evaluate(altura)
    pg.evaluate("newGame('classic')")
    _dica(pg, "B", "elim")
    _girar(pg, "vermelho")
    pg.click("[data-cs-voltar]")
    pg.wait_for_timeout(400)
    _dica(pg, ["sete"] * 3)
    _girar(pg)
    pg.click("[data-cs-voltar]")
    pg.wait_for_timeout(400)
    t.igual(pg.inner_text("#log"), "🎰 Prêmio: 1 revelada · 3 fora · +1 tentativa", "dois prêmios somados numa linha")
    t.confere(pg.evaluate(altura) >= normal - 0.5, f"o tabuleiro não encolhe ({pg.evaluate(altura)} x {normal})")
    pg.click("[data-prize-note]")
    t.confere("2 letras" not in pg.inner_text("#log") and "Prêmio · Sem" in pg.inner_text("#toasts"), "tocar mostra o detalhe")


def teste_cassino_tentativa_gasta_aparece(t):
    """A linha perdida fica listrada (no Cassino e na Megacidade, que também a escondiam)."""
    pg = _abrir(t)
    pg.evaluate("useHint('elim')")
    listrada = "getComputedStyle(document.querySelector('#board .row.used .tile')).backgroundImage.includes('repeating')"
    t.confere(pg.evaluate(listrada), "Cassino: linha gasta à vista")
    pg.keyboard.press("Escape")
    pg.evaluate("closeModal(); newGame('classic'); setSkinColors('megacidade'); setSkinDecor('megacidade', true)")
    pg.wait_for_function("THEME_FX.megacidade && shownThemeFx() === THEME_FX.megacidade", timeout=8000)
    pg.evaluate("useHint('elim')")
    t.confere(pg.evaluate(listrada), "Megacidade: linha gasta à vista")


def teste_cassino_salao_se_mexe(t):
    """As máquinas do salão jogam sozinhas, em cima das da imagem; parado, ficam quietas."""
    pg = _abrir(t, largura=1600, altura=900)
    t.igual(pg.evaluate("['.cs-tela', '.cs-raios', '.cs-letreiro', '.cs-mesa-roleta'].map(s => document.querySelectorAll('.cs-palco ' + s).length)"), [8, 2, 4, 1], "peças do salão")
    antes = pg.evaluate("document.querySelector('.cs-tela').innerHTML")
    pg.evaluate("csAttract(document.querySelector('.cs-tela'))")
    pg.wait_for_function("(a) => { const e = document.querySelector('.cs-tela'); return e.querySelectorAll('svg').length === 12 && e.innerHTML !== a; }", arg=antes, timeout=6000)
    pg.evaluate("a11y.motion = true; applyAccessibility(); setSkinDecor('cassino', true)")
    pg.wait_for_function(PRONTO, timeout=8000)
    pg.wait_for_timeout(1900)
    t.igual(pg.evaluate("document.querySelectorAll('.cs-estrela').length + document.getAnimations().filter(a => a.effect.target.closest('.decor-cassino')).length"), 0, "parado: nada roda")


def teste_cassino_fechar_ou_recarregar_nao_muda_o_resultado(t):
    pg = _abrir(t)
    _dica(pg, ["cereja"] * 3)
    pg.click("#md .cs-girar")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate(ESTADO + ".concat(game.giro.pago)"), [1, 1, 2, True], "fechou com o rolo girando: vale o que foi sorteado")
    # a partida só é retomada depois do primeiro palpite (startApp, em js/main.js)
    com_palpite = "newGame('classic'); game.g = ['AAAAA']; game.e = [[...'aaaaa']]; game.who = [0]; render()"
    for aposta, esperado in (("game.giro.aposta = true; csDrawGame(game.giro);", [1, 1, 2]), ("", [1, 1, 0])):
        pg.evaluate(com_palpite)
        _dica(pg, ["cereja"] * 3)
        pg.evaluate(aposta + "saveGame()")
        pg.reload()
        pg.wait_for_function(PRONTO, timeout=10000)
        pg.wait_for_function("game.giro && game.giro.pago", timeout=6000)
        t.igual(pg.evaluate(ESTADO), esperado, "recarregou " + ("depois de apostar: o sorteado" if aposta else "sem apostar: a dica de sempre"))
        t.confere(not pg.evaluate("isModalOpen()"), "e não joga de novo")


def teste_cassino_sem_maquina_fora_do_jogo_sozinho(t):
    pg = _abrir(t)
    for ajuste in ("mode: 'daily'", "mode: 'torneio'", "coop: {}", "vs: {}", "corrida: {}", "xa: [{}]", "over: true", "arb: true"):
        t.confere(not pg.evaluate(f"csCanSpin({{ ...game, {ajuste} }})"), f"sem giro com {ajuste}")
    t.confere(pg.evaluate("csCanSpin(game)"), "Clássico sozinho: tem giro")
    pg.evaluate("setSkinColors('neon'); setSkinDecor('neon', true)")
    pg.wait_for_function("shownThemeFx() === THEME_FX.neon", timeout=8000)
    pg.evaluate("newGame('classic'); useHint('letter')")
    pg.wait_for_timeout(1200)
    t.confere(not pg.evaluate("isModalOpen() || !!game.giro"), "outro tema: nada de cassino")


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
