"""Modo online entre duas abas, pelo servidor de salas local (mesmas regras do da Cloudflare)."""


def montar_sala(t, tipo, palavras=1):
    ctx = t.contexto(online=True)
    anfitriao, convidado = t.pagina(ctx), t.pagina(ctx)
    anfitriao.click("[data-more]")
    anfitriao.click(f"[data-view={tipo}]")
    anfitriao.click(f"[data-view=online-{tipo}]")
    anfitriao.fill("[data-in=me]", "Ana")
    anfitriao.click("[data-create-room]")                   # as regras ficam na tela de criar a sala
    if palavras > 1:
        anfitriao.click(f"[data-set=words][data-v='{palavras}']")
    anfitriao.click("[data-host]")
    anfitriao.wait_for_timeout(500)
    codigo = anfitriao.inner_text("#croom .code")
    convidado.click("[data-more]")
    convidado.click(f"[data-view={tipo}]")
    convidado.click(f"[data-view=online-{tipo}]")
    convidado.fill("[data-in=me]", "Beto")
    convidado.fill("#jcode", codigo)
    convidado.click("[data-join]")
    convidado.wait_for_timeout(1000)
    return anfitriao, convidado


def teste_coop_online_sincroniza(t):
    a, b = montar_sala(t, "coop")
    resposta = t.resposta(a)
    t.igual(b.evaluate("game.ans.n"), "", "o convidado não recebe a resposta antes do fim (não dá para espiar)")
    t.palpitar(a, t.outra_palavra(a))
    t.igual(b.evaluate("game.g.length"), 1, "o palpite do anfitrião deveria aparecer para o convidado")
    t.palpitar(b, t.outra_palavra(b, exceto=[resposta, b.evaluate("game.g[0]")]))
    t.igual(a.evaluate("game.g.length"), 2, "o palpite do convidado deveria aparecer para o anfitrião")
    t.igual(a.evaluate("game.e"), b.evaluate("game.e"), "as cores são as mesmas nas duas abas")
    t.palpitar(a, resposta, esperar=3500)
    t.igual(b.evaluate("game.ans.n"), resposta, "no fim, o convidado recebe a resposta")


def teste_versus_online_com_duas_palavras(t):
    a, b = montar_sala(t, "versus", palavras=2)
    respostas = [t.resposta(a, 0), t.resposta(a, 1)]
    t.igual(b.evaluate("document.querySelectorAll('#board .bd').length"), 2, "tabuleiros que o convidado vê")
    t.palpitar(a, respostas[0])
    t.palpitar(b, respostas[1], esperar=3500)
    t.confere(b.evaluate("game.vs.roundOver"), "a rodada deveria ter acabado para o convidado")
    t.igual(a.evaluate("game.vs.bs"), b.evaluate("game.vs.bs"), "placar de palavras igual nas duas abas")


def teste_tema_de_cada_jogador_no_placar_online(t):
    """O placar mostra o tema de cada um, nos dois aparelhos, sem mudar as cores do tabuleiro de ninguém."""
    a, b = montar_sala(t, "versus")
    for pagina, quem in ((a, "anfitrião"), (b, "convidado")):
        chips = pagina.evaluate("[...document.querySelectorAll('#sb .lk')].map(e => e.textContent)")
        t.igual(len(chips), 2, f"um selo de tema por jogador ({quem})")
        t.confere(all(c for c in chips), f"o selo diz o nome do tema ({quem}): {chips}")
    t.igual(a.evaluate("document.querySelectorAll('#sb .pc.framed[data-look]').length"), 2, "cada cartão com a moldura do tema do dono")
    a.wait_for_timeout(1800)
    a.evaluate("game.coop.looks = ['prancheta', 'papel']; renderScoreboard()")
    t.igual(a.evaluate("[...document.querySelectorAll('#sb .pc')].map(e => e.classList.contains('rare'))"), [True, False], "tema de insígnia ganha moldura especial")
    t.confere(a.evaluate("!document.querySelector('#sb .pc.intro')"), "a entrada com efeito acontece só uma vez por sala")
    t.igual(a.evaluate("knownLook('tema-de-versao-futura')"), None, "tema que esta versão não conhece fica neutro")


def teste_link_da_sala_entra_direto(t):
    """Quem abre o link da sala (?sala=CODIGO) entra sem digitar o código: sem conta, só confirma o nome numa janela curta."""
    ctx = t.contexto(online=True)
    anfitriao = t.pagina(ctx)
    anfitriao.click("[data-more]")
    anfitriao.click("[data-view=coop]")
    anfitriao.click("[data-view=online-coop]")
    anfitriao.fill("[data-in=me]", "Ana")
    anfitriao.click("[data-create-room]")
    anfitriao.click("[data-host]")
    anfitriao.wait_for_timeout(500)
    codigo = anfitriao.inner_text("#croom .code")
    t.confere(anfitriao.is_visible("[data-share-room]"), "botão de enviar o link")
    link = anfitriao.evaluate(f"roomLink('{codigo}', 'coop')")
    t.confere(link.endswith(f"?sala={codigo}&modo=coop"), f"link da sala: {link}")
    convidado = ctx.new_page()
    convidado.goto(link)
    convidado.wait_for_selector("#md #linkName", timeout=8000)
    t.igual(convidado.input_value("#linkName"), "Ana", "o nome guardado já vem escrito (mesmo aparelho)")
    convidado.fill("#linkName", "Beto")
    convidado.click("#md [data-link-join]")
    convidado.wait_for_timeout(3500)
    t.confere(convidado.evaluate("isOnline()"), "o link já entra na sala")
    t.igual(anfitriao.evaluate("game.coop.names[1]"), "Beto", "o anfitrião vê o nome escolhido, nunca \"Jogador\"")
    t.confere("sala=" not in convidado.url, "o código sai do endereço depois de usado")
    t.confere(anfitriao.evaluate("isOnline() && game.mode === 'coop'"), "o anfitrião começa a partida com o amigo")


def teste_cenario_muda_com_a_vez_no_online(t):
    """No online, a tela segue o tema de quem está na vez; as cores das letras jogadas são sempre as da própria pessoa."""
    a, b = montar_sala(t, "versus")
    a.evaluate("game.coop.looks = ['dourado', 'prancheta']; render()")
    vez = a.evaluate("game.coop.turn")
    esperado = ["dourado", "prancheta"][vez]
    a.wait_for_selector(f".decor-{esperado}", state="attached")
    t.igual(a.evaluate("document.getElementById('board').dataset.turnLook"), esperado, "moldura do tema de quem está na vez")
    t.igual(a.evaluate("document.documentElement.dataset.skin"), esperado, "a tela inteira fica no tema de quem está na vez")
    t.confere(a.evaluate("document.documentElement.style.getPropertyValue('--ok') !== ''"), "mas as cores das letras jogadas são as da própria pessoa")
    a.evaluate("game.coop.turn ^= 1; render()")
    outro = ["dourado", "prancheta"][vez ^ 1]
    a.wait_for_selector(f".decor-{outro}", state="attached")
    t.igual(a.evaluate("document.getElementById('board').dataset.turnLook"), outro, "trocou a vez: troca o cenário")
    t.confere(a.locator("#board .turn-look-tag").count() == 1, "mostra de quem é a vez")
    a.evaluate("store.set('turnLook', false); turnLookKey = '-'; syncTurnLook()")
    t.confere(a.evaluate("!document.getElementById('board').dataset.turnLook && !document.querySelector('.decor-dourado:not(.decor-out), .decor-prancheta:not(.decor-out)')"),
              "desligado em Aparência: volta ao próprio tema")
    t.confere(a.evaluate("!['dourado', 'prancheta'].includes(document.documentElement.dataset.skin) && document.documentElement.style.getPropertyValue('--ok') === ''"),
              "com as próprias cores")


def teste_cores_das_letras_legiveis_em_todos_os_pares_de_tema(t):
    """Tema da vez no online: em qualquer par de temas, claro ou escuro, o verde e o amarelo de quem
    olha ficam visíveis no fundo do outro (ou as casas ganham contorno), e o cinza é o do tema da vez."""
    pg = t.pagina()
    res = pg.evaluate("""() => {
      const root = document.documentElement, probe = document.createElement('div');
      document.body.append(probe);
      // o resto da tela escondido durante a conta: as cores vêm só das variáveis, e cada leitura
      // não precisa recalcular o estilo da página inteira (milhares de leituras ficam 10x mais rápidas)
      const escondidos = [...document.body.children].filter(e => e !== probe)
        .map(e => [e, e.style.getPropertyValue('display'), e.style.getPropertyPriority('display')]);
      escondidos.forEach(([e]) => e.style.setProperty('display', 'none', 'important'));
      const ler = v => { probe.style.background = `var(${v})`; return getComputedStyle(probe).backgroundColor; };
      const temas = SKINS.filter(s => !s.custom).map(s => s.id), ruins = [];
      game.coop = { type: 'online', looks: [null, null], turn: 0 };
      for (const modo of ['light', 'dark']) {
        root.dataset.mode = modo;
        for (const a of temas) for (const b of temas) {
          if (a === b) continue;
          store.set('skin', a);
          paintTurnColors(SKINS.find(s => s.id === b));
          const bg = ler('--bg'), pior = Math.min(colorContrast(ler('--ok'), bg), colorContrast(ler('--mid'), bg));
          if (pior < 1.8 && !root.classList.contains('turn-ring')) ruins.push(`${modo} ${a}→${b}`);
          if (root.style.getPropertyValue('--no') || root.style.getPropertyValue('--kno')) ruins.push(`${modo} ${a}→${b}: cinza fixo`);
        }
      }
      paintTurnColors(null);
      escondidos.forEach(([e, valor, prioridade]) => e.style.setProperty('display', valor, prioridade));
      probe.remove();
      return ruins;
    }""")
    t.igual(res, [], "pares de tema com letras apagadas")


def teste_entrar_em_sala_que_nao_responde_desiste(t):
    """Entrar numa sala que não responde não fica em "Conectando…" para sempre: avisa e libera tentar de novo."""
    ctx = t.contexto(online=True)
    pg = t.pagina(ctx)
    pg.evaluate("JOIN_WAIT.ms = 1500; window.WebSocket = class { constructor() { this.readyState = 0; } send() {} close() {} }; 0")
    pg.click("[data-more]")
    pg.click("[data-view=coop]")
    pg.click("[data-view=online-coop]")
    pg.fill("[data-in=me]", "Beto")                      # sem nome o jogo nem tenta (teste_controles)
    pg.fill("#jcode", "ZZZZZ")
    pg.click("[data-join]")
    t.confere("Conectando" in t.texto_modal(pg), "primeiro tenta")
    pg.wait_for_timeout(2500)
    t.confere("Não deu para conectar" in t.texto_modal(pg), "depois avisa que não conectou")
    t.confere(pg.evaluate("peer === null && connection === null"), "e larga a tentativa")
