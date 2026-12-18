"""Menu de Aparência: temas, estilos de animação e sons não quebram o jogo."""


def teste_menu_troca_tema_animacao_e_som(t):
    pg = t.pagina()
    pg.click("#bSet")
    pg.click("[data-appearance]")
    pg.wait_for_timeout(300)
    pg.click("[data-look-skin=terminal]")
    pg.click("[data-look-anim=maquina]")
    pg.click("[data-look-sound]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("[document.documentElement.dataset.skin, document.documentElement.dataset.anim, soundOn]"),
            ["terminal", "maquina", True], "escolhas aplicadas")
    pg.wait_for_selector("canvas.coderain", state="attached")
    t.confere(pg.locator("canvas.coderain").count() == 1, "o tema Terminal deveria ter a chuva de letras")
    pg.reload()
    pg.wait_for_timeout(2600)
    t.igual(pg.evaluate("[document.documentElement.dataset.skin, document.documentElement.dataset.anim]"),
            ["terminal", "maquina"], "as escolhas ficam salvas")


def teste_cada_animacao_joga_uma_partida(t):
    pg = t.pagina()
    for estilo in ("padrao", "maquina", "mecanico", "caligrafia"):
        pg.evaluate(f"store.set('anim', '{estilo}'); applyAnim('{estilo}'); newGame()")
        t.palpitar(pg, t.resposta(pg), esperar=3200)
        t.confere(pg.evaluate("game.won"), f"partida com a animação {estilo} não terminou em vitória")
        pg.evaluate("closeModal()")


def teste_reduzir_animacoes_deixa_a_chuva_parada(t):
    """Tema animado sempre tem versão parada: no Terminal, a chuva de letras é desenhada uma vez e fica imóvel."""
    ctx = t.contexto(reduced_motion="reduce")
    pg = t.pagina(ctx)
    pg.evaluate("store.set('skin', 'terminal'); applySkin('terminal')")
    pg.wait_for_selector("canvas.coderain", state="attached")
    t.igual(pg.locator("canvas.coderain").count(), 1, "a chuva continua de enfeite, parada")
    antes = pg.evaluate("document.querySelector('canvas.coderain').toDataURL()")
    pg.wait_for_timeout(600)
    t.igual(pg.evaluate("document.querySelector('canvas.coderain').toDataURL()"), antes, "sem movimento")


def teste_previa_de_tema_ao_passar_o_mouse_ou_segurar(t):
    """Passar o mouse mostra a tela com o tema; escolher ainda faz a troca em círculo; segurar o dedo esconde a janela."""
    pg = t.pagina()
    pg.evaluate("closeModal(); store.set('looks', ['prancheta', 'dourado']); showAppearance()")
    antes = pg.evaluate("document.documentElement.dataset.skin || 'papel'")
    pg.hover("#md [data-look-preview=prancheta]")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "prancheta", "passar o mouse mostra a tela com o tema")
    pg.wait_for_selector(".decor-prancheta", state="attached")
    t.igual(pg.evaluate("document.querySelector('#demoName').textContent"), "Prévia: Prancheta", "e diz qual é")
    pg.mouse.move(5, 5)
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("document.documentElement.dataset.skin || 'papel'"), antes, "tirou o mouse: volta ao tema escolhido")
    # escolher depois da prévia: a troca sai do tema atual (o círculo continua acontecendo)
    pg.hover("#md [data-look-preview=prancheta]")
    pg.wait_for_timeout(400)
    pg.evaluate("""(() => { window.__antes = []; const sv = document.startViewTransition.bind(document);
      document.startViewTransition = cb => { window.__antes.push(document.documentElement.dataset.skin || 'papel'); return sv(cb); }; })()""")
    pg.click("#md [data-look-skin=prancheta]")
    pg.wait_for_timeout(900)
    t.igual(pg.evaluate("window.__antes"), [antes], "a troca em círculo parte do tema de antes da prévia")
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "prancheta", "e termina no escolhido")
    pg.evaluate("store.set('skin', 'papel'); applySkin('papel'); showAppearance()")
    t.igual(pg.evaluate("store.get('skin', 'papel')"), antes, "a prévia não guarda nada")
    # toque: segurar o dedo (eventos de ponteiro do tipo toque)
    pg.evaluate("""(() => {
      const c = document.querySelector('#md [data-look-preview=dourado]');
      c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
    })()""")
    pg.wait_for_timeout(600)
    t.confere(pg.evaluate("document.documentElement.classList.contains('look-peek') && document.documentElement.dataset.skin === 'dourado'"),
              "segurando: a janela some e o jogo aparece com o tema")
    pg.evaluate("document.querySelector('#md [data-look-preview=dourado]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }))")
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("!document.documentElement.classList.contains('look-peek')"), "soltou: a janela volta")
    t.igual(pg.evaluate("document.documentElement.dataset.skin || 'papel'"), antes, "e o tema escolhido também")


def teste_tema_que_nasceu_escuro_e_sempre_escuro(t):
    """Neon, Terminal e Ano Novo ficam escuros mesmo no modo claro; os outros seguem o modo escolhido."""
    pg = t.pagina()
    pg.evaluate("store.set('theme', 'light'); applyTheme('light')")
    escuro = "getComputedStyle(document.documentElement).colorScheme"
    for tema in ("terminal", "neon", "anonovo"):
        pg.evaluate(f"setSkinColors('{tema}')")
        t.igual(pg.evaluate(escuro), "dark", f"{tema} sempre escuro")
    pg.evaluate("setSkinColors('prancheta')")
    t.igual(pg.evaluate(escuro), "light", "Prancheta segue o modo claro escolhido")


def teste_letras_de_tema_so_chegam_quando_usadas(t):
    """A abertura pede ao Google só as letras do dia a dia; as de temas e estilos chegam quando usados."""
    pg = t.pagina()
    pedidas = "[...document.querySelectorAll('link[href*=\"fonts.googleapis.com/css2\"]')].map(l => l.href).join(' ')"
    t.confere(not any(f in pg.evaluate(pedidas) for f in ("Caveat", "JetBrains", "Special")), "abertura sem as letras de tema")
    pg.evaluate("setSkinColors('terminal')")
    t.confere("JetBrains" in pg.evaluate(pedidas), "tema Terminal baixa a letra dele")
    pg.evaluate("applyAnim('maquina')")
    t.confere("Special" in pg.evaluate(pedidas), "estilo Máquina de escrever baixa a letra dele")


def teste_dourado_mais_leve_em_celular_simples(t):
    """Em aparelho com poucos núcleos, o Dourado põe menos folhas e feixes (continua liso)."""
    for nucleos, folhas in ((8, 22), (4, 10)):
        ctx = t.contexto()
        ctx.add_init_script(f"Object.defineProperty(navigator, 'hardwareConcurrency', {{ get: () => {nucleos} }}); Object.defineProperty(navigator, 'deviceMemory', {{ get: () => 8 }})")
        pg = t.pagina(ctx)
        pg.evaluate("setSkinColors('dourado'); setSkinDecor('dourado')")
        pg.wait_for_selector(".decor-dourado .leaf", state="attached")
        t.igual(pg.evaluate("document.querySelectorAll('.decor-dourado .leaf').length"), folhas, f"{nucleos} núcleos: {folhas} folhas")


DATAS_2027 = [
    ("2027-02-07", "carnaval-2027"), ("2027-03-27", "pascoa-2027"), ("2027-05-09", "maes-2027"),
    ("2027-06-12", "namorados-2027"), ("2027-06-24", "junina-2027"), ("2027-08-08", "pais-2027"),
    ("2027-09-07", "independencia-2027"), ("2027-10-12", "criancas-2027"), ("2027-12-25", "natal-2027"),
    ("2028-01-01", "anonovo-2028"),
]


def teste_temas_de_data_de_2027_ligam_no_dia_certo(t):
    """Cada data de 2027 liga o tema daquele ano para todos; fora das datas, nada. Natal 2026 não volta em 2027."""
    for dia, tema in DATAS_2027:
        pg = t.pagina(data=f"{dia}T10:00:00-03:00")
        t.igual(pg.evaluate("currentSkin()"), tema, f"{dia}: tema {tema}")
        pg.context.close()
    pg = t.pagina(data="2027-04-15T10:00:00-03:00")
    t.igual(pg.evaluate("seasonalSkin()"), None, "dia comum: sem tema de data")


def teste_temas_de_datas_futuras_ficam_escondidos(t):
    """Em Aparência só aparece o que a pessoa tem: o tema de data aparece no dia e, depois, só para quem ganhou."""
    pg = t.pagina(data="2026-12-18T10:00:00-03:00")
    pg.evaluate("closeModal(); showAppearance()")
    t.confere("Carnaval 2027" not in t.texto_modal(pg), "antes da data: escondido")
    pg = t.pagina(data="2027-02-07T10:00:00-03:00")
    pg.evaluate("closeModal(); showAppearance()")
    t.confere("Carnaval 2027" in t.texto_modal(pg), "no dia: aparece em Datas comemorativas")
    pg = t.pagina(data="2027-02-20T10:00:00-03:00")
    pg.evaluate("closeModal(); showAppearance()")
    t.confere("Carnaval 2027" not in t.texto_modal(pg), "depois, sem ter jogado: oculto")
    t.igual(pg.locator("#md .look.locked").count(), 0, "nenhum cartão trancado na lista")


def teste_tema_fim_da_6x1_liberado_para_todos(t):
    """O tema comemorativo da 5x2 vem liberado para todo mundo, em Datas comemorativas, com cenário e versão parada."""
    pg = t.pagina()
    pg.evaluate("closeModal(); showAppearance()")
    grupo = pg.evaluate("[...document.querySelectorAll('#md .look-group')].find(g => g.querySelector('[data-look-skin=\"fim-6x1\"]'))?.querySelector('h4').textContent")
    t.confere(grupo and grupo.startswith("Datas comemorativas"), f"aparece em Datas comemorativas ({grupo!r})")
    pg.click('#md [data-look-skin="fim-6x1"]')
    pg.wait_for_timeout(900)                       # a troca de tema abre num círculo
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "fim-6x1", "liga sem insígnia")
    pg.wait_for_selector(".decor-fim-6x1 .week", state="attached", timeout=8000)
    t.confere("16/12/2026" in pg.evaluate("document.querySelector('.decor-fim-6x1 .since').textContent"), "a data de início está no tema")
    pg.evaluate("a11y.motion = true; applyAccessibility(); setSkinDecor('fim-6x1', true)")
    pg.wait_for_selector(".decor-fim-6x1 .week", state="attached", timeout=8000)
    rodando = pg.evaluate("[...document.querySelectorAll('.decor-fim-6x1 *')].filter(e => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).animationPlayState === 'running').length")
    t.igual(rodando, 0, "parado com Reduzir animações")
    t.igual(t.erros, [], "sem erros")


def teste_temas_de_data_tem_cenario_e_versao_parada(t):
    """Os 10 temas de 2027: o cenário baixa, monta e, com Reduzir animações, para (sem nada girando)."""
    pg = t.pagina()
    for _, tema in DATAS_2027:
        for parado in (False, True):
            pg.evaluate(f"a11y.motion = {str(parado).lower()}; applyAccessibility(); setSkinColors('{tema}'); setSkinDecor('{tema}', true)")
            pg.wait_for_selector(f".decor-{tema} > *", state="attached", timeout=8000)
            if parado:
                rodando = pg.evaluate(f"[...document.querySelectorAll('.decor-{tema} *')].filter(e => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).animationPlayState === 'running').length")
                t.igual(rodando, 0, f"{tema} parado")
    t.igual(t.erros, [], "sem erros nos cenários")
