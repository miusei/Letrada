"""Notificações com o jogo fechado: Nova Palavra do dia (sem conta), pedidos de amizade e convites
para jogar, pedidos aceitos e respostas da equipe (com conta), com o serviço de avisos do navegador e o servidor de
salas simulados (o servidor local usa a mesma classe do de verdade, salas/src/avisos.js)."""
import json
import random
import string
import time
import urllib.request

from teste_servidor import DIA, entrar, _abrir_painel, _ir_para, _outro_jogador

# Inscrição de mentira do navegador: permissão, inscrição com as chaves (as do exemplo da RFC 8291)
# e quantas vezes o navegador perguntou. __push.permissao muda a resposta do navegador.
_NAVEGADOR = """(() => {
  window.__push = { endpoint: 'https://fcm.googleapis.com/fcm/send/notif' + Math.random().toString(36).slice(2), perguntas: 0, permissao: 'granted' };
  window.Notification = { permission: 'default', requestPermission: async () => { __push.perguntas++; return (Notification.permission = __push.permissao); } };
  window.PushManager = function () {};
  const chaves = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' };
  const pm = { _s: null, getSubscription: async () => pm._s,
    subscribe: async o => { if (!(o.applicationServerKey instanceof Uint8Array) || o.applicationServerKey.length !== 65) throw new Error('chave');
      pm._s = { endpoint: __push.endpoint, toJSON: () => ({ endpoint: __push.endpoint, keys: chaves }), unsubscribe: async () => { pm._s = null; return true; } };
      return pm._s; } };
  window.__pm = pm;
  Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve({ pushManager: pm }), controller: null,
    register: async () => ({}), getRegistration: async () => null, addEventListener() {} } });
})()"""


def _codigo():
    """ID único por teste: o servidor local é um só para todos os testes do trabalhador."""
    return "T" + "".join(random.choice(string.ascii_uppercase + "23456789") for _ in range(5))


def _base(pg):
    return pg.evaluate("ROOMS.url").replace("ws://", "http://")


def _estado(base, **mudar):
    """O que o servidor local guardou (inscrições, fila e o que teria saído); com `mudar`, adianta o relógio etc."""
    pedido = urllib.request.Request(f"{base}/teste/avisos", data=json.dumps(mudar).encode() if mudar else None,
                                    method="POST" if mudar else "GET")
    with urllib.request.urlopen(pedido) as r:
        return json.load(r)


def _post(base, caminho, corpo):
    pedido = urllib.request.Request(base + caminho, data=json.dumps(corpo).encode(), method="POST")
    try:
        with urllib.request.urlopen(pedido) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code


def _hora_de_brasilia(base, hora, minuto=0, amanha=False):
    """Põe o relógio das notificações do servidor local num horário de Brasília (hoje ou amanhã)."""
    agora = time.time() * 1000
    dia = (agora - 3 * 3600000) // 86400000 + (1 if amanha else 0)
    alvo = dia * 86400000 + (hora * 60 + minuto) * 60000 + 3 * 3600000
    return _estado(base, desvio=alvo - agora)


def _inscrever(base, codigo, tipos, endpoint=None):
    """Inscreve um aparelho de outra pessoa direto no servidor (como o jogo dela faria)."""
    endpoint = endpoint or f"https://fcm.googleapis.com/fcm/send/{codigo.lower()}"
    corpo = {"endpoint": endpoint, "tipos": tipos, "token": f"teste:Outra:{codigo}",
             "chaves": {"p256dh": "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", "auth": "BTBZMqHH6r4Tts7J_aSIgg"}}
    t_status = _post(base, "/aviso/inscrever", corpo)
    assert t_status == 200, t_status
    return endpoint


def _para(base, endpoint):
    return [e for e in _estado(base)["entregues"] if e["endpoint"] == endpoint]


def _esperar(base, endpoint, quantos=1, prazo=6):
    """Espera o servidor local "mandar" `quantos` avisos para o aparelho (o alarme roda de 100 em 100 ms)."""
    fim = time.time() + prazo
    while len(_para(base, endpoint)) < quantos and time.time() < fim:
        time.sleep(0.05)
    return _para(base, endpoint)


def _com_conta(t, pg, codigo):
    """Entra e faz a sessão de teste valer como conta conferida no servidor local."""
    entrar(t, pg)
    pg.evaluate(f"window.accessToken = async () => 'teste:' + profile.nome + ':{codigo}'; profile.codigo = '{codigo}'")


def _abrir_config(pg):
    pg.evaluate("showSettings('jogo')")
    pg.wait_for_selector("#md #pn-notificacoes")


def _ligado(pg, tipo):
    return pg.get_attribute(f'#md [data-push="{tipo}"]', "aria-checked") == "true"


def _tocar(pg, tipo):
    antes = _ligado(pg, tipo)
    pg.click(f'#md [data-push="{tipo}"]')
    pg.wait_for_function(f"""(() => {{ const b = document.querySelector('#md [data-push="{tipo}"]');
      return b && !b.disabled && (b.getAttribute('aria-checked') === '{str(not antes).lower()}' || !document.querySelector('#pushMsg').hidden); }})()""", timeout=6000)


def teste_bloco_notificacoes_tudo_desligado_no_comeco(t):
    ctx = t.contexto(online=True, data=DIA)
    ctx.add_init_script(_NAVEGADOR)
    pg = t.pagina(ctx)
    _abrir_config(pg)
    secao = pg.inner_text("#md #pn-notificacoes")
    t.confere("Nova Palavra do dia" in secao and "Lembrete diário" in secao, f"bloco Notificações com a Palavra nova e o lembrete: {secao!r}")
    t.confere(not _ligado(pg, "nova"), "Nova Palavra do dia desligada no começo")
    t.igual(pg.locator('#md [data-push="pedido"]').count(), 0, "sem conta, nada de avisos de amigos")
    t.confere(pg.is_visible("#md #pn-notificacoes [data-login]") and "Entre para receber avisos de amigos" in secao, "sem conta, a linha discreta para entrar")
    t.confere("Lembrete diário" not in pg.inner_text("#md #pn-jogo"), "o lembrete mudou da seção Jogo para o bloco Notificações")
    pg.evaluate("closeModal()")
    entrar(t, pg)
    _abrir_config(pg)
    for tipo in ("nova", "pedido", "aceito", "resposta"):
        t.confere(not _ligado(pg, tipo), f"{tipo}: desligado no começo")
    t.igual(pg.locator("#md #pn-notificacoes [data-login]").count(), 0, "com conta, a linha de entrar some")
    t.confere("Amigos: pedidos e convites" in pg.inner_text("#md #pn-notificacoes"), "os convites para jogar vão no interruptor dos pedidos")
    t.igual(pg.locator('#md [data-push="convite"]').count(), 0, "sem interruptor novo")
    t.igual(pg.evaluate("__push.perguntas"), 0, "o navegador ainda não perguntou nada")
    t.igual(pg.evaluate("[store.get('avisosPush', null), store.get('novaPalavra', null)]"), [None, None], "nada guardado")


def teste_ligar_pede_permissao_uma_vez_e_registra_com_a_sessao(t):
    ctx = t.contexto(online=True, data=DIA)
    ctx.add_init_script(_NAVEGADOR)
    pg = t.pagina(ctx)
    codigo = _codigo()
    _com_conta(t, pg, codigo)
    base, endpoint = _base(pg), pg.evaluate("__push.endpoint")
    _abrir_config(pg)
    _tocar(pg, "pedido")
    t.confere(_ligado(pg, "pedido"), "ligou")
    t.igual(pg.evaluate("__push.perguntas"), 1, "ao ligar o primeiro, o navegador pede a permissão")
    conta = [c for c in _estado(base)["contas"] if c["endpoint"] == endpoint]
    t.igual([(c["codigo"], c["tipos"]) for c in conta], [(codigo, 1)], "inscrição ligada à conta da sessão, só com pedidos")
    _tocar(pg, "resposta")
    t.igual(pg.evaluate("__push.perguntas"), 1, "não pergunta de novo")
    t.igual([c["tipos"] for c in _estado(base)["contas"] if c["endpoint"] == endpoint], [5], "cada tipo à parte")
    _tocar(pg, "pedido")
    t.igual([c["tipos"] for c in _estado(base)["contas"] if c["endpoint"] == endpoint], [4], "desligar um não mexe nos outros")
    # sessão que o servidor não confirma: não liga e explica
    pg.evaluate("window.accessToken = async () => 'sessao-falsa'")
    _tocar(pg, "aceito")
    t.confere(not _ligado(pg, "aceito"), "sem a sessão conferida, não liga")
    t.confere("sessão terminou" in pg.inner_text("#pushMsg"), f"explica: {pg.inner_text('#pushMsg')!r}")
    _tocar(pg, "resposta")
    t.igual([c for c in _estado(base)["contas"] if c["endpoint"] == endpoint], [], "os três desligados: o aparelho sai do servidor")
    t.igual(pg.evaluate("__pm._s"), None, "sem lembrete nem outra notificação, a inscrição do navegador é cancelada")


def teste_permissao_bloqueada_explica_e_nada_vai_ao_servidor(t):
    ctx = t.contexto(online=True, data=DIA)
    ctx.add_init_script(_NAVEGADOR.replace("permissao: 'granted'", "permissao: 'denied'"))
    pg = t.pagina(ctx)
    base, endpoint = _base(pg), pg.evaluate("__push.endpoint")
    _abrir_config(pg)
    _tocar(pg, "nova")
    t.confere(not _ligado(pg, "nova"), "continua desligado")
    t.confere(pg.is_visible("#pushMsg") and "bloqueadas" in pg.inner_text("#pushMsg"), "avisa que as notificações estão bloqueadas")
    t.confere(endpoint not in _estado(base)["novas"], "nada vai para o servidor")


def teste_nova_palavra_do_dia_sem_conta_a_meia_noite(t):
    ctx = t.contexto(online=True, data=DIA)
    ctx.add_init_script(_NAVEGADOR)
    pg = t.pagina(ctx)
    base, endpoint = _base(pg), pg.evaluate("__push.endpoint")
    _abrir_config(pg)
    _tocar(pg, "nova")
    t.confere(_ligado(pg, "nova") and endpoint in _estado(base)["novas"], "liga sem conta (inscrição anônima)")
    aviso = [e for e in _estado(base, meiaNoite=True)["entregues"] if e["endpoint"] == endpoint]
    t.igual([(a["tipo"], a["abrir"], a["tag"]) for a in aviso], [("nova", "dia", "nova-palavra")], "à 00:00 sai o aviso, que abre a Palavra do dia")
    _tocar(pg, "nova")
    t.confere(endpoint not in _estado(base)["novas"], "desligar apaga a inscrição")


def teste_pedido_e_aceite_avisam_a_outra_pessoa(t):
    ctx = t.contexto(online=True, data=DIA)
    pg = t.pagina(ctx)
    eu, amiga = _codigo(), _codigo()
    _com_conta(t, pg, eu)
    base = _base(pg)
    _hora_de_brasilia(base, 12)
    aparelho = _inscrever(base, amiga, {"pedido": True, "aceito": True})
    _outro_jogador(pg, codigo=amiga)
    pg.evaluate("showAccount()")
    pg.wait_for_selector("#fid")
    pg.fill("#fid", amiga)
    pg.click("[data-fadd]")
    _esperar(base, aparelho)
    avisos = _para(base, aparelho)
    t.igual([(a["titulo"], a["texto"], a["abrir"]) for a in avisos], [("Pedido de amizade", "Raphael quer ser seu amigo.", "pedidos")], "a outra pessoa recebe o pedido")
    # ela tinha pedido antes: aceitar avisa
    outra, aparelho2 = _codigo(), None
    aparelho2 = _inscrever(base, outra, {"aceito": True})
    _outro_jogador(pg, pid=61, codigo=outra, nome="Bia")
    pg.evaluate("""(() => { const s = __mockSrv.state, me = Object.values(s.players).find(p => p.nome === 'Raphael');
      s.requests = (s.requests || []).concat([{ de: 61, para: me.id }]); __mockSrv.save(); })()""")
    pg.evaluate("showAccount('pedidos')")
    pg.click(f'#md [data-faccept="{outra}"]')
    pg.wait_for_timeout(800)
    t.igual([a["texto"] for a in _para(base, aparelho2)], ["Raphael aceitou seu pedido de amizade."], "quem pediu recebe o aceite")
    # sessão que o servidor não confirma: nada sai (ninguém manda notificação para quem quiser)
    pg.evaluate(f"window.accessToken = async () => 'sessao-falsa'; pushAlertNotify('pedido', '{amiga}')")
    pg.wait_for_timeout(500)
    t.igual(len(_para(base, aparelho)), 1, "sem confirmação, nada sai")


def teste_silencio_agrupamento_e_limite_por_dia(t):
    pg = t.pagina(online=True, data=DIA)
    base = _base(pg)
    alvo = _codigo()
    aparelho = _inscrever(base, alvo, {"pedido": True, "aceito": True, "resposta": True})
    pedir = lambda tipo, de, nome="Ana": _post(base, "/aviso/avisar", {"tipo": tipo, "alvo": alvo, "token": f"teste:{nome}:{de}"})
    try:
        # das 22h às 8h fica guardado e sai às 8h, numa notificação só
        _hora_de_brasilia(base, 23)
        pedir("pedido", _codigo(), "Ana")
        _hora_de_brasilia(base, 3, amanha=True)
        pedir("aceito", _codigo(), "Bia")
        t.igual(_para(base, aparelho), [], "nada de madrugada")
        t.igual(len([f for f in _estado(base)["fila"] if f["codigo"] == alvo]), 2, "guardados na fila")
        _hora_de_brasilia(base, 8, amanha=True)
        _esperar(base, aparelho)
        avisos = _para(base, aparelho)
        t.igual([(a["texto"], a["tag"]) for a in avisos], [("Você tem 1 pedido de amizade e 1 pedido aceito.", "resumo")], "às 8h, um resumo só")
        # vários pedidos em seguida viram um só (a tag substitui o anterior)
        _hora_de_brasilia(base, 12, amanha=True)
        pedir("pedido", _codigo(), "Caio")
        pedir("pedido", _codigo(), "Duda")
        pedir("pedido", _codigo(), "Edu")
        t.igual([a["texto"] for a in _para(base, aparelho)][1:], ["Caio quer ser seu amigo."], "o primeiro sai na hora; os outros esperam")
        _hora_de_brasilia(base, 12, 4, amanha=True)
        _esperar(base, aparelho, 3)
        ultimo = _para(base, aparelho)[-1]
        t.igual((ultimo["titulo"], ultimo["tag"]), ("3 pedidos de amizade", "pedido"), "agrupados, com a tag que substitui o anterior")
        # terceira do dia (o resumo das 8h foi a primeira): a quarta não sai
        _hora_de_brasilia(base, 15, amanha=True)
        pedir("aceito", _codigo(), "Fê")
        _hora_de_brasilia(base, 16, amanha=True)
        pedir("aceito", _codigo(), "Gil")
        pg.wait_for_timeout(400)
        t.igual(len(_para(base, aparelho)), 3, "no máximo 3 por dia")
    finally:
        _estado(base, desvio=0)


def teste_toque_abre_o_lugar_certo(t):
    ctx = t.contexto(online=True, data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    pg.evaluate("closeModal()")
    pedidos = ctx.new_page()
    pedidos.goto(t.url + "?abrir=pedidos")
    pedidos.wait_for_selector('#md [data-painel="conta"]', timeout=10000)
    t.confere("abrir=" not in pedidos.url, "o endereço fica limpo")
    pedidos.evaluate("""(() => { const s = __mockSrv.state, me = Object.values(s.players).find(p => p.nome === 'Raphael');
      s.msgs = [{ id: 1, tipo: 'sugestao', texto: 'Mais temas', codigo: me.codigo, resposta: 'Vem aí!', resposta_vista: false,
        criado: new Date().toISOString(), respondida_em: new Date().toISOString() }]; __mockSrv.save(); })()""")
    pedidos.close()
    resposta = ctx.new_page()
    resposta.goto(t.url + "?abrir=resposta")
    resposta.wait_for_selector('#md [data-painel="respostas"]', timeout=10000)
    t.confere("Vem aí!" in resposta.inner_text("#md"), "abre a resposta da equipe")
    resposta.evaluate("closeModal(); setMode('classic')")
    resposta.wait_for_timeout(300)
    # com o jogo já aberto, o sw.js manda uma mensagem
    resposta.evaluate("navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { abrir: 'dia' } }))")
    resposta.wait_for_function("game && game.mode === 'daily'", timeout=6000)
    t.confere(not resposta.evaluate("isModalOpen()"), "a Palavra do dia aberta, sem janela por cima")
    resposta.evaluate("openFromPush('qualquer-coisa')")
    t.igual(resposta.evaluate("game.mode"), "daily", "lugar desconhecido é ignorado")


_SW = """async ([codigo, janelaAberta]) => {
  const ouvintes = {}, mostradas = [], abertas = [], mensagens = [];
  const janela = { url: location.origin + '/', focus: async () => 'foco', postMessage: m => mensagens.push(m) };
  const falso = { addEventListener: (nome, f) => { ouvintes[nome] = f; }, registration: { showNotification: async (titulo, o) => mostradas.push([titulo, o]) },
    clients: { matchAll: async () => (janelaAberta ? [janela] : []), openWindow: async u => abertas.push(u) }, skipWaiting() {} };
  new Function('self', 'caches', codigo)(falso, {});
  const empurrar = async dados => { const p = []; ouvintes.push({ data: dados === null ? null : { json: () => dados }, waitUntil: x => p.push(x) }); await Promise.all(p); return mostradas.at(-1); };
  const tocar = async data => { const p = []; ouvintes.notificationclick({ notification: { data, close() {} }, waitUntil: x => p.push(x) }); await Promise.all(p); };
  const r = {
    lembrete: await empurrar(null),
    nova: await empurrar({ tipo: 'nova', dia: 7 }),
    lancamento: await empurrar({ tipo: 'nova', dia: 24 }),
    amizade: await empurrar({ titulo: 'Pedido de amizade', texto: 'Ana quer ser seu amigo.', tag: 'pedido', abrir: 'pedidos' }),
    convite: await empurrar({ titulo: 'Convite para jogar', texto: 'Ana te chamou para jogar.', tag: 'convite', abrir: 'convite' }),
    estranho: await empurrar({ titulo: 'x', texto: 'y', tag: '<b>', abrir: 'https://outro.site' }),
  };
  await tocar({ abrir: 'pedidos' });
  await tocar({ url: './' });
  await tocar({ abrir: 'convite' });
  return { ...r, abertas, mensagens };
}"""


def teste_sw_mostra_cada_aviso_e_o_lembrete_continua_igual(t):
    pg = t.pagina()                                   # 15/12/2026: Palavra do dia nº 7
    codigo = pg.evaluate("fetch('sw.js').then(r => r.text())")
    r = pg.evaluate(_SW, [codigo, False])
    t.igual(r["lembrete"][0], "Letrada", "lembrete: o título de sempre")
    t.igual(r["lembrete"][1]["body"], "A Palavra do dia nº 7 está esperando por você.", "lembrete: o texto de sempre (aviso vazio)")
    t.igual(r["lembrete"][1]["tag"], "palavra-do-dia", "lembrete: a tag de sempre")
    t.igual(r["nova"][1]["body"], "Palavra do dia nº 7 já está disponível", "Nova Palavra do dia com o número do dia")
    t.igual(r["lancamento"][1]["body"], "Palavra do dia nº 1 já está disponível", "depois do lançamento, o número recomeça")
    t.igual((r["amizade"][0], r["amizade"][1]["body"], r["amizade"][1]["tag"], r["amizade"][1]["renotify"], r["amizade"][1]["data"]),
            ("Pedido de amizade", "Ana quer ser seu amigo.", "pedido", True, {"abrir": "pedidos"}), "amizade: título, texto, tag que substitui e lugar")
    t.igual((r["estranho"][1]["tag"], r["estranho"][1]["data"]), ("letrada", {"abrir": ""}), "tag e lugar só da lista")
    t.igual((r["convite"][0], r["convite"][1]["body"], r["convite"][1]["tag"], r["convite"][1]["data"]),
            ("Convite para jogar", "Ana te chamou para jogar.", "convite", {"abrir": "convite"}), "convite: tag própria (o novo substitui o anterior)")
    t.igual(r["abertas"], ["./?abrir=pedidos", "./", "./?abrir=convite"], "jogo fechado: abre no lugar certo; o lembrete abre o jogo")
    t.igual(r["mensagens"], [], "sem janela aberta, nenhuma mensagem")
    aberta = pg.evaluate(_SW, [codigo, True])
    t.igual(aberta["mensagens"], [{"convite": True}, {"abrir": "pedidos"}, {"abrir": "convite"}],
            "jogo aberto: o convite avisa a janela assim que chega; tocar avisa a janela em vez de abrir outra")
    t.igual(aberta["abertas"], [], "nenhuma janela nova")


def teste_sair_ou_apagar_a_conta_tira_a_ligacao(t):
    ctx = t.contexto(online=True, data=DIA)
    ctx.add_init_script(_NAVEGADOR)
    pg = t.pagina(ctx)
    _com_conta(t, pg, _codigo())
    base, endpoint = _base(pg), pg.evaluate("__push.endpoint")
    _abrir_config(pg)
    _tocar(pg, "nova")
    _tocar(pg, "aceito")
    t.confere(any(c["endpoint"] == endpoint for c in _estado(base)["contas"]), "ligado")
    pg.evaluate("signOut()")
    pg.wait_for_timeout(600)
    t.igual([c for c in _estado(base)["contas"] if c["endpoint"] == endpoint], [], "saiu da conta: a inscrição perde a ligação com ela")
    t.igual(pg.evaluate("store.get('avisosPush', null)"), None, "e os interruptores da conta ficam desligados")
    t.confere(endpoint in _estado(base)["novas"] and pg.evaluate("!!__pm._s"), "a Nova Palavra do dia (sem conta) continua")
    # apagar a conta faz o mesmo
    pg.evaluate("closeModal(); __mockSrv.nextUser = 'u2'")
    entrar(t, pg, "Outro")
    pg.evaluate(f"window.accessToken = async () => 'teste:Outro:{_codigo()}'")
    _abrir_config(pg)
    _tocar(pg, "pedido")
    t.confere(any(c["endpoint"] == endpoint for c in _estado(base)["contas"]), "ligado de novo")
    pg.evaluate("deleteAccount()")
    pg.wait_for_timeout(600)
    t.igual([c for c in _estado(base)["contas"] if c["endpoint"] == endpoint], [], "apagou a conta: a inscrição perde a ligação")
    # o serviço de avisos diz que a inscrição sumiu: o servidor apaga
    _tocar_de_novo = _inscrever(base, "SUMIU1", {"pedido": True}, endpoint="https://fcm.googleapis.com/fcm/send/sumiu" + _codigo())
    _estado(base, sumiu=_tocar_de_novo, desvio=0)
    _hora_de_brasilia(base, 12)
    _post(base, "/aviso/avisar", {"tipo": "pedido", "alvo": "SUMIU1", "token": f"teste:Ana:{_codigo()}"})
    t.igual([c for c in _estado(base)["contas"] if c["endpoint"] == _tocar_de_novo], [], "404/410: a inscrição é apagada")
    _estado(base, desvio=0)


def teste_lembrete_e_notificacoes_dividem_a_inscricao_sem_se_derrubar(t):
    ctx = t.contexto(online=True, data=False)
    ctx.add_init_script(_NAVEGADOR)
    pg = t.pagina(ctx)
    base = _base(pg)
    _abrir_config(pg)
    _tocar(pg, "nova")
    pg.click("#md [data-reminder]")
    pg.click("#md [data-rm-on]")
    pg.wait_for_function("document.querySelector('#rmMsg') && document.querySelector('#rmMsg').textContent.includes('Pronto')", timeout=6000)
    pg.click("#md [data-rm-off]")
    pg.wait_for_timeout(500)
    t.confere(pg.evaluate("!!__pm._s"), "desligar o lembrete não cancela a inscrição da Nova Palavra do dia")
    t.confere(pg.evaluate("__push.endpoint") in _estado(base)["novas"], "a Nova Palavra do dia continua no servidor")
    pg.evaluate("showSettings('jogo')")
    _tocar(pg, "nova")
    t.igual(pg.evaluate("__pm._s"), None, "sem nada ligado, a inscrição do navegador é cancelada")


def teste_resposta_da_equipe_no_painel_avisa_quem_mandou(t):
    ctx = t.contexto(online=True, data=DIA)
    pg = t.pagina(ctx)
    codigo = _codigo()
    _com_conta(t, pg, codigo)
    base = _base(pg)
    _hora_de_brasilia(base, 12)
    aparelho = _inscrever(base, codigo, {"resposta": True})
    pg.evaluate("sendFeedback('sugestao', 'Notificação de resposta, por favor')")
    pg.wait_for_timeout(300)
    # id único também na mensagem: o servidor local só avisa a mesma resposta (pelo id) uma vez por dia
    pg.evaluate(f"(() => {{ const s = __mockSrv.state; s.msgs.forEach(m => {{ m.codigo = '{codigo}'; m.id = {random.randrange(10**6, 10**9)}; }}); __mockSrv.save(); }})()")
    painel = _abrir_painel(t, ctx)
    painel.evaluate("sb.auth.getSession = async () => ({ data: { session: { access_token: 'teste:Equipe:EQP234' } } })")
    _ir_para(painel, "mensagens")
    painel.wait_for_selector(f'[data-cod="{codigo}"]')
    painel.click(f'[data-cod="{codigo}"] [data-msg="responder"]')
    painel.fill(f'[data-cod="{codigo}"] .resp-form textarea', "Já está chegando!")
    painel.click(f'[data-cod="{codigo}"] [data-msg="enviar_resposta"]')
    _esperar(base, aparelho)
    t.igual([(a["titulo"], a["abrir"]) for a in _para(base, aparelho)], [("Resposta da equipe", "resposta")], "quem mandou recebe a notificação, que abre a resposta")
    _estado(base, desvio=0)


def teste_convite_para_jogar_avisa_o_amigo_e_descarta_no_silencio(t):
    """Quem chama um amigo pede a notificação 'convite'; ele recebe se ligou "Amigos: pedidos e convites".
    Sai na hora, mesmo logo depois de outro aviso; das 22h às 8h é descartado (não espera as 8h)."""
    ctx = t.contexto(online=True, data=DIA)
    pg = t.pagina(ctx)
    eu, amiga = _codigo(), _codigo()
    _com_conta(t, pg, eu)
    base = _base(pg)
    try:
        _hora_de_brasilia(base, 12)
        aparelho = _inscrever(base, amiga, {"pedido": True})
        _outro_jogador(pg, codigo=amiga)
        pg.evaluate("""(async () => { const s = __mockSrv.state, me = Object.values(s.players).find(p => p.nome === 'Raphael');
          s.friends = [[me.id, 60]]; __mockSrv.save(); await loadFriends(); })()""")
        # um pedido de amizade acabou de sair: o convite não espera o agrupamento
        _post(base, "/aviso/avisar", {"tipo": "pedido", "alvo": amiga, "token": f"teste:Ana:{_codigo()}"})
        _esperar(base, aparelho)
        pg.evaluate("closeModal(); showFriends()")
        pg.wait_for_selector(f"#md [data-finvite='{amiga}']")
        pg.click(f"#md [data-finvite='{amiga}']")
        pg.click("#md [data-inv-kind=versus]")
        pg.click("#md [data-host]")
        avisos = _esperar(base, aparelho, 2)
        t.igual([(a["titulo"], a["texto"], a["tag"], a["abrir"]) for a in avisos][1:],
                [("Convite para jogar", "Raphael te chamou para jogar.", "convite", "convite")], "a amiga recebe o convite na hora, com tag própria")
        t.confere("foi chamado" in pg.inner_text("#cst"), "e quem chamou vê o aviso de sempre")
        # de madrugada: descartado (convite velho não serve), nem às 8h
        pg.evaluate("leaveOnline(true); closeModal()")
        _hora_de_brasilia(base, 23)
        t.igual(_post(base, "/aviso/avisar", {"tipo": "convite", "alvo": amiga, "token": f"teste:Bia:{_codigo()}"}), 200, "a resposta ao jogo é a de sempre")
        t.igual([f for f in _estado(base)["fila"] if f["codigo"] == amiga], [], "nada guardado na fila")
        _hora_de_brasilia(base, 8, amanha=True)
        pg.wait_for_timeout(400)
        t.igual(len(_para(base, aparelho)), 2, "às 8h não sai convite velho")
        # quem não ligou "Amigos: pedidos e convites" não recebe
        outra = _codigo()
        so_aceitos = _inscrever(base, outra, {"aceito": True})
        _hora_de_brasilia(base, 12, amanha=True)
        _post(base, "/aviso/avisar", {"tipo": "convite", "alvo": outra, "token": f"teste:Caio:{_codigo()}"})
        pg.wait_for_timeout(300)
        t.igual(_para(base, so_aceitos), [], "só com o interruptor dos pedidos ligado")
    finally:
        _estado(base, desvio=0)


def teste_convite_com_o_jogo_aberto_aparece_na_hora(t):
    """Com o jogo aberto, a mensagem do sw.js (o convite chegou, ou tocaram nele) confere os convites na hora,
    sem esperar a próxima busca nem os 15 s; com o jogo fechado, tocar abre o jogo e mostra o convite."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    _outro_jogador(pg)
    entrar(t, pg)
    pg.evaluate("""(async () => { const s = __mockSrv.state, me = Object.values(s.players).find(p => p.nome === 'Raphael');
      s.friends = [[me.id, 60]]; __mockSrv.save(); await loadFriends(); })()""")
    pg.evaluate("closeModal(); startInvitePolling()")
    pg.wait_for_timeout(3500)                       # a primeira busca (3 s) já foi, sem convite
    convidar = lambda id_, sala: pg.evaluate(f"""(() => {{ const s = __mockSrv.state, me = Object.values(s.players).find(p => p.nome === 'Raphael');
      s.convites = [{{ id: {id_}, de: 60, para: me.id, sala: '{sala}', modo: 'versus', criado: new Date().toISOString() }}]; __mockSrv.save(); }})()""")
    convidar(8, "QW3ER")
    pg.evaluate("invitePoll.lastCheck = Date.now(); invitePoll.delay = 300000")   # acabou de buscar e está espaçada
    pg.evaluate("navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { convite: true } }))")
    pg.wait_for_function("isModalOpen() && document.querySelector('#md').innerText.includes('te chamou')", timeout=4000)
    t.confere("Amiga te chamou!" in t.texto_modal(pg) and "Versus" in t.texto_modal(pg), "o convite aparece assim que a notificação chega")
    t.igual(pg.evaluate("invitePoll.delay"), 60000, "e a busca volta ao minuto")
    pg.click("#md [data-inv-no]")
    # tocar na notificação com o jogo aberto: a mesma coisa
    convidar(9, "TY4UI")
    pg.evaluate("invitePoll.lastCheck = Date.now()")
    pg.evaluate("navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { abrir: 'convite' } }))")
    pg.wait_for_function("isModalOpen() && document.querySelector('#md').innerText.includes('TY4UI')", timeout=4000)
    pg.click("#md [data-inv-no]")
    # jogo fechado: tocar abre ./?abrir=convite e o convite aparece
    convidar(10, "OP5AS")
    pg.close()
    nova = ctx.new_page()
    nova.goto(t.url + "?abrir=convite")
    nova.wait_for_function("typeof isModalOpen === 'function' && isModalOpen() && document.querySelector('#md').innerText.includes('OP5AS')", timeout=15000)
    t.confere("abrir=" not in nova.url, "o endereço fica limpo")
