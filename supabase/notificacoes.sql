-- Letrada 1.57.0–1.57.1: notificações de amizade, de respostas da equipe e de convites para jogar.
-- Só as mudanças dessas versões no servidor (o mesmo que está em estrutura.sql), para colar no
-- SQL Editor do Supabase e rodar. Pode rodar de novo quantas vezes quiser. Não tem segredo nenhum.
-- 1.57.1: confirmar_aviso ganha o tipo 'convite' e o convite para jogar passa a valer 3 minutos
-- (o jogo procura convites de minuto em minuto, em vez de a cada 30 s).

/* ---------------------------------------------------------------------
   NOTIFICAÇÕES (servidor de salas, salas/src/avisos.js)
   O servidor de salas não guarda chave secreta: com a sessão de quem pede
   e a chave pública, ele pergunta aqui quem é a pessoa ('conta') ou se o
   aviso que ela quer mandar é de verdade e recente (10 minutos):
   'pedido'   alvo = ID de quem recebeu o pedido que eu mandei;
   'aceito'   alvo = ID de quem tinha me pedido e eu aceitei (ou pedimos os dois);
   'resposta' alvo = id da mensagem que eu (equipe) acabei de responder;
   'convite'  alvo = ID do amigo que eu acabei de chamar para jogar (convite que ainda vale).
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
  -- convite: um convite meu para essa pessoa, que ainda vale (3 minutos, como o próprio convite)
  if tipo = 'convite' then
    v_outro := privado.por_codigo(alvo);
    if v_outro is null or v_outro = v_eu then return jsonb_build_object('erro', 'nao_encontrado'); end if;
    if not exists (select 1 from privado.convites c where c.de = v_eu and c.para = v_outro and c.criado > now() - interval '3 minutes') then
      return jsonb_build_object('erro', 'sem_convite');
    end if;
    select j.codigo into v_para from privado.jogadores j where j.id = v_outro;
    return jsonb_build_object('de', v_de, 'para', v_para, 'nome', v_nome);
  end if;
  return jsonb_build_object('erro', 'tipo');
end $$;

-- Só quem entrou com a conta chama (o servidor de salas manda a sessão da pessoa).
revoke execute on function public.confirmar_aviso(text, text) from public, anon, authenticated;
grant execute on function public.confirmar_aviso(text, text) to authenticated;

/* ---------------------------------------------------------------------
   CONVITES PARA JOGAR: valem 3 minutos (antes, 2)
   --------------------------------------------------------------------- */

-- Convidar um amigo para a sala online que acabou de ser criada. O convite vale 3 minutos
-- (o jogo procura de minuto em minuto; a notificação 'convite' chega na hora).
create or replace function public.convidar(codigo text, sala text, modo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_amigo int;
begin
  if v_eu is null then return jsonb_build_object('erro', 'sem_conta'); end if;
  if coalesce(convidar.sala, '') !~ '^[A-Z0-9]{5}$' or convidar.modo not in ('coop', 'versus') then
    return jsonb_build_object('erro', 'dados');
  end if;
  select j.id into v_amigo from privado.jogadores j where j.codigo = upper(replace(coalesce(convidar.codigo, ''), '#', ''));
  if v_amigo is null or not exists (select 1 from privado.amizades a where a.a = least(v_eu, v_amigo) and a.b = greatest(v_eu, v_amigo)) then
    return jsonb_build_object('erro', 'nao_e_amigo');
  end if;
  if (select count(*) from privado.convites c where c.de = v_eu and c.criado > now() - interval '1 minute') >= 10 then
    return jsonb_build_object('erro', 'limite');
  end if;
  delete from privado.convites c where c.criado < now() - interval '3 minutes';      -- os vencidos saem na hora
  insert into privado.convites (de, para, sala, modo) values (v_eu, v_amigo, convidar.sala, convidar.modo)
  on conflict (de, para) do update set sala = excluded.sala, modo = excluded.modo, criado = now();
  return jsonb_build_object('ok', true);
end $$;

-- Convites para mim que ainda valem (dos últimos 3 minutos).
create or replace function public.meus_convites() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', coalesce(j.nome, 'Jogador ' || j.id), 'sala', c.sala, 'modo', c.modo,
                                               'criado', c.criado) order by c.criado desc), '[]')
    from privado.convites c join privado.jogadores j on j.id = c.de
   where c.para = (select x.id from privado.jogadores x where x.usuario = auth.uid())   -- leitura simples: sem escrita a cada consulta
     and c.criado > now() - interval '3 minutes'
$$;
