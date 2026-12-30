"""Conta Google, ranking e progresso na nuvem (com o servidor de mentira de mock_supabase.js)."""
import json

from apoio import JA_JOGOU

DIA = "2026-12-12T10:00:00-03:00"


def entrar(t, pg, apelido="Raphael"):
    t.menu(pg, "Amigos e conta")                      # sem conta: o convite para entrar, com "Entrar com Google"
    pg.click("#md [data-login]")
    pg.wait_for_timeout(800)
    t.confere("Boas-vindas ao ranking" in t.texto_modal(pg), "depois de entrar, deveria pedir um apelido")
    pg.fill("#nick", apelido)
    pg.click("[data-nick-save]")
    pg.wait_for_timeout(500)


def teste_entrar_escolher_apelido_e_ranking(t):
    pg = t.pagina(data=DIA)
    entrar(t, pg)
    t.confere(pg.evaluate("signedIn() && profile.nome === 'Raphael'"), "conta e apelido")
    t.modo(pg, "daily")
    pg.wait_for_timeout(400)
    t.palpitar(pg, t.outra_palavra(pg))
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    jogos = pg.evaluate("Object.values(__mockSrv.state.games)")
    t.igual(len(jogos), 1, "a partida com conta fica gravada no servidor")
    t.igual(len(jogos[0]["palpites"]), 2, "com os dois palpites")
    pg.click("#md .end-est summary")                  # a linha "Estatísticas e ranking de hoje" abre o ranking
    pg.click("#md [data-ranking]")
    pg.wait_for_timeout(600)
    texto = t.texto_modal(pg)
    t.confere("Raphael" in texto and "(você)" in texto and "2/6" in texto, f"deveria aparecer no ranking de hoje: {texto[:200]!r}")


def teste_sem_conta_nada_fica_gravado(t):
    pg = t.pagina(data=DIA)
    t.modo(pg, "daily")
    pg.wait_for_timeout(400)
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    t.igual(pg.evaluate("Object.keys(__mockSrv.state.games).length"), 0, "sem conta, o servidor só confere")
    t.confere(pg.evaluate("game.won"), "ganhou sem conta")


def teste_progresso_vai_para_a_nuvem_e_volta(t):
    # aparelho 1: joga, entra e guarda
    pg = t.pagina(data=DIA)
    t.palpitar(pg, t.resposta(pg), esperar=3200)
    pg.evaluate("closeModal()")
    entrar(t, pg)
    pg.wait_for_timeout(500)
    estado = pg.evaluate("localStorage.getItem('__mockSrv')")
    nuvem = json.loads(estado)["players"]["user-u1"]["progresso"]
    t.igual(nuvem["stats"]["classic"]["played"], 1, "estatísticas foram para a nuvem")

    # aparelho 2 (mesmo servidor, mesma conta): entra e recebe o progresso
    semente = (f"if (!sessionStorage.getItem('semeado')) {{ sessionStorage.setItem('semeado', 1);"
               f" localStorage.setItem('__mockSrv', {json.dumps(estado)}); }}")
    ctx = t.contexto(data=DIA, armazenamento=JA_JOGOU + semente)
    outro = t.pagina(ctx)
    t.menu(outro, "Amigos e conta")
    outro.click("#md [data-login]")
    outro.wait_for_timeout(3500)      # junta, guarda e recarrega
    t.igual(outro.evaluate("store.get('stats', {}).classic && store.get('stats', {}).classic.played"), 1,
            "o outro aparelho recebeu as estatísticas")
    t.confere(outro.evaluate("signedIn()"), "continua conectado depois de recarregar")


def teste_sair_e_apagar_conta(t):
    pg = t.pagina(data=DIA)
    entrar(t, pg)
    t.menu(pg, "Configurações")
    pg.click("#md [data-account-open]")
    pg.click("[data-delacct]")
    pg.click("[data-cf-ok]")
    pg.wait_for_timeout(600)
    t.confere(not pg.evaluate("signedIn()"), "saiu depois de apagar")
    t.igual(pg.evaluate("Object.keys(__mockSrv.state.players).length"), 0, "conta apagada no servidor")
    t.menu(pg, "Configurações")
    t.confere("Entrar com Google" in t.texto_modal(pg), "Configurações volta a oferecer o login")


def teste_ranking_sem_conta(t):
    pg = t.pagina(data=DIA)
    pg.click("#bStats") if pg.query_selector("#bStats") else pg.evaluate("showStats()")
    pg.wait_for_timeout(300)
    pg.click("[data-ranking]")
    pg.wait_for_timeout(500)
    texto = t.texto_modal(pg)
    t.confere("Ninguém acertou" in texto and "Entre com Google" in texto, f"ranking vazio, convidando a entrar: {texto[:200]!r}")


def teste_denunciar_apelido_no_ranking(t):
    pg = t.pagina(data=DIA)
    pg.evaluate("""(() => { const s = __mockSrv.state;
      s.players['outro'] = {id: 50, nome: 'Fulano', jogos: 1, vitorias: 1, sequencia: 1, melhor: 1, ultimo_dia: __mockSrv.today(), dist: [0,0,0,0,0,0]};
      s.games['50:' + __mockSrv.today()] = {jogador: 50, dia: __mockSrv.today(), palpites: ['TERMO'], ganhou: true, inicio: Date.now(), segundos: 30}; })()""")
    entrar(t, pg)
    t.menu(pg, "Configurações")
    pg.click("#md [data-account-open]")
    pg.click("[data-ranking]")
    pg.wait_for_timeout(500)
    pg.click("[data-report='50']")
    t.confere("Denunciar apelido?" in t.texto_modal(pg), "pede confirmação")
    pg.click("#md [data-cf-ok]")
    pg.wait_for_timeout(600)
    t.igual(pg.evaluate("__mockSrv.state.players['outro'].den"), [1], "denúncia registrada")
    t.confere("Ranking" in t.texto_modal(pg), "volta para o ranking")
    t.confere(not pg.query_selector(".rank li.me .rk-flag"), "não dá para denunciar a si mesmo")


def teste_visita_contada_uma_vez_por_dia(t):
    pg = t.pagina(data=DIA)
    pg.wait_for_timeout(1000)
    pg.reload()
    pg.wait_for_timeout(4000)
    visitas = pg.evaluate("Object.values(__mockSrv.state.visits || {})")
    t.igual(len(visitas), 1, "uma visita por dia por aparelho")
    t.confere(pg.evaluate("/^[0-9a-f-]{36}$/.test(store.get('vid', ''))"), "código aleatório do aparelho")


def teste_resultado_do_dia_sem_conta_entra_na_contagem(t):
    pg = t.pagina(data=DIA)
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    t.confere(pg.evaluate("Object.values(__mockSrv.state.visits).some(v => v.diaria === 1)"), "acerto em 1 contado")


def teste_palavra_do_dia_sem_verbete_mostra_link(t):
    pg = t.pagina(data=DIA)
    t.modo(pg, "daily")
    pg.wait_for_timeout(300)
    pg.evaluate("loadMeanings().then(() => { delete meanings[__mockSrv.answerFor(game.day).n]; })")
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    pg.click("#md .end-sig summary")                  # a linha "O que significa X" abre o verbete
    t.confere("Ver no Wikcionário" in t.texto_modal(pg), "sem verbete, a Palavra do dia mostra o link do dicionário")


def teste_painel(t):
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    pg.wait_for_timeout(1500)                 # registra a visita
    painel = ctx.new_page()
    _aceitar_confirmacoes(t, painel)
    painel.goto(t.url.replace("index.html", "") + "painel.html")
    painel.wait_for_timeout(800)
    t.confere("Entrar com Google" in painel.inner_text("body"), "sem login, pede para entrar")
    painel.click("#entrar")
    painel.wait_for_timeout(800)
    t.confere("não faz parte da equipe" in painel.inner_text("body"), "conta comum não vê o painel")
    painel.evaluate("__mockSrv.admin = true; atualizar()")
    painel.wait_for_timeout(600)
    texto = painel.inner_text("#conteudo")
    t.confere("Visão geral" in texto and "PRECISA DE ATENÇÃO" in texto.upper(), f"o painel abre na visão geral: {texto[:200]!r}")
    for secao in ("Visão geral", "Números", "Moderação", "Jogadores", "Mensagens", "Avisos", "Torneios", "Aparências", "Insígnias", "Membros e cargos", "Histórico", "Sistema"):
        t.confere(secao in painel.inner_text("#abas"), f"o dono vê a seção {secao} no menu")
    _ir_para(painel, "numeros")
    painel.wait_for_timeout(500)
    texto = painel.inner_text("body")
    t.confere("pessoas abriram o jogo" in texto and "dia a dia" in texto.lower(), f"painel com os números: {texto[:200]!r}")
    with painel.expect_download() as baixado:
        painel.click("#backup")
    t.confere(baixado.value.suggested_filename.startswith("letrada-backup-"), "cópia de segurança baixada")


def teste_moderacao_pelo_painel(t):
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    pg.evaluate("""(() => { const s = __mockSrv.state;
      s.players['outro'] = {id: 77, nome: 'Nome Feio', jogos: 0, vitorias: 0, sequencia: 0, melhor: 0, ultimo_dia: 0, dist: [0,0,0,0,0,0], den: [1, 2]};
      localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    painel = ctx.new_page()
    _aceitar_confirmacoes(t, painel)
    painel.goto(t.url.replace("index.html", "") + "painel.html")
    painel.wait_for_timeout(600)
    painel.click("#entrar")
    painel.wait_for_timeout(400)
    painel.evaluate("__mockSrv.admin = true; atualizar()")
    painel.wait_for_timeout(400)
    _ir_para(painel, "moderacao")
    painel.wait_for_timeout(500)
    texto = painel.inner_text("#conteudo")
    t.confere("Nome Feio" in texto and "2 denúncias" in texto, f"denúncia aparece: {texto[:200]!r}")
    painel.fill("[data-j='77'] [data-termo]", "feio")
    painel.click("[data-j='77'] [data-acao=proibir]")          # sem motivo: não faz nada
    painel.wait_for_timeout(300)
    t.igual(painel.evaluate("__mockSrv.state.players['outro'].nome"), "Nome Feio", "penalidade sem motivo não acontece")
    painel.fill("[data-j='77'] [data-motivo]", "apelido ofensivo")
    painel.click("[data-j='77'] [data-acao=proibir]")
    painel.wait_for_timeout(600)
    t.igual(painel.evaluate("__mockSrv.state.players['outro'].nome"), "Sr(a) Lontra 3077", "apelido trocado")
    t.confere("feio" in painel.evaluate("__mockSrv.state.termos"), "termo proibido guardado")
    t.confere("Nenhuma denúncia pendente" in painel.inner_text("#conteudo"), "denúncia resolvida")
    t.confere("apelido ofensivo" in painel.inner_text("#conteudo"), "o motivo aparece no histórico")
    painel.fill("#novoTermo input[type=text]", "xpto")
    painel.fill("#novoTermo [data-motivo]", "palavrão")
    painel.click("[data-proibir-termo]")
    painel.wait_for_timeout(500)
    t.confere("xpto" in painel.evaluate("__mockSrv.state.termos"), "proibir termo direto")


def teste_id_publico_no_perfil_e_busca_no_painel(t):
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    entrar(t, pg)
    t.menu(pg, "Configurações")
    pg.wait_for_timeout(300)
    codigo = pg.evaluate("profile.codigo")
    t.confere(("#" + codigo) in t.texto_modal(pg), "o ID aparece nas Configurações")
    pg.click("#md [data-account-open]")
    pg.click("[data-copy-id]")
    pg.wait_for_timeout(300)
    t.confere(codigo in pg.inner_text("#toasts"), "copiar o ID (ou mostrar para copiar à mão)")
    painel = ctx.new_page()
    _aceitar_confirmacoes(t, painel)
    painel.goto(t.url.replace("index.html", "") + "painel.html")
    painel.wait_for_timeout(600)
    painel.evaluate("__mockSrv.admin = true; aba = 'moderacao'; atualizar()")
    painel.wait_for_timeout(500)
    painel.fill("#busca input", "#" + codigo.lower())
    painel.keyboard.press("Enter")
    painel.wait_for_timeout(500)
    t.confere("Raphael" in painel.inner_text("#achado"), "o painel acha o jogador pelo ID")


def _outro_jogador(pg, pid=60, codigo="AMG234", nome="Amiga", venceu=True):
    pg.evaluate(f"""(() => {{ const s = __mockSrv.state, d = __mockSrv.today();
      s.players['p{pid}'] = {{id: {pid}, codigo: '{codigo}', nome: '{nome}', jogos: 1, vitorias: 1, sequencia: 2, melhor: 2, ultimo_dia: d, dist: [0,0,0,0,0,0]}};
      if ({str(venceu).lower()}) s.games['{pid}:' + d] = {{jogador: {pid}, dia: d, palpites: ['A','B'], ganhou: true, inicio: Date.now(), segundos: 40}};
      localStorage.setItem('__mockSrv', JSON.stringify(s)); }})()""")


def teste_ranking_mostra_minha_posicao_fora_do_top(t):
    pg = t.pagina(data=DIA)
    pg.evaluate("""(() => { const s = __mockSrv.state, d = __mockSrv.today();
      for (let i = 0; i < 55; i++) { s.players['b' + i] = {id: 100 + i, codigo: 'B' + i, nome: 'Bot ' + i, sequencia: 0, ultimo_dia: 0};
        s.games[(100 + i) + ':' + d] = {jogador: 100 + i, dia: d, palpites: ['A'], ganhou: true, inicio: Date.now(), segundos: 5}; }
      localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    entrar(t, pg)
    t.menu(pg, "Configurações")
    t.menu(pg, "Configurações") if not pg.evaluate("isModalOpen()") else None
    pg.evaluate("closeModal(); setMode('daily')")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.outra_palavra(pg))
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    pg.evaluate("showRanking('dia', false)")
    pg.wait_for_timeout(500)
    texto = t.texto_modal(pg)
    t.confere("Você está em 56º" in texto and "⋯" in texto, f"posição fora do top 50: {texto[:160]!r}")
    pg.click("[data-rank=mes]")
    pg.wait_for_timeout(400)
    t.confere("pts" in t.texto_modal(pg), "aba do mês com pontos")


def teste_regras_do_apelido(t):
    """Repetido e inválido recusados, ofensivo vira fofo, fofo troca na hora, depois 1 correção e prazo de 30 dias."""
    pg = t.pagina(data=DIA)
    pg.evaluate("__mockSrv.state.players['outro'] = {id: 99, nome: 'Ana', jogos: 0, vitorias: 0, sequencia: 0, melhor: 0, ultimo_dia: 0, dist: [0,0,0,0,0,0]}")
    entrar(t, pg, apelido="ana")
    t.confere("já está em uso" in t.texto_modal(pg), "apelido repetido")
    pg.fill("#nick", "<b>")
    pg.click("[data-nick-save]")
    pg.wait_for_timeout(300)
    t.confere("Use de 3 a 20" in t.texto_modal(pg), "apelido inválido")
    pg.fill("#nick", "B0st4 Total")
    pg.click("[data-nick-save]")
    pg.wait_for_timeout(500)
    texto = t.texto_modal(pg)
    t.confere("não pode" in texto and "Sr(a)" in texto, f"deveria avisar e mostrar o apelido fofo: {texto[:200]!r}")
    t.confere(pg.evaluate("profile.nome.startsWith('Sr(a)')"), "o apelido virou fofo")
    pg.evaluate("closeModal()")
    t.menu(pg, "Configurações")
    pg.click("#md [data-account-open]")
    pg.click("[data-nick]")
    pg.fill("#nick", "Primeiro")                    # quem ficou com apelido fofo escolhe outro na hora
    pg.click("[data-nick-save]")
    pg.wait_for_timeout(500)
    t.igual(pg.evaluate("profile.nome"), "Primeiro", "apelido fofo troca sem esperar")
    pg.click("[data-nick]")
    t.confere("correção grátis" in t.texto_modal(pg), "explica a correção grátis")
    pg.fill("#nick", "Corrigido")
    pg.click("[data-nick-save]")
    pg.wait_for_timeout(500)
    pg.click("[data-nick]")
    pg.wait_for_timeout(300)
    texto = t.texto_modal(pg)
    t.confere("poderá mudar o apelido de novo em 30 dias" in texto and not pg.query_selector("#nick"),
              f"depois da correção, mostra o prazo: {texto[:160]!r}")


def teste_ranking_em_painel_com_filtros_fixos_e_nome_com_reticencias(t):
    """Ranking no padrão de painel: período e Todos/Amigos no cabeçalho fixo (alvos de 44 px, as quatro
    abas cabem em 360 px), a lista rola embaixo, nome comprido com reticências e o cartão do jogador
    num painel com "‹ Ranking"."""
    pg = t.pagina(data=DIA, largura=360, altura=640)
    _outro_jogador(pg, 61, "EST345", "Estranho com um nome bem comprido mesmo")
    for i in range(12):
        _outro_jogador(pg, 70 + i, f"BOT{i:03d}", f"Jogador {i}")
    entrar(t, pg)
    pg.evaluate("closeModal(); showRanking('dia', false)")
    pg.wait_for_selector("#md .rank li")
    t.igual(pg.locator("#md .pn-topo [data-rank]").count(), 4, "período no cabeçalho fixo")
    t.igual(pg.locator("#md .pn-topo [data-scope]").count(), 2, "Todos e Amigos no cabeçalho (com conta)")
    medidas = pg.evaluate("""[...document.querySelectorAll('#md .pn-topo [data-rank], #md .pn-topo [data-scope]')].map(b =>
      [b.textContent, Math.round(b.getBoundingClientRect().height), b.scrollWidth <= b.clientWidth + 1])""")
    t.confere(all(h >= 44 and cabe for _, h, cabe in medidas), f"alvos de 44 px e rótulos inteiros: {medidas}")
    t.confere(pg.evaluate("(() => { const md = document.getElementById('md'); return md.scrollWidth <= md.clientWidth + 1; })()"),
              "nada passa da largura")
    nome = pg.evaluate("""(() => { const b = [...document.querySelectorAll('#md .rk-name')].find(e => e.textContent.includes('comprido'));
      return [b.scrollWidth > b.clientWidth, getComputedStyle(b).textOverflow]; })()""")
    t.igual(nome, [True, "ellipsis"], "nome comprido cortado com reticências")
    topo = pg.evaluate("document.querySelector('#md [data-rank=dia]').getBoundingClientRect().top")
    pg.evaluate("document.querySelector('#md .pn-corpo').scrollTop = 400")
    pg.wait_for_timeout(100)
    t.igual(pg.evaluate("document.querySelector('#md [data-rank=dia]').getBoundingClientRect().top"), topo, "o filtro não rola com a lista")
    pg.click("#md [data-card]:has-text('Jogador 3')")
    pg.wait_for_selector("#md [data-painel=cartao] .pn-num")
    t.confere("Partidas" in t.texto_modal(pg) and pg.inner_text("#md [data-panel-back]").strip() == "Ranking", "cartão num painel com ‹ Ranking")
    pg.click("#md [data-panel-back]")
    pg.wait_for_selector("#md [data-painel^=ranking-]")


def teste_amigos(t):
    """Pedido recebido e aceito, pedido enviado e ranking só de amigos."""
    pg = t.pagina(data=DIA)
    _outro_jogador(pg)
    _outro_jogador(pg, 61, "EST345", "Estranho")
    pg.evaluate("""(() => { const s = __mockSrv.state; s.requests = [{de: 60, para: 1}]; localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    entrar(t, pg)
    t.menu(pg, "Configurações")
    t.igual(pg.inner_text("#md [data-account-open] .badge"), "1", "contador de pedidos no cartão da conta")
    pg.click("#md [data-account-open]")
    pg.wait_for_selector("#md [data-faccept='AMG234']")
    # os rótulos das seções aparecem em maiúsculas (CSS): o texto confere pelo textContent
    t.confere("Pedidos para você (1)" in pg.text_content("#md"), "Amigos e conta mostra o pedido logo no começo, com o contador")
    pg.click("[data-faccept='AMG234']")
    pg.wait_for_timeout(500)
    t.confere("Seus amigos (1)" in pg.text_content("#md"), "pedido aceito")
    pg.fill("#fid", "#est345")
    pg.click("[data-fadd]")
    pg.wait_for_selector("#md [data-friends-all=enviados]")
    t.confere("Pedidos enviados (1)" in pg.text_content("#md") and pg.locator("#md [data-fcancel]").count() == 0,
              "o pedido enviado fica fora da tela principal, só com a linha que leva até ele")
    pg.click("#md [data-ranking]")
    pg.wait_for_timeout(500)
    pg.click("[data-scope=amigos]")
    pg.wait_for_timeout(500)
    texto = t.texto_modal(pg)
    t.confere("Amiga" in texto and "Estranho" not in texto, f"aba Amigos só com amigos: {texto[:200]!r}")
    pg.click("[data-scope=todos]")
    pg.wait_for_timeout(400)
    t.confere("Estranho" in t.texto_modal(pg), "aba Todos com todo mundo")


# O painel não usa os diálogos do navegador (alert, confirm, prompt): confirma numa janela própria
# (<dialog class="confirmar">). Nos testes, ela é aceita sozinha, como quem clica no botão principal;
# o texto de cada uma fica em window.__confirmacoes. Diálogo do navegador no painel é erro.
ACEITAR_CONFIRMACOES = """(() => { window.__confirmacoes = [];
  new MutationObserver(() => {
    const d = document.querySelector('dialog.confirmar[open]:not([data-visto])');
    if (!d) return;
    d.dataset.visto = '1';
    __confirmacoes.push(d.innerText);
    const motivo = d.querySelector('[data-motivo-janela]');
    if (motivo && !motivo.value) motivo.value = 'motivo do teste';
    setTimeout(() => d.querySelector('[data-sim]').click(), 0);
  }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
})()"""


def _aceitar_confirmacoes(t, painel):
    """Aceita as confirmações do painel sozinho (chame antes de abrir a página)."""
    painel.add_init_script(ACEITAR_CONFIRMACOES)
    painel.on("dialog", lambda d: (t.erros.append(f"diálogo do navegador no painel: {d.message}"), d.dismiss()))


def _ir_para(painel, aba):
    """Troca de seção pelo menu, como no celular: abre "Seções" se ele estiver à vista."""
    if painel.is_visible("#menuSecoes"):
        painel.click("#menuSecoes")
    painel.click(f"[data-aba={aba}]")


def _abrir_painel(t, ctx, aba="", aceitar=True):
    """Abre o painel já com a conta de dono. aceitar=False: as confirmações esperam o teste responder."""
    painel = ctx.new_page()
    if aceitar:
        _aceitar_confirmacoes(t, painel)
    else:
        painel.on("dialog", lambda d: (t.erros.append(f"diálogo do navegador no painel: {d.message}"), d.dismiss()))
    painel.goto(t.url.replace("index.html", "") + "painel.html")
    painel.wait_for_timeout(600)
    if painel.is_visible("#entrar"):             # na segunda vez a sessão já está aberta
        painel.click("#entrar")
        painel.wait_for_timeout(400)
    painel.evaluate(f"__mockSrv.admin = true; {'aba = ' + repr(aba) + '; ' if aba else ''}atualizar()")
    painel.wait_for_timeout(500)
    return painel


def teste_sugestao_resposta_e_painel(t):
    """Envio com aviso de link, resposta no painel, resposta no jogo, resolver e apagar."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    t.menu(pg, "Configurações")
    pg.click("#md [data-panel-go=sobre]")
    pg.click("[data-feedback]")
    pg.click("[data-fb-type=erro]")
    pg.fill("#fbText", "veja www.spam.com")
    pg.click("[data-fb-send]")
    pg.wait_for_timeout(500)
    t.confere("Links não são aceitos" in pg.inner_text("body"), "link recusado com aviso")
    t.confere(pg.input_value("#fbText") == "veja www.spam.com", "o texto continua escrito depois do erro")
    pg.fill("#fbText", "A tela piscou quando acertei")
    pg.click("[data-fb-send]")
    pg.wait_for_timeout(600)
    t.confere("Mensagem enviada" in t.texto_modal(pg), "confirmação de envio")
    msgs = pg.evaluate("__mockSrv.state.msgs")
    t.igual(len(msgs), 1, "uma mensagem no servidor")
    t.igual(msgs[0]["tipo"], "erro", "com o tipo escolhido")
    t.confere(msgs[0]["tecnico"]["versao"] and "x" in msgs[0]["tecnico"]["tela"], f"com dados técnicos: {msgs[0]['tecnico']}")

    painel = _abrir_painel(t, ctx)
    t.igual(painel.inner_text("#nMsg"), "1", "contador de novas na aba")
    _ir_para(painel, "mensagens")
    painel.wait_for_timeout(500)
    t.confere("A tela piscou quando acertei" in painel.inner_text("#conteudo"), "mensagem aparece no painel")
    painel.click("[data-msg=responder]")
    painel.fill(".resp-form textarea", "Já corrigi, obrigado!")
    painel.click("[data-msg=enviar_resposta]")
    painel.wait_for_timeout(500)
    t.confere("ainda não vista" in painel.inner_text("#conteudo"), "painel mostra a resposta ainda não vista")
    painel.close()

    pg.reload()
    pg.wait_for_timeout(6500)
    texto = t.texto_modal(pg)
    t.confere("Você recebeu uma resposta" in texto and "Já corrigi" in texto and "piscou" in texto,
              f"resposta aparece ao abrir o jogo: {texto[:200]!r}")
    t.confere(pg.evaluate("__mockSrv.state.msgs[0].resposta_vista"), "marcada como vista")
    pg.click("#md .pn-pe [data-close]")
    pg.reload()
    pg.wait_for_timeout(6000)
    t.confere("Você recebeu" not in pg.inner_text("body"), "não aparece de novo")
    t.menu(pg, "Configurações")
    pg.click("#md [data-panel-go=sobre]")
    pg.click("[data-replies]")
    t.confere("Já corrigi" in t.texto_modal(pg), "dá para reler nas Configurações")

    painel = _abrir_painel(t, ctx, "mensagens")
    painel.click("[data-msg=resolvida]")
    painel.wait_for_timeout(500)
    t.confere("Nenhuma mensagem pendente" in painel.inner_text("#conteudo"), "resolvida sai da lista")
    t.confere(painel.is_hidden("#nMsg"), "contador some")
    painel.click("[data-alternar]")
    painel.wait_for_timeout(400)
    painel.click("[data-msg=apagar]")
    painel.wait_for_timeout(500)
    t.igual(painel.evaluate("__mockSrv.state.msgs.length"), 0, "apagada")


def teste_equipe_insignias_e_avisos(t):
    """Dono monta a equipe e as insígnias; o jogo mostra insígnias e o aviso de penalidade com o motivo."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    _outro_jogador(pg)                                   # Amiga, #AMG234, acertou hoje
    entrar(t, pg)
    meu = pg.evaluate("profile.codigo")
    painel = _abrir_painel(t, ctx, "equipe")
    painel.fill("#novoMembro input", "#amg234")
    painel.click("[data-add-membro]")                    # cargo padrão: Moderador
    painel.wait_for_timeout(500)
    t.confere("Amiga" in painel.inner_text("#conteudo"), "Amiga entrou na equipe")
    _ir_para(painel, "insignias")
    painel.wait_for_timeout(500)
    painel.click("[data-ins-nova]")
    painel.wait_for_timeout(300)
    nova = "[data-ins-id=''] "
    painel.fill(nova + "[data-i-nome]", "Campeão")
    painel.fill(nova + "[data-i-icone]", "🏆")
    painel.fill(nova + "[data-i-desc]", "Venceu o torneio de dezembro")
    painel.select_option(nova + "[data-i-visual]", "dourado")
    painel.click(nova + "[data-salvar-ins]")
    painel.wait_for_timeout(500)
    t.confere("Campeão" in painel.inner_text("#insLista"), "insígnia criada")
    painel.fill("[data-ins-busca]", "dezembro")
    t.igual(painel.locator(".ins-linha").count(), 1, "a busca acha pela descrição")
    painel.click("[data-ins-editar]")
    t.igual(painel.input_value("#insLista [data-i-nome]"), "Campeão", "editar abre só esta insígnia")

    _ir_para(painel, "moderacao")
    painel.wait_for_timeout(500)
    painel.fill("#busca input", meu)
    painel.click("[data-buscar]")
    painel.wait_for_timeout(500)
    painel.select_option("#achado [data-ins]", label="🏆 Campeão")
    painel.click("#achado [data-dar-ins]")
    painel.wait_for_timeout(500)
    t.confere("Campeão" in painel.inner_text("#achado"), "insígnia dada")
    painel.fill("#achado [data-motivo]", "nome de marca")
    painel.click("#achado [data-acao=renomear]")
    painel.wait_for_timeout(500)
    t.confere("nome de marca" in painel.inner_text("#achado"), "histórico do jogador com o motivo")

    painel.select_option("#achado [data-ins]", label="🧪 Testador")
    painel.click("#achado [data-dar-ins]")
    painel.wait_for_timeout(500)

    pg.reload()
    pg.wait_for_timeout(3500)
    texto = t.texto_modal(pg)
    t.confere("Aviso da moderação" in texto and "Motivo: nome de marca" in texto, f"o jogador vê o aviso com o motivo: {texto[:200]!r}")
    t.confere("Você ganhou a insígnia 🏆 Campeão" in texto, f"e o aviso da insígnia ganha: {texto[:200]!r}")
    t.confere("O tema Dourado foi liberado" in texto and "Aparência → Temas" in texto, f"avisa o tema liberado e onde fica: {texto[:400]!r}")
    pg.click("#md [data-unlock-try]")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "dourado", "\"Usar agora\" troca para o tema")
    t.confere(not pg.evaluate("isModalOpen()"), "e fecha o aviso")
    t.menu(pg, "Configurações")
    t.confere("🏆" in t.texto_modal(pg), "insígnia ao lado do nome nas Configurações")
    t.confere(pg.query_selector("#md [data-staff-link]") is None, "quem não é da equipe não vê o atalho do painel")
    t.confere(pg.query_selector("#md [data-selo]") is None, "as insígnias ficam numa janela própria")
    pg.click("#md [data-account-open]")
    pg.click("#md [data-badge-picker]")
    pg.wait_for_selector("#md [data-painel=insignias]")
    t.confere(pg.locator("#md [data-selo][aria-pressed=true] .bpos").first.inner_text() == "1", "a escolhida mostra a ordem")
    t.igual(pg.locator("#md [data-selo][aria-pressed] .pn-seta").count(), 0, "ligar e desligar: sem a seta de abrir")
    pg.click("#md [data-selo]:has-text('Testador')")      # liga a segunda insígnia
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("[profile.selo.n, ...profile.selo.mais.map(b => b.n)]"), ["Campeão", "Testador"], "duas insígnias, na ordem")
    pg.click("[data-selo='0']")
    pg.wait_for_timeout(400)
    t.confere(pg.evaluate("profile.selo") is None, "ocultou as insígnias")
    t.confere("dourado" in pg.evaluate("store.get('looks', [])"), "a insígnia Campeão liberou a aparência Dourado")
    pg.evaluate("store.set('skin', 'dourado'); applySkin('dourado')")
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "dourado", "aparência exclusiva em uso")
    pg.evaluate("closeModal()")
    t.menu(pg, "Configurações")
    pg.click("#md [data-account-open]")
    pg.click("#md [data-ranking]")
    pg.wait_for_timeout(500)
    t.confere(pg.query_selector("#md .selo-i[title='Moderador']") is not None, "Amiga aparece com a insígnia de Moderador no ranking")
    t.confere(pg.query_selector("#md li[data-selo-row]") is not None, "linha da Amiga destacada na cor da insígnia")
    pg.click("#md [data-card]:has-text('Amiga')")
    pg.wait_for_timeout(500)
    texto = t.texto_modal(pg)
    t.confere("Moderador" in texto and "#AMG234" in texto and "Partidas" in texto, f"cartão da Amiga com insígnia e números: {texto[:160]!r}")
    pg.click("#md [data-panel-back]")
    pg.wait_for_timeout(400)
    t.confere(pg.query_selector("#md [data-painel^=ranking-]") is not None and "Ranking" in t.texto_modal(pg), "‹ Ranking volta ao ranking")
    pg.reload()
    pg.wait_for_timeout(3500)
    t.confere("Aviso da moderação" not in pg.inner_text("body"), "o aviso não aparece de novo")


def teste_atalho_do_painel_para_a_equipe(t):
    pg = t.pagina(data=DIA)
    pg.evaluate("__mockSrv.admin = true")                # o dono
    entrar(t, pg)
    pg.evaluate("closeModal()")
    t.menu(pg, "Configurações")
    pg.click("#md [data-account-open]")
    link = pg.query_selector("#md [data-staff-link]")
    t.confere(link is not None and link.get_attribute("href") == "painel.html", "atalho para o painel nas Configurações")


def teste_lista_de_jogadores_no_painel(t):
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    _outro_jogador(pg)
    _outro_jogador(pg, 61, "EST345", "Estranho")
    pg.evaluate("""(() => { const s = __mockSrv.state; s.players.p61.bloqueado = true; localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    painel = _abrir_painel(t, ctx, "jogadores")
    texto = painel.inner_text("#conteudo")
    t.confere("Amiga" in texto and "Estranho" in texto, "todos os jogadores na lista")
    painel.check("[data-so-bloq]")
    painel.wait_for_timeout(400)
    texto = painel.inner_text("#conteudo")
    t.confere("Estranho" in texto and "Amiga" not in texto, "só os bloqueados")
    painel.click("[data-ficha='EST345']")
    painel.wait_for_timeout(600)
    t.confere("#EST345" in painel.inner_text("#achado"), "abre a ficha na aba Moderação")


def teste_aparencia_exclusiva_bloqueada_sem_insignia(t):
    pg = t.pagina()
    pg.evaluate("store.set('skin', 'aurora'); applySkin('aurora')")
    t.confere(pg.evaluate("document.documentElement.dataset.skin") is None, "sem a insígnia, volta ao visual padrão")
    pg.evaluate("showThemes()")
    pg.wait_for_timeout(300)
    t.confere("Aurora" not in t.texto_modal(pg), "aparência exclusiva fica oculta para quem não tem")


XSS = '<img src=x onerror="window.__xss=1"><b>X</b>'


def teste_conta_numa_janela_propria(t):
    """Com conta, as Configurações mostram uma linha curta; perfil, amigos, insígnias e sair ficam no
    painel "Amigos e conta" (o mesmo do ☰), com o ID e "Copiar ID" fixos no cabeçalho."""
    pg = t.pagina(data=DIA)
    entrar(t, pg)
    t.menu(pg, "Configurações")
    t.confere(pg.query_selector("#md [data-account-open]") is not None and pg.query_selector("#md [data-logout]") is None,
              "Configurações mostra só a linha da conta")
    pg.click("#md [data-account-open]")
    pg.wait_for_selector("#md [data-painel=conta] #pn-amigos")
    texto = pg.text_content("#md")
    t.confere("Amigos e conta" in texto and "Seus amigos" in texto and "Sair da conta" in texto, f"o painel tem tudo da conta: {texto[:160]!r}")
    t.confere(pg.locator("#md .pn-topo [data-copy-id]").count() == 1, "o ID e o Copiar ID ficam no cabeçalho fixo")
    pg.click("#md [data-panel-back]")
    t.confere(pg.query_selector("#md [data-painel=config]") is not None, "voltar leva às Configurações")
    pg.evaluate("closeModal()")
    t.menu(pg, "Amigos e conta")
    t.confere(pg.query_selector("#md [data-painel=conta]") is not None, "o ☰ abre o mesmo painel")
    pg.click("#md [data-nick]")
    t.confere(pg.query_selector("#md [data-painel=apelido] #nick") is not None, "Mudar apelido abre o painel do apelido")
    pg.click("#md [data-panel-back]")
    t.confere(pg.query_selector("#md [data-painel=conta]") is not None, "e volta para Amigos e conta")


def teste_amigos_remover_pede_confirmacao_e_enter_adiciona(t):
    """Remover um amigo pergunta antes (Cancelar mantém e volta para onde estava); o Enter no campo do ID
    adiciona; showFriends() abre a tela "Seus amigos"."""
    pg = t.pagina(t.contexto(largura=390, altura=640, data=DIA))
    _outro_jogador(pg)
    _outro_jogador(pg, 61, "EST345", "Estranho")
    entrar(t, pg)
    pg.evaluate("""(() => { const s = __mockSrv.state, me = Object.values(s.players).find(p => p.codigo === profile.codigo);
      s.friends = [[me.id, 60]]; localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    pg.evaluate("closeModal(); showFriends()")
    pg.wait_for_selector("#md [data-painel=amigos] [data-fremove='AMG234']")
    t.igual(pg.inner_text("#md [data-panel-back]").strip(), "Amigos e conta", "a lista tem o ‹ Amigos e conta")
    pg.click("#md [data-fremove='AMG234']")
    t.confere("Remover Amiga?" in t.texto_modal(pg), "pergunta antes de remover")
    t.igual(pg.evaluate("document.activeElement.hasAttribute('data-cf-cancel')"), True, "perigosa: o foco começa em Cancelar")
    pg.click("#md [data-cf-cancel]")
    pg.wait_for_selector("#md [data-painel=amigos] [data-fremove='AMG234']")
    t.igual(pg.evaluate("__mockSrv.state.friends.length"), 1, "Cancelar mantém o amigo e volta para a lista")
    pg.click("#md [data-fcard='AMG234']")
    pg.wait_for_selector("#md [data-painel=cartao] .pc-nome")
    t.confere("Amiga" in t.texto_modal(pg), "tocar no nome do amigo abre o cartão dele")
    t.igual(pg.inner_text("#md [data-panel-back]").strip(), "Seus amigos", "o cartão volta para a lista")
    pg.click("#md [data-panel-back]")
    pg.wait_for_selector("#md [data-painel=amigos] [data-fcard='AMG234']")
    pg.click("#md [data-panel-back]")
    pg.wait_for_selector("#md [data-painel=conta] #fid")
    pg.fill("#fid", "#est345")
    pg.press("#fid", "Enter")
    pg.wait_for_selector("#md [data-friends-all=enviados]")
    t.igual(pg.input_value("#fid"), "", "Enter adiciona e limpa o campo")
    pg.click("#md [data-painel=conta] [data-fremove='AMG234']")
    pg.click("#md [data-cf-ok]")
    pg.wait_for_function("document.querySelector('#md [data-painel=conta]') && document.querySelector('#md').textContent.includes('Seus amigos (0)')")
    t.igual(pg.evaluate("__mockSrv.state.friends.length"), 0, "confirmar remove e volta para Amigos e conta")
    alvos = pg.evaluate("""[...document.querySelectorAll('#md .pn-fim .btn, #md .pn-ib, #md .pn-x')].map(e => {
      const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::before');
      return [e.textContent.trim() || e.getAttribute('aria-label'), Math.round(Math.max(r.width, parseFloat(a.width) || 0)), Math.round(Math.max(r.height, parseFloat(a.height) || 0))]; })""")
    t.confere(alvos and all(w >= 44 and h >= 44 for _, w, h in alvos), f"toque de 44 px nos botões das linhas: {alvos}")


def _amigos_simulados(pg, n, enviados=0, recebidos=0):
    """Cria `n` amigos (alguns online, outros vistos há pouco, o resto sem data), `enviados` pedidos
    enviados e `recebidos` pedidos recebidos para a conta conectada, no Supabase de mentira."""
    pg.evaluate(f"""(() => {{ const s = __mockSrv.state, me = Object.values(s.players).find(p => p.codigo === profile.codigo);
      s.friends = []; s.requests = [];
      const agora = Date.now(), nomes = ['Zeca', 'Ana', 'Bia', 'Caio', 'Duda', 'Edu', 'Fábio', 'Gabi', 'Hugo', 'Íris'];
      for (let i = 0; i < {n + enviados + recebidos}; i++) {{
        const id = 500 + i, nome = nomes[i % nomes.length] + (i >= nomes.length ? ' ' + i : '');
        // 2 online, 3 vistos há pouco (do mais novo ao mais velho), o resto sem data
        const visto = i < 2 ? new Date(agora - 30e3).toISOString() : i < 5 ? new Date(agora - (i - 1) * 3600e3).toISOString() : null;
        s.players['f' + i] = {{ id, codigo: 'F' + String(1000 + i), nome, jogos: 1, vitorias: 1, sequencia: 0, melhor: 0, ultimo_dia: 0, dist: [0,0,0,0,0,0], online_em: visto }};
        if (i < {n}) s.friends.push([me.id, id]);
        else if (i < {n + enviados}) s.requests.push({{ de: me.id, para: id }});
        else s.requests.push({{ de: id, para: me.id }});
      }}
      localStorage.setItem('__mockSrv', JSON.stringify(s)); }})()""")


def _contar_chamadas(pg):
    """Liga a contagem das chamadas meus_amigos (o jogo chama rpc, que é global)."""
    pg.evaluate("""(() => { if (window.__rpcConta) return; window.__rpcConta = {}; const original = window.rpc;
      window.rpc = (nome, ...resto) => { window.__rpcConta[nome] = (window.__rpcConta[nome] || 0) + 1; return original(nome, ...resto); }; })()""")


def teste_configuracoes_so_com_o_atalho_da_conta(t):
    """Com conta, a seção Conta das Configurações tem só a linha "Amigos e conta" (com a bolinha dos
    pedidos); Guardar progresso e Apagar estatísticas ficam em Dados. Sem conta, "Entrar com Google"
    leva para Amigos e conta."""
    pg = t.pagina(t.contexto(online=True, data=DIA))     # com o servidor de salas: o navegador recebe notificações
    t.confere(pg.evaluate("reminderSupported()"), "notificações disponíveis no teste")
    t.menu(pg, "Configurações")
    t.igual(pg.locator("#md #pn-conta .pn-linha").count(), 1, "sem conta: uma linha só na seção Conta")
    t.confere("Entrar com Google" in pg.inner_text("#md #pn-conta"), "sem conta: Entrar com Google")
    t.igual(pg.locator("#md #pn-dados [data-backup]").count() + pg.locator("#md #pn-dados [data-reset]").count(), 2, "Guardar e Apagar em Dados")
    t.igual(pg.locator("#md [data-ranking]").count(), 0, "o ranking saiu das Configurações (está em Amigos e conta)")
    pg.click("#md #pn-conta [data-account-open]")
    pg.wait_for_selector("#md [data-painel=conta] .pn-vazio")
    pg.evaluate("closeModal()")
    entrar(t, pg)
    _amigos_simulados(pg, 3, recebidos=2)
    pg.evaluate("closeModal(); loadFriends().then(() => showSettings('conta'))")
    pg.wait_for_selector("#md #pn-conta [data-account-open] .badge")
    linhas = pg.locator("#md #pn-conta .pn-linha")
    t.igual(linhas.count(), 1, "com conta: uma linha só")
    t.confere("Amigos e conta" in linhas.inner_text() and "Raphael" in linhas.inner_text(), f"a linha: {linhas.inner_text()!r}")
    t.igual(pg.inner_text("#md #pn-conta .badge"), "2", "a bolinha conta os pedidos")
    for fora in ("[data-logout]", "[data-delacct]", "[data-nick]", "[data-online-sw]", "[data-badge-picker]", "[data-copy-id]"):
        t.igual(pg.locator(f"#md {fora}").count(), 0, f"{fora} só em Amigos e conta")
    pg.click("#md #pn-conta [data-account-open]")
    pg.wait_for_selector("#md [data-painel=conta] [data-logout]")
    pg.click("#md [data-account-alerts]")
    pg.wait_for_selector("#md [data-painel=config] #pn-notificacoes")
    pg.wait_for_function("Math.abs(document.getElementById('pn-notificacoes').getBoundingClientRect().top - document.querySelector('#md .pn-corpo').getBoundingClientRect().top) < 40")
    t.confere(True, "Notificações, em Amigos e conta, leva ao bloco das Configurações")


def teste_amigos_e_conta_sem_conta(t):
    """Sem conta, Amigos e conta (pelo ☰ e pelas Configurações) mostra o convite: Entrar com Google, o
    motivo (ranking, amigos, progresso em qualquer aparelho), que é opcional, e o ranking."""
    pg = t.pagina(t.contexto(largura=360, altura=640, data=DIA))
    t.menu(pg, "Amigos e conta")
    pg.wait_for_selector("#md [data-painel=conta] .pn-vazio")
    texto = pg.text_content("#md")
    for trecho in ("Entrar com Google", "ranking", "amigos", "qualquer aparelho", "opcional", "Ver o ranking"):
        t.confere(trecho in texto, f"sem conta, o painel fala de {trecho!r}")
    t.igual(pg.locator("#md [data-fid], #md #fid, #md [data-logout]").count(), 0, "sem campo de amigo nem Sair")
    caixa = pg.evaluate("(() => { const b = document.querySelector('#md .pn-vazio [data-login]').getBoundingClientRect(); return [b.height, b.right <= innerWidth]; })()")
    t.confere(caixa[0] >= 44 and caixa[1], f"Entrar com Google: 44 px e dentro da tela ({caixa})")
    pg.click("#md [data-ranking]")
    pg.wait_for_selector("#md [data-painel^=ranking-]")
    pg.evaluate("closeModal(); showSettings()")
    pg.click("#md [data-account-open]")
    pg.wait_for_selector("#md [data-painel=conta] .pn-vazio")
    pg.click("#md .pn-vazio [data-login]")
    pg.wait_for_timeout(800)
    t.confere(pg.evaluate("signedIn()"), "Entrar com Google entra na conta")


def teste_previa_de_5_amigos_e_uma_chamada_so(t):
    """Amigos e conta: pedidos no topo, até 5 amigos (online, vistos há pouco, depois por nome) e "Ver
    todos os amigos (N)" só com mais de 5. Ir e voltar entre as telas chama meus_amigos uma vez só."""
    pg = t.pagina(t.contexto(largura=390, altura=844, data=DIA))
    entrar(t, pg)
    _amigos_simulados(pg, 3)
    pg.evaluate("closeModal(); showAccount()")
    pg.wait_for_selector("#md [data-painel=conta] [data-fremove]")
    t.igual(pg.locator("#md #pn-amigos [data-fremove]").count(), 3, "com 3, a prévia é a lista")
    t.igual(pg.locator("#md [data-friends-all]").count(), 0, "com 5 ou menos, sem Ver todos")
    _amigos_simulados(pg, 12, enviados=2, recebidos=1)
    _contar_chamadas(pg)
    pg.evaluate("closeModal(); showAccount()")
    pg.wait_for_selector("#md [data-painel=conta] #pn-amigos [data-fremove]")
    secoes = pg.evaluate("[...document.querySelectorAll('#md .pn-corpo .pn-sec')].map(s => s.id)")
    t.igual(secoes[0], "pn-pedidos", "pedidos para você no topo")
    t.igual(pg.locator("#md #pn-amigos [data-fremove]").count(), 5, "prévia com 5")
    ordem = pg.evaluate("[...document.querySelectorAll('#md #pn-amigos [data-fremove]')].map(b => b.dataset.fname)")
    t.igual(ordem, ["Ana", "Zeca", "Bia", "Caio", "Duda"], "online primeiro (por nome), depois os vistos há pouco (do mais recente)")
    t.confere("Ver todos os amigos (12)" in pg.inner_text("#md [data-friends-all]"), "Ver todos os amigos (12)")
    t.igual(pg.locator("#md [data-painel=conta] [data-fcancel]").count(), 0, "pedidos enviados fora da tela principal")
    pg.click("#md [data-friends-all]")
    pg.wait_for_selector("#md [data-painel=amigos]")
    t.igual(pg.evaluate("document.activeElement && document.activeElement.id"), "mdTitulo", "o foco vai para o título da tela nova")
    pg.click("#md [data-panel-back]")
    pg.wait_for_selector("#md [data-painel=conta] [data-friends-all]")
    t.igual(pg.evaluate("document.activeElement.hasAttribute('data-friends-all')"), True, "ao voltar, o foco volta ao Ver todos")
    pg.click("#md [data-friends-all]")
    pg.wait_for_selector("#md [data-painel=amigos]")
    pg.click("#md [data-panel-back]")
    pg.wait_for_selector("#md [data-painel=conta]")
    t.igual(pg.evaluate("window.__rpcConta.meus_amigos"), 1, "uma chamada só a meus_amigos, indo e voltando duas vezes")


def teste_lista_completa_busca_e_pedidos_enviados(t):
    """Tela "Seus amigos": todos, na ordem (online, vistos há pouco, depois alfabética); com mais de 10, a
    busca por apelido ou #ID filtra na hora (sem servidor), com o número para o leitor de tela; os
    pedidos enviados ficam recolhidos embaixo, com Cancelar."""
    pg = t.pagina(t.contexto(largura=360, altura=640, data=DIA))
    entrar(t, pg)
    _amigos_simulados(pg, 8, enviados=1)
    pg.evaluate("closeModal(); showFriends()")
    pg.wait_for_selector("#md [data-painel=amigos] [data-fremove]")
    t.igual(pg.locator("#md #fBusca").count(), 0, "com 10 ou menos, sem busca")
    _amigos_simulados(pg, 60, enviados=3)
    _contar_chamadas(pg)
    pg.evaluate("closeModal(); showFriends()")
    pg.wait_for_selector("#md [data-painel=amigos] #fBusca")
    t.igual(pg.locator("#md #fLista > li").count(), 60, "a lista completa")
    nomes = pg.evaluate("[...document.querySelectorAll('#md #fLista [data-fremove]')].map(b => b.dataset.fname)")
    t.igual(nomes[:5], ["Ana", "Zeca", "Bia", "Caio", "Duda"], "online e vistos há pouco primeiro")
    resto = nomes[5:]
    t.igual(resto, sorted(resto, key=lambda n: n.lower().replace("í", "i").replace("á", "a")), "o resto em ordem alfabética")
    rotulo = pg.evaluate("document.querySelector('label[for=fBusca]').textContent")
    t.confere(bool(rotulo.strip()), "a busca tem rótulo")
    t.confere(pg.evaluate("!!document.querySelector('#md .pn-topo #fBusca')"), "a busca fica no cabeçalho fixo")
    pg.fill("#fBusca", "fabio")
    visiveis = pg.evaluate("[...document.querySelectorAll('#md #fLista > li:not([hidden]) [data-fremove]')].map(b => b.dataset.fname)")
    t.confere(visiveis and all(n.startswith("Fábio") for n in visiveis), f"busca pelo apelido, sem acento: {visiveis}")
    t.confere("encontrado" in pg.inner_text("#fBuscaN") and pg.get_attribute("#fBuscaN", "aria-live") == "polite", "o número de resultados é lido")
    pg.fill("#fBusca", "#f1007")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md #fLista > li:not([hidden])')].length"), 1, "busca pelo #ID")
    pg.fill("#fBusca", "ninguem assim")
    t.confere(pg.is_visible("#fNada") and "Nenhum amigo encontrado" in pg.inner_text("#fBuscaN"), "estado vazio da busca")
    pg.fill("#fBusca", "")
    t.igual(pg.evaluate("[...document.querySelectorAll('#md #fLista > li:not([hidden])')].length"), 60, "limpar a busca mostra todos")
    t.igual(pg.evaluate("window.__rpcConta.meus_amigos"), 1, "a busca não chama o servidor")
    det = pg.locator("#md #fEnviados")
    t.confere(det.count() == 1 and not pg.evaluate("document.getElementById('fEnviados').open"), "pedidos enviados recolhidos")
    t.confere("Pedidos enviados (3)" in det.inner_text(), "com o número")
    pg.click("#md #fEnviados summary")
    pg.click("#md #fEnviados [data-fcancel]")
    pg.wait_for_function("document.querySelector('#md #fEnviados') && document.querySelector('#md #fEnviados').textContent.includes('Pedidos enviados (2)')")
    t.igual(len([r for r in pg.evaluate("__mockSrv.state.requests")]), 2, "Cancelar desfaz o pedido")


def teste_limite_de_50_amigos(t):
    """Com 40 ou mais, o campo mostra "N de 50"; com 50, adicionar mostra a mensagem do limite sem chamar o
    servidor; o servidor também recusa aceitar pedido com 50."""
    pg = t.pagina(t.contexto(largura=390, altura=844, data=DIA))
    _outro_jogador(pg, 61, "EST345", "Estranho")
    entrar(t, pg)
    _amigos_simulados(pg, 39)
    pg.evaluate("closeModal(); showAccount('adicionar')")
    pg.wait_for_selector("#md [data-painel=conta] [data-friends-all]")
    t.igual(pg.locator("#md #fCount").count(), 0, "com 39, sem contador")
    _amigos_simulados(pg, 42)
    pg.evaluate("closeModal(); showAccount('adicionar')")
    pg.wait_for_selector("#md #fCount")
    t.igual(pg.inner_text("#md #fCount").strip(), "42 de 50 amigos", "contador com 42")
    t.confere("fCount" in pg.get_attribute("#fid", "aria-describedby"), "o contador descreve o campo")
    _amigos_simulados(pg, 50, recebidos=1)
    _contar_chamadas(pg)
    pg.evaluate("closeModal(); showAccount('adicionar')")
    pg.wait_for_selector("#md #fCount")
    pg.fill("#fid", "#est345")
    pg.click("#md [data-fadd]")
    pg.wait_for_function("document.getElementById('fErr') && document.getElementById('fErr').textContent.includes('50 amigos')")
    t.igual(pg.inner_text("#fErr").strip(), "Você chegou a 50 amigos. Remova alguém para adicionar outro.", "mensagem do limite")
    t.igual(pg.evaluate("window.__rpcConta.adicionar_amigo || 0"), 0, "com 50, nem pergunta ao servidor")
    pg.click("#md [data-faccept]")
    pg.wait_for_function("document.getElementById('toasts').textContent.includes('50 amigos')")
    t.igual(pg.evaluate("__mockSrv.state.requests.length"), 1, "aceitar com 50 não passa e o pedido continua")


def teste_apoio_registrado_no_painel_tira_os_anuncios(t):
    """O dono registra o Pix pelo ID: com o preço, a conta fica sem anúncios; a promoção aparece na janela de apoio."""
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    pg.evaluate("ADS.modais = true")       # anúncios nas janelas (desligados no jogo)
    entrar(t, pg)
    codigo = pg.evaluate("profile.codigo")
    painel = ctx.new_page()
    _aceitar_confirmacoes(t, painel)
    painel.goto(t.url.replace("index.html", "") + "painel.html")
    painel.wait_for_timeout(600)
    painel.evaluate("__mockSrv.admin = true; atualizar()")
    painel.wait_for_timeout(600)
    _ir_para(painel, "apoios")
    painel.wait_for_selector("#novoApoio", timeout=5000)
    painel.fill("[data-apoio-id]", "#" + codigo)
    painel.fill("[data-apoio-valor]", "19,99")
    painel.click("[data-apoio-registrar]")
    painel.wait_for_selector("#apoioFeito:has-text('sem anúncios')", timeout=5000)
    _ir_para(painel, "promocoes")
    painel.wait_for_selector("#formPromo", timeout=5000)
    painel.fill("[data-p-pct]", "25")
    t.igual(painel.input_value("[data-p-preco]"), "14,99", "25% de desconto calcula o preço da promoção")
    painel.fill("[data-p-preco]", "9,99")
    t.igual(painel.input_value("[data-p-pct]"), "50", "o preço calcula a porcentagem")
    painel.fill("[data-p-preco]", "14,99")
    painel.fill("[data-p-de]", "2026-12-10")
    painel.fill("[data-p-ate]", "2026-12-20")
    painel.click("[data-promo-salvar]")
    painel.wait_for_timeout(500)
    t.confere(painel.query_selector(".pr-destaque.on") is not None and painel.query_selector(".pr-lista") is not None, "promoção no ar no painel")
    _ir_para(painel, "lancamentos")
    painel.wait_for_timeout(400)
    painel.click("[data-lanc-tipo=anuncios]")
    painel.wait_for_timeout(300)
    painel.fill("[data-lanc-valor]", "35,40")
    painel.click("[data-lanc-salvar]")
    painel.wait_for_timeout(400)
    painel.click("[data-lanc-tipo=custo]")
    painel.wait_for_timeout(300)
    painel.fill("[data-lanc-desc]", "Domínio")
    painel.fill("[data-lanc-valor]", "40")
    painel.click("[data-lanc-salvar]")
    painel.wait_for_timeout(400)
    _ir_para(painel, "financas")
    painel.wait_for_timeout(400)
    painel.fill("[data-meta]", "100")
    painel.click("[data-meta-salvar]")
    painel.wait_for_timeout(400)
    texto = painel.inner_text("#conteudo")
    t.confere("R$ 55,39" in texto and "R$ 15,39" in texto, f"receita (19,99 + 35,40) e lucro (− 40) do mês: {texto[:400]!r}")
    t.confere("de R$ 100,00" in texto and "Só o dono" in texto, "meta e aviso de que só o dono vê")
    _ir_para(painel, "contas")
    painel.wait_for_timeout(400)
    painel.fill("[data-conta-nome]", "Servidor")
    painel.fill("[data-conta-valor]", "100")
    painel.select_option("[data-conta-tipo]", "mensal")
    painel.click("[data-conta-salvar]")
    painel.wait_for_timeout(400)
    t.confere("faltam R$ 44,61" in painel.inner_text("#conteudo"), "conta mensal de R$ 100 com R$ 55,39 de receita: faltam R$ 44,61")
    painel.fill("[data-conta-nome]", "Domínio")
    painel.fill("[data-conta-valor]", "40")
    painel.select_option("[data-conta-tipo]", "anual")
    painel.click("[data-conta-salvar]")
    painel.wait_for_timeout(400)
    texto = painel.inner_text("#conteudo")
    t.confere("✓ coberto" in texto and "R$ 103,33" in texto, f"anual coberta pela receita do ano e total por mês (100 + 40/12): {texto[:300]!r}")
    daqui_3 = painel.evaluate("new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10)")
    painel.click("tr:has-text('Domínio') [data-conta-editar]")
    painel.wait_for_selector("text=Editando: Domínio", timeout=3000)
    painel.fill("[data-conta-vence]", daqui_3)
    painel.fill("[data-conta-obs]", "registro.br, renovação automática")
    painel.click("[data-conta-salvar]")
    painel.wait_for_timeout(500)
    texto = painel.inner_text("#conteudo")
    t.confere("renova em 3 dias" in texto and "registro.br" in texto, f"renovação perto em destaque, com o comentário: {texto[:300]!r}")
    _ir_para(painel, "visao")
    painel.wait_for_timeout(500)
    t.confere("Domínio renova em 3 dias" in painel.inner_text("#conteudo"), "aviso na Visão geral uma semana antes")

    pg.reload()
    pg.wait_for_function(t.PRONTO, timeout=15000)
    pg.wait_for_timeout(800)
    pg.evaluate("DONATION.semAnuncios = true; renderSupportButton()")   # o reload volta à configuração entregue
    t.confere(pg.evaluate("accountAdFree()"), "a conta ficou sem anúncios")
    pg.evaluate("closeModal(); ADS.slot = '123'; window.adsbygoogle = {push() {}}; adState.last = {}; showStats()")
    pg.wait_for_timeout(100)
    t.confere(pg.evaluate("document.getElementById('mdAd').hidden"), "sem anúncio nas estatísticas")
    pg.evaluate("closeModal(); store.del('precoApoio'); priceFetched = false; showDonation()")
    pg.wait_for_timeout(600)
    texto = t.texto_modal(pg)
    t.confere("já está sem anúncios" in texto and not pg.query_selector("#md [data-pix-choice]"), f"quem já tem não vê a oferta: {texto[:120]!r}")


def teste_oferta_sem_anuncios_preenche_o_valor_do_pix(t):
    """Na janela de apoio, "Sem anúncios" põe o valor no Pix; "Valor livre" tira; a promoção aparece riscando o preço."""
    pg = t.pagina(data=DIA)
    pg.evaluate("closeModal(); __mockSrv.state.apoioPreco = {preco: 19.99, promo: 14.99, promo_de: '2026-12-10', promo_ate: '2026-12-20'}; showDonation('sem')")
    pg.wait_for_selector("#md s", timeout=5000)
    t.confere("14,99" in pg.inner_text("#md [data-pix-choice=sem]") and "−25%" in pg.inner_text("#md .pixbadge"), "promoção na oferta, com a porcentagem")
    pg.evaluate("window.__copiado = null; navigator.clipboard.writeText = async x => { window.__copiado = x; }")
    pg.click("#md [data-copy-pix]")
    pg.wait_for_timeout(200)
    t.confere("540514.99" in (pg.evaluate("window.__copiado") or ""), "o Pix já vem com R$ 14,99")
    pg.click("#md [data-pix-choice=livre]")
    pg.click("#md [data-copy-pix]")
    pg.wait_for_timeout(200)
    t.confere("5405" not in (pg.evaluate("window.__copiado") or "X5405"), "valor livre: sem valor no Pix")


# ----- Palavra do dia com conta: a partida tem que entrar no ranking -----
SESSAO_SALVA = "localStorage.setItem('letrada-auth', JSON.stringify({user: {id: 'user-u1', email: 'u1@gmail.com'}}));"
COM_CONTA = "localStorage.setItem('palpite:comConta', 'true');"
# a conta só fica pronta 5 s depois de a biblioteca carregar (como num celular com internet lenta)
CONTA_LENTA = """(() => { const criar = window.supabase.createClient;
  window.supabase.createClient = (...a) => { const c = criar(...a), ouvir = c.auth.onAuthStateChange;
    c.auth.onAuthStateChange = cb => ouvir((e, s) => setTimeout(() => cb(e, s), 5000)); return c; }; })();"""


def _palavra_errada(t, pg):
    resp = t.resposta(pg)
    return pg.evaluate(f"WORD_SOURCES.classic.items.find(x => x.n.length === 5 && x.n !== '{resp}').n")


def teste_diaria_espera_a_conta_carregar(t):
    ctx = t.contexto(data=DIA, armazenamento=JA_JOGOU + SESSAO_SALVA + COM_CONTA)
    ctx.add_init_script(CONTA_LENTA)
    pg = t.pagina(ctx, inicio=True)
    t.confere(pg.evaluate("game.mode === 'daily' && !signedIn()"), "abriu na Palavra do dia com a conta ainda carregando")
    t.palpitar(pg, _palavra_errada(t, pg), esperar=600)
    t.confere(not pg.evaluate("isModalOpen()"), "com sessão salva, não pergunta nada: só espera a conta")
    t.igual(pg.evaluate("game.g.length"), 0, "o palpite espera a conta antes de ir ao servidor")
    pg.wait_for_function("game.g.length === 1", timeout=15000)
    t.confere(pg.evaluate("signedIn()"), "a conta carregou")
    jogos = pg.evaluate("Object.values(__mockSrv.state.games)")
    t.igual(len(jogos), 1, "o palpite foi por jogar_dia (gravado na conta), não por conferir_dia")
    t.igual(len(jogos[0]["palpites"]), 1, "com o palpite feito")


def teste_diaria_sessao_caiu_jogar_sem_contar(t):
    pg = t.pagina(data=DIA, armazenamento=JA_JOGOU + COM_CONTA, inicio=True)
    t.palpitar(pg, _palavra_errada(t, pg), esperar=800)
    t.confere("Você não está na sua conta" in t.texto_modal(pg), "sessão caiu sem sair: pergunta antes do 1º palpite")
    t.igual(pg.evaluate("game.g.length"), 0, "nada vai antes de responder")
    pg.click("#md [data-cf-cancel]")
    pg.wait_for_timeout(2600)
    t.confere(pg.evaluate("game.g.length === 1 && game.semConta === true"), "Jogar sem contar: o palpite segue")
    t.igual(pg.evaluate("Object.keys(__mockSrv.state.games).length"), 0, "sem conta, nada gravado")
    t.palpitar(pg, t.outra_palavra(pg), esperar=2600)
    t.confere(not pg.evaluate("isModalOpen()") and pg.evaluate("game.g.length") == 2, "não pergunta de novo na mesma partida")


def teste_diaria_sessao_caiu_entrar(t):
    pg = t.pagina(data=DIA, armazenamento=JA_JOGOU + COM_CONTA, inicio=True)
    t.palpitar(pg, _palavra_errada(t, pg), esperar=800)
    pg.click("#md [data-cf-ok]")
    pg.wait_for_timeout(800)
    t.igual(pg.evaluate("__mockSrv.logins || 0"), 1, "Entrar chama o login do Google")
    t.confere(pg.evaluate("signedIn()"), "entrou")


def teste_diaria_quem_saiu_de_proposito_nao_ve_a_janela(t):
    pg = t.pagina(data=DIA)
    entrar(t, pg)
    t.confere(pg.evaluate("store.get('comConta') === true"), "entrar marca que há conta neste aparelho")
    pg.evaluate("signOut()")
    pg.wait_for_timeout(500)
    t.confere(pg.evaluate("!signedIn() && store.get('comConta') == null"), "sair de propósito apaga a marca")
    pg.evaluate("closeModal()")
    t.modo(pg, "daily")
    pg.wait_for_timeout(400)
    t.palpitar(pg, _palavra_errada(t, pg))
    t.confere(not pg.evaluate("isModalOpen()"), "quem saiu de propósito joga sem a janela")
    t.igual(pg.evaluate("game.g.length"), 1, "o palpite foi conferido sem conta")


def teste_diaria_jogada_sem_conta_sobe_ao_entrar(t):
    pg = t.pagina(data=DIA)
    t.modo(pg, "daily")
    pg.wait_for_timeout(400)
    t.palpitar(pg, _palavra_errada(t, pg))
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    t.confere(pg.evaluate("game.won && !!game.ini"), "ganhou sem conta")
    pg.evaluate("closeModal()")
    entrar(t, pg)
    pg.wait_for_timeout(800)
    jogos = pg.evaluate("Object.values(__mockSrv.state.games)")
    t.igual(len(jogos), 1, "a partida terminada sem conta sobe ao entrar (a conta não tinha a de hoje)")
    t.confere(jogos[0]["ganhou"] is True and len(jogos[0]["palpites"]) == 2, f"com os dois palpites e a vitória: {jogos}")


def teste_diaria_sobe_com_servidor_sem_comeco(t):
    """Site novo com o SQL antigo (a Action ainda não terminou): jogar_dia sem "comeco" e a partida sobe igual."""
    pg = t.pagina(data=DIA)
    pg.evaluate("__mockSrv.semComeco = true")
    t.modo(pg, "daily")
    pg.wait_for_timeout(400)
    t.palpitar(pg, _palavra_errada(t, pg))
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    pg.evaluate("closeModal()")
    entrar(t, pg)
    pg.wait_for_function("Object.values(__mockSrv.state.games).some(j => j.palpites.length === 2)", timeout=5000)
    jogos = pg.evaluate("Object.values(__mockSrv.state.games)")
    t.confere(jogos[0]["ganhou"] is True, f"subiu inteira, com a vitória: {jogos}")
    t.igual(pg.evaluate("__mockSrv.comecos"), [None, None], "os dois palpites foram sem comeco, depois da recusa")
    t.confere(pg.evaluate("dailySyncedDay === game.day"), "e o dia ficou sincronizado")


def teste_diaria_sem_contar_terminada_nao_sobe(t):
    pg = t.pagina(data=DIA, armazenamento=JA_JOGOU + COM_CONTA, inicio=True)
    t.palpitar(pg, t.resposta(pg), esperar=800)
    pg.click("#md [data-cf-cancel]")
    pg.wait_for_timeout(3800)
    t.confere(pg.evaluate("game.won"), "ganhou sem contar")
    pg.evaluate("closeModal()")
    entrar(t, pg)
    pg.wait_for_timeout(800)
    t.igual(pg.evaluate("Object.keys(__mockSrv.state.games).length"), 0, "escolheu Jogar sem contar: a partida terminada não sobe")
