"""Menu de Aparência: temas, estilos de animação e sons não quebram o jogo; contraste de todos os temas."""
import json
import os
import re

RAIZ_APARENCIA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def teste_menu_troca_tema_animacao_e_som(t):
    pg = t.pagina()
    t.menu(pg, "Configurações")
    pg.click("[data-appearance]")
    pg.wait_for_timeout(300)
    pg.click("[data-look-themes]")
    pg.click("[data-look-skin=terminal]")
    pg.wait_for_timeout(900)
    pg.click("#md [data-panel-back]")                 # "‹ Aparência" no cabeçalho do painel de temas
    pg.click("[data-look-anim=maquina]")
    t.confere(pg.evaluate("soundOn"), "som vem ligado por padrão")
    pg.click("[data-look-sound]")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("[document.documentElement.dataset.skin, document.documentElement.dataset.anim, soundOn, localStorage.length > 0]"),
            ["terminal", "maquina", False, True], "escolhas aplicadas (som desligado no toque)")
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
    pg.evaluate("closeModal(); store.set('looks', ['prancheta', 'dourado']); showThemes()")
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
    pg.evaluate("store.set('skin', 'papel'); applySkin('papel'); showThemes()")
    t.igual(pg.evaluate("store.get('skin', 'papel')"), antes, "a prévia não guarda nada")
    # toque: segurar o dedo (eventos de ponteiro do tipo toque)
    pg.mouse.move(5, 5)          # quem toca não tem mouse parado em cima de um cartão
    pg.wait_for_timeout(300)
    # no meio do toque, o navegador pode avisar que o mouse parado passou ou saiu de um cartão
    pg.evaluate("""(() => {
      const c = document.querySelector('#md [data-look-preview=dourado]');
      const avisar = (nome, pointerType) => c.dispatchEvent(new PointerEvent(nome, { bubbles: true, pointerType }));
      avisar('pointerdown', 'touch');
      avisar('pointerover', 'mouse');
      avisar('pointerout', 'mouse');
    })()""")
    pg.wait_for_timeout(600)
    t.confere(pg.evaluate("document.documentElement.classList.contains('look-peek') && document.documentElement.dataset.skin === 'dourado'"),
              "segurando: a janela some e o jogo aparece com o tema")
    pg.evaluate("document.querySelector('#md [data-look-preview=dourado]').dispatchEvent(new PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' }))")
    t.confere(pg.evaluate("document.documentElement.classList.contains('look-peek')"), "o mouse parado não interrompe quem segura")
    pg.evaluate("document.querySelector('#md [data-look-preview=dourado]').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }))")
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("!document.documentElement.classList.contains('look-peek')"), "soltou: a janela volta")
    t.igual(pg.evaluate("document.documentElement.dataset.skin || 'papel'"), antes, "e o tema escolhido também")


def teste_tema_que_nasceu_escuro_e_sempre_escuro(t):
    """Neon, Terminal, Ano Novo, Megacidade e Distopia ficam escuros mesmo no modo claro; os outros seguem o modo escolhido."""
    pg = t.pagina()
    pg.evaluate("store.set('theme', 'light'); applyTheme('light')")
    escuro = "getComputedStyle(document.documentElement).colorScheme"
    for tema in ("terminal", "neon", "anonovo", "megacidade", "distopia", "cassino"):
        pg.evaluate(f"setSkinColors('{tema}')")
        t.igual(pg.evaluate(escuro), "dark", f"{tema} sempre escuro")
    pg.evaluate("setSkinColors('prancheta')")
    t.igual(pg.evaluate(escuro), "light", "Prancheta segue o modo claro escolhido")


def teste_letras_de_tema_so_chegam_quando_usadas(t):
    """As letras do dia a dia vêm do próprio site; as de temas e estilos chegam do Google só quando usadas."""
    pg = t.pagina()
    pedidas = "[...document.querySelectorAll('link[href*=\"fonts.googleapis.com/css2\"]')].map(l => l.href).join(' ')"
    t.igual(pg.evaluate(pedidas), "", "a abertura não pede nada ao Google Fonts")
    proprias = pg.evaluate("Promise.all(['400 16px Inter', '700 16px Lexend', '700 16px Fraunces'].map(f => document.fonts.load(f)))"
                           ".then(l => l.map(f => f.length && f[0].status))")
    t.igual(proprias, ["loaded"] * 3, "Inter, Lexend e Fraunces carregam do próprio site")
    pre = pg.evaluate("[...document.querySelectorAll('link[rel=preload][as=font]')].map(l => l.getAttribute('href'))")
    t.igual(pre, ["fontes/lexend.woff2"], "só a Lexend pré-carregada (a Inter tem a substituta acertada e não disputa o primeiro desenho)")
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


def teste_aviso_com_botao_e_acessivel(t):
    """O aviso com "Desfazer" é lido pelo leitor de tela, tem botão de verdade (alvo de 32 px, foco visível,
    Enter aciona sem enviar o palpite), não tira o foco sozinho, fica mais tempo e espera quem está nele."""
    pg = t.pagina()
    pg.evaluate("closeModal(); newGame('classic')")
    pg.keyboard.type("SEPIA")
    botao = "#toasts .toast-action button"
    pg.wait_for_selector(botao)
    pg.wait_for_timeout(200)
    t.confere("Tema Sépia ativado. Botão Desfazer disponível" in pg.inner_text("#sr"), "lido pelo leitor de tela")
    t.igual(pg.get_attribute("#sr", "aria-live"), "polite", "por uma região viva")
    t.igual(pg.get_attribute(botao, "type"), "button", "botão de verdade")
    t.confere(pg.evaluate(f"document.querySelector('{botao}').getBoundingClientRect().height") >= 31.5, "alvo de toque")
    t.confere(pg.evaluate("!document.activeElement.closest('#toasts')"), "o aviso não rouba o foco")
    t.confere(pg.evaluate("document.querySelector('.toast-action').getBoundingClientRect().height") <= 48, "texto e botão numa linha só")
    pg.focus(botao)
    pg.keyboard.press("Shift+Tab")
    pg.keyboard.press("Tab")
    t.confere(pg.evaluate("document.activeElement.textContent === 'Desfazer'"), "alcançável pelo teclado")
    t.confere(pg.evaluate("getComputedStyle(document.activeElement).outlineStyle !== 'none'"), "foco visível")
    t.esperar_relogio(pg, 6600)
    t.confere(pg.is_visible(botao), "com o foco nele, o aviso não some")
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("document.documentElement.dataset.skin || 'papel'"), "papel", "Enter desfaz")
    t.igual(pg.evaluate("game.g.length"), 0, "sem enviar palpite")
    t.confere(not pg.query_selector(botao), "o aviso sai depois de desfazer")
    pg.keyboard.type("SEPIA")
    pg.wait_for_selector(botao)
    t.esperar_relogio(pg, 3500)
    t.confere(pg.is_visible(botao), "fica mais que um aviso comum")
    pg.wait_for_selector(botao, state="detached", timeout=6000)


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
    pg.evaluate("closeModal(); showThemes()")
    t.confere("Carnaval 2027" not in t.texto_modal(pg), "antes da data: escondido")
    pg = t.pagina(data="2027-02-07T10:00:00-03:00")
    pg.evaluate("closeModal(); showThemes()")
    t.confere("Carnaval 2027" in t.texto_modal(pg), "no dia: aparece em Datas comemorativas")
    pg = t.pagina(data="2027-02-20T10:00:00-03:00")
    pg.evaluate("closeModal(); showThemes()")
    t.confere("Carnaval 2027" not in t.texto_modal(pg), "depois, sem ter jogado: oculto")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md .look.locked')].map(c => c.dataset.lookLocked)"), ["dourado"],
            "trancado, só o tema de apoiador")


def teste_tema_fim_da_6x1_liberado_para_todos(t):
    """O tema comemorativo da 5x2 vem liberado para todo mundo, em Datas comemorativas, com cenário e versão parada."""
    pg = t.pagina()
    pg.evaluate("closeModal(); showThemes()")
    grupo = pg.evaluate("[...document.querySelectorAll('#md .pn-sec')].find(g => g.querySelector('[data-look-skin=\"fim-6x1\"]'))?.querySelector('.pn-rotulo').textContent")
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


def teste_temas_tem_casas_proprias_e_as_cores_do_palpite(t):
    """Cada tema de data, o Dourado e a Realeza desenham as casas do seu jeito, sem mexer nas cores do palpite."""
    pg = t.pagina(t.contexto(largura=390, altura=844))
    pg.evaluate("closeModal(); setMode('classic'); game.ans = WORD_SOURCES.classic.items.find(x => x.n === 'CARTA')")
    for palavra in ("CARRO", "TARDE"):
        pg.keyboard.type(palavra)
        pg.keyboard.press("Enter")
        pg.wait_for_timeout(2300)
    pg.keyboard.type("LE")
    vistos = {}
    for tema in [tema for _, tema in DATAS_2027] + ["dourado", "realeza"]:
        pg.evaluate(f"setSkinColors('{tema}'); setSkinDecor('{tema}', true)")
        pg.wait_for_selector(f".decor-{tema} > *", state="attached", timeout=8000)
        pg.wait_for_timeout(350)
        r = pg.evaluate("""(() => { const cor = v => { const d = document.createElement('i'); d.style.color = `var(${v})`; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; };
          const casas = ['.c', '.p', '.a'].map(q => getComputedStyle(document.querySelector('#board .tile' + q)));
          const vazia = getComputedStyle([...document.querySelectorAll('#board .row:not(.used) .tile')].at(-1));
          return { cores: casas.map((c, i) => c.backgroundColor === cor(['--ok', '--mid', '--no'][i])),
            desenho: [casas[0], vazia].map(c => c.borderRadius + c.backgroundImage + c.clipPath + c.boxShadow).join('|') }; })()""")
        t.igual(r["cores"], [True] * 3, f"{tema}: certa, em outra posição e ausente com a cor do tema")
        t.confere(r["desenho"] not in vistos, f"{tema}: igual a {vistos.get(r['desenho'])}")
        vistos[r["desenho"]] = tema
    t.igual(t.erros, [], "sem erros")


def teste_cada_festa_e_unica(t):
    """Cada tema de festa tem teclas, carimbo e comemoração que nenhum outro tem; com Reduzir animações, nada voa."""
    pg = t.pagina(t.contexto(largura=390, altura=844))
    pg.evaluate("closeModal(); setMode('classic')")
    pg.evaluate("store.set('looks', SKINS.map(s => s.id))")
    festas = pg.evaluate("SKINS.filter(s => s.event).map(s => s.id)")
    t.confere(len(festas) >= 13, f"todas as festas ({len(festas)})")
    vistos = {}
    for tema in festas:
        pg.evaluate(f"a11y.motion = false; chooseLook('{tema}'); applySkin('{tema}')")   # escolha guardada: nada volta ao tema padrão
        pg.wait_for_function(f"THEME_FX['{tema}'] && shownThemeFx() === THEME_FX['{tema}']", timeout=8000)
        pg.wait_for_timeout(300)
        r = pg.evaluate("""(() => { const fx = shownThemeFx(), k = getComputedStyle(document.querySelector('#kb .k[data-k="Q"]'));
          fx.celebrate(document.querySelector('#board .row'));
          const voando = [...document.querySelectorAll('.festa-frente')].at(-1);
          const saida = { teclas: k.borderRadius + k.backgroundImage + k.boxShadow + k.outline, carimbo: fx.stamp(3, 6).html,
            pecas: [...new Set([...voando.children].map(i => i.innerHTML))].slice(0, 2).join(''), voando: voando.children.length,
            frases: new Set([1, 3, 5, 6].map(n => fx.stamp(n, 6).html)).size };
          document.querySelectorAll('.festa-frente').forEach(e => e.remove());
          a11y.motion = true; fx.celebrate(document.querySelector('#board .row'));
          saida.parado = document.querySelectorAll('.festa-frente').length; return saida; })()""")
        for parte in ("teclas", "carimbo", "pecas"):
            t.confere(r[parte] and (parte, r[parte]) not in vistos, f"{tema}: {parte} igual a {vistos.get((parte, r[parte]))}")
            vistos[(parte, r[parte])] = tema
        t.confere(r["voando"] > 10 and r["frases"] == 4, f"{tema}: comemora ({r['voando']} peças) e tem quatro frases")
        t.igual(r["parado"], 0, f"{tema}: com Reduzir animações, nada voa")
    t.igual(t.erros, [], "sem erros")


def teste_terminal_dicas_sem_encostar(t):
    """No celular, a letra larga do Terminal não faz "Eliminar" encostar em "Nova partida"."""
    for largura in (360, 390, 430):
        pg = t.pagina(t.contexto(largura=largura, altura=844))
        pg.evaluate("closeModal(); setMode('classic'); setSkinColors('terminal'); setSkinDecor('terminal', true)")
        pg.wait_for_selector(".coderain", state="attached", timeout=8000)
        pg.wait_for_timeout(500)
        folga = pg.evaluate("(() => { const r = q => document.querySelector(q).getBoundingClientRect(); return r('.hints .nova-link').left - r('#hElim').right; })()")
        t.confere(folga >= 4, f"{largura}px: folga de {folga:.0f}px")


def teste_tema_secreto_por_descobrir_e_so_interrogacao(t):
    """Em Temas, o secreto que falta é um "???" sem nome nem cor, e tocar leva aos enigmas das conquistas."""
    pg = t.pagina()
    pg.evaluate("closeModal(); secrets.unlocked.push('neon'); store.set('secrets', secrets); showThemes()")
    faltam = pg.evaluate("SKINS.filter(s => s.secret && !lookAvailable(s.id)).map(s => s.name)")
    t.igual(pg.locator("#md .misterio").count(), len(faltam), "um cartão por tema secreto que falta")
    html = pg.inner_html("#md")
    t.igual([n for n in faltam if n in html], [], "nenhum nome escapa")
    t.confere("Neon" in t.texto_modal(pg), "o descoberto aparece com o nome")
    pg.locator("#md .misterio").first.click()
    t.confere("???" in t.texto_modal(pg) and pg.query_selector("#md [data-painel='estatisticas-conquistas']") is not None, "leva às conquistas")


def teste_tema_de_apoiador_trancado_leva_ao_apoio(t):
    """Quem não tem o Dourado vê o tema trancado: dá para ver como fica e tocar leva ao apoio."""
    pg = t.pagina()
    pg.evaluate("closeModal(); showAppearance()")
    pg.click("#md [data-look-themes]")
    pg.click("#md [data-look-locked=dourado]")
    texto = t.texto_modal(pg)
    t.confere("Dourado" in texto and "apoia o Letrada" in texto, f"explica como ganhar: {texto!r}")
    t.igual(pg.evaluate("document.documentElement.dataset.skin || 'papel'"), "papel", "tocar não troca o tema")
    pg.click("#md [data-look-peek]")
    pg.wait_for_timeout(300)
    t.confere(pg.evaluate("document.documentElement.classList.contains('look-peek') && document.documentElement.dataset.skin === 'dourado'"),
              "Ver como fica mostra a tela com o tema")
    pg.wait_for_timeout(3600)
    t.igual(pg.evaluate("document.documentElement.dataset.skin || 'papel'"), "papel", "depois volta ao tema da pessoa")
    t.igual(pg.evaluate("store.get('skin', 'papel')"), "papel", "nada foi guardado")
    pg.click("#md [data-look-donate]")
    t.confere("Apoie o Letrada" in t.texto_modal(pg), "Quero apoiar abre a janela de apoio")


def teste_aparencia_e_temas_no_padrao_dos_paineis(t):
    """Aparência, Temas e o tema de apoiador são painéis: a prévia fica fixa no cabeçalho enquanto a lista
    rola, os grupos de temas são seções e o "‹ Voltar" de cada um leva ao painel de antes."""
    pg = t.pagina(largura=360, altura=640)
    pg.evaluate("closeModal(); showAppearance()")
    t.confere(pg.locator("#md [data-painel=aparencia] .pn-topo #demo").count() == 1, "prévia no cabeçalho fixo da Aparência")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md [data-look-sound], #md [data-look-turn]')].map(b => b.getAttribute('role'))"),
            ["switch", "switch"], "sons e online são interruptores")
    pg.click("#md [data-look-themes]")
    t.confere(pg.locator("#md [data-painel=temas] .pn-topo #demo").count() == 1, "prévia no cabeçalho fixo dos Temas")
    grupos = pg.evaluate("[...document.querySelectorAll('#md .pn-sec')].map(s => s.id)")
    t.confere("pn-basicos" in grupos and "pn-apoiadores" in grupos, f"grupos de temas viram seções: {grupos}")
    pg.evaluate("const a = document.querySelector('#md .pn-corpo'); a.scrollTop = a.scrollHeight")
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("(() => { const d = document.querySelector('#demo').getBoundingClientRect(); return d.top >= 0 && d.bottom <= innerHeight; })()"),
              "rolando a lista, a prévia continua à vista")
    pg.click("#md [data-look-locked=dourado]")
    t.confere(pg.query_selector("#md [data-painel=tema-apoio]") is not None, "o tema trancado abre um painel")
    pg.click("#md [data-panel-back]")
    t.confere(pg.query_selector("#md [data-painel=temas]") is not None, "‹ Temas volta aos temas")
    pg.click("#md [data-panel-back]")
    t.confere(pg.query_selector("#md [data-painel=aparencia]") is not None, "‹ Aparência volta à Aparência")
    pg.click("#md [data-panel-back]")
    t.confere(pg.query_selector("#md [data-painel=config]") is not None, "‹ Configurações volta às Configurações")
    t.igual(t.erros, [], "sem erros")


def teste_janela_de_apoio_cabe_na_tela(t):
    """A janela de apoio é um painel: o aviso da insígnia fica à vista e tudo (QR Code, copia e cola e
    chave) cabe sem rolar, até em celular pequeno, e o texto diz que "sem anúncios" é para sempre (sem_anuncios é
    permanente na conta, no servidor)."""
    for largura, altura in ((360, 640), (390, 844), (1280, 720), (1366, 768)):
        pg = t.pagina(t.contexto(largura=largura, altura=altura))
        pg.evaluate("closeModal(); showDonation()")
        pg.wait_for_timeout(500)
        medidas = pg.evaluate("""(() => { const c = document.querySelector('#md .pn-corpo'), b = document.querySelector('.pixbadge').getBoundingClientRect();
          const k = document.querySelector('#md .pixkey').getBoundingClientRect();
          return {painel: !!document.querySelector('#md [data-painel=apoio]'), rola: c.scrollHeight > c.clientHeight + 1,
                  aviso: b.bottom <= innerHeight, chave: k.bottom <= c.getBoundingClientRect().bottom}; })()""")
        t.igual(medidas, {"painel": True, "rola": False, "aviso": True, "chave": True}, f"cabe na tela {largura}x{altura}")
    texto = t.texto_modal(pg)
    t.confere("sem anúncios para sempre" in texto and "até 1 dia" in texto, f"\"sem anúncios para sempre\", liberado em até 1 dia: {texto[:200]!r}")


# folga entre o fim do conteúdo e o fim da área do painel (sem contar o padding de baixo)
FOLGA_DO_PAINEL = """(() => { const c = document.querySelector('#md .pn-corpo');
  const fim = Math.max(...[...c.children].filter(e => e.getClientRects().length)
    .map(e => e.getBoundingClientRect().bottom + parseFloat(getComputedStyle(e).marginBottom)));
  return Math.round(c.getBoundingClientRect().bottom - parseFloat(getComputedStyle(c).paddingBottom) - fim); })()"""


def teste_janela_de_apoio_tem_folga_com_outras_letras(t):
    """Em 360x640 a janela de apoio não fica no limite: sobra folga (16 px) com as letras do jogo e ela
    continua sem rolar com letra maior (fonte do sistema), com e sem conta e no Terminal (letra mais larga)."""
    casos = (("letra do jogo", "", "", 16), ("letra 17 px", "html { font-size: 17px !important }", "", 0),
             ("com conta", "", "profile = {nome: 'Myusei', codigo: 'ABC123'};", 16),
             ("Terminal com conta", "", "profile = {nome: 'Myusei', codigo: 'ABC123'}; setSkinColors('terminal'); document.documentElement.dataset.skin = 'terminal';", 16))
    for nome, css, antes, minimo in casos:
        ctx = t.contexto(largura=360, altura=640)
        if css:
            ctx.add_init_script(f"document.addEventListener('DOMContentLoaded', () => {{ const s = document.createElement('style'); s.textContent = {css!r}; document.head.append(s); }})")
        pg = t.pagina(ctx)
        pg.evaluate(f"closeModal(); {antes} showDonation()")
        pg.wait_for_function("document.fonts.status === 'loaded' && !!document.querySelector('#pixQr svg')", timeout=8000)
        rola = pg.evaluate("(() => { const c = document.querySelector('#md .pn-corpo'); return c.scrollHeight > c.clientHeight + 1; })()")
        folga = pg.evaluate(FOLGA_DO_PAINEL)
        t.confere(not rola and folga >= minimo, f"{nome}: sem rolar e com folga de {minimo} px (folga {folga} px)")
        escolha = pg.evaluate("[...document.querySelectorAll('#md .pix-choice button')].every(b => b.scrollWidth <= b.clientWidth + 1)")
        t.confere(escolha, f"{nome}: o preço cabe no botão da escolha do valor")


def teste_coracao_de_apoio_aparece_no_topo_do_celular(t):
    """O botão de apoio fica no topo também no celular, sem o nome encostar nos ícones (em qualquer tema)."""
    for largura in (320, 360, 390, 412):
        pg = t.pagina(t.contexto(largura=largura))
        pg.evaluate("closeModal()")
        for tema in ("papel", "terminal", "prancheta"):
            pg.evaluate(f"setSkinColors('{tema}'); document.documentElement.dataset.skin = '{tema}'")
            medidas = pg.evaluate("""(() => { const bar = document.querySelector('.topbar').getBoundingClientRect();
              const nome = document.querySelector('.brand').getBoundingClientRect();
              const icones = [...document.querySelectorAll('.topbar .ib')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect());
              return {coracao: !!document.querySelector('#bSupport').offsetParent, folga: icones[0].left - nome.right >= 2,
                      cabe: icones[icones.length - 1].right <= bar.right + 0.5}; })()""")
            t.igual(medidas, {"coracao": True, "folga": True, "cabe": True}, f"topo em {largura}px com o tema {tema}")


def teste_prancheta_continua_viva_e_para_quando_pedido(t):
    """A Prancheta segue animada depois de desenhar (régua T, encaixes, compasso, lápis); parada, nada se mexe."""
    pg = t.pagina(t.contexto(largura=1280, altura=720))
    pg.evaluate("closeModal(); setSkinColors('prancheta'); setSkinDecor('prancheta', true)")
    pg.wait_for_selector(".decor-prancheta .tsquare", state="attached", timeout=8000)
    vivas = pg.evaluate("""[...document.querySelectorAll('.decor-prancheta *')].filter(e => getComputedStyle(e).animationIterationCount.includes('infinite'))
      .map(e => (e.className.baseVal ?? e.className).split(' ')[0])""")
    for parte in ("tsquare", "mark", "arm", "setsq", "pencil", "scan"):
        t.confere(parte in vivas, f"{parte} deveria ficar animado ({vivas})")
    pg.evaluate("a11y.motion = true; applyAccessibility(); setSkinDecor('prancheta', true)")
    pg.wait_for_selector(".decor-prancheta .tsquare", state="attached", timeout=8000)
    rodando = pg.evaluate("[...document.querySelectorAll('.decor-prancheta *')].filter(e => getComputedStyle(e).animationName !== 'none').length")
    t.igual(rodando, 0, "parada, nada se mexe")


def teste_prancheta_assina_escreve_a_lapis_e_carimba_aprovado(t):
    """Só da Prancheta: nota com o apelido e legenda com o ID, letras a lápis no palpite e carimbo de projeto aprovado."""
    pg = t.pagina(t.contexto(largura=1440, altura=900))
    pg.evaluate("closeModal(); profile = {nome: 'Myusei', codigo: 'ABC123'}; store.set('looks', ['prancheta']); store.set('skin', 'prancheta'); applySkin('prancheta')")
    pg.wait_for_selector(".decor-prancheta .titleblock [data-tb-who]", state="attached", timeout=8000)
    pg.wait_for_function("document.querySelector('.decor-prancheta [data-tb-who]').textContent === '#ABC123'", timeout=8000)
    t.confere("Myusei" in pg.inner_text(".decor-prancheta .note.thanks"), "a nota agradece pelo apelido")
    pg.keyboard.type("CA")
    pg.wait_for_timeout(300)
    fonte = pg.evaluate("getComputedStyle(document.querySelector('#board .row.edit .tile.f')).fontFamily")
    t.confere("Caveat" in fonte, f"o palpite em andamento sai a lápis ({fonte})")
    pg.keyboard.press("Backspace")
    pg.keyboard.press("Backspace")
    t.palpitar(pg, t.resposta(pg), esperar=0)
    pg.wait_for_selector(".stamp", state="attached", timeout=5000)
    texto = pg.evaluate("document.querySelector('.stamp').textContent")
    t.confere("APROVADO" in texto and "Rev. 1" in texto, f"carimbo de projeto aprovado: {texto!r}")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('#board .tile.c')).fontFamily").find("Caveat") < 0,
              "depois de enviar, vira tinta")


def teste_neon_tem_cenario_tambem_no_celular(t):
    """No celular o Neon não fica só no fundo roxo: tubos nas laterais, chuva e luzes; parado, sem chuva e sem movimento."""
    pg = t.pagina(t.contexto(largura=390, altura=844))
    pg.evaluate("closeModal(); setSkinColors('neon'); setSkinDecor('neon', true)")
    pg.wait_for_selector(".decor-neon .drop", state="attached", timeout=8000)
    visiveis = pg.evaluate("""['.tube.rail.left', '.tube.rail.right', '.glow', '.drop'].filter(sel => {
      const e = document.querySelector('.decor-neon ' + sel); return e && getComputedStyle(e).display !== 'none'; })""")
    t.igual(len(visiveis), 4, f"partes do cenário à vista no celular ({visiveis})")
    pg.evaluate("a11y.motion = true; applyAccessibility(); setSkinDecor('neon', true)")
    pg.wait_for_selector(".decor-neon .tube", state="attached", timeout=8000)
    rodando = pg.evaluate("[...document.querySelectorAll('.decor-neon *')].filter(e => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).display !== 'none').length")
    t.igual(rodando, 0, "parado, nada se mexe")


# Megacidade e Distopia (secretos): partes do cenário que aparecem no celular e a parte que se mexe (some parada)
SECRETOS_NOVOS = (
    ("megacidade", [".mc-far", ".mc-near", ".mc-rail", ".car", ".sign.blade"], ".mc-rain", [".sign.holo", ".mc-ticker"]),
    ("distopia", [".ds-wall", ".ds-cam", ".ds-dust .mote", ".ds-hazard.top", ".ds-siren", ".ds-scan"], ".ds-dust", [".ds-mon", ".ds-plate.id"]),
)
# (na Distopia, as peças presas por cima do jogo, .ds-hud, também são cenário: as câmeras ficam nelas)
ANIMANDO = """(tema) => [...document.querySelectorAll('.decor-' + tema + ' *, .ds-hud *')].filter(e => getComputedStyle(e).animationName !== 'none'
  && getComputedStyle(e).display !== 'none' && e.closest('[style*="display: none"]') === null).length"""


def teste_megacidade_e_distopia_com_cenario_no_celular_e_versao_parada(t):
    """Os dois temas secretos novos têm cenário no celular (não só a cor de fundo) e as placas grandes nas telas
    largas; com "Reduzir animações" tudo fica parado (sem chuva, sem poeira) e continua no lugar."""
    for tema, partes, movel, largas in SECRETOS_NOVOS:
        pg = t.pagina(t.contexto(largura=390, altura=844))
        # o tema fica guardado como escolhido: as aparências do painel chegam depois e reaplicam o tema
        # guardado (loadCustomLooks), o que antes trocava o cenário no meio do teste
        pg.evaluate(f"closeModal(); secrets.unlocked.push('{tema}'); store.set('skin', '{tema}'); setSkinColors('{tema}'); setSkinDecor('{tema}', true)")
        pg.wait_for_selector(f".decor-{tema} {partes[0]}", state="attached", timeout=8000)
        visiveis = pg.evaluate("""([tema, partes]) => partes.filter(sel => {
          const e = document.querySelector('.decor-' + tema + ' ' + sel) || document.querySelector('.ds-hud ' + sel);
          return e && getComputedStyle(e).display !== 'none'; })""", [tema, partes])
        t.igual(visiveis, partes, f"{tema}: partes do cenário à vista no celular")
        t.confere(pg.evaluate(ANIMANDO, tema) > 3, f"{tema}: o cenário se mexe")
        t.confere(pg.evaluate("getComputedStyle(document.documentElement).colorScheme") == "dark", f"{tema}: escuro")
        pg.set_viewport_size({"width": 1366, "height": 768})
        pg.wait_for_timeout(100)
        t.confere(pg.evaluate("""([tema, sels]) => sels.every(sel => getComputedStyle(document.querySelector('.decor-' + tema + ' ' + sel)).display !== 'none')""",
                              [tema, largas]), f"{tema}: placas grandes nas telas largas")
        pg.set_viewport_size({"width": 390, "height": 844})
        pg.evaluate(f"a11y.motion = true; applyAccessibility(); setSkinDecor('{tema}', true)")
        pg.wait_for_selector(f".decor-{tema}:not(.decor-out) {partes[0]}", state="attached", timeout=8000)
        pg.wait_for_timeout(700)
        t.igual(pg.evaluate(ANIMANDO, tema), 0, f"{tema}: parado, nada se mexe")
        t.confere(pg.evaluate(f"getComputedStyle(document.querySelector('.decor-{tema}:not(.decor-out) {movel}')).display") == "none",
                  f"{tema}: parado, sem {movel}")
        t.confere(pg.evaluate(f"getComputedStyle(document.querySelector('.decor-{tema}:not(.decor-out) {partes[1]}, .ds-hud {partes[1]}')).display") != "none",
                  f"{tema}: parado, o cenário continua bonito no lugar")


MEGA_VISIVEL = """(sel) => { const e = document.querySelector('.decor-megacidade:not(.decor-out) ' + sel);
  return !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }"""


def teste_megacidade_clima_alterna_trem_passa_e_letreiro(t):
    """Megacidade: o tempo alterna entre chuva e tempo seco com vapor (fases de 90 a 120 s, a primeira
    sorteada), o trem elevado passa de vez em quando, o letreiro é o do hotel cápsula e, parada, a
    cidade fica no tempo seco com o trem parado no trilho, sem nada se mexendo nem trocando."""
    ctx = t.contexto(largura=390, altura=844, data=False, rapido=False)
    ctx.clock.install()
    pg = t.pagina(ctx)
    clima = "document.querySelector('.decor-megacidade:not(.decor-out)').dataset.clima"
    abrir = "closeModal(); setSkinColors('megacidade'); setSkinDecor('megacidade', true)"
    # a primeira fase é sorteada: as duas podem abrir a partida
    for sorteio, esperado in ((0.1, "chuva"), (0.9, "seco")):
        pg.evaluate(f"Math.random = () => {sorteio}; {abrir}")
        pg.wait_for_function("shownThemeFx() === THEME_FX.megacidade && !document.querySelector('.decor-out')", timeout=8000)
        t.igual(pg.evaluate(clima), esperado, f"sorteio {sorteio}: abre com {esperado}")
    pg.evaluate("Math.random = () => 0.3")       # daqui em diante, fases de 99 s e trem a cada 31 s
    texto = pg.evaluate("document.querySelector('.decor-megacidade .sign.blade').textContent")
    t.igual(texto, "HOTELCÁPSULA", "letreiro do hotel cápsula")
    t.confere("PASTEL" not in pg.inner_text("body") and "PASTEL" not in texto, "nada do letreiro antigo")
    # seco: vapor à vista, sem chuva
    t.confere(pg.evaluate(MEGA_VISIVEL, ".mc-steam") and not pg.evaluate(MEGA_VISIVEL, ".mc-rain"), "seco: vapor, sem chuva")
    t.confere(pg.evaluate(MEGA_VISIVEL, ".mc-steam i.wall"), "seco: vapor à vista também no celular")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('.decor-megacidade .mc-rain .sheet')).transitionDuration") != "0s",
              "a troca é suave (transição de opacidade)")
    pg.clock.fast_forward(118500)                      # a 1ª fase (sorteio 0.9: 117 s) acabou: começa a chover
    t.igual(pg.evaluate(clima), "chuva", "depois da fase, a chuva volta")
    t.confere(pg.evaluate(MEGA_VISIVEL, ".mc-rain") and pg.evaluate(MEGA_VISIVEL, ".mc-steam"), "na troca, chuva e vapor juntos")
    pg.clock.fast_forward(7000)
    t.confere(pg.evaluate(MEGA_VISIVEL, ".mc-rain") and not pg.evaluate(MEGA_VISIVEL, ".mc-steam"), "chuva: sem vapor depois da troca")
    pg.clock.fast_forward(100000)
    t.igual(pg.evaluate(clima), "seco", "e depois seca de novo")
    # o trem: chamado de novo a cada 31 s (a passagem em si é do CSS, em tempo de verdade)
    trem = "document.querySelector('.decor-megacidade .mc-train')"
    chamado = f"{trem}.classList.contains('vai') || {trem}.classList.contains('volta')"
    t.confere(pg.evaluate(chamado), "o trem passou nesse tempo")
    pg.evaluate(f"{trem}.classList.remove('vai', 'volta')")
    pg.clock.fast_forward(31500)
    t.confere(pg.evaluate(chamado), "o próximo trem é chamado")
    t.confere(pg.evaluate(MEGA_VISIVEL, ".mc-train"), "o trem aparece")
    pg.wait_for_timeout(2500)
    t.confere(pg.evaluate(f"(() => {{ const r = {trem}.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth; }})()"),
              "o trem cruza a tela")
    # aba escondida: o tempo do clima para de contar
    pg.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))")
    t.confere(pg.evaluate("document.querySelector('.decor-megacidade').classList.contains('pausado')"), "aba escondida: cenário pausado")
    pg.clock.fast_forward(300000)
    t.igual(pg.evaluate(clima), "seco", "aba escondida: o clima não troca")
    pg.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'))")
    pg.clock.fast_forward(130000)
    t.igual(pg.evaluate(clima), "chuva", "aba de volta: o clima continua de onde parou")
    # parada: tempo seco, trem parado no trilho, nada troca com o tempo
    pg.evaluate("a11y.motion = true; applyAccessibility(); setSkinDecor('megacidade', true)")
    pg.wait_for_selector(".decor-megacidade:not(.decor-out) .mc-train", state="attached", timeout=8000)
    t.igual(pg.evaluate(clima), "seco", "parado: tempo seco")
    t.confere(not pg.evaluate(MEGA_VISIVEL, ".mc-rain") and not pg.evaluate(MEGA_VISIVEL, ".mc-steam"), "parado: sem chuva e sem vapor")
    t.confere(pg.evaluate(MEGA_VISIVEL, ".mc-train"), "parado: o trem fica no trilho, como parte do cenário")
    pg.clock.fast_forward(300000)
    t.igual(pg.evaluate(clima), "seco", "parado: o tempo não troca")
    t.igual(pg.evaluate(ANIMANDO, "megacidade"), 0, "parado: nada se mexe")


MEGA_PALAVRAS = (("DAVID", "lenta"), ("LUCY", "lua"), ("REBECCA", "faiscas"), ("REBECA", "faiscas"),
                 ("MAINE", "passos"), ("KIWI", "invasao"), ("FALCO", "disparada"), ("ADAM", "alerta"))
MEGA_LIGAR = "closeModal(); newGame('classic'); setSkinColors('megacidade'); setSkinDecor('megacidade', true)"
MEGA_EVENTO = """() => [...document.querySelectorAll('.mc-cena, .mc-frente')].map(e => e.className.match(/mc-ev-(\\w+)/)[1])"""


def mega_digitar(pg, palavra):
    pg.evaluate("setCurrentCells([]); game.pos = 0; typedLetters = ''; renderBoard()")
    pg.keyboard.type(palavra)


def teste_megacidade_eventos_por_palavra(t):
    """Megacidade: cada palavra chama o seu evento, sem gastar tentativa nem contar como segredo, o teclado
    segue livre, o evento acaba sozinho e o mesmo só se repete depois de 10 s. Com outro tema, nada."""
    ctx = t.contexto(largura=390, altura=844, data=False, rapido=False)
    ctx.clock.install()
    pg = t.pagina(ctx)
    pg.evaluate("closeModal(); newGame('classic'); setSkinColors('neon'); setSkinDecor('neon', true)")
    pg.wait_for_selector(".decor-neon", state="attached", timeout=8000)
    for palavra, _ in MEGA_PALAVRAS:
        mega_digitar(pg, palavra)
        t.igual(pg.evaluate(MEGA_EVENTO), [], f"outro tema: {palavra} não faz nada")
    mega_digitar(pg, "LUCY")
    t.igual(pg.evaluate("game.cur"), "LUCY", "outro tema: a linha fica como está")
    pg.evaluate(MEGA_LIGAR)
    pg.wait_for_function("shownThemeFx() === THEME_FX.megacidade && !document.querySelector('.decor-out')", timeout=8000)
    antes = pg.evaluate("[game.g.length, secrets.found.length]")
    for palavra, evento in MEGA_PALAVRAS:
        pg.clock.fast_forward(11000)
        mega_digitar(pg, palavra)
        t.igual(pg.evaluate(MEGA_EVENTO), [evento, evento], f"{palavra}: evento {evento}, atrás e na frente")
        t.confere(pg.evaluate("[...document.querySelectorAll('.mc-frente, .mc-frente *')].every(e => getComputedStyle(e).pointerEvents === 'none')"),
                  f"{palavra}: nada na frente pega toques")
        # a linha é limpa, a não ser que ainda possa virar um palpite comum (há palavra da lista igual)
        t.confere(pg.evaluate("!game.cur || canStartWord(game.cur)"), f"{palavra}: linha limpa ou palpite comum")
        if palavra in ("LUCY", "KIWI"):
            t.igual(pg.evaluate("game.cur"), "", f"{palavra}: a linha é limpa")
        pg.evaluate("setCurrentCells([]); game.pos = 0; renderBoard()")
        pg.locator("#kb button", has_text=re.compile("^A$")).click()
        t.igual(pg.evaluate("game.cur"), "A", f"{palavra}: o teclado continua funcionando")
        pg.clock.fast_forward(6500)
        t.igual(pg.evaluate(MEGA_EVENTO), [], f"{palavra}: o evento acaba sozinho")
    t.igual(pg.evaluate("[game.g.length, secrets.found.length]"), antes, "sem tentativa gasta nem segredo contado")
    # intervalo mínimo
    pg.clock.fast_forward(11000)
    mega_digitar(pg, "ADAM")
    pg.clock.fast_forward(7000)
    mega_digitar(pg, "ADAM")
    t.igual(pg.evaluate(MEGA_EVENTO), [], "antes de 10 s o mesmo evento não repete")
    pg.clock.fast_forward(4000)
    mega_digitar(pg, "ADAM")
    t.igual(pg.evaluate(MEGA_EVENTO), ["alerta", "alerta"], "depois de 10 s repete")
    # no meio de outra palavra não dispara
    pg.clock.fast_forward(11000)
    mega_digitar(pg, "MADAM")
    t.igual((pg.evaluate(MEGA_EVENTO), pg.evaluate("game.cur")), ([], "MADAM"), "no meio de uma palavra, nada")


def teste_megacidade_eventos_parados(t):
    """Com "Reduzir animações", cada evento é só cor, luz e peças paradas: nada se anima nem treme."""
    pg = t.pagina(t.contexto(largura=390, altura=844, rapido=False))
    pg.evaluate("a11y.motion = true; applyAccessibility(); " + MEGA_LIGAR)
    pg.wait_for_function("shownThemeFx() === THEME_FX.megacidade && !document.querySelector('.decor-out')", timeout=8000)
    for palavra, evento in MEGA_PALAVRAS:
        if palavra == "REBECA":
            continue                                # mesmo evento de REBECCA, ainda no intervalo
        mega_digitar(pg, palavra)
        t.igual(pg.evaluate(MEGA_EVENTO), [evento, evento], f"parado: {palavra} mostra o evento")
        animando = pg.evaluate("""document.getAnimations().filter(a => { const e = a.effect.target;
          return e && e.closest('.decor-megacidade, .mc-frente, #kb') && a.playState === 'running'; }).length""")
        t.igual(animando, 0, f"parado: {palavra} sem nada se mexendo")


def teste_megacidade_foguete_no_fim_da_partida(t):
    """Megacidade: ao fim da partida (vitória ou derrota) um foguete sobe atrás dos prédios até a lua, uma vez
    por partida; a aba escondida o pausa, parado ele só aparece perto da lua, e com outro tema não há foguete."""
    voo = ".decor-megacidade .mc-voo .mc-foguete"
    quantos = f"document.querySelectorAll('{voo}').length"
    estados = "document.querySelector('.mc-voo').getAnimations({ subtree: true }).map(a => a.playState)"
    esconder = ("h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); "
                "document.dispatchEvent(new Event('visibilitychange')); }")
    for largura, altura, vence, parado in ((390, 844, True, False), (1366, 768, False, False), (390, 844, False, True)):
        caso = f"{largura}px, {'vitória' if vence else 'derrota'}{', parado' if parado else ''}"
        pg = t.pagina(t.contexto(largura=largura, altura=altura, rapido=False))
        if parado:
            pg.evaluate("a11y.motion = true; applyAccessibility()")
        pg.evaluate(MEGA_LIGAR)
        pg.wait_for_function("shownThemeFx() === THEME_FX.megacidade && !document.querySelector('.decor-out')", timeout=8000)
        for palavra in [t.resposta(pg)] if vence else [None] * 6:
            t.palpitar(pg, palavra or t.outra_palavra(pg))
        pg.wait_for_selector(voo, state="attached", timeout=8000)
        t.igual(pg.evaluate(quantos), 1, f"{caso}: um foguete")
        t.confere(pg.evaluate("!!(document.querySelector('.mc-voo').compareDocumentPosition(document.querySelector('.mc-far')) & 4)"),
                  f"{caso}: atrás dos prédios")
        t.confere(pg.evaluate(MEGA_VISIVEL, ".mc-moon"), f"{caso}: a lua à vista")
        if parado:
            t.igual(pg.evaluate(estados), [], f"{caso}: sem subida")
            t.confere(pg.evaluate("!!document.querySelector('.mc-voo .mc-traco polyline')"), f"{caso}: rastro como traço de luz")
        else:
            pg.evaluate(esconder, True)
            t.confere("running" not in pg.evaluate(estados), f"{caso}: aba escondida, o voo para")
            pg.evaluate(esconder, False)
            t.confere("running" in pg.evaluate(estados), f"{caso}: aba de volta, o voo segue")
        pg.wait_for_selector(voo, state="detached", timeout=12000)
        t.igual(pg.evaluate("document.querySelector('.mc-moon').classList.contains('mc-alvo')"), False,
                f"{caso}: a lua do voo sai junto")
        pg.wait_for_function("isModalOpen()", timeout=8000)
        pg.evaluate("closeModal(); showGameEnd(); themeMoment(game.won ? 'vitoria' : 'derrota')")
        pg.wait_for_timeout(2600)
        t.igual(pg.evaluate(quantos), 0, f"{caso}: reabrir a janela do fim não repete")
    pg = t.pagina()
    pg.evaluate("closeModal(); newGame('classic'); setSkinColors('neon'); setSkinDecor('neon', true)")
    pg.wait_for_selector(".decor-neon", state="attached", timeout=8000)
    t.palpitar(pg, t.resposta(pg), esperar=0)
    pg.wait_for_function("isModalOpen()", timeout=8000)
    pg.wait_for_timeout(2600)
    t.igual(pg.evaluate("document.querySelectorAll('.mc-voo, .mc-foguete').length"), 0, "outro tema: sem foguete")


def teste_megacidade_e_distopia_baixados_so_quando_usados(t):
    """Cenário, carimbos e sons dos dois temas secretos ficam fora do pacote da abertura e só baixam quando o tema
    entra na tela (no pacote só as cores, o nome e a entrada em SKINS)."""
    pg = t.pagina()
    baixados = """[...document.querySelectorAll('link[href*="css/temas/"], script[src*="js/temas/"]')]
      .map(e => e.getAttribute('href') || e.getAttribute('src')).filter(u => /megacidade|distopia/.test(u)).sort()"""
    t.igual(pg.evaluate(baixados), [], "a abertura não baixa nada deles")
    t.confere(pg.evaluate("!THEME_FX.megacidade && !THEME_FX.distopia"), "efeitos ainda não carregados")
    pacote_js = open(os.path.join(RAIZ_APARENCIA, "pacote", "letrada.js"), encoding="utf-8").read()
    pacote_css = open(os.path.join(RAIZ_APARENCIA, "pacote", "letrada.css"), encoding="utf-8").read()
    for pedaco in ("MEGA_SOUNDS", "DIST_SOUNDS", "megaSkyline", "distDenied"):
        t.confere(pedaco not in pacote_js, f"{pedaco} fora do pacote JS")
    for pedaco in ("decor-megacidade", "decor-distopia", "stamp-ds", "mc-sweep"):
        t.confere(pedaco not in pacote_css, f"{pedaco} fora do pacote CSS")
    pg.evaluate("closeModal(); secrets.unlocked.push('megacidade'); store.set('skin', 'megacidade'); applySkin('megacidade')")
    pg.wait_for_function("!!THEME_FX.megacidade", timeout=8000)
    t.igual(pg.evaluate(baixados), ["css/temas/megacidade.css", "js/temas/megacidade.js"], "usou: baixa os dois arquivos dele")


def teste_sons_proprios_so_com_o_tema(t):
    """Megacidade e Distopia têm sons próprios (tecla, apagar, enviar, erro e acerto) que só tocam com o tema na
    tela e respeitam o interruptor de sons; com outro tema, nada deles toca."""
    pg = t.pagina()
    pg.evaluate("closeModal(); Promise.all([loadThemeFx('megacidade'), loadThemeFx('distopia')])")
    pg.wait_for_function("!!(THEME_FX.megacidade && THEME_FX.distopia)", timeout=8000)
    pg.evaluate("""window.__sons = []; ['megacidade', 'distopia'].forEach(id => { const fx = THEME_FX[id], orig = fx.sound;
      fx.sound = (kind, kit) => { window.__sons.push(id + ':' + kind); return orig.call(fx, kind, kit); }; })""")
    tipos = ["key", "erase", "enter", "error", "win"]
    tocar = f"window.__sons = []; {tipos!r}.forEach(k => playSound(k)); window.__sons"
    t.confere(pg.evaluate("soundOn"), "sons ligados por padrão")
    pg.evaluate("setSkinColors('neon'); setSkinDecor('neon', true)")
    t.igual(pg.evaluate(tocar), [], "com outro tema, nenhum som dos dois")
    for tema in ("megacidade", "distopia"):
        pg.evaluate(f"setSkinColors('{tema}'); setSkinDecor('{tema}', true)")
        pg.wait_for_function(f"shownThemeFx() === THEME_FX['{tema}']", timeout=8000)
        t.igual(pg.evaluate(tocar), [f"{tema}:{k}" for k in tipos], f"{tema}: os cinco sons próprios")
        pg.evaluate("soundOn = false")
        t.igual(pg.evaluate(tocar), [], f"{tema}: som desligado, nada toca")
        pg.evaluate("soundOn = true")
    pg.evaluate("window.__sons = []; newGame('classic')")
    pg.keyboard.press("A")
    pg.keyboard.press("Backspace")
    t.igual(pg.evaluate("window.__sons"), ["distopia:key", "distopia:erase"], "digitar e apagar tocam os sons do tema")


def teste_megacidade_e_distopia_reagem_ao_erro_e_a_vitoria(t):
    """Megacidade: o palpite recusado perde o sinal e a vitória varre o tabuleiro com luz e mostra "Acesso
    liberado". Distopia: carimbo NEGADO no recusado e APROVADO na vitória (no lugar do carimbo comum)."""
    pg = t.pagina()
    for tema, erro, carimbo, texto in (("megacidade", "#board .row.mc-glitch", ".stamp.stamp-mc", "ACESSO LIBERADO"),
                                       ("distopia", ".ds-negado", ".stamp.stamp-ds", "APROVADO")):
        pg.evaluate(f"closeModal(); newGame('classic'); secrets.unlocked.push('{tema}'); store.set('skin', '{tema}'); setSkinColors('{tema}'); setSkinDecor('{tema}', true)")
        pg.wait_for_function(f"shownThemeFx() === THEME_FX['{tema}']", timeout=8000)
        pg.keyboard.type("QQQQQ")
        pg.keyboard.press("Enter")
        t.confere(pg.evaluate(f"!!document.querySelector('{erro}')"), f"{tema}: reage ao palpite recusado")
        pg.keyboard.press("Backspace")
        for _ in range(5):
            pg.keyboard.press("Backspace")
        t.palpitar(pg, t.resposta(pg), esperar=0)
        pg.wait_for_selector(carimbo, state="attached", timeout=6000)
        t.confere(texto in pg.evaluate(f"document.querySelector('{carimbo}').textContent"), f"{tema}: carimbo próprio da vitória")
        if tema == "megacidade":
            t.confere(pg.evaluate("!!document.querySelector('.mc-sweep')"), "megacidade: a luz varre o tabuleiro")
        pg.wait_for_function("isModalOpen()", timeout=8000)      # a janela do fim chega depois do carimbo
    # parado: sem defeito de sinal (a linha só fica vermelha, como sempre)
    pg.evaluate("closeModal(); a11y.motion = true; applyAccessibility(); newGame('classic'); setSkinColors('megacidade'); setSkinDecor('megacidade', true)")
    pg.wait_for_function("shownThemeFx() === THEME_FX.megacidade", timeout=8000)
    pg.keyboard.type("QQQQQ")
    pg.keyboard.press("Enter")
    t.confere(pg.evaluate("!document.querySelector('#board .row.mc-glitch')"), "parado: sem o defeito de sinal")


MEGA_ABRIR = ("closeModal(); newGame('classic'); secrets.unlocked.push('megacidade'); store.set('skin', 'megacidade'); "
              "setSkinColors('megacidade'); setSkinDecor('megacidade', true)")
MEGA_PRONTA = "shownThemeFx() === THEME_FX.megacidade && !document.querySelector('.decor-out')"
# caixas (left, top, right, bottom) das peças do jogo e das peças do cenário que não podem cobri-las
MEGA_CAIXAS = """() => { const cx = e => { if (!e) return null; const r = e.getBoundingClientRect();
    return r.width && r.height && getComputedStyle(e).display !== 'none' ? [r.left, r.top, r.right, r.bottom] : null; };
  const L = document.querySelector('.decor-megacidade:not(.decor-out)');
  // da linha de cima do tabuleiro, só o texto (o telão deitado usa a parte vazia dela)
  const textos = [...document.querySelector('.bar').children].filter(e => !e.hidden).map(e => { const g = document.createRange();
    g.selectNodeContents(e); const r = g.getBoundingClientRect(); return r.width && r.height ? [r.left, r.top, r.right, r.bottom] : null; });
  return { jogo: ['#board', '#kb', '.modes', '.hints', '.tips', '.topbar'].map(s => cx(document.querySelector(s))).concat(textos).filter(Boolean),
    faixa: L.classList.contains('tela-faixa'),
    telao: cx(L.querySelector('.mc-tela')), placas: [...L.querySelectorAll('.mc-placas .pl')].map(cx).filter(Boolean),
    hotel: cx(L.querySelector('.sign.blade')), largura: innerWidth, altura: innerHeight }; }"""


def mega_cruza(a, b, folga=0):
    return a[0] < b[2] - folga and b[0] < a[2] - folga and a[1] < b[3] - folga and b[1] < a[3] - folga


def teste_megacidade_telao_e_letreiros_no_espaco_livre(t):
    """Megacidade: o telão da Vértice (megacorporação inventada, com anúncios que trocam devagar) e os letreiros
    pequenos em português ficam no espaço livre ao lado do tabuleiro, sem cobrir nenhuma peça do jogo, do celular à
    tela larga; o jogo fica no mesmo lugar que em outro tema (nada se move por causa do cenário)."""
    # celular com o espaço do anúncio embaixo (o tabuleiro sobra faixas dos lados: telão de pé e letreiros) e sem ele
    # (o tabuleiro vai de lado a lado: telão deitado na linha de cima, sem letreiros pequenos)
    for largura, altura, anuncio, minimo in ((390, 844, True, 2), (390, 844, False, 0), (360, 640, True, 2), (768, 1024, False, 4),
                                            (1366, 768, False, 4), (1536, 696, False, 4), (1920, 1080, False, 5)):
        caso = f"{largura}x{altura}{' com anúncio' if anuncio else ''}"
        pg = t.pagina(t.contexto(largura=largura, altura=altura, rapido=False))
        if anuncio:
            pg.evaluate("ADS.celular = true; ADS.slot = '123'; window.adsbygoogle = { push() {} }; adsChecked = true; render()")
        pg.evaluate("closeModal(); newGame('classic'); setSkinColors('neon'); setSkinDecor('neon', true)")
        pg.wait_for_timeout(300)
        antes = pg.evaluate("['#board', '#kb', '.modes'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); })")
        pg.evaluate(MEGA_ABRIR)
        pg.wait_for_function(MEGA_PRONTA, timeout=8000)
        pg.wait_for_timeout(400)
        depois = pg.evaluate("['#board', '#kb', '.modes'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); })")
        t.igual(depois, antes, f"{caso}: tabuleiro, teclado e botões no mesmo lugar que em outro tema")
        c = pg.evaluate(MEGA_CAIXAS)
        t.confere(c["telao"] is not None, f"{caso}: o telão aparece")
        if largura < 700:
            t.igual(c["faixa"], not anuncio, f"{caso}: telão {'deitado na linha de cima' if not anuncio else 'de pé ao lado'}")
        if c["telao"]:
            t.confere(c["telao"][0] >= 0 and c["telao"][2] <= c["largura"] + 1, f"{caso}: o telão cabe na tela")
            t.confere(not any(mega_cruza(c["telao"], j) for j in c["jogo"]), f"{caso}: o telão não cobre o jogo")
        t.confere(len(c["placas"]) >= minimo, f"{caso}: letreiros pequenos à vista ({len(c['placas'])})")
        # (sem faixa dos lados, o hotel cápsula fica atrás do tabuleiro, como sempre ficou)
        hotel = [c["hotel"]] if c["hotel"] and not c["faixa"] else []
        cobrindo = [p for p in c["placas"] + hotel if any(mega_cruza(p, j, 1) for j in c["jogo"])]
        t.igual(cobrindo, [], f"{caso}: letreiros sem cobrir o jogo")
        t.confere(not any(mega_cruza(c["telao"], p) for p in c["placas"]) if c["telao"] else True, f"{caso}: telão e letreiros separados")
    textos = pg.evaluate("[...document.querySelectorAll('.decor-megacidade .mc-placas .pl .lg')].map(e => e.textContent)")
    t.confere(len(textos) >= 6 and all(re.search(r"[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{3}", x) for x in textos), f"letreiros em português ({textos})")
    tela = pg.evaluate("""(() => { const L = document.querySelector('.decor-megacidade'); return {
      marca: L.querySelector('.mc-marca').textContent, logo: !!L.querySelector('.mc-marca svg'),
      anuncios: [...L.querySelectorAll('.mc-anuncio b')].map(e => e.textContent),
      fita: L.querySelector('.mc-fita').getAnimations().map(a => a.playState) }; })()""")
    t.igual(tela["marca"], "VÉRTICE", "telão: a marca inventada, com logo próprio")
    t.confere(tela["logo"], "telão: logo desenhado")
    t.confere(len(set(tela["anuncios"])) >= 4 and tela["anuncios"][0] == tela["anuncios"][-1], f"telão: quatro anúncios em loop ({tela['anuncios']})")
    t.igual(tela["fita"], ["running"], "telão: uma animação só, trocando os anúncios devagar")
    # a camada pausa com a aba escondida (o telão junto)
    pg.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('.decor-megacidade .mc-fita')).animationPlayState"), "paused", "aba escondida: telão pausado")


def teste_megacidade_tabuleiro_e_teclado_com_cara_de_visor(t):
    """Megacidade: casas e teclas com borda de néon, dois cantos chanfrados (clip-path), brilho nas letras e uma
    leve separação de cores; moldura de visor em volta do tabuleiro e do teclado e linhas de varredura paradas. As
    cores de estado continuam as do tema (e as do alto contraste)."""
    pg = t.pagina(t.contexto(largura=390, altura=844))
    pg.evaluate(MEGA_ABRIR)
    pg.wait_for_function(MEGA_PRONTA, timeout=8000)
    resp = t.resposta(pg)
    palavra = pg.evaluate("""(r) => { const L = WORD_SOURCES.classic.items.filter(x => x.n.length === 5 && x.n !== r).map(x => x.n);
      return L.find(w => { const e = evaluate(w, r); return e.includes('c') && e.includes('p') && e.includes('a'); }) || L[0]; }""", resp)
    t.palpitar(pg, palavra)
    pg.keyboard.type(resp[:2])
    v = pg.evaluate("""(() => { const cs = (s, p) => { const e = document.querySelector(s); return e && getComputedStyle(e, p); };
      const cor = v => { const i = document.createElement('i'); i.style.color = v; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; };
      const vazia = cs('#board .row:last-child .tile'), cheia = cs('#board .row.edit .tile.f'), tecla = cs('#kb .k:not(.c):not(.p):not(.a)');
      return { corteCasa: vazia.clipPath, bordaVazia: vazia.borderTopColor, letraCheia: cheia.textShadow, corteTecla: tecla.clipPath,
        letraTecla: tecla.textShadow, moldura: cs('#board', '::before').content, molduraTeclado: cs('#kb', '::before').content,
        varredura: cs('#board', '::after').backgroundImage, varreduraAnima: cs('#board', '::after').animationName,
        posicao: cs('#board').position,
        certa: [cs('#board .tile.c').backgroundColor, cor('var(--ok)')], quase: [cs('#board .tile.p').backgroundColor, cor('var(--mid)')],
        errada: [cs('#board .tile.a').backgroundColor, cor('var(--no)')], teclaCerta: [cs('#kb .k.c').backgroundColor, cor('var(--ok)')] }; })()""")
    t.confere(v["corteCasa"].startswith("polygon(") and v["corteTecla"].startswith("polygon("), "cantos chanfrados nas casas e nas teclas")
    t.confere("0, 229, 255" in v["bordaVazia"], f"borda de néon ciano na casa vazia ({v['bordaVazia']})")
    t.confere(v["letraCheia"].count("rgba") >= 3 and "255, 42, 109" in v["letraCheia"] and "0, 229, 255" in v["letraCheia"],
              "letra digitada com brilho e as cores separadas (magenta e ciano)")
    t.confere(v["letraTecla"] != "none", "letra da tecla com brilho")
    t.confere(v["moldura"] == '""' and v["molduraTeclado"] == '""', "moldura de visor no tabuleiro e no teclado")
    t.confere("repeating-linear-gradient" in v["varredura"] and v["varreduraAnima"] == "none", "linhas de varredura discretas e paradas")
    for nome in ("certa", "quase", "errada", "teclaCerta"):
        t.igual(v[nome][0], v[nome][1], f"{nome}: a cor de estado do tema")
    # alto contraste: as casas de estado seguem o laranja e o azul
    pg.evaluate("a11y.cb = true; applyAccessibility()")
    cb = pg.evaluate("""(() => { const cor = v => { const i = document.createElement('i'); i.style.color = v; document.body.append(i);
      const c = getComputedStyle(i).color; i.remove(); return c; };
      return [getComputedStyle(document.querySelector('#board .tile.c')).backgroundColor, cor('var(--cb-ok)'),
              getComputedStyle(document.querySelector('#board .tile.p')).backgroundColor, cor('var(--cb-mid)')]; })()""")
    t.igual([cb[0], cb[2]], [cb[1], cb[3]], "alto contraste: as casas certa e quase com as cores do alto contraste")


def teste_megacidade_contraste_do_visor(t):
    """Megacidade com o visor: letra na casa e na tecla, texto secundário e borda da casa vazia nos mínimos, com e
    sem alto contraste; a letra digitada (sobre o vidro escuro) também chega a 4,5:1."""
    medidas = medir_contraste_de_todos_os_temas(t, so=("megacidade",))
    t.igual(sorted(medidas), ["megacidade|dark|cb", "megacidade|dark|normal"], "mediu a Megacidade com e sem alto contraste")
    falhas = [f"{chave}: {nome} {m[nome]} < {minimo}" for chave, m in medidas.items() for nome, minimo in MINIMOS.items()
              if m[nome] is not None and m[nome] < minimo]
    t.igual(falhas, [], "contrastes da Megacidade")
    pg = t.pagina()
    pg.evaluate(MEGA_ABRIR)
    pg.wait_for_function(MEGA_PRONTA, timeout=8000)
    pg.wait_for_function("[...document.querySelectorAll('link[href*=\"css/temas/megacidade\"]')].every(l => l.sheet)")
    pg.keyboard.type("PR")
    razao = pg.evaluate(MEDIR_CONTRASTE.replace("casaC: letra('#board .tile.c')", "casaC: letra('#board .row.edit .tile.f')"))["casaC"]
    t.confere(razao >= 4.5, f"letra digitada sobre o vidro: {razao}:1")


def teste_megacidade_chao_molhado_cabos_e_nevoa(t):
    """Megacidade: o chão molhado reflete os prédios (de ponta-cabeça, desfocado sem animar) e o néon, mais forte na
    chuva; cabos pendurados entre os prédios do fundo, néon nas quinas, megatorres e névoa colorida no céu."""
    ctx = t.contexto(largura=1366, altura=768, data=False, rapido=False)
    pg = t.pagina(ctx)
    pg.evaluate(MEGA_ABRIR)
    pg.wait_for_function(MEGA_PRONTA, timeout=8000)
    r = pg.evaluate("""(() => { const L = document.querySelector('.decor-megacidade'), e = L.querySelector('.mc-espelho'), c = getComputedStyle(e);
      const rua = L.querySelector('.mc-rua').getBoundingClientRect();
      return { transform: c.transform, filtro: c.filter, anima: e.getAnimations().length, rua: [rua.top, rua.bottom, innerHeight],
        cabos: L.querySelectorAll('.mc-far path[d*="Q"]').length, neon: L.querySelectorAll('.mc-near rect[opacity="0.85"]').length,
        torres: L.querySelectorAll('.mc-torres path').length, nevoa: getComputedStyle(L.querySelector('.mc-nevoa')).backgroundImage,
        ceu: getComputedStyle(L.querySelector('.mc-sky')).backgroundImage }; })()""")
    t.confere(r["transform"].startswith("matrix(1, 0, 0, -1"), f"reflexo de ponta-cabeça ({r['transform']})")
    t.confere(r["filtro"].startswith("blur(") and r["anima"] == 0, "reflexo desfocado, sem animar o filtro")
    t.confere(r["rua"][1] >= r["rua"][2] - 1 and r["rua"][0] < r["rua"][2], "chão molhado no pé da tela")
    t.confere(r["cabos"] >= 5, f"cabos pendurados entre os prédios do fundo ({r['cabos']})")
    t.confere(r["neon"] >= 5, f"néon nas quinas dos prédios ({r['neon']})")
    t.confere(r["torres"] >= 5, "megatorres ao fundo")
    t.confere("255, 60, 170" in r["nevoa"] and "0, 229, 255" in r["nevoa"], "névoa magenta e ciano no céu")
    t.confere(r["ceu"].count("radial-gradient") >= 5, "céu cheio de névoa colorida, sem vazio")
    forca = """(f) => { const L = document.querySelector('.decor-megacidade'); L.dataset.clima = f;
      return new Promise(ok => setTimeout(() => ok([getComputedStyle(L.querySelector('.mc-espelho')).opacity,
        getComputedStyle(L.querySelector('.mc-poca')).opacity].map(Number)), 3800)); }"""
    seco, chuva = pg.evaluate(forca, "seco"), pg.evaluate(forca, "chuva")
    t.confere(chuva[0] > seco[0] and chuva[1] > seco[1], f"na chuva, o reflexo fica mais forte (seco {seco}, chuva {chuva})")


def teste_megacidade_versao_parada_com_telao(t):
    """Megacidade parada: telão no primeiro anúncio, letreiros, chão molhado e visor no lugar, nada se mexendo."""
    for largura, altura in ((390, 844), (1366, 768)):
        pg = t.pagina(t.contexto(largura=largura, altura=altura, rapido=False))
        if largura < 700:            # com o espaço do anúncio: telão de pé e letreiros nas faixas dos lados
            pg.evaluate("ADS.celular = true; ADS.slot = '123'; window.adsbygoogle = { push() {} }; adsChecked = true; render()")
        pg.evaluate("a11y.motion = true; applyAccessibility(); " + MEGA_ABRIR)
        pg.wait_for_function(MEGA_PRONTA, timeout=8000)
        pg.wait_for_timeout(700)
        r = pg.evaluate("""(() => { const L = document.querySelector('.decor-megacidade:not(.decor-out)'); const vis = s => { const e = L.querySelector(s);
          return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; };
          const fita = L.querySelector('.mc-fita'), tela = L.querySelector('.mc-anuncios').getBoundingClientRect(),
            primeiro = L.querySelector('.mc-anuncio').getBoundingClientRect();
          return { telao: vis('.mc-tela'), placas: vis('.mc-placas .pl'), rua: vis('.mc-rua'), fita: getComputedStyle(fita).transform,
            primeiro: Math.abs(primeiro.top - tela.top) < 2, corte: getComputedStyle(document.querySelector('#board .tile')).clipPath }; })()""")
        caso = f"parado {largura}px"
        t.confere(r["telao"] and r["placas"] and r["rua"], f"{caso}: telão, letreiros e chão molhado à vista")
        t.confere(r["fita"] == "none" and r["primeiro"], f"{caso}: telão parado no primeiro anúncio")
        t.confere(r["corte"].startswith("polygon("), f"{caso}: o visor continua")
        t.igual(pg.evaluate(ANIMANDO, "megacidade"), 0, f"{caso}: nada se mexe")


ANUNCIO_DE_MENTIRA = """
  ADS.slot = '123'; window.__pedidos = 0;
  window.adsbygoogle = { push() { window.__pedidos++; } };
"""


def teste_anuncios_so_nas_janelas_de_leitura(t):
    """Anúncio só no fim da partida, nas estatísticas e no ranking, num cartão abaixo da janela; nada nos menus."""
    pg = t.pagina()
    pg.evaluate("ADS.modais = true")       # anúncios nas janelas (desligados no jogo)
    pg.evaluate("closeModal()")
    pg.evaluate(ANUNCIO_DE_MENTIRA)
    pg.evaluate("showSettings()")
    pg.wait_for_timeout(100)
    t.confere(pg.evaluate("document.getElementById('mdAd').hidden"), "Configurações: sem anúncio")
    pg.evaluate("closeModal(); showStats()")
    pg.wait_for_timeout(100)
    t.confere(not pg.evaluate("document.getElementById('mdAd').hidden"), "Estatísticas: com anúncio")
    t.igual(pg.inner_text("#mdAd .ad-label"), "PUBLICIDADE", "com a legenda")
    t.igual(pg.evaluate("window.__pedidos"), 1, "um pedido")
    pg.evaluate("window.__ins = document.querySelector('#mdAd ins')")
    pg.click("#md [data-stats-tab=conquistas]")
    pg.wait_for_timeout(100)
    t.confere(pg.evaluate("document.querySelector('#mdAd ins') === window.__ins"), "trocar de aba mantém o mesmo anúncio")
    t.igual(pg.evaluate("window.__pedidos"), 1, "sem pedir outro")
    pg.evaluate("showHelp()")
    pg.wait_for_timeout(100)
    t.confere(pg.evaluate("document.getElementById('mdAd').hidden"), "Como jogar: sem anúncio")
    pg.evaluate("closeModal(); showStats()")
    pg.wait_for_timeout(100)
    t.confere(pg.evaluate("document.getElementById('mdAd').hidden"), "reabrir logo depois não pede anúncio novo")
    pg.evaluate("closeModal(); adState.last = {}; showStats()")
    pg.wait_for_timeout(100)
    t.igual(pg.evaluate("window.__pedidos"), 2, "passado o intervalo, um novo")
    pg.evaluate("closeModal(); store.set('looks', ['dourado']); adState.last = {}; showStats()")
    pg.wait_for_timeout(100)
    t.confere(not pg.evaluate("document.getElementById('mdAd').hidden"), "só a insígnia (apoio abaixo do preço) não tira os anúncios")
    pg.evaluate("closeModal(); profile = {sem_anuncios: true}; adState.last = {}; showStats()")
    pg.wait_for_timeout(100)
    t.confere(pg.evaluate("document.getElementById('mdAd').hidden"), "conta sem anúncios não vê anúncio")


def teste_anuncio_do_fim_fica_abaixo_dos_botoes_e_sem_numero_nada_aparece(t):
    """Sem o número da unidade, nada aparece; com ele, o fim da partida tem o cartão separado da janela."""
    pg = t.pagina()
    pg.evaluate("ADS.modais = true")       # anúncios nas janelas (desligados no jogo)
    pg.evaluate("closeModal(); setMode('classic')")
    t.palpitar(pg, t.resposta(pg), esperar=0)
    pg.wait_for_selector("#md [data-new]", timeout=8000)
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("document.getElementById('mdAd').hidden"), "sem ADS.slot: nada")
    pg.evaluate(ANUNCIO_DE_MENTIRA)
    pg.evaluate("adState.last = {}; showGameEnd()")
    pg.wait_for_timeout(100)
    caixa = pg.evaluate("""(() => { const md = document.getElementById('md').getBoundingClientRect(), ad = document.getElementById('mdAd').getBoundingClientRect();
      return {visivel: !document.getElementById('mdAd').hidden, abaixo: ad.top >= md.bottom, cabe: ad.bottom <= innerHeight}; })()""")
    t.igual(caixa, {"visivel": True, "abaixo": True, "cabe": True}, "cartão abaixo da janela, dentro da tela")


def teste_anuncio_do_painel_lateral_so_no_computador(t):
    """No computador, um espaço no painel lateral; no celular, nenhum anúncio na tela do jogo."""
    for largura, esperado in ((1280, True), (390, False)):
        pg = t.pagina(t.contexto(largura=largura, altura=800))
        pg.evaluate("window.adsbygoogle = { push() {} }; ADS.slot = '123'; startSideAd()")     # como ao abrir o jogo
        visivel = pg.evaluate("!document.getElementById('sideAd').hidden && document.getElementById('sideAd').offsetParent !== null")
        t.igual(visivel, esperado, f"painel lateral com anúncio em {largura}px")


def teste_bloqueador_de_anuncios_avisa_uma_vez_e_depois_so_no_lugar_do_anuncio(t):
    """Com bloqueador: um aviso amigável uma única vez; depois, só uma linha onde estaria o anúncio."""
    pg = t.pagina(t.contexto(largura=1280, altura=800))
    pg.evaluate("ADS.modais = true")       # anúncios nas janelas (desligados no jogo)
    pg.evaluate("closeModal(); delete window.adsbygoogle; ADS.slot = '123'; adState.last = {}")
    pg.evaluate("store.set('stats', { classic: { ...emptyStats(), played: 3 } }); setMode('classic'); game.over = true")
    pg.evaluate("adBlocked = detectAdBlock(); if (adBlocked) showAdBlockNotice(); startSideAd()")
    t.confere("bloqueador" in t.texto_modal(pg), "aviso amigável")
    t.confere("só desta vez" in t.texto_modal(pg), "diz que não volta")
    pg.click("#md [data-close]")
    pg.evaluate("showAdBlockNotice()")
    t.confere(not pg.evaluate("isModalOpen()"), "não aparece de novo")
    t.confere("libere o jogo" in pg.inner_text("#sideAd"), "painel lateral: só a linha discreta")
    pg.evaluate("showStats()")
    pg.wait_for_timeout(100)
    t.confere("libere o jogo" in pg.inner_text("#mdAd") and not pg.query_selector("#mdAd ins"), "nas janelas: a linha, sem anúncio")
    pg.click("#mdAd [data-ad-support]")
    t.confere("Apoie o Letrada" in t.texto_modal(pg), "a linha leva ao apoio")


def teste_aviso_do_bloqueador_espera_a_partida_acabar(t):
    """O aviso nunca aparece no meio de uma partida."""
    pg = t.pagina()
    pg.evaluate("closeModal(); setMode('classic')")
    t.palpitar(pg, "TERMO" if pg.evaluate("game.L") == 5 else "A" * pg.evaluate("game.L"), esperar=400)
    pg.evaluate("delete window.adsbygoogle; ADS.slot = '123'; showAdBlockNotice()")
    t.confere(not pg.evaluate("isModalOpen()"), "no meio da partida, nada")


def teste_aviso_do_bloqueador_so_depois_de_algumas_partidas(t):
    """Quem acabou de chegar não vê o aviso, nem com o tabuleiro vazio; só com 3 partidas e a atual encerrada."""
    pg = t.pagina()
    jogadas = "n => store.set('stats', { classic: { ...emptyStats(), played: n } })"
    pg.evaluate("closeModal(); setMode('classic'); delete window.adsbygoogle; ADS.slot = '123'")
    pg.evaluate("showAdBlockNotice()")
    t.confere(not pg.evaluate("isModalOpen()"), "primeira visita, tabuleiro vazio: nada")
    pg.evaluate(jogadas, 3)
    t.confere(not pg.evaluate("canShowAdBlockNotice()"), "já jogou, mas o tabuleiro está vazio: pode estar digitando")
    pg.evaluate("game.over = true")
    t.confere(pg.evaluate("canShowAdBlockNotice()"), "3 partidas e a de agora encerrada: pode")
    pg.evaluate(jogadas, 2)
    t.confere(not pg.evaluate("canShowAdBlockNotice()"), "com 2 partidas ainda não")


def teste_bloqueador_que_esconde_elementos_ou_finge_o_script(t):
    """Pega também os filtros que só escondem elementos (isca) e os que trocam o script por um falso."""
    pg = t.pagina(t.contexto(largura=1280, altura=800))
    pg.evaluate("ADS.modais = true")       # anúncios nas janelas (desligados no jogo)
    pg.evaluate("closeModal(); window.adsbygoogle = { loaded: true, push() {} }; ADS.slot = '123'; adState.last = {}")
    t.confere(not pg.evaluate("detectAdBlock()"), "script carregado e nada escondido: sem bloqueador")
    pg.evaluate("const s = document.createElement('style'); s.textContent = '.adsbox { display: none !important; }'; document.head.append(s)")
    t.confere(pg.evaluate("detectAdBlock()"), "filtro que esconde a isca: bloqueador")
    pg.evaluate("document.head.lastElementChild.remove(); adBlocked = false; window.AD_PROCESS_MS = 0; showStats()")
    pg.wait_for_timeout(6500)                       # o script falso não marca a unidade
    t.confere("libere o jogo" in pg.inner_text("#mdAd") or "bloqueador" in t.texto_modal(pg), "script falso: troca o anúncio pela linha")


def teste_texto_sobre_o_jogo_abaixo_do_tabuleiro_com_anuncio(t):
    """O jogo ocupa a tela; abaixo vem o texto "Sobre o Letrada" (lido também sem rodar o jogo), com o anúncio no meio."""
    pg = t.pagina()
    t.igual(pg.evaluate("ADS.modais"), False, "sem anúncio nas janelas do jogo")
    t.igual(pg.evaluate("Math.round(document.querySelector('.app').getBoundingClientRect().height)"), pg.evaluate("innerHeight"), "o jogo ocupa a tela toda")
    t.confere(pg.evaluate("document.querySelector('#sobre').getBoundingClientRect().top >= innerHeight - 1"), "o texto fica abaixo, para quem rolar")
    palavras = len(pg.inner_text("#sobre").split())
    t.confere(palavras > 500, f"texto de verdade ({palavras} palavras)")
    pg.evaluate("ADS.slot = '123'; adBlocked = false; window.adsbygoogle = []; startArticleAd()")
    t.confere(pg.evaluate("document.getElementById('articleAd').hidden"), "o anúncio do texto só é pedido quando a pessoa chega perto")
    pg.evaluate("document.getElementById('articleAd').previousElementSibling.scrollIntoView()")
    pg.wait_for_timeout(500)
    t.confere(not pg.evaluate("document.getElementById('articleAd').hidden") and pg.query_selector("#articleAd ins"), "rolou até o texto: anúncio no meio dele")
    t.confere(pg.evaluate("document.getElementById('articleAd2').hidden"), "o do fim espera a pessoa chegar lá")
    t.confere(pg.evaluate("(() => { const a = document.getElementById('articleAd').getBoundingClientRect(), b = document.getElementById('articleAd2').previousElementSibling.getBoundingClientRect(); return b.top - a.bottom > innerHeight; })()"),
              "os dois ficam longe um do outro (mais de uma tela de texto entre eles)")
    pg.evaluate("document.querySelector('.sobre-pe').scrollIntoView()")
    pg.wait_for_timeout(500)
    t.confere(pg.query_selector("#articleAd2 ins"), "no fim do texto, o segundo")
    t.igual(pg.evaluate("document.querySelectorAll('#sobre ins').length"), 2, "dois no texto, no máximo")
    pg.evaluate("window.scrollTo(0, 0); showStats()")
    pg.wait_for_timeout(300)
    t.confere(pg.evaluate("getComputedStyle(document.documentElement).overflow") == "hidden", "com janela aberta a página não rola")


# ---------- contraste de todos os temas (casas, teclas, texto secundário e alto contraste) ----------

# Mede as cores calculadas de verdade (transparência e opacidade misturadas ao fundo), pelo canvas,
# que entende qualquer formato de cor (light-dark, color-mix, oklab...).
MEDIR_CONTRASTE = r"""
() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = c => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (f, b) => [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
  const lum = c => { const a = c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
  const razao = (a, b) => { const l1 = lum(a), l2 = lum(b); return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100; };
  const sonda = document.createElement('i');
  document.body.append(sonda);
  const cor = v => { sonda.style.color = v; return rgba(getComputedStyle(sonda).color); };
  const pagina = () => cor('var(--bg)');
  const fundo = el => {
    const pilha = [];
    for (let e = el; e; e = e.parentElement) {
      const c = rgba(getComputedStyle(e).backgroundColor);
      if (c[3] > 0) pilha.push(c);
      if (c[3] >= 1) break;
    }
    let base = pagina();
    for (let i = pilha.length - 1; i >= 0; i--) base = over(pilha[i], base);
    return base;
  };
  const opacidade = el => { let o = 1; for (let e = el; e; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity); return o; };
  const letraDe = el => {
    if (!el) return null;
    const bg = fundo(el), fg = rgba(getComputedStyle(el).color);
    return razao(over([fg[0], fg[1], fg[2], fg[3] * opacidade(el)], bg), bg);
  };
  const letra = sel => letraDe(document.querySelector(sel));
  // o pior contraste entre todos os elementos do seletor (ex.: o nome de cada nível de conquista)
  const pior = sel => { const l = [...document.querySelectorAll(sel)].map(letraDe); return l.length ? Math.min(...l) : null; };
  const hex = c => '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const tecla = '#kb .k:not(.c):not(.p):not(.a):not(.w)';
  const vazia = document.querySelector('#board .row:last-child .tile');
  const casaP = document.querySelector('#board .tile.p');
  const ann = document.querySelector('#ann .ann-tx span');
  const r = {
    vars: { ok: hex(cor('var(--ok)')), mid: hex(cor('var(--mid)')), no: hex(cor('var(--no)')), bg: hex(pagina()),
      cbOk: hex(cor('var(--cb-ok)')), cbMid: hex(cor('var(--cb-mid)')) },
    casaC: letra('#board .tile.c'), casaP: letra('#board .tile.p'), casaA: letra('#board .tile.a'),
    teclaC: letra('#kb .k.c'), teclaP: letra('#kb .k.p'), teclaA: letra('#kb .k.a'), tecla: letra(tecla),
    teclaAxTecla: razao(fundo(document.querySelector('#kb .k.a')), fundo(document.querySelector(tecla))),
    bordaVazia: vazia ? razao(over(rgba(getComputedStyle(vazia).borderTopColor), fundo(vazia.parentElement)), fundo(vazia.parentElement)) : null,
    // contorno da casa amarela: o fundo dela ou a borda, o que destacar mais da página
    amarela: casaP ? Math.max(razao(fundo(casaP), fundo(casaP.parentElement)),
      razao(over(rgba(getComputedStyle(casaP).borderTopColor), fundo(casaP.parentElement)), fundo(casaP.parentElement))) : null,
    muteBg: razao(cor('var(--mute)'), cor('var(--bg)')),
    muteSurf: razao(cor('var(--mute)'), over(cor('var(--surf)'), cor('var(--bg)'))),
    faixa: ann ? letra('#ann .ann-tx span') : null,
    cartao: letra('.help-fb span'),
    // peças novas (selo "Sem internet", tour, "Novo", verbete, próxima conquista, erro de campo,
    // confirmação da dica, sugestão de modo e o selo da promoção no coração)
    semNet: letra('#sondaNovas .sem-net'), tour: letra('#sondaNovas .tour b'), tourPasso: letra('#sondaNovas .tour-passo'),
    tourPri: letra('#sondaNovas .tour .btn.pri'), tourPular: letra('#sondaNovas .tour .btn.discreto'),
    novo: letra('#sondaNovas .tag-novo'), verbete: letra('#sondaNovas .end-row summary span'),
    gavetaTom: letra('#sondaNovas .gv-card[data-tone="tijolo"] > i'), gavetaSub: letra('#sondaNovas .gv-card .gv-tx small'),
    gavetaDia: letra('#sondaNovas .gv-card[data-tone="dia"] > i'), gavetaPilula: letra('#sondaNovas .gv-pilula'),
    menuSub: letra('#sondaNovas .mais-it small'), menuApoio: letra('#sondaNovas .mais-apoio small'),
    anteriores: letra('#sondaNovas .news-old summary small'),
    proxima: letra('#sondaNovas .end-next'), erroCampo: letra('#sondaNovas .field-err'),
    naoPerguntar: letra('#sondaNovas .ask-again'), sugestao: letra('#sondaNovas .sugere-modo .linkish'),
    seloPromo: razao(cor('var(--on-mid)'), cor('var(--mid)')),
    // painéis (openPanel) e confirmação curta (confirmDialog), em js/paineis.js
    pnAtalho: letra('#sondaNovas .pn-atalho:not([aria-current])'), pnAtalhoAtual: letra('#sondaNovas .pn-atalho[aria-current]'),
    pnRotulo: letra('#sondaNovas .pn-rotulo'), pnTitulo: letra('#sondaNovas .pn-tx b'), pnSub: letra('#sondaNovas .pn-tx small'),
    pnPerigo: letra('#sondaNovas .pn-perigo .pn-tx b'), pnPerigoIc: letra('#sondaNovas .pn-perigo .pn-ic'),
    pnIconeOk: letra('#sondaNovas .pn-ic[data-tone="ok"]'), pnLink: letra('#sondaNovas .pn-link'),
    pnNum: letra('#sondaNovas .pn-num span'), cfTexto: letra('#sondaNovas .cf-tx'), cfIcone: letra('#sondaNovas .cf-perigo .cf-ic'),
    cfPerigo: letra('#sondaNovas .cf .btn.perigo'),
    // peças acrescentadas à base pelas confirmações e pelos painéis novos (Speedrun, Como jogar, Torneios…)
    pnValor: letra('#sondaNovas .pn-valor'), pnTexto: letra('#sondaNovas .pn-texto h4'), pnTextoPe: letra('#sondaNovas .pn-texto .foot'),
    pnPe: letra('#sondaNovas .pn-pe .btn.pri'),
    cfExtra: letra('#sondaNovas .cf-extra .note'), cfRecadoIc: letra('#sondaNovas .cf-recado .cf-ic'),
    // Conquistas, Estatísticas, Ranking e Insígnias nos painéis
    achNivel: pior('#sondaNovas .ach-tier'), achN: letra('#sondaNovas .ach-n'), pnMudo: letra('#sondaNovas .pn-mudo .pn-tx small'),
    pnMudoTitulo: letra('#sondaNovas .pn-mudo .pn-tx b'), seloSub: letra('#sondaNovas .selo-linha[aria-pressed="true"] .pn-tx small'),
    seloPos: letra('#sondaNovas .selo-linha[aria-pressed="true"] .bpos'), rankDt: letra('#sondaNovas .rank li.me .dt'),
    rkYou: letra('#sondaNovas .rk-you'), pnAba: letra('#sondaNovas .pn-abas button[aria-selected="false"]'),
    achResumo: letra('#sondaNovas .ach-resumo .pn-num small'),
    // Amigos e conta, Apoie e Temas (painéis): inicial, ID do perfil, rótulo do campo, botão de ícone,
    // ID ao lado do nome, contador do grupo de temas e a chave do Pix
    pnAv: letra('#sondaNovas .pn-av:not([data-tone])'), pnAvOk: letra('#sondaNovas .pn-av[data-tone="ok"]'),
    pnPerfilId: letra('#sondaNovas .pn-perfil small b'), pnCampo: letra('#sondaNovas .pn-campo label'),
    pnErro: letra('#sondaNovas .pn-campo .pn-erro'), pnIb: letra('#sondaNovas .pn-ib'),
    pnPessoaId: letra('#sondaNovas .pn-pessoa .pn-tx b em'), pnQtd: letra('#sondaNovas .pn-qtd'),
    pixChave: letra('#sondaNovas .pix-chave .sub'),
    // lista de amigos: contador do campo, número de resultados da busca e o estado vazio sem conta
    pnContador: letra('#sondaNovas .pn-contador'), pnBuscaN: letra('#sondaNovas .pn-busca .note'),
    avisoBotao: letra('#sondaNovas .toast-action button'),
    pnVazioTx: letra('#sondaNovas .pn-vazio p'), pnVazioTit: letra('#sondaNovas .pn-vazio h3'), pnVazioIc: letra('#sondaNovas .pn-vazio-ic'),
  };
  sonda.remove();
  return r;
}
"""

# mínimos: letra na casa (letra grande) 3:1; letra na tecla (pequena) e texto secundário 4,5:1;
# borda da casa vazia, quando é o único contorno, 3:1
MINIMOS = {
    "casaC": 3, "casaP": 3, "casaA": 3,
    "teclaC": 4.5, "teclaP": 4.5, "teclaA": 4.5, "tecla": 4.5,
    "muteBg": 4.5, "muteSurf": 4.5, "faixa": 4.5, "cartao": 4.5,
    "bordaVazia": 3, "amarela": 3,
    "teclaAxTecla": 1.1,          # a tecla ausente continua diferente da não usada
    "semNet": 4.5, "tour": 4.5, "tourPasso": 4.5, "tourPri": 4.5, "tourPular": 4.5, "novo": 4.5,
    "verbete": 4.5, "gavetaTom": 3, "gavetaSub": 4.5, "gavetaDia": 3, "gavetaPilula": 4.5, "menuSub": 4.5, "menuApoio": 4.5,
    "anteriores": 4.5, "proxima": 4.5, "erroCampo": 4.5, "naoPerguntar": 4.5, "sugestao": 4.5, "seloPromo": 4.5,
    "pnAtalho": 4.5, "pnAtalhoAtual": 4.5, "pnRotulo": 4.5, "pnTitulo": 4.5, "pnSub": 4.5, "pnPerigo": 4.5, "pnPerigoIc": 3,
    "pnIconeOk": 3, "pnLink": 4.5, "pnNum": 4.5, "cfTexto": 4.5, "cfIcone": 3, "cfPerigo": 4.5,
    "pnValor": 4.5, "pnTexto": 4.5, "pnTextoPe": 4.5, "pnPe": 4.5, "cfExtra": 4.5, "cfRecadoIc": 3,
    "achNivel": 4.5, "achN": 4.5, "pnMudo": 4.5, "pnMudoTitulo": 4.5, "seloSub": 4.5, "seloPos": 4.5, "rankDt": 4.5,
    "rkYou": 4.5, "pnAba": 4.5, "achResumo": 4.5,
    "pnAv": 4.5, "pnAvOk": 3, "pnPerfilId": 4.5, "pnCampo": 4.5, "pnErro": 4.5, "pnIb": 4.5, "pnPessoaId": 4.5,
    "pnQtd": 4.5, "pixChave": 4.5,
    "avisoBotao": 4.5,
    "pnContador": 4.5, "pnBuscaN": 4.5, "pnVazioTx": 4.5, "pnVazioTit": 4.5, "pnVazioIc": 3,
}


def medir_contraste_de_todos_os_temas(t, cb_tambem=True, so=None):
    """Uma partida com casas certa, em outro lugar e ausente; mede cada tema de SKINS no claro e no
    escuro (o que nasceu escuro, só no escuro), com e sem alto contraste. Devolve {"tema|modo|cb": medidas}.
    so: só esses temas (ids)."""
    pg = t.pagina()
    pg.evaluate("closeModal(); newGame('classic')")
    resp = t.resposta(pg)
    palavra = pg.evaluate("""(r) => { const L = WORD_SOURCES.classic.items.filter(x => x.n.length === 5 && x.n !== r).map(x => x.n);
      return L.find(w => { const e = evaluate(w, r); return e.includes('c') && e.includes('p') && e.includes('a'); }) || L[0]; }""", resp)
    t.palpitar(pg, palavra)
    pg.keyboard.type(resp[:2])
    # faixa de aviso e cartão "Achou um erro" do Como jogar, de verdade, para medir o texto secundário deles
    pg.evaluate("""showAnnouncementBar({ id: 'contraste', titulo: 'Aviso', texto: 'Texto secundário da faixa' });
      const c = document.createElement('div'); c.className = 'help-fb';
      c.innerHTML = '<div><b>Achou um erro?</b><span>Texto secundário do cartão</span></div>';
      document.querySelector('.app').append(c);
      const n = document.createElement('div'); n.id = 'sondaNovas';
      n.innerHTML = `<span class="sem-net">Sem internet</span>
        <div class="toast toast-action">Tema Neon ativado <button>Desfazer</button></div>
        <div class="tour"><small class="tour-passo">1 de 3</small><b>Estatísticas</b>
          <button class="btn discreto btn-p">Pular</button><button class="btn pri btn-p">Próximo</button></div>
        <small class="tag tag-novo">Novo</small><details class="end-row"><summary><span>O que significa</span></summary></details>
        <button class="gv-card" data-tone="tijolo"><i>i</i><span class="gv-tx"><b>Speedrun</b><small>Contra o relógio</small></span></button>
        <button class="gv-card" data-tone="dia"><i>i</i><span class="gv-tx"><b>Palavra do dia</b></span><small class="gv-pilula">Jogar</small></button>
        <div class="mais"><button class="mais-it"><span><b>Novidades</b><small>Mais fácil de ler</small></span></button>
          <button class="mais-it mais-apoio"><span><b>Apoiar o Letrada</b><small>Sem anúncios para sempre</small></span></button></div>
        <details class="news-old"><summary>Ver anteriores <small>(40)</small></summary></details>
        <p class="end-next">Próxima conquista: <b>Constância</b></p><p class="field-err">Escreva um nome para entrar</p>
        <label class="ask-again"><input type="checkbox"> Não perguntar de novo</label>
        <p class="note sugere-modo">Hoje experimente: <button class="linkish">Modo Frase →</button></p>
        <div class="pn"><nav class="pn-atalhos"><button class="pn-atalho" aria-current="true">Jogo</button><button class="pn-atalho">Visual</button></nav>
          <section class="pn-sec"><h3 class="pn-rotulo">Jogo</h3><div class="pn-cartao">
            <div class="pn-linha"><i class="pn-ic" data-tone="ok">i</i><span class="pn-tx"><b>Modo difícil</b><small>Letras descobertas</small></span></div>
            <button class="pn-linha pn-perigo"><i class="pn-ic">i</i><span class="pn-tx"><b>Apagar estatísticas</b></span></button>
            <div class="pn-nums"><div class="pn-num"><b>3</b><span>Vitórias</span></div></div></div>
            <div class="pn-links"><button class="pn-link">Novidades</button></div></section>
          <div class="pn-cartao"><div class="pn-linha"><span class="pn-tx"><b>Recorde pessoal</b></span><span class="pn-fim"><b class="pn-valor">25.00</b></span></div>
            <div class="pn-bloco pn-texto"><h4>Temas</h4><p class="foot">Letrada · créditos</p></div></div>
          <footer class="pn-pe"><button class="btn pri">Jogar</button></footer></div>
        <div class="cf"><div class="cf-extra"><p class="note">Isso substitui as estatísticas</p></div></div>
        <div class="cf cf-recado"><i class="cf-ic">✓</i></div>
        <div class="cf cf-perigo"><i class="cf-ic">!</i><p class="cf-tx">Conta como derrota</p><button class="btn perigo">Apagar</button></div>
        <div class="pn"><header class="pn-topo"><div class="pn-cabeca"><div class="stabs pn-abas"><button aria-selected="false">Números</button><button aria-selected="true">Conquistas</button></div></div></header>
          <div class="pn-cartao ach-resumo"><div class="pn-nums"><div class="pn-num"><b>3<small> de 27</small></b><span>conquistadas</span></div></div></div>
          <div class="pn-cartao">
            <div class="pn-linha pn-mudo"><i class="pn-ic pn-emoji">🌙</i><span class="pn-tx"><b>Coruja</b><small>Jogue de madrugada</small></span></div>
            <div class="pn-linha"><span class="pn-tx"><b>Vencedor</b><small class="ach-n">10/50 · nível 2 de 6</small></span><span class="pn-fim">${
              ACHIEVEMENT_TIERS.map(n => `<span class="ach-nivel" style="--tier:${n.color}"><small class="ach-tier">${n.name}</small></span>`).join('')}</span></div>
            <button class="pn-linha selo-linha" aria-pressed="true" style="--bc:#2b6cb0"><span class="pn-tx"><b>Moderador</b><small>Cuida do ranking</small></span><span class="pn-fim"><i class="bpos">1</i></span></button>
            <p class="pn-bloco rk-you">Você está em <b>4º</b></p>
            <ol class="rank"><li class="me"><span class="pos">4</span><span class="nm">Raphael <em>(você)</em></span><span class="dt">3/6 · 40s</span></li></ol>
          </div></div>
        <div class="md"><div class="pn"><div class="pn-perfil"><span class="pn-av" data-tone="ok">R</span><span class="pn-tx"><b>Raphael</b><small>Seu ID: <b>#K7Q102</b></small></span></div>
          <div class="pn-cartao"><ul class="pn-lista"><li class="pn-linha pn-pessoa"><span class="pn-av">A</span><span class="pn-tx"><b>Ana <em>#AMG234</em></b></span>
            <span class="pn-fim"><button class="pn-ib">x</button></span></li></ul>
            <div class="pn-bloco pn-campo"><label>ID do amigo</label><p class="note pn-contador">42 de 50 amigos</p><p class="note pn-erro">Nenhum jogador com esse ID.</p></div>
            <div class="pn-bloco pix"><div class="pixkey"><span class="pix-chave"><span class="sub">Chave</span><b>chave</b></span></div></div></div>
          <h3 class="pn-rotulo">Básicos <span class="pn-qtd">3</span></h3>
          <header class="pn-topo"><div class="pn-cabeca"><div class="pn-campo pn-busca"><label>Procurar</label><p class="note">60 amigos</p></div></div></header>
          <div class="pn-corpo"><div class="pn-vazio"><i class="pn-vazio-ic">i</i><h3>Jogue junto</h3><p>Entrando com sua conta Google</p></div></div></div></div>`;
      document.querySelector('.app').append(n);""")
    temas = pg.evaluate("SKINS.filter(s => !s.custom).map(s => [s.id, !!s.dark, s.fx || ''])")
    pg.evaluate("Promise.all(SKINS.filter(s => s.fx).map(s => loadThemeFx(s.fx)))")
    pg.wait_for_function("SKINS.filter(s => s.fx).every(s => themeFxFiles[s.fx])")
    pg.wait_for_function("[...document.querySelectorAll('link[href*=\"css/temas/\"]')].every(l => l.sheet)")
    medidas = {}
    for tema, escuro, _ in temas:
        if so and tema not in so:
            continue
        for modo in (["dark"] if escuro else ["light", "dark"]):
            for cb in ((0, 1) if cb_tambem else (0,)):
                pg.evaluate(f"applyTheme('{modo}'); a11y.cb = {str(bool(cb)).lower()}; applyAccessibility(); setSkinColors('{tema}')")
                medidas[f"{tema}|{modo}|{'cb' if cb else 'normal'}"] = pg.evaluate(MEDIR_CONTRASTE)
    if os.environ.get("CONTRASTE_JSON"):
        with open(os.environ["CONTRASTE_JSON"], "w", encoding="utf-8") as f:
            json.dump(medidas, f, indent=1)
    return medidas


def teste_contraste_de_todos_os_temas(t):
    """Todo tema de SKINS (os de data e os exclusivos também), no claro e no escuro, com e sem alto
    contraste: letra × casa ≥ 3:1, letra × tecla ≥ 4,5:1, texto secundário ≥ 4,5:1 (também na faixa de
    aviso e no cartão do Como jogar), peças novas (selo "Sem internet", tour, "Novo", linhas do fim, gaveta de
    modos, menu ☰, "Ver anteriores" das Novidades, próxima
    conquista, erro de campo, confirmação da dica, sugestão de modo, selo da promoção, peças dos painéis (valor,
    texto corrido, abas do cabeçalho, pé fixo), da confirmação curta e do recado) ≥ 4,5:1 (ícones 3:1) e borda da casa vazia ≥ 3:1. Um tema novo sem contraste falha aqui."""
    medidas = medir_contraste_de_todos_os_temas(t)
    falhas = [f"{chave}: {nome} {m[nome]} < {minimo}"
              for chave, m in medidas.items() for nome, minimo in MINIMOS.items()
              if m[nome] is not None and m[nome] < minimo]
    t.confere(len(medidas) >= 80, f"mediu todos os temas ({len(medidas)} combinações)")
    t.confere(not falhas, f"{len(falhas)} contraste(s) abaixo do mínimo:\n  " + "\n  ".join(falhas))


def teste_alto_contraste_vale_em_todos_os_temas(t):
    """Com "Alto contraste", --ok e --mid são o laranja e o azul do alto contraste em todo tema
    (inclusive os de data, que ligam sozinhos, e os exclusivos), no claro e no escuro."""
    pg = t.pagina()
    temas = pg.evaluate("SKINS.filter(s => !s.custom).map(s => [s.id, !!s.dark])")
    pg.evaluate("Promise.all(SKINS.filter(s => s.fx).map(s => loadThemeFx(s.fx)))")
    pg.wait_for_function("SKINS.filter(s => s.fx).every(s => themeFxFiles[s.fx])")
    pg.wait_for_function("[...document.querySelectorAll('link[href*=\"css/temas/\"]')].every(l => l.sheet)")
    cores = """(() => { const s = document.createElement('i'); document.body.append(s);
      const c = v => { s.style.color = v; return getComputedStyle(s).color; };
      const r = [c('var(--ok)'), c('var(--mid)'), c('var(--cb-ok)'), c('var(--cb-mid)')]; s.remove(); return r; })()"""
    pg.evaluate("a11y.cb = true; applyAccessibility(); setSkinColors('papel')")
    padrao = {}
    for modo in ("light", "dark"):
        pg.evaluate(f"applyTheme('{modo}')")
        padrao[modo] = pg.evaluate(cores)[2:]
    erradas = []
    for tema, escuro in temas:
        for modo in (["dark"] if escuro else ["light", "dark"]):
            pg.evaluate(f"applyTheme('{modo}'); setSkinColors('{tema}')")
            ok, mid, cb_ok, cb_mid = pg.evaluate(cores)
            if [ok, mid] != [cb_ok, cb_mid] or [cb_ok, cb_mid] != padrao["dark" if escuro else modo]:
                erradas.append(f"{tema} ({modo}): --ok {ok}, --mid {mid}; esperado {padrao['dark' if escuro else modo]}")
    # aparência criada no painel (cores no estilo da própria página) também obedece
    pg.evaluate("""setCustomLooks([{ id: 'teste-cor', nome: 'Teste', claro: { bg: '#ffffff', ink: '#111111', mute: '#555555', line: '#cccccc',
      surf: '#eeeeee', key: '#dddddd', ok: '#00aa00', mid: '#dddd00', no: '#777777', face: '#ffffff' }, escuro: { bg: '#000000',
      ink: '#eeeeee', mute: '#aaaaaa', line: '#333333', surf: '#111111', key: '#222222', ok: '#00aa00', mid: '#dddd00', no: '#444444',
      face: '#111111' } }]); applyTheme('light'); setSkinColors('teste-cor')""")
    ok, mid, cb_ok, cb_mid = pg.evaluate(cores)
    if [ok, mid] != padrao["light"]:
        erradas.append(f"aparência do painel: --ok {ok}, --mid {mid}")
    t.confere(not erradas, "alto contraste ignorado em:\n  " + "\n  ".join(erradas))
    pg.evaluate("a11y.cb = false; applyAccessibility(); setSkinColors('natal')")
    t.confere(pg.evaluate(cores)[1] != padrao["light"][1], "sem alto contraste, o tema mantém as próprias cores")


def teste_texto_grande_cresce_um_quarto_e_respeita_o_aparelho(t):
    """Os textos estão em rem: "Texto grande" deixa tudo cerca de 125% e o tamanho de letra do
    aparelho (html maior) também vale. Casas e teclas ficam de fora (o tabuleiro se ajusta)."""
    pg = t.pagina()
    tamanho = "parseFloat(getComputedStyle(document.querySelector('#info') || document.body).fontSize)"
    normal = pg.evaluate(tamanho)
    tecla = pg.evaluate("parseFloat(getComputedStyle(document.querySelector('#kb .k')).fontSize)")
    pg.evaluate("a11y.text = 'lg'; applyAccessibility()")
    grande = pg.evaluate(tamanho)
    t.confere(1.2 <= grande / normal <= 1.3, f"texto grande a cerca de 125% ({normal} → {grande})")
    t.confere(pg.evaluate("parseFloat(getComputedStyle(document.querySelector('#kb .k')).fontSize)") <= tecla * 1.25,
              "a tecla cresce pouco")
    pg.evaluate("a11y.text = 'md'; applyAccessibility(); document.documentElement.style.fontSize = '200%'")
    t.confere(pg.evaluate(tamanho) >= normal * 1.9, "letra do aparelho maior: o texto acompanha")


def teste_tela_estreita_com_texto_grande_sem_nada_cortado(t):
    """320 px com texto grande: o botão de modo fica só com o nome (sem o "Modos"; o nome acessível
    continua), nada passa da largura, as abas das Estatísticas rolam de lado, com sombra indicando que há mais,
    e os atalhos das Configurações também rolam de lado sem alargar a janela."""
    pg = t.pagina(largura=320, altura=568)
    pg.evaluate("a11y.text = 'lg'; applyAccessibility(); fitBoard()")
    pg.wait_for_timeout(200)
    t.confere(pg.is_hidden("#modes .modo-tx"), "sem o \"Modos\" em 320 px com texto grande")
    t.confere(pg.get_attribute("#modes [data-more]", "aria-label").startswith("Modo: Clássico. Trocar de modo"), "nome acessível completo")
    cortados = pg.evaluate("""[...document.querySelectorAll('#modes .modo-nome, #modes .tam-chip, .pilula, .hb b, .topbar .brand')]
      .filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim())""")
    t.igual(cortados, [], "rótulos cortados")
    t.confere(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "nada passa da largura da tela")
    pg.evaluate("showStats()")
    pg.wait_for_timeout(300)
    abas = pg.evaluate("""(() => { const s = document.querySelector('.stabs'), cs = getComputedStyle(s);
      return { rola: s.scrollWidth > s.clientWidth, overflow: cs.overflowX, sombra: cs.backgroundImage.includes('radial-gradient') }; })()""")
    t.confere(abas["overflow"] == "auto" and abas["sombra"], f"abas com rolagem e sombra na borda: {abas}")
    pg.evaluate("showSettings()")
    pg.wait_for_timeout(300)
    atalhos = pg.evaluate("""(() => { const n = document.querySelector('#md .pn-atalhos'), md = document.getElementById('md');
      return { rola: n.scrollWidth > n.clientWidth, overflow: getComputedStyle(n).overflowX, larga: md.scrollWidth > md.clientWidth + 1 }; })()""")
    t.confere(atalhos["rola"] and atalhos["overflow"] == "auto" and not atalhos["larga"], f"atalhos rolam de lado: {atalhos}")
    pg.set_viewport_size({"width": 390, "height": 844})
    pg.evaluate("closeModal(); a11y.text = 'md'; applyAccessibility()")
    pg.wait_for_timeout(200)
    t.confere(pg.is_visible("#modes .modo-tx"), "com espaço, o \"Modos\" volta")


def teste_alvos_de_toque_de_pelo_menos_32_px(t):
    """Ícones do cabeçalho, fechar dos avisos, Recordes e Recomeçar do Speedrun, copiar ID e a
    categoria do Speedrun: área de toque (o botão ou o ::before em volta) de pelo menos 32 px."""
    pg = t.pagina(largura=320, altura=568)
    pg.evaluate("""showAnnouncementBar({ id: 'alvo', titulo: 'Aviso', texto: 'Texto' });
      const d = document.createElement('div'); d.innerHTML = '<button class="acct-id">#K7Q102</button><button class="rk-flag">⚑</button>';
      document.querySelector('.app').append(d);""")
    pg.evaluate("setMode('corrida')")
    pg.wait_for_selector(".cr-cat")
    medidas = pg.evaluate("""[...document.querySelectorAll('.topbar .ib:not([hidden]), .ann-x, .cr-ic, .cr-cat, .acct-id, .rk-flag')].map(e => {
      const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::before');
      const w = a.content !== 'none' && a.position === 'absolute' ? Math.max(r.width, parseFloat(a.width)) : r.width;
      const h = a.content !== 'none' && a.position === 'absolute' ? Math.max(r.height, parseFloat(a.height)) : r.height;
      return [e.className, Math.round(w), Math.round(h)]; })""")
    t.confere(len(medidas) >= 9, f"mediu os botões: {medidas}")
    pequenos = [m for m in medidas if m[1] < 32 or m[2] < 32]
    t.igual(pequenos, [], "alvos menores que 32 px")
    t.igual(pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--alvo-min').trim()"), "32px", "token --alvo-min")


def teste_entregue_tem_apoio_mas_sem_oferta_de_sem_anuncios(t):
    """Como o jogo é entregue (config.js: DONATION.semAnuncios false): o apoio pelo Pix e pelos links
    fica à vista, mas a escolha "Sem anúncios" e a faixa da promoção não aparecem."""
    pg = t.contexto().new_page()
    pg.goto(t.url)
    pg.wait_for_function(t.PRONTO, timeout=15000)
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("DONATION.semAnuncios"), False, "config: oferta de sem anúncios desligada")
    t.igual(pg.evaluate("hasDonationMethods()"), True, "o apoio segue ligado")
    t.confere(pg.is_visible("#bSupport"), "coração de apoio no topo")
    pg.evaluate("closeModal(); showDonation()")
    pg.wait_for_timeout(300)
    t.igual(pg.locator("#md [data-pix-choice='sem']").count(), 0, "sem a escolha \"Sem anúncios\" no Pix")
    t.igual(pg.locator("#md [data-pix-choice='livre']").count(), 0, "sem a escolha de valor (oferta desligada)")
    t.confere(pg.locator("#md [data-copy-pix]").count() == 1, "o Pix segue disponível")
