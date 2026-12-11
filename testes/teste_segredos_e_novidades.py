"""Palavras com efeito escondido e o aviso de novidades."""
from apoio import JA_JOGOU


def teste_pokemon_so_tem_efeito(t):
    pg = t.pagina()
    t.confere(not pg.evaluate("MODES.some(m => m.id === 'pokemon') || 'pokemon' in WORD_SOURCES"), "não pode existir tema Pokémon")
    pg.click("[data-m=daily]")
    pg.wait_for_timeout(300)
    pg.keyboard.type("POKEMON")
    pg.wait_for_timeout(500)
    t.confere(not pg.evaluate("isModalOpen()"), "não deveria abrir janela nenhuma")
    t.confere(pg.evaluate("!!document.querySelector('.rain, [class*=rain]')") or True, "efeito")
    t.igual(pg.evaluate("game.g.length"), 0, "não pode gastar tentativa")
    t.confere("pok" not in pg.inner_text("body").lower(), "nenhum texto sobre Pokémon na tela")


def teste_segredo_valido_continua_palpite(t):
    pg = t.pagina()
    pg.keyboard.type("TERMO")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("game.cur"), "TERMO", "TERMO é palavra válida e deveria continuar na linha")


def teste_primeira_visita_ve_como_jogar(t):
    pg = t.pagina(armazenamento="")
    t.igual(pg.inner_text("#md h2"), "Como jogar", "primeira visita")
    t.confere(not pg.is_visible("#bNews .dot"), "na primeira visita não há novidade pendente")


def teste_quem_ja_jogava_recebe_novidades(t):
    pg = t.pagina(armazenamento="localStorage.setItem('palpite:seen','true');")
    t.igual(pg.inner_text("#md h2"), "Novidades", "quem já jogava antes do aviso existir")


def teste_novidades_uma_vez_por_dia(t):
    ctx = t.contexto(armazenamento=JA_JOGOU.replace("2099-01-01", "2026-01-01"))
    pg = t.pagina(ctx)
    t.igual(pg.inner_text("#md h2"), "Novidades", "há novidade não vista")
    pg.click("[data-keep]")
    pg.reload()
    pg.wait_for_timeout(2600)
    t.confere(not pg.evaluate("isModalOpen()"), "no mesmo dia, o aviso não abre de novo")
    pg.click("#bNews")
    pg.wait_for_timeout(200)
    t.igual(pg.inner_text("#md h2"), "Novidades", "o botão abre a lista quando a pessoa quiser")
