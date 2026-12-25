-- LETRADA — estrutura do servidor, PARTE 2 DE 3.
-- Gerado de estrutura.sql por ferramentas/divide_estrutura.py. Rode as partes EM ORDEM
-- (cada uma numa query nova do SQL Editor). Pode rodar de novo: nada é apagado.

/* ---------------------------------------------------------------------
   MODERAÇÃO PELO PAINEL (só para quem está em privado.admins)
   --------------------------------------------------------------------- */

-- Apelido fofo é o que o próprio jogo dá; esses não passam pelo filtro de novo.
create or replace function privado.e_fofo(nome text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(nome, '') like 'Sr(a) %'
$$;

-- Troca por apelido fofo todo mundo cujo apelido atual tem termo proibido
-- (usado depois de proibir um termo novo). Devolve quantos foram trocados.
create or replace function privado.aplicar_filtro() returns int
language plpgsql set search_path = '' as $$
declare
  j record;
  n int := 0;
  v text;
begin
  for j in select id, nome from privado.jogadores
            where nome is not null and not privado.e_fofo(nome) and privado.apelido_proibido(nome) loop
    v := privado.renomear(j.id);
    insert into privado.moderacao (jogador, tentou, ficou, motivo) values (j.id, j.nome, v, 'termo novo');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Últimas ações da equipe (de um jogador, ou de todos quando p_alvo é vazio).
create or replace function privado.historico(p_alvo int) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.quando desc), '[]') from (
    select r.quando, r.acao, r.detalhe, r.motivo,
           coalesce(a.nome, 'Jogador ' || a.id) as autor, coalesce(t.nome, 'Jogador ' || t.id) as alvo, t.codigo
      from privado.registro_equipe r
      left join privado.jogadores a on a.id = r.autor
      left join privado.jogadores t on t.id = r.alvo
     where p_alvo is null or r.alvo = p_alvo
     order by r.quando desc limit case when p_alvo is null then 50 else 20 end) x
$$;

-- Guarda a ação no histórico e, se for penalidade, avisa o jogador com o motivo.
create or replace function privado.registrar(p_alvo int, p_acao text, p_detalhe text, p_motivo text, p_aviso text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into privado.registro_equipe (autor, alvo, acao, detalhe, motivo)
  values (privado.autor(), p_alvo, p_acao, p_detalhe, nullif(btrim(coalesce(p_motivo, '')), ''));
  if p_aviso is not null and p_alvo is not null then
    insert into privado.avisos (jogador, texto) values (p_alvo, p_aviso || ' Motivo: ' || btrim(p_motivo));
  end if;
end $$;

-- Tudo o que o painel mostra na aba de moderação.
create or replace function public.admin_moderacao() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.pode('apelidos') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'denuncias', (select coalesce(jsonb_agg(d), '[]') from (
        select r.jogador, r.apelido_atual, r.apelido_denunciado, r.denuncias, r.ultima, j.bloqueado, j.codigo
          from privado.denuncias_resumo r join privado.jogadores j on j.id = r.jogador
         order by r.denuncias desc, r.ultima desc limit 100) d),
    'recentes', (select coalesce(jsonb_agg(m), '[]') from (
        select m.jogador, m.tentou, m.ficou, m.motivo, m.criado from privado.moderacao m
         order by m.criado desc limit 50) m),
    'termos', (select coalesce(jsonb_agg(t order by t.termo), '[]') from privado.termos_bloqueados t),
    'bloqueados', (select coalesce(jsonb_agg(b), '[]') from (
        select j.id as jogador, j.nome from privado.jogadores j where j.bloqueado order by j.id) b),
    'historico', privado.historico(null)
  );
end $$;

-- Ação sobre um jogador (denunciado ou achado pelo ID). As que resolvem denúncias apagam as denúncias dele.
--   renomear: troca o apelido por um fofo                                    (penalidade)
--   proibir: troca por um fofo E proíbe o termo dado (ou o apelido inteiro)   (penalidade)
--   bloquear: troca por um fofo e impede de escolher apelido                  (penalidade)
--   desbloquear, liberar_troca, ignorar                                        (motivo opcional)
-- Penalidade exige motivo e avisa o jogador. Quem é da equipe só o dono mexe.
drop function if exists public.admin_acao(int, text, text, boolean);
create or replace function public.admin_acao(jogador int, acao text, termo text default null, inteira boolean default false, motivo text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_antes text;
  v_novo text;
  v_termo text;
  v_outros int := 0;
  v_pena boolean := acao in ('renomear', 'proibir', 'bloquear');
begin
  if not privado.pode('apelidos') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if acao not in ('renomear', 'proibir', 'bloquear', 'desbloquear', 'ignorar', 'liberar_troca') then
    return jsonb_build_object('erro', 'acao_invalida');
  end if;
  if v_pena and not privado.motivo_ok(motivo) then return jsonb_build_object('erro', 'motivo'); end if;
  select j.nome into v_antes from privado.jogadores j where j.id = admin_acao.jogador;
  if not found then return jsonb_build_object('erro', 'jogador_nao_existe'); end if;
  if privado.e_equipe(admin_acao.jogador) and not privado.sou_admin() then return jsonb_build_object('erro', 'equipe'); end if;

  if acao = 'proibir' then
    v_termo := privado.comparavel(coalesce(nullif(btrim(termo), ''), v_antes));
    v_termo := regexp_replace(v_termo, '[^a-z]', '', 'g');
    if char_length(v_termo) < 2 then return jsonb_build_object('erro', 'termo_curto'); end if;
    insert into privado.termos_bloqueados (termo, inteira) values (v_termo, coalesce(admin_acao.inteira, false))
      on conflict on constraint termos_bloqueados_pkey do update set inteira = excluded.inteira;
  end if;

  if v_pena then
    v_novo := privado.renomear(admin_acao.jogador);
    insert into privado.moderacao (jogador, tentou, ficou, motivo) values (admin_acao.jogador, coalesce(v_antes, ''), v_novo, 'equipe: ' || acao);
  end if;
  if acao = 'bloquear' then update privado.jogadores set bloqueado = true where id = admin_acao.jogador; end if;
  if acao = 'desbloquear' then update privado.jogadores set bloqueado = false where id = admin_acao.jogador; end if;
  if acao = 'liberar_troca' then update privado.jogadores set troca_em = null, correcao_ate = null where id = admin_acao.jogador; end if;
  if acao = 'proibir' then v_outros := privado.aplicar_filtro(); end if;
  if acao not in ('desbloquear', 'liberar_troca') then delete from privado.denuncias d where d.alvo = admin_acao.jogador; end if;

  perform privado.registrar(admin_acao.jogador, acao,
    case when v_pena then coalesce(v_antes, '') || ' → ' || v_novo || coalesce(' (termo: ' || v_termo || ')', '') end,
    motivo,
    case acao when 'bloquear' then 'Seu apelido foi trocado pela moderação e você não pode mais escolher um apelido.'
              when 'renomear' then 'Seu apelido foi trocado pela moderação.'
              when 'proibir' then 'Seu apelido foi trocado pela moderação.' end);
  return jsonb_build_object('ok', true, 'nome', coalesce(v_novo, v_antes), 'termo', v_termo, 'outros_trocados', v_outros);
end $$;

-- Procura um jogador pelo ID público (com ou sem #), para o painel.
create or replace function public.admin_buscar(codigo text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v text := upper(regexp_replace(coalesce(codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  r jsonb;
begin
  if not (privado.pode('apelidos') or privado.pode('insignias')) then return jsonb_build_object('erro', 'sem_permissao'); end if;
  select jsonb_build_object('jogador', j.id, 'codigo', j.codigo, 'nome', j.nome, 'bloqueado', j.bloqueado,
                            'criado', j.criado, 'jogos', j.jogos, 'vitorias', j.vitorias, 'sequencia', j.sequencia,
                            'troca_em', case when j.troca_em > now() then j.troca_em end,
                            'denuncias', (select count(distinct d.denunciante) from privado.denuncias d where d.alvo = j.id),
                            'cargo', (select c.nome from privado.cargos c where c.id = privado.cargo_de(j.usuario, j.cargo)),
                            'equipe', privado.e_equipe(j.id),
                            'insignias', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'n', i.nome, 'i', i.icone, 'c', i.cor) order by i.id), '[]')
                                            from privado.jogador_insignias ji join privado.insignias i on i.id = ji.insignia where ji.jogador = j.id),
                            'historico', privado.historico(j.id))
    into r from privado.jogadores j where j.codigo = v;
  return coalesce(r, jsonb_build_object('erro', 'nao_encontrado'));
end $$;

-- Proíbe um termo direto (sem denúncia) e troca quem já usa (precisa de motivo).
-- Ou tira um termo da lista (motivo opcional).
drop function if exists public.admin_termo(text, boolean, boolean);
create or replace function public.admin_termo(termo text, inteira boolean default false, remover boolean default false, motivo text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_termo text := regexp_replace(privado.comparavel(btrim(coalesce(termo, ''))), '[^a-z]', '', 'g');
  v_outros int;
begin
  if not privado.pode('apelidos') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if char_length(v_termo) < 2 then return jsonb_build_object('erro', 'termo_curto'); end if;
  if remover then
    delete from privado.termos_bloqueados t where t.termo = v_termo;
    perform privado.registrar(null, 'liberar_termo', v_termo, motivo);
    return jsonb_build_object('ok', true, 'termo', v_termo);
  end if;
  if not privado.motivo_ok(motivo) then return jsonb_build_object('erro', 'motivo'); end if;
  insert into privado.termos_bloqueados (termo, inteira) values (v_termo, coalesce(admin_termo.inteira, false))
    on conflict on constraint termos_bloqueados_pkey do update set inteira = excluded.inteira;
  v_outros := privado.aplicar_filtro();
  perform privado.registrar(null, 'proibir_termo', v_termo || case when v_outros > 0 then ' (' || v_outros || ' apelidos trocados)' else '' end, motivo);
  return jsonb_build_object('ok', true, 'termo', v_termo, 'outros_trocados', v_outros);
end $$;

/* ---------------------------------------------------------------------
   EQUIPE PELO PAINEL: cargos, membros e insígnias
   Cargos, membros e criação de insígnias: só o dono.
   Dar e tirar insígnias de jogadores: quem tem a permissão "insignias".
   --------------------------------------------------------------------- */

-- O que o painel deve mostrar para quem entrou.
create or replace function public.meu_acesso() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'dono', privado.sou_admin(),
    'permissoes', (select coalesce(jsonb_agg(p), '[]') from unnest(array['apelidos', 'insignias', 'mensagens', 'numeros', 'anuncios']) p
                    where privado.pode(p)))
$$;

-- Aba Equipe: cargos, quem tem cada um e as insígnias.
create or replace function public.admin_equipe() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'cargos', (select coalesce(jsonb_agg(x order by x.dono desc, x.id), '[]') from (
        select c.id, c.nome, c.permissoes, c.dono, c.insignia,
               (select count(*) from privado.jogadores j where j.cargo = c.id) as membros
          from privado.cargos c) x),
    'membros', (select coalesce(jsonb_agg(x order by x.cargo, x.nome), '[]') from (
        select j.codigo, coalesce(j.nome, 'Jogador ' || j.id) as nome, c.nome as cargo, c.id as cargo_id
          from privado.jogadores j join privado.cargos c on c.id = j.cargo) x),
    'insignias', (select coalesce(jsonb_agg(x order by x.id), '[]') from (
        select i.id, i.nome, i.icone, i.cor, i.descricao, i.visual, i.entrega_de, i.entrega_ate,
               (select count(*) from privado.jogador_insignias ji where ji.insignia = i.id) as jogadores,
               (select c.nome from privado.cargos c where c.insignia = i.id limit 1) as do_cargo
          from privado.insignias i) x)
  );
end $$;

-- Cria, edita ou apaga um cargo. O cargo do dono não se apaga e mantém todas as permissões.
create or replace function public.admin_cargo(acao text, id int default null, nome text default null,
                                              permissoes text[] default null, insignia int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_perm text[] := array(select distinct p from unnest(coalesce(admin_cargo.permissoes, '{}')) p
                          where p in ('apelidos', 'insignias', 'mensagens', 'numeros', 'anuncios'));
  v_nome text := btrim(coalesce(admin_cargo.nome, ''));
  v_id int;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if acao in ('criar', 'editar') and char_length(v_nome) not between 2 and 24 then return jsonb_build_object('erro', 'nome'); end if;
  if acao = 'criar' then
    insert into privado.cargos (nome, permissoes, insignia) values (v_nome, v_perm, admin_cargo.insignia)
      on conflict do nothing returning cargos.id into v_id;
    if v_id is null then return jsonb_build_object('erro', 'nome_em_uso'); end if;
  elsif acao = 'editar' then
    update privado.cargos c set nome = v_nome, insignia = admin_cargo.insignia,
           permissoes = case when c.dono then c.permissoes else v_perm end
     where c.id = admin_cargo.id returning c.id into v_id;
    if v_id is null then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  elsif acao = 'apagar' then
    if exists (select 1 from privado.cargos c where c.id = admin_cargo.id and c.dono) then return jsonb_build_object('erro', 'cargo_do_dono'); end if;
    delete from privado.cargos c where c.id = admin_cargo.id returning c.id into v_id;   -- quem tinha fica sem cargo
    if v_id is null then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  else
    return jsonb_build_object('erro', 'acao_invalida');
  end if;
  perform privado.registrar(null, 'cargo_' || acao, v_nome, null);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- Dá um cargo a alguém pelo ID público (cargo vazio = tira da equipe). Tirar da equipe pede motivo e avisa.
create or replace function public.admin_membro(codigo text, cargo int, motivo text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int := privado.por_codigo(codigo);
  v_antes text;
  v_novo text;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if v_jogador is null then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  -- o cargo de dono não sai nem entra por aqui (evita o dono se rebaixar sem querer)
  if exists (select 1 from privado.jogadores j left join privado.cargos c on c.id = j.cargo
              where j.id = v_jogador and (c.dono or exists (select 1 from privado.admins a where a.usuario = j.usuario)))
  then
    return jsonb_build_object('erro', 'dono');
  end if;
  if admin_membro.cargo is not null then
    select c.nome into v_novo from privado.cargos c where c.id = admin_membro.cargo and not c.dono;
    if v_novo is null then return jsonb_build_object('erro', 'cargo_invalido'); end if;
  end if;
  select c.nome into v_antes from privado.jogadores j join privado.cargos c on c.id = j.cargo where j.id = v_jogador;
  if v_antes is not null and admin_membro.cargo is null and not privado.motivo_ok(motivo) then
    return jsonb_build_object('erro', 'motivo');
  end if;
  update privado.jogadores set cargo = admin_membro.cargo where id = v_jogador;
  if admin_membro.cargo is not null then
    insert into privado.avisos (jogador, texto, tipo)
    select v_jogador, 'Você entrou para a equipe do Letrada como ' || c.nome || coalesce(' ' || i.icone, '')
           || '. O painel da equipe fica em Configurações → Geral.', 'premio'
      from privado.cargos c left join privado.insignias i on i.id = c.insignia where c.id = admin_membro.cargo;
  end if;
  perform privado.registrar(v_jogador, case when admin_membro.cargo is null then 'tirar_cargo' else 'dar_cargo' end,
    coalesce(v_novo, v_antes), motivo,
    case when admin_membro.cargo is null and v_antes is not null then 'Você saiu da equipe (' || v_antes || ').' end);
  return jsonb_build_object('ok', true);
end $$;

-- Cria (id vazio) ou edita uma insígnia: nome, emoji, cor, descrição (cartão do
-- jogador) e a aparência exclusiva que ela libera (dourado, aurora, equipe ou nenhuma).
drop function if exists public.admin_insignia_salvar(int, text, text, text, text, text);
-- entrega_de/entrega_ate: entrega automática a quem terminar a Palavra do dia nessas datas (até 31 dias)
create or replace function public.admin_insignia_salvar(id int, nome text, icone text, cor text,
                                                        descricao text default null, visual text default null,
                                                        entrega_de date default null, entrega_ate date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id int;
  v_desc text := nullif(btrim(coalesce(descricao, '')), '');
  v_visual text := nullif(visual, '');
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if char_length(btrim(coalesce(nome, ''))) not between 2 and 24 or char_length(btrim(coalesce(icone, ''))) not between 1 and 8
     or coalesce(cor, '') !~ '^#[0-9a-fA-F]{6}$' or char_length(coalesce(v_desc, '')) > 120
     or (v_visual is not null and not (v_visual = any (privado.aparencias_embutidas())
                                       or exists (select 1 from privado.aparencias a where a.id = v_visual))) then
    return jsonb_build_object('erro', 'dados');
  end if;
  if (entrega_de is null) <> (entrega_ate is null)
     or (entrega_ate is not null and entrega_ate not between entrega_de and entrega_de + 31) then
    return jsonb_build_object('erro', 'datas');
  end if;
  if admin_insignia_salvar.id is null then
    insert into privado.insignias (nome, icone, cor, descricao, visual, entrega_de, entrega_ate)
      values (btrim(nome), btrim(icone), lower(cor), v_desc, v_visual, admin_insignia_salvar.entrega_de, admin_insignia_salvar.entrega_ate)
      on conflict do nothing returning insignias.id into v_id;
    if v_id is null then return jsonb_build_object('erro', 'nome_em_uso'); end if;
    perform privado.registrar(null, 'criar_insignia', btrim(icone) || ' ' || btrim(nome), null);
  else
    begin
      update privado.insignias i set nome = btrim(admin_insignia_salvar.nome), icone = btrim(admin_insignia_salvar.icone),
             cor = lower(admin_insignia_salvar.cor), descricao = v_desc, visual = v_visual,
             entrega_de = admin_insignia_salvar.entrega_de, entrega_ate = admin_insignia_salvar.entrega_ate
       where i.id = admin_insignia_salvar.id returning i.id into v_id;
    exception when unique_violation then return jsonb_build_object('erro', 'nome_em_uso');
    end;
    if v_id is null then return jsonb_build_object('erro', 'nao_encontrada'); end if;
    perform privado.registrar(null, 'editar_insignia', btrim(icone) || ' ' || btrim(nome), null);
  end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.admin_insignia_apagar(id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_nome text;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if exists (select 1 from privado.cargos c where c.insignia = admin_insignia_apagar.id) then return jsonb_build_object('erro', 'de_cargo'); end if;
  delete from privado.insignias i where i.id = admin_insignia_apagar.id returning i.nome into v_nome;
  if v_nome is null then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  perform privado.registrar(null, 'apagar_insignia', v_nome, null);
  return jsonb_build_object('ok', true);
end $$;

-- Dá ou tira uma insígnia de um jogador. Tirar é penalidade: pede motivo e avisa.
-- As insígnias de cargo vêm do cargo, não se dão assim. Só o dono tira de quem é da equipe.
create or replace function public.admin_dar_insignia(jogador int, insignia int, dar boolean, motivo text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_nome text;
begin
  if not privado.pode('insignias') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  select i.nome into v_nome from privado.insignias i where i.id = admin_dar_insignia.insignia
     and not exists (select 1 from privado.cargos c where c.insignia = i.id);
  if v_nome is null then return jsonb_build_object('erro', 'insignia_invalida'); end if;
  if not exists (select 1 from privado.jogadores j where j.id = admin_dar_insignia.jogador) then
    return jsonb_build_object('erro', 'jogador_nao_existe');
  end if;
  -- quem é da equipe (inclusive a própria pessoa) só recebe ou perde insígnia pelas mãos do dono
  if privado.e_equipe(admin_dar_insignia.jogador) and not privado.sou_admin() then return jsonb_build_object('erro', 'equipe'); end if;
  if dar then
    insert into privado.jogador_insignias (jogador, insignia) values (admin_dar_insignia.jogador, admin_dar_insignia.insignia)
      on conflict do nothing;
    if found then
      perform privado.registrar(admin_dar_insignia.jogador, 'dar_insignia', v_nome, motivo);
      insert into privado.avisos (jogador, texto, tipo)
      select admin_dar_insignia.jogador, 'Você ganhou a insígnia ' || i.icone || ' ' || i.nome || '!'
             || coalesce(' ' || nullif(btrim(motivo), ''), ''), 'premio'
        from privado.insignias i where i.id = admin_dar_insignia.insignia;
    end if;
  else
    if not privado.motivo_ok(motivo) then return jsonb_build_object('erro', 'motivo'); end if;
    delete from privado.jogador_insignias ji where ji.jogador = admin_dar_insignia.jogador and ji.insignia = admin_dar_insignia.insignia;
    if not found then return jsonb_build_object('erro', 'nao_tinha'); end if;
    perform privado.registrar(admin_dar_insignia.jogador, 'tirar_insignia', v_nome, motivo,
      'A insígnia "' || v_nome || '" foi removida.');
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Lista de jogadores para a equipe: 50 por página, os vistos mais recentemente
-- primeiro. Busca por apelido ou ID; "bloqueados" mostra só quem está bloqueado.
create or replace function public.admin_jogadores(busca text default null, bloqueados boolean default false, pagina int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v text := nullif(btrim(coalesce(busca, '')), '');
  v_cod text := upper(regexp_replace(coalesce(busca, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if not (privado.pode('apelidos') or privado.pode('insignias')) then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return (with f as (
      select j.* from privado.jogadores j
       where (not coalesce(admin_jogadores.bloqueados, false) or j.bloqueado)
         and (v is null or j.codigo = v_cod or j.nome ilike '%' || replace(replace(v, '%', ''), '_', '') || '%'))
    select jsonb_build_object(
      'total', (select count(*) from f),
      'jogadores', (select coalesce(jsonb_agg(x order by x.visto desc), '[]') from (
          select f.codigo, coalesce(f.nome, 'Jogador ' || f.id) as nome, f.criado, f.visto, f.jogos, f.bloqueado,
                 (select c.nome from privado.cargos c where c.id = privado.cargo_de(f.usuario, f.cargo)) as cargo,
                 (select count(*) from privado.jogador_insignias ji where ji.jogador = f.id) as insignias
            from f order by f.visto desc, f.id
           limit 50 offset greatest(coalesce(pagina, 0), 0) * 50) x)));
end $$;

-- Lista das insígnias (para o painel escolher qual dar).
create or replace function public.admin_insignias() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not privado.pode('insignias') then jsonb_build_object('erro', 'sem_permissao') else
    (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'n', i.nome, 'i', i.icone, 'c', i.cor, 'v', i.visual,
             'de_cargo', exists (select 1 from privado.cargos c where c.insignia = i.id)) order by i.id), '[]')
       from privado.insignias i) end
$$;

/* ---------------------------------------------------------------------
   TORNEIOS OFICIAIS
   Pontos por palavra: 7 - tentativas (acertou na 1ª = 6 pontos; não acertou = 0).
   Desempate: menos tempo somado e, depois, quem terminou primeiro.
   --------------------------------------------------------------------- */

-- Classificação de um torneio (todos que jogaram pelo menos uma palavra).
create or replace function privado.classificacao_torneio(p_torneio int)
returns table (posicao int, jogador int, pontos int, acertos int, jogadas int, segundos int, ultimo timestamptz)
language sql stable security definer set search_path = '' as $$
  with t as (
    select p.jogador, sum(case when p.ganhou then 7 - cardinality(p.palpites) else 0 end)::int as pontos,
           count(*) filter (where p.ganhou)::int as acertos, count(*) filter (where p.terminou is not null)::int as jogadas,
           sum(extract(epoch from (coalesce(p.terminou, p.comecou) - p.comecou)))::int as segundos, max(p.terminou) as ultimo
      from privado.torneio_partidas p where p.torneio = p_torneio group by p.jogador)
  select (row_number() over (order by t.pontos desc, t.segundos, t.ultimo nulls last, t.jogador))::int, t.* from t
$$;

-- Entrega os prêmios dos torneios que acabaram (chamada pela limpeza e ao abrir a lista).
create or replace function privado.premiar_torneios() returns void
language plpgsql security definer set search_path = '' as $$
declare
  t record;
  v_campeao int;
begin
  for t in select * from privado.torneios where fim < now() and not premiado for update skip locked loop
    select c.jogador into v_campeao from privado.classificacao_torneio(t.id) c where c.posicao = 1 and c.pontos > 0;
    if v_campeao is not null then
      if t.insignia is not null then
        insert into privado.jogador_insignias (jogador, insignia) values (v_campeao, t.insignia) on conflict do nothing;
      end if;
      insert into privado.avisos (jogador, texto, tipo)
      select v_campeao, 'Você venceu o torneio "' || t.nome || '"!'
             || coalesce(' Ganhou a insígnia ' || i.icone || ' ' || i.nome || '.', ''), 'premio'
        from (select 1) x left join privado.insignias i on i.id = t.insignia;
    end if;
    update privado.torneios set premiado = true where id = t.id;
  end loop;
end $$;

-- Palavra da posição N para um jogador: cada um recebe as mesmas palavras numa ordem
-- própria (fixa por jogador), para "a 3ª é tal" não servir de cola entre amigos.
create or replace function privado.palavra_torneio(p_torneio int, p_jogador int, p_posicao int) returns privado.torneio_palavras
language sql stable security definer set search_path = '' as $$
  select p.* from privado.torneio_palavras p where p.torneio = p_torneio
   order by md5(p_torneio || ':' || p_jogador || ':' || p.ordem) offset greatest(p_posicao, 1) - 1 limit 1
$$;

-- Só participa conta criada antes do torneio começar (contas novas, feitas para
-- descobrir as palavras e jogar de novo com a principal, ficam de fora).
create or replace function privado.pode_torneio(p_torneio int, p_jogador int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.jogadores j join privado.torneios t on t.id = p_torneio
                  where j.id = p_jogador and (j.criado < t.inicio or not t.contas_antigas))
$$;

-- Lista para o jogo: torneios abertos, os que vão começar e os que acabaram há até 14 dias.
create or replace function public.torneios() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int := (select j.id from privado.jogadores j where j.usuario = auth.uid());
begin
  if exists (select 1 from privado.torneios where fim < now() and not premiado) then perform privado.premiar_torneios(); end if;
  return (select coalesce(jsonb_agg(x order by x.ordem_lista, x.inicio), '[]') from (
    select t.id, t.nome, t.descricao, t.inicio, t.fim, t.quantidade,
           case when now() < t.inicio then 'em_breve' when now() <= t.fim then 'aberto' else 'encerrado' end as situacao,
           case when now() < t.inicio then 1 when now() <= t.fim then 0 else 2 end as ordem_lista,
           (select jsonb_build_object('n', i.nome, 'i', i.icone, 'c', i.cor) from privado.insignias i where i.id = t.insignia) as premio,
           (select count(distinct p.jogador) from privado.torneio_partidas p where p.torneio = t.id) as participantes,
           (select jsonb_build_object('pontos', c.pontos, 'jogadas', c.jogadas, 'posicao', c.posicao)
              from privado.classificacao_torneio(t.id) c where c.jogador = v_jogador) as eu,
           v_jogador is not null and not privado.pode_torneio(t.id, v_jogador) as conta_nova,
           (select coalesce(j.nome, 'Jogador ' || j.id) from privado.classificacao_torneio(t.id) c join privado.jogadores j on j.id = c.jogador
             where t.fim < now() and c.posicao = 1 and c.pontos > 0) as campeao
      from privado.torneios t
     where t.fim > now() - interval '14 days') x);
end $$;

-- Palpite numa palavra do torneio (só com conta e dentro do prazo).
create or replace function public.jogar_torneio(torneio int, ordem int, palpite text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int := privado.jogador_atual();
  v_palpite text := upper(coalesce(palpite, ''));
  t privado.torneios;
  v_pal privado.torneio_palavras;
  v_part privado.torneio_partidas;
  v_cor text;
  v_fim boolean;
  v_ganhou boolean;
begin
  select * into t from privado.torneios where id = jogar_torneio.torneio;
  if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  if now() < t.inicio then return jsonb_build_object('erro', 'nao_comecou'); end if;
  if now() > t.fim then return jsonb_build_object('erro', 'encerrado'); end if;
  if not privado.pode_torneio(t.id, v_jogador) then return jsonb_build_object('erro', 'conta_nova'); end if;
  if jogar_torneio.ordem not between 1 and t.quantidade then return jsonb_build_object('erro', 'palavra_invalida_ordem'); end if;
  v_pal := privado.palavra_torneio(t.id, v_jogador, jogar_torneio.ordem);
  -- as palavras vão em ordem: só abre a próxima quando a anterior acabou
  if jogar_torneio.ordem > 1 and not exists (select 1 from privado.torneio_partidas p where p.torneio = t.id and p.jogador = v_jogador
                                               and p.ordem = jogar_torneio.ordem - 1 and p.terminou is not null) then
    return jsonb_build_object('erro', 'fora_de_ordem');
  end if;
  if not privado.valida(v_palpite) then return jsonb_build_object('erro', 'palavra_invalida'); end if;
  insert into privado.torneio_partidas (torneio, jogador, ordem) values (t.id, v_jogador, jogar_torneio.ordem)
    on conflict do nothing;
  select * into v_part from privado.torneio_partidas p where p.torneio = t.id and p.jogador = v_jogador and p.ordem = jogar_torneio.ordem for update;
  if v_part.terminou is not null then return jsonb_build_object('erro', 'partida_acabou'); end if;
  v_cor := privado.avaliar(v_palpite, v_pal.n);
  v_ganhou := v_palpite = v_pal.n;
  v_fim := v_ganhou or cardinality(v_part.palpites) + 1 >= 6;
  update privado.torneio_partidas p set palpites = p.palpites || v_palpite, cores = p.cores || v_cor,
         terminou = case when v_fim then now() end, ganhou = case when v_fim then v_ganhou end
   where p.torneio = t.id and p.jogador = v_jogador and p.ordem = jogar_torneio.ordem;
  return jsonb_build_object('cores', v_cor, 'fim', v_fim, 'ganhou', v_ganhou,
                            'pontos', case when v_ganhou then 7 - (cardinality(v_part.palpites) + 1) else 0 end)
      || case when v_fim then jsonb_build_object('palavra', v_pal.w) else '{}'::jsonb end;
end $$;

-- Onde o jogador parou num torneio (para continuar em qualquer aparelho).
create or replace function public.meu_torneio(torneio int) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('ordem', p.ordem, 'palpites', p.palpites, 'cores', p.cores,
           'fim', p.terminou is not null, 'ganhou', p.ganhou,
           'palavra', case when p.terminou is not null then (privado.palavra_torneio(p.torneio, p.jogador, p.ordem)).w end) order by p.ordem), '[]')
    from privado.torneio_partidas p
   where p.torneio = meu_torneio.torneio and p.jogador = (select j.id from privado.jogadores j where j.usuario = auth.uid())
$$;

-- Classificação: os 50 primeiros e a sua posição.
create or replace function public.ranking_torneio(torneio int)
returns table (posicao int, nome text, pontos int, acertos int, jogadas int, segundos int, eu boolean, id int, selo jsonb)
language sql stable security definer set search_path = '' as $$
  with r as (
    select c.*, coalesce(j.nome, 'Jogador ' || j.id) as nome, j.usuario is not distinct from auth.uid() as eu,
           j.usuario, j.cargo, j.selos
      from privado.classificacao_torneio(ranking_torneio.torneio) c join privado.jogadores j on j.id = c.jogador)
  select r.posicao, r.nome, r.pontos, r.acertos, r.jogadas, r.segundos, r.eu, r.jogador, privado.selo(r.jogador, r.usuario, r.cargo, r.selos)
    from r where r.posicao <= 50 or r.eu order by r.posicao
$$;

-- Painel (dono): criar, listar e apagar torneios. As palavras são sorteadas da lista
-- da Palavra do dia, longe das próximas (para não estragar a surpresa).
create or replace function public.admin_torneio_criar(nome text, descricao text, inicio timestamptz, fim timestamptz,
                                                      quantidade int, insignia int default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id int;
  v_total int := (select count(*) from privado.palavras_do_dia);
  v_hoje int := ((privado.hoje() - 1) % greatest(v_total, 1) + greatest(v_total, 1)) % greatest(v_total, 1) + 1;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if char_length(btrim(coalesce(nome, ''))) not between 3 and 40 or inicio is null or fim is null or fim <= inicio
     or quantidade not between 1 and 10 or char_length(coalesce(descricao, '')) > 200 then
    return jsonb_build_object('erro', 'dados');
  end if;
  if fim < now() then return jsonb_build_object('erro', 'ja_acabou'); end if;
  if v_total < quantidade then return jsonb_build_object('erro', 'sem_palavras'); end if;
  insert into privado.torneios (nome, descricao, inicio, fim, quantidade, insignia)
  values (btrim(nome), nullif(btrim(coalesce(descricao, '')), ''), inicio, fim, quantidade, admin_torneio_criar.insignia)
  returning id into v_id;
  insert into privado.torneio_palavras (torneio, ordem, n, w)
  select v_id, row_number() over (), x.n, x.w from (
    select p.n, p.w from privado.palavras_do_dia p
     where ((p.ordem - v_hoje) % v_total + v_total) % v_total > 90     -- nenhuma das próximas 90 Palavras do dia
     order by random() limit quantidade) x;
  perform privado.registrar(null, 'criar_torneio', btrim(nome), null);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.admin_torneios() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return (select coalesce(jsonb_agg(x order by x.inicio desc), '[]') from (
    select t.id, t.nome, t.descricao, t.inicio, t.fim, t.quantidade, t.premiado, t.insignia, t.contas_antigas, t.escolhidas,
           exists (select 1 from privado.torneio_partidas p where p.torneio = t.id) as jogado,
           (select jsonb_build_object('n', i.nome, 'i', i.icone) from privado.insignias i where i.id = t.insignia) as premio,
           (select count(distinct p.jogador) from privado.torneio_partidas p where p.torneio = t.id) as participantes,
           (select coalesce(j.nome, 'Jogador ' || j.id) from privado.classificacao_torneio(t.id) c join privado.jogadores j on j.id = c.jogador
             where c.posicao = 1 and c.pontos > 0) as lider
      from privado.torneios t order by t.inicio desc limit 50) x);
end $$;

create or replace function public.admin_torneio_apagar(id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_nome text;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  delete from privado.torneios t where t.id = admin_torneio_apagar.id returning t.nome into v_nome;
  if v_nome is null then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  perform privado.registrar(null, 'apagar_torneio', v_nome, null);
  return jsonb_build_object('ok', true);
end $$;

/* ---------------------------------------------------------------------
   CHAVEAMENTO ENTRE AMIGOS
   --------------------------------------------------------------------- */

-- Um confronto: quem joga (a, b), quando abriu, quem venceu e quando foi decidido.
-- Na 1ª rodada os jogadores vêm das sementes; depois, dos vencedores da rodada anterior.
-- Sem jogar em 48 horas: passa quem jogou (ou a menor semente, se ninguém jogou).
create or replace function privado.confronto(p_chave int, p_rodada int, p_mesa int,
  out a int, out b int, out aberto timestamptz, out vencedor int, out decidido timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  c1 record; c2 record; pa privado.chave_partidas; pb privado.chave_partidas;
  v_prazo constant interval := interval '48 hours';
  sa smallint; sb smallint;
begin
  if p_rodada = 1 then
    select j.jogador into a from privado.chave_jogadores j where j.chave = p_chave and j.semente = 2 * p_mesa - 1;
    select j.jogador into b from privado.chave_jogadores j where j.chave = p_chave and j.semente = 2 * p_mesa;
    select c.comecou into aberto from privado.chaves c where c.id = p_chave;
  else
    c1 := privado.confronto(p_chave, p_rodada - 1, 2 * p_mesa - 1);
    c2 := privado.confronto(p_chave, p_rodada - 1, 2 * p_mesa);
    a := c1.vencedor; b := c2.vencedor;
    aberto := greatest(c1.decidido, c2.decidido);
  end if;
  if a is null or b is null or aberto is null then return; end if;
  select * into pa from privado.chave_partidas p where p.chave = p_chave and p.rodada = p_rodada and p.jogador = a;
  select * into pb from privado.chave_partidas p where p.chave = p_chave and p.rodada = p_rodada and p.jogador = b;
  select j.semente into sa from privado.chave_jogadores j where j.chave = p_chave and j.jogador = a;
  select j.semente into sb from privado.chave_jogadores j where j.chave = p_chave and j.jogador = b;
  if pa.terminou is not null and pb.terminou is not null then
    decidido := greatest(pa.terminou, pb.terminou);
    vencedor := case
      when pa.ganhou <> pb.ganhou then case when pa.ganhou then a else b end
      when pa.ganhou and cardinality(pa.palpites) <> cardinality(pb.palpites) then
        case when cardinality(pa.palpites) < cardinality(pb.palpites) then a else b end
      when (pa.terminou - pa.comecou) <> (pb.terminou - pb.comecou) then
        case when (pa.terminou - pa.comecou) < (pb.terminou - pb.comecou) then a else b end
      when sa < sb then a else b end;
  elsif now() > aberto + v_prazo then
    decidido := aberto + v_prazo;
    vencedor := case when pa.terminou is not null then a when pb.terminou is not null then b
                     when sa < sb then a else b end;
  end if;
end $$;

-- Rodadas de uma chave: 2 para 4 jogadores, 3 para 8.
create or replace function privado.rodadas(p_tamanho int) returns int
language sql immutable set search_path = '' as $$ select case when p_tamanho = 8 then 3 else 2 end $$;

-- Em que pé o jogador está: a rodada que precisa jogar (ou esperar), ou se saiu / venceu.
drop function if exists privado.minha_vez(int, int);   -- a versão antiga não devolvia a mesa
create or replace function privado.minha_vez(p_chave int, p_jogador int, out rodada int, out situacao text, out mesa int)
language plpgsql stable security definer set search_path = '' as $$
declare
  t int := (select k.tamanho from privado.chaves k where k.id = p_chave);
  v_conf record;
begin
  if (select k.comecou from privado.chaves k where k.id = p_chave) is null then situacao := 'inscricao'; return; end if;
  for r in 1 .. privado.rodadas(t) loop
    for m in 1 .. t / (2 ^ r)::int loop
      v_conf := privado.confronto(p_chave, r, m);
      if p_jogador in (v_conf.a, v_conf.b) then
        rodada := r; mesa := m;
        if v_conf.a is null or v_conf.b is null then situacao := 'aguardando'; return;   -- adversário ainda não definido
        elsif v_conf.vencedor is null then
          situacao := case when exists (select 1 from privado.chave_partidas p where p.chave = p_chave and p.rodada = r
                                          and p.jogador = p_jogador and p.terminou is not null) then 'aguardando' else 'jogar' end;
          return;
        elsif v_conf.vencedor <> p_jogador then situacao := 'eliminado'; return;
        elsif r = privado.rodadas(t) then situacao := 'campeao'; return;
        end if;
      end if;
    end loop;
  end loop;
  situacao := 'aguardando';   -- passou, mas o próximo adversário ainda não está definido
end $$;

-- Tudo o que a tela da chave precisa: jogadores, confrontos e a sua partida.
create or replace function privado.estado_chave(p_chave int, p_jogador int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  k privado.chaves;
  v_vez record;
  v_mesas jsonb := '[]';
  v_conf record;
  v_eu privado.chave_partidas;
  v_placar jsonb;
begin
  select * into k from privado.chaves where id = p_chave;
  if k.comecou is not null then
    for r in 1 .. privado.rodadas(k.tamanho) loop
      for m in 1 .. k.tamanho / (2 ^ r)::int loop
        v_conf := privado.confronto(k.id, r, m);
        -- o placar só aparece depois que o confronto foi decidido (para ninguém ver antes de jogar)
        v_placar := case when v_conf.vencedor is not null then (
          select jsonb_object_agg(p.jogador, jsonb_build_object('t', cardinality(p.palpites), 'g', p.ganhou,
                   's', extract(epoch from p.terminou - p.comecou)::int))
            from privado.chave_partidas p where p.chave = k.id and p.rodada = r and p.jogador in (v_conf.a, v_conf.b) and p.terminou is not null) end;
        v_mesas := v_mesas || jsonb_build_object('r', r, 'm', m, 'a', v_conf.a, 'b', v_conf.b, 'v', v_conf.vencedor,
                     'prazo', v_conf.aberto + interval '48 hours', 'placar', v_placar);
      end loop;
    end loop;
  end if;
  v_vez := privado.minha_vez(k.id, p_jogador);
  select * into v_eu from privado.chave_partidas p where p.chave = k.id and p.rodada = v_vez.rodada and p.jogador = p_jogador;
  return jsonb_build_object('codigo', k.codigo, 'nome', k.nome, 'tamanho', k.tamanho, 'comecou', k.comecou,
    'dono', k.criador = p_jogador, 'rodadas', privado.rodadas(k.tamanho),
    'jogadores', (select jsonb_agg(jsonb_build_object('id', j.id, 'nome', coalesce(j.nome, 'Jogador ' || j.id),
                     'semente', cj.semente, 'selo', privado.selo(j.id, j.usuario, j.cargo, j.selos)) order by cj.semente nulls last, j.id)
                    from privado.chave_jogadores cj join privado.jogadores j on j.id = cj.jogador where cj.chave = k.id),
    'mesas', v_mesas,
    'eu', jsonb_build_object('id', p_jogador, 'rodada', v_vez.rodada, 'situacao', v_vez.situacao,
            'palpites', coalesce(to_jsonb(v_eu.palpites), '[]'), 'cores', coalesce(to_jsonb(v_eu.cores), '[]')));
end $$;

-- A chave pelo código, só para quem participa.
create or replace function privado.chave_minha(p_codigo text, p_jogador int) returns int
language sql stable security definer set search_path = '' as $$
  select c.id from privado.chaves c join privado.chave_jogadores j on j.chave = c.id
   where c.codigo = upper(btrim(coalesce(p_codigo, ''))) and j.jogador = p_jogador
$$;

-- Criar: no máximo 3 chaves em andamento por pessoa.
create or replace function public.criar_chave(nome text, tamanho int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_codigo text;
  v_id int;
begin
  if char_length(btrim(coalesce(nome, ''))) not between 3 and 30 or tamanho not in (4, 8) then
    return jsonb_build_object('erro', 'dados');
  end if;
  if privado.apelido_proibido(nome) then return jsonb_build_object('erro', 'nome_bloqueado'); end if;
  if (select count(*) from privado.chaves c where c.criador = v_eu and c.criado > now() - interval '30 days') >= 3 then
    return jsonb_build_object('erro', 'limite');
  end if;
  loop
    v_codigo := (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from privado.chaves c where c.codigo = v_codigo);
  end loop;
  insert into privado.chaves (codigo, nome, criador, tamanho) values (v_codigo, btrim(nome), v_eu, tamanho) returning id into v_id;
  insert into privado.chave_jogadores (chave, jogador) values (v_id, v_eu);
  return jsonb_build_object('ok', true, 'codigo', v_codigo);
end $$;

-- Entrar pelo código (só amigos de quem criou). Quando lota, sorteia as posições e as palavras.
create or replace function public.entrar_chave(codigo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  k privado.chaves;
  v_total int := (select count(*) from privado.palavras_do_dia);
  v_hoje int;
begin
  select * into k from privado.chaves c where c.codigo = upper(btrim(coalesce(entrar_chave.codigo, ''))) for update;
  if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  if exists (select 1 from privado.chave_jogadores j where j.chave = k.id and j.jogador = v_eu) then
    return jsonb_build_object('ok', true, 'codigo', k.codigo);
  end if;
  if k.comecou is not null then return jsonb_build_object('erro', 'cheia'); end if;
  if not exists (select 1 from privado.amizades a where a.a = least(v_eu, k.criador) and a.b = greatest(v_eu, k.criador)) then
    return jsonb_build_object('erro', 'nao_amigo');
  end if;
  insert into privado.chave_jogadores (chave, jogador) values (k.id, v_eu);
  if (select count(*) from privado.chave_jogadores j where j.chave = k.id) = k.tamanho then
    update privado.chave_jogadores j set semente = s.n
      from (select x.jogador, row_number() over (order by random()) as n from privado.chave_jogadores x where x.chave = k.id) s
     where j.chave = k.id and j.jogador = s.jogador;
    v_hoje := ((privado.hoje() - 1) % greatest(v_total, 1) + greatest(v_total, 1)) % greatest(v_total, 1) + 1;
    -- uma palavra por confronto: 4 jogadores = 3 confrontos, 8 = 7
    insert into privado.chave_palavras (chave, rodada, mesa, n, w)
    select k.id, c.rodada, c.mesa, x.n, x.w
      from (select r as rodada, m as mesa, row_number() over (order by r, m) as i
              from generate_series(1, privado.rodadas(k.tamanho)) r, generate_series(1, k.tamanho / (2 ^ r)::int) m) c
      join (select p.n, p.w, row_number() over (order by random()) as i from privado.palavras_do_dia p
             where ((p.ordem - v_hoje) % v_total + v_total) % v_total > 90) x on x.i = c.i;
    update privado.chaves c set comecou = now() where c.id = k.id;
  end if;
  return jsonb_build_object('ok', true, 'codigo', k.codigo);
end $$;

-- Sair antes de começar (se quem sai é quem criou, a chave é apagada).
create or replace function public.sair_chave(codigo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  k privado.chaves;
begin
  select * into k from privado.chaves c where c.id = privado.chave_minha(sair_chave.codigo, v_eu) for update;
  if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  if k.comecou is not null then return jsonb_build_object('erro', 'ja_comecou'); end if;
  if k.criador = v_eu then delete from privado.chaves c where c.id = k.id;
  else delete from privado.chave_jogadores j where j.chave = k.id and j.jogador = v_eu; end if;
  return jsonb_build_object('ok', true);
end $$;

-- Minhas chaves (as das últimas 4 semanas).
create or replace function public.minhas_chaves() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
begin
  return (select coalesce(jsonb_agg(x order by x.criado desc), '[]') from (
    select c.codigo, c.nome, c.tamanho, c.criado, c.comecou is not null as comecou,
           (select count(*) from privado.chave_jogadores j where j.chave = c.id) as inscritos,
           (privado.minha_vez(c.id, v_eu)).situacao as situacao
      from privado.chaves c join privado.chave_jogadores j on j.chave = c.id and j.jogador = v_eu
     where c.criado > now() - interval '28 days') x);
end $$;

-- A chave completa (para quem participa).
create or replace function public.ver_chave(codigo text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_id int := privado.chave_minha(ver_chave.codigo, v_eu);
begin
  if v_id is null then return jsonb_build_object('erro', 'nao_existe'); end if;
  return privado.estado_chave(v_id, v_eu);
end $$;

-- Palpite no seu confronto atual.
create or replace function public.jogar_chave(codigo text, palpite text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_id int := privado.chave_minha(jogar_chave.codigo, v_eu);
  v_palpite text := upper(coalesce(palpite, ''));
  v_vez record;
  v_pal privado.chave_palavras;
  v_part privado.chave_partidas;
  v_cor text; v_ganhou boolean; v_fim boolean;
begin
  if v_id is null then return jsonb_build_object('erro', 'nao_existe'); end if;
  v_vez := privado.minha_vez(v_id, v_eu);
  if v_vez.situacao <> 'jogar' then return jsonb_build_object('erro', v_vez.situacao); end if;
  if not privado.valida(v_palpite) then return jsonb_build_object('erro', 'palavra_invalida'); end if;
  select * into v_pal from privado.chave_palavras p where p.chave = v_id and p.rodada = v_vez.rodada and p.mesa = v_vez.mesa;
  insert into privado.chave_partidas (chave, rodada, jogador) values (v_id, v_vez.rodada, v_eu) on conflict do nothing;
  select * into v_part from privado.chave_partidas p where p.chave = v_id and p.rodada = v_vez.rodada and p.jogador = v_eu for update;
  if v_part.terminou is not null then return jsonb_build_object('erro', 'aguardando'); end if;
  v_cor := privado.avaliar(v_palpite, v_pal.n);
  v_ganhou := v_palpite = v_pal.n;
  v_fim := v_ganhou or cardinality(v_part.palpites) + 1 >= 6;
  update privado.chave_partidas p set palpites = p.palpites || v_palpite, cores = p.cores || v_cor,
         terminou = case when v_fim then now() end, ganhou = case when v_fim then v_ganhou end
   where p.chave = v_id and p.rodada = v_vez.rodada and p.jogador = v_eu;
  return jsonb_build_object('cores', v_cor, 'fim', v_fim, 'ganhou', v_ganhou, 'rodada', v_vez.rodada)
      || case when v_fim then jsonb_build_object('palavra', v_pal.w) else '{}'::jsonb end;
end $$;

/* ---------------------------------------------------------------------
   AVISOS PARA TODOS (painel → jogo)
   --------------------------------------------------------------------- */

-- Os avisos no ar agora (no máximo 10, os mais novos primeiro), para as janelas, a faixa e o quadro. Funciona sem conta.
create or replace function public.anuncios() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x order by x.inicio desc), '[]') from (
    select a.id, a.titulo, a.texto, a.formato, a.botao, a.acao, a.link, a.inicio, a.fim, a.opcoes, a.resultado_publico
      from privado.anuncios a where now() between a.inicio and a.fim
     order by a.inicio desc limit 10) x
$$;

-- Contagem de votos por opção, na ordem das opções (ex.: [12, 3, 0]).
create or replace function privado.votos_da_enquete(p_anuncio int, p_opcoes int) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg((select count(*) from privado.enquete_votos v where v.anuncio = p_anuncio and v.opcao = i) order by i), '[]')
    from generate_series(0, p_opcoes - 1) i
$$;

-- Votar numa enquete no ar (sem conta, vale o código do aparelho). Votar de novo troca o voto.
-- Devolve a contagem só se o aviso mostra o resultado para quem votou.
create or replace function public.votar(anuncio int, opcao int, visitante uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a privado.anuncios;
  v_jogador int;
begin
  select * into a from privado.anuncios x where x.id = votar.anuncio and now() between x.inicio and x.fim and x.opcoes is not null;
  if not found then return jsonb_build_object('erro', 'encerrada'); end if;
  if votar.opcao is null or votar.opcao not between 0 and cardinality(a.opcoes) - 1 then return jsonb_build_object('erro', 'opcao'); end if;
  if votar.visitante is null then return jsonb_build_object('erro', 'sem_aparelho'); end if;
  if auth.uid() is not null then
    select j.id into v_jogador from privado.jogadores j where j.usuario = auth.uid();
  end if;
  -- o mesmo aparelho ou a mesma conta: tira o voto anterior e grava o novo
  delete from privado.enquete_votos v
   where v.anuncio = a.id and (v.visitante = votar.visitante or (v_jogador is not null and v.jogador = v_jogador));
  insert into privado.enquete_votos (anuncio, visitante, jogador, opcao) values (a.id, votar.visitante, v_jogador, votar.opcao);
  return jsonb_build_object('ok', true,
    'votos', case when a.resultado_publico then privado.votos_da_enquete(a.id, cardinality(a.opcoes)) end);
end $$;

-- Lista para o painel: no ar, agendados e os que acabaram há até 30 dias.
create or replace function public.admin_anuncios() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.pode('anuncios') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return (select coalesce(jsonb_agg(x order by x.inicio desc), '[]') from (
    select a.id, a.titulo, a.texto, a.formato, a.botao, a.acao, a.link, a.inicio, a.fim, a.criado,
           case when now() < a.inicio then 'agendado' when now() <= a.fim then 'no_ar' else 'encerrado' end as situacao,
           (select coalesce(j.nome, 'Jogador ' || j.id) from privado.jogadores j where j.id = a.autor) as autor,
           a.opcoes, a.resultado_publico,
           case when a.opcoes is not null then privado.votos_da_enquete(a.id, cardinality(a.opcoes)) end as votos
      from privado.anuncios a where a.fim > now() - interval '30 days') x);
end $$;

-- Publicar um aviso. O botão é opcional: abre os torneios, o Clássico ou um link https.
-- Com "opcoes" (2 a 5, até 40 letras cada) vira enquete: só em janela e sem botão.
drop function if exists public.admin_anuncio_salvar(text, text, text, timestamptz, timestamptz, text, text, text, text[], boolean);
create or replace function public.admin_anuncio_salvar(titulo text, texto text, formato text, inicio timestamptz, fim timestamptz,
                                                       botao text default null, acao text default null, link text default null,
                                                       opcoes text[] default null, resultado_publico boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_opcoes text[] := (select array_agg(btrim(o) order by n) from unnest(admin_anuncio_salvar.opcoes) with ordinality u(o, n)
                       where btrim(coalesce(o, '')) <> '');
  v_titulo text := btrim(coalesce(titulo, ''));
  v_texto text := btrim(coalesce(texto, ''));
  v_botao text := nullif(btrim(coalesce(botao, '')), '');
  v_acao text := nullif(btrim(coalesce(acao, '')), '');
  v_link text := nullif(btrim(coalesce(link, '')), '');
  v_inicio timestamptz := coalesce(admin_anuncio_salvar.inicio, now());
  v_id int;
begin
  if not privado.pode('anuncios') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if v_acao is null then v_botao := null; v_link := null; end if;
  if v_acao is distinct from 'link' then v_link := null; end if;
  if v_opcoes is not null and (cardinality(v_opcoes) not between 2 and 5 or formato <> 'janela' or v_acao is not null
     or exists (select 1 from unnest(v_opcoes) o where char_length(o) > 40)
     or (select count(distinct lower(o)) from unnest(v_opcoes) o) <> cardinality(v_opcoes)) then
    return jsonb_build_object('erro', 'enquete');
  end if;
  if char_length(v_titulo) not between 3 and 60 or char_length(v_texto) not between 3 and 400
     or formato not in ('janela', 'faixa') or fim is null or fim <= v_inicio
     or (v_acao is not null and (v_acao not in ('torneios', 'classico', 'link') or char_length(coalesce(v_botao, '')) not between 2 and 24))
     or (v_acao = 'link' and (v_link is null or char_length(v_link) > 300 or v_link !~ '^https://[^[:space:]<>"'']+$')) then
    return jsonb_build_object('erro', 'dados');
  end if;
  if fim <= now() then return jsonb_build_object('erro', 'ja_acabou'); end if;
  if fim > v_inicio + interval '60 days' then return jsonb_build_object('erro', 'longo_demais'); end if;
  insert into privado.anuncios (titulo, texto, formato, botao, acao, link, inicio, fim, autor, opcoes, resultado_publico)
  values (v_titulo, v_texto, formato, v_botao, v_acao, v_link, v_inicio, fim, privado.autor(), v_opcoes,
          v_opcoes is not null and coalesce(admin_anuncio_salvar.resultado_publico, false))
  returning id into v_id;
  perform privado.registrar(null, case when v_opcoes is null then 'anuncio' else 'enquete' end, v_titulo, null);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- Tirar do ar agora (o que ainda não começou é apagado).
create or replace function public.admin_anuncio_encerrar(id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  a privado.anuncios;
begin
  if not privado.pode('anuncios') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  select * into a from privado.anuncios x where x.id = admin_anuncio_encerrar.id;
  if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  if a.inicio > now() then delete from privado.anuncios x where x.id = a.id;
  elsif a.fim > now() then update privado.anuncios x set fim = now() where x.id = a.id;
  end if;
  perform privado.registrar(null, 'anuncio_encerrado', a.titulo, null);
  return jsonb_build_object('ok', true);
end $$;

/* ---------------------------------------------------------------------
   PAINEL: VISÃO GERAL, SISTEMA E HISTÓRICO
   --------------------------------------------------------------------- */

-- Aparências embutidas no jogo (as do painel não podem usar estes nomes).
create or replace function privado.aparencias_embutidas() returns text[]
language sql immutable set search_path = '' as $$
  select array['papel', 'classico', 'terminal', 'dourado', 'aurora', 'equipe', 'realeza', 'prancheta', 'natal', 'anonovo',
               'carnaval-2027', 'pascoa-2027', 'maes-2027', 'namorados-2027', 'junina-2027', 'pais-2027',
               'independencia-2027', 'criancas-2027', 'natal-2027', 'anonovo-2028', 'fim-6x1']
$$;

-- Guarda um valor de estado do sistema (ex.: hora da última limpeza).
create or replace function privado.marcar(p_chave text, p_valor jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into privado.config (chave, valor, atualizado) values (p_chave, p_valor, now())
  on conflict (chave) do update set valor = excluded.valor, atualizado = now()
$$;

-- Quantos dias de Palavra do dia ainda faltam na lista (depois ela recomeça do começo).
create or replace function privado.dias_restantes() returns int
language sql stable security definer set search_path = '' as $$
  select greatest((select count(*)::int from privado.palavras_do_dia) - privado.hoje(), 0)
$$;

-- Resumo para a primeira tela do painel: o que precisa de atenção. Qualquer pessoa da equipe vê.
create or replace function public.admin_visao() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from privado.cargos c join privado.jogadores j on j.cargo = c.id where j.usuario = auth.uid())
     and not privado.sou_admin() then
    return jsonb_build_object('erro', 'sem_permissao');
  end if;
  return jsonb_build_object(
    'denuncias', (select count(*) from privado.denuncias_resumo),
    'mensagens', (select count(*) from privado.mensagens m where not m.lida and not m.resolvida),
    'pessoas_hoje', (select count(*) from privado.visitas v where v.dia = privado.hoje()),
    'partidas_hoje', (select count(*) from privado.partidas_dia p where p.dia = privado.hoje() and p.ganhou is not null),
    'contas', (select count(*) from privado.jogadores),
    'torneios_abertos', (select count(*) from privado.torneios t where now() between t.inicio and t.fim),
    'torneios_breve', (select count(*) from privado.torneios t where t.inicio > now()),
    'avisos_no_ar', (select count(*) from privado.anuncios a where now() between a.inicio and a.fim),
    'dias_restantes', privado.dias_restantes(),
    'ultima_limpeza', (select c.atualizado from privado.config c where c.chave = 'ultima_limpeza'),
    'ultima_copia', (select c.atualizado from privado.config c where c.chave = 'ultima_copia'),
    'contas_vencendo', case when privado.sou_admin() then privado.contas_vencendo() else '[]'::jsonb end,
    'erros_novos', case when privado.sou_admin() then privado.erros_novos() else 0 end,
    'dono', privado.sou_admin());
end $$;

-- Saúde do sistema (só o dono): tamanho do banco, linhas por tabela, limpeza e cópia.
create or replace function public.admin_sistema() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'banco_bytes', pg_database_size(current_database()),
    'tabelas', (select jsonb_agg(jsonb_build_object('nome', c.relname, 'linhas', c.reltuples::bigint,
                  'bytes', pg_total_relation_size(c.oid)) order by pg_total_relation_size(c.oid) desc)
                  from pg_class c join pg_namespace n on n.oid = c.relnamespace
                 where n.nspname = 'privado' and c.relkind = 'r'),
    'dias_restantes', privado.dias_restantes(),
    'palavras_do_dia', (select count(*) from privado.palavras_do_dia),
    'ultima_limpeza', (select c.atualizado from privado.config c where c.chave = 'ultima_limpeza'),
    'ultima_copia', (select c.atualizado from privado.config c where c.chave = 'ultima_copia'),
    -- usuários ativos no mês (o plano grátis do Supabase conta até 50 mil) e visitas de hoje
    'usuarios_mes', (select count(*) from auth.users u where u.last_sign_in_at > now() - interval '30 days' and not coalesce(u.is_anonymous, false)),
    'visitas_hoje', (select count(*) from privado.visitas v where v.dia = privado.hoje()),
    'visitas_mes', (select count(distinct v.visitante) from privado.visitas v where v.dia > privado.hoje() - 30),
    'agora', now());
end $$;

-- Rodar a limpeza diária agora (só o dono). Também entrega prêmios de torneios que acabaram.
create or replace function public.admin_limpeza_agora() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  perform privado.limpeza();
  perform privado.registrar(null, 'limpeza', 'rodada pelo painel', null);
  return jsonb_build_object('ok', true);
end $$;

-- A Palavra do dia de ontem, hoje ou amanhã (só o dono, para conferir um problema relatado). Fica no histórico.
create or replace function public.admin_palavra_do_dia(deslocamento int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v record;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if deslocamento not between -1 and 1 then return jsonb_build_object('erro', 'dados'); end if;
  v := privado.palavra(privado.hoje() + deslocamento);
  perform privado.registrar(null, 'ver_palavra_do_dia', 'nº ' || (privado.hoje() + deslocamento), null);
  return jsonb_build_object('numero', privado.hoje() + deslocamento, 'palavra', v.w);
end $$;

-- Histórico completo da equipe, com filtro por tipo de ação e páginas de 50 (só o dono).
create or replace function public.admin_historico(acao text default null, pagina int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'total', (select count(*) from privado.registro_equipe r where admin_historico.acao is null or r.acao = admin_historico.acao),
    'acoes', (select coalesce(jsonb_agg(distinct r.acao), '[]') from privado.registro_equipe r),
    'itens', (select coalesce(jsonb_agg(x order by x.quando desc), '[]') from (
      select r.quando, r.acao, r.detalhe, r.motivo,
             (select coalesce(j.nome, 'Jogador ' || j.id) from privado.jogadores j where j.id = r.autor) as autor,
             (select coalesce(j.nome, 'Jogador ' || j.id) from privado.jogadores j where j.id = r.alvo) as alvo,
             (select j.codigo from privado.jogadores j where j.id = r.alvo) as codigo
        from privado.registro_equipe r
       where admin_historico.acao is null or r.acao = admin_historico.acao
       order by r.quando desc offset greatest(coalesce(pagina, 0), 0) * 50 limit 50) x));
end $$;

/* ---------------------------------------------------------------------
   APARÊNCIAS CRIADAS NO PAINEL
   --------------------------------------------------------------------- */

-- As 10 cores de um modo (claro ou escuro), todas em #rrggbb.
create or replace function privado.cores_ok(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(p) = 'object'
     and (select bool_and(coalesce(p ->> k, '') ~ '^#[0-9a-fA-F]{6}$')
            from unnest(array['bg', 'ink', 'mute', 'line', 'surf', 'key', 'ok', 'mid', 'no', 'face']) k)
$$;

-- Lista para o jogo (funciona sem conta): o jogo aplica as cores de quem tem a insígnia que libera.
create or replace function public.aparencias() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome, 'descricao', a.descricao,
           'claro', a.claro, 'escuro', a.escuro, 'marca', a.marca) order by a.criado), '[]')
    from privado.aparencias a
$$;

-- Criar ou editar (só o dono). id: letras minúsculas, números e hífen; não pode ser o de uma embutida.
create or replace function public.admin_aparencia_salvar(id text, nome text, descricao text, claro jsonb, escuro jsonb, marca text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id text := lower(btrim(coalesce(id, '')));
  v_existia boolean;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if v_id !~ '^[a-z][a-z0-9-]{2,23}$' or char_length(btrim(coalesce(nome, ''))) not between 2 and 24
     or char_length(coalesce(descricao, '')) > 80 or not privado.cores_ok(claro) or not privado.cores_ok(escuro)
     or coalesce(marca, '') !~ '^#[0-9a-fA-F]{6}$' then
    return jsonb_build_object('erro', 'dados');
  end if;
  if v_id = any (privado.aparencias_embutidas()) then return jsonb_build_object('erro', 'nome_em_uso'); end if;
  v_existia := exists (select 1 from privado.aparencias a where a.id = v_id);
  insert into privado.aparencias as a (id, nome, descricao, claro, escuro, marca)
  values (v_id, btrim(admin_aparencia_salvar.nome), nullif(btrim(coalesce(admin_aparencia_salvar.descricao, '')), ''),
          admin_aparencia_salvar.claro, admin_aparencia_salvar.escuro, lower(admin_aparencia_salvar.marca))
  on conflict on constraint aparencias_pkey do update set nome = excluded.nome, descricao = excluded.descricao,
    claro = excluded.claro, escuro = excluded.escuro, marca = excluded.marca, atualizado = now();
  perform privado.registrar(null, case when v_existia then 'editar_aparencia' else 'criar_aparencia' end, btrim(admin_aparencia_salvar.nome), null);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- Apagar: as insígnias que liberavam esta aparência ficam sem aparência.
create or replace function public.admin_aparencia_apagar(id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_nome text;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  delete from privado.aparencias a where a.id = admin_aparencia_apagar.id returning a.nome into v_nome;
  if v_nome is null then return jsonb_build_object('erro', 'nao_existe'); end if;
  update privado.insignias i set visual = null where i.visual = admin_aparencia_apagar.id;
  perform privado.registrar(null, 'apagar_aparencia', v_nome, null);
  return jsonb_build_object('ok', true);
end $$;

/* ---------------------------------------------------------------------
   TORNEIOS: CRIAR E EDITAR COM MAIS OPÇÕES (painel)
   --------------------------------------------------------------------- */

-- Palavra digitada no painel → forma de comparar (maiúscula, sem acento).
create or replace function privado.normalizar(p text) returns text
language sql immutable set search_path = '' as $$
  select translate(upper(btrim(coalesce(p, ''))), 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ', 'AAAAAEEEEIIIIOOOOOUUUUC')
$$;

-- Criar (id nulo) ou editar um torneio. Depois que começou (ou que alguém jogou), só mudam
-- nome, descrição, prêmio e o fim. palavras: lista escolhida à mão (cinco letras, da lista de
-- palavras aceitas); vazia = sorteio longe das próximas 90 Palavras do dia.
create or replace function public.admin_torneio_salvar(id int, nome text, descricao text, inicio timestamptz, fim timestamptz,
  quantidade int, insignia int default null, palavras text[] default null, contas_antigas boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  t privado.torneios;
  v_id int := admin_torneio_salvar.id;
  v_total int := (select count(*) from privado.palavras_do_dia);
  v_hoje int := ((privado.hoje() - 1) % greatest(v_total, 1) + greatest(v_total, 1)) % greatest(v_total, 1) + 1;
  v_pal text[] := array(select x from unnest(coalesce(palavras, '{}')) x where btrim(x) <> '');
  v_qtd int := case when cardinality(v_pal) > 0 then cardinality(v_pal) else quantidade end;
  v_travado boolean := false;
  v_ruim text;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if char_length(btrim(coalesce(nome, ''))) not between 3 and 40 or inicio is null or fim is null or fim <= inicio
     or v_qtd not between 1 and 10 or char_length(coalesce(descricao, '')) > 200 then
    return jsonb_build_object('erro', 'dados');
  end if;
  if fim < now() then return jsonb_build_object('erro', 'ja_acabou'); end if;
  -- palavras escolhidas: todas precisam existir na lista de palpites aceitos, sem repetir
  select x into v_ruim from unnest(v_pal) x
   where length(privado.normalizar(x)) <> 5 or not privado.valida(privado.normalizar(x)) limit 1;
  if v_ruim is not null then return jsonb_build_object('erro', 'palavra', 'palavra', v_ruim); end if;
  if (select count(distinct privado.normalizar(x)) from unnest(v_pal) x) <> cardinality(v_pal) then
    return jsonb_build_object('erro', 'repetida');
  end if;
  if v_id is not null then
    select * into t from privado.torneios x where x.id = v_id for update;
    if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
    v_travado := now() >= t.inicio or exists (select 1 from privado.torneio_partidas p where p.torneio = v_id);
    if v_travado and (inicio <> t.inicio or v_qtd <> t.quantidade or cardinality(v_pal) > 0 or contas_antigas <> t.contas_antigas) then
      return jsonb_build_object('erro', 'ja_comecou');
    end if;
    update privado.torneios x set nome = btrim(admin_torneio_salvar.nome),
           descricao = nullif(btrim(coalesce(admin_torneio_salvar.descricao, '')), ''),
           inicio = admin_torneio_salvar.inicio, fim = admin_torneio_salvar.fim, quantidade = v_qtd,
           insignia = admin_torneio_salvar.insignia, contas_antigas = admin_torneio_salvar.contas_antigas,
           escolhidas = case when v_travado then x.escolhidas else cardinality(v_pal) > 0 end,
           premiado = false
     where x.id = v_id;
    if v_travado then
      perform privado.registrar(null, 'editar_torneio', btrim(nome), null);
      return jsonb_build_object('ok', true, 'id', v_id);
    end if;
    -- ainda não começou: palavras refeitas (escolhidas ou novo sorteio)
    if cardinality(v_pal) = 0 and v_qtd = t.quantidade and not t.escolhidas then
      perform privado.registrar(null, 'editar_torneio', btrim(nome), null);
      return jsonb_build_object('ok', true, 'id', v_id);
    end if;
    delete from privado.torneio_palavras p where p.torneio = v_id;
  else
    if v_total < v_qtd then return jsonb_build_object('erro', 'sem_palavras'); end if;
    insert into privado.torneios (nome, descricao, inicio, fim, quantidade, insignia, contas_antigas, escolhidas)
    values (btrim(admin_torneio_salvar.nome), nullif(btrim(coalesce(admin_torneio_salvar.descricao, '')), ''),
            admin_torneio_salvar.inicio, admin_torneio_salvar.fim, v_qtd, admin_torneio_salvar.insignia,
            admin_torneio_salvar.contas_antigas, cardinality(v_pal) > 0)
    returning torneios.id into v_id;
  end if;
  if cardinality(v_pal) > 0 then
    insert into privado.torneio_palavras (torneio, ordem, n, w)
    select v_id, k, privado.normalizar(v_pal[k]), lower(btrim(v_pal[k])) from generate_series(1, cardinality(v_pal)) k;
  else
    insert into privado.torneio_palavras (torneio, ordem, n, w)
    select v_id, row_number() over (), x.n, x.w from (
      select p.n, p.w from privado.palavras_do_dia p
       where ((p.ordem - v_hoje) % v_total + v_total) % v_total > 90
       order by random() limit v_qtd) x;
  end if;
  perform privado.registrar(null, case when admin_torneio_salvar.id is null then 'criar_torneio' else 'editar_torneio' end, btrim(nome), null);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- Encerrar agora (o campeão recebe o prêmio na hora).
create or replace function public.admin_torneio_encerrar(id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  t privado.torneios;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  select * into t from privado.torneios x where x.id = admin_torneio_encerrar.id;
  if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  if now() < t.inicio then return jsonb_build_object('erro', 'nao_comecou'); end if;
  if now() > t.fim then return jsonb_build_object('erro', 'ja_acabou'); end if;
  update privado.torneios x set fim = now() - interval '1 second' where x.id = t.id;
  perform privado.premiar_torneios();
  perform privado.registrar(null, 'encerrar_torneio', t.nome, null);
  return jsonb_build_object('ok', true);
end $$;

-- As palavras de um torneio, na ordem (só o dono; fica no histórico).
create or replace function public.admin_torneio_palavras(id int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_nome text := (select t.nome from privado.torneios t where t.id = admin_torneio_palavras.id);
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if v_nome is null then return jsonb_build_object('erro', 'nao_existe'); end if;
  perform privado.registrar(null, 'ver_palavras_torneio', v_nome, null);
  return (select coalesce(jsonb_agg(p.w order by p.ordem), '[]') from privado.torneio_palavras p where p.torneio = admin_torneio_palavras.id);
end $$;

-- Classificação completa, com o ID de cada um (só o dono).
create or replace function public.admin_torneio_resultado(id int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('posicao', c.posicao, 'nome', coalesce(j.nome, 'Jogador ' || j.id),
            'codigo', j.codigo, 'pontos', c.pontos, 'acertos', c.acertos, 'jogadas', c.jogadas, 'segundos', c.segundos)
            order by c.posicao), '[]')
            from privado.classificacao_torneio(admin_torneio_resultado.id) c join privado.jogadores j on j.id = c.jogador);
end $$;

/* ---------------------------------------------------------------------
   SUGESTÕES E ERROS
   --------------------------------------------------------------------- */

-- Qualquer pessoa pode mandar (com ou sem conta). Limites: 5 por aparelho ou
-- conta por dia, 500 no total por dia; links não são aceitos (spam).
create or replace function public.enviar_mensagem(tipo text, texto text, tecnico jsonb, visitante uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_texto text := btrim(regexp_replace(coalesce(texto, ''), '[\x01-\x08\x0B\x0C\x0E-\x1F]', '', 'g'));
  v_jogador int;
  v_tec jsonb := '{}';
  k text;
begin
  if tipo is null or tipo not in ('sugestao', 'erro', 'outro') then return jsonb_build_object('erro', 'tipo'); end if;
  if char_length(v_texto) < 3 then return jsonb_build_object('erro', 'curto'); end if;
  if char_length(v_texto) > 1000 then return jsonb_build_object('erro', 'longo'); end if;
  if v_texto ~* '(https?://|www\.|\m[a-z0-9-]+\.(com|net|org|io|xyz|ru|br|me|ly|gg|link|site|online|top|info|biz)\M)' then
    return jsonb_build_object('erro', 'link');
  end if;
  -- quem tem conta Google fica identificado (sem criar jogador para quem não tem)
  if auth.uid() is not null then
    select j.id into v_jogador from privado.jogadores j where j.usuario = auth.uid();
  end if;
  if visitante is null and v_jogador is null then return jsonb_build_object('erro', 'sem_aparelho'); end if;
  if (select count(*) from privado.mensagens m
       where m.criado > now() - interval '1 day'
         and (m.visitante = enviar_mensagem.visitante or (v_jogador is not null and m.jogador = v_jogador))) >= 5 then
    return jsonb_build_object('erro', 'limite');
  end if;
  if (select count(*) from privado.mensagens m where m.criado > now() - interval '1 day') >= 500 then
    return jsonb_build_object('erro', 'cheio');
  end if;
  -- dados técnicos: só as chaves esperadas, cada uma curta
  if jsonb_typeof(tecnico) = 'object' then
    foreach k in array array['versao', 'aparelho', 'tela', 'modo', 'visual', 'idioma'] loop
      if tecnico ? k then v_tec := v_tec || jsonb_build_object(k, left(tecnico ->> k, 200)); end if;
    end loop;
  end if;
  insert into privado.mensagens (tipo, texto, tecnico, visitante, jogador)
  values (tipo, v_texto, v_tec, visitante, v_jogador);
  return jsonb_build_object('ok', true);
end $$;

-- Lista para o painel (as mais novas primeiro; até 200).
create or replace function public.admin_mensagens(resolvidas boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.pode('mensagens') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'novas', (select count(*) from privado.mensagens m where not m.lida and not m.resolvida),
    'mensagens', (select coalesce(jsonb_agg(x order by x.criado desc), '[]') from (
      select m.id, m.tipo, m.texto, m.tecnico, m.lida, m.resolvida, m.criado,
             m.resposta, m.respondida_em, m.resposta_vista,
             j.nome as apelido, j.codigo
        from privado.mensagens m left join privado.jogadores j on j.id = m.jogador
       where m.resolvida = coalesce(admin_mensagens.resolvidas, false)
       order by m.criado desc limit 200) x)
  );
end $$;

-- acao: 'lida', 'resolvida', 'reabrir' ou 'apagar'.
create or replace function public.admin_mensagem(id bigint, acao text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.pode('mensagens') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if acao = 'lida' then update privado.mensagens m set lida = true where m.id = admin_mensagem.id;
  elsif acao = 'resolvida' then update privado.mensagens m set resolvida = true, lida = true where m.id = admin_mensagem.id;
  elsif acao = 'reabrir' then update privado.mensagens m set resolvida = false where m.id = admin_mensagem.id;
  elsif acao = 'apagar' then delete from privado.mensagens m where m.id = admin_mensagem.id;
  else return jsonb_build_object('erro', 'acao');
  end if;
  if not found then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- Responder (texto vazio apaga a resposta). A pessoa vê no jogo na próxima vez
-- que abrir: no mesmo aparelho de onde mandou ou, se tinha conta, em qualquer um.
create or replace function public.admin_responder(id bigint, resposta text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v text := nullif(btrim(coalesce(resposta, '')), '');
begin
  if not privado.pode('mensagens') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if char_length(v) > 1000 then return jsonb_build_object('erro', 'longo'); end if;
  update privado.mensagens m
     set resposta = v, respondida_em = case when v is null then null else now() end,
         resposta_vista = false, lida = true
   where m.id = admin_responder.id;
  if not found then return jsonb_build_object('erro', 'nao_encontrada'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- Respostas ainda não vistas para este aparelho (ou para a conta, se entrou).
create or replace function public.minhas_respostas(visitante uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int;
begin
  if auth.uid() is not null then
    select j.id into v_jogador from privado.jogadores j where j.usuario = auth.uid();
  end if;
  if visitante is null and v_jogador is null then return '[]'; end if;
  return (select coalesce(jsonb_agg(x order by x.respondida_em), '[]') from (
    select m.id, m.tipo, m.texto, m.resposta, m.criado, m.respondida_em
      from privado.mensagens m
     where m.resposta is not null and not m.resposta_vista
       and (m.visitante = minhas_respostas.visitante or (v_jogador is not null and m.jogador = v_jogador))
     order by m.respondida_em limit 10) x);
end $$;

-- O jogo avisa que mostrou as respostas (só as do próprio aparelho ou conta).
create or replace function public.marcar_respostas_vistas(visitante uuid, ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int;
begin
  if auth.uid() is not null then
    select j.id into v_jogador from privado.jogadores j where j.usuario = auth.uid();
  end if;
  update privado.mensagens m set resposta_vista = true
   where m.id = any (coalesce(ids, '{}'))
     and (m.visitante = marcar_respostas_vistas.visitante or (v_jogador is not null and m.jogador = v_jogador));
end $$;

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

/* ---------------------------------------------------------------------
   LIMPEZA AUTOMÁTICA (todo dia às 04:15 de Brasília)
   --------------------------------------------------------------------- */

create or replace function privado.limpeza() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- partidas com mais de 30 dias (as estatísticas de cada jogador continuam)
  delete from privado.partidas_dia where dia < privado.hoje() - 30;
  -- visitas anônimas com mais de 90 dias
  delete from privado.visitas where dia < privado.hoje() - 90;
  -- sugestões e erros: resolvidas somem depois de 6 meses; as outras depois de 1 ano
  delete from privado.mensagens where (resolvida and criado < now() - interval '6 months') or criado < now() - interval '1 year';
  -- prêmios dos torneios que acabaram; torneios com mais de 1 ano somem (com as partidas)
  perform privado.premiar_torneios();
  delete from privado.torneios where fim < now() - interval '1 year';
  delete from privado.anuncios where fim < now() - interval '90 days';
  delete from privado.convites where criado < now() - interval '2 minutes';
  perform privado.marcar('ultima_limpeza', to_jsonb(now()));
  -- chaveamentos: os que não lotaram em 7 dias e os que começaram há mais de 60 dias
  delete from privado.chaves where (comecou is null and criado < now() - interval '7 days') or comecou < now() - interval '60 days';
  -- histórico da equipe com mais de 1 ano e avisos já vistos com mais de 90 dias
  delete from privado.registro_equipe where quando < now() - interval '1 year';
  delete from privado.avisos where visto and criado < now() - interval '90 days';
  -- erros do jogo 30 dias depois da última vez
  delete from privado.erros_jogo where ultimo < now() - interval '30 days';
  -- contas anônimas paradas (o jogo não usa, mas se alguém ligar por engano não acumulam)
  delete from auth.users where is_anonymous and created_at < now() - interval '30 days';
end $$;

do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('letrada-limpeza', '15 7 * * *', 'select privado.limpeza()');
exception when others then
  raise notice 'Limpeza automática não agendada (%). No Supabase: Integrations → Cron → Enable, e rode este arquivo de novo.', sqlerrm;
end $$;
