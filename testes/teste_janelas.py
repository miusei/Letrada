"""Janelas para teclado e leitor de tela, fim de partida, campos e avisos rápidos."""


def _dentro_da_janela(pg):
    return pg.evaluate("document.getElementById('md').contains(document.activeElement)")


def teste_foco_preso_na_janela_e_volta_ao_fechar(t):
    """Ao abrir, o foco entra e o fundo fica inerte; o Tab não sai; o Esc fecha e o foco volta ao botão."""
    pg = t.pagina()
    pg.click("#bStats")
    pg.wait_for_timeout(200)
    t.confere(_dentro_da_janela(pg), "o foco entra na janela ao abrir")
    t.igual(pg.evaluate("document.getElementById(document.getElementById('md').getAttribute('aria-labelledby')).textContent"),
            "Estatísticas", "a janela tem o nome do título")
    t.confere(pg.evaluate("document.querySelector('.app').inert && document.getElementById('sobre').inert"),
              "o jogo e o texto Sobre ficam inertes por trás da janela")
    for i in range(25):
        pg.keyboard.press("Tab")
        t.confere(_dentro_da_janela(pg), f"Tab nº {i + 1} saiu da janela")
    for i in range(5):
        pg.keyboard.press("Shift+Tab")
        t.confere(_dentro_da_janela(pg), f"Shift+Tab nº {i + 1} saiu da janela")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    t.confere(not pg.evaluate("isModalOpen()"), "Esc fecha a janela")
    t.igual(pg.evaluate("document.activeElement.id"), "bStats", "o foco volta ao botão que abriu")
    t.confere(not pg.evaluate("document.querySelector('.app').inert"), "o jogo volta a responder")
    # quem usa o Tab: o Enter no botão abre a janela (e não envia o palpite)
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("isModalOpen()") and "Estatísticas" in t.texto_modal(pg), "Enter no botão focado pelo Tab abre a janela")
    pg.keyboard.press("Escape")
    # digitou o palpite: o Enter volta a enviar
    pg.keyboard.type(t.outra_palavra(pg))
    pg.keyboard.press("Enter")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("game.g.length"), 1, "depois de digitar, o Enter envia o palpite")


def teste_redesenho_mantem_o_foco_e_abas_com_setas(t):
    """Trocar de aba pelas setas mantém o foco na aba; as abas apontam para o painel (Estatísticas)."""
    pg = t.pagina()
    pg.click("#bStats")
    pg.click("#md [data-stats-tab=colecao]")
    pg.wait_for_timeout(200)
    pg.focus("#md [role=tab][aria-selected=true]")
    primeira = pg.evaluate("document.activeElement.textContent")
    pg.keyboard.press("ArrowRight")
    pg.wait_for_timeout(200)
    ativa = pg.evaluate("[document.activeElement.getAttribute('role'), document.activeElement.getAttribute('aria-selected'), document.activeElement.textContent]")
    t.confere(ativa[0] == "tab" and ativa[1] == "true" and ativa[2] != primeira, f"a seta leva à próxima aba, com foco: {ativa}")
    pg.keyboard.press("ArrowLeft")
    pg.wait_for_timeout(200)
    t.igual(pg.evaluate("document.activeElement.textContent"), primeira, "a seta para a esquerda volta")
    painel = pg.evaluate("""(() => { const tab = document.querySelector('#md [role=tab][aria-selected=true]');
      const p = document.getElementById(tab.getAttribute('aria-controls'));
      return [!!p && p.getAttribute('role'), tab.tabIndex, [...document.querySelectorAll('#md [role=tab]')].filter(x => x.tabIndex === 0).length]; })()""")
    t.igual(painel, ["tabpanel", 0, 1], "aba ligada ao painel e só a marcada no Tab")
    # abrir as Estatísticas com o teclado: o h1 da página existe e é um só
    t.igual(pg.evaluate("document.querySelectorAll('h1').length"), 1, "um h1 na página")
    t.igual(pg.evaluate("document.querySelector('h1').textContent.trim()"), "Letrada", "o h1 é o nome do jogo")


def teste_casas_jogadas_com_estado_e_grade_valida(t):
    """Cada casa jogada diz a letra e o estado; toda linha da grade só tem casas (gridcell)."""
    pg = t.pagina()
    t.palpitar(pg, t.outra_palavra(pg))
    info = pg.evaluate("""(() => {
      const rows = [...document.querySelectorAll('#board [role=row]')];
      const ruins = rows.flatMap(r => [...r.children]).filter(c => c.getAttribute('role') !== 'gridcell').length;
      const jogada = rows[0];
      return { board: document.getElementById('board').getAttribute('role'), ruins,
        linha: jogada.getAttribute('aria-label'), casas: [...jogada.children].map(c => c.getAttribute('aria-label')) };
    })()""")
    t.igual(info["board"], "grid", "tabuleiro é uma grade")
    t.igual(info["ruins"], 0, "toda linha só tem gridcell")
    t.confere(info["linha"].startswith("Palpite 1: "), f"a linha diz qual palpite é: {info['linha']!r}")
    t.confere(all(c and ", " in c and c.split(", ")[1] in ("certa", "em outra posição", "não está") for c in info["casas"]),
              f"cada casa com letra e estado: {info['casas']}")
    pg.evaluate("setMode('dupla')")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("document.getElementById('board').getAttribute('role')"), "group", "vários tabuleiros: grupo de grades")


def teste_derrota_deixa_a_resposta_sob_o_tabuleiro(t):
    """Depois de perder e fechar a janela, "A palavra era X · Ver significado" continua à vista."""
    pg = t.pagina()
    while not pg.evaluate("game.over"):
        t.palpitar(pg, t.outra_palavra(pg), esperar=3000)
    resposta = pg.evaluate("wordDisplay(game.ans)")
    pg.evaluate("closeModal()")
    t.confere(f"A palavra era {resposta}" in pg.inner_text("#log"), f"resposta sob o tabuleiro: {pg.inner_text('#log')!r}")
    pg.click("#log [data-answer-meaning]")
    pg.wait_for_timeout(300)
    t.confere(resposta in t.texto_modal(pg), "Ver significado abre o verbete da resposta")
    pg.click("#md [data-end-back]")
    pg.wait_for_timeout(300)
    t.confere("Não foi dessa vez" in t.texto_modal(pg), "Ver o resultado volta à janela do fim")
    pg.evaluate("closeModal(); newGame()")
    pg.wait_for_timeout(300)
    t.confere("A palavra era" not in pg.inner_text("#log"), "a linha some na partida seguinte")


def teste_janela_do_fim_em_ordem_fixa(t):
    """Fim curto: etiqueta e título, cartão do resultado, Compartilhar (principal, largura toda), o
    Clássico e a imagem lado a lado, os 4 números, as linhas que abrem detalhes e os links no pé."""
    pg = t.pagina(inicio=True)
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    ordem = pg.evaluate("""(() => {
      const md = document.getElementById('md');
      const pos = sel => { const el = md.querySelector(sel); return el ? [...md.querySelectorAll('*')].indexOf(el) : -1; };
      return ['.end-eti', 'h2', '.end-res', '.end-top', '[data-share-image]', '.end-nums', '.end-sig', '.end-est',
        '.sugere-modo', '.end-links'].map(pos);
    })()""")
    t.confere(all(x >= 0 for x in ordem) and ordem == sorted(ordem), f"ordem do fim da Palavra do dia: {ordem}")
    t.confere(pg.inner_text("#md .end-eti").upper().startswith("PALAVRA DO DIA N"), "etiqueta com o número do dia")
    t.igual(pg.evaluate("document.querySelector('#md .end-top .btn.pri').dataset.share !== undefined"), True,
            "Compartilhar é o principal na Palavra do dia")
    caixas = pg.evaluate("""(() => { const r = s => document.querySelector('#md ' + s).getBoundingClientRect();
      const pri = r('.end-top .btn.pri'), cla = r('[data-exit]'), img = r('[data-share-image]'), top = r('.end-top');
      return { largura: Math.abs(pri.width - top.width) < 2, lado: Math.abs(cla.top - img.top) < 2 && cla.right <= img.left,
               abaixo: cla.top >= pri.bottom, imgNome: document.querySelector('#md [data-share-image]').getAttribute('aria-label') }; })()""")
    t.igual(caixas, {"largura": True, "lado": True, "abaixo": True, "imgNome": "Compartilhar como imagem"},
            "Compartilhar na largura toda; Clássico e imagem lado a lado embaixo")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md .end-nums span')].map(s => s.textContent)"),
            ["Sequência", "Vitórias", "Melhor", "Próxima"], "a linha de 4 números")
    t.confere(pg.inner_text("#md .end-prox b").count(":") == 2, "Próxima com a contagem")
    t.confere(pg.locator("#md .end-pal span").count() == 5 and pg.locator("#md .end-sq i").count() == 5,
              "a palavra em casas pequenas e os quadradinhos")
    t.confere("em 1 de 6 tentativas" in pg.inner_text("#md .end-sum"), pg.inner_text("#md .end-sum"))
    # as linhas abrem no lugar, uma de cada vez
    t.confere(not pg.evaluate("[...document.querySelectorAll('#md details.end-row')].some(d => d.open)"), "linhas fechadas")
    t.confere("Próxima conquista" not in t.texto_modal(pg), "a próxima conquista fica dentro de Estatísticas")
    pg.click("#md .end-est summary")
    t.confere(pg.locator("#md .end-est .end-rank [data-ranking]").count() == 1, "ranking num cartão só, nas Estatísticas")
    t.confere(pg.is_visible("#md .end-est .dist"), "o gráfico de acertos")
    t.confere("Próxima conquista" in t.texto_modal(pg) and "Constância" in t.texto_modal(pg), "mostra a próxima conquista")
    t.confere("Aparência" in t.texto_modal(pg), "na primeira vitória, onde trocar o visual")
    pg.click("#md .end-sig summary")
    t.confere(pg.evaluate("document.querySelector('#md .end-sig').open && !document.querySelector('#md .end-est').open"),
              "abrir o significado fecha as estatísticas")
    t.confere(pg.is_visible("#md .end-sig .verbete"), "o verbete aparece")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md .end-links .end-link')].map(b => b.textContent.trim())"),
            ["Algo errado?", "Apoie o Letrada"], "links pequenos no pé")


def teste_fim_curto_cabe_sem_rolar(t):
    """No 390×844, vitória e derrota cabem na primeira tela, sem rolar (linhas fechadas)."""
    pg = t.pagina(inicio=True)
    t.palpitar(pg, t.outra_palavra(pg))
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    medida = "(() => { const md = document.getElementById('md'); return [md.scrollHeight, md.clientHeight, md.getBoundingClientRect().bottom <= innerHeight]; })()"
    altura, visivel, dentro = pg.evaluate(medida)
    t.confere(altura <= visivel + 1 and dentro, f"Palavra do dia sem rolar: {altura} > {visivel}")
    pg.evaluate("closeModal(); setMode('classic')")
    pg.wait_for_timeout(300)
    for _ in range(pg.evaluate("availableRows()")):
        t.palpitar(pg, t.outra_palavra(pg), esperar=3800)
    t.confere("Não foi dessa vez" in t.texto_modal(pg), "perdeu")
    altura, visivel, dentro = pg.evaluate(medida)
    t.confere(altura <= visivel + 1 and dentro, f"derrota do Clássico sem rolar: {altura} > {visivel}")
    t.confere(pg.inner_text("#md .end-res").startswith("A palavra era"), "na derrota, a palavra aparece")
    t.igual(pg.get_attribute("#md .end-top .btn.pri", "data-new"), "", "no Clássico, Nova partida é o principal")
    t.confere(pg.locator("#md .end-top [data-share]").count() == 1 and pg.locator("#md .end-sug").count() == 0,
              "Compartilhar ao lado; sem sugestão do dia fora da Palavra do dia")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md .end-nums span')].pop().textContent"), "Partidas",
            "fora da Palavra do dia, o 4º número é o de partidas")
    pg.click("#md .end-sig summary")
    t.confere(pg.is_visible("#md .end-sig .verbete"), "\"O que significa\" faz o papel do Ver significado")


def teste_fim_da_palavra_do_dia_sugere_um_modo(t):
    """A sugestão do dia (suggestedModeOfDay, em js/tela.js) é a última linha do fim, só na Palavra do
    dia, e abre o modo com um toque. No Clássico ela não aparece."""
    pg = t.pagina(inicio=True)
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    ordem = pg.evaluate("""(() => {
      const md = document.getElementById('md'), todos = [...md.querySelectorAll('*')];
      return ['.end-top', '.end-nums', '.end-est', '.sugere-modo', '.end-links'].map(s => todos.indexOf(md.querySelector(s)));
    })()""")
    t.confere(all(x >= 0 for x in ordem) and ordem == sorted(ordem), f"sugestão como última linha: {ordem}")
    t.igual(pg.locator("#md .sugere-modo").count(), 1, "uma sugestão só")
    t.confere(pg.inner_text("#md .sugere-modo").startswith("Hoje experimente:"), "o texto da sugestão")
    alvo = pg.evaluate("document.querySelector('#md .sugere-modo [data-pick]').getBoundingClientRect().height")
    t.confere(alvo >= 44, f"a linha da sugestão tem alvo de toque de 44 px: {alvo}")
    t.igual(pg.get_attribute("#md .sugere-modo [data-pick]", "data-pick"), pg.evaluate("suggestedModeOfDay().id"), "o modo do dia")
    modo = pg.get_attribute("#md .sugere-modo [data-pick]", "data-pick")
    pg.click("#md .sugere-modo [data-pick]")
    pg.wait_for_function("!isModalOpen()")
    t.igual(pg.evaluate("game.mode"), modo, "o toque abre o modo sugerido")
    # no Clássico, o fim não sugere modo
    pg.evaluate("setMode('classic')")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    t.confere(pg.evaluate("isModalOpen()"), "a janela do fim do Clássico abriu")
    t.igual(pg.locator("#md .sugere-modo").count(), 0, "o Clássico não sugere modo")


def teste_proxima_conquista_nunca_revela_segredo(t):
    """A conquista oculta (Abre-alas) e as secretas nunca aparecem como próxima conquista."""
    pg = t.pagina()
    nome = pg.evaluate("""(() => {
      store.set('stats', {}); store.set('abreAlas', { seq: 9, best: 9 }); store.set('conquistas', {});
      const n = nextAchievement(); return n ? n.name : null; })()""")
    t.igual(nome, None, "só a oculta perto do fim: nenhuma próxima conquista")
    nomes = pg.evaluate("ACHIEVEMENTS.filter(a => a.secret || a.hidden).map(a => a.name)")
    pg.evaluate("store.set('stats', { classic: { played: 3, wins: 2, streak: 1, best: 2, dist: { 3: 2 } } })")
    nome = pg.evaluate("nextAchievement().name")
    t.confere(nome not in nomes, f"a próxima conquista não é secreta: {nome}")


def teste_computador_largo_mostra_o_tabuleiro_ao_lado_do_fim(t):
    """No computador (≥ 1100 px), a janela do fim fica ao lado do tabuleiro (na coluna da direita até
    1279 px; na da esquerda, sobre os modos, de 1280 px em diante) e o tabuleiro fica à vista."""
    pg = t.pagina(largura=1366, altura=768)
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    lado = pg.evaluate("""(() => { const md = document.getElementById('md').getBoundingClientRect(), b = document.getElementById('board').getBoundingClientRect();
      return md.left >= b.right || md.right <= b.left; })()""")
    t.confere(lado, "a janela do fim não cobre o tabuleiro")
    pg.set_viewport_size({"width": 390, "height": 844})
    pg.wait_for_timeout(200)
    caixa = pg.evaluate("(() => { const r = document.getElementById('md').getBoundingClientRect(); return [r.left >= 0, r.right <= innerWidth]; })()")
    t.igual(caixa, [True, True], "no celular a janela continua inteira na tela")


def teste_compartilhar_usa_o_sistema_no_celular(t):
    """No celular, Compartilhar abre o compartilhamento do sistema; sem ele, copia."""
    pg = t.pagina()
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    pg.evaluate("""navigator.share = async d => { window.__compartilhado = d.text; };
      const original = window.matchMedia.bind(window);
      window.matchMedia = q => (q === '(pointer: coarse)' ? { matches: true, addEventListener() {} } : original(q));""")
    pg.click("#md [data-share]")
    pg.wait_for_timeout(200)
    t.confere((pg.evaluate("window.__compartilhado") or "").startswith("Letrada"), "o texto vai para o compartilhamento do sistema")


def teste_campos_com_rotulo_e_enter(t):
    """Código da sala: rótulo ligado, teclas do celular e erro logo abaixo do campo; Enter tenta entrar."""
    pg = t.pagina()
    pg.evaluate("showOnlineSetup('coop')")
    pg.wait_for_timeout(300)
    attrs = pg.evaluate("""(() => { const i = document.getElementById('jcode');
      return [!!document.querySelector('label[for=jcode]'), i.getAttribute('enterkeyhint'), i.getAttribute('inputmode'),
              !!document.querySelector('label[for=onName]')]; })()""")
    t.igual(attrs, [True, "go", "text", True], "rótulos e teclas do celular")
    pg.fill("#jcode", "AB")
    pg.press("#jcode", "Enter")
    pg.wait_for_timeout(200)
    erro = pg.evaluate("""(() => { const i = document.getElementById('jcode'), e = document.getElementById(i.getAttribute('aria-describedby'));
      return [i.getAttribute('aria-invalid'), e && e.textContent, e && e.getBoundingClientRect().top > i.getBoundingClientRect().bottom - 1]; })()""")
    t.igual(erro, ["true", "O código tem 5 letras ou números", True], "erro do código logo abaixo do campo")
    pg.type("#jcode", "C")
    t.igual(pg.evaluate("document.getElementById('jcode').getAttribute('aria-invalid')"), "false", "o erro some ao digitar")


def teste_avisos_iguais_nao_se_repetem(t):
    """Um aviso igual a outro que ainda está na tela não aparece de novo."""
    pg = t.pagina()
    pg.evaluate("toast('Vez de Beto'); toast('Vez de Beto'); toast('Outro aviso')")
    t.igual(pg.evaluate("[...document.querySelectorAll('#toasts .toast')].map(x => x.textContent)"),
            ["Vez de Beto", "Outro aviso"], "avisos na tela")


def teste_como_jogar_curto_termina_no_botao_de_jogar(t):
    """Como jogar da primeira visita: sem créditos nem "Avisar", com "Jogar a Palavra do dia"."""
    pg = t.pagina(inicio=True)
    pg.evaluate("showHelp()")
    texto = t.texto_modal(pg)
    t.confere("licenças" not in texto and pg.locator("#md [data-feedback]").count() == 0, "sem créditos nem Avisar")
    t.igual(pg.inner_text("#md .pn-pe .btn.pri"), "Jogar a Palavra do dia", "botão principal no fim")
    pg.click("#md .pn-pe .btn.pri")
    t.confere(not pg.evaluate("isModalOpen()"), "o botão fecha e deixa jogar")
    pg.evaluate("showHelp(true)")
    t.confere("licenças" in t.texto_modal(pg), "a versão completa continua com os créditos")


# ---------- painéis (openPanel) e confirmação curta (confirmDialog), em js/paineis.js ----------

def _secao_no_alto(pg, secao):
    """Distância (px) entre o alto da área que rola do painel e o alto da seção."""
    return pg.evaluate(f"""(() => {{ const a = document.querySelector('#md .pn-corpo').getBoundingClientRect();
      return Math.round(document.getElementById('pn-{secao}').getBoundingClientRect().top - a.top); }})()""")


def teste_painel_cabecalho_fixo_atalhos_foco_e_esc(t):
    """Painel (Configurações): título em Fraunces, fechar com 40 px à vista e 44 de toque, cabeçalho fixo
    ao rolar, atalho que leva à seção e a marca, seção à vista marcada ao rolar, foco preso, Esc fecha e o
    foco volta ao ☰."""
    pg = t.pagina()
    t.menu(pg, "Configurações")
    t.confere(pg.evaluate("document.getElementById('ov').classList.contains('ov-painel')"), "abre como painel")
    t.confere(_dentro_da_janela(pg), "o foco entra no painel")
    t.igual(pg.evaluate("document.activeElement.textContent"), "Configurações", "o foco começa no título")
    t.confere("Fraunces" in pg.evaluate("getComputedStyle(document.querySelector('#md .pn-titulo')).fontFamily"), "título em Fraunces")
    fechar = pg.evaluate("""(() => { const b = document.querySelector('#md .pn-x'), r = b.getBoundingClientRect(),
      a = getComputedStyle(b, '::before'); return [r.width, r.height, parseFloat(a.width), parseFloat(a.height)]; })()""")
    t.confere(min(fechar[:2]) >= 40 and min(fechar[2:]) >= 44, f"fechar com 40 px à vista e 44 de toque: {fechar}")
    t.igual(pg.locator("#md > .x:visible").count(), 0, "um fechar só (o do cabeçalho)")
    topo = pg.evaluate("document.querySelector('#md .pn-topo').getBoundingClientRect().top")
    pg.evaluate("const a = document.querySelector('#md .pn-corpo'); a.scrollTop = a.scrollHeight")
    pg.wait_for_timeout(200)
    t.igual(pg.evaluate("document.querySelector('#md .pn-topo').getBoundingClientRect().top"), topo, "o cabeçalho fica no lugar ao rolar")
    t.confere(pg.evaluate("document.querySelector('#md .pn').classList.contains('pn-rolou')"), "cabeçalho com sombra depois de rolar")
    t.igual(pg.evaluate("document.querySelector('#md [aria-current=true]').dataset.panelGo"), "sobre", "no fim, a última seção marcada")
    pg.click("#md [data-panel-go=acesso]")
    pg.wait_for_function("Math.abs(document.getElementById('pn-acesso').getBoundingClientRect().top - document.querySelector('#md .pn-corpo').getBoundingClientRect().top) < 30")
    t.igual(pg.evaluate("document.querySelector('#md [aria-current=true]').dataset.panelGo"), "acesso", "o atalho marca a seção")
    t.igual(pg.evaluate("document.activeElement.id"), "pn-acesso-t", "o foco vai para o título da seção")
    pg.evaluate("document.querySelector('#md .pn-corpo').scrollTop = 0")
    pg.wait_for_timeout(200)
    t.igual(pg.evaluate("document.querySelector('#md [aria-current=true]').dataset.panelGo"), "jogo", "rolando, marca a seção à vista")
    t.igual(pg.evaluate("document.querySelectorAll('#md [aria-current=true]').length"), 1, "um atalho marcado de cada vez")
    for i in range(40):
        pg.keyboard.press("Tab")
        t.confere(_dentro_da_janela(pg), f"Tab nº {i + 1} saiu do painel")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    t.confere(not pg.evaluate("isModalOpen()"), "Esc fecha o painel")
    t.igual(pg.evaluate("document.activeElement.id"), "bMenu", "o foco volta ao ☰")
    t.confere(not pg.evaluate("document.getElementById('ov').classList.contains('ov-painel')"), "o jeito de painel sai ao fechar")
    # "‹ Voltar" opcional e painel sem atalhos
    pg.evaluate("""openPanel({ title: 'Teste', back: 'Configurações', onBack: () => { window.voltou = 1; },
      body: panelSection('Uma', panelRow({ title: 'Linha', sub: 'Apoio', attrs: 'data-linha-teste' })) })""")
    t.confere(pg.locator("#md .pn-atalhos").count() == 0, "sem nav, sem fila de atalhos")
    altura = pg.evaluate("document.querySelector('#md .pn-linha').getBoundingClientRect().height")
    t.confere(altura >= 56, f"linha com 56 px ou mais ({altura})")
    pg.click("#md [data-panel-back]")
    t.igual(pg.evaluate("window.voltou"), 1, "o voltar chama onBack")


def teste_confirmacao_curta_com_foco_em_cancelar_quando_perigosa(t):
    """confirmDialog: alertdialog com nome e descrição; perigosa com o foco em Cancelar e o botão em
    --perigo; Esc fecha e o foco volta; não perigosa começa no botão de confirmar."""
    pg = t.pagina()
    pg.focus("#bStats")
    pg.evaluate("""confirmDialog({ title: 'Abandonar esta partida?', text: 'Ela conta como derrota.', confirm: 'Abandonar',
      cancel: 'Continuar jogando', danger: true, onConfirm: () => { window.confirmou = 1; } })""")
    info = pg.evaluate("""(() => { const md = document.getElementById('md');
      return [md.getAttribute('role'), document.getElementById(md.getAttribute('aria-labelledby')).textContent,
        document.getElementById(md.getAttribute('aria-describedby')).textContent, document.activeElement.textContent.trim(),
        getComputedStyle(md.querySelector('[data-cf-ok]')).backgroundColor]; })()""")
    t.igual(info[:4], ["alertdialog", "Abandonar esta partida?", "Ela conta como derrota.", "Continuar jogando"],
            "alertdialog com título, frase e foco em Cancelar")
    perigo = pg.evaluate("(() => { const i = document.createElement('i'); i.style.color = 'var(--perigo)'; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; })()")
    t.igual(info[4], perigo, "botão perigoso em --perigo")
    for i in range(6):
        pg.keyboard.press("Tab")
        t.confere(_dentro_da_janela(pg), f"Tab nº {i + 1} saiu da confirmação")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    t.confere(not pg.evaluate("isModalOpen()") and not pg.evaluate("window.confirmou"), "Esc fecha sem confirmar")
    t.igual(pg.evaluate("document.activeElement.id"), "bStats", "o foco volta a quem abriu")
    pg.evaluate("confirmDialog({ title: 'Usar a dica?', text: 'Custa 1 ponto.', confirm: 'Usar', onConfirm: () => { window.confirmou = 2; } })")
    t.igual(pg.evaluate("document.activeElement.dataset.cfOk"), "", "não perigosa: o foco começa em confirmar")
    pg.click("#md [data-cf-ok]")
    t.confere(pg.evaluate("window.confirmou") == 2 and not pg.evaluate("isModalOpen()"), "confirmar fecha e faz a ação")
    pg.click("#bStats")
    t.igual(pg.get_attribute("#md", "role"), "dialog", "a próxima janela volta a ser dialog")
    t.confere(pg.get_attribute("#md", "aria-describedby") is None, "sem descrição sobrando")


def teste_todas_as_perguntas_usam_a_confirmacao_curta(t):
    """Abandonar, trocar o tamanho, usar a dica, sair do versus, recomeçar e zerar o Speedrun, importar o
    progresso, encerrar o torneio e sair da chave: todas abrem o confirmDialog (alertdialog, descrito pela
    frase); as perigosas com o foco em Cancelar e o botão vermelho."""
    pg = t.pagina()
    t.palpitar(pg, t.outra_palavra(pg))
    casos = [
        ("startNewFromHeader()", "Abandonar esta partida?", True),
        ("store.del('dicaSemPerguntar'); askHint('letter')", "Usar a dica?", False),
        ("confirmLeaveMatch(() => {})", "Sair da partida?", True),
        ("confirmRaceReset('5-5', '5 palavras · 5 letras', closeModal)", "Zerar recordes?", True),
        ("confirmImportBackup(parseBackup(backupCode()))", "Importar progresso?", True),
        ("store.set('localTour', { players: ['Ana', 'Bia'], rounds: 3, round: 1, turn: 0, scores: [8, 5], done: false }); confirmEndLocalTournament()", "Encerrar o torneio?", True),
        ("confirmLeaveBracket({ nome: 'Turma', codigo: 'K7Q2PX', dono: false }, 'K7Q2PX')", "Sair da chave?", True),
    ]
    for js, titulo, perigosa in casos:
        pg.evaluate(f"closeModal(); {js}")
        pg.wait_for_timeout(150)
        estado = pg.evaluate("""(() => { const md = document.getElementById('md');
          return [document.getElementById('ov').classList.contains('ov-confirmar'), md.getAttribute('role'),
            !!md.getAttribute('aria-describedby'), md.querySelector('.cf-titulo') && md.querySelector('.cf-titulo').textContent,
            document.activeElement.hasAttribute('data-cf-cancel'), !!md.querySelector('[data-cf-ok].perigo')]; })()""")
        t.igual(estado[:4], [True, "alertdialog", True, titulo], f"{titulo}: confirmação curta")
        t.igual(estado[4:], [perigosa, perigosa], f"{titulo}: foco em Cancelar e botão vermelho só se for perigosa")
    pg.evaluate("closeModal(); store.set('localTour', { players: ['Ana', 'Bia'], rounds: 3, round: 1, turn: 0, scores: [8, 5], done: false }); confirmEndLocalTournament()")
    pg.click("#md [data-cf-cancel]")
    t.confere(pg.locator("#md [data-local-end]").count() == 1, "Cancelar volta para o torneio")


def teste_janelas_secundarias_no_padrao_de_painel(t):
    """Speedrun, Recordes, Personalizar, Lembrete, Sugestão ou erro, Respostas, Guardar progresso, Torneios e
    Como jogar abrem como painel (cabeçalho fixo); os formulários têm o botão principal fixo no pé, à vista
    sem rolar, e os Torneios têm as abas no cabeçalho."""
    pg = t.pagina()
    telas = [
        ("showRaceSetup()", "Speedrun", "[data-cr-ok]"), ("showRaceRecords()", "Recordes", ""),
        ("showSoloRules()", "Personalizar", "[data-go]"), ("showReminder()", "Lembrete diário", "[data-rm-on]"),
        ("showFeedback(null, closeModal, '')", "Sugestão ou erro", "[data-fb-send]"),
        ("showReplies([{ id: 1, tipo: 'erro', texto: 'a', resposta: 'b', criado: '2026-12-10', respondida_em: '2026-12-11' }], true)", "Você recebeu uma resposta", "[data-close]"),
        ("showBackup()", "Guardar progresso", ""), ("showTournaments('aparelho')", "Torneios", ""),
        ("showHelp()", "Como jogar", "[data-close]"),
    ]
    for js, titulo, pe in telas:
        pg.evaluate(f"closeModal(); {js}")
        pg.wait_for_timeout(150)
        t.confere(pg.evaluate("document.getElementById('ov').classList.contains('ov-painel')"), f"{titulo}: abre como painel")
        t.igual(pg.inner_text("#md .pn-titulo"), titulo, f"{titulo}: título no cabeçalho")
        if pe:
            visivel = pg.evaluate(f"""(() => {{ const b = document.querySelector('#md .pn-pe {pe}'); if (!b) return false;
              const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.height >= 44; }})()""")
            t.confere(visivel, f"{titulo}: botão principal fixo no pé, à vista e com 44 px")
    pg.evaluate("closeModal(); showTournaments('oficiais')")
    t.confere(pg.locator("#md .pn-topo [role=tab]").count() == 3, "Torneios: as três abas no cabeçalho fixo")
    pg.click("#md .pn-topo [data-ttab=aparelho]")
    rotulo = pg.evaluate("""(() => { const b = document.getElementById('tourBody'), a = document.querySelector('#md [data-ttab=aparelho]');
      return [a.getAttribute('aria-selected'), b.getAttribute('aria-labelledby') === a.id, a.getAttribute('aria-controls')]; })()""")
    t.confere(pg.locator("#md [data-local-start]").count() == 1 and rotulo == ["true", True, "tourBody"],
              f"a aba troca o conteúdo e o rótulo do painel da aba: {rotulo}")
    pg.click("#md [data-panel-back]")
    t.confere("Modos de jogo" in t.texto_modal(pg), "o voltar dos Torneios leva aos Modos de jogo")


def teste_comemoracoes_no_cartao_da_base(t):
    """Tema novo, Um recado e Mensagem enviada: o cartão da confirmação (dialog comum, não alertdialog), com
    ícone, título em Fraunces e o botão principal com o foco, que fecha."""
    pg = t.pagina()
    for js, titulo in (("showDevMessage()", "Um recado"),
                       ("messageDialog({ title: 'Mensagem enviada', text: 'Obrigado!', icon: DIALOG_ICONS.check })", "Mensagem enviada")):
        pg.evaluate(f"closeModal(); {js}")
        estado = pg.evaluate("""(() => { const md = document.getElementById('md'), h = md.querySelector('.cf-titulo');
          return [document.getElementById('ov').classList.contains('ov-recado'), md.getAttribute('role'), h.textContent,
            getComputedStyle(h).fontFamily.includes('Fraunces'), !!md.querySelector('.cf-ic'),
            document.activeElement.matches('.btn.pri[data-close]')]; })()""")
        t.igual(estado, [True, "dialog", titulo, True, True, True], f"{titulo}: recado no cartão da base")
        pg.click("#md .cf-btns .btn.pri")
        t.confere(not pg.evaluate("isModalOpen()"), f"{titulo}: o botão principal fecha")


def teste_estatisticas_em_painel_com_abas_e_conquistas_no_desenho(t):
    """Estatísticas no padrão de painel: abas no cabeçalho fixo (ligadas ao corpo), Conquistas com o
    resumo, "Quase lá" com barra, "Conquistadas" com o nível e "Ainda não"; cada conquista aparece uma
    vez, as secretas ficam escondidas e a oculta (Abre-alas) nem aparece; a coleção abre a palavra num
    painel com "‹ Coleção"."""
    pg = t.pagina(largura=360, altura=640)
    pg.evaluate("""closeModal();
      store.set('stats', {classic: {played: 30, wins: 25, streak: 3, best: 6, dist: {'3': 12, '4': 13}},
        daily: {played: 9, wins: 8, streak: 2, best: 4, dist: {'1': 1, '3': 7}}});
      store.set('colecao', '3+sábio 2-praia 1+tigre'); store.set('abreAlas', {seq: 9, best: 9}); checkAchievements(true);""")
    pg.click("#bStats")
    pg.wait_for_timeout(200)
    t.confere(pg.evaluate("document.getElementById('ov').classList.contains('ov-painel')"), "abre como painel")
    t.igual(pg.locator("#md .pn-topo [role=tab]").all_inner_texts(), ["Números", "Coleção (2)", "Conquistas"], "abas no cabeçalho")
    ligacao = pg.evaluate("""(() => { const c = document.querySelector('#md .pn-corpo'), a = document.querySelector('#md [role=tab][aria-selected=true]');
      return [c.getAttribute('role'), a.getAttribute('aria-controls') === c.id, c.getAttribute('aria-labelledby') === a.id]; })()""")
    t.igual(ligacao, ["tabpanel", True, True], "o corpo é o painel da aba marcada")
    t.igual(pg.locator("#md [data-stats-tab=numeros][aria-selected=true]").count(), 1, "começa em Números")
    t.confere(pg.locator("#md #stSel").count() == 1 and pg.locator("#md .pn-num").count() == 4, "modo e os quatro números")
    if pg.evaluate("serverEnabled()"):
        t.igual(pg.locator("#md .pn-linha[data-ranking]").count(), 1, "linha para o ranking")
    pg.click("#md [data-stats-tab=conquistas]")
    pg.wait_for_timeout(200)
    t.igual([s.strip().lower() for s in pg.locator("#md .pn-rotulo").all_inner_texts()], ["quase lá", "conquistadas", "ainda não"],
            "seções na ordem do desenho")
    resumo = pg.inner_text("#md .ach-resumo")
    conta = pg.evaluate("""(() => { const s = savedAchievements(), v = ACHIEVEMENTS.filter(a => !a.hidden || (s[a.id] || [0])[0]);
      return [v.filter(a => (s[a.id] || [0])[0]).length, v.length]; })()""")
    t.confere(f"{conta[0]} de {conta[1]}" in resumo.replace("\n", " "), f"resumo com quantas conquistadas: {resumo!r} {conta}")
    linhas = pg.locator("#md #pn-quase .pn-linha, #md #pn-conquistadas .pn-linha, #md #pn-ainda .pn-linha").count()
    t.igual(linhas, conta[1], "cada conquista aparece uma vez só")
    t.confere(1 <= pg.locator("#md #pn-quase .pn-linha").count() <= 3, "no máximo 3 em Quase lá")
    barras = pg.evaluate("""[...document.querySelectorAll('#md #pn-quase [role=progressbar]')].map(b =>
      [+b.getAttribute('aria-valuenow'), +b.getAttribute('aria-valuemax'), !!b.getAttribute('aria-label')])""")
    t.confere(barras and all(0 < v < m and nome for v, m, nome in barras), f"barras com valor, meta e nome: {barras}")
    t.igual(pg.evaluate("nearAchievements(3).map(n => n.name)"), pg.locator("#md #pn-quase .pn-tx > b").all_inner_texts(),
            "Quase lá: as mais perto do próximo nível (as mesmas da próxima conquista)")
    nivel = pg.locator("#md #pn-conquistadas .ach-tier").first.inner_text()
    t.confere("nível 1 de" in nivel.lower(), f"o nível também para o leitor de tela: {nivel!r}")
    texto = t.texto_modal(pg)
    t.confere("Abre-alas" not in texto and "👀" not in texto, "a oculta não aparece, nem perto do fim")
    t.igual(pg.locator("#md #pn-ainda .ach-secreta").count(), pg.evaluate("ACHIEVEMENTS.filter(a => a.secret && !a.hidden).length"),
            "as secretas ficam como ???")
    t.confere(all(h >= 56 for h in pg.evaluate("[...document.querySelectorAll('#md .pn-cartao .pn-linha')].map(e => e.getBoundingClientRect().height)")),
              "linhas com 56 px ou mais")
    t.confere(pg.evaluate("(() => { const md = document.getElementById('md'); return md.scrollWidth <= md.clientWidth + 1; })()"),
              "nada passa da largura em 360 px")
    # coleção: a palavra abre num painel e "‹ Coleção" volta
    pg.click("#md [data-stats-tab=colecao]")
    pg.click("#md [data-col-day='3']")
    pg.wait_for_timeout(200)
    t.confere(pg.locator("#md [data-painel=palavra] [data-panel-back]").count() == 1 and "Você acertou" in t.texto_modal(pg), "palavra num painel")
    pg.click("#md [data-panel-back]")
    t.igual(pg.get_attribute("#md [data-stats-tab=colecao]", "aria-selected"), "true", "‹ Coleção volta à coleção")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    t.confere(not pg.evaluate("isModalOpen()"), "Esc fecha")
