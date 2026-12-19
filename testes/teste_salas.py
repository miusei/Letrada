"""Modo online pelo servidor de salas próprio (pasta salas/), rodando localmente.

Sobe o servidor local (salas/teste/servidor-local.mjs), que usa as mesmas
regras do servidor da Cloudflare, e liga dois "aparelhos" (contextos do
navegador separados) por ele. Sem PeerJS e sem internet.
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


def aparelho(t, url=URL):
    """Um aparelho com o jogo aberto, usando o servidor de salas."""
    pg = t.pagina(t.contexto())
    pg.evaluate(f"ROOMS.url = '{url}'")
    return pg


def abrir_online(pg, tipo, nome):
    pg.click("[data-more]")
    pg.click(f"[data-view={tipo}]")
    pg.click(f"[data-view=online-{tipo}]")
    pg.fill("[data-in=me]", nome)


def montar_sala(t, tipo="coop"):
    a, b = aparelho(t), aparelho(t)
    abrir_online(a, tipo, "Ana")
    a.click("[data-host]")
    a.wait_for_selector("#croom .code")
    codigo = a.inner_text("#croom .code")
    abrir_online(b, tipo, "Beto")
    b.fill("#jcode", codigo)
    b.click("[data-join]")
    b.wait_for_function("isOnline()", timeout=5000)
    a.wait_for_function("isOnline()", timeout=5000)
    a.wait_for_timeout(1200)          # a abertura da partida (e, no versus, a entrada no placar)
    return a, b


def teste_coop_pelo_servidor_de_salas(t):
    """Os dois jogam juntos passando pelo servidor, e o PeerJS nem é baixado."""
    a, b = montar_sala(t)
    t.confere(a.evaluate("typeof Peer === 'undefined'") and b.evaluate("typeof Peer === 'undefined'"), "sem PeerJS")
    resposta = a.evaluate("game.ans.n")
    t.igual(b.evaluate("game.ans.n"), "", "o convidado não recebe a resposta antes do fim")
    t.palpitar(a, t.outra_palavra(a))
    b.wait_for_function("game.g.length === 1", timeout=4000)
    t.palpitar(b, t.outra_palavra(b, exceto=[resposta, b.evaluate("game.g[0]")]))
    a.wait_for_function("game.g.length === 2", timeout=4000)
    t.igual(a.evaluate("game.e"), b.evaluate("game.e"), "as cores são as mesmas nos dois aparelhos")
    t.palpitar(a, resposta, esperar=3500)
    t.igual(b.evaluate("game.ans.n"), resposta, "no fim, o convidado recebe a resposta")


def teste_versus_pelo_servidor_de_salas(t):
    a, b = montar_sala(t, "versus")
    resposta = a.evaluate("game.ans.n")
    t.palpitar(a, t.outra_palavra(a))                     # vez do anfitrião
    b.wait_for_function("game.g.length === 1 && game.coop.turn === 1", timeout=4000)
    t.palpitar(b, resposta, esperar=3500)                 # vez do convidado: acerta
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
    t.palpitar(a, t.outra_palavra(a))
    b.wait_for_function("game.g.length === 1", timeout=4000)


def teste_anfitriao_cai_e_volta(t):
    """Se o anfitrião perde o servidor, a sala volta e o convidado reconecta."""
    a, b = montar_sala(t)
    a.evaluate("peer.ws.close()")
    a.wait_for_function("isReconnecting()", timeout=4000)
    a.wait_for_function("!isReconnecting()", timeout=12000)
    b.wait_for_function("!isReconnecting() && connection && connection.open", timeout=12000)
    t.palpitar(a, t.outra_palavra(a))                     # a partida segue (vez do anfitrião)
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
    b.click("[data-host]")
    b.wait_for_function("document.querySelector('#cst').textContent.includes('Sem conexão com o servidor de salas')", timeout=5000)


def teste_regras_do_servidor_de_salas(t):
    """As regras do servidor (sala cheia, código em uso, repasse…) passam nos testes próprios, sem navegador."""
    r = subprocess.run(["node", os.path.join(RAIZ, "salas", "teste", "regras.test.mjs")], capture_output=True, text=True)
    t.confere(r.returncode == 0, f"regras das salas: {r.stderr.strip()[-400:]}")


def teste_jogo_aponta_para_o_servidor_de_salas(t):
    """O jogo publicado usa o servidor de salas (wss://), não o PeerJS."""
    config = open(os.path.join(RAIZ, "js", "config.js"), encoding="utf-8").read()
    t.confere("url: 'wss://letrada-salas." in config, "ROOMS.url com o endereço do servidor de salas")


def teste_criar_sala_sem_resposta_desiste(t):
    """Se o servidor não responde, "Criando sala…" não fica para sempre."""
    a = aparelho(t)
    a.evaluate("JOIN_WAIT.ms = 1200; window.WebSocket = class { constructor() { this.readyState = 0; } send() {} close() {} }; 0")
    abrir_online(a, "coop", "Ana")
    a.click("[data-host]")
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


def teste_tema_da_vez_acompanha_o_palpite(t):
    """Depois do palpite, a tela do anfitrião troca para o tema de quem joga agora (o convidado)."""
    a, b = aparelho(t), aparelho(t)
    b.evaluate("store.set('looks', ['dourado']); store.set('skin', 'dourado'); applySkin('dourado')")
    abrir_online(a, "coop", "Ana")
    a.click("[data-host]")
    a.wait_for_selector("#croom .code")
    abrir_online(b, "coop", "Beto")
    b.fill("#jcode", a.inner_text("#croom .code"))
    b.click("[data-join]")
    a.wait_for_function("isOnline()", timeout=5000)
    a.wait_for_timeout(1200)
    t.palpitar(a, t.outra_palavra(a))
    a.wait_for_function("game.coop.turn === 1", timeout=4000)
    t.igual(a.evaluate("document.documentElement.dataset.skin"), "dourado", "a tela do anfitrião fica no tema do convidado")
    t.confere(a.evaluate("!!document.querySelector('.decor-dourado')"), "com o cenário dele")


def teste_nome_vem_do_apelido_da_conta(t):
    """Com conta e o nome ainda no padrão, a sala usa o apelido do ranking."""
    a = aparelho(t)
    a.evaluate("profile = { nome: 'Myusei', nome_escolhido: true }")
    abrir_online(a, "coop", "Jogador")
    t.igual(a.evaluate("onlineDisplayName()"), "Myusei", "o nome padrão vira o apelido")
    a.evaluate("closeModal(); coopRules.me = 'Rapha'")
    t.igual(a.evaluate("onlineDisplayName()"), "Rapha", "o nome digitado vale mais")


def teste_sair_da_sala_pelo_botao(t):
    """O botão "Sair da sala" fica na linha de informações e encerra a sala para os dois."""
    a, b = montar_sala(t)
    t.confere(b.is_visible("#info [data-leave-room]"), "o botão aparece no online")
    t.palpitar(a, t.outra_palavra(a))
    b.wait_for_function("game.g.length === 1", timeout=4000)
    b.click("#info [data-leave-room]")
    b.wait_for_selector("#md [data-leave-yes]")              # partida em andamento: confirma antes
    b.click("#md [data-leave-yes]")
    b.wait_for_function("!isOnline() && mode === 'classic'", timeout=4000)
    a.wait_for_function("!isOnline()", timeout=6000)


def teste_tempo_aparece_no_online(t):
    """Com tempo nas regras, os dois aparelhos mostram o relógio e a barra."""
    a, b = aparelho(t), aparelho(t)
    a.evaluate("coopRules = { ...coopRules, custom: true, timer: 'game', tGame: 120 }; store.set('coop', coopRules)")
    abrir_online(a, "coop", "Ana")
    a.click("[data-host]")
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
        a.click("[data-host]")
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
            t.confere(any("ninguém jogou" in m for m in pg.evaluate("__avisos")), f"o {nome} fica sabendo que a sala fechou por inatividade")
        t.confere(not a.evaluate("isReconnecting()") and not b.evaluate("isReconnecting()"), "e não fica tentando reconectar")
    finally:
        srv.kill()


def teste_troca_de_tema_na_vez_cruza_os_cenarios(t):
    """Na troca de vez, o cenário anterior some devagar enquanto o novo entra (com animação ligada)."""
    a, b = aparelho(t), aparelho(t)
    b.evaluate("store.set('looks', ['dourado']); store.set('skin', 'dourado'); applySkin('dourado')")
    abrir_online(a, "coop", "Ana")
    a.click("[data-host]")
    a.wait_for_selector("#croom .code")
    abrir_online(b, "coop", "Beto")
    b.fill("#jcode", a.inner_text("#croom .code"))
    b.click("[data-join]")
    a.wait_for_function("isOnline()", timeout=5000)
    a.wait_for_timeout(1200)
    t.palpitar(a, t.outra_palavra(a), esperar=0)
    a.wait_for_function("game.coop.turn === 1", timeout=4000)
    t.confere(a.evaluate("!!document.querySelector('.skin-decor.decor-out')"), "o cenário anterior ainda está saindo")
    a.wait_for_timeout(900)
    t.igual(a.evaluate("document.querySelectorAll('.skin-decor').length"), 1, "depois fica só o novo")
