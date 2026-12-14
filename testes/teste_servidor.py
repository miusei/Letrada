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


def teste_apelido_repetido_e_invalido(t):
    pg = t.pagina(data=DIA)
    pg.evaluate("__mockSrv.state.players['outro'] = {id: 99, nome: 'Ana', jogos: 0, vitorias: 0, sequencia: 0, melhor: 0, ultimo_dia: 0, dist: [0,0,0,0,0,0]}")
    entrar(t, pg, apelido="ana")
    t.confere("já está em uso" in t.texto_modal(pg), "apelido repetido")
    pg.fill("#nick", "<b>")
    pg.click("[data-nick-save]")
    pg.wait_for_timeout(300)
    t.confere("Use de 3 a 20" in t.texto_modal(pg), "apelido inválido")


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


def teste_apelido_ofensivo_vira_fofo(t):
    pg = t.pagina(data=DIA)
    entrar(t, pg, apelido="B0st4 Total")
    texto = t.texto_modal(pg)
    t.confere("não pode" in texto and "Sr(a)" in texto, f"deveria avisar e mostrar o apelido fofo: {texto[:200]!r}")
    t.confere(pg.evaluate("profile.nome.startsWith('Sr(a)')"), "o apelido virou fofo")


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
    t.confere("não é administradora" in painel.inner_text("body"), "conta comum não vê o painel")
    painel.evaluate("__mockSrv.admin = true; atualizar()")
    painel.wait_for_timeout(600)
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
    painel.click("[data-aba=moderacao]")
    painel.wait_for_timeout(500)
    texto = painel.inner_text("#conteudo")
    t.confere("Nome Feio" in texto and "2 denúncias" in texto, f"denúncia aparece: {texto[:200]!r}")
    painel.fill("[data-j='77'] [data-termo]", "feio")
    painel.click("[data-j='77'] [data-acao=proibir]")
    painel.wait_for_timeout(600)
    t.igual(painel.evaluate("__mockSrv.state.players['outro'].nome"), "Sr(a) Lontra 3077", "apelido trocado")
    t.confere("feio" in painel.evaluate("__mockSrv.state.termos"), "termo proibido guardado")
    t.confere("Nenhuma denúncia pendente" in painel.inner_text("#conteudo"), "denúncia resolvida")
    painel.fill("#novoTermo input[type=text]", "xpto")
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


def teste_amigos_pedido_aceite_e_ranking(t):
    pg = t.pagina(data=DIA)
    _outro_jogador(pg)
    _outro_jogador(pg, 61, "EST345", "Estranho")
    entrar(t, pg)
    pg.click("#bSet")
    pg.click("[data-friends]")
    pg.wait_for_timeout(400)
    pg.fill("#fid", "#amg234")
    pg.click("[data-fadd]")
    pg.wait_for_timeout(500)
    t.confere("Pedidos enviados" in t.texto_modal(pg), "pedido aparece como enviado")
    # a amiga aceita (simulado no servidor de mentira)
    pg.evaluate("""(() => { const s = __mockSrv.state; s.requests = []; s.friends = [[1, 60]]; localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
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


def teste_pedido_recebido_aceitar(t):
    pg = t.pagina(data=DIA)
    _outro_jogador(pg)
    pg.evaluate("""(() => { const s = __mockSrv.state; s.requests = [{de: 60, para: 1}]; localStorage.setItem('__mockSrv', JSON.stringify(s)); })()""")
    entrar(t, pg)
    pg.click("#bSet")
    t.confere("Amigos 1" in t.texto_modal(pg).replace("\n", " "), "contador de pedidos no botão Amigos")
    pg.click("[data-friends]")
    pg.wait_for_timeout(400)
    pg.click("[data-faccept='AMG234']")
    pg.wait_for_timeout(500)
    t.confere("Seus amigos (1)" in t.texto_modal(pg), "pedido aceito")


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


def teste_prazo_para_trocar_apelido(t):
    pg = t.pagina(data=DIA)
    entrar(t, pg, apelido="Primeiro")
    pg.click("#bSet")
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


def teste_sugestao_ou_erro(t):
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

    painel = ctx.new_page()
    painel.on("dialog", lambda d: d.accept())
    painel.goto(t.url.replace("index.html", "") + "painel.html")
    painel.wait_for_timeout(600)
    painel.click("#entrar")
    painel.wait_for_timeout(400)
    painel.evaluate("__mockSrv.admin = true; atualizar()")
    painel.wait_for_timeout(500)
    t.igual(painel.inner_text("#nMsg"), "1", "contador de novas na aba")
    painel.click("[data-aba=mensagens]")
    painel.wait_for_timeout(500)
    t.confere("A tela piscou quando acertei" in painel.inner_text("#conteudo"), "mensagem aparece no painel")
    painel.click("[data-msg=resolvida]")
    painel.wait_for_timeout(500)
    t.confere("Nenhuma mensagem pendente" in painel.inner_text("#conteudo"), "resolvida sai da lista")
    t.confere(painel.is_hidden("#nMsg"), "contador some")
    painel.click("[data-alternar]")
    painel.wait_for_timeout(400)
    painel.click("[data-msg=apagar]")
    painel.wait_for_timeout(500)
    t.igual(painel.evaluate("__mockSrv.state.msgs.length"), 0, "apagada")


def teste_resposta_aparece_no_jogo(t):
    ctx = t.contexto(data=DIA)
    pg = t.pagina(ctx)
    pg.click("#bSet")
    pg.click("[data-stab=sobre]")
    pg.click("[data-feedback]")
    pg.fill("#fbText", "Podia ter palavras de 6 letras")
    pg.click("[data-fb-send]")
    pg.wait_for_timeout(600)
    painel = ctx.new_page()
    painel.goto(t.url.replace("index.html", "") + "painel.html")
    painel.wait_for_timeout(600)
    painel.click("#entrar")
    painel.wait_for_timeout(400)
    painel.evaluate("__mockSrv.admin = true; aba = 'mensagens'; atualizar()")
    painel.wait_for_timeout(500)
    painel.click("[data-msg=responder]")
    painel.fill(".resp-form textarea", "Boa ideia! Já está nos planos.")
    painel.click("[data-msg=enviar_resposta]")
    painel.wait_for_timeout(500)
    t.confere("ainda não vista" in painel.inner_text("#conteudo"), "painel mostra a resposta ainda não vista")
    painel.close()

    pg.reload()
    pg.wait_for_timeout(6500)
    texto = t.texto_modal(pg)
    t.confere("Você recebeu uma resposta" in texto and "Já está nos planos" in texto and "6 letras" in texto,
              f"resposta aparece ao abrir o jogo: {texto[:200]!r}")
    t.confere(pg.evaluate("__mockSrv.state.msgs[0].resposta_vista"), "marcada como vista")
    pg.click("#md [data-close]")
    pg.reload()
    pg.wait_for_timeout(6000)
    t.confere("Você recebeu" not in pg.inner_text("body"), "não aparece de novo")
    pg.click("#bSet")
    pg.click("[data-stab=sobre]")
    pg.click("[data-replies]")
    t.confere("Já está nos planos" in t.texto_modal(pg), "dá para reler nas Configurações")
