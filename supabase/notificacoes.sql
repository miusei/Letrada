-- Letrada 1.57.0: notificações de amizade e de respostas da equipe.
-- Só as mudanças desta versão no servidor (o mesmo que está em estrutura.sql), para colar no
-- SQL Editor do Supabase e rodar uma vez. Pode rodar de novo sem problema. Não tem segredo nenhum.

/* ---------------------------------------------------------------------
   NOTIFICAÇÕES (servidor de salas, salas/src/avisos.js)
   O servidor de salas não guarda chave secreta: com a sessão de quem pede
   e a chave pública, ele pergunta aqui quem é a pessoa ('conta') ou se o
   aviso que ela quer mandar é de verdade e recente (10 minutos):
   'pedido'   alvo = ID de quem recebeu o pedido que eu mandei;
   'aceito'   alvo = ID de quem tinha me pedido e eu aceitei (ou pedimos os dois);
   'resposta' alvo = id da mensagem que eu (equipe) acabei de responder.
   Devolve { de, para, nome } (IDs públicos e o meu apelido) ou { erro }.
   --------------------------------------------------------------------- */

create or replace function public.confirmar_aviso(tipo text, alvo text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_de text;
  v_nome text;
  v_outro int;
  v_para text;
begin
  select j.codigo, coalesce(j.nome, 'Jogador ' || j.id) into v_de, v_nome from privado.jogadores j where j.id = v_eu;
  if tipo = 'conta' then return jsonb_build_object('de', v_de); end if;
  if tipo in ('pedido', 'aceito') then
    v_outro := privado.por_codigo(alvo);
    if v_outro is null or v_outro = v_eu then return jsonb_build_object('erro', 'nao_encontrado'); end if;
    select j.codigo into v_para from privado.jogadores j where j.id = v_outro;
    if tipo = 'pedido' and not exists (select 1 from privado.pedidos_amizade p
                                        where p.de = v_eu and p.para = v_outro and p.criado > now() - interval '10 minutes') then
      return jsonb_build_object('erro', 'sem_pedido');
    end if;
    -- aceito: amizade nova e o aviso "X aceitou seu pedido" que o próprio servidor deixou para o outro
    if tipo = 'aceito' and not (
         exists (select 1 from privado.amizades a where a.a = least(v_eu, v_outro) and a.b = greatest(v_eu, v_outro)
                    and a.criado > now() - interval '10 minutes')
         and exists (select 1 from privado.avisos a where a.jogador = v_outro and a.tipo = 'amizade'
                        and a.texto like '%(#' || v_de || ') aceitou seu pedido de amizade.')) then
      return jsonb_build_object('erro', 'sem_amizade');
    end if;
    return jsonb_build_object('de', v_de, 'para', v_para, 'nome', v_nome);
  end if;
  if tipo = 'resposta' then
    if not privado.pode('mensagens') then return jsonb_build_object('erro', 'sem_permissao'); end if;
    select j.codigo into v_para
      from privado.mensagens m join privado.jogadores j on j.id = m.jogador
     where m.id = case when alvo ~ '^[0-9]{1,18}$' then alvo::bigint end
       and m.resposta is not null and m.respondida_em > now() - interval '10 minutes';
    if v_para is null or v_para = v_de then return jsonb_build_object('erro', 'sem_resposta'); end if;
    return jsonb_build_object('de', v_de, 'para', v_para, 'nome', 'Equipe');
  end if;
  return jsonb_build_object('erro', 'tipo');
end $$;

-- Só quem entrou com a conta chama (o servidor de salas manda a sessão da pessoa).
revoke execute on function public.confirmar_aviso(text, text) from public, anon, authenticated;
grant execute on function public.confirmar_aviso(text, text) to authenticated;
