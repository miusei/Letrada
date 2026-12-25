-- Testes de confirmar_aviso (notificações pelo servidor de salas). Roda depois de teste.sql (veja rodar.sh).
\set ON_ERROR_STOP 1
\o /dev/null
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FALHOU: %', msg; end if; end $$;

-- N1 e N2 jogadores; N3 da equipe (dono), que responde as mensagens
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000f0a1'), ('00000000-0000-0000-0000-00000000f0a2'), ('00000000-0000-0000-0000-00000000f0a3');
insert into auth.identities values ('00000000-0000-0000-0000-00000000f0a1', 'google'), ('00000000-0000-0000-0000-00000000f0a2', 'google'), ('00000000-0000-0000-0000-00000000f0a3', 'google');
insert into privado.admins values ('00000000-0000-0000-0000-00000000f0a3');

-- sem conta não chama
set role anon;
do $$ begin
  perform public.confirmar_aviso('conta'); raise exception 'anon chamou confirmar_aviso';
exception when insufficient_privilege then null; end $$;

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a2', false);
select public.confirmar_aviso('conta');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a3', false);
select public.confirmar_aviso('conta');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a1', false);
select public.definir_nome('Nina Notifica');
reset role;
select set_config('t.n1', (select codigo from privado.jogadores where usuario = '00000000-0000-0000-0000-00000000f0a1'), false);
select set_config('t.n2', (select codigo from privado.jogadores where usuario = '00000000-0000-0000-0000-00000000f0a2'), false);
select set_config('t.n3', (select codigo from privado.jogadores where usuario = '00000000-0000-0000-0000-00000000f0a3'), false);
set role authenticated;

-- conta: quem é a sessão
select pg_temp.ok(public.confirmar_aviso('conta') ->> 'de' = current_setting('t.n1'), 'conta: devolve o ID de quem chama');
select pg_temp.ok(public.confirmar_aviso('ranking') ->> 'erro' = 'tipo', 'só os tipos conhecidos');

-- pedido: só se eu mandei mesmo, para essa pessoa, há pouco
select pg_temp.ok(public.confirmar_aviso('pedido', current_setting('t.n2')) ->> 'erro' = 'sem_pedido', 'pedido: sem pedido, sem aviso');
select pg_temp.ok(public.confirmar_aviso('pedido', current_setting('t.n1')) ->> 'erro' = 'nao_encontrado', 'pedido: nunca para si mesmo');
select pg_temp.ok(public.confirmar_aviso('pedido', 'ZZZZZZ') ->> 'erro' = 'nao_encontrado', 'pedido: ID inexistente');
select public.adicionar_amigo(current_setting('t.n2'));
select pg_temp.ok(public.confirmar_aviso('pedido', '#' || lower(current_setting('t.n2'))) = jsonb_build_object('de', current_setting('t.n1'), 'para', current_setting('t.n2'), 'nome', 'Nina Notifica'),
                  'pedido: confirmado, com o apelido de quem pediu (do servidor, não do aparelho)');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a2', false);
select pg_temp.ok(public.confirmar_aviso('pedido', current_setting('t.n1')) ->> 'erro' = 'sem_pedido', 'pedido: quem recebeu não avisa no lugar de quem pediu');
reset role;
update privado.pedidos_amizade set criado = now() - interval '11 minutes';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a1', false);
select pg_temp.ok(public.confirmar_aviso('pedido', current_setting('t.n2')) ->> 'erro' = 'sem_pedido', 'pedido: só os recentes');

-- aceito: amizade nova e o aviso do próprio servidor para quem tinha pedido
select pg_temp.ok(public.confirmar_aviso('aceito', current_setting('t.n2')) ->> 'erro' = 'sem_amizade', 'aceito: antes de aceitar, nada');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a2', false);
select public.responder_pedido(current_setting('t.n1'), true);
select pg_temp.ok(public.confirmar_aviso('aceito', current_setting('t.n1')) ->> 'para' = current_setting('t.n1'), 'aceito: quem aceitou avisa quem pediu');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a1', false);
select pg_temp.ok(public.confirmar_aviso('aceito', current_setting('t.n2')) ->> 'erro' = 'sem_amizade', 'aceito: quem pediu não finge que aceitou');
reset role;
update privado.amizades set criado = now() - interval '11 minutes';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a2', false);
select pg_temp.ok(public.confirmar_aviso('aceito', current_setting('t.n1')) ->> 'erro' = 'sem_amizade', 'aceito: só os recentes');

-- resposta: só a equipe, só respostas que acabaram de ser dadas, para o dono da mensagem
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a1', false);
select public.enviar_mensagem('sugestao', 'Notificação de resposta, por favor', '{}', null);
reset role;
select set_config('t.m', (select m.id::text from privado.mensagens m join privado.jogadores j on j.id = m.jogador
                           where j.codigo = current_setting('t.n1') order by m.id desc limit 1), false);
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a3', false);
select pg_temp.ok(public.confirmar_aviso('resposta', current_setting('t.m')) ->> 'erro' = 'sem_resposta', 'resposta: antes de responder, nada');
select public.admin_responder(current_setting('t.m')::bigint, 'Já está chegando!');
select pg_temp.ok(public.confirmar_aviso('resposta', current_setting('t.m')) = jsonb_build_object('de', current_setting('t.n3'), 'para', current_setting('t.n1'), 'nome', 'Equipe'),
                  'resposta: confirmada para quem mandou a mensagem');
select pg_temp.ok(public.confirmar_aviso('resposta', 'abc') ->> 'erro' = 'sem_resposta', 'resposta: id inválido');
select pg_temp.ok(public.confirmar_aviso('resposta', '99999999999999999') ->> 'erro' = 'sem_resposta', 'resposta: mensagem que não existe');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a2', false);
select pg_temp.ok(public.confirmar_aviso('resposta', current_setting('t.m')) ->> 'erro' = 'sem_permissao', 'resposta: só quem cuida das mensagens');
reset role;
update privado.mensagens set respondida_em = now() - interval '11 minutes' where id = current_setting('t.m')::bigint;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a3', false);
select pg_temp.ok(public.confirmar_aviso('resposta', current_setting('t.m')) ->> 'erro' = 'sem_resposta', 'resposta: só as recentes');

-- convite: só se eu chamei mesmo essa pessoa para jogar e o convite ainda vale (N1 e N2 são amigos)
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a1', false);
select pg_temp.ok(public.confirmar_aviso('convite', current_setting('t.n2')) ->> 'erro' = 'sem_convite', 'convite: sem convite, sem aviso');
select pg_temp.ok(public.confirmar_aviso('convite', current_setting('t.n1')) ->> 'erro' = 'nao_encontrado', 'convite: nunca para si mesmo');
select pg_temp.ok(public.confirmar_aviso('convite', 'ZZZZZZ') ->> 'erro' = 'nao_encontrado', 'convite: ID inexistente');
select pg_temp.ok(public.convidar(current_setting('t.n2'), 'NT2CV', 'versus') ->> 'ok' = 'true', 'convite: N1 chama N2');
select pg_temp.ok(public.confirmar_aviso('convite', '#' || lower(current_setting('t.n2'))) = jsonb_build_object('de', current_setting('t.n1'), 'para', current_setting('t.n2'), 'nome', 'Nina Notifica'),
                  'convite: confirmado, com o apelido de quem chamou (do servidor)');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a2', false);
select pg_temp.ok(public.confirmar_aviso('convite', current_setting('t.n1')) ->> 'erro' = 'sem_convite', 'convite: quem foi chamado não avisa no lugar de quem chamou');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a3', false);
select pg_temp.ok(public.confirmar_aviso('convite', current_setting('t.n2')) ->> 'erro' = 'sem_convite', 'convite: outra pessoa não usa o convite dos outros');
reset role;
update privado.convites set criado = now() - interval '181 seconds';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a1', false);
select pg_temp.ok(public.confirmar_aviso('convite', current_setting('t.n2')) ->> 'erro' = 'sem_convite', 'convite: vencido (3 minutos), sem aviso');

-- sem cair na conta errada: quem apagou a conta não é mais encontrado
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a2', false);
select public.apagar_minha_conta();
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000f0a1', false);
select pg_temp.ok(public.confirmar_aviso('aceito', current_setting('t.n2')) ->> 'erro' = 'nao_encontrado', 'conta apagada não recebe aviso');
reset role;
\o
\echo 'Testes das notificações passaram.'
