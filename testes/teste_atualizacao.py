"""Aviso de versão nova e número da versão."""
import json


def teste_mostra_a_versao_nas_configuracoes(t):
    pg = t.pagina()
    pg.click("#bSet")
    pg.click("[data-stab=sobre]")
    pg.wait_for_timeout(300)
    versao = json.load(open(__file__.replace("testes/teste_atualizacao.py", "versao.json")))["versao"]
    t.confere(f"v{versao}" in t.texto_modal(pg), "a versão deveria aparecer em Configurações → Sobre")


def teste_aviso_quando_sai_versao_nova(t):
    ctx = t.contexto()
    pg = t.pagina(ctx)
    t.confere(pg.is_hidden("#upd"), "sem versão nova, sem aviso")
    ctx.route("**/versao.json", lambda rota: rota.fulfill(status=200, content_type="application/json",
                                                             body='{"versao": "99.0.0", "data": "2099-01-01"}'))
    pg.evaluate("checkForUpdate()")
    pg.wait_for_timeout(500)
    t.confere(pg.is_visible("#upd"), "o aviso de versão nova deveria aparecer")
    t.confere("99.0.0" in pg.inner_text("#upd"), "o aviso deveria dizer qual é a versão nova")
    pg.click("[data-update-later]")
    t.confere(pg.is_hidden("#upd"), "o ✕ fecha o aviso")


def teste_atualizar_mantem_a_partida(t):
    ctx = t.contexto()
    pg = t.pagina(ctx)
    t.palpitar(pg, t.outra_palavra(pg))
    resposta = t.resposta(pg)
    ctx.route("**/versao.json", lambda rota: rota.fulfill(status=200, content_type="application/json",
                                                             body='{"versao": "99.0.0", "data": "2099-01-01"}'))
    pg.evaluate("checkForUpdate()")
    pg.wait_for_timeout(500)
    pg.click("[data-update]")
    pg.wait_for_timeout(3000)
    t.igual(t.resposta(pg), resposta, "depois de atualizar, a partida continua a mesma")
    t.igual(pg.evaluate("game.g.length"), 1, "o palpite feito continua lá")
