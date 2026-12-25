-- LETRADA — estrutura do servidor, PARTE 3 DE 3.
-- Gerado de estrutura.sql por ferramentas/divide_estrutura.py. Rode as partes EM ORDEM
-- (cada uma numa query nova do SQL Editor). Pode rodar de novo: nada é apagado.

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
  delete from privado.convites where criado < now() - interval '3 minutes';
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

/* ---------------------------------------------------------------------
   APOIOS: quem apoiou, quanto e por onde (Pix com o ID no comentário,
   registrado pelo dono no painel; no futuro, a Play Store). Quem apoiou
   com pelo menos o preço do momento fica "sem anúncios" para sempre e
   todo apoio dá a insígnia de Apoiador. Preço e promoção ficam em
   privado.config ('apoio'), editados no painel.
   --------------------------------------------------------------------- */

alter table privado.jogadores add column if not exists sem_anuncios boolean not null default false;
create table if not exists privado.apoios (
  id bigint generated always as identity primary key,
  jogador int not null references privado.jogadores (id) on delete cascade,
  valor numeric(10, 2) not null check (valor > 0 and valor < 100000),
  origem text not null default 'pix' check (origem in ('pix', 'site', 'playstore')),
  sem_anuncios boolean not null default false,   -- este apoio liberou "sem anúncios"
  quando timestamptz not null default now(),
  autor int references privado.jogadores (id) on delete set null
);
create index if not exists apoios_quando on privado.apoios (quando desc);
create index if not exists apoios_jogador on privado.apoios (jogador);
alter table privado.apoios enable row level security;
insert into privado.config (chave, valor) values ('apoio', '{"preco": 19.99}') on conflict (chave) do nothing;

-- Lançamento (01/01/2027): embaralha de novo, aqui mesmo no banco, as palavras do dia a partir do
-- dia do lançamento. Os dias do beta ficam no começo da lista e só voltam quando ela der a volta.
-- Roda uma vez só (marca 'embaralhou_lancamento') e só antes do lançamento: depois disso, embaralhar
-- trocaria palavras de dias que já existem. Lista vazia (banco novo): não faz nada nem marca.
create or replace function privado.embaralhar_lancamento() returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_l int := privado.dia_lancamento();
  v_n int;
begin
  if privado.hoje() >= v_l or exists (select 1 from privado.config c where c.chave = 'embaralhou_lancamento')
     or not exists (select 1 from privado.palavras_do_dia p where p.ordem >= v_l) then
    return 0;
  end if;
  create temp table novas on commit drop as
    select (row_number() over (order by random()) + v_l - 1)::int as ordem, p.n, p.w
      from privado.palavras_do_dia p where p.ordem >= v_l;
  get diagnostics v_n = row_count;
  delete from privado.palavras_do_dia p where p.ordem >= v_l;
  insert into privado.palavras_do_dia (ordem, n, w) select x.ordem, x.n, x.w from novas x;
  insert into privado.config (chave, valor) values ('embaralhou_lancamento', jsonb_build_object('palavras', v_n));
  drop table novas;
  return v_n;
end $$;
revoke all on function privado.embaralhar_lancamento() from public, anon, authenticated;
select privado.embaralhar_lancamento();

-- Preço de "sem anúncios" agora: {preco, promo (só durante a promoção), promo_ate, vale}.
-- As datas da promoção são dias inteiros no horário de Brasília.
-- Promoções de "sem anúncios" (agendadas, no ar e encerradas).
create table if not exists privado.promocoes (
  id bigint generated always as identity primary key,
  de date not null,
  ate date not null,
  preco numeric(10, 2) not null,
  promo numeric(10, 2) not null,
  criado timestamptz not null default now()
);
alter table privado.promocoes enable row level security;
-- Cada promoção tem nome, o aviso que aparece no jogo enquanto ela está no ar (faixa com visual
-- próprio, animada), se mostra a contagem regressiva, o estilo da animação e quantas pessoas
-- viram, clicaram e fecharam o aviso (contado uma vez por aparelho).
alter table privado.promocoes add column if not exists nome text check (char_length(nome) <= 40);
alter table privado.promocoes add column if not exists aviso text check (char_length(aviso) <= 120);
alter table privado.promocoes add column if not exists contagem boolean not null default true;
alter table privado.promocoes add column if not exists estilo text not null default 'festa' check (estilo in ('festa', 'brilho', 'simples'));
alter table privado.promocoes add column if not exists vistos int not null default 0;
alter table privado.promocoes add column if not exists cliques int not null default 0;
alter table privado.promocoes add column if not exists fechados int not null default 0;
-- prévia: o aviso pode começar alguns dias antes ("começa em 2 dias"), com texto próprio
alter table privado.promocoes add column if not exists antecedencia smallint not null default 0 check (antecedencia between 0 and 7);
alter table privado.promocoes add column if not exists previa text check (char_length(previa) <= 120);

-- A promoção no ar agora (de 0h do primeiro dia até 0h depois do último, horário de Brasília).
create or replace function privado.promocao_no_ar() returns privado.promocoes
language sql stable security definer set search_path = '' as $$
  select p.* from privado.promocoes p
   where now() >= (p.de::timestamp at time zone 'America/Sao_Paulo')
     and now() < ((p.ate + 1)::timestamp at time zone 'America/Sao_Paulo')
   order by p.de desc, p.id desc limit 1
$$;

-- Preço de "sem anúncios" agora e, se houver promoção no ar, ela e o aviso dela (para o jogo).
create or replace function privado.preco_apoio_agora() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_preco numeric := (select (c.valor->>'preco')::numeric from privado.config c where c.chave = 'apoio');
  p privado.promocoes := privado.promocao_no_ar();
  v_promo numeric := case when p.id is not null and p.promo < v_preco then p.promo end;
begin
  return jsonb_build_object('preco', v_preco, 'promo', v_promo, 'promo_ate', case when v_promo is not null then p.ate end,
    'vale', coalesce(v_promo, v_preco),
    'aviso', case when v_promo is not null and nullif(btrim(coalesce(p.aviso, '')), '') is not null then jsonb_build_object(
      'id', p.id, 'texto', p.aviso, 'nome', p.nome, 'contagem', p.contagem, 'estilo', p.estilo,
      'fim', ((p.ate + 1)::timestamp at time zone 'America/Sao_Paulo')) end,
    -- sem promoção no ar: a próxima que pediu aviso antecipado e já está dentro do prazo
    'previa', case when v_promo is null then (
      select jsonb_build_object('id', q.id, 'texto', coalesce(nullif(btrim(coalesce(q.previa, '')), ''), q.aviso), 'nome', q.nome,
                                'estilo', q.estilo, 'promo', q.promo, 'preco', v_preco,
                                'inicio', (q.de::timestamp at time zone 'America/Sao_Paulo'))
        from privado.promocoes q
       where q.antecedencia > 0 and q.promo < v_preco
         and now() < (q.de::timestamp at time zone 'America/Sao_Paulo')
         and now() >= ((q.de - q.antecedencia)::timestamp at time zone 'America/Sao_Paulo')
         and nullif(btrim(coalesce(q.previa, q.aviso, '')), '') is not null
       order by q.de limit 1) end);
end $$;

-- Para o jogo mostrar o preço na janela de apoio (sem conta também).
create or replace function public.preco_apoio() returns jsonb
language sql stable security definer set search_path = '' as $$
  select privado.preco_apoio_agora()
$$;

-- O dono registra um apoio pelo ID do jogador (o que veio no comentário do Pix).
create or replace function public.admin_apoio_registrar(codigo text, valor numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador privado.jogadores;
  v_vale numeric := (privado.preco_apoio_agora()->>'vale')::numeric;
  v_valor numeric := round(admin_apoio_registrar.valor, 2);
  v_livre boolean;
  v_insignia int := (select i.id from privado.insignias i where i.nome = 'Apoiador');
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if v_valor is null or v_valor <= 0 or v_valor >= 100000 then return jsonb_build_object('erro', 'valor'); end if;
  select * into v_jogador from privado.jogadores j
   where j.codigo = upper(regexp_replace(coalesce(admin_apoio_registrar.codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_jogador.id is null then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  v_livre := v_valor >= v_vale;
  insert into privado.apoios (jogador, valor, origem, sem_anuncios, autor)
  values (v_jogador.id, v_valor, 'pix', v_livre, privado.autor());
  if v_livre then update privado.jogadores set sem_anuncios = true where id = v_jogador.id; end if;
  if v_insignia is not null then
    insert into privado.jogador_insignias (jogador, insignia) values (v_jogador.id, v_insignia) on conflict do nothing;
  end if;
  perform privado.registrar(v_jogador.id, 'apoio', 'R$ ' || replace(to_char(v_valor, 'FM999990.00'), '.', ','), null);
  insert into privado.avisos (jogador, texto, tipo)
  values (v_jogador.id, 'Obrigado pelo apoio! 💛 Você ganhou a insígnia de Apoiador e o tema Dourado.'
          || case when v_livre or v_jogador.sem_anuncios then ' E não vai mais ver anúncios no Letrada.' else '' end, 'premio');
  return jsonb_build_object('ok', true, 'nome', coalesce(v_jogador.nome, 'Jogador ' || v_jogador.id), 'codigo', v_jogador.codigo,
                            'sem_anuncios', v_livre or v_jogador.sem_anuncios, 'liberou_agora', v_livre and not v_jogador.sem_anuncios);
end $$;

-- Preço e promoção (só o dono). Promoção: preço menor que o normal, entre duas datas (até 60 dias).
create or replace function public.admin_apoio_preco(preco numeric, promo numeric default null, promo_de date default null,
                                                    promo_ate date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if preco is null or preco < 1 or preco > 1000 then return jsonb_build_object('erro', 'preco'); end if;
  if promo is not null and (promo < 1 or promo >= preco or promo_de is null or promo_ate is null
                            or promo_ate < promo_de or promo_ate > promo_de + 60) then
    return jsonb_build_object('erro', 'promo');
  end if;
  update privado.config
     set valor = jsonb_build_object('preco', round(preco, 2), 'promo', round(promo, 2), 'promo_de', promo_de, 'promo_ate', promo_ate,
                                    'meta', valor->'meta'),
         atualizado = now()
   where chave = 'apoio';
  -- promoção rápida (sem aviso): substitui as que cairiam nas mesmas datas. Promoções com aviso,
  -- agendadas e o histórico ficam em admin_promocao_salvar (painel → Finanças → Promoções).
  if promo is not null then
    delete from privado.promocoes p where p.de <= admin_apoio_preco.promo_ate and p.ate >= admin_apoio_preco.promo_de;
    insert into privado.promocoes (de, ate, preco, promo) values (promo_de, promo_ate, round(preco, 2), round(promo, 2));
  end if;
  perform privado.registrar(null, 'preco_apoio', 'R$ ' || replace(to_char(round(preco, 2), 'FM999990.00'), '.', ',')
          || coalesce(' · promoção R$ ' || replace(to_char(round(promo, 2), 'FM999990.00'), '.', ',')
                      || ' de ' || to_char(promo_de, 'DD/MM') || ' a ' || to_char(promo_ate, 'DD/MM'), ''), null);
  return jsonb_build_object('ok', true, 'preco', privado.preco_apoio_agora());
end $$;

-- Cria (id vazio) ou edita uma promoção, com o aviso dela. Não pode sobrepor outra, durar mais de
-- 60 dias nem custar o mesmo ou mais que o preço normal.
create or replace function public.admin_promocao_salvar(id bigint, nome text, de date, ate date, promo numeric,
                                                        aviso text default null, contagem boolean default true, estilo text default 'festa',
                                                        antecedencia int default 0, previa text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_preco numeric := (select (c.valor->>'preco')::numeric from privado.config c where c.chave = 'apoio');
  v_nome text := nullif(btrim(coalesce(admin_promocao_salvar.nome, '')), '');
  v_aviso text := nullif(btrim(coalesce(admin_promocao_salvar.aviso, '')), '');
  v_previa text := nullif(btrim(coalesce(admin_promocao_salvar.previa, '')), '');
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if admin_promocao_salvar.promo is null or admin_promocao_salvar.promo < 1 or admin_promocao_salvar.promo >= v_preco
     or admin_promocao_salvar.de is null or admin_promocao_salvar.ate is null or admin_promocao_salvar.ate < admin_promocao_salvar.de
     or admin_promocao_salvar.ate > admin_promocao_salvar.de + 60 then
    return jsonb_build_object('erro', 'promo');
  end if;
  if char_length(v_nome) > 40 or char_length(v_aviso) > 120 or char_length(v_previa) > 120
     or coalesce(admin_promocao_salvar.antecedencia, 0) not between 0 and 7
     or coalesce(admin_promocao_salvar.estilo, 'festa') not in ('festa', 'brilho', 'simples') then
    return jsonb_build_object('erro', 'dados');
  end if;
  if exists (select 1 from privado.promocoes p where p.id is distinct from admin_promocao_salvar.id
               and p.de <= admin_promocao_salvar.ate and p.ate >= admin_promocao_salvar.de) then
    return jsonb_build_object('erro', 'sobrepoe');
  end if;
  if admin_promocao_salvar.id is null then
    insert into privado.promocoes (de, ate, preco, promo, nome, aviso, contagem, estilo, antecedencia, previa)
    values (admin_promocao_salvar.de, admin_promocao_salvar.ate, v_preco, round(admin_promocao_salvar.promo, 2), v_nome, v_aviso,
            coalesce(admin_promocao_salvar.contagem, true), coalesce(admin_promocao_salvar.estilo, 'festa'),
            coalesce(admin_promocao_salvar.antecedencia, 0), v_previa);
  else
    update privado.promocoes p set de = admin_promocao_salvar.de, ate = admin_promocao_salvar.ate, preco = v_preco,
           promo = round(admin_promocao_salvar.promo, 2), nome = v_nome, aviso = v_aviso,
           contagem = coalesce(admin_promocao_salvar.contagem, true), estilo = coalesce(admin_promocao_salvar.estilo, 'festa'),
           antecedencia = coalesce(admin_promocao_salvar.antecedencia, 0), previa = v_previa
     where p.id = admin_promocao_salvar.id;
    if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  end if;
  perform privado.registrar(null, 'promocao', coalesce(v_nome, 'Promoção') || ': R$ ' || replace(to_char(round(admin_promocao_salvar.promo, 2), 'FM999990.00'), '.', ',')
          || ' de ' || to_char(admin_promocao_salvar.de, 'DD/MM') || ' a ' || to_char(admin_promocao_salvar.ate, 'DD/MM'), null);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_promocao_apagar(id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  delete from privado.promocoes p where p.id = admin_promocao_apagar.id;
  return jsonb_build_object('ok', true);
end $$;

-- Promoções para o painel: agendadas, no ar e encerradas, com o aviso e os números de cada uma.
create or replace function public.admin_promocoes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object('hoje', v_hoje, 'agora', privado.preco_apoio_agora(),
    'lista', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'nome', p.nome, 'de', p.de, 'ate', p.ate, 'preco', p.preco, 'promo', p.promo,
        'aviso', p.aviso, 'contagem', p.contagem, 'estilo', p.estilo, 'antecedencia', p.antecedencia, 'previa', p.previa, 'vistos', p.vistos, 'cliques', p.cliques, 'fechados', p.fechados,
        'situacao', case when v_hoje < p.de then 'agendada' when v_hoje > p.ate then 'encerrada' else 'no_ar' end,
        'apoios', (select count(*) from privado.apoios a where (a.quando at time zone 'America/Sao_Paulo')::date between p.de and p.ate),
        'receita', (select coalesce(sum(a.valor), 0) from privado.apoios a where (a.quando at time zone 'America/Sao_Paulo')::date between p.de and p.ate),
        'sem_anuncios', (select count(*) from privado.apoios a where a.sem_anuncios and (a.quando at time zone 'America/Sao_Paulo')::date between p.de and p.ate),
        'dias', greatest(0, least(p.ate, v_hoje) - p.de + 1),
        'antes_por_dia', round((select count(*) from privado.apoios a
                    where (a.quando at time zone 'America/Sao_Paulo')::date between p.de - 30 and p.de - 1)::numeric / 30, 2)
      ) order by p.de desc), '[]') from privado.promocoes p));
end $$;

-- O jogo conta quem viu, clicou e fechou o aviso da promoção (uma vez por aparelho; só a que está no ar).
create or replace function public.promo_evento(id bigint, evento text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p privado.promocoes := privado.promocao_no_ar();
begin
  if p.id is null or p.id <> promo_evento.id then return; end if;
  update privado.promocoes x
     set vistos = x.vistos + (promo_evento.evento = 'visto')::int,
         cliques = x.cliques + (promo_evento.evento = 'clique')::int,
         fechados = x.fechados + (promo_evento.evento = 'fechou')::int
   where x.id = p.id and x.vistos < 1000000;
end $$;

-- Para o painel: preço, totais e os últimos apoios (só o dono).
create or replace function public.admin_apoios() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'config', (select valor from privado.config where chave = 'apoio'),
    'agora', privado.preco_apoio_agora(),
    'total', (select coalesce(sum(valor), 0) from privado.apoios),
    'total_mes', (select coalesce(sum(valor), 0) from privado.apoios
                   where quando >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'),
    'quantos', (select count(*) from privado.apoios),
    'sem_anuncios', (select count(*) from privado.jogadores where sem_anuncios),
    'por_origem', (select coalesce(jsonb_object_agg(origem, soma), '{}') from (select origem, sum(valor) as soma from privado.apoios group by origem) o),
    'ultimos', (select coalesce(jsonb_agg(x order by x.quando desc), '[]') from (
        select a.quando, a.valor, a.origem, a.sem_anuncios, coalesce(j.nome, 'Jogador ' || j.id) as nome, j.codigo
          from privado.apoios a join privado.jogadores j on j.id = a.jogador
         order by a.quando desc limit 50) x));
end $$;

/* ---------------------------------------------------------------------
   FINANÇAS DO PAINEL (só o dono): o que o AdSense pagou em cada mês e os
   custos (domínio, Play Store...), para a aba Apoios mostrar receita,
   custos e lucro. As promoções ficam registradas para medir o efeito.
   --------------------------------------------------------------------- */

create table if not exists privado.financas (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('anuncios', 'custo')),
  dia date not null,                              -- anúncios: o 1º dia do mês a que se refere
  descricao text check (char_length(descricao) <= 80),
  valor numeric(10, 2) not null check (valor > 0 and valor < 1000000),
  criado timestamptz not null default now()
);
create unique index if not exists financas_anuncios_mes on privado.financas (dia) where tipo = 'anuncios';
-- 'receita': outras entradas (patrocínio, venda, prêmio...), além de apoios e AdSense
alter table privado.financas drop constraint if exists financas_tipo_check;
alter table privado.financas add constraint financas_tipo_check check (tipo in ('anuncios', 'custo', 'receita'));
-- categoria do custo, para o Balanço do painel separar e poder desconsiderar um tipo de gasto
-- de quanto em quanto tempo o gasto se repete: 'anual' pode ser diluído em 12 meses no Balanço
alter table privado.financas add column if not exists recorrencia text not null default 'unico'
  check (recorrencia in ('unico', 'mensal', 'anual'));
alter table privado.financas add column if not exists categoria text not null default 'outros'
  check (categoria in ('dominio', 'servidor', 'loja', 'divulgacao', 'ferramentas', 'impostos', 'outros'));
alter table privado.financas enable row level security;


-- Lança o que o AdSense pagou num mês (substitui, se já tinha) ou um custo.
drop function if exists public.admin_financas_salvar(text, date, numeric, text);
drop function if exists public.admin_financas_salvar(text, date, numeric, text, text);
create or replace function public.admin_financas_salvar(tipo text, dia date, valor numeric, descricao text default null,
                                                        categoria text default 'outros', recorrencia text default 'unico') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_dia date := case when admin_financas_salvar.tipo = 'anuncios' then date_trunc('month', admin_financas_salvar.dia)::date
                     else admin_financas_salvar.dia end;
  v_desc text := nullif(btrim(coalesce(admin_financas_salvar.descricao, '')), '');
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if admin_financas_salvar.tipo not in ('anuncios', 'custo', 'receita') or v_dia is null
     or admin_financas_salvar.valor is null or admin_financas_salvar.valor <= 0 or admin_financas_salvar.valor >= 1000000 then
    return jsonb_build_object('erro', 'valor');
  end if;
  if admin_financas_salvar.tipo in ('custo', 'receita') and (v_desc is null or char_length(v_desc) > 80) then return jsonb_build_object('erro', 'descricao'); end if;
  if coalesce(admin_financas_salvar.categoria, 'outros') not in ('dominio', 'servidor', 'loja', 'divulgacao', 'ferramentas', 'impostos', 'outros')
     or coalesce(admin_financas_salvar.recorrencia, 'unico') not in ('unico', 'mensal', 'anual') then return jsonb_build_object('erro', 'dados'); end if;
  if admin_financas_salvar.tipo = 'anuncios' then
    delete from privado.financas f where f.tipo = 'anuncios' and f.dia = v_dia;
  end if;
  insert into privado.financas (tipo, dia, descricao, valor, categoria, recorrencia)
  values (admin_financas_salvar.tipo, v_dia, v_desc, round(admin_financas_salvar.valor, 2),
          case when admin_financas_salvar.tipo = 'custo' then coalesce(admin_financas_salvar.categoria, 'outros') else 'outros' end,
          case when admin_financas_salvar.tipo = 'custo' then coalesce(admin_financas_salvar.recorrencia, 'unico') else 'unico' end);
  return jsonb_build_object('ok', true);
end $$;

-- Corrige um lançamento (data, valor, descrição, categoria, frequência). O tipo não muda: para
-- trocar o tipo, apague e lance de novo. AdSense: a data vira o mês; não pode cair num mês já lançado.
create or replace function public.admin_financas_editar(id bigint, dia date, valor numeric, descricao text default null,
                                                        categoria text default 'outros', recorrencia text default 'unico') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  f privado.financas;
  v_dia date;
  v_desc text := nullif(btrim(coalesce(admin_financas_editar.descricao, '')), '');
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  select * into f from privado.financas x where x.id = admin_financas_editar.id;
  if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  v_dia := case when f.tipo = 'anuncios' then date_trunc('month', admin_financas_editar.dia)::date else admin_financas_editar.dia end;
  if v_dia is null or admin_financas_editar.valor is null or admin_financas_editar.valor <= 0 or admin_financas_editar.valor >= 1000000 then
    return jsonb_build_object('erro', 'valor');
  end if;
  if f.tipo in ('custo', 'receita') and (v_desc is null or char_length(v_desc) > 80) then return jsonb_build_object('erro', 'descricao'); end if;
  if coalesce(admin_financas_editar.categoria, 'outros') not in ('dominio', 'servidor', 'loja', 'divulgacao', 'ferramentas', 'impostos', 'outros')
     or coalesce(admin_financas_editar.recorrencia, 'unico') not in ('unico', 'mensal', 'anual') then return jsonb_build_object('erro', 'dados'); end if;
  if f.tipo = 'anuncios' and exists (select 1 from privado.financas x where x.tipo = 'anuncios' and x.dia = v_dia and x.id <> f.id) then
    return jsonb_build_object('erro', 'mes_ja_lancado');
  end if;
  update privado.financas x
     set dia = v_dia, valor = round(admin_financas_editar.valor, 2),
         descricao = case when f.tipo = 'anuncios' then null else v_desc end,
         categoria = case when f.tipo = 'custo' then coalesce(admin_financas_editar.categoria, 'outros') else 'outros' end,
         recorrencia = case when f.tipo = 'custo' then coalesce(admin_financas_editar.recorrencia, 'unico') else 'unico' end
   where x.id = f.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_financas_apagar(id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  delete from privado.financas f where f.id = admin_financas_apagar.id;
  if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- Meta de receita do mês (apoios + anúncios), para a barra de progresso. 0 tira a meta.
create or replace function public.admin_apoio_meta(meta numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if meta is null or meta < 0 or meta >= 1000000 then return jsonb_build_object('erro', 'valor'); end if;
  update privado.config set valor = valor || jsonb_build_object('meta', nullif(round(meta, 2), 0)), atualizado = now() where chave = 'apoio';
  return jsonb_build_object('ok', true);
end $$;

-- Tudo o que a aba Apoios mostra além do resumo: os últimos 12 meses (apoios, anúncios
-- e custos), métricas, o efeito de cada promoção e os lançamentos.
create or replace function public.admin_financas() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_inicio date := (date_trunc('month', now() at time zone 'America/Sao_Paulo') - interval '11 months')::date;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'meta', (select (valor->>'meta')::numeric from privado.config where chave = 'apoio'),
    'meses', (select coalesce(jsonb_agg(jsonb_build_object(
        'mes', to_char(m, 'YYYY-MM'),
        'apoios', (select coalesce(sum(a.valor), 0) from privado.apoios a
                    where date_trunc('month', a.quando at time zone 'America/Sao_Paulo') = m),
        'apoiadores', (select count(distinct a.jogador) from privado.apoios a
                        where date_trunc('month', a.quando at time zone 'America/Sao_Paulo') = m),
        'anuncios', (select coalesce(sum(f.valor), 0) from privado.financas f where f.tipo = 'anuncios' and f.dia = m::date),
        'anuncios_lancado', exists (select 1 from privado.financas f where f.tipo = 'anuncios' and f.dia = m::date),
        'outras', (select coalesce(sum(f.valor), 0) from privado.financas f where f.tipo = 'receita' and date_trunc('month', f.dia) = m),
        'custos', (select coalesce(sum(f.valor), 0) from privado.financas f where f.tipo = 'custo' and date_trunc('month', f.dia) = m)
      ) order by m), '[]')
      from generate_series(v_inicio::timestamp, date_trunc('month', now() at time zone 'America/Sao_Paulo'), interval '1 month') m),
    'ticket_medio', (select round(avg(valor), 2) from privado.apoios),
    'apoios_sem_anuncios', (select count(*) from privado.apoios where sem_anuncios),
    'apoios_livres', (select count(*) from privado.apoios where not sem_anuncios),
    'apoiadores', (select count(distinct jogador) from privado.apoios),
    'contas', (select count(*) from privado.jogadores where nome is not null),
    'contas_ativas_30d', (select count(*) from privado.jogadores where nome is not null and visto > now() - interval '30 days'),
    'apoiadores_ativos_30d', (select count(distinct a.jogador) from privado.apoios a join privado.jogadores j on j.id = a.jogador
                               where j.visto > now() - interval '30 days'),
    'promocoes', (select coalesce(jsonb_agg(jsonb_build_object(
        'de', p.de, 'ate', p.ate, 'preco', p.preco, 'promo', p.promo,
        'dias', least(p.ate, (now() at time zone 'America/Sao_Paulo')::date) - p.de + 1,
        'apoios', (select count(*) from privado.apoios a
                    where (a.quando at time zone 'America/Sao_Paulo')::date between p.de and p.ate),
        -- para comparar: apoios por dia nos 30 dias antes da promoção
        'antes_por_dia', round((select count(*) from privado.apoios a
                    where (a.quando at time zone 'America/Sao_Paulo')::date between p.de - 30 and p.de - 1)::numeric / 30, 2)
      ) order by p.de desc), '[]')
      from privado.promocoes p where p.de <= (now() at time zone 'America/Sao_Paulo')::date),
    'lancamentos', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'tipo', f.tipo, 'dia', f.dia, 'descricao', f.descricao, 'valor', f.valor, 'categoria', f.categoria, 'recorrencia', f.recorrencia)
                      order by f.dia desc, f.id desc), '[]')
      from (select * from privado.financas order by dia desc, id desc limit 60) f));
end $$;

/* ---------------------------------------------------------------------
   CONTAS A PAGAR (só o dono): serviços que o jogo precisa manter (mensais,
   anuais ou de uma vez só). O painel compara com a receita e mostra quanto
   falta para cobrir cada grupo.
   --------------------------------------------------------------------- */

create table if not exists privado.contas_fixas (
  id bigint generated always as identity primary key,
  nome text not null check (char_length(nome) between 2 and 60),
  valor numeric(10, 2) not null check (valor > 0 and valor < 1000000),
  recorrencia text not null check (recorrencia in ('mensal', 'anual', 'unico')),
  criado timestamptz not null default now()
);
alter table privado.contas_fixas enable row level security;
-- data de renovação (mensal e anual: qualquer vencimento, o próximo é calculado; uma vez: o dia de pagar)
alter table privado.contas_fixas add column if not exists vence date;
alter table privado.contas_fixas add column if not exists comentario text check (char_length(comentario) <= 200);   -- anotação livre (login, plano, onde paga...)
-- até que vencimento já foi lançado como pago (botão "Paguei"): o que venceu depois disso falta lançar
alter table privado.contas_fixas add column if not exists pago date;
alter table privado.contas_fixas add column if not exists categoria text not null default 'outros'
  check (categoria in ('dominio', 'servidor', 'loja', 'divulgacao', 'ferramentas', 'impostos', 'outros'));

-- Próxima renovação a partir de hoje (Brasília). Mensal e anual avançam sozinhas; a de uma vez fica na data (pode já ter passado).
create or replace function privado.proxima_renovacao(p_vence date, p_recorrencia text) returns date
language sql stable set search_path = '' as $$
  select case
    when p_vence is null then null
    when p_recorrencia = 'unico' then p_vence
    else (select (p_vence + (n || case when p_recorrencia = 'mensal' then ' months' else ' years' end)::interval)::date
            from generate_series(0, 1200) n
           where (p_vence + (n || case when p_recorrencia = 'mensal' then ' months' else ' years' end)::interval)::date
                 >= (now() at time zone 'America/Sao_Paulo')::date
           order by n limit 1)
  end
$$;

-- Último vencimento até hoje (o que já passou ou é hoje); null se ainda não venceu nenhuma vez.
create or replace function privado.ultimo_vencimento(p_vence date, p_recorrencia text) returns date
language sql stable set search_path = '' as $$
  select case
    when p_vence is null or p_vence > (now() at time zone 'America/Sao_Paulo')::date then null
    when p_recorrencia = 'unico' then p_vence
    else (select (p_vence + (n || case when p_recorrencia = 'mensal' then ' months' else ' years' end)::interval)::date
            from generate_series(0, 1200) n
           where (p_vence + (n || case when p_recorrencia = 'mensal' then ' months' else ' years' end)::interval)::date
                 <= (now() at time zone 'America/Sao_Paulo')::date
           order by n desc limit 1)
  end
$$;

-- Vencimento que ainda falta lançar como pago: o último que passou (até 30 dias) e ainda não foi
-- lançado. Nas que se repetem, só vencimentos depois de a conta ser cadastrada (os de antes, a
-- pessoa já pagou fora do painel). Null se está tudo lançado.
create or replace function privado.falta_lancar(c privado.contas_fixas) returns date
language sql stable set search_path = '' as $$
  select u from (select privado.ultimo_vencimento(c.vence, c.recorrencia) as u) x
   where x.u is not null and x.u >= (now() at time zone 'America/Sao_Paulo')::date - 30
     and (c.recorrencia = 'unico' or x.u >= (c.criado at time zone 'America/Sao_Paulo')::date)
     and (c.pago is null or c.pago < x.u)
$$;

-- Para o aviso do painel: contas que renovam nos próximos 7 dias e ainda não foram pagas, e as que
-- venceram (até 30 dias) sem ser lançadas como pagas ('lancar': true).
create or replace function privado.contas_vencendo() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('nome', x.nome, 'valor', x.valor, 'renova', x.renova, 'lancar', x.lancar,
                                               'dias', x.renova - (now() at time zone 'America/Sao_Paulo')::date) order by x.renova), '[]')
    from (select c.nome, c.valor, coalesce(privado.falta_lancar(c), privado.proxima_renovacao(c.vence, c.recorrencia)) as renova,
                 privado.falta_lancar(c) is not null as lancar, c.pago
            from privado.contas_fixas c) x
   where x.renova is not null
     and (x.lancar or (x.renova between (now() at time zone 'America/Sao_Paulo')::date and (now() at time zone 'America/Sao_Paulo')::date + 7
                       and (x.pago is null or x.pago < x.renova)))
$$;

-- "Paguei": lança a conta como custo de hoje (com categoria e frequência) e marca o vencimento pago:
-- o que venceu e faltava lançar ou, se nada falta, o próximo (pagamento adiantado).
create or replace function public.admin_conta_paguei(id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c privado.contas_fixas;
  v_venc date;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  select * into c from privado.contas_fixas x where x.id = admin_conta_paguei.id for update;
  if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  v_venc := coalesce(privado.falta_lancar(c), privado.proxima_renovacao(c.vence, c.recorrencia), (now() at time zone 'America/Sao_Paulo')::date);
  insert into privado.financas (tipo, dia, descricao, valor, categoria, recorrencia)
  values ('custo', (now() at time zone 'America/Sao_Paulo')::date, left(c.nome, 80), c.valor, c.categoria, c.recorrencia);
  update privado.contas_fixas x set pago = v_venc where x.id = c.id;
  return jsonb_build_object('ok', true, 'vencimento', v_venc);
end $$;

-- Cria (id vazio) ou edita uma conta a pagar.
drop function if exists public.admin_conta_fixa_salvar(bigint, text, numeric, text);
drop function if exists public.admin_conta_fixa_salvar(bigint, text, numeric, text, date);
drop function if exists public.admin_conta_fixa_salvar(bigint, text, numeric, text, date, text);
create or replace function public.admin_conta_fixa_salvar(id bigint, nome text, valor numeric, recorrencia text, vence date default null,
                                                          comentario text default null, categoria text default 'outros') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_nome text := btrim(coalesce(admin_conta_fixa_salvar.nome, ''));
  v_obs text := nullif(btrim(coalesce(admin_conta_fixa_salvar.comentario, '')), '');
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if char_length(v_nome) not between 2 and 60 then return jsonb_build_object('erro', 'descricao'); end if;
  if admin_conta_fixa_salvar.valor is null or admin_conta_fixa_salvar.valor <= 0 or admin_conta_fixa_salvar.valor >= 1000000 then
    return jsonb_build_object('erro', 'valor');
  end if;
  if admin_conta_fixa_salvar.recorrencia not in ('mensal', 'anual', 'unico') or char_length(v_obs) > 200
     or coalesce(admin_conta_fixa_salvar.categoria, 'outros') not in ('dominio', 'servidor', 'loja', 'divulgacao', 'ferramentas', 'impostos', 'outros') then
    return jsonb_build_object('erro', 'dados');
  end if;
  if admin_conta_fixa_salvar.id is null then
    insert into privado.contas_fixas (nome, valor, recorrencia, vence, comentario, categoria)
    values (v_nome, round(admin_conta_fixa_salvar.valor, 2), admin_conta_fixa_salvar.recorrencia, admin_conta_fixa_salvar.vence, v_obs,
            coalesce(admin_conta_fixa_salvar.categoria, 'outros'));
  else
    update privado.contas_fixas c set nome = v_nome, valor = round(admin_conta_fixa_salvar.valor, 2), recorrencia = admin_conta_fixa_salvar.recorrencia,
                                      vence = admin_conta_fixa_salvar.vence, comentario = v_obs,
                                      categoria = coalesce(admin_conta_fixa_salvar.categoria, 'outros')
     where c.id = admin_conta_fixa_salvar.id;
    if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Balanço (só o dono): tudo o que entrou e saiu entre duas datas (Brasília), lançamento por lançamento,
-- para o painel somar por mês, trimestre e ano e deixar desconsiderar gastos. 'primeiro' = o dia do
-- lançamento mais antigo (para o período "Tudo").
create or replace function public.admin_extrato(de date, ate date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if de is null or ate is null or ate < de or ate - de > 3700 then return jsonb_build_object('erro', 'dados'); end if;
  return jsonb_build_object(
    'apoios', (select coalesce(jsonb_agg(jsonb_build_object('dia', (a.quando at time zone 'America/Sao_Paulo')::date, 'valor', a.valor,
                 'sem_anuncios', a.sem_anuncios) order by a.quando), '[]')
                 from privado.apoios a where (a.quando at time zone 'America/Sao_Paulo')::date between de and ate),
    'financas', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'tipo', f.tipo, 'dia', f.dia, 'descricao', f.descricao,
                 'categoria', f.categoria, 'recorrencia', f.recorrencia, 'valor', f.valor) order by f.dia, f.id), '[]')
                 from privado.financas f where f.dia between de and ate),
    'primeiro', least((select min((a.quando at time zone 'America/Sao_Paulo')::date) from privado.apoios a),
                      (select min(f.dia) from privado.financas f)),
    'hoje', (now() at time zone 'America/Sao_Paulo')::date);
end $$;

create or replace function public.admin_conta_fixa_apagar(id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  delete from privado.contas_fixas c where c.id = admin_conta_fixa_apagar.id;
  if not found then return jsonb_build_object('erro', 'nao_existe'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- O que o painel compara com as contas: receita do mês, do ano e o lucro acumulado.
create or replace function public.admin_contas_fixas() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_mes timestamp := date_trunc('month', now() at time zone 'America/Sao_Paulo');
  v_ano timestamp := date_trunc('year', now() at time zone 'America/Sao_Paulo');
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'contas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'valor', c.valor, 'recorrencia', c.recorrencia,
                 'vence', c.vence, 'renova', privado.proxima_renovacao(c.vence, c.recorrencia), 'comentario', c.comentario, 'categoria', c.categoria,
                 'pago', c.pago, 'lancar', privado.falta_lancar(c))
                 order by c.recorrencia, c.valor desc), '[]') from privado.contas_fixas c),
    'hoje', (now() at time zone 'America/Sao_Paulo')::date,
    'receita_mes', (select coalesce(sum(a.valor), 0) from privado.apoios a where a.quando at time zone 'America/Sao_Paulo' >= v_mes)
                   + (select coalesce(sum(f.valor), 0) from privado.financas f where f.tipo = 'anuncios' and f.dia = v_mes::date)
                   + (select coalesce(sum(f.valor), 0) from privado.financas f where f.tipo = 'receita' and f.dia >= v_mes::date),
    'receita_ano', (select coalesce(sum(a.valor), 0) from privado.apoios a where a.quando at time zone 'America/Sao_Paulo' >= v_ano)
                   + (select coalesce(sum(f.valor), 0) from privado.financas f where f.tipo in ('anuncios', 'receita') and f.dia >= v_ano::date),
    'lucro_total', (select coalesce(sum(a.valor), 0) from privado.apoios a)
                   + (select coalesce(sum(f.valor), 0) from privado.financas f where f.tipo in ('anuncios', 'receita'))
                   - (select coalesce(sum(f.valor), 0) from privado.financas f where f.tipo = 'custo'));
end $$;

/* ---------------------------------------------------------------------
   ERROS DO JOGO: o jogo avisa sozinho quando dá erro de programação
   (mensagem, arquivo e linha, versão e tipo de aparelho; nada da pessoa).
   Iguais se juntam numa linha por versão (contador). Só o dono vê, no
   painel → Erros. Somem 30 dias depois da última vez.
   --------------------------------------------------------------------- */

create table if not exists privado.erros_jogo (
  id bigint generated always as identity primary key,
  assinatura text not null,
  versao text not null,
  mensagem text not null,
  onde text not null default '',
  vezes int not null default 1,
  aparelhos jsonb not null default '{}'::jsonb,
  primeiro timestamptz not null default now(),
  ultimo timestamptz not null default now(),
  resolvido boolean not null default false,
  unique (assinatura, versao)
);
alter table privado.erros_jogo enable row level security;
create index if not exists erros_jogo_ultimo on privado.erros_jogo (ultimo);

-- Chamado pelo jogo (sem conta também). Limites: textos curtos, 300 erros diferentes por dia.
create or replace function public.registrar_erro(mensagem text, onde text, versao text, aparelho text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_msg text := left(regexp_replace(coalesce(mensagem, ''), '\s+', ' ', 'g'), 300);
  v_onde text := left(coalesce(onde, ''), 200);
  v_ver text := case when versao ~ '^[0-9]{1,3}(\.[0-9]{1,3}){1,2}$' then versao else 'desconhecida' end;
  v_apar text := coalesce(nullif(left(regexp_replace(coalesce(aparelho, ''), '[^A-Za-z ·]', '', 'g'), 40), ''), 'Outro');
  v_assin text;
begin
  if btrim(v_msg) = '' then return; end if;
  -- números mudam de um aparelho para outro (posição, tamanho): não separam erros iguais
  v_assin := md5(regexp_replace(v_msg, '[0-9]+', '#', 'g') || '|' || regexp_replace(v_onde, ':[0-9]+:[0-9]+$', ''));
  if not exists (select 1 from privado.erros_jogo e where e.assinatura = v_assin and e.versao = v_ver)
     and (select count(*) from privado.erros_jogo e where e.primeiro > now() - interval '1 day') >= 300 then
    return;
  end if;
  insert into privado.erros_jogo as e (assinatura, versao, mensagem, onde, aparelhos)
  values (v_assin, v_ver, v_msg, v_onde, jsonb_build_object(v_apar, 1))
  on conflict on constraint erros_jogo_assinatura_versao_key do update
    set vezes = least(e.vezes + 1, 1000000), ultimo = now(), onde = excluded.onde,
        aparelhos = case when jsonb_typeof(e.aparelhos -> v_apar) is null and (select count(*) from jsonb_object_keys(e.aparelhos)) >= 12
                         then e.aparelhos
                         else jsonb_set(e.aparelhos, array[v_apar], to_jsonb(least(coalesce((e.aparelhos ->> v_apar)::int, 0) + 1, 1000000))) end;
end $$;

-- Erros dos últimos 30 dias, juntos pela assinatura (todas as versões), mais recentes primeiro (só o dono).
create or replace function public.admin_erros() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object('itens', (
    select coalesce(jsonb_agg(x order by x.resolvido, x.ultimo desc), '[]'::jsonb) from (
      select e.assinatura, (array_agg(e.mensagem order by e.ultimo desc))[1] as mensagem,
             (array_agg(e.onde order by e.ultimo desc))[1] as onde, sum(e.vezes)::bigint as vezes,
             jsonb_agg(jsonb_build_object('versao', e.versao, 'vezes', e.vezes) order by e.ultimo desc) as versoes,
             min(e.primeiro) as primeiro, max(e.ultimo) as ultimo, bool_and(e.resolvido) as resolvido,
             (select coalesce(jsonb_object_agg(a.k, a.s), '{}'::jsonb) from (
                select j.key as k, sum(j.value::bigint) as s from privado.erros_jogo e2, jsonb_each_text(e2.aparelhos) j
                 where e2.assinatura = e.assinatura group by j.key) a) as aparelhos
        from privado.erros_jogo e
       group by e.assinatura
       order by bool_and(e.resolvido), max(e.ultimo) desc
       limit 100) x),
    'novos', privado.erros_novos());
end $$;

-- Quantos erros diferentes, ainda não resolvidos, apareceram nas últimas 24 h.
create or replace function privado.erros_novos() returns int
language sql stable security definer set search_path = '' as $$
  select count(distinct e.assinatura)::int from privado.erros_jogo e where not e.resolvido and e.ultimo > now() - interval '24 hours'
$$;

-- Marcar um erro (todas as versões) como resolvido ou não; ou apagar os resolvidos (só o dono).
create or replace function public.admin_erro(assinatura text, acao text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  if acao = 'apagar_resolvidos' then
    delete from privado.erros_jogo e where e.resolvido;
    get diagnostics n = row_count;
    return jsonb_build_object('ok', true, 'apagados', n);
  end if;
  if acao not in ('resolver', 'reabrir') then return jsonb_build_object('erro', 'dados'); end if;
  update privado.erros_jogo e set resolvido = (acao = 'resolver') where e.assinatura = admin_erro.assinatura;
  get diagnostics n = row_count;
  if n = 0 then return jsonb_build_object('erro', 'nao_encontrado'); end if;
  return jsonb_build_object('ok', true);
end $$;

/* ---------------------------------------------------------------------
   PERMISSÕES
   Por padrão o Supabase deixa qualquer um chamar funções novas; aqui
   fica só o necessário.
   --------------------------------------------------------------------- */

revoke execute on all functions in schema privado from public;
do $$ begin
  execute 'revoke execute on all functions in schema privado from anon, authenticated';

  execute 'revoke execute on function public.conferir_dia(text[], uuid), public.jogar_dia(text, timestamptz), public.partida_de_hoje(),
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
    public.votar(int, int, uuid),
    public.preco_apoio(), public.admin_apoio_registrar(text, numeric), public.admin_apoio_preco(numeric, numeric, date, date), public.admin_apoios(),
    public.admin_financas_salvar(text, date, numeric, text, text, text), public.admin_financas_apagar(bigint), public.admin_financas_editar(bigint, date, numeric, text, text, text), public.admin_apoio_meta(numeric), public.admin_financas(),
    public.admin_conta_fixa_salvar(bigint, text, numeric, text, date, text, text), public.admin_conta_fixa_apagar(bigint), public.admin_contas_fixas(),
    public.registrar_erro(text, text, text, text), public.admin_erros(), public.admin_erro(text, text), public.admin_extrato(date, date), public.admin_conta_paguei(bigint),
    public.admin_promocao_salvar(bigint, text, date, date, numeric, text, boolean, text, int, text), public.admin_promocao_apagar(bigint), public.admin_promocoes(),
    public.promo_evento(bigint, text), public.confirmar_aviso(text, text)
    from public, anon, authenticated';

  -- sem conta
  execute 'grant execute on function public.conferir_dia(text[], uuid), public.registrar_visita(uuid),
    public.ranking_do_dia(int, boolean), public.ranking_da_semana(boolean), public.ranking_do_mes(boolean),
    public.ranking_de_sequencias(boolean), public.enviar_mensagem(text, text, jsonb, uuid),
    public.minhas_respostas(uuid), public.marcar_respostas_vistas(uuid, bigint[]), public.cartao(int), public.cartao_codigo(text),
    public.torneios(), public.ranking_torneio(int), public.anuncios(), public.aparencias(), public.votar(int, int, uuid),
    public.preco_apoio(), public.registrar_erro(text, text, text, text), public.promo_evento(bigint, text) to anon, authenticated';
  -- com conta Google
  execute 'grant execute on function public.jogar_dia(text, timestamptz), public.partida_de_hoje(), public.meu_perfil(),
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
    public.admin_mensagens(boolean), public.admin_mensagem(bigint, text), public.admin_responder(bigint, text),
    public.admin_apoio_registrar(text, numeric), public.admin_apoio_preco(numeric, numeric, date, date), public.admin_apoios(),
    public.admin_financas_salvar(text, date, numeric, text, text, text), public.admin_financas_apagar(bigint), public.admin_financas_editar(bigint, date, numeric, text, text, text), public.admin_apoio_meta(numeric), public.admin_financas(),
    public.admin_conta_fixa_salvar(bigint, text, numeric, text, date, text, text), public.admin_conta_fixa_apagar(bigint), public.admin_contas_fixas(),
    public.admin_erros(), public.admin_erro(text, text), public.admin_extrato(date, date), public.admin_conta_paguei(bigint),
    public.admin_promocao_salvar(bigint, text, date, date, numeric, text, boolean, text, int, text), public.admin_promocao_apagar(bigint), public.admin_promocoes(),
    public.confirmar_aviso(text, text) to authenticated';
end $$;
