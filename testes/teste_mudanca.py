"""Mudança de endereço: quem abre pelo endereço antigo vai para o oficial com o progresso junto.

Os dois endereços são de mentira: o navegador pede https://miusei.github.io/Letrada/... e
https://jogueletrada.com.br/..., e os testes entregam os arquivos do servidor local.
"""
import json
import re

ANTIGO = "https://miusei.github.io/Letrada/"
NOVO = "https://jogueletrada.com.br/"

STATS_ANTIGO = {"classic": {"played": 3, "won": 2, "streak": 1, "best": 2, "dist": {}}}
STATS_NOVO = {"classic": {"played": 1, "won": 1, "streak": 1, "best": 1, "dist": {}}}


def _guardado_em(host, chave, valor):
    """Script que deixa `chave` salva só no endereço `host` (se ainda não houver nada lá)."""
    texto = json.dumps(json.dumps(valor))
    return (f"if (location.hostname === '{host}' && !localStorage.getItem('palpite:{chave}'))"
            f" localStorage.setItem('palpite:{chave}', {texto});")


def _aparelho(t, novo_no_ar=True, scripts=(), **opcoes):
    """Um aparelho que enxerga os dois endereços (o novo só se `novo_no_ar`)."""
    ctx = t.contexto(service_workers="block", **opcoes)
    for script in scripts:
        ctx.add_init_script(script)
    base = t.url.rsplit("/", 1)[0] + "/"

    def entregar(prefixo):
        def rota(r):
            caminho = r.request.url[len(prefixo):].split("#")[0] or "index.html"
            resposta = r.fetch(url=base + caminho)
            corpo = resposta.body()
            if caminho.split("?")[0].endswith("js/config.js"):     # como nos outros testes: sem servidor de salas
                corpo = re.sub(r"slot: '[0-9]*'", "slot: ''", re.sub(r"url: 'wss://[^']*'", "url: ''", resposta.text())).encode()
            r.fulfill(response=resposta, body=corpo)
        return rota

    ctx.route(ANTIGO + "**", entregar(ANTIGO))
    if novo_no_ar:
        ctx.route(NOVO + "**", entregar(NOVO))
    else:
        ctx.route(NOVO + "**", lambda r: r.abort())
    return ctx


def _abrir(t, ctx, url):
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: t.erros.append(str(e)))
    pg.goto(url)
    return pg


def _pronto(t, pg):
    pg.wait_for_function(t.PRONTO, timeout=15000, polling=50)


def _guardado(pg, chave):
    return pg.evaluate(f"store.get('{chave}', null)")


def teste_sem_o_novo_no_ar_fica_onde_esta(t):
    ctx = _aparelho(t, novo_no_ar=False, scripts=[_guardado_em("miusei.github.io", "stats", STATS_ANTIGO)])
    pg = _abrir(t, ctx, ANTIGO)
    _pronto(t, pg)
    pg.wait_for_timeout(1500)
    t.confere(pg.url.startswith(ANTIGO), f"sem o endereço novo no ar, deveria ficar no antigo: {pg.url}")
    t.igual(pg.evaluate("localStorage.getItem('palpite:mudou')"), None, "não deveria marcar a mudança")
    t.igual(_guardado(pg, "stats")["classic"]["played"], 3, "progresso intacto")


def teste_vai_para_o_novo_com_o_progresso(t):
    ctx = _aparelho(t, scripts=[_guardado_em("miusei.github.io", "stats", STATS_ANTIGO),
                                _guardado_em("miusei.github.io", "skin", "terminal")])
    pg = _abrir(t, ctx, ANTIGO)
    pg.wait_for_url(NOVO + "**", timeout=15000)
    _pronto(t, pg)
    t.igual(pg.url, NOVO, "chega no endereço novo sem nada depois do #")
    t.igual(_guardado(pg, "stats")["classic"]["played"], 3, "as estatísticas vieram junto")
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "terminal", "a aparência veio junto")
    pg.wait_for_selector(".toast", timeout=5000)
    texto = pg.inner_text("#toasts")
    t.confere("jogueletrada.com.br" in texto and "progresso" in texto, f"deveria avisar da mudança: {texto!r}")
    t.igual(_guardado(pg, "mudancaChegou"), None, "o aviso só aparece uma vez")

    # o endereço antigo ficou marcado: abrir por ele de novo só redireciona, sem levar cópia velha
    pg.evaluate("store.set('stats', {classic: {played: 9, won: 9, streak: 9, best: 9, dist: {}}})")
    pedidos = []
    outra = ctx.new_page()
    outra.on("pageerror", lambda e: t.erros.append(str(e)))
    outra.on("request", lambda r: pedidos.append(r.url) if r.url.startswith(NOVO) and r.is_navigation_request() else None)
    outra.goto(ANTIGO)
    outra.wait_for_url(NOVO + "**", timeout=15000)
    _pronto(t, outra)
    t.confere(pedidos and "#" not in pedidos[0], f"a segunda ida não leva o progresso: {pedidos[:1]}")
    t.igual(_guardado(outra, "stats")["classic"]["played"], 9, "o progresso do endereço novo continua")


def teste_progresso_nos_dois_enderecos_pergunta_qual_manter(t):
    ctx = _aparelho(t, scripts=[_guardado_em("miusei.github.io", "stats", STATS_ANTIGO),
                                _guardado_em("jogueletrada.com.br", "stats", STATS_NOVO)])
    pg = _abrir(t, ctx, ANTIGO)
    pg.wait_for_url(NOVO + "**", timeout=15000)
    _pronto(t, pg)
    pg.wait_for_selector("[data-move-bring]", timeout=5000)
    texto = t.texto_modal(pg)
    t.confere("3 partidas" in texto and "1 partida" in texto, f"deveria mostrar os dois progressos: {texto!r}")
    t.igual(_guardado(pg, "stats")["classic"]["played"], 1, "antes de escolher, nada muda")
    pg.click("[data-move-bring]")
    pg.wait_for_load_state("load")
    _pronto(t, pg)
    t.igual(_guardado(pg, "stats")["classic"]["played"], 3, "escolheu trazer o antigo")


def teste_manter_o_daqui_nao_mexe_em_nada(t):
    ctx = _aparelho(t, scripts=[_guardado_em("miusei.github.io", "stats", STATS_ANTIGO),
                                _guardado_em("jogueletrada.com.br", "stats", STATS_NOVO)])
    pg = _abrir(t, ctx, ANTIGO)
    pg.wait_for_url(NOVO + "**", timeout=15000)
    _pronto(t, pg)
    pg.wait_for_selector("[data-move-keep]", timeout=5000)
    pg.click("[data-move-keep]")
    pg.wait_for_timeout(300)
    t.confere(not pg.evaluate("isModalOpen()"), "a janela deveria fechar")
    t.igual(_guardado(pg, "stats")["classic"]["played"], 1, "manteve o progresso daqui")


def teste_link_de_sala_continua_no_novo_endereco(t):
    ctx = _aparelho(t, online=True)
    pedidos = []
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: t.erros.append(str(e)))
    pg.on("request", lambda r: pedidos.append(r.url) if r.url.startswith(NOVO) and r.is_navigation_request() else None)
    pg.goto(ANTIGO + "?sala=ABCDE&modo=coop")
    pg.wait_for_url(NOVO + "**", timeout=15000)
    t.confere(pedidos and pedidos[0].startswith(NOVO + "?sala=ABCDE&modo=coop"),
              f"o convite deveria seguir para o endereço novo: {pedidos[:1]}")


def teste_codigo_estragado_e_ignorado(t):
    ctx = _aparelho(t, scripts=[_guardado_em("jogueletrada.com.br", "stats", STATS_NOVO)])
    pg = _abrir(t, ctx, NOVO + "#mudanca=z.isso-nao-e-progresso")
    _pronto(t, pg)
    pg.wait_for_timeout(500)
    t.igual(pg.url, NOVO, "limpa o endereço")
    t.igual(_guardado(pg, "stats")["classic"]["played"], 1, "nada muda com um código estragado")
    t.confere(not pg.evaluate("isModalOpen()"), "sem janela para código estragado")
