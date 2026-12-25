-- Testes do limite de 50 amigos (adicionar_amigo e responder_pedido). Roda depois de teste.sql (veja rodar.sh).
\set ON_ERROR_STOP 1
\o /dev/null
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FALHOU: %', msg; end if; end $$;

-- L1 (cheio, com 50), L2 (com 49), L3 e L4 (sem amigos) e 60 contas para encher as listas
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000e' || lpad(n::text, 4, '0'))::uuid from generate_series(1, 64) n;
insert into auth.identities select id, 'google' from auth.users where id::text like '00000000-0000-0000-0000-0000000e%';
do $$ declare n int; begin
  for n in 1..64 loop
    perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000e' || lpad(n::text, 4, '0'), false);
    perform privado.jogador_atual();
  end loop;
end $$;
create temp table lim (n int primary key, id int, codigo text);
insert into lim select n, j.id, j.codigo from generate_series(1, 64) n
  join privado.jogadores j on j.usuario = ('00000000-0000-0000-0000-0000000e' || lpad(n::text, 4, '0'))::uuid;
grant select on lim to authenticated;
-- L1 com 50 amigos (5 a 54) e L2 com 49 (5 a 53)
insert into privado.amizades (a, b) select least(l1.id, x.id), greatest(l1.id, x.id) from lim l1, lim x where l1.n = 1 and x.n between 5 and 54;
insert into privado.amizades (a, b) select least(l2.id, x.id), greatest(l2.id, x.id) from lim l2, lim x where l2.n = 2 and x.n between 5 and 53;
select set_config('t.l1', (select codigo from lim where n = 1), false);
select set_config('t.l2', (select codigo from lim where n = 2), false);
select set_config('t.l3', (select codigo from lim where n = 3), false);
select set_config('t.l4', (select codigo from lim where n = 4), false);
select set_config('t.l60', (select codigo from lim where n = 60), false);

set role authenticated;
-- quem tem 50 não manda pedido
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000e0001', false);
select pg_temp.ok(public.adicionar_amigo(current_setting('t.l3')) ->> 'erro' = 'limite_amigos', 'com 50 amigos, não manda pedido');
select pg_temp.ok(jsonb_array_length(public.meus_amigos() -> 'amigos') = 50, 'a lista de 50 continua inteira');
-- ninguém manda pedido para quem já tem 50
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000e0003', false);
select pg_temp.ok(public.adicionar_amigo(current_setting('t.l1')) ->> 'erro' = 'limite_amigos_outro', 'pedido para quem tem 50: recusado');
-- com 49, ainda dá: o 50º entra
select pg_temp.ok(public.adicionar_amigo(current_setting('t.l2')) ->> 'pedido' = 'true', 'pedido para quem tem 49');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000e0004', false);
select pg_temp.ok(public.adicionar_amigo(current_setting('t.l2')) ->> 'pedido' = 'true', 'outro pedido para quem tem 49');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000e0002', false);
select pg_temp.ok(public.responder_pedido(current_setting('t.l3'), true) ->> 'ok' = 'true', 'com 49, aceita o 50º');
select pg_temp.ok(jsonb_array_length(public.meus_amigos() -> 'amigos') = 50, 'chegou a 50');
-- com 50, aceitar não passa e o pedido continua esperando; recusar continua valendo
select pg_temp.ok(public.responder_pedido(current_setting('t.l4'), true) ->> 'erro' = 'limite_amigos', 'com 50, não aceita');
select pg_temp.ok(jsonb_array_length(public.meus_amigos() -> 'recebidos') = 1, 'o pedido continua esperando');
-- remover alguém libera a vaga
select pg_temp.ok(public.remover_amigo(current_setting('t.l3')) ->> 'ok' = 'true', 'remover um amigo');
select pg_temp.ok(public.responder_pedido(current_setting('t.l4'), true) ->> 'ok' = 'true', 'com a vaga, aceita');
-- pedido cruzado também respeita o limite (dos dois lados)
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000e0060', false);
select pg_temp.ok(public.adicionar_amigo(current_setting('t.l3')) ->> 'pedido' = 'true', 'L60 pede L3');
reset role;
-- L60 passa a ter 50 amigos (com o pedido para L3 esperando)
insert into privado.amizades (a, b)
  select least(x.id, y.id), greatest(x.id, y.id) from lim x,
    (select j.id from privado.jogadores j where j.id not in (select id from lim where n in (1, 2, 3, 4, 60)) order by j.id limit 50) y
  where x.n = 60 on conflict do nothing;
select pg_temp.ok((select count(*) from privado.amizades a, lim x where x.n = 60 and x.id in (a.a, a.b)) = 50, 'L60 com 50 amigos');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000e0003', false);
select pg_temp.ok(jsonb_array_length(public.meus_amigos() -> 'recebidos') = 1, 'L3 tem o pedido de L60');
select pg_temp.ok(public.adicionar_amigo(current_setting('t.l60')) ->> 'erro' = 'limite_amigos_outro', 'pedido cruzado com quem já tem 50: não vira amizade');
select pg_temp.ok(public.responder_pedido(current_setting('t.l60'), true) ->> 'erro' = 'limite_amigos_outro', 'aceitar quem já tem 50: recusado');
select pg_temp.ok(public.responder_pedido(current_setting('t.l60'), false) ->> 'ok' = 'true', 'recusar sempre dá');
select pg_temp.ok(public.responder_pedido(current_setting('t.l60'), true) ->> 'erro' = 'sem_pedido', 'pedido recusado some');
reset role;
-- quem já tinha mais de 50 (limite antigo, 200) não perde ninguém
insert into privado.amizades (a, b) select least(l1.id, x.id), greatest(l1.id, x.id) from lim l1, lim x where l1.n = 1 and x.n between 55 and 59;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000e0001', false);
select pg_temp.ok(jsonb_array_length(public.meus_amigos() -> 'amigos') = 55, 'com 55 (do limite antigo), ninguém sai da lista');
select pg_temp.ok(public.adicionar_amigo(current_setting('t.l4')) ->> 'erro' = 'limite_amigos', 'com 55, não adiciona');
reset role;
\o
\echo 'Testes do limite de amigos passaram.'
