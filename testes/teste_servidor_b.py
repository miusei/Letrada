"""Testes do servidor (segunda parte; os ajudantes ficam em teste_servidor.py).
Divididos em dois arquivos para a suíte rodar em paralelo."""
import json  # noqa: F401
import re

from playwright.sync_api import TimeoutError as TempoEsgotado

from apoio import JA_JOGOU  # noqa: F401
from teste_servidor import DIA, entrar, _outro_jogador, _ir_para, _abrir_painel, XSS  # noqa: F401


def teste_torneio_oficial(t):
    """Dono cria pelo painel; jogador entra, joga as palavras em sequência e vê a classificação."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    pg.evaluate("closeModal()")
    painel = _abrir_painel(t, ctx, "torneios")
    painel.fill("[data-t-nome]", "Torneio de Natal")
    painel.fill("[data-t-qtd]", "2")
    painel.click("[data-criar-torneio]")
    painel.wait_for_timeout(500)
    t.confere("Torneio de Natal" in painel.inner_text("#conteudo"), "torneio criado no painel")

    pg.reload()
    pg.wait_for_timeout(2600)
    pg.evaluate("closeModal()")
    pg.click("[data-more]")
    pg.click("#md [data-tour-list]")
    pg.wait_for_timeout(600)
    t.confere("Torneio de Natal" in t.texto_modal(pg) and "Aberto" in t.texto_modal(pg) and "TERMINA EM" in t.texto_modal(pg).upper(), "torneio aparece aberto na lista")
    pg.click("[data-tour-play]")
    pg.wait_for_timeout(600)
    t.igual(pg.evaluate("game.mode"), "torneio", "entrou no torneio")
    t.confere("Palavra 1 de 2" in pg.inner_text("#lens"), "mostra a palavra 1 de 2")
    resposta = pg.evaluate("__mockSrv.state.tours[0].palavras[0].n")
    t.palpitar(pg, t.outra_palavra(pg, exceto=[resposta]), esperar=2200)
    t.palpitar(pg, resposta, esperar=3800)
    texto = t.texto_modal(pg)
    t.confere("Você acertou" in texto and "+5" in texto, f"fim da palavra com os pontos: {texto[:160]!r}")
    t.igual(pg.evaluate("store.get('stats', {}).torneio"), None, "torneio não entra nas estatísticas")
    pg.click("[data-tour-next]")
    pg.wait_for_timeout(700)
    t.confere("Palavra 2 de 2" in pg.inner_text("#lens"), "foi para a palavra 2")
    for _ in range(6):
        t.palpitar(pg, t.outra_palavra(pg, exceto=[pg.evaluate("__mockSrv.state.tours[0].palavras[1].n")]), esperar=2200)
    pg.wait_for_timeout(1500)
    pg.click("[data-tour-next]")
    pg.wait_for_timeout(700)
    texto = t.texto_modal(pg)
    t.confere("Torneio de Natal" in texto and "5 pts" in texto, f"classificação no fim: {texto[:200]!r}")
    pg.reload()
    pg.wait_for_timeout(2600)
    t.confere(pg.evaluate("game.mode") != "torneio", "recarregar não fica preso no torneio")


def teste_chave_entre_amigos(t):
    """Cria uma chave de 4, completa com bots, joga a semifinal e a final e vira campeão."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    pg.evaluate("closeModal(); showTournaments('amigos')")
    pg.wait_for_timeout(600)
    pg.fill("#bkName", "Turma da Letra")
    pg.click("#md [data-bracket-new]")
    pg.wait_for_timeout(600)
    texto = t.texto_modal(pg)
    t.confere("Turma da Letra" in texto and "1 de 4 inscritos" in texto, f"chave criada, esperando inscrições: {texto[:160]!r}")
    codigo = pg.evaluate("__mockSrv.state.chaves[0].codigo")
    t.confere(pg.evaluate("[...document.querySelectorAll('.tcode-big span')].map(s => s.textContent).join('')") == codigo,
              "mostra o código para mandar aos amigos")
    pg.evaluate(f"__mockSrv.encherChave('{codigo}'); showBracket('{codigo}')")
    pg.wait_for_timeout(600)
    texto = t.texto_modal(pg)
    t.confere("Sua vez de jogar" in texto and "SEMIFINAL" in texto.upper() and "FINAL" in texto.upper(), f"chaveamento desenhado: {texto[:200]!r}")
    pg.click("#md [data-bk-play]")
    pg.wait_for_timeout(500)
    t.igual(pg.evaluate("game.mode + ':' + game.tor.kind"), "torneio:chave", "entrou no confronto")
    for rodada in (0, 1):
        resposta = pg.evaluate(f"__mockSrv.state.chaves[0].words[{rodada}].n")
        t.palpitar(pg, resposta, esperar=3800)
        t.confere("Você acertou" in t.texto_modal(pg), f"acertou a palavra da rodada {rodada + 1}")
        pg.click("#md [data-bk-back]")
        pg.wait_for_timeout(700)
        if rodada == 0:
            t.confere("Sua vez de jogar · Final" in t.texto_modal(pg), "passou para a final")
            pg.click("#md [data-bk-play]")
            pg.wait_for_timeout(500)
    t.confere("Você foi campeão" in t.texto_modal(pg), "campeão da chave")
    t.igual(pg.evaluate("store.get('stats', {}).torneio"), None, "chave não entra nas estatísticas")


def teste_torneio_neste_aparelho(t):
    """Dois jogadores passando o aparelho, 3 rodadas, sem internet nem conta."""
    ctx = t.contexto()
    pg = t.pagina(ctx)
    pg.evaluate("closeModal(); showTournaments('aparelho')")
    inputs = pg.query_selector_all("[data-local-name]")
    inputs[0].fill("Ana")
    inputs[1].fill("Bia")
    pg.click("#md [data-local-start]")
    t.confere("Vez de Ana" in t.texto_modal(pg), "primeira vez é da Ana")
    for vez in range(6):
        pg.click("#md [data-local-next]")
        pg.wait_for_timeout(300)
        t.igual(pg.evaluate("game.maxH"), 0, "sem dicas no torneio")
        if vez % 2 == 0:       # Ana acerta de primeira, Bia erra tudo
            t.palpitar(pg, t.resposta(pg), esperar=3600)
        else:
            for _ in range(6):
                t.palpitar(pg, t.outra_palavra(pg), esperar=1900)
            pg.wait_for_timeout(1700)
        pg.click("#md [data-local-handoff]")
        pg.wait_for_timeout(300)
    texto = t.texto_modal(pg)
    t.confere("Ana venceu" in texto and "18 pontos" in texto and "0 pontos" in texto, f"pódio no fim: {texto[:200]!r}")
    t.igual(pg.evaluate("store.get('stats', {}).torneio"), None, "torneio local não entra nas estatísticas")


def teste_seguranca_textos_do_servidor_nao_viram_html(t):
    """Nomes vindos do servidor (apelido, chave, torneio, resposta) aparecem como texto, nunca como HTML."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    pg.evaluate("closeModal()")
    pg.evaluate(f"""(() => {{
      const s = __mockSrv.state, me = Object.values(s.players)[0];
      me.nome = {XSS!r};
      s.tours = [{{ id: 1, nome: {XSS!r}, descricao: {XSS!r}, inicio: new Date(Date.now() - 6e4).toISOString(),
        fim: new Date(Date.now() + 864e5).toISOString(), quantidade: 1, insignia: null, palavras: null, partidas: {{}} }}];
      s.chaves = [{{ codigo: 'K77777', nome: {XSS!r}, tamanho: 4, dono: me.id, players: [me.id], comecou: null, partidas: {{}} }}];
    }})()""")
    telas = ["showTournaments('oficiais')", "showTournaments('amigos')", "showBracket('K77777')",
             "showTournamentRanking({id: 1, nome: " + repr(XSS) + ", quantidade: 1})", "showRanking('dia')", "showFriends && showFriends()"]
    for tela in telas:
        pg.evaluate(tela)
        pg.wait_for_timeout(700)
        injetado = pg.evaluate("document.querySelectorAll('#md img[src=x], #md b:not([class])').length && [...document.querySelectorAll('#md b')].some(b => b.textContent === 'X')")
        t.confere(not injetado, f"HTML do servidor virou elemento em {tela}")
        if tela.startswith("showBracket"):
            t.confere("onerror" in t.texto_modal(pg), "o nome aparece escrito, como foi digitado")
    t.igual(pg.evaluate("window.__xss || 0"), 0, "nenhum script de texto do servidor rodou")


def teste_seguranca_paginas_tem_politica_e_painel_nao_abre_em_moldura(t):
    """As três páginas têm política de conteúdo (CSP) e o painel se recusa a rodar dentro de outra página."""
    pg = t.pagina()
    for pagina in ("index.html", "painel.html", "privacidade.html"):
        pg.goto(t.url.replace("index.html", "") + pagina)
        csp = pg.evaluate("document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')?.content || ''")
        if pagina == "index.html":
            # o jogo tem anúncios: o Google só aceita a política com nonce ('strict-dynamic'); toda tag <script> leva o nonce
            nonce = re.search(r"'nonce-([^']+)'", csp)
            t.confere(nonce and "'strict-dynamic'" in csp and "object-src 'none'" in csp, f"CSP com nonce em {pagina}")
            estaticos = pg.evaluate(f"[...document.querySelectorAll('script')].filter(s => s.nonce !== {nonce.group(1)!r} && s.outerHTML.includes('nonce=')).length")
            t.igual(estaticos, 0, "o nonce das tags confere com o da política")
            html = open("index.html", encoding="utf-8").read()
            t.igual(len(re.findall(r"<script(?![^>]*nonce=)", html)), 0, "toda tag <script> do index.html tem o nonce")
        else:
            t.confere("script-src 'self'" in csp and "object-src 'none'" in csp and "unsafe-eval" not in csp, f"CSP em {pagina}")
        t.igual(pg.evaluate("document.querySelectorAll('script:not([src])').length"), 0, f"sem script embutido em {pagina}")
    pg.goto(t.url)
    pg.evaluate("""(() => { const f = document.createElement('iframe'); f.id = 'fr'; f.src = 'painel.html'; document.body.append(f); })()""")
    pg.wait_for_timeout(1500)
    conteudo = pg.evaluate("document.getElementById('fr').contentDocument?.getElementById('conteudo')?.innerText || ''")
    t.confere("Entrar" not in conteudo and "Números" not in conteudo, f"painel não roda numa moldura: {conteudo[:80]!r}")
    t.confere(pg.evaluate("document.getElementById('fr').contentDocument.readyState === 'complete' && !document.getElementById('fr').contentDocument.querySelector('#abas, #conteudo')"),
              "o painel se recusou a rodar (página apagada, nada ligado)")


def teste_avisos_para_todos(t):
    """O dono escreve na aba Moderação; a janela aparece uma vez e a faixa fica até fechar, mesmo sem conta."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    pg.evaluate("closeModal()")
    # o jogo busca os avisos uma vez, 2 s depois de abrir (initServer): espera essa busca passar, senão
    # esta aba pode ver o aviso publicado abaixo antes do reload e marcá-lo como visto
    pg.wait_for_function("performance.now() > 4000", timeout=10000)
    painel = _abrir_painel(t, ctx, "avisos")
    t.confere("AVISOS PARA TODOS" in painel.inner_text("#conteudo").upper(), "seção de avisos no painel")
    painel.fill("[data-av-titulo]", "Torneio de Natal!")
    painel.fill("[data-av-texto]", "De 20 a 25 de dezembro.\nO campeão ganha insígnia.")
    painel.select_option("[data-av-acao]", "torneios")
    painel.fill("[data-av-botao]", "Ver torneios")
    painel.click("[data-publicar-aviso]")
    painel.wait_for_timeout(500)
    t.confere("NO AR" in painel.inner_text("#conteudo").upper(), "aviso publicado aparece no ar")
    painel.fill("[data-av-titulo]", "Ranking em manutenção")
    painel.fill("[data-av-texto]", "Volta em uma hora.")
    painel.check("[name=avFormato][value=faixa]")
    painel.click("[data-publicar-aviso]")
    painel.wait_for_timeout(500)

    pg.reload()
    # a janela do aviso espera as outras janelas da abertura fecharem: espera ela aparecer
    pg.wait_for_function("isModalOpen() && document.getElementById('md').innerText.includes('Torneio de Natal!')", timeout=10000)
    texto = t.texto_modal(pg)
    t.confere("Torneio de Natal!" in texto and "Ver torneios" in texto, f"janela do aviso: {texto[:120]!r}")
    t.confere(pg.is_visible("#ann") and "Ranking em manutenção" in pg.inner_text("#ann"), "faixa no topo")
    pg.click("#md [data-ann-go]")
    pg.wait_for_timeout(500)
    t.confere("Oficiais" in t.texto_modal(pg), "o botão do aviso abre os torneios")
    pg.evaluate("closeModal()")
    pg.click("#ann [data-ann-close]")
    t.confere(not pg.is_visible("#ann"), "fechar a faixa")
    pg.reload()
    pg.wait_for_timeout(3500)
    t.confere(not pg.is_visible("#ann") and "Torneio de Natal!" not in t.texto_modal(pg), "aviso visto não volta")
    t.menu(pg, "Novidades")
    texto = t.texto_modal(pg)
    t.confere("Avisos (2)" in texto and "Torneio de Natal!" in texto and "Ranking em manutenção" in texto, f"quadro de avisos: {texto[:160]!r}")
    pg.click("#md [data-news-tab=novidades]")
    t.confere("Você está na versão" in t.texto_modal(pg), "aba de novidades continua lá")
    pg.evaluate("closeModal()")

    painel.click("[data-encerrar-aviso]")
    painel.wait_for_timeout(500)
    t.confere("ENCERRADO" in painel.inner_text("#conteudo").upper(), "tirar do ar pelo painel: " + painel.inner_text("#avisos")[-300:])


def teste_seguranca_aviso_com_html_vira_texto(t):
    """Título e texto do aviso aparecem como texto; link que não é https não vira botão."""
    pg = t.pagina(t.contexto(data=DIA))
    pg.evaluate("closeModal()")
    pg.evaluate(f"""showAnnouncements([
      {{ id: 91, titulo: {XSS!r}, texto: {XSS!r}, formato: 'janela', botao: 'Abrir', acao: 'link', link: 'javascript:window.__xss=1' }},
      {{ id: 92, titulo: {XSS!r}, texto: {XSS!r}, formato: 'faixa', botao: null, acao: null, link: null }}])""")
    pg.wait_for_timeout(500)
    t.igual(pg.evaluate("document.querySelectorAll('#md img[src=x], #ann img[src=x]').length"), 0, "HTML do aviso não vira elemento")
    t.igual(pg.evaluate("document.querySelectorAll('#md a, #ann a').length"), 0, "link que não é https não vira botão")
    t.igual(pg.evaluate("window.__xss || 0"), 0, "nenhum script rodou")


def teste_aparencia_criada_no_painel_chega_ao_jogo(t):
    """O dono cria uma aparência no painel; quem tem a insígnia que a libera pode usar no jogo."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    meu = pg.evaluate("profile.codigo")
    painel = _abrir_painel(t, ctx, "aparencias")
    painel.click("[data-tema-novo]")
    painel.wait_for_timeout(300)
    painel.fill("[data-tema-nome]", "Natal Neve")
    t.igual(painel.input_value("[data-tema-id]"), "natal-neve", "identificador sai do nome")
    painel.fill("[data-tema-desc]", "Vermelho e verde")
    painel.evaluate("""(() => { const i = document.querySelector('[data-cor="claro.bg"]'); i.value = '#fff0f0'; i.dispatchEvent(new Event('input', { bubbles: true })); })()""")
    t.confere("#fff0f0" in painel.evaluate("document.querySelector('.tema-prev').getAttribute('style')"), "a prévia muda na hora")
    painel.click("[data-tema-salvar]")
    painel.wait_for_timeout(500)
    t.confere("Natal Neve" in painel.inner_text("#conteudo"), "aparência criada")
    _ir_para(painel, "insignias")
    painel.wait_for_timeout(500)
    painel.click("[data-ins-nova]")
    painel.wait_for_timeout(300)
    nova = "[data-ins-id=''] "
    painel.fill(nova + "[data-i-nome]", "Natalino")
    painel.fill(nova + "[data-i-icone]", "🎄")
    painel.select_option(nova + "[data-i-visual]", "natal-neve")
    painel.click(nova + "[data-salvar-ins]")
    painel.wait_for_timeout(500)
    _ir_para(painel, "moderacao")
    painel.wait_for_timeout(500)
    painel.fill("#busca input", meu)
    painel.click("[data-buscar]")
    painel.wait_for_timeout(500)
    painel.select_option("#achado [data-ins]", label="🎄 Natalino")
    painel.click("#achado [data-dar-ins]")
    painel.wait_for_timeout(500)

    pg.reload()
    pg.wait_for_timeout(3500)
    pg.evaluate("closeModal(); showThemes()")
    t.confere("Natal Neve" in t.texto_modal(pg), "a aparência aparece na lista do jogo")
    pg.click("#md [data-look-skin='natal-neve']")
    pg.wait_for_timeout(300)
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "custom", "aparência do painel em uso")
    t.confere("#fff0f0" in pg.evaluate("document.documentElement.style.getPropertyValue('--bg')"), "com as cores escolhidas")


def teste_painel_torneio_com_palavras_escolhidas_e_sistema(t):
    """Torneio com palavras escolhidas (rejeita as inválidas), edição, duplicar, sistema e histórico."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    painel = _abrir_painel(t, ctx, "torneios")
    painel.fill("[data-t-nome]", "Torneio de Natal")
    painel.check("[name=tPal][value=escolher]")
    painel.fill("[data-t-palavras]", "TERRA, xyzzq, livro")
    painel.click("[data-criar-torneio]")
    painel.wait_for_timeout(500)
    erro = painel.evaluate("(() => { const c = document.querySelector('[data-t-palavras]'); const e = document.getElementById(c.getAttribute('aria-describedby') || '-'); "
                           "return c.getAttribute('aria-invalid') === 'true' && e ? e.textContent : ''; })()")
    t.confere("xyzzq" in erro.lower(), f"aponta a palavra que não vale, junto do campo: {erro!r}")
    painel.fill("[data-t-palavras]", "terra, livro, prato")
    painel.click("[data-criar-torneio]")
    painel.wait_for_timeout(600)
    lista = painel.inner_text("#conteudo")
    t.confere("Torneio de Natal" in lista, "torneio criado")
    painel.click("[data-t-editar]")
    painel.wait_for_timeout(300)
    t.igual(painel.input_value("[data-t-nome]"), "Torneio de Natal", "editar abre preenchido")
    painel.fill("[data-t-nome]", "Torneio de Natal 2026")
    painel.click("[data-criar-torneio]")
    painel.wait_for_timeout(600)
    t.confere("Torneio de Natal 2026" in painel.inner_text("#conteudo"), "nome editado")
    painel.click("[data-t-duplicar]")
    painel.wait_for_timeout(300)
    t.confere("cópia" in painel.input_value("[data-t-nome]").lower(), "duplicar sugere outro nome")

    _ir_para(painel, "sistema")
    painel.wait_for_timeout(600)
    t.confere("MB" in painel.inner_text("#conteudo"), "mostra o tamanho do banco")
    painel.click("[data-ver-palavra='0']")
    painel.wait_for_timeout(400)
    _ir_para(painel, "historico")
    painel.wait_for_timeout(600)
    t.confere(len(painel.inner_text("#conteudo")) > 40, "histórico lista as ações")


def teste_dono_da_cargo_pela_ficha_do_jogador(t):
    """Na ficha do jogador o dono coloca e tira o cargo da pessoa."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    _outro_jogador(pg)
    entrar(t, pg)
    painel = _abrir_painel(t, ctx, "moderacao")
    painel.fill("#busca input", "#amg234")
    painel.click("[data-buscar]")
    painel.wait_for_timeout(500)
    painel.select_option("[data-cargo-ficha]", label="Moderador")
    painel.click("[data-salvar-cargo-ficha]")
    painel.wait_for_timeout(600)
    t.confere("MODERADOR" in painel.inner_text("#achado h3").upper(), "virou moderadora pela ficha")
    painel.fill("#achado [data-motivo]", "saiu da equipe")
    painel.select_option("[data-cargo-ficha]", "")
    painel.click("[data-salvar-cargo-ficha]")
    painel.wait_for_timeout(600)
    t.confere("MODERADOR" not in painel.inner_text("#achado h3").upper(), "saiu da equipe pela ficha")


def teste_enquete_nos_avisos(t):
    """O dono publica uma enquete; o jogador vota (e troca o voto); o painel mostra o resultado."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    pg.evaluate("closeModal()")
    painel = _abrir_painel(t, ctx, "avisos")
    t.confere(not painel.is_visible("[data-av-opcao]"), "opções escondidas num aviso comum")
    painel.check("[name=avTipo][value=enquete]")
    t.confere(painel.is_visible("[data-av-opcao]") and not painel.is_visible("[data-av-acao]"), "enquete mostra opções e esconde o botão")
    painel.fill("[data-av-titulo]", "Qual o próximo modo?")
    painel.fill("[data-av-texto]", "Ajude a escolher.")
    opcoes = painel.locator("[data-av-opcao]")
    opcoes.nth(0).fill("Sêxtupla")
    opcoes.nth(1).fill("Palavras de 9 letras")
    opcoes.nth(2).fill("Contra o tempo")
    painel.check("[data-av-publico]")
    painel.click("[data-publicar-aviso]")
    painel.wait_for_timeout(500)
    t.confere("Enquete" in painel.inner_text("#conteudo") and "0 votos no total" in painel.inner_text("#conteudo"), "enquete publicada com resultado zerado")

    pg.reload()
    pg.wait_for_timeout(3500)
    texto = t.texto_modal(pg)
    t.confere("Qual o próximo modo?" in texto and "Contra o tempo" in texto, f"janela da enquete: {texto[:120]!r}")
    pg.click("#md [data-vote$=':1']")
    pg.wait_for_timeout(500)
    t.igual(pg.get_attribute("#md [data-vote$=':1']", "aria-pressed"), "true", "voto marcado")
    t.confere("100%" in t.texto_modal(pg), "quem vota vê o resultado")
    pg.click("#md [data-vote$=':2']")
    pg.wait_for_timeout(500)
    t.igual(pg.get_attribute("#md [data-vote$=':2']", "aria-pressed"), "true", "trocar o voto")
    pg.evaluate("closeModal()")
    t.menu(pg, "Novidades")
    t.igual(pg.get_attribute("#md [data-vote$=':2']", "aria-pressed"), "true", "o quadro de avisos lembra o voto")
    pg.evaluate("closeModal()")

    painel = _abrir_painel(t, ctx, "avisos")                # painel aberto de novo: lê os votos guardados
    res = painel.inner_text(".enq-res")
    t.confere("1 voto no total" in res and "Contra o tempo" in res, f"painel conta um voto por aparelho: {res!r}")
    t.confere("lider" in painel.get_attribute(".enq-linha:nth-child(3)", "class"), "opção mais votada em destaque")


def teste_avisar_erro_de_varios_lugares(t):
    """Avisar um erro pelo fim da partida (com a palavra), pelo Como jogar e pela coluna do computador."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    pg.evaluate("closeModal(); setMode('classic')")
    pg.wait_for_timeout(300)
    pg.evaluate("game.over = true; game.won = true; game.g = [game.ans.w]; showGameEnd()")
    pg.click("#md [data-report-word]")
    pg.wait_for_timeout(300)
    valor = pg.input_value("#fbText")
    t.confere(valor.startswith("Palavra: ") and "Clássico" in valor, f"mensagem já começa com a palavra: {valor!r}")
    t.igual(pg.get_attribute("#md [data-fb-type=erro]", "aria-pressed"), "true", "tipo erro escolhido")
    pg.click("#md [data-panel-back]")
    pg.wait_for_timeout(300)
    t.confere("data-report-word" in pg.inner_html("#md"), "Voltar retorna ao resultado")
    pg.evaluate("closeModal(); feedbackDraft = { tipo: 'sugestao', texto: '' }; showHelp(true)")
    pg.click("#md [data-feedback]")
    pg.wait_for_timeout(300)
    pg.click("#md [data-panel-back]")
    pg.wait_for_timeout(300)
    t.confere("Como jogar" in t.texto_modal(pg), "Voltar retorna ao Como jogar")
    pg.evaluate("closeModal()")
    pg.set_viewport_size({"width": 1280, "height": 860})
    pg.wait_for_timeout(300)
    t.confere(pg.is_visible("#bReport"), "atalho na coluna do computador")
    pg.click("#bReport")
    pg.wait_for_timeout(300)
    pg.fill("#fbText", "O teclado travou depois do terceiro palpite.")
    pg.click("#md [data-fb-send]")
    pg.wait_for_timeout(500)
    t.confere("Mensagem enviada" in t.texto_modal(pg), "mensagem enviada pelo atalho")


def teste_conquistas_no_cartao(t):
    """Com conta, as 3 conquistas de nível mais alto vão para o cartão; as secretas não."""
    ctx = t.contexto(data=DIA, armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:conquistas',JSON.stringify({colecao:[3,'2026-12-01'], vitorias:[2,'2026-12-01'], afiado:[1,'2026-12-01'], explorador:[1,'2026-12-01'], 's-letrada':[1,'2026-12-01']}));"))
    pg = t.pagina(ctx)
    entrar(t, pg)
    pg.wait_for_timeout(2500)
    meu = pg.evaluate("__mockSrv.state.players[Object.keys(__mockSrv.state.players).find(k => __mockSrv.state.players[k].codigo === profile.codigo)]")
    t.igual(meu.get("conquistas"), {"t": 7, "l": [["colecao", 3], ["vitorias", 2], ["afiado", 1]]}, "manda as 3 de nível mais alto, sem as secretas")
    pg.evaluate(f"closeModal(); showPlayerCard({meu['id']}, closeModal)")
    pg.wait_for_timeout(500)
    texto = t.texto_modal(pg)
    t.confere("Colecionador" in texto and "OURO" in texto.upper() and "7 níveis" in texto.lower(), f"cartão com as conquistas: {texto[:200]!r}")
    t.confere("Fã número um" not in texto, "a secreta não aparece no cartão")


def teste_botoes_que_chamam_atencao(t):
    """O botão de novidades anima enquanto há algo não visto, e para depois de ver."""
    pg = t.pagina(armazenamento="localStorage.setItem('palpite:seen','true');")
    pg.evaluate("closeModal(); store.set('newsSeen', '2000-01-01'); renderNewsButton()")
    t.confere(pg.evaluate("document.querySelector('#bMenu').classList.contains('has-new')"), "novidade não vista: o botão anima")
    t.menu(pg, "Novidades")
    pg.evaluate("closeModal()")
    t.confere(not pg.evaluate("document.querySelector('#bMenu').classList.contains('has-new')"), "depois de ver, para")


def teste_chamar_amigo_para_jogar(t):
    """Da lista de amigos: escolhe o modo, cria a sala e o convite vai; quem recebe vê a janela e entra."""
    ctx = t.contexto(data=DIA, online=True)
    pg = t.pagina(ctx)
    _outro_jogador(pg)
    entrar(t, pg)
    pg.evaluate("""(() => { const s = __mockSrv.state, me = Object.values(s.players).find(p => p.codigo === profile.codigo);
      s.friends = [[me.id, 60]]; localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    pg.reload()
    pg.wait_for_timeout(3000)
    pg.evaluate("closeModal(); showFriends()")
    pg.wait_for_timeout(600)
    pg.click("#md [data-finvite='AMG234']")
    pg.click("#md [data-inv-kind=versus]")
    t.confere("Chamando Amiga" in t.texto_modal(pg), "a sala é criada já chamando a Amiga")
    pg.click("#md [data-host]")
    pg.wait_for_timeout(800)
    convite = pg.evaluate("__mockSrv.state.convites[0]")
    t.confere(convite["para"] == 60 and convite["modo"] == "versus" and convite["sala"] == pg.inner_text("#croom .code"), f"convite enviado: {convite}")
    t.confere("foi chamado" in pg.inner_text("#cst"), "avisa que a Amiga foi chamada")

    pg.evaluate("leaveOnline(true); closeModal()")
    pg.evaluate("""(() => { const s = __mockSrv.state, me = Object.values(s.players).find(p => p.codigo === profile.codigo);
      s.convites = [{ id: 7, de: 60, para: me.id, sala: 'ZX2CV', modo: 'coop', criado: new Date().toISOString() }];
      localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    pg.reload()
    pg.wait_for_function("document.querySelector('#md') && document.querySelector('#md').innerText.includes('te chamou')", timeout=12000)
    texto = t.texto_modal(pg)
    t.confere("Amiga te chamou!" in texto and "Jogar junto" in texto, f"janela do convite: {texto[:120]!r}")
    pg.click("#md [data-inv-yes]")
    pg.wait_for_timeout(500)
    t.igual(pg.input_value("#jcode"), "ZX2CV", "entra na sala do convite")
    t.igual(pg.evaluate("__mockSrv.state.convites.length"), 0, "o convite respondido sai do servidor")


# Relógio controlado: Date.now() anda quanto o teste mandar (o resto continua no relógio do navegador).
_RELOGIO = """(() => { const real = Date.now.bind(Date); window.__relogio = { d: 0 }; Date.now = () => real() + __relogio.d; })()"""
# Conta as buscas de convites (meus_convites) e as marcações de "online agora" (estou_online).
_CONTA_RPC = """(() => { window.__rpcs = []; const real = window.rpc;
  window.rpc = (nome, ...resto) => { __rpcs.push(nome); return real(nome, ...resto); }; })()"""


def _com_amiga_e_busca(t, pg):
    """Conta com uma amiga, a busca de convites ligada e o relógio e as chamadas sob controle."""
    _outro_jogador(pg)
    entrar(t, pg)
    pg.evaluate("""(async () => { const s = __mockSrv.state, me = Object.values(s.players).find(p => p.codigo === profile.codigo);
      s.friends = [[me.id, 60]]; __mockSrv.save(); await loadFriends(); })()""")
    pg.evaluate("closeModal()")
    pg.evaluate(_RELOGIO)
    pg.evaluate(_CONTA_RPC)
    pg.evaluate("startInvitePolling(); invitePoll.lastCheck = 0; __rpcs.length = 0")


def _buscas(pg):
    return pg.evaluate("__rpcs.filter(n => n === 'meus_convites').length")


def teste_busca_de_convites_espaca_quando_parado_e_confere_na_volta(t):
    """De minuto em minuto com a pessoa ativa; parada há mais de 3 min, 2, 4 e 5 min; mexer ou voltar à aba
    confere na hora (no máximo uma vez a cada 15 s) e volta ao minuto; quem está jogando não gera busca a cada tecla."""
    pg = t.pagina(data=DIA)
    _com_amiga_e_busca(t, pg)
    minuto = 60000
    # o passo da busca (o que o temporizador chamaria), com o relógio adiantado à mão
    passo = lambda adianta: pg.evaluate(f"__relogio.d += {adianta}; runInvitePoll(); invitePoll.delay")
    t.igual(passo(0), minuto, "ativa: a próxima busca em 60 s")
    t.igual(_buscas(pg), 1, "uma busca")
    t.igual(passo(minuto), minuto, "parada há 1 min: continua em 60 s")
    t.igual(passo(minuto), minuto, "parada há 2 min: continua em 60 s")
    t.igual(passo(minuto), 2 * minuto, "parada há 3 min: espaça para 2 min")
    t.igual(passo(2 * minuto), 4 * minuto, "depois 4 min")
    t.igual(passo(4 * minuto), 5 * minuto, "depois 5 min")
    t.igual(passo(5 * minuto), 5 * minuto, "e para nos 5 min")
    t.igual(_buscas(pg), 7, "uma chamada por passo, nada a mais")
    # mexeu depois de parada: confere na hora, mas não antes de 15 s da última busca
    pg.evaluate("__relogio.d += 5000")
    pg.keyboard.press("Shift")
    t.igual(_buscas(pg), 7, "tecla 5 s depois da última busca: não metralha o servidor")
    t.igual(pg.evaluate("invitePoll.delay"), minuto, "mas já volta ao minuto")
    pg.evaluate(f"__relogio.d += {5 * minuto}; invitePoll.delay = {5 * minuto}")
    pg.mouse.click(5, 300)
    t.igual(_buscas(pg), 8, "toque depois de parada: confere na hora")
    t.igual(pg.evaluate("invitePoll.delay"), minuto, "e volta ao minuto")
    # jogando (ativa): tecla nenhuma gera busca
    for _ in range(3):
        pg.evaluate("__relogio.d += 20000")
        pg.keyboard.press("Shift")
    t.igual(_buscas(pg), 8, "quem está jogando não gera busca a cada tecla")
    # escondeu a aba: a busca para; voltou: confere na hora (respeitando os 15 s)
    esconder = """h => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange')); }"""
    pg.evaluate(esconder, True)
    t.igual(pg.evaluate("invitePoll.timer"), None, "aba escondida: nenhuma busca marcada")
    pg.evaluate("runInvitePoll()")
    t.igual(_buscas(pg), 8, "escondida, nada vai ao servidor")
    pg.evaluate(f"__relogio.d += {10 * minuto}")
    pg.evaluate(esconder, False)
    t.igual(_buscas(pg), 9, "voltou à aba: confere na hora")
    t.igual(pg.evaluate("invitePoll.delay"), minuto, "e volta ao minuto")
    t.confere(pg.evaluate("invitePoll.timer !== null"), "com a próxima busca marcada")
    pg.evaluate(esconder, True)
    pg.evaluate("__relogio.d += 3000")
    pg.evaluate(esconder, False)
    t.igual(_buscas(pg), 9, "voltar de novo 3 s depois não busca outra vez")


def teste_online_agora_segue_a_regra_de_sempre_com_a_busca_espacada(t):
    """O "online agora" continua indo no máximo a cada 2 min com a aba visível, mesmo com a busca de convites em 5 min."""
    pg = t.pagina(data=DIA)
    _com_amiga_e_busca(t, pg)
    t.confere(pg.evaluate("invitePoll.onlineTimer !== null"), "o relógio do online roda junto com a busca")
    pg.evaluate("lastOnlinePing = 0; __rpcs.length = 0; invitePoll.delay = 300000; invitePoll.lastActivity -= 3600000")
    for _ in range(9):                         # 9 passos de 30 s (o ONLINE_TICK_MS), sem busca de convites no meio
        pg.evaluate("__relogio.d += 30000; pingOnline()")
    t.igual(pg.evaluate("__rpcs.filter(n => n === 'estou_online').length"), 3, "em 4 min e meio: 0, 2 e 4 min")
    t.igual(_buscas(pg), 0, "o online não chama a busca de convites")


def teste_amigos_online(t):
    """Amigo com o jogo aberto aparece online (primeiro da lista); quem desliga a opção some e não vê os outros."""
    pg = t.pagina(data=DIA)
    _outro_jogador(pg)
    _outro_jogador(pg, 61, "EST345", "Beto")
    entrar(t, pg)
    pg.evaluate("""(() => { const s = __mockSrv.state, me = Object.values(s.players).find(p => p.codigo === profile.codigo);
      s.friends = [[me.id, 60], [me.id, 61]];
      s.players.p60.online_em = new Date().toISOString();
      s.players.p61.online_em = new Date(Date.now() - 2 * 3600e3).toISOString();
      localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    pg.reload()
    pg.wait_for_timeout(4500)
    t.confere(pg.evaluate("Object.values(__mockSrv.state.players).find(p => p.codigo === profile.codigo).online_em") is not None, "o próprio jogo avisa que está online")
    pg.evaluate("closeModal(); showFriends()")
    pg.wait_for_timeout(600)
    linhas = pg.eval_on_selector_all("#md ul.pn-amigos li", "els => els.map(e => e.innerText)")
    t.confere("Amiga" in linhas[0] and "online" in linhas[0], f"quem está online aparece primeiro: {linhas}")
    t.confere("visto há 2 h" in linhas[1], f"o outro mostra quando foi visto: {linhas}")
    pg.evaluate("closeModal(); showAccount()")
    pg.click("#md [data-online-sw]")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("profile.mostrar_online"), False, "desligou o online")
    pg.evaluate("closeModal(); showFriends()")
    pg.wait_for_timeout(600)
    t.confere("online" not in pg.inner_text("#md ul.pn-amigos"), "desligado: também não vê os amigos")


def teste_insignia_de_data_entregue_sozinha(t):
    """Quem termina a Palavra do dia dentro das datas da insígnia ganha sozinho, e o tema dela é liberado na hora."""
    pg = t.pagina(data=DIA)
    entrar(t, pg)
    pg.evaluate("""(() => { const s = __mockSrv.state, hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
      const natal = s.insignias.find(i => i.nome === 'Natal'); natal.entrega_de = hoje; natal.entrega_ate = hoje;
      localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    pg.reload()
    pg.wait_for_timeout(2500)
    pg.evaluate("closeModal(); setMode('daily')")
    pg.wait_for_timeout(400)
    t.palpitar(pg, t.resposta(pg), esperar=4000)
    try:                       # o aviso vem depois que o resultado vai para o servidor
        pg.wait_for_function("document.querySelector('#toasts').innerText.includes('insígnia Natal')", timeout=6000, polling=50)
    except TempoEsgotado:
        pass
    t.confere("insígnia Natal" in pg.inner_text("#toasts"), "avisa a insígnia nova")
    t.confere(pg.evaluate("lookAvailable('natal')"), "o tema de Natal fica liberado na hora")
    t.confere(not pg.evaluate("lookAvailable('anonovo')"), "o de Ano Novo continua trancado fora da data")


def teste_temas_animados_tem_versao_parada(t):
    """Natal e Ano Novo: cenário animado; com Reduzir animações, o mesmo cenário parado."""
    pg = t.pagina(armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:looks',JSON.stringify(['natal','anonovo']));"))
    t.igual(pg.evaluate("[...document.querySelectorAll('link[href*=\"css/temas/\"], script[src*=\"js/temas/\"]')].map(e => (e.href || e.src).split('/').pop()).sort()"),
            ["papel.css", "papel.js"], "só baixa o efeito do tema em uso (o padrão)")
    pg.evaluate("store.set('skin', 'natal'); applySkin('natal')")
    pg.wait_for_selector(".decor-natal .flake", state="attached")
    t.confere(pg.evaluate("document.querySelectorAll('.decor-natal .flake').length") > 20, "neve no Natal")
    t.confere(pg.evaluate("document.querySelectorAll('.decor-natal .lights b').length") > 10, "pisca-pisca no Natal")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('.decor-natal .flake')).animationName") == "snow-fall", "a neve cai")
    t.igual(pg.evaluate("document.querySelectorAll('.decor-natal .moon, .decor-natal .sleigh .nose').length"), 2, "lua e trenó com a rena do nariz vermelho")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('.decor-natal .sleigh')).animationName"), "sleigh-fly", "o trenó cruza o céu")
    pg.evaluate("a11y.motion = true; applyAccessibility()")
    pg.wait_for_selector(".decor-natal .flake", state="attached")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('.decor-natal .flake')).animationName"), "none", "parada com Reduzir animações")
    t.confere(pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.decor-natal .flake')).top)") > 0, "e os flocos ficam espalhados, não somem")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('.decor-natal .sleigh')).opacity"), "1", "parado, o trenó fica estacionado na frente da lua")
    pg.evaluate("a11y.motion = false; applyAccessibility(); store.set('skin', 'anonovo'); applySkin('anonovo')")
    pg.wait_for_selector(".decor-anonovo .burst", state="attached")
    pg.wait_for_selector(".decor-natal", state="detached")      # o anterior some devagar (0,6 s)
    t.igual(pg.evaluate("document.querySelectorAll('.decor-natal').length"), 0, "trocar de tema tira o cenário anterior")
    t.confere(pg.evaluate("document.querySelectorAll('.decor-anonovo .burst').length") == 5, "fogos no Ano Novo")
    pg.evaluate("store.set('skin', 'classico'); applySkin('classico')")
    pg.wait_for_timeout(800)
    t.igual(pg.evaluate("document.querySelectorAll('.skin-decor').length"), 0, "Clássico: limpo, sem cenário")


def teste_painel_no_celular_tem_menu_de_secoes(t):
    """No celular, um botão mostra a seção aberta e abre a lista de seções no lugar da página."""
    ctx = t.contexto(data=DIA)
    pg = ctx.new_page(); pg.goto(t.url); pg.wait_for_timeout(1500)
    entrar(t, pg)
    painel = _abrir_painel(t, ctx)
    t.confere(painel.is_visible("#menuSecoes"), "botão de seções à vista")
    t.confere(not painel.is_visible("[data-aba=sistema]"), "lista fechada no começo")
    painel.click("#menuSecoes")
    t.confere(painel.is_visible("[data-aba=sistema]") and not painel.is_visible("#conteudo"), "lista no lugar da página")
    painel.click("[data-aba=sistema]")
    painel.wait_for_timeout(400)
    t.confere(painel.is_visible("#conteudo") and "Sistema" in painel.inner_text("#menuSecoes"), "abre a seção e mostra o nome no botão")


def teste_prancheta_e_dourado_tem_efeito_e_versao_parada(t):
    """Prancheta (Beta tester) e Dourado (Apoiador): efeito baixado só ao usar, com versão parada."""
    pg = t.pagina(armazenamento=(
        "localStorage.setItem('palpite:seen','true');"
        "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
        "localStorage.setItem('palpite:looks',JSON.stringify(['prancheta','dourado']));"))
    pg.set_viewport_size({"width": 1280, "height": 800})
    pg.evaluate("store.set('skin', 'prancheta'); applySkin('prancheta')")
    pg.wait_for_selector(".decor-prancheta .ruler-x small", state="attached")
    t.confere(pg.evaluate("document.querySelectorAll('.decor-prancheta .note').length") == 4, "notas a lápis nas margens")
    pg.mouse.move(300, 200)
    pg.wait_for_timeout(200)
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('.decor-prancheta')).getPropertyValue('--px')"), "300px", "a régua acompanha o mouse")
    pg.evaluate("a11y.motion = true; applyAccessibility()")
    pg.wait_for_selector(".decor-prancheta .note", state="attached")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('.decor-prancheta .note')).clipPath"), "none", "parado: notas já escritas")
    t.igual(pg.evaluate("getComputedStyle(document.querySelector('.decor-prancheta .guide')).strokeDashoffset"), "0px", "e linhas já desenhadas")
    pg.evaluate("store.set('skin', 'dourado'); applySkin('dourado')")
    pg.wait_for_selector(".decor-dourado .leaf", state="attached")
    t.igual(pg.evaluate("document.querySelectorAll('.decor-prancheta').length"), 0, "trocar de tema tira a prancheta")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('.decor-dourado .leaf')).top") != "", "folhas de ouro espalhadas")
    pg.evaluate("a11y.motion = false; applyAccessibility()")
    pg.wait_for_selector(".decor-dourado .leaf", state="attached")
    t.confere(pg.evaluate("getComputedStyle(document.querySelector('.decor-dourado .leaf')).animationName").startswith("gold-float"), "animado: as folhas flutuam")


def teste_apoio_pede_o_id_no_comentario_do_pix(t):
    """A janela de apoio explica a insígnia de Apoiador: só o ID do jogador no comentário do Pix."""
    ctx = t.contexto(data=DIA)
    pg = ctx.new_page(); pg.goto(t.url); pg.wait_for_timeout(1500)
    pg.evaluate("DONATION.semAnuncios = true; closeModal(); showDonation()")
    texto = t.texto_modal(pg)
    t.confere("entre com google" in texto.lower() and "comentário do Pix" in texto, "sem conta: pede para entrar")
    t.confere(pg.locator("#md .pixbadge [data-login]").count() == 1, "sem conta: o pedido para entrar é um botão que leva a entrar")
    pg.evaluate("closeModal()")
    entrar(t, pg)
    pg.evaluate("closeModal(); showDonation()")
    codigo = pg.evaluate("profile.codigo")
    aviso = pg.inner_text("#md .pixbadge")
    t.confere(f"#{codigo}" in aviso and "nome" not in aviso, "com conta: mostra o ID, sem pedir nome")
    t.confere(pg.locator("#md [data-copy-player-id]").count() == 1, "com botão de copiar o ID")


CAMPO_COM_ERRO = """sel => { const c = document.querySelector(sel); const e = document.getElementById((c.getAttribute('aria-describedby') || '').split(' ').pop() || '-');
  return { invalido: c.getAttribute('aria-invalid') === 'true', texto: e ? e.textContent : '', foco: document.activeElement === c }; }"""


def teste_painel_erro_junto_do_campo_e_confirmacao_propria(t):
    """Sem alert nem confirm: o erro aparece sob o campo (aria-invalid) e apagar abre a janela do painel, que diz o que some."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    painel = _abrir_painel(t, ctx, aceitar=False)
    _ir_para(painel, "lancamentos")
    painel.wait_for_selector("#formLanc", timeout=5000)
    painel.fill("[data-lanc-desc]", "Domínio")
    painel.click("[data-lanc-salvar]")                                   # sem valor
    erro = painel.evaluate(CAMPO_COM_ERRO, "[data-lanc-valor]")
    t.confere(erro["invalido"] and "valor" in erro["texto"].lower() and erro["foco"], f"erro sob o campo do valor, com o foco nele: {erro}")
    painel.type("[data-lanc-valor]", "40")
    t.confere(not painel.evaluate(CAMPO_COM_ERRO, "[data-lanc-valor]")["invalido"], "corrigiu: o erro some")
    t.igual(painel.locator(".campo-erro").count(), 0, "sem mensagem sobrando")
    painel.click("[data-lanc-salvar]")
    painel.wait_for_selector("tr:has-text('Domínio') [data-lanc-apagar]", timeout=5000)

    painel.click("tr:has-text('Domínio') [data-lanc-apagar]")
    janela = painel.locator("dialog.confirmar[open]")
    janela.wait_for(timeout=3000)
    texto = janela.inner_text()
    t.confere("Domínio" in texto and "R$ 40,00" in texto and "Não dá para desfazer" in texto, f"a janela diz o que vai ser apagado: {texto!r}")
    t.confere(painel.evaluate("document.activeElement.matches('dialog.confirmar [data-nao]')"), "apagar: o foco começa em Cancelar")
    t.confere(painel.evaluate("getComputedStyle(document.querySelector('dialog.confirmar [data-sim]')).backgroundColor") != "rgba(0, 0, 0, 0)",
              "o botão de apagar é cheio (vermelho)")
    painel.keyboard.press("Escape")
    painel.wait_for_timeout(300)
    t.confere(not janela.count() and "Domínio" in painel.inner_text("#conteudo .scroll"), "Esc cancela e nada some")
    painel.click("tr:has-text('Domínio') [data-lanc-apagar]")
    painel.click("dialog.confirmar [data-sim]")
    painel.wait_for_timeout(500)
    t.igual(painel.locator("tr:has-text('Domínio')").count(), 0, "confirmou: apagado")

    _ir_para(painel, "apoios")
    painel.wait_for_selector("#novoApoio", timeout=5000)
    painel.fill("[data-apoio-valor]", "10")
    painel.click("[data-apoio-registrar]")
    erro = painel.evaluate(CAMPO_COM_ERRO, "[data-apoio-id]")
    t.confere(erro["invalido"] and "ID" in erro["texto"], f"apoio sem ID: erro junto do campo: {erro}")
    painel.fill("[data-apoio-id]", "#ZZZZZZ")
    painel.click("[data-apoio-registrar]")
    painel.click("dialog.confirmar [data-sim]")
    painel.wait_for_timeout(500)
    erro = painel.evaluate(CAMPO_COM_ERRO, "[data-apoio-id]")
    t.confere(erro["invalido"] and "Nenhum jogador" in erro["texto"], f"ID que não existe: erro do servidor junto do campo: {erro}")


def teste_painel_lancamentos_com_rotulos_segmento_e_data_por_extenso(t):
    """Lançamentos: rótulo à vista em cada campo, tipo com visual de segmento (diferente do filtro) e a data por extenso."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    painel = _abrir_painel(t, ctx)
    _ir_para(painel, "lancamentos")
    painel.wait_for_selector("#formLanc", timeout=5000)
    rotulos = painel.evaluate("""[...document.querySelectorAll('#formLanc input, #formLanc select')].map(c => {
      const l = c.closest('label'); const r = l && l.getBoundingClientRect(), cr = c.getBoundingClientRect();
      return [c.dataset ? Object.keys(c.dataset)[0] : c.name, l ? l.innerText.split('\\n')[0].trim() : '', !!l && r.top < cr.top]; })""")
    t.confere(all(r[1] and r[2] for r in rotulos), f"cada campo com rótulo visível acima dele: {rotulos}")
    t.confere(not painel.evaluate("[...document.querySelectorAll('#formLanc [aria-label]')].length"), "rótulo de verdade, não só aria-label")
    seg = painel.evaluate("""(() => { const s = document.querySelector('.segmento [aria-pressed=true]'), f = document.querySelector('.periodos .btn.pri');
      const cs = getComputedStyle(s), cf = getComputedStyle(f); return [s.textContent, cs.backgroundColor !== cf.backgroundColor, document.querySelectorAll('.segmento [aria-pressed]').length]; })()""")
    t.igual(seg, ["Custo", True, 3], "tipo: segmento com o ligado marcado (aria-pressed) e visual diferente do filtro")
    painel.fill("[data-lanc-dia]", "2026-12-26")
    t.igual(painel.inner_text("#formLanc .data-extenso"), "sáb., 26/12", "data por extenso ao lado do campo")
    painel.fill("[data-lanc-dia]", "2027-01-01")
    t.igual(painel.inner_text("#formLanc .data-extenso"), "sex., 01/01/2027", "de outro ano, com o ano")
    painel.click("[data-lanc-tipo=anuncios]")
    painel.wait_for_selector("[data-lanc-tipo=anuncios][aria-pressed=true]", timeout=3000)
    t.confere(painel.inner_text("#formLanc .data-extenso").endswith("de 2026"), "AdSense: o mês por extenso")
    _ir_para(painel, "promocoes")
    painel.wait_for_selector("#formPromo", timeout=5000)
    painel.fill("[data-p-de]", "2026-12-26")
    t.igual(painel.evaluate("document.querySelector('[data-p-de]').nextElementSibling.textContent"), "começa sáb., 26/12", "promoção: começa por extenso")


def teste_painel_no_celular_tem_atalhos_fixos(t):
    """No celular, as 4 seções mais usadas ficam num atalho fixo embaixo, sem abrir o menu."""
    ctx = t.contexto(data=DIA, largura=390, altura=844)
    pg = t.pagina(ctx)
    entrar(t, pg)
    painel = _abrir_painel(t, ctx)
    painel.wait_for_selector("#atalhos:not([hidden])", timeout=5000)
    nomes = painel.evaluate("[...document.querySelectorAll('#atalhos button')].map(b => b.innerText.trim())")
    t.igual(nomes, ["Visão geral", "Apoios", "Mensagens", "Moderação"], "as 4 seções mais usadas")
    caixa = painel.evaluate("(() => { const r = document.getElementById('atalhos').getBoundingClientRect(); return [Math.round(r.bottom), getComputedStyle(document.getElementById('atalhos')).position]; })()")
    t.igual(caixa, [844, "fixed"], "fixo no pé da tela")
    altura = painel.evaluate("Math.min(...[...document.querySelectorAll('#atalhos button')].map(b => b.getBoundingClientRect().height))")
    t.confere(altura >= 44, f"alvos de toque grandes: {altura}")
    painel.click("#atalhos [data-aba=apoios]")
    painel.wait_for_selector("#novoApoio", timeout=5000)
    t.igual(painel.evaluate("document.querySelector('#atalhos [aria-current=page]').dataset.aba"), "apoios", "marca a seção aberta")
    painel.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    t.confere(painel.evaluate("document.querySelector('main').getBoundingClientRect().bottom - document.getElementById('atalhos').getBoundingClientRect().top >= 0 && "
                              "parseFloat(getComputedStyle(document.querySelector('main')).paddingBottom) >= document.getElementById('atalhos').offsetHeight"),
              "o fim da página não fica escondido atrás do atalho")
    ctx3 = t.contexto(data=DIA, largura=360, altura=640)
    pg3 = t.pagina(ctx3)
    entrar(t, pg3)
    estreito = _abrir_painel(t, ctx3)
    estreito.wait_for_selector("#atalhos:not([hidden])", timeout=5000)
    t.confere(estreito.evaluate("document.getElementById('sair').getBoundingClientRect().right <= innerWidth"), "360 px: o Sair cabe no topo")
    ctx2 = t.contexto(data=DIA, largura=1366, altura=768)
    pg2 = t.pagina(ctx2)
    entrar(t, pg2)
    t.confere(not _abrir_painel(t, ctx2).is_visible("#atalhos"), "no computador, o menu lateral basta")


def teste_painel_avisos_alerta_de_pontuacao_sem_bloquear(t):
    """Avisos: espaço antes de "!" e pontuação repetida geram um alerta (não um bloqueio)."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    painel = _abrir_painel(t, ctx, "avisos")
    painel.fill("[data-av-titulo]", "Inauguração ! ! !")
    alerta = painel.inner_text("#alertaTitulo")
    t.confere("espaço antes" in alerta and "repetida" in alerta, f"alerta no título: {alerta!r}")
    t.igual(painel.get_attribute("[data-av-titulo]", "aria-describedby"), "alertaTitulo", "o alerta é lido junto do campo")
    painel.fill("[data-av-texto]", "O beta termina em 01/01/2027.")
    t.confere(not painel.locator("#alertaTexto").count(), "texto bem pontuado: sem alerta")
    painel.fill("[data-av-texto]", "Fim do beta previsto para 01/01/2027!!")
    t.confere("repetida" in painel.inner_text("#alertaTexto"), "pontuação repetida no texto")
    painel.click("[data-publicar-aviso]")
    painel.wait_for_timeout(600)
    confirmacao = painel.evaluate("__confirmacoes.at(-1)")
    t.confere("Atenção" in confirmacao, f"a confirmação lembra o alerta: {confirmacao!r}")
    t.confere("NO AR" in painel.inner_text("#conteudo").upper(), "mesmo assim publica (é alerta, não bloqueio)")
    painel.fill("[data-av-titulo]", "Inauguração!")
    t.confere(not painel.locator("#alertaTitulo").count(), "corrigiu: o alerta some")
