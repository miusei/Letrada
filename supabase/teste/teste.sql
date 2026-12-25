-- Testes do servidor num PostgreSQL local (veja supabase/teste/rodar.sh).
\set ON_ERROR_STOP 1
\set liberar 'reset role; update privado.jogadores set troca_em = null, correcao_ate = null; set role authenticated;'
\o /dev/null
create or replace function pg_temp.ok(c boolean, msg text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FALHOU: %', msg; end if; end $$;

-- contas de teste: G1 e G2 com Google, E1 só com e-mail
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2'), ('00000000-0000-0000-0000-0000000000e1');
insert into auth.identities values ('00000000-0000-0000-0000-0000000000a1', 'google'), ('00000000-0000-0000-0000-0000000000a2', 'google'), ('00000000-0000-0000-0000-0000000000e1', 'email');

select set_config('t.resp', (select n from privado.palavra(privado.hoje())), false);
select set_config('t.erra', (select n from privado.palavras_validas where n <> current_setting('t.resp') order by n limit 1), false);

-- cores iguais ao jogo
select pg_temp.ok(privado.avaliar('CASAS', 'SACOS') = 'pcpac', 'avaliar CASAS/SACOS');
select pg_temp.ok(privado.avaliar('ARARA', 'BARCO') = 'ppaaa', 'avaliar ARARA/BARCO');
select pg_temp.ok(privado.avaliar('LETRA', 'LETRA') = 'ccccc', 'avaliar igual');

-- ===== visitante (sem conta) =====
set role anon;
do $$ begin
  perform count(*) from privado.jogadores; raise exception 'anon leu tabela privada';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform public.jogar_dia('CASAS'); raise exception 'anon chamou jogar_dia';
exception when insufficient_privilege then null; end $$;
select pg_temp.ok(public.conferir_dia(array['XXXXX']) ->> 'erro' = 'palavra_invalida', 'palavra inventada recusada');
select pg_temp.ok(not (public.conferir_dia(array[current_setting('t.erra')]) ? 'palavra'), 'palavra não vaza no meio');
select pg_temp.ok((public.conferir_dia(array_fill(current_setting('t.erra'), array[6])) ->> 'fim')::boolean, '6 palpites acabam a partida');
select pg_temp.ok(public.conferir_dia(array[current_setting('t.resp')]) ->> 'ganhou' = 'true', 'acerto sem conta');
select pg_temp.ok(public.conferir_dia(array[current_setting('t.resp'), current_setting('t.erra')]) ->> 'erro' = 'partida_acabou', 'nada depois do acerto');
select pg_temp.ok(public.conferir_dia(array_fill(current_setting('t.erra'), array[7])) ->> 'erro' = 'palpites_invalidos', '7 palpites recusados');
reset role;

-- ===== painel: visitas anônimas =====
set role anon;
select public.registrar_visita('11111111-1111-1111-1111-111111111111');
select public.registrar_visita('11111111-1111-1111-1111-111111111111');
select public.conferir_dia(array[current_setting('t.resp')], '22222222-2222-2222-2222-222222222222');
select pg_temp.ok(public.conferir_dia(array[current_setting('t.erra')], '33333333-3333-3333-3333-333333333333') ->> 'fim' = 'false', 'partida sem fim não conta');
do $$ begin
  perform public.painel(30); raise exception 'anon viu o painel';
exception when insufficient_privilege then null; end $$;
reset role;
select pg_temp.ok((select count(*) from privado.visitas) = 2, 'visita repetida no mesmo dia conta uma vez; partida terminada vira visita');
select pg_temp.ok((select diaria from privado.visitas where visitante = '22222222-2222-2222-2222-222222222222') = 1, 'acerto em 1 registrado');

-- ===== conta só com e-mail: fora =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
do $$ begin
  perform public.jogar_dia('CASAS'); raise exception 'conta sem Google jogou';
exception when invalid_authorization_specification then null; end $$;

-- ===== G1 ganha na 2ª =====
-- a insígnia de Natal "vale hoje" só neste teste (para conferir a entrega automática)
reset role;
update privado.insignias set entrega_de = (now() at time zone 'America/Sao_Paulo')::date,
                              entrega_ate = (now() at time zone 'America/Sao_Paulo')::date where nome = 'Natal';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.jogar_dia('xxxxx') ->> 'erro' = 'palavra_invalida', 'inventada não conta');
select pg_temp.ok((public.jogar_dia(lower(current_setting('t.erra'))) ->> 'tentativa')::int = 1, '1º palpite');
select pg_temp.ok(not (public.partida_de_hoje() ? 'palavra'), 'partida_de_hoje não vaza');
select set_config('t.fim', public.jogar_dia(current_setting('t.resp'))::text, false);
select pg_temp.ok(current_setting('t.fim')::jsonb ->> 'ganhou' = 'true', 'acertou');
select pg_temp.ok(current_setting('t.fim')::jsonb -> 'insignias_novas' -> 0 ->> 'nome' = 'Natal', 'insígnia da data entregue sozinha');
select pg_temp.ok(current_setting('t.fim')::jsonb -> 'insignias_novas' -> 0 ->> 'visual' = 'natal', 'e libera o tema de Natal');
reset role;
select pg_temp.ok((select count(*) from privado.jogador_insignias ji join privado.insignias i on i.id = ji.insignia where i.nome = 'Natal') = 1, 'uma insígnia só');
update privado.insignias set entrega_de = date '2026-12-24', entrega_ate = date '2026-12-25' where nome = 'Natal';
set role authenticated;
select pg_temp.ok(public.jogar_dia(current_setting('t.resp')) ->> 'erro' = 'partida_acabou', 'não joga de novo');
select pg_temp.ok(jsonb_array_length(public.partida_de_hoje() -> 'palpites') = 2, 'partida de hoje tem 2 palpites');
select pg_temp.ok((public.meu_perfil() ->> 'sequencia')::int = 1 and public.meu_perfil() -> 'dist' = '[0,1,0,0,0,0]', 'estatísticas do servidor');
select pg_temp.ok(public.definir_nome('  Raphael  ') ->> 'nome' = 'Raphael', 'apelido');
select pg_temp.ok(public.definir_nome('<b>') ->> 'erro' = 'nome_invalido', 'apelido inválido');
-- progresso: salvar, conflito, juntar
select set_config('t.em', public.salvar_progresso('{"stats":{"classic":{"played":3}}}') ->> 'progresso_em', false);
select pg_temp.ok(public.salvar_progresso('{"velho":1}') ? 'conflito', 'aparelho desatualizado recebe conflito');
select pg_temp.ok(public.salvar_progresso('{"stats":{"classic":{"played":4}}}', current_setting('t.em')::timestamptz) ->> 'ok' = 'true', 'salva com base certa');
select pg_temp.ok(public.salvar_progresso(jsonb_build_object('x', repeat('a', 20000))) ->> 'erro' = 'grande_demais', 'limite de tamanho');

-- ===== ID público =====
select pg_temp.ok(public.meu_perfil() ->> 'codigo' ~ '^[2-9A-HJ-NP-Z]{6}$', 'ID público de 6 caracteres sem confusão');
select set_config('t.cod', public.meu_perfil() ->> 'codigo', false);

-- ===== apelidos: filtro e apelido fofo =====
select pg_temp.ok(public.definir_nome('Ana Lu') ->> 'nome' = 'Ana Lu', 'apelido normal');
:liberar
select pg_temp.ok(public.definir_nome('Curitibano') ->> 'nome' = 'Curitibano', 'cu dentro de palavra normal passa');
:liberar
select pg_temp.ok(public.definir_nome('Computador') ->> 'nome' = 'Computador', 'puta dentro de palavra normal passa');
:liberar
select pg_temp.ok((public.definir_nome('B0st4 Total') ->> 'trocado')::boolean, 'palavrão disfarçado vira apelido fofo');
:liberar
select pg_temp.ok(public.definir_nome('m.e.r.d.a') ->> 'nome' like 'Sr(a) %', 'palavrão com pontos vira apelido fofo');
:liberar
select pg_temp.ok((public.definir_nome('vai tnc') ->> 'trocado')::boolean, 'sigla ofensiva como palavra');
:liberar
select pg_temp.ok((public.definir_nome('Letrada Oficial') ->> 'trocado')::boolean, 'nome reservado');
:liberar
select pg_temp.ok((public.definir_nome('Myusei') ->> 'trocado')::boolean, 'ninguém se passa pelo desenvolvedor');
reset role;
select pg_temp.ok((select count(*) from privado.moderacao) = 5, 'tentativas ficam registradas');
set role authenticated;
select pg_temp.ok(public.definir_nome('Raphael') ->> 'nome' = 'Raphael', 'volta a um apelido normal');

-- prazo entre trocas
:liberar
reset role; update privado.jogadores set nome = null where usuario = '00000000-0000-0000-0000-0000000000a1'; set role authenticated;
select pg_temp.ok(public.definir_nome('Primeiro') ->> 'nome' = 'Primeiro', 'primeira escolha livre');
select pg_temp.ok(public.meu_perfil() ->> 'correcao_ate' is not null, 'abre as 24 horas de correção');
select pg_temp.ok(public.definir_nome('Corrigido') ->> 'nome' = 'Corrigido', 'uma correção grátis');
select pg_temp.ok(public.definir_nome('Terceiro') ->> 'erro' = 'espera', 'depois disso, espera 30 dias');
select pg_temp.ok((public.meu_perfil() ->> 'troca_em')::timestamptz > now() + interval '29 days', 'o perfil mostra quando pode trocar');
reset role; update privado.jogadores set nome = 'Sr(a) Panda 1234' where usuario = '00000000-0000-0000-0000-0000000000a1'; set role authenticated;
select pg_temp.ok(public.definir_nome('Depois do Fofo') ->> 'nome' = 'Depois do Fofo', 'apelido fofo pode ser trocado na hora');
select pg_temp.ok(public.definir_nome('De Novo') ->> 'erro' = 'espera', 'e aí volta a esperar');
:liberar
select pg_temp.ok(public.definir_nome('Raphael') ->> 'nome' = 'Raphael', 'volta ao apelido do teste');

-- ===== G2 perde =====
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select public.jogar_dia(current_setting('t.erra')) from generate_series(1, 5);
select pg_temp.ok(public.jogar_dia(current_setting('t.erra')) ? 'palavra', 'derrota revela a palavra');
select pg_temp.ok(public.definir_nome('raphael') ->> 'erro' = 'nome_em_uso', 'apelido repetido');

-- ===== rankings (visitante pode ver) =====
reset role; set role anon;
select pg_temp.ok((select count(*) from public.ranking_do_dia()) = 1 and (select nome from public.ranking_do_dia()) not like 'Sr(a)%', 'ranking do dia só com quem acertou');
select pg_temp.ok((select pontos from public.ranking_da_semana()) = 5, 'pontos da semana');
select pg_temp.ok((select count(*) from public.ranking_de_sequencias()) = 1, 'ranking de sequências');
reset role;

-- ===== denúncias: 3 pessoas diferentes trocam o apelido =====
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a3'), ('00000000-0000-0000-0000-0000000000a4');
insert into auth.identities values ('00000000-0000-0000-0000-0000000000a3', 'google'), ('00000000-0000-0000-0000-0000000000a4', 'google');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select set_config('t.alvo', (select id::text from public.ranking_do_dia() limit 1), false);
select pg_temp.ok(public.denunciar(current_setting('t.alvo')::int) ->> 'ok' = 'true', '1ª denúncia');
select pg_temp.ok(public.denunciar(current_setting('t.alvo')::int) ->> 'ok' = 'true', 'repetir não conta de novo');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select public.denunciar(current_setting('t.alvo')::int);
select pg_temp.ok((select nome from public.ranking_do_dia() limit 1) not like 'Sr(a)%', 'com 2 denúncias ainda não troca');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', false);
select public.denunciar(current_setting('t.alvo')::int);
select pg_temp.ok((select nome from public.ranking_do_dia() limit 1) like 'Sr(a)%', 'com 3 denúncias vira apelido fofo');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.denunciar(current_setting('t.alvo')::int) ->> 'erro' = 'proprio', 'não denuncia a si mesmo');
reset role;
select privado.bloquear(current_setting('t.alvo')::int);
set role authenticated;
select pg_temp.ok(public.definir_nome('Outro Nome') ->> 'erro' = 'bloqueado', 'bloqueado não escolhe apelido');
reset role;
select pg_temp.ok((select count(*) from privado.denuncias_resumo) >= 1, 'resumo de denúncias');

-- ===== painel: só admin =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.painel(30) ->> 'erro' = 'sem_permissao', 'quem não é admin não vê o painel');
select pg_temp.ok(public.copia_de_seguranca() ->> 'erro' = 'sem_permissao', 'nem baixa a cópia');
reset role;
insert into privado.admins values ('00000000-0000-0000-0000-0000000000a1');
insert into privado.visitas (dia, visitante) values (privado.hoje() - 1, '11111111-1111-1111-1111-111111111111');
set role authenticated;
select set_config('t.p', public.painel(7)::text, false);
select pg_temp.ok(jsonb_array_length(current_setting('t.p')::jsonb -> 'dias') = 7, 'sete dias no painel');
select pg_temp.ok((current_setting('t.p')::jsonb -> 'dias' -> 6 ->> 'pessoas')::int = 2, 'pessoas hoje');
select pg_temp.ok((current_setting('t.p')::jsonb -> 'dias' -> 6 ->> 'novas')::int = 1, 'novas hoje (a outra já tinha vindo ontem)');
select pg_temp.ok((current_setting('t.p')::jsonb -> 'dias' -> 5 ->> 'voltaram')::int = 1, 'quem veio ontem e voltou hoje');
select pg_temp.ok((current_setting('t.p')::jsonb -> 'dias' -> 6 ->> 'diaria')::int >= 3, 'partidas do dia (sem conta + com conta)');
select pg_temp.ok(jsonb_array_length(public.copia_de_seguranca() -> 'jogadores') >= 1, 'cópia de segurança');
select pg_temp.ok(jsonb_array_length(public.copia_de_seguranca() -> 'palavras_do_dia') = 1103, 'cópia inclui a ordem secreta');
-- lançamento: embaralha só a partir do dia do lançamento, uma vez, sem perder palavra
reset role;
create temp table antes as select ordem, n from privado.palavras_do_dia;
select pg_temp.ok(privado.embaralhar_lancamento() = 1103 - 23, 'embaralha as palavras do lançamento em diante');
select pg_temp.ok((select count(*) from privado.palavras_do_dia p join antes a using (ordem) where p.ordem < 24 and p.n = a.n) = 23, 'os dias do beta não mudam');
select pg_temp.ok((select count(*) from privado.palavras_do_dia p join antes a using (ordem) where p.ordem >= 24 and p.n <> a.n) > 900, 'o resto mudou de lugar');
select pg_temp.ok((select array_agg(n order by n) from privado.palavras_do_dia) = (select array_agg(n order by n) from antes), 'nenhuma palavra some nem repete');
select pg_temp.ok(privado.embaralhar_lancamento() = 0, 'só uma vez');
drop table antes;
reset role;

-- ===== moderação pelo painel =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok((public.admin_buscar('#' || lower(current_setting('t.cod'))) ->> 'codigo') = current_setting('t.cod'), 'busca por ID com # e minúsculas');
select pg_temp.ok(public.admin_buscar('ZZZZZZ') ->> 'erro' = 'nao_encontrado', 'ID que não existe');
reset role;
select pg_temp.ok((select count(*) from privado.jogadores where codigo is null) = 0, 'todos têm ID');

set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.ok(public.admin_moderacao() ->> 'erro' = 'sem_permissao', 'moderação só para admin');
select pg_temp.ok(public.definir_nome('Chulé Fedido') ->> 'nome' = 'Chulé Fedido', 'apelido ainda permitido');
select set_config('t.g2', (select id::text from public.ranking_do_dia() where nome = 'Chulé Fedido' union all select null limit 1), false);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(jsonb_array_length(public.admin_moderacao() -> 'termos') > 100, 'lista de termos no painel');
reset role;
select set_config('t.g2', (select id::text from privado.jogadores where nome = 'Chulé Fedido'), false);
set role authenticated;
select pg_temp.ok(public.admin_acao(current_setting('t.g2')::int, 'proibir', 'fedido') ->> 'erro' = 'motivo', 'penalidade sem motivo é recusada');
select set_config('t.r', public.admin_acao(current_setting('t.g2')::int, 'proibir', 'fedido', false, 'apelido ofensivo')::text, false);
select pg_temp.ok((current_setting('t.r')::jsonb ->> 'nome') like 'Sr(a) %' and current_setting('t.r')::jsonb ->> 'termo' = 'fedido', 'proibir troca o apelido e guarda o termo');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select pg_temp.ok((public.definir_nome('Pé Fedido') ->> 'trocado')::boolean, 'ninguém mais usa o termo proibido');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', false);
select pg_temp.ok(public.definir_nome('Rei do Chulé') ->> 'nome' = 'Rei do Chulé', 'apelido livre');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_termo('chule') ->> 'erro' = 'motivo', 'proibir termo pede motivo');
select pg_temp.ok((public.admin_termo('chule', false, false, 'termo ofensivo') ->> 'outros_trocados')::int = 1, 'proibir termo direto troca quem já usa');
select pg_temp.ok(public.admin_termo('chule', false, true) ->> 'ok' = 'true', 'tirar termo da lista');
select pg_temp.ok(public.admin_acao(current_setting('t.g2')::int, 'liberar_troca') ->> 'ok' = 'true', 'liberar troca antes do prazo');
select pg_temp.ok(public.admin_acao(current_setting('t.g2')::int, 'ignorar') ->> 'ok' = 'true', 'ignorar denúncias');
reset role;
select pg_temp.ok((select count(*) from privado.moderacao where motivo like 'equipe:%' or motivo = 'termo novo') >= 2, 'ações registradas');
select pg_temp.ok((select count(*) from privado.registro_equipe where acao = 'proibir' and motivo = 'apelido ofensivo') = 1, 'histórico com motivo');
select pg_temp.ok((select count(*) from privado.avisos a join privado.jogadores j on j.id = a.jogador where j.id = current_setting('t.g2')::int) = 1, 'penalizado recebe aviso');

-- ===== equipe: cargos, insígnias, motivos =====
select set_config('t.c2', (select codigo from privado.jogadores j join auth.users u on u.id = j.usuario where u.id = '00000000-0000-0000-0000-0000000000a2'), false);
select set_config('t.c3', (select codigo from privado.jogadores j where j.usuario = '00000000-0000-0000-0000-0000000000a3'), false);
select set_config('t.c1', (select codigo from privado.jogadores j where j.usuario = '00000000-0000-0000-0000-0000000000a1'), false);
select set_config('t.j1', (select id::text from privado.jogadores j where j.usuario = '00000000-0000-0000-0000-0000000000a1'), false);
select set_config('t.j3', (select id::text from privado.jogadores j where j.usuario = '00000000-0000-0000-0000-0000000000a3'), false);
select set_config('t.j2', (select id::text from privado.jogadores j where j.usuario = '00000000-0000-0000-0000-0000000000a2'), false);
select set_config('t.mod', (select id::text from privado.cargos where nome = 'Moderador'), false);
select set_config('t.imod', (select id::text from privado.insignias where nome = 'Moderador'), false);
select set_config('t.dono', (select id::text from privado.cargos where dono), false);
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok((public.meu_acesso() ->> 'dono')::boolean, 'dono reconhecido');
select pg_temp.ok(jsonb_array_length(public.admin_equipe() -> 'cargos') = 2, 'cargos iniciais: Dono e Moderador');
select pg_temp.ok(public.meu_perfil() -> 'selo' ->> 'n' = 'Dono', 'dono mostra a insígnia de Dono');
select pg_temp.ok(public.meu_perfil() -> 'insignias' @> '[{"n": "Dono", "v": "realeza"}]' and (public.meu_perfil() -> 'selo' ->> 'o')::boolean, 'Dono libera a Realeza e é marcado como dono');
select pg_temp.ok(public.admin_membro(current_setting('t.c2'), current_setting('t.mod')::int) ->> 'ok' = 'true', 'dono dá cargo de moderador');
select pg_temp.ok(public.admin_membro(current_setting('t.c3'), current_setting('t.dono')::int) ->> 'erro' = 'cargo_invalido', 'ninguém ganha o cargo de dono');
select pg_temp.ok(public.admin_membro(current_setting('t.c1'), current_setting('t.mod')::int) ->> 'erro' = 'dono', 'o cargo de dono não muda pelo painel');
select set_config('t.ins', (public.admin_insignia_salvar(null, 'Campeão', '🏆', '#AA0000', 'Venceu um torneio') ->> 'id'), false);
select pg_temp.ok(current_setting('t.ins') <> '', 'dono cria insígnia');
select pg_temp.ok(public.admin_insignia_salvar(null, 'X', '🏆', 'vermelho') ->> 'erro' = 'dados', 'insígnia com dados ruins');
select pg_temp.ok(public.admin_insignia_salvar(current_setting('t.ins')::int, 'Campeão', '🏆', '#aa0000', 'Venceu um torneio', 'dourado') ->> 'ok' = 'true', 'editar insígnia e dar aparência');
select pg_temp.ok(public.admin_insignia_salvar(current_setting('t.ins')::int, 'Campeão', '🏆', '#aa0000', null, 'neon') ->> 'erro' = 'dados', 'aparência que não existe');
select pg_temp.ok((public.admin_cargo('criar', null, 'Ajudante', '{mensagens,hackear}') ->> 'ok') = 'true', 'cria cargo');
select pg_temp.ok((select c -> 'permissoes' from jsonb_array_elements(public.admin_equipe() -> 'cargos') c where c ->> 'nome' = 'Ajudante') = '["mensagens"]', 'só permissões conhecidas');
select pg_temp.ok(public.admin_cargo('apagar', current_setting('t.dono')::int) ->> 'erro' = 'cargo_do_dono', 'cargo do dono não se apaga');
select pg_temp.ok(public.admin_cargo('apagar', (select (c ->> 'id')::int from jsonb_array_elements(public.admin_equipe() -> 'cargos') c where c ->> 'nome' = 'Ajudante')) ->> 'ok' = 'true', 'apaga cargo');

-- apoios: preço, promoção e "sem anúncios" (só o dono registra)
select pg_temp.ok((public.preco_apoio() ->> 'vale')::numeric = 19.99 and public.preco_apoio() ->> 'promo' is null, 'apoio: preço normal');
select pg_temp.ok(public.admin_apoio_registrar(current_setting('t.c3'), 5) ->> 'sem_anuncios' = 'false', 'apoio abaixo do preço: só a insígnia');
select pg_temp.ok(public.admin_apoio_registrar('#' || lower(current_setting('t.c3')), 19.99) ->> 'liberou_agora' = 'true', 'apoio com o preço: sem anúncios (ID com # e minúsculas)');
select pg_temp.ok(public.admin_apoio_registrar('ZZZZZZ', 20) ->> 'erro' = 'nao_encontrado', 'apoio: ID que não existe');
select pg_temp.ok(public.admin_apoio_registrar(current_setting('t.c3'), 0) ->> 'erro' = 'valor', 'apoio: valor inválido');
select pg_temp.ok(public.admin_apoio_preco(19.99, 25, current_date, current_date + 3) ->> 'erro' = 'promo', 'promoção não pode ser mais cara');
select pg_temp.ok(public.admin_apoio_preco(19.99, 14.99, current_date, current_date + 90) ->> 'erro' = 'promo', 'promoção de no máximo 60 dias');
select pg_temp.ok(public.admin_apoio_preco(19.99, 14.99, current_date - 1, current_date + 3) ->> 'ok' = 'true', 'dono marca promoção');
select pg_temp.ok((public.preco_apoio() ->> 'vale')::numeric = 14.99 and (public.preco_apoio() ->> 'preco')::numeric = 19.99, 'promoção vale agora');
select pg_temp.ok(public.admin_promocao_apagar((select (p ->> 'id')::bigint from jsonb_array_elements(public.admin_promocoes() -> 'lista') p where p ->> 'situacao' = 'no_ar')) ->> 'ok' = 'true', 'tira a promoção');
select pg_temp.ok(public.admin_apoio_preco(19.99, 14.99, current_date + 5, current_date + 8) ->> 'ok' = 'true', 'marca promoção futura');
select pg_temp.ok(public.preco_apoio() ->> 'promo' is null, 'promoção futura ainda não vale');
-- promoções com aviso: agendar, prévia, no ar, números do aviso
select pg_temp.ok(public.admin_promocao_salvar(null, 'Lançamento', current_date + 6, current_date + 7, 9.99, 'Metade do preço!') ->> 'erro' = 'sobrepoe', 'não sobrepõe outra');
select pg_temp.ok(public.admin_promocao_salvar(null, 'Lançamento', current_date + 10, current_date + 11, 19.99) ->> 'erro' = 'promo', 'precisa ser mais barata');
select pg_temp.ok(public.admin_promocao_salvar(null, 'Lançamento', current_date + 2, current_date + 3, 9.99, 'Metade do preço!', true, 'festa', 3, 'Vem aí!') ->> 'ok' = 'true', 'agenda com aviso e prévia');
select pg_temp.ok(public.preco_apoio() -> 'previa' ->> 'texto' = 'Vem aí!' and public.preco_apoio() ->> 'promo' is null, 'prévia aparece antes, sem mudar o preço');
select pg_temp.ok(public.admin_promocao_salvar((select (p ->> 'id')::bigint from jsonb_array_elements(public.admin_promocoes() -> 'lista') p where p ->> 'nome' = 'Lançamento'),
                    'Lançamento', current_date, current_date + 1, 9.99, 'Metade do preço!', true, 'brilho') ->> 'ok' = 'true', 'edita para começar hoje');
select pg_temp.ok((public.preco_apoio() ->> 'vale')::numeric = 9.99 and public.preco_apoio() -> 'aviso' ->> 'texto' = 'Metade do preço!'
                  and public.preco_apoio() -> 'aviso' ->> 'estilo' = 'brilho' and public.preco_apoio() -> 'aviso' ->> 'fim' is not null, 'no ar: preço e aviso');
set role anon;
select public.promo_evento((public.preco_apoio() -> 'aviso' ->> 'id')::bigint, 'visto');
select public.promo_evento((public.preco_apoio() -> 'aviso' ->> 'id')::bigint, 'clique');
select public.promo_evento(999999, 'visto');
set role authenticated;
select pg_temp.ok((select (p ->> 'vistos')::int = 1 and (p ->> 'cliques')::int = 1 and p ->> 'situacao' = 'no_ar'
                     from jsonb_array_elements(public.admin_promocoes() -> 'lista') p where p ->> 'nome' = 'Lançamento'), 'conta quem viu e clicou');
select pg_temp.ok(public.admin_promocao_apagar((select (p ->> 'id')::bigint from jsonb_array_elements(public.admin_promocoes() -> 'lista') p where p ->> 'nome' = 'Lançamento')) ->> 'ok' = 'true', 'apaga a promoção');
select pg_temp.ok(public.preco_apoio() ->> 'promo' is null, 'sem promoção no ar depois de apagar');
select pg_temp.ok((public.admin_apoios() ->> 'quantos')::int = 2 and (public.admin_apoios() ->> 'sem_anuncios')::int = 1
                  and (public.admin_apoios() ->> 'total')::numeric = 24.99, 'painel: totais dos apoios');
-- contas a pagar: mensais, anuais e únicas, comparadas com a receita
select pg_temp.ok(public.admin_conta_fixa_salvar(null, 'Servidor', 25, 'mensal') ->> 'ok' = 'true', 'conta mensal');
select pg_temp.ok(public.admin_conta_fixa_salvar(null, 'Domínio', 40, 'anual', (current_date - interval '1 year' + interval '3 days')::date) ->> 'ok' = 'true', 'conta anual com renovação');
select pg_temp.ok((select (c ->> 'renova')::date = (current_date + 3) from jsonb_array_elements(public.admin_contas_fixas() -> 'contas') c where c ->> 'nome' = 'Domínio'),
                  'a renovação anual avança para a próxima data');
select pg_temp.ok(public.admin_conta_fixa_salvar(null, 'Hospedagem', 10, 'mensal', (current_date - interval '2 months' + interval '20 days')::date, 'plano básico') ->> 'ok' = 'true', 'conta mensal com data e comentário');
select pg_temp.ok((select c ->> 'comentario' = 'plano básico' from jsonb_array_elements(public.admin_contas_fixas() -> 'contas') c where c ->> 'nome' = 'Hospedagem'), 'comentário guardado');
select pg_temp.ok((public.admin_visao() -> 'contas_vencendo') @> '[{"nome": "Domínio", "dias": 3}]'
                  and not (public.admin_visao() -> 'contas_vencendo') @> '[{"nome": "Hospedagem"}]', 'aviso só do que renova em até 7 dias');
select pg_temp.ok(public.admin_conta_fixa_salvar(null, 'x', 40, 'anual') ->> 'erro' = 'descricao', 'conta pede nome');
select pg_temp.ok(public.admin_conta_fixa_salvar(null, 'Teste', 40, 'semanal') ->> 'erro' = 'dados', 'recorrência inválida');
select pg_temp.ok(jsonb_array_length(public.admin_contas_fixas() -> 'contas') = 3
                  and (public.admin_contas_fixas() ->> 'receita_mes')::numeric = 24.99, 'contas e receita do mês');
select pg_temp.ok(public.admin_conta_fixa_apagar((select (c ->> 'id')::bigint from jsonb_array_elements(public.admin_contas_fixas() -> 'contas') c where c ->> 'nome' = 'Servidor')) ->> 'ok' = 'true', 'apaga conta');

-- finanças: anúncios do mês, custos, meta e o efeito das promoções
select pg_temp.ok(public.admin_financas_salvar('anuncios', current_date, 12.5) ->> 'ok' = 'true', 'lança o AdSense do mês');
select pg_temp.ok(public.admin_financas_salvar('anuncios', current_date, 13.75) ->> 'ok' = 'true', 'lançar de novo substitui');
select pg_temp.ok(public.admin_financas_salvar('custo', current_date, 40, 'Domínio') ->> 'ok' = 'true', 'lança um custo');
select pg_temp.ok(public.admin_financas_salvar('custo', current_date, 40) ->> 'erro' = 'descricao', 'custo pede descrição');
select pg_temp.ok(public.admin_financas_salvar('custo', current_date, -1, 'x') ->> 'erro' = 'valor', 'valor inválido');
select pg_temp.ok(public.admin_apoio_meta(100) ->> 'ok' = 'true', 'meta do mês');
select pg_temp.ok((public.admin_financas() ->> 'meta')::numeric = 100, 'meta guardada');
select pg_temp.ok((select (m ->> 'anuncios')::numeric = 13.75 and (m ->> 'custos')::numeric = 40 and (m ->> 'apoios')::numeric = 24.99
                     from jsonb_array_elements(public.admin_financas() -> 'meses') m order by m ->> 'mes' desc limit 1), 'mês atual: apoios, anúncios e custos');
select pg_temp.ok(jsonb_array_length(public.admin_financas() -> 'meses') = 12, '12 meses no gráfico');
select pg_temp.ok((public.admin_financas() ->> 'ticket_medio')::numeric = 12.5 and (public.admin_financas() ->> 'apoiadores')::int = 1, 'ticket médio e apoiadores');
select pg_temp.ok(jsonb_array_length(public.admin_promocoes() -> 'lista') >= 1, 'promoções guardadas para medir o efeito');
select pg_temp.ok(public.admin_apoio_preco(19.99) ->> 'ok' = 'true' and (public.admin_financas() ->> 'meta') is not null, 'mudar o preço mantém a meta');
-- balanço: categorias e extrato do período
select pg_temp.ok(public.admin_financas_salvar('custo', current_date, 30, 'Play Console', 'loja') ->> 'ok' = 'true', 'custo com categoria');
select pg_temp.ok(public.admin_financas_salvar('custo', current_date, 30, 'X', 'festa') ->> 'erro' = 'dados', 'categoria inválida');
select pg_temp.ok((select count(*) from jsonb_array_elements(public.admin_extrato(current_date - 1, current_date) -> 'financas') f
                    where f ->> 'categoria' = 'loja' and (f ->> 'valor')::numeric = 30) = 1
                  and jsonb_array_length(public.admin_extrato(current_date - 1, current_date) -> 'apoios') >= 1, 'extrato traz apoios e lançamentos com categoria');
select pg_temp.ok(jsonb_array_length(public.admin_extrato(current_date + 1, current_date + 30) -> 'financas') = 0, 'extrato respeita o período');
select pg_temp.ok(public.admin_extrato(current_date, current_date - 1) ->> 'erro' = 'dados', 'período ao contrário');
select pg_temp.ok(public.admin_conta_fixa_salvar(null, 'Taxa única', 15, 'unico', current_date - 2, null, 'impostos') ->> 'ok' = 'true', 'conta de uma vez com categoria');
select pg_temp.ok(public.admin_conta_fixa_salvar(null, 'Taxa antiga', 15, 'unico', current_date - 40) ->> 'ok' = 'true', 'conta de uma vez vencida há tempo');
select pg_temp.ok((public.admin_visao() -> 'contas_vencendo') @> '[{"nome": "Taxa única", "lancar": true}]'
                  and not (public.admin_visao() -> 'contas_vencendo') @> '[{"nome": "Taxa antiga"}]', 'vencida e não lançada avisa; depois de 30 dias, não');
select pg_temp.ok(public.admin_conta_paguei((select (c ->> 'id')::bigint from jsonb_array_elements(public.admin_contas_fixas() -> 'contas') c where c ->> 'nome' = 'Taxa única')) ->> 'vencimento' = (current_date - 2)::text,
                  '"Paguei" quita o vencimento que faltava');
select pg_temp.ok(not (public.admin_visao() -> 'contas_vencendo') @> '[{"nome": "Taxa única"}]', 'lançada, sai do aviso');
select pg_temp.ok((select count(*) from jsonb_array_elements(public.admin_extrato(current_date, current_date) -> 'financas') f
                    where f ->> 'descricao' = 'Taxa única' and f ->> 'categoria' = 'impostos' and f ->> 'recorrencia' = 'unico') = 1,
                  '"Paguei" lança o custo com categoria e frequência');
select pg_temp.ok(public.admin_financas_salvar('custo', current_date, 120, 'Domínio do ano', 'dominio', 'anual') ->> 'ok' = 'true', 'custo anual');
select pg_temp.ok((select f ->> 'recorrencia' from jsonb_array_elements(public.admin_extrato(current_date, current_date) -> 'financas') f where f ->> 'descricao' = 'Domínio do ano') = 'anual',
                  'custo anual guardado para diluir');
select pg_temp.ok(public.admin_financas_salvar('custo', current_date, 1, 'x', 'outros', 'semanal') ->> 'erro' = 'dados', 'frequência inválida');
-- outras receitas e correção de lançamento
select pg_temp.ok(public.admin_financas_salvar('receita', current_date, 30, 'Patrocínio') ->> 'ok' = 'true', 'outra receita');
select pg_temp.ok(public.admin_financas_salvar('receita', current_date, 30) ->> 'erro' = 'descricao', 'receita pede descrição');
select pg_temp.ok((select (m ->> 'outras')::numeric from jsonb_array_elements(public.admin_financas() -> 'meses') m order by m ->> 'mes' desc limit 1) = 30,
                  'outras receitas no mês');
select set_config('t.lanc', (select f ->> 'id' from jsonb_array_elements(public.admin_extrato(current_date, current_date) -> 'financas') f where f ->> 'descricao' = 'Patrocínio'), false);
select pg_temp.ok(public.admin_financas_editar(current_setting('t.lanc')::bigint, current_date, 45, 'Patrocínio da loja') ->> 'ok' = 'true', 'corrige um lançamento');
select pg_temp.ok((select (f ->> 'valor')::numeric from jsonb_array_elements(public.admin_extrato(current_date, current_date) -> 'financas') f where f ->> 'id' = current_setting('t.lanc')) = 45,
                  'valor corrigido');
select pg_temp.ok(public.admin_financas_salvar('anuncios', (current_date - interval '1 month')::date, 5) ->> 'ok' = 'true', 'AdSense do mês passado');
select pg_temp.ok(public.admin_financas_editar((select (f ->> 'id')::bigint from jsonb_array_elements(public.admin_extrato(current_date - 70, current_date) -> 'financas') f
                    where f ->> 'tipo' = 'anuncios' and (f ->> 'dia')::date < date_trunc('month', current_date)), current_date, 5) ->> 'erro' = 'mes_ja_lancado',
                  'AdSense não pode cair num mês já lançado');
select pg_temp.ok((select c ->> 'categoria' from jsonb_array_elements(public.admin_contas_fixas() -> 'contas') c where c ->> 'nome' = 'Taxa única') = 'impostos', 'categoria da conta');
select pg_temp.ok(public.admin_financas_apagar((select (l ->> 'id')::bigint from jsonb_array_elements(public.admin_financas() -> 'lancamentos') l where l ->> 'tipo' = 'custo' limit 1)) ->> 'ok' = 'true', 'apaga um lançamento');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select pg_temp.ok((public.meu_perfil() ->> 'sem_anuncios')::boolean, 'quem apoiou com o preço vê "sem anúncios" no perfil');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.ok(public.admin_apoio_registrar(current_setting('t.c3'), 50) ->> 'erro' = 'sem_permissao', 'só o dono registra apoio');
select pg_temp.ok(public.admin_apoios() ->> 'erro' = 'sem_permissao', 'só o dono vê os apoios');
select pg_temp.ok(public.admin_financas() ->> 'erro' = 'sem_permissao' and public.admin_financas_salvar('custo', current_date, 1, 'x') ->> 'erro' = 'sem_permissao', 'só o dono vê e mexe nas finanças');
select pg_temp.ok(public.admin_contas_fixas() ->> 'erro' = 'sem_permissao', 'só o dono vê as contas a pagar');
select pg_temp.ok(public.admin_visao() -> 'contas_vencendo' = '[]', 'a equipe não vê o aviso das contas');
select pg_temp.ok(public.meu_acesso() -> 'permissoes' = '["apelidos", "insignias"]', 'moderador: apelidos e insígnias');
select pg_temp.ok(public.admin_equipe() ->> 'erro' = 'sem_permissao', 'moderador não mexe na equipe');
select pg_temp.ok(public.admin_mensagens(false) ->> 'erro' = 'sem_permissao', 'moderador sem a permissão de mensagens');
select pg_temp.ok(public.painel(7) ->> 'erro' = 'sem_permissao', 'moderador sem números');
select pg_temp.ok(public.copia_de_seguranca() ->> 'erro' = 'sem_permissao', 'backup só do dono');
select pg_temp.ok(public.meu_perfil() -> 'selo' ->> 'n' = 'Moderador', 'moderador mostra a insígnia');
select pg_temp.ok(public.admin_acao(current_setting('t.j1')::int, 'renomear', null, false, 'teste de abuso') ->> 'erro' = 'equipe', 'moderador não penaliza a equipe');
select pg_temp.ok(public.admin_acao(current_setting('t.j3')::int, 'renomear') ->> 'erro' = 'motivo', 'moderador também precisa de motivo');
select pg_temp.ok(public.admin_acao(current_setting('t.j3')::int, 'renomear', null, false, 'nome de marca') ->> 'ok' = 'true', 'moderador penaliza com motivo');
select pg_temp.ok(public.admin_dar_insignia(current_setting('t.j3')::int, current_setting('t.ins')::int, true) ->> 'ok' = 'true', 'moderador dá insígnia');
select pg_temp.ok(public.admin_dar_insignia(current_setting('t.j3')::int, (select (i ->> 'id')::int from jsonb_array_elements(public.admin_insignias()) i where i ->> 'n' = 'Testador'), true) ->> 'ok' = 'true', 'segunda insígnia');
select pg_temp.ok((public.admin_jogadores() ->> 'total')::int >= 3, 'lista de jogadores');
select pg_temp.ok(jsonb_array_length(public.admin_jogadores(current_setting('t.c3')) -> 'jogadores') = 1, 'busca na lista pelo ID');
select pg_temp.ok((public.admin_jogadores(null, true) ->> 'total')::int = (select count(*) from jsonb_array_elements(public.admin_moderacao() -> 'bloqueados')), 'só bloqueados');
select pg_temp.ok(public.admin_dar_insignia(current_setting('t.j3')::int, current_setting('t.imod')::int, true) ->> 'erro' = 'insignia_invalida', 'insígnia de cargo não se dá');
select pg_temp.ok(public.admin_dar_insignia(current_setting('t.j2')::int, current_setting('t.ins')::int, true) ->> 'erro' = 'equipe', 'moderador não dá insígnia a si mesmo');
select pg_temp.ok(public.escolher_selos(array[current_setting('t.ins')::int]) ->> 'erro' = 'nao_e_sua', 'não escolhe insígnia que não tem');
select pg_temp.ok(public.escolher_selos('{}') ->> 'ok' = 'true' and public.meu_perfil() -> 'selo' = 'null', 'ocultar a insígnia');
select pg_temp.ok(public.escolher_selos(null) ->> 'ok' = 'true' and public.meu_perfil() -> 'selo' ->> 'n' = 'Moderador', 'volta para a automática');
select pg_temp.ok(public.mostrar_conquistas('{"t": 7, "l": [["colecao", 3], ["vitorias", 2]]}') ->> 'ok' = 'true', 'mostra conquistas no cartão');
select pg_temp.ok(public.cartao(current_setting('t.j2')::int) -> 'conquistas' -> 'l' -> 0 ->> 0 = 'colecao', 'cartão traz as conquistas');
select pg_temp.ok(public.mostrar_conquistas('{"t": 7, "l": [["a", 1], ["b", 1], ["c", 1], ["d", 1]]}') ->> 'erro' = 'dados', 'no máximo 3 conquistas');
select pg_temp.ok(public.mostrar_conquistas('{"t": 7, "l": [["colecao", 9]]}') ->> 'erro' = 'dados', 'nível fora do limite recusado');
select pg_temp.ok(public.mostrar_conquistas('{"t": 7, "l": [["<script>", 1]]}') ->> 'erro' = 'dados', 'identificador estranho recusado');
select pg_temp.ok(jsonb_array_length(public.admin_buscar(current_setting('t.c3')) -> 'historico') >= 2, 'histórico do jogador');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select pg_temp.ok(public.meu_perfil() -> 'selo' ->> 'n' in ('Campeão', 'Testador'), 'insígnia ganha aparece');
select pg_temp.ok(public.meu_perfil() -> 'insignias' @> '[{"n": "Testador", "v": "aurora"}]', 'Testador libera a aparência aurora');
select pg_temp.ok(public.meu_perfil() -> 'avisos' @> '[{"tipo": "premio"}]', 'aviso de insígnia ganha');
select pg_temp.ok(public.meu_perfil() -> 'avisos' @> '[{"tipo": "moderacao"}]' and exists (select 1 from jsonb_array_elements(public.meu_perfil() -> 'avisos') a where a ->> 'texto' like '%Motivo: nome de marca'), 'aviso com o motivo');
select pg_temp.ok(public.escolher_selos(array[(select (o ->> 'id')::int from jsonb_array_elements(public.meu_perfil() -> 'insignias') o where o ->> 'n' = 'Testador'),
                                              (select (o ->> 'id')::int from jsonb_array_elements(public.meu_perfil() -> 'insignias') o where o ->> 'n' = 'Campeão')]) -> 'selo' ->> 'n' = 'Testador', 'duas insígnias, na ordem escolhida');
select pg_temp.ok(public.meu_perfil() -> 'selo' -> 'mais' -> 0 ->> 'n' = 'Campeão', 'a segunda aparece junto');
select pg_temp.ok(public.cartao(current_setting('t.j3')::int) -> 'insignias' -> 1 ->> 'd' = 'Venceu um torneio', 'cartão mostra as insígnias com descrição');
select pg_temp.ok(public.escolher_selos(array[1,2,3,4]) ->> 'erro' = 'no_maximo_3', 'no máximo 3');
select public.escolher_selos(array[(select (o ->> 'id')::int from jsonb_array_elements(public.meu_perfil() -> 'insignias') o where o ->> 'n' = 'Campeão')]);
select public.avisos_vistos(array(select (a ->> 'id')::bigint from jsonb_array_elements(public.meu_perfil() -> 'avisos') a));
select pg_temp.ok(jsonb_array_length(public.meu_perfil() -> 'avisos') = 0, 'aviso visto não volta');
select pg_temp.ok((select count(*) from public.ranking_de_sequencias() limit 1) >= 0, 'ranking com selo funciona');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.ok(public.admin_dar_insignia(current_setting('t.j3')::int, current_setting('t.ins')::int, false) ->> 'erro' = 'motivo', 'tirar insígnia pede motivo');
select pg_temp.ok(public.admin_dar_insignia(current_setting('t.j3')::int, current_setting('t.ins')::int, false, 'era de teste') ->> 'ok' = 'true', 'tira insígnia');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_membro(current_setting('t.c2'), null) ->> 'erro' = 'motivo', 'tirar da equipe pede motivo');
select pg_temp.ok(public.admin_membro(current_setting('t.c2'), null, 'saiu') ->> 'ok' = 'true', 'tira da equipe');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.ok(public.meu_acesso() -> 'permissoes' = '[]', 'sem cargo, sem permissões');
select pg_temp.ok(public.admin_moderacao() ->> 'erro' = 'sem_permissao', 'ex-moderador não modera');
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.ok(public.cartao(current_setting('t.j1')::int) -> 'insignias' -> 0 ->> 'n' = 'Dono', 'cartão funciona sem conta');
reset role;
select pg_temp.ok((select count(*) from public.ranking_do_dia() r where r.id = current_setting('t.j1')::int and r.selo ->> 'n' = 'Dono')
                  = (select count(*) from public.ranking_do_dia() r where r.id = current_setting('t.j1')::int), 'ranking mostra a insígnia do dono');

-- ===== amigos =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select set_config('t.c3', public.meu_perfil() ->> 'codigo', false);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', false);
select set_config('t.c4', public.meu_perfil() ->> 'codigo', false);
select pg_temp.ok(public.adicionar_amigo('#' || current_setting('t.c3')) ->> 'pedido' = 'true', 'pedido enviado');
select pg_temp.ok(public.adicionar_amigo(current_setting('t.c4')) ->> 'erro' = 'proprio', 'não adiciona a si mesmo');
select pg_temp.ok(public.adicionar_amigo('ZZZZZZ') ->> 'erro' = 'nao_encontrado', 'ID inexistente');
select pg_temp.ok(jsonb_array_length(public.meus_amigos() -> 'enviados') = 1, 'aparece em enviados');
select pg_temp.ok(public.cartao_codigo(current_setting('t.c3')) ->> 'relacao' = 'enviado', 'cartão pelo ID: pedido enviado');
select pg_temp.ok(public.cartao_codigo(lower(current_setting('t.c4'))) ->> 'relacao' = 'eu', 'cartão pelo ID: o próprio (sem diferença de maiúsculas)');
select pg_temp.ok(public.cartao_codigo('ZZZZZZ') is null, 'cartão pelo ID inexistente');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select pg_temp.ok(jsonb_array_length(public.meus_amigos() -> 'recebidos') = 1, 'aparece em recebidos');
select pg_temp.ok(public.cartao_codigo(current_setting('t.c4')) ->> 'relacao' = 'recebido', 'cartão pelo ID: pedido recebido');
select pg_temp.ok(public.responder_pedido(current_setting('t.c4'), true) ->> 'ok' = 'true', 'aceitar');
select pg_temp.ok(jsonb_array_length(public.meus_amigos() -> 'amigos') = 1, 'viraram amigos');
reset role;
select pg_temp.ok((select count(*) from privado.avisos a join privado.jogadores j on j.id = a.jogador
                    where j.codigo = current_setting('t.c3') and a.tipo = 'amizade' and a.texto like '%(#' || current_setting('t.c4') || ') quer ser seu amigo.' and a.visto) = 1,
                  'aviso de pedido recebido (já marcado como visto ao responder)');
select pg_temp.ok((select count(*) from privado.avisos a join privado.jogadores j on j.id = a.jogador
                    where j.codigo = current_setting('t.c4') and a.tipo = 'amizade' and a.texto like '%aceitou seu pedido de amizade.' and not a.visto) = 1,
                  'quem pediu é avisado que foi aceito');
set role authenticated;
select pg_temp.ok(public.cartao_codigo(current_setting('t.c4')) ->> 'relacao' = 'amigo' and public.cartao_codigo(current_setting('t.c4')) ? 'jogos', 'cartão pelo ID: amigos, com os números');
select pg_temp.ok(public.adicionar_amigo(current_setting('t.c4')) ->> 'erro' = 'ja_amigos', 'já são amigos');
select pg_temp.ok((select count(*) from public.ranking_de_sequencias(true)) <= 2, 'ranking de amigos só com o círculo');
select pg_temp.ok(public.remover_amigo(current_setting('t.c4')) ->> 'ok' = 'true', 'remover amigo');
select pg_temp.ok(jsonb_array_length(public.meus_amigos() -> 'amigos') = 0, 'amizade desfeita');
-- pedido cruzado vira amizade na hora
select public.adicionar_amigo(current_setting('t.c4'));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', false);
select pg_temp.ok(public.adicionar_amigo(current_setting('t.c3')) ->> 'amigos' = 'true', 'pedido dos dois lados vira amizade');
-- convite para jogar (a4 chama a3, que agora é amigo)
select pg_temp.ok(public.convidar(current_setting('t.c3'), 'AB2CD', 'versus') ->> 'ok' = 'true', 'convidar amigo');
select pg_temp.ok(public.convidar(current_setting('t.c3'), 'X<1', 'versus') ->> 'erro' = 'dados', 'código de sala estranho recusado');
select pg_temp.ok(public.convidar(current_setting('t.c3'), 'AB2CD', 'xadrez') ->> 'erro' = 'dados', 'modo estranho recusado');
select pg_temp.ok(public.convidar('ZZZZZZ', 'AB2CD', 'coop') ->> 'erro' = 'nao_e_amigo', 'só convida amigo');
select pg_temp.ok(public.convidar(current_setting('t.c3'), 'EF3GH', 'coop') ->> 'ok' = 'true', 'convidar de novo troca o convite');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select set_config('t.conv', public.meus_convites() -> 0 ->> 'id', false);
select pg_temp.ok(jsonb_array_length(public.meus_convites()) = 1 and public.meus_convites() -> 0 ->> 'sala' = 'EF3GH', 'amigo recebe um convite só, o mais novo');
reset role;
update privado.convites set criado = now() - interval '150 seconds';
set role authenticated;
select pg_temp.ok(jsonb_array_length(public.meus_convites()) = 1, 'convite ainda vale com 2 min e meio (o jogo procura de minuto em minuto)');
reset role;
update privado.convites set criado = now() - interval '181 seconds';
set role authenticated;
select pg_temp.ok(jsonb_array_length(public.meus_convites()) = 0, 'convite vence em 3 minutos');
reset role;
update privado.convites set criado = now();
set role authenticated;
select pg_temp.ok(public.responder_convite(current_setting('t.conv')::bigint) ->> 'ok' = 'true', 'responder ao convite');
select pg_temp.ok(jsonb_array_length(public.meus_convites()) = 0, 'responder tira o convite');
-- online agora (a3 está ativo; a4 vê)
select pg_temp.ok(public.estou_online() ->> 'ok' = 'true', 'marcar online');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', false);
select pg_temp.ok((public.meus_amigos() -> 'amigos' -> 0 ->> 'visto') is not null, 'amigo aparece online');
select pg_temp.ok(public.mostrar_online(false) ->> 'ok' = 'true', 'desligar o online');
select pg_temp.ok((public.meus_amigos() -> 'amigos' -> 0 ->> 'visto') is null, 'quem desliga também não vê os amigos');
select pg_temp.ok(public.meu_perfil() ->> 'mostrar_online' = 'false', 'perfil lembra a escolha');
select pg_temp.ok(public.mostrar_online(true) ->> 'ok' = 'true', 'ligar de novo');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select public.mostrar_online(false);
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a4', false);
select pg_temp.ok((public.meus_amigos() -> 'amigos' -> 0 ->> 'visto') is null, 'quem desligou some para os amigos');
reset role;

-- ===== posição fora do top 50 e ranking do mês =====
insert into auth.users (id) select ('00000000-0000-0000-0000-1' || lpad(i::text, 11, '0'))::uuid from generate_series(1, 60) i;
insert into privado.jogadores (usuario, nome, codigo)
  select ('00000000-0000-0000-0000-1' || lpad(i::text, 11, '0'))::uuid, 'Bot ' || i, 'BOT' || lpad(i::text, 3, '0') from generate_series(1, 60) i;
insert into privado.partidas_dia (jogador, dia, palpites, tentativas, ganhou, segundos)
  select j.id, privado.hoje(), 'XXXXX', 1, true, 5 from privado.jogadores j where j.nome like 'Bot %';
update privado.partidas_dia set tentativas = 6, segundos = 999
 where jogador = (select id from privado.jogadores where usuario = '00000000-0000-0000-0000-0000000000a3') and dia = privado.hoje();
insert into privado.partidas_dia (jogador, dia, palpites, tentativas, ganhou, segundos, inicio)
  select id, privado.hoje(), 'XXXXX', 6, true, 999, now() from privado.jogadores where usuario = '00000000-0000-0000-0000-0000000000a3'
  on conflict do nothing;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select pg_temp.ok((select count(*) from public.ranking_do_dia()) = 51, 'top 50 mais a própria linha');
select pg_temp.ok((select posicao from public.ranking_do_dia() where eu) > 50, 'posição de verdade fora do top 50');
select pg_temp.ok((select count(*) from public.ranking_do_dia(null, true)) = 1, 'amigos: só eu (o amigo não jogou hoje), nenhum dos 60 bots');
select pg_temp.ok((select count(*) from public.ranking_do_mes()) = 51, 'ranking do mês');
reset role;

-- ===== sugestões e erros =====
set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.ok(public.enviar_mensagem('sugestao', 'Podia ter modo de 6 letras', '{"versao":"1.6.4","senha":"x"}', '44444444-4444-4444-4444-444444444444') ->> 'ok' = 'true', 'sem conta envia sugestão');
select pg_temp.ok(public.enviar_mensagem('erro', 'veja em https://spam.example', '{}', '44444444-4444-4444-4444-444444444444') ->> 'erro' = 'link', 'link recusado');
select pg_temp.ok(public.enviar_mensagem('erro', 'compre em loja.com agora', '{}', '44444444-4444-4444-4444-444444444444') ->> 'erro' = 'link', 'domínio sem http recusado');
select pg_temp.ok(public.enviar_mensagem('erro', 'oi', '{}', '44444444-4444-4444-4444-444444444444') ->> 'erro' = 'curto', 'texto curto');
select pg_temp.ok(public.enviar_mensagem('elogio', 'Muito bom o jogo', '{}', '44444444-4444-4444-4444-444444444444') ->> 'erro' = 'tipo', 'tipo inválido');
select pg_temp.ok(public.enviar_mensagem('erro', repeat('a', 1001), '{}', '44444444-4444-4444-4444-444444444444') ->> 'erro' = 'longo', 'texto longo');
select pg_temp.ok(public.enviar_mensagem('outro', 'Mensagem sem aparelho', '{}', null) ->> 'erro' = 'sem_aparelho', 'precisa do código do aparelho');
select public.enviar_mensagem('outro', 'Mensagem ' || i, '{}', '44444444-4444-4444-4444-444444444444') from generate_series(2, 5) i;
select pg_temp.ok(public.enviar_mensagem('outro', 'Sexta mensagem', '{}', '44444444-4444-4444-4444-444444444444') ->> 'erro' = 'limite', '5 por dia');
do $$ begin
  perform public.admin_mensagens(false); raise exception 'anon leu as mensagens';
exception when insufficient_privilege then null; end $$;
reset role;
select pg_temp.ok((select tecnico from privado.mensagens order by id limit 1) = '{"versao":"1.6.4"}', 'só dados técnicos esperados');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.ok(public.enviar_mensagem('erro', 'A tela travou no fim', '{"tela":"390x844"}', '55555555-5555-5555-5555-555555555555') ->> 'ok' = 'true', 'com conta envia');
select pg_temp.ok(public.admin_mensagens(false) ->> 'erro' = 'sem_permissao', 'quem não é admin não lê');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok((public.admin_mensagens(false) ->> 'novas')::int = 6, 'admin vê as novas');
select pg_temp.ok((public.admin_mensagens(false) -> 'mensagens' -> 0 ->> 'codigo') is not null, 'mensagem com conta mostra o ID');
select pg_temp.ok((select (public.painel(7) ->> 'mensagens_novas')::int) = 6, 'painel conta as novas');
select set_config('t.msg', (public.admin_mensagens(false) -> 'mensagens' -> 0 ->> 'id'), false);
reset role;
select set_config('t.anon', (select id::text from privado.mensagens where visitante = '44444444-4444-4444-4444-444444444444' order by id limit 1), false);
set role authenticated;
select pg_temp.ok(public.admin_responder(current_setting('t.anon')::bigint, 'Boa ideia, vou pensar!') ->> 'ok' = 'true', 'admin responde');
select pg_temp.ok(public.admin_responder(current_setting('t.msg')::bigint, 'Já corrigi, obrigado') ->> 'ok' = 'true', 'admin responde quem tem conta');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.ok(public.admin_responder(current_setting('t.anon')::bigint, 'x') ->> 'erro' = 'sem_permissao', 'só admin responde');
select pg_temp.ok(jsonb_array_length(public.minhas_respostas(null)) = 1, 'com conta vê a resposta em outro aparelho');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(jsonb_array_length(public.minhas_respostas('99999999-9999-9999-9999-999999999999')) = 0, 'outra conta não vê');
reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.ok(jsonb_array_length(public.minhas_respostas('99999999-9999-9999-9999-999999999999')) = 0, 'outro aparelho não vê');
select pg_temp.ok(public.minhas_respostas('44444444-4444-4444-4444-444444444444') -> 0 ->> 'resposta' = 'Boa ideia, vou pensar!', 'aparelho vê a resposta');
select public.marcar_respostas_vistas('99999999-9999-9999-9999-999999999999', array[current_setting('t.anon')::bigint]);
select pg_temp.ok(jsonb_array_length(public.minhas_respostas('44444444-4444-4444-4444-444444444444')) = 1, 'outro aparelho não marca como vista');
select public.marcar_respostas_vistas('44444444-4444-4444-4444-444444444444', array[current_setting('t.anon')::bigint]);
select pg_temp.ok(jsonb_array_length(public.minhas_respostas('44444444-4444-4444-4444-444444444444')) = 0, 'vista não aparece de novo');
reset role; set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_mensagem(current_setting('t.msg')::bigint, 'resolvida') ->> 'ok' = 'true', 'marcar resolvida');
select pg_temp.ok(jsonb_array_length(public.admin_mensagens(true) -> 'mensagens') = 1, 'lista de resolvidas');
select pg_temp.ok(public.admin_mensagem(current_setting('t.msg')::bigint, 'apagar') ->> 'ok' = 'true', 'apagar');
select pg_temp.ok(public.admin_mensagem(current_setting('t.msg')::bigint, 'apagar') ->> 'erro' = 'nao_encontrada', 'apagar de novo');
reset role;

-- ===== torneios =====
update privado.jogadores set criado = criado - interval '30 days';   -- contas antigas (as novas ficam de fora)
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select set_config('t.tor', (public.admin_torneio_criar('Torneio de Teste', 'Duas palavras', now() - interval '1 minute', now() + interval '1 day', 2,
        (select (i ->> 'id')::int from jsonb_array_elements(public.admin_insignias()) i where i ->> 'n' = 'Apoiador')) ->> 'id'), false);
select pg_temp.ok(current_setting('t.tor') <> '', 'dono cria torneio');
select pg_temp.ok(public.admin_torneio_criar('X', null, now(), now() + interval '1 day', 2) ->> 'erro' = 'dados', 'nome curto recusado');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.ok(public.admin_torneio_criar('Torneio Falso', null, now(), now() + interval '1 day', 2) ->> 'erro' = 'sem_permissao', 'só o dono cria torneio');
reset role;
select pg_temp.ok((select count(*) from privado.torneio_palavras where torneio = current_setting('t.tor')::int) = 2, 'palavras sorteadas');
select set_config('t.a3', (select id::text from privado.jogadores where usuario = '00000000-0000-0000-0000-0000000000a3'), false);
select set_config('t.tp1', (privado.palavra_torneio(current_setting('t.tor')::int, current_setting('t.a3')::int, 1)).n, false);
select pg_temp.ok((select count(distinct (privado.palavra_torneio(current_setting('t.tor')::int, j, 1)).n) from generate_series(1, 40) j) = 2,
                  'cada jogador recebe as palavras numa ordem própria');
select pg_temp.ok((select count(distinct (privado.palavra_torneio(current_setting('t.tor')::int, 7, k)).n) from generate_series(1, 2) k) = 2,
                  'a ordem de um jogador passa por todas as palavras');
select set_config('t.terr', (select n from privado.palavras_validas where n <> current_setting('t.tp1') order by n limit 1), false);
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select pg_temp.ok(public.jogar_torneio(current_setting('t.tor')::int, 2, current_setting('t.terr')) ->> 'erro' = 'fora_de_ordem', 'palavras em ordem');
select pg_temp.ok(public.jogar_torneio(current_setting('t.tor')::int, 1, 'XXXXX') ->> 'erro' = 'palavra_invalida', 'palavra fora da lista');
select pg_temp.ok(public.jogar_torneio(current_setting('t.tor')::int, 1, current_setting('t.terr')) ->> 'fim' = 'false', 'palpite errado');
select pg_temp.ok(public.jogar_torneio(current_setting('t.tor')::int, 1, current_setting('t.tp1')) @> '{"fim": true, "ganhou": true, "pontos": 5}', 'acertou na 2ª: 5 pontos');
select pg_temp.ok(public.jogar_torneio(current_setting('t.tor')::int, 1, current_setting('t.tp1')) ->> 'erro' = 'partida_acabou', 'não joga de novo');
select pg_temp.ok(public.meu_torneio(current_setting('t.tor')::int) -> 0 ->> 'palavra' is not null, 'continua de onde parou');
select pg_temp.ok((select r.pontos from public.ranking_torneio(current_setting('t.tor')::int) r where r.eu) = 5, 'classificação');
select pg_temp.ok((select x -> 'eu' ->> 'pontos' from jsonb_array_elements(public.torneios()) x where (x ->> 'id')::int = current_setting('t.tor')::int) = '5', 'lista mostra os pontos');
reset role;
-- conta criada depois do torneio começar não participa
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000c1');
insert into auth.identities values ('00000000-0000-0000-0000-0000000000c1', 'google');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false), public.meu_perfil();
select pg_temp.ok(public.jogar_torneio(current_setting('t.tor')::int, 1, current_setting('t.terr')) ->> 'erro' = 'conta_nova', 'conta nova fica de fora do torneio');
select pg_temp.ok((select (x ->> 'conta_nova')::boolean from jsonb_array_elements(public.torneios()) x where (x ->> 'id')::int = current_setting('t.tor')::int), 'a lista avisa a conta nova');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
reset role;
update privado.torneios set inicio = now() - interval '2 days', fim = now() - interval '1 second' where id = current_setting('t.tor')::int;
set role authenticated;
select pg_temp.ok(public.jogar_torneio(current_setting('t.tor')::int, 2, current_setting('t.terr')) ->> 'erro' = 'encerrado', 'encerrado não aceita palpite');
select pg_temp.ok((select x ->> 'campeao' from jsonb_array_elements(public.torneios()) x where (x ->> 'id')::int = current_setting('t.tor')::int) is not null, 'campeão aparece');
select pg_temp.ok(public.meu_perfil() -> 'avisos' @> '[{"tipo": "premio"}]' and public.meu_perfil() -> 'insignias' @> '[{"n": "Apoiador"}]', 'campeão ganha a insígnia e o aviso');
reset role;

-- ===== chaveamento entre amigos =====
-- b1 cria; b2, b3 e b4 são amigos de b1; b5 não é.
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000b' || i)::uuid from generate_series(1, 5) i;
insert into auth.identities select ('00000000-0000-0000-0000-0000000000b' || i)::uuid, 'google' from generate_series(1, 5) i;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b' || i, false), public.meu_perfil() from generate_series(1, 5) i;
reset role;
insert into privado.amizades (a, b)
  select least(x.id, y.id), greatest(x.id, y.id) from privado.jogadores x, privado.jogadores y
   where x.usuario = '00000000-0000-0000-0000-0000000000b1' and y.usuario::text ~ '0000000000b[234]$';
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
select pg_temp.ok(public.criar_chave('X', 4) ->> 'erro' = 'dados', 'nome curto recusado na chave');
select pg_temp.ok(public.criar_chave('Amigos', 5) ->> 'erro' = 'dados', 'só chave de 4 ou 8');
select set_config('t.ch', public.criar_chave('Amigos da Letra', 4) ->> 'codigo', false);
select pg_temp.ok(current_setting('t.ch') ~ '^[A-Z2-9]{6}$', 'chave criada com código');
select pg_temp.ok(public.ver_chave(current_setting('t.ch')) -> 'eu' ->> 'situacao' = 'inscricao', 'esperando inscrições');
select pg_temp.ok(public.jogar_chave(current_setting('t.ch'), current_setting('t.erra')) ->> 'erro' = 'inscricao', 'não joga antes de lotar');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b5', false);
select pg_temp.ok(public.entrar_chave(current_setting('t.ch')) ->> 'erro' = 'nao_amigo', 'só amigos de quem criou entram');
select pg_temp.ok(public.ver_chave(current_setting('t.ch')) ->> 'erro' = 'nao_existe', 'quem não participa não vê a chave');
select pg_temp.ok(public.jogar_chave(current_setting('t.ch'), current_setting('t.erra')) ->> 'erro' = 'nao_existe', 'quem não participa não joga');
select pg_temp.ok(public.entrar_chave('ZZZZZZ') ->> 'erro' = 'nao_existe', 'código inexistente');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b' || i, false), public.entrar_chave(current_setting('t.ch')) from generate_series(2, 4) i;
select pg_temp.ok(public.ver_chave(current_setting('t.ch')) ->> 'comecou' is not null, 'lotou e começou');
select pg_temp.ok(jsonb_array_length(public.ver_chave(current_setting('t.ch')) -> 'mesas') = 3, '4 jogadores: 2 semifinais e a final');
select pg_temp.ok(public.sair_chave(current_setting('t.ch')) ->> 'erro' = 'ja_comecou', 'não sai depois de começar');
reset role;
select pg_temp.ok((select count(*) from privado.chave_palavras p join privado.chaves c on c.id = p.chave where c.codigo = current_setting('t.ch')) = 3, 'uma palavra por confronto');
-- quem está na semifinal 1 (sementes 1 e 2), a resposta da rodada 1 e uma palavra errada
select set_config('t.s1', (select j.usuario::text from privado.chave_jogadores cj join privado.jogadores j on j.id = cj.jogador join privado.chaves c on c.id = cj.chave where c.codigo = current_setting('t.ch') and cj.semente = 1), false);
select set_config('t.s2', (select j.usuario::text from privado.chave_jogadores cj join privado.jogadores j on j.id = cj.jogador join privado.chaves c on c.id = cj.chave where c.codigo = current_setting('t.ch') and cj.semente = 2), false);
select set_config('t.cr1', (select p.n from privado.chave_palavras p join privado.chaves c on c.id = p.chave where c.codigo = current_setting('t.ch') and p.rodada = 1 and p.mesa = 1), false);
select set_config('t.cerr', (select n from privado.palavras_validas where n <> current_setting('t.cr1') order by n limit 1), false);
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.s1'), false);
select pg_temp.ok(public.jogar_chave(current_setting('t.ch'), 'XXXXX') ->> 'erro' = 'palavra_invalida', 'chave: palavra fora da lista');
select pg_temp.ok(public.jogar_chave(current_setting('t.ch'), current_setting('t.cerr')) @> '{"fim": false, "rodada": 1}', 'chave: palpite errado');
select pg_temp.ok(public.jogar_chave(current_setting('t.ch'), current_setting('t.cr1')) @> '{"fim": true, "ganhou": true}', 'chave: acertou na 2ª');
select pg_temp.ok(public.ver_chave(current_setting('t.ch')) -> 'eu' ->> 'situacao' = 'aguardando', 'espera o adversário');
select pg_temp.ok(public.ver_chave(current_setting('t.ch')) -> 'mesas' -> 0 -> 'placar' = 'null', 'placar escondido até decidir');
select pg_temp.ok(public.jogar_chave(current_setting('t.ch'), current_setting('t.cr1')) ->> 'erro' = 'aguardando', 'não joga duas vezes');
select set_config('request.jwt.claim.sub', current_setting('t.s2'), false);
select public.jogar_chave(current_setting('t.ch'), current_setting('t.cerr')) from generate_series(1, 6);
select pg_temp.ok(public.ver_chave(current_setting('t.ch')) -> 'eu' ->> 'situacao' = 'eliminado', 'quem errou tudo sai');
select set_config('request.jwt.claim.sub', current_setting('t.s1'), false);
select pg_temp.ok(public.ver_chave(current_setting('t.ch')) -> 'mesas' -> 0 ->> 'v' is not null
              and public.ver_chave(current_setting('t.ch')) -> 'mesas' -> 0 -> 'placar' <> 'null', 'confronto decidido mostra o placar');
select pg_temp.ok(public.ver_chave(current_setting('t.ch')) -> 'eu' ->> 'situacao' = 'aguardando', 'na final, esperando a outra semifinal');
reset role;
-- a outra semifinal passa do prazo sem ninguém jogar: passa a menor semente
update privado.chaves set comecou = now() - interval '49 hours' where codigo = current_setting('t.ch');
update privado.chave_partidas set comecou = comecou - interval '49 hours', terminou = terminou - interval '49 hours';
set role authenticated;
select set_config('request.jwt.claim.sub', current_setting('t.s1'), false);
select pg_temp.ok(public.ver_chave(current_setting('t.ch')) -> 'eu' @> '{"situacao": "jogar", "rodada": 2}', 'prazo vencido: final liberada');
select pg_temp.ok(jsonb_array_length(public.minhas_chaves()) >= 1, 'lista minhas chaves');
reset role;
select pg_temp.ok((select count(*) from privado.chaves where codigo = current_setting('t.ch')) = 1, 'chave guardada');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
select set_config('t.ch2', public.criar_chave('Segunda chave', 8) ->> 'codigo', false);
select pg_temp.ok(public.sair_chave(current_setting('t.ch2')) ->> 'ok' = 'true', 'quem criou desiste antes de começar');
select pg_temp.ok(public.ver_chave(current_setting('t.ch2')) ->> 'erro' = 'nao_existe', 'chave apagada');
reset role;

-- ===== insígnia Beta tester =====
select pg_temp.ok((select visual from privado.insignias where nome = 'Beta tester') = 'prancheta', 'Beta tester libera a Prancheta');

-- ===== avisos para todos =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_anuncio_salvar('Oi', 'Texto do aviso', 'janela', now(), now() + interval '1 day') ->> 'erro' = 'dados', 'aviso: título curto recusado');
select pg_temp.ok(public.admin_anuncio_salvar('Torneio de Natal', 'Venha jogar', 'janela', now(), now() + interval '1 day', 'Abrir', 'link', 'javascript:alert(1)') ->> 'erro' = 'dados', 'aviso: só link https');
select pg_temp.ok(public.admin_anuncio_salvar('Torneio de Natal', 'Venha jogar', 'janela', now(), now() + interval '1 day', 'Abrir', 'link', 'https://x.com/"><script>') ->> 'erro' = 'dados', 'aviso: link com aspas recusado');
select pg_temp.ok(public.admin_anuncio_salvar('Torneio de Natal', 'Venha jogar', 'janela', now(), now() + interval '90 days') ->> 'erro' = 'longo_demais', 'aviso: no máximo 60 dias');
select pg_temp.ok(public.admin_anuncio_salvar('Torneio de Natal', 'Venha jogar', 'popup', now(), now() + interval '1 day') ->> 'erro' = 'dados', 'aviso: formato inválido');
select set_config('t.an1', public.admin_anuncio_salvar('Torneio de Natal', 'Venha jogar', 'janela', now() - interval '1 minute', now() + interval '1 day', 'Ver torneios', 'torneios') ->> 'id', false);
select set_config('t.an2', public.admin_anuncio_salvar('Manutenção', 'O ranking volta logo', 'faixa', now() + interval '1 day', now() + interval '2 days') ->> 'id', false);
select pg_temp.ok(current_setting('t.an1') <> '' and current_setting('t.an2') <> '', 'dono publica avisos');
select pg_temp.ok(jsonb_array_length(public.admin_anuncios()) >= 2, 'painel lista os avisos');
reset role;
select pg_temp.ok((select count(*) from privado.registro_equipe where acao = 'anuncio') >= 2, 'aviso fica no histórico da equipe');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.ok(public.admin_anuncio_salvar('Aviso falso', 'Texto', 'janela', now(), now() + interval '1 day') ->> 'erro' = 'sem_permissao', 'sem permissão não publica');
select pg_temp.ok(public.admin_anuncios() ->> 'erro' = 'sem_permissao', 'sem permissão não lista');
reset role;
set role anon;
select pg_temp.ok(jsonb_array_length(public.anuncios()) = 1 and public.anuncios() -> 0 ->> 'titulo' = 'Torneio de Natal', 'sem conta vê só o aviso no ar');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_anuncio_encerrar(current_setting('t.an1')::int) ->> 'ok' = 'true', 'tirar do ar');
select pg_temp.ok(jsonb_array_length(public.anuncios()) = 0, 'aviso encerrado some do jogo');

-- ===== enquetes nos avisos =====
select pg_temp.ok(public.admin_anuncio_salvar('Qual modo?', 'Escolha um', 'faixa', now(), now() + interval '1 day', null, null, null, array['A', 'B']) ->> 'erro' = 'enquete', 'enquete só em janela');
select pg_temp.ok(public.admin_anuncio_salvar('Qual modo?', 'Escolha um', 'janela', now(), now() + interval '1 day', null, null, null, array['Só uma']) ->> 'erro' = 'enquete', 'enquete precisa de 2 opções');
select pg_temp.ok(public.admin_anuncio_salvar('Qual modo?', 'Escolha um', 'janela', now(), now() + interval '1 day', null, null, null, array['Dupla', 'dupla']) ->> 'erro' = 'enquete', 'enquete sem opções repetidas');
select pg_temp.ok(public.admin_anuncio_salvar('Qual modo?', 'Escolha um', 'janela', now(), now() + interval '1 day', 'Abrir', 'torneios', null, array['A', 'B']) ->> 'erro' = 'enquete', 'enquete sem botão');
select set_config('t.enq', public.admin_anuncio_salvar('Qual modo novo?', 'Escolha o próximo', 'janela', now() - interval '1 minute', now() + interval '1 day', null, null, null, array['Dupla', ' Sêxtupla ', ''], false) ->> 'id', false);
select set_config('t.enqp', public.admin_anuncio_salvar('Cor preferida?', 'Vote', 'janela', now() - interval '1 minute', now() + interval '1 day', null, null, null, array['Verde', 'Azul'], true) ->> 'id', false);
select pg_temp.ok(current_setting('t.enq') <> '' and current_setting('t.enqp') <> '', 'dono publica enquetes');
reset role;
select pg_temp.ok((select opcoes from privado.anuncios where id = current_setting('t.enq')::int) = array['Dupla', 'Sêxtupla'], 'opções aparadas e vazias ignoradas');
select set_config('request.jwt.claim.sub', '', false);   -- sem conta de verdade
set role anon;
select pg_temp.ok((select x -> 'opcoes' from jsonb_array_elements(public.anuncios()) x where (x ->> 'id')::int = current_setting('t.enq')::int) = '["Dupla", "Sêxtupla"]', 'jogo recebe as opções');
select pg_temp.ok(public.votar(current_setting('t.enq')::int, 5, '00000000-0000-0000-0000-00000000aa01') ->> 'erro' = 'opcao', 'opção inexistente recusada');
select pg_temp.ok(public.votar(current_setting('t.enq')::int, 0, null) ->> 'erro' = 'sem_aparelho', 'voto precisa do aparelho');
select pg_temp.ok(public.votar(current_setting('t.enq')::int, 0, '00000000-0000-0000-0000-00000000aa01') ->> 'ok' = 'true', 'sem conta vota');
select pg_temp.ok(public.votar(current_setting('t.enq')::int, 0, '00000000-0000-0000-0000-00000000aa02') -> 'votos' = 'null', 'resultado escondido quando o aviso não mostra');
select pg_temp.ok(public.votar(current_setting('t.enq')::int, 1, '00000000-0000-0000-0000-00000000aa01') ->> 'ok' = 'true', 'votar de novo troca o voto');
select pg_temp.ok(public.votar(current_setting('t.enqp')::int, 1, '00000000-0000-0000-0000-00000000aa01') -> 'votos' = '[0, 1]', 'resultado aparece para quem votou');
select pg_temp.ok(public.votar(current_setting('t.an1')::int, 0, '00000000-0000-0000-0000-00000000aa01') ->> 'erro' = 'encerrada', 'aviso sem enquete não recebe voto');
reset role;
select pg_temp.ok((select count(*) from privado.enquete_votos where anuncio = current_setting('t.enq')::int) = 2, 'um voto por aparelho');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a3', false);
select pg_temp.ok(public.votar(current_setting('t.enq')::int, 1, '00000000-0000-0000-0000-00000000aa03') ->> 'ok' = 'true', 'com conta vota');
select pg_temp.ok(public.votar(current_setting('t.enq')::int, 0, '00000000-0000-0000-0000-00000000aa04') ->> 'ok' = 'true', 'mesma conta em outro aparelho');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok((select x -> 'votos' from jsonb_array_elements(public.admin_anuncios()) x where (x ->> 'id')::int = current_setting('t.enq')::int) = '[2, 1]', 'painel conta os votos (a mesma conta vale um)');
select pg_temp.ok(public.admin_anuncio_encerrar(current_setting('t.enq')::int) ->> 'ok' = 'true', 'encerrar enquete');
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.ok(public.votar(current_setting('t.enq')::int, 0, '00000000-0000-0000-0000-00000000aa05') ->> 'erro' = 'encerrada', 'enquete encerrada não recebe voto');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_anuncio_encerrar(current_setting('t.enqp')::int) ->> 'ok' = 'true', 'encerrar a outra enquete');
select pg_temp.ok(public.admin_anuncio_encerrar(current_setting('t.an2')::int) ->> 'ok' = 'true', 'cancelar o agendado');
select pg_temp.ok(not exists (select 1 from jsonb_array_elements(public.admin_anuncios()) x where (x ->> 'id')::int = current_setting('t.an2')::int), 'agendado cancelado é apagado');
reset role;

-- ===== painel: visão geral, sistema, histórico, aparências e torneios editáveis =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_visao() ? 'dias_restantes' and (public.admin_visao() ->> 'dono')::boolean, 'visão geral do dono');
select pg_temp.ok((public.admin_sistema() ->> 'banco_bytes')::bigint > 0 and jsonb_array_length(public.admin_sistema() -> 'tabelas') > 10, 'sistema: tamanho e tabelas');
select pg_temp.ok(public.admin_limpeza_agora() ->> 'ok' = 'true', 'limpeza pelo painel');
select pg_temp.ok(public.admin_sistema() ->> 'ultima_limpeza' is not null, 'guarda a hora da última limpeza');
select pg_temp.ok(public.admin_palavra_do_dia(0) ->> 'palavra' is not null and public.admin_palavra_do_dia(5) ->> 'erro' = 'dados', 'palavra do dia só de ontem a amanhã');
select pg_temp.ok((public.admin_historico() ->> 'total')::int > 0 and public.admin_historico('ver_palavra_do_dia') -> 'itens' -> 0 ->> 'acao' = 'ver_palavra_do_dia', 'histórico com filtro');
-- aparências
select set_config('t.cores', '{"bg":"#f0f4ff","ink":"#101828","mute":"#5b6478","line":"#d5dcef","surf":"#e7ecfa","key":"#dde4f6","ok":"#2e9a6e","mid":"#d4a32a","no":"#7d88a6","face":"#ffffff"}', false);
select pg_temp.ok(public.admin_aparencia_salvar('papel', 'Papel 2', null, current_setting('t.cores')::jsonb, current_setting('t.cores')::jsonb, '#123456') ->> 'erro' = 'nome_em_uso', 'não usa o id de uma embutida');
select pg_temp.ok(public.admin_aparencia_salvar('festa-junina', 'Junina', null, '{"bg":"red"}'::jsonb, current_setting('t.cores')::jsonb, '#123456') ->> 'erro' = 'dados', 'cores precisam ser #rrggbb');
select pg_temp.ok(public.admin_aparencia_salvar('festa-junina', 'Junina', 'Vermelho e verde', current_setting('t.cores')::jsonb, current_setting('t.cores')::jsonb, '#B22222') ->> 'ok' = 'true', 'cria aparência');
select pg_temp.ok(public.admin_insignia_salvar(null, 'Arraiá', '🎄', '#b22222', 'Foi ao arraiá', 'festa-junina') ->> 'ok' = 'true', 'insígnia libera aparência do painel');
select pg_temp.ok(public.admin_insignia_salvar(null, 'Fantasma', '👻', '#333333', null, 'nao-existe') ->> 'erro' = 'dados', 'aparência inexistente recusada');
reset role; set role anon;
select pg_temp.ok(public.aparencias() @> '[{"id": "festa-junina", "marca": "#b22222"}]', 'jogo recebe as aparências sem conta');
reset role; set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_aparencia_apagar('festa-junina') ->> 'ok' = 'true', 'apaga aparência');
reset role;
select pg_temp.ok((select visual from privado.insignias where nome = 'Arraiá') is null, 'insígnia perde a aparência apagada');
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
select pg_temp.ok(public.admin_aparencia_salvar('xyz', 'Xyz', null, current_setting('t.cores')::jsonb, current_setting('t.cores')::jsonb, '#123456') ->> 'erro' = 'sem_permissao', 'só o dono cria aparência');
select pg_temp.ok(public.admin_sistema() ->> 'erro' = 'sem_permissao', 'só o dono vê o sistema');
-- lançamento: a sequência do beta não passa do dia do lançamento (finge que hoje é o lançamento)
reset role;
create or replace function privado.hoje() returns int language sql stable set search_path = '' as $$ select privado.dia_lancamento() $$;
select pg_temp.ok(privado.sequencia_viva(5::smallint, (privado.dia_lancamento() - 1)::smallint) = 0, 'no lançamento, a sequência do beta zera');
select pg_temp.ok(privado.sequencia_viva(5::smallint, privado.dia_lancamento()::smallint) = 5, 'a do lançamento vale');
create or replace function privado.hoje() returns int language sql stable set search_path = '' as $$
  select ((now() at time zone 'America/Sao_Paulo')::date - date '2026-12-08')::int $$;
select pg_temp.ok(privado.dia_lancamento() = 24 and privado.sequencia_viva(5::smallint, privado.hoje()::smallint) = 5, 'antes do lançamento nada muda (01/01/2027 é o dia 24)');
set role authenticated;
-- ===== vários dias seguidos: a semana e o mês somam todos, a sequência acompanha =====
-- privado.hoje() é trocado a cada "dia" (e cada jogada num comando separado: função STABLE logo
-- depois de uma escrita no mesmo comando enxerga a foto antiga). Jogador novo, sem amigos.
reset role;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d1');
insert into auth.identities values ('00000000-0000-0000-0000-0000000000d1', 'google');
create or replace function pg_temp.fingir_dia(d int) returns void language plpgsql as $f$
begin
  execute format('create or replace function privado.hoje() returns int language sql stable set search_path = '''' as $h$ select %s $h$', d);
end $f$;
-- respostas de cada dia lidas antes (quem joga não enxerga o esquema privado)
create temp table respostas as
  select d, p.n as resp, (select v.n from privado.palavras_validas v where v.n <> p.n order by v.n limit 1) as erra
    from generate_series(11, 26) d, lateral privado.palavra(d) p;
grant select on respostas to authenticated;
-- vence com n tentativas no dia d (n - 1 erros e o acerto)
create or replace function pg_temp.vencer(d int, n int) returns jsonb language plpgsql as $f$
declare
  r record;
begin
  select * into r from pg_temp.respostas where respostas.d = vencer.d;
  for i in 1 .. n - 1 loop perform public.jogar_dia(r.erra); end loop;
  return public.jogar_dia(r.resp);
end $f$;
-- beta: dias 11, 12 e 13, vencendo na 2ª, 3ª e 4ª (5 + 4 + 3 = 12 pontos)
select pg_temp.fingir_dia(11);
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
select pg_temp.ok((pg_temp.vencer(11, 2) ->> 'sequencia')::int = 1, 'dia 1 da sequência');
reset role; select pg_temp.fingir_dia(12); set role authenticated;
select pg_temp.ok((pg_temp.vencer(12, 3) ->> 'sequencia')::int = 2, 'dia 2 da sequência');
reset role; select pg_temp.fingir_dia(13); set role authenticated;
select pg_temp.ok((pg_temp.vencer(13, 4) ->> 'sequencia')::int = 3, 'dia 3 da sequência');
select pg_temp.ok((select pontos from public.ranking_da_semana() where eu) = 12
                  and (select dias from public.ranking_da_semana() where eu) = 3, 'semana soma os 3 dias (5 + 4 + 3)');
select pg_temp.ok((select pontos from public.ranking_do_mes() where eu) = 12
                  and (select dias from public.ranking_do_mes() where eu) = 3, 'mês soma os 3 dias');
select pg_temp.ok((public.meu_perfil() ->> 'sequencia')::int = 3 and (public.meu_perfil() ->> 'melhor')::int = 3, 'perfil com sequência 3');
select pg_temp.ok((select sequencia from public.ranking_de_sequencias() where eu) = 3, 'ranking de sequências com 3');
select pg_temp.ok((select sequencia from public.ranking_do_dia() where eu) = 3, 'ranking do dia mostra a sequência 3');
-- no dia seguinte, sem jogar ainda: a sequência continua valendo e a semana ainda soma tudo
reset role; select pg_temp.fingir_dia(14); set role authenticated;
select pg_temp.ok((public.meu_perfil() ->> 'sequencia')::int = 3, 'sequência vale até o fim do dia seguinte');
select pg_temp.ok((select pontos from public.ranking_da_semana() where eu) = 12, 'semana ainda com 12');
-- pulou um dia: a sequência zera, mas os pontos da semana ficam
reset role; select pg_temp.fingir_dia(15); set role authenticated;
select pg_temp.ok((public.meu_perfil() ->> 'sequencia')::int = 0, 'pulou um dia: sequência zera');
select pg_temp.ok((select pontos from public.ranking_da_semana() where eu) = 12, 'pontos da semana não somem por pular um dia');
-- a semana é dos últimos 7 dias: no dia 18 o dia 11 já saiu (sobram 4 + 3)
reset role; select pg_temp.fingir_dia(18); set role authenticated;
select pg_temp.ok((select pontos from public.ranking_da_semana() where eu) = 7, 'semana: só os últimos 7 dias');
-- lançamento (dia 24 = 01/01/2027): o beta sai da semana e do mês, e a sequência recomeça
reset role; select pg_temp.fingir_dia(23); set role authenticated;
select pg_temp.ok((pg_temp.vencer(23, 1) ->> 'sequencia')::int = 1, 'véspera do lançamento');
reset role; select pg_temp.fingir_dia(24); set role authenticated;
select pg_temp.ok((public.meu_perfil() ->> 'sequencia')::int = 0, 'no lançamento, a sequência do beta não vale');
select pg_temp.ok((pg_temp.vencer(24, 2) ->> 'sequencia')::int = 1, 'lançamento: sequência recomeça em 1');
reset role; select pg_temp.fingir_dia(25); set role authenticated;
select pg_temp.ok((pg_temp.vencer(25, 3) ->> 'sequencia')::int = 2, 'dia seguinte ao lançamento: 2');
reset role; select pg_temp.fingir_dia(26); set role authenticated;
select pg_temp.ok((pg_temp.vencer(26, 6) ->> 'sequencia')::int = 3, 'acertar na última tentativa também conta');
select pg_temp.ok((select pontos from public.ranking_da_semana() where eu) = 5 + 4 + 1
                  and (select dias from public.ranking_da_semana() where eu) = 3, 'semana depois do lançamento: sem o dia 23 do beta');
select pg_temp.ok((select pontos from public.ranking_do_mes() where eu) = 5 + 4 + 1, 'janeiro começa no lançamento');
select pg_temp.ok((select sequencia from public.ranking_de_sequencias() where eu) = 3, 'sequência 3 depois do lançamento');
-- quem jogou sem conta e entrou depois: o tempo conta desde que começou no aparelho, nunca no futuro
reset role;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000d2');
insert into auth.identities values ('00000000-0000-0000-0000-0000000000d2', 'google');
create or replace function privado.hoje() returns int language sql stable set search_path = '' as $h$
  select ((now() at time zone 'America/Sao_Paulo')::date - date '2026-12-08')::int $h$;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d2', false);
select public.jogar_dia(current_setting('t.erra'), greatest(now() - interval '10 minutes',
  ((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo'));
select pg_temp.ok(abs((public.jogar_dia(current_setting('t.resp')) ->> 'segundos')::int
                      - least(600, extract(epoch from now() - (((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo'))::int)) <= 2,
                  'partida enviada depois conta o tempo desde o começo no aparelho');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
select pg_temp.ok((public.jogar_dia(current_setting('t.resp'), now() + interval '1 hour') ->> 'segundos')::int = 0, 'começo no futuro não vale');
reset role;
set role authenticated;
-- erros do jogo: sem conta registra; iguais juntam; só o dono vê e resolve
reset role; set role anon;
select public.registrar_erro('TypeError: x is null', 'js/tela.js:10:5', '1.46.0', 'Android · Chrome');
select public.registrar_erro('TypeError: x is null', 'js/tela.js:10:7', '1.46.0', 'iPhone · Safari');
select public.registrar_erro('TypeError: x is null', 'js/tela.js:11:2', 'bobagem<script>', 'Android · Chrome');
select public.registrar_erro('', 'js/a.js:1:1', '1.46.0', 'Android');
reset role;
select pg_temp.ok((select count(*) from privado.erros_jogo) = 2 and (select vezes from privado.erros_jogo where versao = '1.46.0') = 2
                  and (select versao from privado.erros_jogo where versao <> '1.46.0') = 'desconhecida', 'erros iguais juntam por versão; versão estranha vira desconhecida');
select pg_temp.ok((select aparelhos from privado.erros_jogo where versao = '1.46.0') = '{"Android · Chrome": 1, "iPhone · Safari": 1}'::jsonb, 'conta por aparelho');
set role authenticated;
select pg_temp.ok(public.admin_erros() ->> 'erro' = 'sem_permissao' and public.admin_erro('x', 'resolver') ->> 'erro' = 'sem_permissao', 'só o dono vê os erros');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(jsonb_array_length(public.admin_erros() -> 'itens') = 1 and (public.admin_erros() -> 'itens' -> 0 ->> 'vezes')::int = 3
                  and (public.admin_erros() ->> 'novos')::int = 1 and (public.admin_visao() ->> 'erros_novos')::int = 1, 'painel junta as versões e conta os novos');
select pg_temp.ok(public.admin_erro(public.admin_erros() -> 'itens' -> 0 ->> 'assinatura', 'resolver') ->> 'ok' = 'true', 'marca como resolvido');
select pg_temp.ok((public.admin_erros() ->> 'novos')::int = 0 and (public.admin_erros() -> 'itens' -> 0 ->> 'resolvido')::boolean, 'resolvido sai dos novos');
select pg_temp.ok((public.admin_erro('', 'apagar_resolvidos') ->> 'apagados')::int = 2, 'apaga os resolvidos');
select pg_temp.ok(jsonb_array_length(public.admin_erros() -> 'itens') = 0, 'lista vazia depois de apagar');
select pg_temp.ok((public.admin_sistema() ->> 'usuarios_mes') is not null and (public.admin_sistema() ->> 'visitas_mes') is not null, 'sistema mostra uso para os limites grátis');
-- torneio com palavras escolhidas, edição e encerramento
reset role;
select set_config('t.pv', (select string_agg(n, ',') from (select n from privado.palavras_validas order by n limit 2) x), false);
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_torneio_salvar(null, 'Escolhido', null, now() + interval '1 hour', now() + interval '1 day', 3, null, array['XXXXX']) ->> 'erro' = 'palavra', 'palavra fora da lista recusada');
select pg_temp.ok(public.admin_torneio_salvar(null, 'Escolhido', null, now() + interval '1 hour', now() + interval '1 day', 3, null, array[split_part(current_setting('t.pv'), ',', 1), split_part(current_setting('t.pv'), ',', 1)]) ->> 'erro' = 'repetida', 'palavra repetida recusada');
select set_config('t.te', public.admin_torneio_salvar(null, 'Escolhido', null, now() + interval '1 hour', now() + interval '1 day', 3, null,
  string_to_array(lower(current_setting('t.pv')), ','), false) ->> 'id', false);
select pg_temp.ok(jsonb_array_length(public.admin_torneio_palavras(current_setting('t.te')::int)) = 2, 'torneio com as 2 palavras escolhidas');
select pg_temp.ok(public.admin_torneio_salvar(current_setting('t.te')::int, 'Escolhido 2', 'agora com descrição', now() + interval '2 hours', now() + interval '2 days', 4) ->> 'ok' = 'true', 'edita antes de começar (sorteia 4)');
select pg_temp.ok(jsonb_array_length(public.admin_torneio_palavras(current_setting('t.te')::int)) = 4, 'virou sorteio de 4 palavras');
reset role;
update privado.torneios set inicio = now() - interval '1 minute' where id = current_setting('t.te')::int;
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.admin_torneio_salvar(current_setting('t.te')::int, 'Escolhido 3', null, now() - interval '1 minute', now() + interval '3 days', 2) ->> 'erro' = 'ja_comecou', 'depois de começar não muda as palavras');
select pg_temp.ok(public.admin_torneio_encerrar(current_setting('t.te')::int) ->> 'ok' = 'true', 'encerrar agora');
select pg_temp.ok(jsonb_typeof(public.admin_torneio_resultado(current_setting('t.te')::int)) = 'array', 'resultado completo');
reset role;

-- ===== apagar conta =====
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
select pg_temp.ok(public.apagar_minha_conta() ->> 'ok' = 'true', 'apagar conta');
reset role;
select pg_temp.ok(not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000a1')
              and not exists (select 1 from privado.partidas_dia p left join privado.jogadores j on j.id = p.jogador where j.id is null), 'conta e partidas apagadas');
-- ===== auditoria de segurança (vale para qualquer função ou tabela nova) =====
-- 1) toda tabela do esquema privado tem RLS ligado
select pg_temp.ok(not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                               where n.nspname = 'privado' and c.relkind = 'r' and not c.relrowsecurity),
                  'segurança: RLS em todas as tabelas do privado');
-- 2) anon e authenticated não enxergam o esquema privado
select pg_temp.ok(not has_schema_privilege('anon', 'privado', 'usage') and not has_schema_privilege('authenticated', 'privado', 'usage'),
                  'segurança: esquema privado fechado');
-- 3) toda função SECURITY DEFINER (privado e public) fixa o search_path
select pg_temp.ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                               where n.nspname in ('privado', 'public') and p.prosecdef
                                 and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
                  'segurança: search_path fixo em todas as funções privilegiadas');
-- 4) nenhuma função interna pode ser chamada de fora
select pg_temp.ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                               where n.nspname = 'privado'
                                 and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))),
                  'segurança: funções internas fechadas');
-- 5) sem conta (anon) só chama as funções públicas da lista; nada de painel, torneio, chave ou conta
select pg_temp.ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                               where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
                                 and p.proname not in ('conferir_dia', 'registrar_visita', 'ranking_do_dia', 'ranking_da_semana', 'ranking_do_mes',
                                   'ranking_de_sequencias', 'enviar_mensagem', 'minhas_respostas', 'marcar_respostas_vistas', 'cartao', 'cartao_codigo',
                                   'torneios', 'ranking_torneio', 'anuncios', 'aparencias', 'votar', 'preco_apoio', 'registrar_erro', 'promo_evento')
                                 and p.prolang <> (select oid from pg_language where lanname = 'c')),
                  'segurança: anon só chama o que é público');
-- 6) nenhuma tabela ou visão do public fica aberta para anon/authenticated
select pg_temp.ok(not exists (select 1 from information_schema.role_table_grants g
                               where g.table_schema in ('public', 'privado') and g.grantee in ('anon', 'authenticated')),
                  'segurança: nenhuma tabela exposta');

select privado.limpeza();
\o
\echo 'Todos os testes do servidor passaram.'
