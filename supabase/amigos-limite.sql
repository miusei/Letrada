-- Letrada: limite de 50 amigos por conta (antes eram 200).
-- Só as funções que mudaram no servidor (o mesmo que está em estrutura.sql), para colar no
-- SQL Editor do Supabase e rodar uma vez. Pode rodar de novo sem problema. Não tem segredo nenhum.
-- Ninguém perde amigos: quem já tem mais de 50 continua com todos, só não adiciona outro.

-- Limite de amigos por conta (50). Vale para mandar e para aceitar pedido, dos dois lados; quem já
-- tinha mais (o limite antigo era 200) não perde ninguém, só não adiciona outro até ficar abaixo.
create or replace function privado.amigos_cheio(p_jogador int) returns boolean
language sql stable set search_path = '' as $$
  select (select count(*) from privado.amizades a where p_jogador in (a.a, a.b)) >= 50
$$;

-- Manda pedido de amizade. Se a outra pessoa já tinha pedido, vira amizade na hora.
-- 'limite_amigos': eu já tenho 50; 'limite_amigos_outro': a outra pessoa já tem 50.
create or replace function public.adicionar_amigo(codigo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_outro int := privado.por_codigo(codigo);
begin
  if v_outro is null then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  if v_outro = v_eu then return jsonb_build_object('erro', 'proprio'); end if;
  if exists (select 1 from privado.amizades a where a.a = least(v_eu, v_outro) and a.b = greatest(v_eu, v_outro)) then
    return jsonb_build_object('erro', 'ja_amigos');
  end if;
  if privado.amigos_cheio(v_eu) then return jsonb_build_object('erro', 'limite_amigos'); end if;
  if privado.amigos_cheio(v_outro) then return jsonb_build_object('erro', 'limite_amigos_outro'); end if;
  if exists (select 1 from privado.pedidos_amizade p where p.de = v_outro and p.para = v_eu) then
    delete from privado.pedidos_amizade p where (p.de, p.para) in ((v_outro, v_eu), (v_eu, v_outro));
    insert into privado.amizades (a, b) values (least(v_eu, v_outro), greatest(v_eu, v_outro));
    perform privado.avisar_amizade(v_outro, v_eu, true);
    return jsonb_build_object('ok', true, 'amigos', true);
  end if;
  if (select count(*) from privado.pedidos_amizade p where p.de = v_eu and p.criado > now() - interval '1 day') >= 30 then
    return jsonb_build_object('erro', 'limite_pedidos');
  end if;
  insert into privado.pedidos_amizade (de, para) values (v_eu, v_outro) on conflict do nothing;
  if found then perform privado.avisar_amizade(v_outro, v_eu, false); end if;
  return jsonb_build_object('ok', true, 'pedido', true);
end $$;

-- Aceita ou recusa um pedido recebido. Aceitar com um dos dois já em 50 amigos devolve
-- 'limite_amigos' (eu) ou 'limite_amigos_outro' (quem pediu) e o pedido continua esperando.
create or replace function public.responder_pedido(codigo text, aceitar boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_outro int := privado.por_codigo(codigo);
begin
  if not exists (select 1 from privado.pedidos_amizade p where p.de = v_outro and p.para = v_eu) then
    return jsonb_build_object('erro', 'sem_pedido');
  end if;
  if aceitar and privado.amigos_cheio(v_eu) then return jsonb_build_object('erro', 'limite_amigos'); end if;
  if aceitar and privado.amigos_cheio(v_outro) then return jsonb_build_object('erro', 'limite_amigos_outro'); end if;
  delete from privado.pedidos_amizade p where p.de = v_outro and p.para = v_eu;
  if aceitar then
    insert into privado.amizades (a, b) values (least(v_eu, v_outro), greatest(v_eu, v_outro)) on conflict do nothing;
    perform privado.avisar_amizade(v_outro, v_eu, true);
  end if;
  -- o aviso do pedido já respondido não precisa mais aparecer
  update privado.avisos a set visto = true
   where a.jogador = v_eu and a.tipo = 'amizade' and not a.visto
     and a.texto like '%(#' || (select j.codigo from privado.jogadores j where j.id = v_outro) || ') quer ser seu amigo.';
  return jsonb_build_object('ok', true);
end $$;

-- as funções públicas continuam com as permissões de estrutura.sql (mesmos nomes e parâmetros);
-- a nova, do esquema privado, não fica aberta para ninguém (como as outras de lá)
revoke execute on function privado.amigos_cheio(int) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function privado.amigos_cheio(int) from anon, authenticated';
  end if;
end $$;
