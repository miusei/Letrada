"""Modo Frase, compartilhar como imagem, lembrete diário, erros automáticos e limites grátis."""
import json
import urllib.request

from teste_servidor import DIA, entrar, _ir_para, _abrir_painel, _outro_jogador


def _frase(t, pg, id_=None):
    """Abre o Modo Frase (com uma frase escolhida, se pedir)."""
    pg.wait_for_function("fullDictionary", timeout=15000)
    pg.evaluate("closeModal(); setMode('frase')")
    if id_ is not None:
        pg.evaluate(f"""(() => {{ const alvos = phraseTargets(phraseWords(FRASES[{id_}][0]));
          game.frase = {{ id: {id_}, i: 0, alvos, feitas: [], palpites: 0 }}; game.maxH = alvos.length; setPhraseWord(0); render(); }})()""")
    pg.wait_for_timeout(300)


def teste_todas_as_frases_tem_palavras_para_jogar(t):
    """Cada frase da lista precisa de pelo menos duas palavras jogáveis (com a lista completa)."""
    pg = t.pagina()
    pg.wait_for_function("fullDictionary", timeout=15000)
    pg.evaluate("loadExtraLength(7); loadExtraLength(8)")
    pg.wait_for_function("loadedLengths.has(7) && loadedLengths.has(8) && fullDictionary.size > 0", timeout=15000)
    pg.wait_for_timeout(1500)
    poucas = pg.evaluate("FRASES.filter(f => phraseTargets(phraseWords(f[0])).length < 2).map(f => f[0])")
    t.igual(poucas, [], "frases com menos de duas palavras jogáveis")
    t.confere(pg.evaluate("FRASES.length") >= 60, "lista com frases suficientes")
    t.igual(pg.evaluate("FRASES.filter(f => !f[2] || f[2].length < 15).map(f => f[0])"), [], "toda frase tem o significado")


def teste_frase_avanca_palavra_por_palavra_e_mostra_a_frase(t):
    pg = t.pagina()
    _frase(t, pg, 0)                                         # "Água mole em pedra dura tanto bate até que fura"
    alvos = pg.evaluate("game.frase.alvos.length")
    t.confere(alvos >= 2, "a frase tem várias palavras para descobrir")
    faixa = pg.inner_text(".frase-strip")
    t.confere("_" in faixa and "ÁGUA" not in faixa.upper() and "PEDRA" not in faixa.upper(), f"as palavras-alvo ficam escondidas: {faixa!r}")
    t.confere(pg.evaluate("document.querySelector('#lens .gap.now') !== null"), "a palavra da vez fica marcada")
    for i in range(alvos):
        pg.keyboard.type(pg.evaluate("game.ans.n"))
        pg.keyboard.press("Enter")
        visto = []
        for _ in range(19):                                   # durante a troca não aparece "Nova partida"
            pg.wait_for_timeout(200)
            visto.append(pg.evaluate("!document.querySelector('#hAgain').hidden && document.querySelector('#hAgain').textContent"))
        if i < alvos - 1:
            t.confere(not any(visto), f"sem botão de nova partida entre as palavras: {visto}")
        if i < alvos - 1:
            t.igual(pg.evaluate("game.frase.i"), i + 1, "depois de acertar, vem a próxima palavra")
            t.confere(not pg.evaluate("game.over"), "a partida continua")
    pg.wait_for_function("document.querySelector('#md') && document.querySelector('#md').innerText.includes('Frase completa')", timeout=6000)
    texto = t.texto_modal(pg)
    t.confere("Água mole em pedra dura" in texto and "Ditado popular" in texto, f"no fim aparece a frase inteira: {texto[:200]!r}")
    t.confere("O que quer dizer: Com insistência" in texto, "e o que ela quer dizer")
    compartilhado = pg.evaluate("shareText()")
    t.confere(compartilhado.startswith(f"Letrada · Frase · {alvos}/{alvos} palavras · {alvos} palpites"), compartilhado)
    t.confere("ÁGUA" not in compartilhado.upper() and "PEDRA" not in compartilhado.upper(), "o texto não entrega a frase")
    t.igual(pg.evaluate("store.get('stats').frase.wins"), 1, "vitória conta nas estatísticas do modo")


def teste_frase_errada_acaba_e_continua_depois_de_recarregar(t):
    pg = t.pagina()
    _frase(t, pg, 0)
    t.palpitar(pg, pg.evaluate("game.ans.n"), esperar=3800)
    pg.reload()
    pg.wait_for_function(t.PRONTO, timeout=15000)
    pg.evaluate("DONATION.semAnuncios = true; renderSupportButton()")
    t.igual(pg.evaluate("game.mode === 'frase' && game.frase.i"), 1, "recarregar continua na mesma palavra da frase")
    for _ in range(pg.evaluate("availableRows()")):
        t.palpitar(pg, t.outra_palavra(pg))
    pg.wait_for_timeout(1500)
    texto = t.texto_modal(pg)
    t.confere("Não foi dessa vez" in texto and "1 de" in texto and "a palavra era" in texto.lower()
              and pg.evaluate("game.ans.w").upper() in texto.upper(), f"fim com a palavra: {texto[:160]!r}")
    t.confere("Água mole em pedra dura" in texto, "mostra a frase inteira")


def teste_frase_no_menu_de_modos(t):
    pg = t.pagina()
    pg.click("[data-more]")
    pg.click("#md [data-pick=frase]")
    pg.wait_for_timeout(500)
    t.igual(pg.evaluate("game.mode"), "frase", "os Modos de jogo abrem o Modo Frase")
    t.confere(pg.is_visible(".frase-strip"), "a frase aparece acima do tabuleiro")
    t.confere(not pg.locator("#modes [data-tam]").count(), "sem seletor de tamanho")


def teste_compartilhar_como_imagem(t):
    pg = t.pagina()
    for _ in range(pg.evaluate("availableRows()")):
        t.palpitar(pg, t.outra_palavra(pg))
    pg.wait_for_timeout(1200)
    t.confere(pg.is_visible("#md [data-share-image]"), "o fim da partida oferece compartilhar como imagem")
    # js/imagem.js não é da abertura: chega só no primeiro toque em compartilhar (js/modulos.js)
    t.confere(pg.evaluate("typeof drawShareImage === 'undefined' && !document.querySelector('script[src=\"js/imagem.js\"]')"),
              "a abertura não baixa o desenho da imagem")
    with pg.expect_download() as baixado:
        pg.click("#md [data-share-image]")
    t.confere(baixado.value.suggested_filename.endswith(".png"), "o primeiro toque carrega a parte e já baixa o PNG")
    t.igual(pg.evaluate("document.querySelectorAll('script[src=\"js/imagem.js\"]').length"), 1, "carregada uma vez")
    t.confere(pg.evaluate("document.querySelector('script[src=\"js/imagem.js\"]').nonce === document.querySelector('script[src=\"pacote/letrada.js\"]').nonce"),
              "com o mesmo nonce dos outros scripts")
    tamanho = pg.evaluate("drawShareImage().then(c => [c.width, c.height])")
    t.igual(tamanho, [1080, 1350], "imagem no tamanho de post")
    cores = pg.evaluate("""drawShareImage().then(c => { const d = c.getContext('2d').getImageData(540, 5, 1, 1).data; return [d[0], d[1], d[2]]; })""")
    fundo = pg.evaluate("getComputedStyle(document.body).backgroundColor")
    t.confere(f"{cores[0]}, {cores[1]}, {cores[2]}" in fundo, f"fundo com a cor do tema ({cores} × {fundo})")
    with pg.expect_download() as baixado:
        pg.click("#md [data-share-image]")
    t.confere(baixado.value.suggested_filename.endswith(".png"), "de novo, já carregada: sem compartilhar arquivos, baixa o PNG")


def teste_erro_do_jogo_vai_para_o_painel(t):
    """Erro de programação vai sozinho para o servidor (uma vez por erro, com limite) e o dono vê no painel."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    pg.evaluate("appVersion = { versao: '1.46.0' }")
    for _ in range(3):                                                             # o mesmo erro (em js/frase.js) vai uma vez só
        pg.evaluate("setTimeout(phraseStripHtml, 0)")
    pg.evaluate("loadModule('imagem')")                                          # js/imagem.js chega sob demanda
    pg.evaluate("setTimeout(() => { const g = game; game = null; setTimeout(() => { game = g; }); shareGrids(); }, 0)")   # js/imagem.js
    pg.evaluate("setTimeout(() => { throw new Error('de fora'); }, 0)")           # código que não é do jogo: fica de fora
    pg.wait_for_timeout(800)
    t.erros.clear()                                                                # os erros foram de propósito
    erros = pg.evaluate("__mockSrv.state.erros || []")
    t.igual(sorted(e["onde"].split(":")[0] for e in erros), ["js/frase.js", "js/imagem.js"], f"dois erros do jogo, cada um uma vez: {erros}")
    t.confere(all(e["versao"] == "1.46.0" and e["vezes"] == 1 for e in erros), f"versão e contagem: {erros}")
    t.confere(all(" · " in list(e["aparelhos"])[0] for e in erros), "tipo de aparelho")
    pg.evaluate("reportError('TypeError: Failed to fetch', 'js/servidor.js:1:1')")  # falha de rede não é erro do código
    pg.evaluate("for (let i = 0; i < 10; i++) reportError('mais um ' + 'abcdefghij'[i], 'js/tela.js:1:1')")
    pg.wait_for_timeout(500)
    t.igual(len(pg.evaluate("__mockSrv.state.erros")), 5, "no máximo 5 erros por sessão")

    entrar(t, pg)
    painel = _abrir_painel(t, ctx)
    _ir_para(painel, "erros")
    painel.wait_for_timeout(600)
    texto = painel.inner_text("#conteudo")
    t.confere("Erros do jogo" in texto and "1.46.0" in texto, f"painel lista os erros: {texto[:200]!r}")
    painel.click("[data-erro-acao=resolver] >> nth=0")
    painel.wait_for_timeout(500)
    t.confere(painel.is_visible("[data-erro-acao=reabrir]"), "marcar como resolvido")
    painel.click("[data-erros-limpar]")
    painel.wait_for_timeout(500)
    t.igual(painel.locator("[data-erro-acao=reabrir]").count(), 0, "apaga os resolvidos")


def teste_limites_gratis_no_painel(t):
    ctx = t.contexto(data=DIA, online=True)
    pg = t.pagina(ctx)
    entrar(t, pg)
    pg.evaluate("fetch(ROOMS.url.replace(/^ws/, 'http') + '/salas')")              # uma consulta à lista conta como uso
    pg.wait_for_timeout(300)
    painel = _abrir_painel(t, ctx)
    _ir_para(painel, "sistema")
    painel.wait_for_function("document.querySelector('#conteudo').textContent.includes('Limites grátis')", timeout=6000)
    texto = painel.inner_text("#conteudo")
    t.confere("de 500 MB" in texto and "de 50.000" in texto, f"limites do Supabase: {texto[:300]!r}")
    t.confere("Pedidos hoje ao servidor de salas" in texto and "de 100.000" in texto, "uso do servidor de salas")
    t.confere(painel.locator(".limite").count() >= 4, "uma barra por limite")


_ASSINAR = """(() => {
  window.__push = { endpoint: 'https://fcm.googleapis.com/fcm/send/teste' + Math.random().toString(36).slice(2) };
  window.Notification = { permission: 'default', requestPermission: async () => (Notification.permission = 'granted') };
  window.PushManager = function () {};
  const pm = { _s: null, getSubscription: async () => pm._s,
    subscribe: async o => { if (!(o.applicationServerKey instanceof Uint8Array) || o.applicationServerKey.length !== 65) throw new Error('chave');
      pm._s = { endpoint: __push.endpoint, unsubscribe: async () => { pm._s = null; return true; } }; return pm._s; } };
  Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve({ pushManager: pm }), controller: null,
    register: async () => ({}), getRegistration: async () => null, addEventListener() {} } });
})()"""


def _lembretes(pg):
    base = pg.evaluate("ROOMS.url").replace("ws://", "http://")
    with urllib.request.urlopen(f"{base}/teste/lembretes") as r:
        return json.load(r)


def teste_lembrete_diario_liga_avisa_que_jogou_e_desliga(t):
    ctx = t.contexto(online=True, data=False)         # data de verdade: o servidor de salas confere o dia de hoje
    ctx.add_init_script(_ASSINAR)
    pg = t.pagina(ctx)
    endpoint = pg.evaluate("__push.endpoint")
    pg.evaluate("showSettings('geral')")
    t.confere("Lembrete diário" in t.texto_modal(pg), "a opção fica em Configurações → Jogo")
    pg.click("#md [data-reminder]")
    pg.select_option("#rmHour", "20")
    pg.click("#md [data-rm-on]")
    pg.wait_for_function("document.querySelector('#rmMsg') && document.querySelector('#rmMsg').textContent.includes('20h')", timeout=6000)
    inscricoes = _lembretes(pg)
    t.igual(inscricoes.get(endpoint, {}).get("hora"), 20, f"inscrição no servidor com a hora: {inscricoes}")
    t.igual(pg.evaluate("store.get('lembrete').hora"), 20, "lembra a escolha no aparelho")

    pg.evaluate("closeModal(); setMode('daily')")
    pg.wait_for_timeout(600)
    t.palpitar(pg, t.resposta(pg), esperar=4000)
    pg.wait_for_timeout(800)
    t.confere(_lembretes(pg)[endpoint]["jogou"] > 0, "jogou a de hoje: o lembrete de hoje não toca")

    pg.evaluate("closeModal(); showReminder()")
    pg.click("#md [data-rm-off]")
    pg.wait_for_timeout(600)
    t.confere(endpoint not in _lembretes(pg), "desligar apaga a inscrição")
    t.igual(pg.evaluate("store.get('lembrete', null)"), None, "e esquece a escolha")


def teste_lembrete_bloqueado_explica(t):
    ctx = t.contexto(online=True)
    ctx.add_init_script(_ASSINAR.replace("(Notification.permission = 'granted')", "(Notification.permission = 'denied')"))
    pg = t.pagina(ctx)
    pg.evaluate("showReminder()")
    pg.click("#md [data-rm-on]")
    pg.wait_for_timeout(600)
    t.confere("bloqueadas" in pg.inner_text("#rmMsg"), "avisa que as notificações estão bloqueadas")
    t.confere(pg.evaluate("__push.endpoint") not in _lembretes(pg), "nada vai para o servidor")


def teste_tema_liberado_por_insignia_avisa_uma_vez(t):
    """Tema novo por insígnia ganha aviso próprio (fora da partida); o que já tinha num aparelho novo não."""
    pg = t.pagina()
    pg.evaluate("store.del('looksAvisados'); profile = { insignias: [{ v: 'dourado' }] }; applyBadgePerks()")
    pg.wait_for_timeout(300)
    t.confere(not pg.evaluate("isModalOpen()"), "aparelho novo: o tema que já tinha não é anunciado")
    t.palpitar(pg, t.outra_palavra(pg))
    pg.evaluate("profile = { insignias: [{ v: 'dourado' }, { v: 'aurora' }] }; applyBadgePerks()")
    pg.wait_for_timeout(600)
    t.confere(not pg.evaluate("isModalOpen()"), "no meio da partida, espera")
    for _ in range(pg.evaluate("availableRows() - game.g.length")):
        t.palpitar(pg, t.outra_palavra(pg))
    pg.wait_for_timeout(1200)
    pg.evaluate("closeModal()")
    pg.wait_for_function("document.querySelector('#md') && document.querySelector('#md').innerText.includes('Tema novo')", timeout=8000)
    texto = t.texto_modal(pg)
    t.confere("O tema Aurora foi liberado" in texto and "Mais opções (☰) → Aparência → Temas" in texto, texto[:200])
    pg.click("#md .cf-btns [data-close]")
    pg.evaluate("applyBadgePerks()")
    pg.wait_for_timeout(3500)
    t.confere(not pg.evaluate("isModalOpen()"), "avisa uma vez só")


def teste_prancheta_letra_vira_tinta_ao_enviar(t):
    """No tema Prancheta, a letra a lápis (Caveat) vira a letra do jogo no meio do giro, uma por uma."""
    t.rapido = False                     # confere o meio da animação de verdade
    ctx = t.contexto(armazenamento="localStorage.setItem('palpite:seen','true');localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));localStorage.setItem('palpite:looks',JSON.stringify(['prancheta']));")
    pg = t.pagina(ctx)
    pg.evaluate("store.set('skin', 'prancheta'); store.set('seasonOff', (seasonalSkin() || {}).key || ''); applySkin('prancheta')")
    pg.wait_for_timeout(500)
    pg.keyboard.type(t.outra_palavra(pg))
    pg.keyboard.press("Enter")
    fonte = "[...document.querySelectorAll('#board .row')[0].children].map(e => getComputedStyle(e).fontFamily.split(',')[0].replace(/\"/g, ''))"
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('#board .row .tile')).animationName").startswith("bp-ink"), "o giro da Prancheta é o da tinta")
    pg.wait_for_timeout(700)
    agora = pg.evaluate(fonte)
    t.confere(agora[0] != "Caveat" and agora[-1] == "Caveat", f"no meio do giro, as primeiras já a tinta e as últimas ainda a lápis: {agora}")
    pg.wait_for_timeout(2800)
    t.confere("Caveat" not in pg.evaluate(fonte), "depois do giro, tudo a tinta")


def teste_conquista_secreta_de_quem_abre_com_aureo(t):
    pg = t.pagina()
    t.confere("Abre-alas" not in pg.evaluate("achievementsHtml()") and pg.evaluate("achievementsHtml()").count("???") == pg.evaluate("ACHIEVEMENTS.filter(a => a.secret && !a.hidden).length"),
              "oculta: nem o ??? aparece antes de conquistar")

    def vencer(abertura):
        if t.resposta(pg) == abertura:
            abertura = "OUVIA"
        t.palpitar(pg, abertura)
        t.palpitar(pg, t.resposta(pg), esperar=3500)
        pg.wait_for_timeout(2500)
        pg.evaluate("closeModal(); newGame('classic')")
        pg.wait_for_timeout(600)

    pg.evaluate("store.set('abreAlas', { seq: VOWEL_OPENER_GOAL - 2, best: VOWEL_OPENER_GOAL - 2 })")
    vencer("AUDIO")
    t.igual(pg.evaluate("store.get('abreAlas').seq"), pg.evaluate("VOWEL_OPENER_GOAL - 1"), "vitória aberta com uma das palavras soma")
    pg.evaluate("(() => { const real = game; game = { ...real, g: ['UNIAO'], won: false }; recordVowelOpener(); game = real; })()")
    t.igual(pg.evaluate("store.get('abreAlas').seq"), pg.evaluate("VOWEL_OPENER_GOAL - 1"), "perder abrindo com uma delas não zera")
    vencer(t.outra_palavra(pg, exceto=pg.evaluate("VOWEL_OPENERS") + [t.resposta(pg)]))
    t.igual(pg.evaluate("store.get('abreAlas').seq"), 0, "abrir com outra palavra zera a sequência")
    t.confere(not pg.evaluate("savedAchievements()['s-aureo']"), "sem a conquista")
    pg.evaluate("store.set('abreAlas', { seq: VOWEL_OPENER_GOAL - 1, best: VOWEL_OPENER_GOAL - 1 })")
    vencer("AUREO")
    t.confere(pg.evaluate("savedAchievements()['s-aureo'][0]"), "10 seguidas: ganha a conquista")
    t.confere("Abre-alas" in pg.evaluate("achievementsHtml()") and "👀" in pg.evaluate("achievementsHtml()"), "depois aparece, com os olhinhos")
    t.confere("Achou que eu não ia perceber?" in pg.evaluate("achievementsHtml()"), "com a frase no cartão")


def teste_avisos_de_amizade_e_lista_sem_nome_cortado(t):
    """Pedido enviado e aceito viram aviso para a outra pessoa; o aviso leva aos pedidos; o nome do amigo não fica espremido."""
    pg = t.pagina(data=DIA)
    _outro_jogador(pg, 60, "AMG234", "Amiga de Longa Data")
    entrar(t, pg)
    pg.evaluate("rpc('adicionar_amigo', { codigo: 'AMG234' })")
    pg.wait_for_timeout(300)
    avisos = pg.evaluate("__mockSrv.state.players.p60.avisos")
    t.confere(any(a["tipo"] == "amizade" and a["texto"].endswith("quer ser seu amigo.") for a in avisos), f"quem recebe o pedido é avisado: {avisos}")
    # agora o pedido vem da outra pessoa e é aceito aqui
    pg.evaluate("""(() => { const s = __mockSrv.state; s.requests = [{ de: 60, para: s.players[Object.keys(s.players).find(k => s.players[k].id === 1)].id }];
      const eu = Object.values(s.players).find(p => p.id === 1);
      eu.avisos = [{ id: 9, tipo: 'amizade', texto: 'Amiga de Longa Data (#AMG234) quer ser seu amigo.', criado: new Date().toISOString() }];
      localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    pg.reload()
    pg.wait_for_function(t.PRONTO, timeout=15000)
    pg.evaluate("DONATION.semAnuncios = true; renderSupportButton()")
    pg.wait_for_function("document.querySelector('#md') && document.querySelector('#md').innerText.includes('quer ser seu amigo')", timeout=8000)
    t.confere("Amigos" in t.texto_modal(pg), "janela de aviso de amizade")
    pg.click("#md [data-friends]")
    pg.wait_for_timeout(600)
    t.confere("Pedidos para você" in pg.text_content("#md"), "\"Ver pedidos\" abre os pedidos")
    pg.click("[data-faccept='AMG234']")
    pg.wait_for_timeout(600)
    avisos = pg.evaluate("__mockSrv.state.players.p60.avisos")
    t.confere(any(a["texto"].endswith("aceitou seu pedido de amizade.") for a in avisos), "quem pediu é avisado que foi aceito")
    pg.set_viewport_size({"width": 360, "height": 740})
    pg.wait_for_timeout(300)
    cortado = pg.evaluate("(() => { const n = document.querySelector('#md .pn-amigos .pn-tx b'); return n.scrollWidth > n.clientWidth + 1; })()")
    t.confere(not cortado, "no celular, o nome do amigo aparece inteiro")
    t.confere(pg.is_visible("#md .pn-amigos .pn-tx small"), "a situação fica embaixo do nome")


def teste_lancamento_volta_ao_numero_1_e_zera_a_sequencia(t):
    """Em 01/01/2027 a Palavra do dia volta a ser nº 1 na tela (por dentro continua), o beta vira "beta nº" e a sequência recomeça."""
    ctx = t.contexto(data="2027-01-01T10:00:00-03:00", armazenamento=(
        "localStorage.setItem('palpite:seen','true');localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:stats',JSON.stringify({daily:{played:10,wins:10,streak:10,best:10,last:23,dist:{}}}));"
        "localStorage.setItem('palpite:colecao',JSON.stringify('22+CRISE 23+FEITO'));"))
    pg = t.pagina(ctx)
    t.igual(pg.evaluate("[todayNumber(), LAUNCH_DAY]"), [24, 24], "por dentro o número continua")
    t.igual(pg.evaluate("currentStreak()"), 0, "a sequência do beta não passa do lançamento")
    pg.evaluate("closeModal(); setMode('daily')")
    pg.wait_for_timeout(600)
    t.confere(pg.inner_text("#modes .tam-chip").strip().endswith("Nº 1"), "o chip mostra o número da Palavra do dia: " + pg.inner_text("#modes .tam-chip"))
    t.igual(pg.get_attribute("#modes .tam-chip", "aria-label"), "Palavra do dia nº 1", "e o leitor de tela também")
    t.palpitar(pg, t.resposta(pg), esperar=4000)
    pg.wait_for_timeout(1000)
    t.confere(pg.evaluate("shareText()").startswith("Letrada · Palavra do dia nº 1"), "o compartilhar usa o nº 1")
    t.igual(pg.evaluate("store.get('stats').daily.streak"), 1, "a sequência recomeça em 1")
    t.confere("beta nº 23" in pg.evaluate("collectionHtml()"), "a coleção marca os dias do beta")


def teste_balanco_por_periodo_categoria_e_previsao(t):
    """Balanço: entradas, saídas por categoria, desmarcar um gasto muda o resultado, tabelas por mês e previsão; "Paguei" lança a conta."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    painel = _abrir_painel(t, ctx)
    hoje = painel.evaluate("hojeBR()")
    painel.evaluate(f"""(async () => {{
      await chamar('admin_financas_salvar', {{ tipo: 'anuncios', dia: '{hoje}', valor: 50 }});
      await chamar('admin_financas_salvar', {{ tipo: 'custo', dia: '{hoje}', valor: 40, descricao: 'Domínio', categoria: 'dominio' }});
      await chamar('admin_financas_salvar', {{ tipo: 'custo', dia: '{hoje}', valor: 100, descricao: 'Anúncio no TikTok', categoria: 'divulgacao' }});
      await chamar('admin_conta_fixa_salvar', {{ id: null, nome: 'Servidor', valor: 10, recorrencia: 'mensal', vence: '{hoje}', categoria: 'servidor' }});
    }})()""")
    _ir_para(painel, "balanco")
    painel.wait_for_function("document.querySelector('#conteudo').textContent.includes('Saídas por categoria')", timeout=6000)
    texto = painel.inner_text("#conteudo")
    t.confere("R$ 50,00" in texto and "R$ 140,00" in texto and "−R$ 90,00" in texto, f"entradas, saídas e prejuízo do ano: {texto[:500]!r}")
    t.confere("Domínio" in texto and "Divulgação" in texto, "separado por categoria")
    painel.uncheck("[data-bal-cat=divulgacao]")
    painel.wait_for_timeout(600)
    texto = painel.inner_text("#conteudo")
    t.confere("R$ 10,00" in texto and "com todos os gastos" in texto, f"sem a divulgação, o resultado fica positivo: {texto[:500]!r}")
    t.confere("Fim do mês" in texto and "trimestre" in texto and "Fim de" in texto, "previsão para o fim do mês, trimestre e ano")
    painel.click("[data-periodo=mes]")
    painel.wait_for_timeout(500)
    t.confere("Por mês" in painel.inner_text("#conteudo"), "tabela por mês")
    painel.click("[data-bal-todos]")
    painel.wait_for_timeout(500)
    t.confere("−R$ 90,00" in painel.inner_text("#conteudo"), "marcar todos de novo")
    painel.evaluate(f"chamar('admin_financas_salvar', {{ tipo: 'custo', dia: '{hoje}', valor: 120, descricao: 'Domínio do ano', categoria: 'dominio', recorrencia: 'anual' }})")
    painel.wait_for_timeout(300)
    painel.click("[data-periodo=mes]")
    painel.wait_for_timeout(600)
    texto = painel.inner_text("#conteudo")
    t.confere("R$ 150,00" in texto and "1 de 12 parcelas" in painel.text_content("#conteudo"), f"anual diluído: só 1/12 (R$ 10) entra no mês: {texto[:600]!r}")
    painel.uncheck("[data-bal-diluir]")
    painel.wait_for_timeout(600)
    t.confere("R$ 260,00" in painel.inner_text("#conteudo"), "sem diluir, o anual entra inteiro no mês em que foi pago")
    painel.check("[data-bal-diluir]")
    painel.wait_for_timeout(400)
    _ir_para(painel, "contas")
    painel.wait_for_timeout(600)
    painel.click("[data-conta-pagou]")
    painel.wait_for_timeout(600)
    _ir_para(painel, "lancamentos")
    painel.wait_for_timeout(600)
    t.confere("Servidor" in painel.inner_text("#conteudo") and "mensal" in painel.inner_text("#conteudo"), "\"Paguei\" lança a conta como custo, com a frequência")


def teste_financas_lancar_corrigir_filtrar_e_baixar(t):
    """Lançamentos: outra receita, corrigir um custo, filtrar por saídas e categoria, buscar e baixar a planilha; Resumo do ano."""
    ctx = t.contexto(data=DIA, accept_downloads=True)
    pg = t.pagina(ctx)
    entrar(t, pg)
    painel = _abrir_painel(t, ctx)
    _ir_para(painel, "lancamentos")
    painel.wait_for_timeout(500)
    painel.fill("[data-lanc-desc]", "Hospedagem")
    painel.select_option("[data-lanc-cat]", "servidor")
    painel.fill("[data-lanc-valor]", "80")
    painel.click("[data-lanc-salvar]")
    painel.wait_for_timeout(400)
    painel.click("[data-lanc-tipo=receita]")
    painel.wait_for_timeout(300)
    painel.fill("[data-lanc-desc]", "Patrocínio")
    painel.fill("[data-lanc-valor]", "30")
    painel.click("[data-lanc-salvar]")
    painel.wait_for_timeout(500)
    texto = painel.inner_text("#conteudo")
    t.confere("+R$ 30,00" in texto and "−R$ 80,00" in texto and "resultado −R$ 50,00" in texto, f"extrato com entradas, saídas e resultado: {texto[:700]!r}")
    painel.click("tr:has-text('Hospedagem') [data-lanc-editar]")
    painel.wait_for_selector("text=Corrigindo", timeout=3000)
    painel.fill("[data-lanc-valor]", "60")
    painel.click("[data-lanc-salvar]")
    painel.wait_for_timeout(500)
    t.confere("−R$ 60,00" in painel.inner_text("#conteudo") and "−R$ 80,00" not in painel.inner_text("#conteudo"), "corrige o valor")
    painel.select_option("[data-lanc-filtro]", "saidas")
    painel.wait_for_timeout(500)
    t.confere("Patrocínio" not in painel.inner_text("#conteudo .scroll"), "filtro: só saídas")
    painel.select_option("[data-lanc-filtro]", "todos")
    painel.wait_for_timeout(400)
    painel.fill("[data-lanc-busca]", "patroc")
    painel.press("[data-lanc-busca]", "Enter")
    painel.wait_for_timeout(500)
    t.confere("Hospedagem" not in painel.inner_text("#conteudo .scroll") and "Patrocínio" in painel.inner_text("#conteudo .scroll"), "busca")
    with painel.expect_download() as baixado:
        painel.click("[data-lanc-csv]")
    conteudo = open(baixado.value.path(), encoding="utf-8-sig").read()
    t.confere(conteudo.startswith("Data;Tipo") and "Patrocínio" in conteudo and "30,00" in conteudo, f"planilha: {conteudo[:200]!r}")
    _ir_para(painel, "financas")
    painel.wait_for_timeout(500)
    texto = painel.inner_text("#conteudo")
    t.confere("−R$ 30,00" in texto and "para fechar o ano no zero" in texto, f"Resumo: prejuízo do ano e quanto falta: {texto[:600]!r}")


def teste_frase_no_modo_dificil_esconde_tudo_e_sem_dicas(t):
    pg = t.pagina()
    pg.evaluate("a11y.hard = true")
    _frase(t, pg)
    pg.evaluate("newPhraseGame(); render()")
    pg.wait_for_timeout(300)
    f = pg.evaluate("[game.frase.dificil, game.maxH]")
    t.igual(f, [True, 0], "difícil e sem dicas")
    curtas = pg.evaluate("phraseWords(FRASES[game.frase.id][0]).filter((w, i) => w.w && !game.frase.alvos.includes(i)).map(w => w.t)")
    faixa = pg.inner_text(".frase-strip")
    t.confere(all(c not in faixa.split() for c in curtas), f"as palavras curtas também ficam escondidas: {faixa!r} {curtas}")
    t.confere(pg.evaluate("shareText()").startswith("Letrada · Frase (difícil)"), "o compartilhar avisa o difícil")


PROMO_NO_AR = ("__mockSrv.state.promos = [{ id: 7, nome: 'Lançamento', de: '2026-12-11', ate: '2026-12-13', preco: 19.99, promo: 9.99,"
               " aviso: 'Sem anúncios pela metade do preço!', contagem: true, estilo: 'festa', antecedencia: 0, vistos: 0, cliques: 0, fechados: 0 }];"
               " __mockSrv.state.apoioPreco = { preco: 19.99 }; __mockSrv.save()")


def teste_faixa_da_promocao_no_jogo(t):
    """A promoção no ar mostra a faixa especial: some na partida, abre a oferta, conta uma vez por aparelho e, fechada, não volta.
    No computador (no celular em pé a faixa é de uma linha e recolhe: teste_controles)."""
    ctx = t.contexto(data=DIA, largura=1366, altura=768)
    pg = t.pagina(ctx)
    pg.evaluate(PROMO_NO_AR + "; store.del('precoApoio')")
    pg.wait_for_function(t.PRONTO, timeout=15000)
    pg.evaluate("DONATION.semAnuncios = true; renderSupportButton(); promoNaAbertura = !!promoParaMostrar(); syncPromo()")   # área de apoio ligada no teste (config.js entrega desligada)
    pg.wait_for_selector("#promo:not([hidden]) .pr-faixa", timeout=8000)
    texto = pg.inner_text("#promo")
    t.confere("−50%" in texto and "metade do preço" in texto and "Lançamento" in texto and "termina em" in texto, texto)
    t.confere("sem anúncios para sempre" in texto.lower() and "Últimas horas" not in texto, "diz o que é a oferta; longe do fim, sem urgência")
    t.confere(pg.is_visible("#promo .pr-ver"), "a seta mostra que dá para tocar")
    pg.evaluate("promoAtual.fim = new Date(Date.now() + 5 * 36e5 + 3e5).toISOString(); promoContar()")
    t.confere(pg.inner_text("#promo [data-pr-tempo]").startswith("Últimas horas! termina em 5h")
              and pg.evaluate("document.querySelector('#promo [data-pr-tempo]').classList.contains('pr-urgente')"), "nas últimas 24 horas, urgência")
    t.confere(pg.query_selector("#promo .pr-festa .pr-confete") is not None, "estilo festa com confete")
    t.igual([pg.inner_text("#promo .pr-precos s"), pg.inner_text("#promo .pr-novo")], ["R$ 19,99", "R$ 9,99"], "preço normal riscado e o da promoção")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('#promo .pr-novo')).animationName"), "pr-pulsa", "preço da promoção pulsando")
    antes = pg.inner_text("#promo [data-pr-tempo]")
    pg.evaluate("promoContar()")
    t.confere("termina em" in pg.inner_text("#promo [data-pr-tempo]"), f"contagem: {antes}")
    pg.evaluate("closeModal()")
    t.palpitar(pg, t.outra_palavra(pg))
    t.confere(pg.is_hidden("#promo"), "some durante a partida: " + str(pg.evaluate("[game.g.length, game.over, game.mode, !!promoAtual, document.getElementById('promo').hidden, isModalOpen()]")))
    pg.evaluate("setMode('classic'); if (game.g.length) newGame('classic')")
    pg.wait_for_timeout(300)
    t.confere(pg.is_visible("#promo"), "volta numa partida nova")
    pg.click("#promo [data-promo-abrir]")
    pg.wait_for_selector("#md [data-pix-choice=sem][aria-pressed=true]", timeout=5000)
    t.confere("9,99" in pg.inner_text("#md [data-pix-choice=sem]"), "abre a oferta no preço da promoção")
    pg.evaluate("closeModal()")
    pg.click("#promo [data-promo-abrir]")          # segundo toque não conta de novo
    pg.evaluate("closeModal()")
    p = pg.evaluate("__mockSrv.state.promos[0]")
    t.igual([p["vistos"], p["cliques"]], [1, 1], "conta visto e clique uma vez por aparelho")
    pg.click("#promo [data-promo-fechar]")
    t.confere(pg.is_hidden("#promo"), "fecha")
    pg.reload()
    pg.wait_for_function(t.PRONTO, timeout=15000)
    pg.evaluate("DONATION.semAnuncios = true; renderSupportButton(); promoNaAbertura = !!promoParaMostrar(); syncPromo()")   # área de apoio ligada no teste (config.js entrega desligada)
    pg.wait_for_timeout(3500)
    t.confere(pg.is_hidden("#promo"), "fechada não volta")
    t.igual(pg.evaluate("__mockSrv.state.promos[0].fechados"), 1, "conta quem fechou")


def teste_faixa_da_promocao_previa_sem_anuncios_e_parada(t):
    """Aviso antecipado: selo "em breve", sem botão de compra; conta sem anúncios não vê; "Reduzir animações" deixa parada."""
    ctx = t.contexto(data=DIA, largura=1366, altura=768)
    pg = t.pagina(ctx)
    pg.evaluate("__mockSrv.state.promos = [{ id: 8, nome: 'Lançamento', de: '2026-12-14', ate: '2026-12-15', preco: 19.99, promo: 9.99,"
                " aviso: 'No ar!', previa: 'Vem aí: metade do preço', contagem: true, estilo: 'brilho', antecedencia: 3, vistos: 0, cliques: 0, fechados: 0 }];"
                " __mockSrv.state.apoioPreco = { preco: 19.99 }; __mockSrv.save(); store.del('precoApoio')")
    pg.wait_for_function(t.PRONTO, timeout=15000)
    pg.evaluate("DONATION.semAnuncios = true; renderSupportButton(); promoNaAbertura = !!promoParaMostrar(); syncPromo()")   # área de apoio ligada no teste (config.js entrega desligada)
    pg.wait_for_selector("#promo:not([hidden]) .pr-previa", timeout=8000)
    texto = pg.inner_text("#promo")
    t.confere("em breve" in texto and "Vem aí" in texto and "começa em" in texto and "Ver oferta" not in texto, texto)
    t.confere(pg.evaluate("document.querySelector('#promo [data-promo-abrir]').disabled"), "prévia não abre compra")
    t.igual(pg.evaluate("__mockSrv.state.promos[0].vistos"), 0, "prévia não conta como visto da promoção")
    # parado com "Reduzir animações"
    pg.evaluate(PROMO_NO_AR.replace("estilo: 'festa'", "estilo: 'brilho'") + "; store.del('precoApoio'); priceFetched = false; refreshAdFreePrice()")
    pg.wait_for_selector("#promo .pr-no_ar", timeout=5000)
    pg.evaluate("a11y.motion = true; applyAccessibility()")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('#promo .pr-selo')).animationName"), "none", "selo parado")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('#promo .pr-novo')).animationName"), "none", "preço parado")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('#promo .pr-tx'), '::after').display"), "none", "sem reflexo")
    pg.evaluate("store.set('semAnuncios', true); syncPromo()")
    t.confere(pg.is_hidden("#promo"), "conta sem anúncios não vê a faixa")


def teste_painel_promocoes_cria_previa_edita_e_apaga(t):
    """Painel → Promoções: prévia ao vivo (no ar e antecipada), criar, não sobrepor, destaque com números, editar, encerrar e apagar."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    painel = _abrir_painel(t, ctx)
    _ir_para(painel, "promocoes")
    painel.wait_for_selector("#formPromo", timeout=5000)
    t.confere("Escolha as datas" in painel.inner_text("#previaPromo"), "sem dados, pede datas")
    painel.fill("[data-p-nome]", "Lançamento")
    painel.fill("[data-p-de]", "2026-12-12")
    painel.fill("[data-p-ate]", "2026-12-13")
    painel.fill("[data-p-pct]", "50")
    painel.fill("[data-p-aviso]", "Metade do preço só hoje!")
    t.confere("Metade do preço" in painel.inner_text("#previaPromo .pr-faixa") and "−50%" in painel.inner_text("#previaPromo"), "prévia ao vivo")
    t.confere("24/120" in painel.inner_text("#formPromo"), "conta as letras")
    painel.select_option("[data-p-antes]", "2")
    painel.fill("[data-p-previa]", "Vem aí!")
    t.igual(painel.eval_on_selector_all("#previaPromo .pr-faixa", "e => e.length"), 2, "prévia do aviso antecipado também")
    painel.select_option("[data-p-estilo]", "brilho")
    t.confere(painel.query_selector("#previaPromo .pr-brilho") is not None, "troca a animação na prévia")
    painel.click("[data-promo-salvar]")
    painel.wait_for_selector(".pr-destaque.on", timeout=5000)
    t.confere("Lançamento" in painel.inner_text(".pr-destaque") and "viram o aviso" in painel.inner_text(".pr-destaque"), "destaque da promoção no ar")
    # outra nas mesmas datas não pode
    painel.fill("[data-p-de]", "2026-12-13")
    painel.fill("[data-p-ate]", "2026-12-14")
    painel.fill("[data-p-pct]", "25")
    painel.click("[data-promo-salvar]")
    painel.wait_for_timeout(400)
    t.igual(painel.eval_on_selector_all(".pr-lista tbody tr", "e => e.length"), 1, "não cria sobreposta")
    # agendada para depois
    painel.fill("[data-p-de]", "2026-12-20")
    painel.fill("[data-p-ate]", "2026-12-21")
    painel.click("[data-promo-salvar]")
    painel.wait_for_timeout(400)
    t.confere("Agendada" in painel.inner_text(".pr-lista"), "agendada na lista")
    # editar a no ar
    painel.click(".pr-destaque [data-promo-editar]")
    painel.wait_for_timeout(400)
    t.igual(painel.input_value("[data-p-nome]"), "Lançamento", "editar traz os dados")
    painel.fill("[data-p-aviso]", "Último dia!")
    painel.click("[data-promo-salvar]")
    painel.wait_for_timeout(400)
    t.confere("Último dia!" in painel.inner_text(".pr-lista"), "editou")
    # encerrar agora (começou hoje: sai da lista) e apagar a agendada
    painel.click(".pr-destaque [data-promo-encerrar]")
    painel.wait_for_timeout(400)
    t.confere(painel.query_selector(".pr-destaque.on") is None, "encerrada")
    painel.click(".pr-lista [data-promo-apagar]")
    painel.wait_for_timeout(400)
    t.confere("Nenhuma promoção criada" in painel.inner_text("#conteudo"), "apagou")
