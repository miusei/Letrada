"""Anúncio com recompensa nas dicas (js/recompensa.js): desligado é o jogo de sempre; ligado, 1 uso
grátis por dia de cada dica e, depois, um anúncio por vez. O adBreak/adConfig de verdade nunca é
chamado: o teste injeta um falso que grava as chamadas e responde do jeito pedido em
window.__anuncioModo ('visto', 'fechado', 'nenhum' ou 'mudo')."""

from apoio import JA_JOGOU

ANUNCIO_FALSO = """(() => {
  window.__anuncios = { breaks: [], configs: [] };
  window.__anuncioModo = 'visto';
  window.__anuncioMs = 200;
  window.adConfig = o => { window.__anuncios.configs.push(o); };
  window.adBreak = o => {
    window.__anuncios.breaks.push(o.type + ':' + o.name);
    const modo = window.__anuncioModo;
    if (modo === 'mudo') return;
    if (modo === 'nenhum') { o.adBreakDone && o.adBreakDone({ breakStatus: 'noAdPreloaded' }); return; }
    o.beforeReward(() => {
      o.beforeAd && o.beforeAd();
      setTimeout(() => {
        if (modo === 'visto') o.adViewed(); else o.adDismissed();
        o.afterAd && o.afterAd();
        o.adBreakDone && o.adBreakDone({ breakStatus: modo === 'visto' ? 'viewed' : 'dismissed' });
      }, window.__anuncioMs);
    });
  };
})();"""

LIGAR = "ADS.recompensa = true; render()"


def abrir(t, armazenamento=JA_JOGOU, ligada=True, **opcoes):
    ctx = t.contexto(armazenamento=armazenamento, **opcoes)
    ctx.add_init_script(ANUNCIO_FALSO)
    pg = t.pagina(ctx)
    if ligada:
        pg.evaluate(LIGAR)
    return pg


def marca(pg, pilula="#hLetter"):
    return pg.evaluate(f"(document.querySelector('{pilula} .premio') || {{}}).dataset?.estado || ''")


def chamadas(pg):
    return pg.evaluate("window.__anuncios.breaks.length + window.__anuncios.configs.length")


def usar_gratis(t, pg):
    pg.click("#hLetter")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.hints"), 1, "o uso grátis sai na hora")
    t.confere(not pg.evaluate("isModalOpen()"), "o uso grátis não abre janela")


def pedir_anuncio(t, pg):
    pg.click("#hLetter")
    pg.wait_for_selector("#md [data-reward-yes]", state="visible")
    texto = t.texto_modal(pg)
    t.confere("Ver um anúncio curto para revelar uma letra?" in texto, f"texto da confirmação: {texto!r}")
    t.confere("Agora não" in texto, "falta o botão Agora não")
    pg.click("#md [data-reward-yes]")


def teste_chave_desligada_e_o_jogo_de_sempre(t):
    pg = abrir(t, ligada=False)
    t.igual(marca(pg), "", "desligado, a pílula não ganha marca")
    t.confere("anúncio" not in (pg.get_attribute("#hLetter", "aria-label") or ""), "nome acessível de sempre")
    pg.click("#hLetter")
    pg.wait_for_timeout(400)
    pg.click("#hElim")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.hints"), 2, "as duas dicas saem como sempre")
    t.igual(pg.evaluate("game.blocked"), 2, "cada dica custa uma tentativa")
    t.confere(not pg.evaluate("isModalOpen()"), "nenhuma janela de anúncio")
    t.igual(chamadas(pg), 0, "nenhuma chamada ao adBreak/adConfig")
    t.igual(pg.evaluate("localStorage.getItem('palpite:dicasGratis')"), None, "nada é contado")
    tag = pg.evaluate("[...document.querySelector('script[src*=\"adsbygoogle.js\"]').attributes].map(a => a.name)")
    t.confere("data-adbreak-test" not in tag and "data-ad-frequency-hint" not in tag, f"a tag do AdSense mudou: {tag}")


def teste_primeiro_uso_do_dia_e_gratis_e_o_segundo_pede_anuncio(t):
    pg = abrir(t)
    t.igual(marca(pg), "free", "a pílula diz grátis hoje")
    t.confere("grátis hoje" in pg.inner_text("#hLetter"), f"texto da pílula: {pg.inner_text('#hLetter')!r}")
    t.confere("grátis hoje" in pg.get_attribute("#hLetter", "aria-label"), "nome acessível com o grátis")
    usar_gratis(t, pg)
    t.igual(pg.evaluate("JSON.parse(localStorage.getItem('palpite:dicasGratis')).usadas"), {"letter": 1}, "uso contado")
    t.igual(chamadas(pg), 0, "o uso grátis não chama anúncio")
    t.igual(marca(pg), "ad", "depois do grátis, a pílula mostra o anúncio")
    t.confere("anúncio" in pg.inner_text("#hLetter"), "a pílula diz anúncio")
    t.confere("anúncio" in pg.get_attribute("#hLetter", "aria-label"), "nome acessível com o anúncio")
    t.igual(marca(pg, "#hElim"), "free", "cada dica tem o próprio uso grátis")
    pedir_anuncio(t, pg)
    pg.wait_for_function("game.hints === 2", timeout=5000)
    pg.wait_for_timeout(300)
    t.confere(not pg.evaluate("isModalOpen()"), "a janela fecha depois do anúncio")
    t.igual(pg.evaluate("game.blocked"), 2, "a dica liberada pelo anúncio custa a tentativa de sempre")
    t.igual(pg.evaluate("window.__anuncios.breaks"), ["reward:dica-letter"], "um adBreak de recompensa por oferta")


def teste_anuncio_fechado_antes_do_fim_nao_libera(t):
    pg = abrir(t)
    usar_gratis(t, pg)
    pg.evaluate("window.__anuncioModo = 'fechado'")
    pedir_anuncio(t, pg)
    pg.wait_for_function("!isModalOpen()", timeout=5000)
    t.igual(pg.evaluate("game.hints"), 1, "sem o anúncio inteiro, a dica não sai")
    t.igual(pg.evaluate("game.blocked"), 1, "nada é cobrado")
    t.confere("até o fim" in pg.inner_text("#toasts"), f"aviso: {pg.inner_text('#toasts')!r}")


def teste_sem_anuncio_disponivel_libera_com_aviso(t):
    pg = abrir(t)
    usar_gratis(t, pg)
    pg.evaluate("window.__anuncioModo = 'nenhum'")
    pedir_anuncio(t, pg)
    pg.wait_for_function("game.hints === 2", timeout=5000)
    t.confere("Sem anúncio agora; esta é por nossa conta" in pg.inner_text("#toasts"), "aviso de que é por nossa conta")
    # o Google nem responde: a dica sai depois de uma espera curta
    pg.evaluate("closeModal(); newGame('classic')")
    pg.wait_for_timeout(300)
    pg.evaluate("window.__anuncioModo = 'mudo'")
    pedir_anuncio(t, pg)
    t.confere(pg.is_visible("#md .recompensa-espera"), "mostra que está carregando")
    pg.wait_for_function("game.hints === 1 && !isModalOpen()", timeout=6000)


def teste_agora_nao_fecha_sem_cobrar(t):
    pg = abrir(t)
    usar_gratis(t, pg)
    pg.click("#hLetter")
    pg.wait_for_selector("#md [data-reward-yes]", state="visible")
    pg.click("#md [data-keep]")
    pg.wait_for_timeout(300)
    t.confere(not pg.evaluate("isModalOpen()"), "Agora não fecha")
    t.igual(pg.evaluate("game.hints"), 1, "nada sai e nada é cobrado")


def teste_zera_no_dia_seguinte(t):
    ontem = JA_JOGOU + ("localStorage.setItem('palpite:dicasGratis',"
                        "JSON.stringify({dia:'2026-12-14',usadas:{letter:1,elim:1}}));")
    pg = abrir(t, armazenamento=ontem)
    t.igual(marca(pg), "free", "uso de ontem não conta hoje")
    t.igual(marca(pg, "#hElim"), "free", "uso de ontem não conta hoje (eliminar)")
    usar_gratis(t, pg)
    t.igual(pg.evaluate("JSON.parse(localStorage.getItem('palpite:dicasGratis'))"),
            {"dia": "2026-12-15", "usadas": {"letter": 1}}, "o contador recomeça na data de hoje")
    # meia-noite de Brasília: 23:30 de Brasília já é outro dia em UTC, mas ainda é o mesmo dia aqui
    t.igual(pg.evaluate("brasiliaDate(new Date('2026-12-16T02:30:00Z'))"), "2026-12-15", "vale a data de Brasília")


def teste_conta_sem_anuncios_nunca_ve(t):
    pg = abrir(t, armazenamento=JA_JOGOU + "localStorage.setItem('palpite:semAnuncios','true');")
    t.igual(marca(pg), "", "sem marca na pílula")
    pg.click("#hLetter")
    pg.wait_for_timeout(400)
    pg.click("#hLetter")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.hints"), 2, "as dicas saem como sempre")
    t.confere(not pg.evaluate("isModalOpen()"), "nenhuma oferta de anúncio")
    t.igual(chamadas(pg), 0, "nenhuma chamada ao adBreak/adConfig")


def teste_palavra_do_dia_e_online_ficam_de_fora(t):
    pg = abrir(t)
    pg.evaluate("setMode('daily')")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.mode"), "daily", "abriu a Palavra do dia")
    t.igual(pg.evaluate("hintRewardState('letter')"), "off", "Palavra do dia fora da regra")
    t.igual(marca(pg), "", "sem marca na Palavra do dia")
    # online: a regra de sempre (sem anúncio com recompensa na disputa)
    pg.evaluate("setMode('classic'); game.coop = {type: 'online', names: ['Ana', 'Bia'], turn: 0}")
    t.igual(pg.evaluate("hintRewardState('letter')"), "off", "online fora da regra")
    t.igual(pg.evaluate("useHintWithReward('letter', () => {})"), False, "online segue o caminho de sempre")
    pg.evaluate("game.coop = {type: 'local', names: ['Ana', 'Bia'], turn: 0}")
    t.igual(pg.evaluate("hintRewardState('letter')"), "free", "coop no mesmo aparelho entra na regra")
    t.igual(chamadas(pg), 0, "nenhuma chamada fora da regra")


def teste_cronometro_e_som_param_durante_o_anuncio(t):
    pg = abrir(t)
    usar_gratis(t, pg)
    pg.evaluate("game.tm = {kind: 'game', game: 100, warned: 0}; soundOn = true; window.__anuncioMs = 1500")
    pedir_anuncio(t, pg)
    pg.wait_for_function("rewardAdShowing", timeout=3000)
    antes = pg.evaluate("game.tm.game")
    t.confere(not pg.evaluate("soundOn"), "som do jogo desligado durante o anúncio")
    t.esperar_relogio(pg, 900)
    durante = pg.evaluate("game.tm.game")
    t.confere(abs(durante - antes) < 0.05, f"o cronômetro andou durante o anúncio: {antes} → {durante}")
    pg.wait_for_function("game.hints === 2 && !isModalOpen()", timeout=5000)
    t.confere(pg.evaluate("soundOn"), "o som volta depois do anúncio")
    t.esperar_relogio(pg, 600)
    t.confere(pg.evaluate("game.tm.game") < durante, "o cronômetro volta a andar depois")


def teste_nao_oferece_anuncio_para_dica_que_nao_funciona(t):
    pg = abrir(t)
    usar_gratis(t, pg)
    # todas as posições conhecidas: revelar não teria efeito, então não há anúncio a oferecer
    pg.evaluate("for (let i = 0; i < game.L; i++) game.rev[i] = game.ans.n[i]; render()")
    t.igual(pg.evaluate("useHintWithReward('letter', () => {})"), False, "nada de anúncio para dica sem efeito")
    t.igual(chamadas(pg), 0, "nenhum adBreak")
