"""Conta Google, ranking e progresso na nuvem (com o servidor de mentira de mock_supabase.js)."""
import json

from apoio import JA_JOGOU

DIA = "2026-12-12T10:00:00-03:00"


def entrar(t, pg, apelido="Raphael"):
    pg.click("#bSet")
    pg.click("[data-login]")
    pg.wait_for_timeout(800)
    t.confere("Bem-vindo ao ranking" in t.texto_modal(pg), "depois de entrar, deveria pedir um apelido")
    pg.fill("#nick", apelido)
    pg.click("[data-nick-save]")
    pg.wait_for_timeout(500)


def teste_entrar_escolher_apelido_e_ranking(t):
    pg = t.pagina(data=DIA)
    entrar(t, pg)
    t.confere(pg.evaluate("signedIn() && profile.nome === 'Raphael'"), "conta e apelido")
    pg.click("[data-m=daily]")
    pg.wait_for_timeout(400)
    t.palpitar(pg, t.outra_palavra(pg))
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    jogos = pg.evaluate("Object.values(__mockSrv.state.games)")
    t.igual(len(jogos), 1, "a partida com conta fica gravada no servidor")
    t.igual(len(jogos[0]["palpites"]), 2, "com os dois palpites")
    pg.click("[data-ranking]")
    pg.wait_for_timeout(600)
    texto = t.texto_modal(pg)
    t.confere("Raphael" in texto and "(você)" in texto and "2/6" in texto, f"deveria aparecer no ranking de hoje: {texto[:200]!r}")


def teste_sem_conta_nada_fica_gravado(t):
    pg = t.pagina(data=DIA)
    pg.click("[data-m=daily]")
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
    outro.click("#bSet")
    outro.click("[data-login]")
    outro.wait_for_timeout(3500)      # junta, guarda e recarrega
    t.igual(outro.evaluate("store.get('stats', {}).classic && store.get('stats', {}).classic.played"), 1,
            "o outro aparelho recebeu as estatísticas")
    t.confere(outro.evaluate("signedIn()"), "continua conectado depois de recarregar")


def teste_sair_e_apagar_conta(t):
    pg = t.pagina(data=DIA)
    entrar(t, pg)
    pg.click("#bSet")
    pg.click("[data-delacct]")
    pg.click("[data-delacct-yes]")
    pg.wait_for_timeout(600)
    t.confere(not pg.evaluate("signedIn()"), "saiu depois de apagar")
    t.igual(pg.evaluate("Object.keys(__mockSrv.state.players).length"), 0, "conta apagada no servidor")
    pg.click("#bSet")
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
    pg.click("#bSet")
    pg.click("[data-ranking]")
    pg.wait_for_timeout(500)
    pg.click("[data-report='50']")
    t.confere("Denunciar apelido?" in t.texto_modal(pg), "pede confirmação")
    pg.click("[data-rk-yes]")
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
    pg.click("[data-m=daily]")
    pg.wait_for_timeout(300)
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    t.confere(pg.evaluate("Object.values(__mockSrv.state.visits).some(v => v.diaria === 1)"), "acerto em 1 contado")


def teste_palavra_do_dia_sem_verbete_mostra_link(t):
    pg = t.pagina(data=DIA, esperar=4500)
    pg.click("[data-m=daily]")
    pg.wait_for_timeout(300)
    pg.evaluate("delete meanings[__mockSrv.answerFor(game.day).n]")
    t.palpitar(pg, t.resposta(pg), esperar=3800)
    t.confere("Ver no Wikcionário" in t.texto_modal(pg), "sem verbete, a Palavra do dia mostra o link do dicionário")


def teste_painel(t):
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    pg.wait_for_timeout(1500)                 # registra a visita
    painel = ctx.new_page()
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
    painel.on("dialog", lambda d: d.accept())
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
    pg.click("#bSet")
    pg.wait_for_timeout(300)
    codigo = pg.evaluate("profile.codigo")
    t.confere(("#" + codigo) in t.texto_modal(pg), "o ID aparece nas Configurações")
    pg.click("[data-copy-id]")
    pg.wait_for_timeout(300)
    t.confere(codigo in pg.inner_text("#toasts"), "copiar o ID (ou mostrar para copiar à mão)")
    painel = ctx.new_page()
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
    pg.click("#bSet")
    pg.click("#bSet") if not pg.evaluate("isModalOpen()") else None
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
    pg.click("#bSet")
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


def teste_amigos(t):
    """Pedido recebido e aceito, pedido enviado e ranking só de amigos."""
    pg = t.pagina(data=DIA)
    _outro_jogador(pg)
    _outro_jogador(pg, 61, "EST345", "Estranho")
    pg.evaluate("""(() => { const s = __mockSrv.state; s.requests = [{de: 60, para: 1}]; localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    entrar(t, pg)
    pg.click("#bSet")
    t.confere("Amigos 1" in t.texto_modal(pg).replace("\n", " "), "contador de pedidos no botão Amigos")
    pg.click("[data-friends]")
    pg.wait_for_timeout(400)
    pg.click("[data-faccept='AMG234']")
    pg.wait_for_timeout(500)
    t.confere("Seus amigos (1)" in t.texto_modal(pg), "pedido aceito")
    pg.fill("#fid", "#est345")
    pg.click("[data-fadd]")
    pg.wait_for_timeout(500)
    t.confere("Pedidos enviados" in t.texto_modal(pg), "pedido aparece como enviado")
    pg.click("[data-settings-back]")
    pg.click("[data-ranking]")
    pg.wait_for_timeout(500)
    pg.click("[data-scope=amigos]")
    pg.wait_for_timeout(500)
    texto = t.texto_modal(pg)
    t.confere("Amiga" in texto and "Estranho" not in texto, f"aba Amigos só com amigos: {texto[:200]!r}")
    pg.click("[data-scope=todos]")
    pg.wait_for_timeout(400)
    t.confere("Estranho" in t.texto_modal(pg), "aba Todos com todo mundo")


def _ir_para(painel, aba):
    """Troca de seção pelo menu, como no celular: abre "Seções" se ele estiver à vista."""
    if painel.is_visible("#menuSecoes"):
        painel.click("#menuSecoes")
    painel.click(f"[data-aba={aba}]")


def _abrir_painel(t, ctx, aba=""):
    painel = ctx.new_page()
    painel.on("dialog", lambda d: d.accept())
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
    pg.click("#bSet")
    pg.click("[data-stab=sobre]")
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
    pg.click("#md [data-close]")
    pg.reload()
    pg.wait_for_timeout(6000)
    t.confere("Você recebeu" not in pg.inner_text("body"), "não aparece de novo")
    pg.click("#bSet")
    pg.click("[data-stab=sobre]")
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
    pg.click("#md [data-close]")
    pg.click("#bSet")
    t.confere("🏆" in t.texto_modal(pg), "insígnia ao lado do nome nas Configurações")
    t.confere(pg.query_selector("#md .staff-link") is None, "quem não é da equipe não vê o atalho do painel")
    pg.click("#md [data-selo]:has-text('Testador')")      # liga a segunda insígnia
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("[profile.selo.n, ...profile.selo.mais.map(b => b.n)]"), ["Campeão", "Testador"], "duas insígnias, na ordem")
    pg.click("[data-selo='0']")
    pg.wait_for_timeout(400)
    t.confere(pg.evaluate("profile.selo") is None, "ocultou as insígnias")
    t.confere("dourado" in pg.evaluate("store.get('looks', [])"), "a insígnia Campeão liberou a aparência Dourado")
    pg.evaluate("store.set('skin', 'dourado'); applySkin('dourado')")
    t.igual(pg.evaluate("document.documentElement.dataset.skin"), "dourado", "aparência exclusiva em uso")
    pg.click("[data-ranking]")
    pg.wait_for_timeout(500)
    t.confere(pg.query_selector("#md .selo-i[title='Moderador']") is not None, "Amiga aparece com a insígnia de Moderador no ranking")
    t.confere(pg.query_selector("#md li[data-selo-row]") is not None, "linha da Amiga destacada na cor da insígnia")
    pg.click("#md [data-card]:has-text('Amiga')")
    pg.wait_for_timeout(500)
    texto = t.texto_modal(pg)
    t.confere("Moderador" in texto and "#AMG234" in texto and "Jogos" in texto, f"cartão da Amiga com insígnia e números: {texto[:160]!r}")
    pg.click("#md [data-card-back]")
    pg.wait_for_timeout(400)
    t.confere("Ranking da Palavra do dia" in t.texto_modal(pg), "volta ao ranking")
    pg.reload()
    pg.wait_for_timeout(3500)
    t.confere("Aviso da moderação" not in pg.inner_text("body"), "o aviso não aparece de novo")


def teste_atalho_do_painel_para_a_equipe(t):
    pg = t.pagina(data=DIA)
    pg.evaluate("__mockSrv.admin = true")                # o dono
    entrar(t, pg)
    pg.evaluate("closeModal()")
    pg.click("#bSet")
    link = pg.query_selector("#md .staff-link")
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
    pg.evaluate("showAppearance()")
    pg.wait_for_timeout(300)
    t.confere(pg.is_disabled("#md .look.locked"), "aparência exclusiva aparece trancada")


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


XSS = '<img src=x onerror="window.__xss=1"><b>X</b>'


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
    pg.wait_for_timeout(3500)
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
    pg.click("#bNews")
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
    pg.evaluate("closeModal(); showAppearance()")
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
    alertas = []
    painel.on("dialog", lambda d: alertas.append(d.message))
    painel.fill("[data-t-nome]", "Torneio de Natal")
    painel.check("[name=tPal][value=escolher]")
    painel.fill("[data-t-palavras]", "TERRA, xyzzq, livro")
    painel.click("[data-criar-torneio]")
    painel.wait_for_timeout(500)
    t.confere(any("xyzzq" in m.lower() for m in alertas), "aponta a palavra que não vale: %r" % alertas)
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
    pg.click("#bNews")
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
    pg.click("#md [data-fb-back]")
    pg.wait_for_timeout(300)
    t.confere("data-report-word" in pg.inner_html("#md"), "Voltar retorna ao resultado")
    pg.evaluate("closeModal(); feedbackDraft = { tipo: 'sugestao', texto: '' }; showHelp()")
    pg.click("#md [data-feedback]")
    pg.wait_for_timeout(300)
    pg.click("#md [data-fb-back]")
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
    t.confere("Colecionador" in texto and "OURO" in texto.upper() and "7 níveis" in texto, f"cartão com as conquistas: {texto[:200]!r}")
    t.confere("Fã número um" not in texto, "a secreta não aparece no cartão")


def teste_botoes_que_chamam_atencao(t):
    """O botão de novidades anima enquanto há algo não visto, e para depois de ver."""
    pg = t.pagina(armazenamento="localStorage.setItem('palpite:seen','true');")
    pg.evaluate("closeModal(); store.set('newsSeen', '2000-01-01'); renderNewsButton()")
    t.confere(pg.evaluate("document.querySelector('#bNews').classList.contains('has-new')"), "novidade não vista: o botão anima")
    pg.click("#bNews")
    pg.evaluate("closeModal()")
    t.confere(not pg.evaluate("document.querySelector('#bNews').classList.contains('has-new')"), "depois de ver, para")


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
    linhas = pg.eval_on_selector_all("#md ul.friends li", "els => els.map(e => e.innerText)")
    t.confere("Amiga" in linhas[0] and "online" in linhas[0], f"quem está online aparece primeiro: {linhas}")
    t.confere("visto há 2 h" in linhas[1], f"o outro mostra quando foi visto: {linhas}")
    pg.evaluate("closeModal(); settingsTab = 'geral'; showSettings()")
    pg.click("#md [data-online-sw]")
    pg.wait_for_timeout(400)
    t.igual(pg.evaluate("profile.mostrar_online"), False, "desligou o online")
    pg.evaluate("closeModal(); showFriends()")
    pg.wait_for_timeout(600)
    t.confere("online" not in pg.inner_text("#md ul.friends"), "desligado: também não vê os amigos")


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
    pg.wait_for_timeout(1500)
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
    t.igual(pg.evaluate("document.querySelectorAll('.decor-natal').length"), 0, "trocar de tema tira o cenário anterior")
    t.confere(pg.evaluate("document.querySelectorAll('.decor-anonovo .burst').length") == 5, "fogos no Ano Novo")
    pg.evaluate("store.set('skin', 'classico'); applySkin('classico')")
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
    pg.evaluate("closeModal(); showDonation()")
    texto = t.texto_modal(pg)
    t.confere("entre com sua conta" in texto and "comentário do Pix" in texto, "sem conta: pede para entrar")
    pg.evaluate("closeModal()")
    entrar(t, pg)
    pg.evaluate("closeModal(); showDonation()")
    codigo = pg.evaluate("profile.codigo")
    t.confere(f"#{codigo}" in t.texto_modal(pg) and "nome" not in t.texto_modal(pg).split("Insígnia de Apoiador")[1], "com conta: mostra o ID, sem pedir nome")
    t.confere(pg.locator("#md [data-copy-player-id]").count() == 1, "com botão de copiar o ID")
