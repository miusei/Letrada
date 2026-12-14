"""Guardar progresso: exportar num aparelho e importar em outro."""


def _jogar_e_ganhar(t, pg):
    t.palpitar(pg, t.resposta(pg), esperar=3200)
    pg.evaluate("closeModal()")


def teste_codigo_leva_o_progresso_para_outro_aparelho(t):
    pg = t.pagina()
    _jogar_e_ganhar(t, pg)
    pg.evaluate("store.set('skin', 'terminal'); store.set('secrets', {found: ['letrada'], unlocked: []})")
    codigo = pg.evaluate("backupCode()")
    t.confere(codigo.startswith("LETRADA1."), "o código deveria começar com LETRADA1.")
    jogadas = pg.evaluate("store.get('stats', {}).classic.played")

    outro = t.pagina()
    outro.click("#bSet")
    outro.click("[data-stab=dados]")
    outro.click("[data-backup]")
    outro.fill("#bkCode", codigo)
    outro.click("[data-bk-code]")
    texto = t.texto_modal(outro)
    t.confere("Importar progresso?" in texto and "1 partida" in texto and "segredo" not in texto,
              f"deveria mostrar o resumo antes de importar: {texto!r}")
    outro.click("[data-bk-apply]")
    outro.wait_for_timeout(2600)
    t.igual(outro.evaluate("store.get('stats', {}).classic.played"), jogadas, "estatísticas importadas")
    t.igual(outro.evaluate("document.documentElement.dataset.skin"), "terminal", "aparência importada")
    t.igual(outro.evaluate("secrets.found"), ["letrada"], "segredos importados")


def teste_arquivo_baixado_pode_ser_importado(t):
    pg = t.pagina(accept_downloads=True)
    _jogar_e_ganhar(t, pg)
    pg.click("#bSet")
    pg.click("[data-stab=dados]")
    pg.click("[data-backup]")
    with pg.expect_download() as baixado:
        pg.click("[data-bk-file]")
    caminho = baixado.value.path()
    t.confere(baixado.value.suggested_filename.startswith("letrada-progresso-"), "nome do arquivo")

    outro = t.pagina()
    outro.click("#bSet")
    outro.click("[data-stab=dados]")
    outro.click("[data-backup]")
    outro.set_input_files("#bkFile", caminho)
    outro.wait_for_timeout(400)
    outro.click("[data-bk-apply]")
    outro.wait_for_timeout(2600)
    t.igual(outro.evaluate("store.get('stats', {}).classic.played"), 1, "estatísticas vindas do arquivo")


def teste_codigo_invalido_nao_muda_nada(t):
    pg = t.pagina()
    pg.click("#bSet")
    pg.click("[data-stab=dados]")
    pg.click("[data-backup]")
    for lixo in ("abc", "LETRADA1.%%%", '{"app":"outro","dados":{}}'):
        pg.fill("#bkCode", lixo)
        pg.click("[data-bk-code]")
        t.confere("Guardar progresso" in t.texto_modal(pg), f"código inválido {lixo!r} não deveria avançar")
    t.igual(pg.evaluate("store.get('stats', {})"), {}, "nada foi alterado")


def teste_cancelar_nao_importa(t):
    pg = t.pagina()
    _jogar_e_ganhar(t, pg)
    codigo = pg.evaluate("backupCode()")
    outro = t.pagina()
    outro.evaluate("showBackup()")
    outro.fill("#bkCode", codigo)
    outro.click("[data-bk-code]")
    outro.click("[data-bk-back]")
    t.igual(outro.evaluate("store.get('stats', {})"), {}, "cancelar não pode importar")
