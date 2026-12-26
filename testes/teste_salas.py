"""Modo online pelo servidor de salas próprio (pasta salas/), rodando localmente.

Sobe o servidor local (salas/teste/servidor-local.mjs), que usa as mesmas
regras do servidor da Cloudflare, e liga dois "aparelhos" (contextos do
navegador separados) por ele. Sem internet.
"""
import atexit
import os
import socket
import subprocess
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _porta_livre():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


PORTA = _porta_livre()
_servidor = subprocess.Popen(["node", os.path.join(RAIZ, "salas", "teste", "servidor-local.mjs"), str(PORTA)],
                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
atexit.register(_servidor.kill)
_servidor.stdout.readline()          # "pronto"
URL = f"ws://127.0.0.1:{PORTA}"


def resposta(pg, porta=None):
    """A palavra sorteada pelo árbitro do servidor de salas local (o aparelho não sabe)."""
    import json
    import urllib.request
    codigo = pg.evaluate("roomCode || (game.coop && game.coop.room)")
    with urllib.request.urlopen(f"http://127.0.0.1:{porta or PORTA}/teste/resposta?codigo={codigo}") as r:
        return (json.load(r) or [""])[0]


def aparelho(t, url=URL):
    """Um aparelho com o jogo aberto, usando o servidor de salas."""
    return t.pagina(t.contexto(salas=url))


def abrir_online(pg, tipo, nome):
    pg.click("[data-more]")
    pg.click(f"[data-view={tipo}]")
    pg.click(f"[data-view=online-{tipo}]")
    if pg.locator("[data-in=me]").count():          # com conta, o nome é o apelido (sem campo)
        pg.fill("[data-in=me]", nome)


def criar(pg):
    """Na janela de sala, abre "Criar uma sala" e cria."""
    pg.click("#md [data-create-room]")
    pg.click("#md [data-host]")


def montar_sala(t, tipo="coop"):
    a, b = aparelho(t), aparelho(t)
    abrir_online(a, tipo, "Ana")
    criar(a)
    a.wait_for_selector("#croom .code")
    codigo = a.inner_text("#croom .code")
    abrir_online(b, tipo, "Beto")
    b.fill("#jcode", codigo)
    b.click("[data-join]")
    b.wait_for_function("isOnline()", timeout=10000)
    a.wait_for_function("isOnline()", timeout=10000)
    a.wait_for_timeout(1200)          # a abertura da partida (e, no versus, a entrada no placar)
    return a, b


def teste_coop_pelo_servidor_de_salas(t):
    """Os dois jogam juntos passando pelo servidor de salas."""
    a, b = montar_sala(t)
    t.confere(a.evaluate("typeof Peer === 'undefined'") and b.evaluate("typeof Peer === 'undefined'"), "sem PeerJS")
    palavra = resposta(a)
    t.igual(a.evaluate("game.ans.n"), "", "nem o anfitrião tem a palavra: ela fica no servidor")
    t.igual(b.evaluate("game.ans.n"), "", "o convidado não recebe a resposta antes do fim")
    t.palpitar(a, t.outra_palavra(a, exceto=[resposta(a)]))
    b.wait_for_function("game.g.length === 1", timeout=4000)
    t.palpitar(b, t.outra_palavra(b, exceto=[palavra, b.evaluate("game.g[0]")]))
    a.wait_for_function("game.g.length === 2", timeout=4000)
    t.igual(a.evaluate("game.e"), b.evaluate("game.e"), "as cores são as mesmas nos dois aparelhos")
    t.palpitar(a, palavra, esperar=3500)
    b.wait_for_function(f"game.ans.n === '{palavra}'", timeout=4000)
    t.igual(a.evaluate("game.ans.n"), palavra, "no fim, a palavra vem do servidor")


def teste_versus_pelo_servidor_de_salas(t):
    a, b = montar_sala(t, "versus")
    palavra = resposta(a)
    t.palpitar(a, t.outra_palavra(a, exceto=[palavra]))   # vez do anfitrião
    b.wait_for_function("game.g.length === 1 && game.coop.turn === 1", timeout=4000)
    t.palpitar(b, palavra, esperar=3500)                  # vez do convidado: acerta
    a.wait_for_function("game.vs.roundOver", timeout=4000)
    t.confere(b.evaluate("game.vs.roundOver"), "a rodada acabou para os dois")
    t.igual(a.evaluate("game.vs.bs"), b.evaluate("game.vs.bs"), "placar igual nos dois aparelhos")


def teste_convidado_cai_e_volta(t):
    """Se a conexão do convidado cai, ele volta sozinho e a partida continua."""
    a, b = montar_sala(t)
    b.evaluate("window.__velha = connection; connection.socket.close()")
    # a volta é rápida (o servidor está sempre lá): basta ver a conexão nova aberta
    b.wait_for_function("!isReconnecting() && connection && connection.open && connection !== __velha", timeout=10000)
    a.wait_for_function("!isReconnecting()", timeout=5000)
    t.palpitar(a, t.outra_palavra(a, exceto=[resposta(a)]))
    b.wait_for_function("game.g.length === 1", timeout=4000)


def teste_anfitriao_cai_e_volta(t):
    """Se o anfitrião perde o servidor, a sala volta e o convidado reconecta."""
    a, b = montar_sala(t)
    a.evaluate("peer.ws.close()")
    a.wait_for_function("isReconnecting()", timeout=4000)
    a.wait_for_function("!isReconnecting()", timeout=12000)
    b.wait_for_function("!isReconnecting() && connection && connection.open", timeout=12000)
    t.palpitar(a, t.outra_palavra(a, exceto=[resposta(a)]))                     # a partida segue (vez do anfitrião)
    b.wait_for_function("game.g.length === 1", timeout=4000)


def teste_sala_que_nao_existe(t):
    b = aparelho(t)
    abrir_online(b, "coop", "Beto")
    b.fill("#jcode", "ZZZZZ")
    b.click("[data-join]")
    b.wait_for_function("document.querySelector('#cst').textContent.includes('Sala não encontrada')", timeout=4000)


def teste_servidor_de_salas_fora_do_ar(t):
    b = aparelho(t, url=f"ws://127.0.0.1:{_porta_livre()}")
    abrir_online(b, "coop", "Beto")
    criar(b)
    b.wait_for_function("document.querySelector('#cst').textContent.includes('Sem conexão com o servidor de salas')", timeout=5000)


def teste_regras_do_servidor_de_salas(t):
    """As regras do servidor (sala cheia, código em uso, repasse…) passam nos testes próprios, sem navegador."""
    r = subprocess.run(["node", os.path.join(RAIZ, "salas", "teste", "regras.test.mjs")], capture_output=True, text=True)
    t.confere(r.returncode == 0, f"regras das salas: {r.stderr.strip()[-400:]}")


def teste_jogo_aponta_para_o_servidor_de_salas(t):
    """O jogo publicado usa o servidor de salas (wss://)."""
    config = open(os.path.join(RAIZ, "js", "config.js"), encoding="utf-8").read()
    t.confere("url: 'wss://letrada-salas." in config, "ROOMS.url com o endereço do servidor de salas")


def teste_criar_sala_sem_resposta_desiste(t):
    """Se o servidor não responde, "Criando sala…" não fica para sempre."""
    a = aparelho(t)
    a.evaluate("JOIN_WAIT.ms = 1200; window.WebSocket = class { constructor() { this.readyState = 0; } send() {} close() {} }; 0")
    abrir_online(a, "coop", "Ana")
    criar(a)
    a.wait_for_function("document.querySelector('#cst').textContent.includes('Não deu para criar a sala')", timeout=4000)


def teste_politica_de_seguranca_libera_o_servidor_de_salas(t):
    """A política de segurança da página (connect-src) precisa liberar o endereço de ROOMS.url.
    Os outros testes desligam essa política, então sem este o online quebraria só no site."""
    import re
    config = open(os.path.join(RAIZ, "js", "config.js"), encoding="utf-8").read()
    pagina = open(os.path.join(RAIZ, "index.html"), encoding="utf-8").read()
    url = re.search(r"url: '([^']*)'", config.split("const ROOMS")[1]).group(1)
    conectar = re.search(r"connect-src ([^;]*);", pagina).group(1).split()
    t.confere(not url or url in conectar, f"{url} está no connect-src do index.html")
    http = url.replace("wss://", "https://")
    t.confere(not url or http in conectar, f"{http} (lista de salas abertas) também está no connect-src")


def teste_tema_da_vez_acompanha_o_palpite(t):
    """Depois do palpite, a tela do anfitrião troca para o tema de quem joga agora (o convidado)."""
    a, b = aparelho(t), aparelho(t)
    b.evaluate("store.set('looks', ['dourado']); store.set('skin', 'dourado'); applySkin('dourado')")
    abrir_online(a, "coop", "Ana")
    criar(a)
    a.wait_for_selector("#croom .code")
    abrir_online(b, "coop", "Beto")
    b.fill("#jcode", a.inner_text("#croom .code"))
    b.click("[data-join]")
    a.wait_for_function("isOnline()", timeout=5000)
    a.wait_for_timeout(1200)
    t.palpitar(a, t.outra_palavra(a, exceto=[resposta(a)]))
    a.wait_for_function("game.coop.turn === 1", timeout=4000)
    t.igual(a.evaluate("document.documentElement.dataset.skin"), "dourado", "a tela do anfitrião fica no tema do convidado")
    t.confere(a.evaluate("!!document.querySelector('.decor-dourado')"), "com o cenário dele")


def teste_nome_vem_do_apelido_da_conta(t):
    """Com conta, o nome na sala é sempre o apelido (sem campo de nome); sem conta, o digitado."""
    a = aparelho(t)
    a.evaluate("coopRules.me = 'Rapha'")
    t.igual(a.evaluate("onlineDisplayName()"), "Rapha", "sem conta: o nome digitado")
    a.evaluate("profile = { nome: 'Myusei', nome_escolhido: true }")
    abrir_online(a, "coop", "Jogador")
    t.igual(a.evaluate("onlineDisplayName()"), "Myusei", "com conta: sempre o apelido")
    t.confere(a.locator("#md [data-in=me]").count() == 0 and "Myusei" in t.texto_modal(a), "a janela mostra o apelido no lugar do campo")


def teste_sair_da_sala_pelo_botao(t):
    """O botão "Sair da sala" fica na linha de informações e encerra a sala para os dois."""
    a, b = montar_sala(t)
    t.confere(b.is_visible("#info [data-leave-room]"), "o botão aparece no online")
    t.palpitar(a, t.outra_palavra(a, exceto=[resposta(a)]))
    b.wait_for_function("game.g.length === 1", timeout=4000)
    b.click("#info [data-leave-room]")
    b.wait_for_selector("#md [data-cf-ok]")              # partida em andamento: confirma antes
    b.click("#md [data-cf-ok]")
    b.wait_for_function("!isOnline() && mode === 'classic'", timeout=4000)
    a.wait_for_function("!isOnline()", timeout=6000)


def teste_tempo_aparece_no_online(t):
    """Com tempo nas regras, os dois aparelhos mostram o relógio e a barra."""
    a, b = aparelho(t), aparelho(t)
    a.evaluate("coopRules = { ...coopRules, custom: true, timer: 'game', tGame: 120 }; store.set('coop', coopRules)")
    abrir_online(a, "coop", "Ana")
    criar(a)
    a.wait_for_selector("#croom .code")
    abrir_online(b, "coop", "Beto")
    b.fill("#jcode", a.inner_text("#croom .code"))
    b.click("[data-join]")
    b.wait_for_function("isOnline()", timeout=5000)
    b.wait_for_timeout(1500)
    for nome, pg in (("anfitrião", a), ("convidado", b)):
        t.confere(pg.is_visible("#clock") and ":" in pg.inner_text("#clock"), f"relógio visível no {nome}")


def teste_sala_parada_fecha_por_inatividade(t):
    """Sala em que ninguém joga fecha sozinha e os dois ficam sabendo (limite curto no servidor local)."""
    porta = _porta_livre()
    srv = subprocess.Popen(["node", os.path.join(RAIZ, "salas", "teste", "servidor-local.mjs"), str(porta), "2500"],
                           stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        srv.stdout.readline()
        url = f"ws://127.0.0.1:{porta}"
        a, b = aparelho(t, url), aparelho(t, url)
        abrir_online(a, "coop", "Ana")
        criar(a)
        a.wait_for_selector("#croom .code")
        abrir_online(b, "coop", "Beto")
        b.fill("#jcode", a.inner_text("#croom .code"))
        b.click("[data-join]")
        b.wait_for_function("isOnline()", timeout=5000)
        for pg in (a, b):
            pg.evaluate("(() => { const o = window.toast; window.__avisos = []; window.toast = (m, d) => { __avisos.push(m); return o(m, d); }; })()")
        # os sinais de vida (a cada segundo) não contam: sem jogada, a sala fecha
        a.wait_for_function("!isOnline()", timeout=8000)
        b.wait_for_function("!isOnline()", timeout=8000)
        for nome, pg in (("anfitrião", a), ("convidado", b)):
            # o motivo vem num aviso rápido ou, com a partida no meio, na janela com o placar final
            soube = any("ninguém jogou" in m for m in pg.evaluate("__avisos")) or "ninguém jogou" in t.texto_modal(pg)
            t.confere(soube, f"o {nome} fica sabendo que a sala fechou por inatividade")
        t.confere(not a.evaluate("isReconnecting()") and not b.evaluate("isReconnecting()"), "e não fica tentando reconectar")
    finally:
        srv.kill()


def teste_troca_de_tema_na_vez_cruza_os_cenarios(t):
    """Na troca de vez, o cenário anterior some devagar enquanto o novo entra (com animação ligada)."""
    a, b = aparelho(t), aparelho(t)
    b.evaluate("store.set('looks', ['dourado']); store.set('skin', 'dourado'); applySkin('dourado')")
    abrir_online(a, "coop", "Ana")
    criar(a)
    a.wait_for_selector("#croom .code")
    abrir_online(b, "coop", "Beto")
    b.fill("#jcode", a.inner_text("#croom .code"))
    b.click("[data-join]")
    a.wait_for_function("isOnline()", timeout=5000)
    a.wait_for_timeout(1200)
    t.palpitar(a, t.outra_palavra(a, exceto=[resposta(a)]), esperar=0)
    a.wait_for_function("game.coop.turn === 1", timeout=4000)
    t.confere(a.evaluate("!!document.querySelector('.skin-decor.decor-out')"), "o cenário anterior ainda está saindo")
    a.wait_for_timeout(900)
    t.igual(a.evaluate("document.querySelectorAll('.skin-decor').length"), 1, "depois fica só o novo")


def teste_conta_do_outro_jogador_abre_cartao_e_amizade(t):
    """Com conta, o nome do outro jogador vem da conta (conferida pelo servidor) e abre o cartão com o botão de amizade."""
    from teste_servidor import entrar, _outro_jogador
    a, b = aparelho(t), aparelho(t)
    entrar(t, a, "Raphael")
    a.evaluate("closeModal()")
    _outro_jogador(a)                                        # a Amiga existe no servidor (de mentira) do anfitrião
    a.evaluate("window.accessToken = async () => 'teste:' + profile.nome + ':' + profile.codigo")
    b.evaluate("window.accessToken = async () => 'teste:Amiga:AMG234'")
    abrir_online(a, "coop", "Ana")
    criar(a)
    a.wait_for_selector("#croom .code")
    abrir_online(b, "coop", "Visitante")
    b.fill("#jcode", a.inner_text("#croom .code"))
    b.click("[data-join]")
    a.wait_for_function("isOnline() && game.coop.names[1] === 'Amiga'", timeout=6000)
    b.wait_for_function("isOnline() && game.coop.names[1] === 'Amiga' && game.coop.names[0] === 'Raphael'", timeout=6000)
    a.wait_for_timeout(800)
    t.palpitar(a, t.outra_palavra(a, exceto=[resposta(a)]))                          # agora é a vez da Amiga: o nome dela vira botão
    a.wait_for_selector("#lens [data-opp-card]")
    a.click("#lens [data-opp-card]")
    a.wait_for_selector("#md [data-card-friend]")
    t.confere("#AMG234" in t.texto_modal(a), "o cartão é da Amiga")
    a.click("#md [data-card-friend]")
    a.wait_for_function("document.querySelector('#md')?.textContent.includes('Pedido de amizade enviado')", timeout=4000)


def teste_convidado_recarrega_e_volta_para_a_sala(t):
    """O convidado recarrega a página (como o celular faz ao trocar de app) e volta sozinho para a mesma partida."""
    a, b = montar_sala(t)
    t.palpitar(a, t.outra_palavra(a, exceto=[resposta(a)]))
    b.wait_for_function("game.g.length === 1", timeout=4000)
    b.reload()
    b.wait_for_function("typeof isOnline === 'function' && isOnline() && connection && connection.open && !isReconnecting()", timeout=15000)
    t.igual(b.evaluate("game.g.length"), 1, "a partida continua do mesmo ponto")
    a.wait_for_function("!isReconnecting()", timeout=8000)
    t.palpitar(b, t.outra_palavra(b, exceto=[resposta(a), b.evaluate("game.g[0]")]))   # vez do convidado
    a.wait_for_function("game.g.length === 2", timeout=4000)


def teste_anfitriao_recarrega_e_volta_para_a_sala(t):
    """O anfitrião recarrega: a sala e a partida voltam, e o convidado reconecta."""
    a, b = montar_sala(t)
    palavra = resposta(a)
    t.palpitar(a, t.outra_palavra(a, exceto=[palavra]))
    b.wait_for_function("game.g.length === 1", timeout=4000)
    a.reload()
    a.wait_for_function("typeof isOnline === 'function' && isOnline() && !isReconnecting() && connection && connection.open", timeout=15000)
    t.igual(resposta(a), palavra, "a mesma partida no servidor")
    b.wait_for_function("!isReconnecting() && connection && connection.open", timeout=10000)
    t.palpitar(b, t.outra_palavra(b, exceto=[palavra, b.evaluate("game.g[0]")]))
    a.wait_for_function("game.g.length === 2", timeout=4000)


def teste_sair_de_proposito_nao_volta_ao_recarregar(t):
    """Quem sai da sala e recarrega não é jogado de volta nela."""
    a, b = montar_sala(t)
    b.click("#info [data-leave-room]")
    b.wait_for_function("!isOnline()", timeout=4000)
    b.reload()
    b.wait_for_timeout(1500)
    t.confere(not b.evaluate("isOnline()"), "continua fora da sala")


def teste_aviso_de_sua_vez_com_a_aba_escondida(t):
    """Com a aba escondida, chegar a sua vez faz o título piscar "Sua vez!"; ao voltar, para."""
    a, b = montar_sala(t)
    b.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })")
    t.palpitar(a, t.outra_palavra(a, exceto=[resposta(a)]))
    b.wait_for_function("document.title.startsWith('Sua vez')", timeout=4000)
    b.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'))")
    t.igual(b.evaluate("document.title"), b.evaluate("PAGE_TITLE"), "voltou à aba: o título volta ao normal")


def teste_reacoes_rapidas(t):
    """Uma reação aparece para o outro jogador; reações seguidas demais são seguradas."""
    a, b = montar_sala(t)
    b.click("#info [data-react-open]")
    b.click("#reacts [data-react='0']")
    a.wait_for_selector("#toasts .react-pop", timeout=4000)
    t.confere("👏" in a.inner_text("#toasts .react-pop") and "Beto" in a.inner_text("#toasts .react-pop"), "chega o 👏 com o nome")
    enviadas = b.evaluate("(() => { let n = 0; const o = sendMessage; sendMessage = m => { if (m.t === 'react') n++; o(m); }; for (let i = 0; i < 5; i++) sendReaction(1); return n; })()")
    t.igual(enviadas, 0, "logo em seguida, a próxima espera (sem encher o servidor)")


def teste_revanche_precisa_dos_dois_e_conta_o_placar(t):
    """No fim, "Nova partida" é um pedido: começa quando os dois pedem, e a sala guarda o placar."""
    a, b = montar_sala(t)
    t.palpitar(a, resposta(a), esperar=3500)                       # acertam juntos
    a.wait_for_selector("#md [data-new]")
    b.wait_for_selector("#md [data-new]")
    t.confere("1 de 1" in t.texto_modal(a), "placar da sala na janela do anfitrião")
    b.wait_for_function("document.querySelector('#md')?.textContent.includes('1 de 1')", timeout=4000)
    primeira = resposta(a)
    b.click("#md [data-new]")
    b.wait_for_function("document.querySelector('#md [data-new]')?.disabled", timeout=3000)
    t.confere("Esperando" in b.inner_text("#md [data-new]"), "quem pediu espera")
    a.wait_for_function("document.querySelector('#md .rematch-note')", timeout=4000)
    t.confere(a.evaluate("game.over"), "sem o aceite, nada começa")
    a.click("#md [data-new]")
    a.wait_for_function("!game.over && game.g.length === 0", timeout=4000)
    b.wait_for_function("!game.over && game.g.length === 0", timeout=4000)
    a.wait_for_function("!!game.arb", timeout=4000)
    # o árbitro troca a palavra logo depois do aceite; espera a troca chegar (máquina lenta)
    nova = resposta(a)
    for _ in range(40):
        if nova != primeira:
            break
        time.sleep(0.1)  # tempo de verdade: a troca acontece no servidor de salas
        nova = resposta(a)
    t.confere(nova != primeira, "nova palavra sorteada no servidor")
    t.igual(b.evaluate("game.coop.tally && game.coop.tally.n"), 1, "o placar segue para a próxima partida")


def teste_salas_abertas_e_partida_rapida(t):
    """Com conta, a partida rápida abre uma sala aberta; ela aparece na lista de quem procura e some quando enche."""
    a, b, c = aparelho(t), aparelho(t), aparelho(t)
    a.evaluate("profile = { nome: 'Myusei', nome_escolhido: true, codigo: 'ABC234' }; window.accessToken = async () => 'teste:Myusei:ABC234'")
    abrir_online(a, "coop", "")
    a.click("#md [data-create-room]")
    t.confere(a.locator("#md [data-open-room]").count() == 1, "com conta aparece a opção de sala aberta")
    a.click("#md [data-online-back]")
    a.click("#md [data-quick]")                                   # ninguém esperando: abre uma sala aberta
    a.wait_for_function("roomCode !== '' && document.querySelector('#cst').textContent.includes('esperando')", timeout=8000)
    abrir_online(b, "coop", "Beto")
    b.click("#md [data-create-room]")
    t.confere(b.locator("#md [data-open-room]").count() == 0, "sem conta, não abre sala aberta")
    b.click("#md [data-online-back]")
    b.wait_for_selector("#lobby [data-join-open]", timeout=12000)
    t.confere("Myusei" in b.inner_text("#lobby"), "a sala do Myusei aparece na lista")
    b.click("#md [data-quick]")                                   # partida rápida entra na sala aberta
    b.wait_for_function("isOnline()", timeout=8000)
    a.wait_for_function("isOnline()", timeout=8000)
    abrir_online(c, "coop", "Caio")
    c.wait_for_timeout(1500)
    t.confere(c.locator("#lobby [data-join-open]").count() == 0, "sala cheia sai da lista")


def teste_dicas_vem_do_servidor(t):
    """Com a palavra no servidor, as dicas de letra e de eliminar vêm de lá e acertam."""
    a, b = montar_sala(t)
    palavra = resposta(a)
    a.click("[data-hint='letter']") if a.locator("[data-hint='letter']").count() else a.evaluate("useHint('letter')")
    a.wait_for_function("Object.keys(game.rev).length === 1", timeout=4000)
    i, letra = a.evaluate("Object.entries(game.rev)[0]")
    t.igual(letra, palavra[int(i)], "a letra revelada é a da palavra do servidor")
    t.igual(a.evaluate("game.ans.n"), "", "e a palavra continua só no servidor")
    b.wait_for_function("Object.keys(game.rev).length === 1", timeout=4000)
