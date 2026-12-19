-- LETRADA — estrutura do servidor, PARTE 3 DE 3.
-- Gerado de estrutura.sql por ferramentas/divide_estrutura.py. Rode as partes EM ORDEM
-- (cada uma numa query nova do SQL Editor). Pode rodar de novo: nada é apagado.

/* ---------------------------------------------------------------------
   PERMISSÕES
   Por padrão o Supabase deixa qualquer um chamar funções novas; aqui
   fica só o necessário.
   --------------------------------------------------------------------- */

revoke execute on all functions in schema privado from public;
do $$ begin
  execute 'revoke execute on all functions in schema privado from anon, authenticated';

  execute 'revoke execute on function public.conferir_dia(text[], uuid), public.jogar_dia(text), public.partida_de_hoje(),
    public.meu_perfil(), public.definir_nome(text), public.salvar_progresso(jsonb, timestamptz),
    public.ranking_do_dia(int, boolean), public.ranking_da_semana(boolean), public.ranking_do_mes(boolean),
    public.ranking_de_sequencias(boolean), public.adicionar_amigo(text), public.responder_pedido(text, boolean),
    public.remover_amigo(text), public.meus_amigos(), public.apagar_minha_conta(), public.denunciar(int), public.registrar_visita(uuid), public.painel(int),
    public.copia_de_seguranca(), public.admin_moderacao(), public.admin_acao(int, text, text, boolean, text),
    public.admin_termo(text, boolean, boolean, text), public.admin_buscar(text),
    public.escolher_selos(int[]), public.mostrar_conquistas(jsonb), public.convidar(text, text, text), public.meus_convites(), public.responder_convite(bigint), public.estou_online(), public.mostrar_online(boolean), public.admin_jogadores(text, boolean, int), public.torneios(), public.jogar_torneio(int, int, text), public.meu_torneio(int), public.ranking_torneio(int), public.admin_torneio_criar(text, text, timestamptz, timestamptz, int, int), public.admin_torneios(), public.admin_torneio_apagar(int), public.avisos_vistos(bigint[]), public.meu_acesso(), public.admin_equipe(), public.cartao(int), public.cartao_codigo(text),
    public.anuncios(), public.admin_anuncios(), public.admin_anuncio_salvar(text, text, text, timestamptz, timestamptz, text, text, text, text[], boolean), public.admin_anuncio_encerrar(int),
    public.aparencias(), public.admin_visao(), public.admin_sistema(), public.admin_limpeza_agora(), public.admin_palavra_do_dia(int), public.admin_historico(text, int), public.admin_aparencia_salvar(text, text, text, jsonb, jsonb, text), public.admin_aparencia_apagar(text), public.admin_torneio_salvar(int, text, text, timestamptz, timestamptz, int, int, text[], boolean), public.admin_torneio_encerrar(int), public.admin_torneio_palavras(int), public.admin_torneio_resultado(int),
    public.criar_chave(text, int), public.entrar_chave(text), public.sair_chave(text), public.minhas_chaves(), public.ver_chave(text), public.jogar_chave(text, text),
    public.admin_cargo(text, int, text, text[], int), public.admin_membro(text, int, text),
    public.admin_insignia_salvar(int, text, text, text, text, text, date, date), public.admin_insignia_apagar(int),
    public.admin_dar_insignia(int, int, boolean, text), public.admin_insignias(),
    public.enviar_mensagem(text, text, jsonb, uuid), public.admin_mensagens(boolean), public.admin_mensagem(bigint, text),
    public.admin_responder(bigint, text), public.minhas_respostas(uuid), public.marcar_respostas_vistas(uuid, bigint[]),
    public.votar(int, int, uuid)
    from public, anon, authenticated';

  -- sem conta
  execute 'grant execute on function public.conferir_dia(text[], uuid), public.registrar_visita(uuid),
    public.ranking_do_dia(int, boolean), public.ranking_da_semana(boolean), public.ranking_do_mes(boolean),
    public.ranking_de_sequencias(boolean), public.enviar_mensagem(text, text, jsonb, uuid),
    public.minhas_respostas(uuid), public.marcar_respostas_vistas(uuid, bigint[]), public.cartao(int), public.cartao_codigo(text),
    public.torneios(), public.ranking_torneio(int), public.anuncios(), public.aparencias(), public.votar(int, int, uuid) to anon, authenticated';
  -- com conta Google
  execute 'grant execute on function public.jogar_dia(text), public.partida_de_hoje(), public.meu_perfil(),
    public.definir_nome(text), public.salvar_progresso(jsonb, timestamptz), public.apagar_minha_conta(),
    public.denunciar(int), public.adicionar_amigo(text), public.responder_pedido(text, boolean),
    public.remover_amigo(text), public.meus_amigos(), public.painel(int), public.copia_de_seguranca(), public.admin_moderacao(),
    public.admin_acao(int, text, text, boolean, text), public.admin_termo(text, boolean, boolean, text), public.admin_buscar(text),
    public.escolher_selos(int[]), public.mostrar_conquistas(jsonb), public.convidar(text, text, text), public.meus_convites(), public.responder_convite(bigint), public.estou_online(), public.mostrar_online(boolean), public.admin_jogadores(text, boolean, int), public.torneios(), public.jogar_torneio(int, int, text), public.meu_torneio(int), public.ranking_torneio(int), public.admin_torneio_criar(text, text, timestamptz, timestamptz, int, int), public.admin_torneios(), public.admin_torneio_apagar(int), public.avisos_vistos(bigint[]), public.meu_acesso(), public.admin_equipe(),
    public.anuncios(), public.admin_anuncios(), public.admin_anuncio_salvar(text, text, text, timestamptz, timestamptz, text, text, text, text[], boolean), public.admin_anuncio_encerrar(int),
    public.aparencias(), public.admin_visao(), public.admin_sistema(), public.admin_limpeza_agora(), public.admin_palavra_do_dia(int), public.admin_historico(text, int), public.admin_aparencia_salvar(text, text, text, jsonb, jsonb, text), public.admin_aparencia_apagar(text), public.admin_torneio_salvar(int, text, text, timestamptz, timestamptz, int, int, text[], boolean), public.admin_torneio_encerrar(int), public.admin_torneio_palavras(int), public.admin_torneio_resultado(int),
    public.criar_chave(text, int), public.entrar_chave(text), public.sair_chave(text), public.minhas_chaves(), public.ver_chave(text), public.jogar_chave(text, text),
    public.admin_cargo(text, int, text, text[], int), public.admin_membro(text, int, text),
    public.admin_insignia_salvar(int, text, text, text, text, text, date, date), public.admin_insignia_apagar(int),
    public.admin_dar_insignia(int, int, boolean, text), public.admin_insignias(),
    public.admin_mensagens(boolean), public.admin_mensagem(bigint, text), public.admin_responder(bigint, text) to authenticated';
end $$;
