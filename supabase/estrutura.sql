-- =====================================================================
-- LETRADA — estrutura do servidor (Supabase)
--
-- Como usar: no painel do Supabase, abra SQL Editor → New query, cole este
-- arquivo inteiro e clique em Run. Depois faça o mesmo com palavras.sql e
-- com diarias.sql (veja o LEIAME.md desta pasta). Pode rodar de novo quando
-- este arquivo mudar: nada é apagado.
--
-- Ideia geral
--   • O jogo nunca envia pontos nem resultados: envia palpites. O servidor
--     confere cada um, grava e calcula tentativas, tempo e sequência.
--   • A palavra do dia só existe aqui. Ela só é revelada quando a partida
--     acaba (acertou ou usou as 6 tentativas).
--   • Quem não entra com Google joga a Palavra do dia sem conta e sem nada
--     gravado (conferir_dia). Quem entra com Google entra no ranking e
--     guarda o progresso na nuvem.
--   • Tabelas ficam no esquema "privado", que a API do Supabase não expõe.
--     O jogo só conversa com as funções do esquema "public" abaixo.
--
-- Espaço: resumo de partida ~60–100 bytes, guardado por 30 dias; estatísticas
-- de cada jogador num bloco só (até 16 KB, normalmente < 1 KB).
-- =====================================================================

create schema if not exists privado;
revoke all on schema privado from public;
do $$ begin
  execute 'revoke all on schema privado from anon, authenticated';
exception when undefined_object then null;
end $$;

-- Dia da Palavra do dia em Brasília (nº 1 = 09/12/2026), igual ao jogo.
create or replace function privado.hoje() returns int
language sql stable set search_path = '' as $$
  select ((now() at time zone 'America/Sao_Paulo')::date - date '2026-12-08')::int
$$;

-- Dia do lançamento (01/01/2027): a sequência recomeça para todo mundo e os rankings de pontos
-- deixam de contar os dias do beta. Igual a DAILY.launch em js/config.js.
create or replace function privado.dia_lancamento() returns int
language sql immutable set search_path = '' as $$
  select (date '2027-01-01' - date '2026-12-08')::int
$$;

/* ---------------------------------------------------------------------
   TABELAS
   --------------------------------------------------------------------- */

-- Palavras de 5 letras aceitas como palpite (sem acento, maiúsculas).
create table if not exists privado.palavras_validas (
  n text primary key
);

-- Ordem secreta das palavras do dia (diarias.sql). "w" é como aparece, com acento.
create table if not exists privado.palavras_do_dia (
  ordem int primary key,
  n text not null,
  w text not null
);

-- Datas especiais ('MM-DD'), iguais ao DAILY.special do jogo.
create table if not exists privado.datas_especiais (
  mmdd text primary key,
  n text not null,
  w text not null,
  emoji text not null default ''
);

-- Um jogador por conta Google. As estatísticas da Palavra do dia são
-- calculadas aqui; "progresso" é a cópia do resto (modos locais, segredos,
-- aparência), enviada pelo jogo, só para sincronizar entre aparelhos.
create table if not exists privado.jogadores (
  id int generated always as identity primary key,
  usuario uuid not null unique references auth.users (id) on delete cascade,
  nome text,
  criado timestamptz not null default now(),
  visto timestamptz not null default now(),
  jogos int not null default 0,
  vitorias int not null default 0,
  sequencia smallint not null default 0,
  melhor smallint not null default 0,
  ultimo_dia smallint not null default 0,
  dist smallint[] not null default '{0,0,0,0,0,0}',
  progresso jsonb,
  progresso_em timestamptz
);
create unique index if not exists jogadores_nome_unico on privado.jogadores (lower(nome)) where nome is not null;
alter table privado.jogadores
  add column if not exists nome_em timestamptz,                 -- quando o apelido mudou (denúncias contam a partir daí)
  add column if not exists bloqueado boolean not null default false,  -- não pode escolher apelido (moderação)
  add column if not exists codigo text,                           -- ID público, como no Discord: 7K3Q9P (mostrado como #7K3Q9P)
  add column if not exists troca_em timestamptz,                 -- a partir de quando pode trocar o apelido de novo (vazio = pode agora)
  add column if not exists correcao_ate timestamptz;             -- até quando vale a correção grátis depois da primeira escolha
create unique index if not exists jogadores_codigo_unico on privado.jogadores (codigo);

-- Partidas da Palavra do dia (só de quem entrou com Google). Ficam 30 dias,
-- para os rankings do dia e da semana; depois a limpeza apaga.
create table if not exists privado.partidas_dia (
  jogador int not null references privado.jogadores (id) on delete cascade,
  dia smallint not null,
  palpites text not null default '',      -- palpites juntos: 'MUNDOCASAS…'
  tentativas smallint not null default 0,
  ganhou boolean,                         -- vazio enquanto a partida não acaba
  inicio timestamptz not null default now(),
  segundos int,
  primary key (jogador, dia)
);
create index if not exists partidas_ranking on privado.partidas_dia (dia, tentativas, segundos) where ganhou;

-- PAINEL: contagem anônima de quem abre o jogo. "visitante" é um código
-- aleatório criado no aparelho (não tem nome, e-mail nem nada da pessoa); serve
-- só para contar quantas pessoas jogam e quantas voltam. Fica 90 dias.
create table if not exists privado.visitas (
  dia smallint not null,
  visitante uuid not null,
  diaria smallint,                        -- Palavra do dia sem conta: vazio = não terminou; 0 = errou; 1–6 = acertou em N
  primary key (dia, visitante)
);

-- Quem pode ver o painel e baixar a cópia de segurança (você).
create table if not exists privado.admins (
  usuario uuid primary key references auth.users (id) on delete cascade
);

-- AMIGOS: amizades confirmadas (a < b, uma linha por par) e pedidos pendentes.
create table if not exists privado.amizades (
  a int not null references privado.jogadores (id) on delete cascade,
  b int not null references privado.jogadores (id) on delete cascade,
  criado timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
create index if not exists amizades_b on privado.amizades (b);
-- convite para jogar online: vale 3 minutos e some (um por par de amigos; convidar de novo troca)
create table if not exists privado.convites (
  id bigint generated always as identity primary key,
  de int not null references privado.jogadores (id) on delete cascade,
  para int not null references privado.jogadores (id) on delete cascade,
  sala text not null check (sala ~ '^[A-Z0-9]{5}$'),
  modo text not null check (modo in ('coop', 'versus')),
  criado timestamptz not null default now(),
  unique (de, para)
);
create index if not exists convites_para on privado.convites (para, criado);
create table if not exists privado.pedidos_amizade (
  de int not null references privado.jogadores (id) on delete cascade,
  para int not null references privado.jogadores (id) on delete cascade,
  criado timestamptz not null default now(),
  primary key (de, para)
);
create index if not exists pedidos_para on privado.pedidos_amizade (para);

-- MODERAÇÃO DE APELIDOS
-- Termos proibidos (sem acento, minúsculas). "inteira": só conta como palavra
-- inteira (para termos curtos não pegarem palavras normais, como "cu" em "Curitiba").
-- Os nomes reservados (Letrada, admin…) também ficam aqui. Lista inicial em
-- supabase/bloqueadas.sql; para acrescentar: insert into privado.termos_bloqueados values ('termo', false);
create table if not exists privado.termos_bloqueados (
  termo text primary key,
  inteira boolean not null default false
);

-- Denúncias de apelido: cada pessoa denuncia cada jogador uma vez por apelido.
create table if not exists privado.denuncias (
  denunciante int not null references privado.jogadores (id) on delete cascade,
  alvo int not null references privado.jogadores (id) on delete cascade,
  nome text not null,                     -- o apelido denunciado (para você revisar)
  criado timestamptz not null default now(),
  primary key (denunciante, alvo, nome)
);
create index if not exists denuncias_alvo on privado.denuncias (alvo, criado);

-- Histórico do que a moderação automática fez (para você revisar).
create table if not exists privado.moderacao (
  jogador int references privado.jogadores (id) on delete cascade,
  tentou text not null,
  ficou text not null,
  motivo text not null,                   -- 'filtro' ou 'denuncias'
  criado timestamptz not null default now()
);

-- SUGESTÕES E ERROS enviados pelo botão das Configurações.
-- "visitante" é o mesmo código aleatório do aparelho (serve só para o limite
-- por dia); "jogador" fica vazio quando a pessoa não tem conta.
create table if not exists privado.mensagens (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('sugestao', 'erro', 'outro')),
  texto text not null check (char_length(texto) between 3 and 1000),
  tecnico jsonb not null default '{}',
  visitante uuid,
  jogador int references privado.jogadores (id) on delete set null,
  resolvida boolean not null default false,
  lida boolean not null default false,
  criado timestamptz not null default now()
);
create index if not exists mensagens_criado on privado.mensagens (criado desc);
create index if not exists mensagens_visitante on privado.mensagens (visitante, criado);
-- resposta do administrador, que aparece no jogo de quem mandou
alter table privado.mensagens
  add column if not exists resposta text check (char_length(resposta) <= 1000),
  add column if not exists respondida_em timestamptz,
  add column if not exists resposta_vista boolean not null default false;

-- EQUIPE: insígnias, cargos (com o que cada um pode fazer), histórico e avisos.
-- Insígnia = ícone + cor do nome. Cada jogador mostra no máximo uma (a do cargo,
-- se tiver, ou uma das que ganhou) e pode escolher qual ou ocultar.
create table if not exists privado.insignias (
  id int generated always as identity primary key,
  nome text not null unique check (char_length(nome) between 2 and 24),
  icone text not null check (char_length(icone) between 1 and 8),     -- um emoji
  cor text not null check (cor ~ '^#[0-9a-fA-F]{6}$'),                -- cor do nome
  criado timestamptz not null default now()
);
alter table privado.insignias
  add column if not exists descricao text check (char_length(descricao) <= 120),   -- aparece no cartão do jogador
  add column if not exists visual text,   -- aparência exclusiva que ela libera
  -- entrega automática: quem terminar a Palavra do dia (com conta) entre estas datas (horário de Brasília) ganha
  add column if not exists entrega_de date,
  add column if not exists entrega_ate date;
alter table privado.insignias drop constraint if exists insignias_entrega_check;
alter table privado.insignias add constraint insignias_entrega_check check ((entrega_de is null) = (entrega_ate is null)
  and (entrega_ate is null or entrega_ate between entrega_de and entrega_de + 31));
-- a aparência pode ser uma das embutidas ou uma criada no painel: conferida em admin_insignia_salvar, não aqui
alter table privado.insignias drop constraint if exists insignias_visual_check;
-- Permissões possíveis: apelidos (apelidos e denúncias), insignias (dar e tirar),
-- mensagens (sugestões e erros), numeros (aba Números). O dono pode tudo.
create table if not exists privado.cargos (
  id int generated always as identity primary key,
  nome text not null unique check (char_length(nome) between 2 and 24),
  insignia int references privado.insignias (id) on delete set null,
  permissoes text[] not null default '{}',
  dono boolean not null default false,    -- o cargo do dono: não se apaga nem se dá a ninguém
  criado timestamptz not null default now()
);
alter table privado.jogadores
  add column if not exists cargo int references privado.cargos (id) on delete set null,
  add column if not exists selo int,      -- (antigo: uma insígnia só; trocado por "selos")
  add column if not exists selos int[];   -- insígnias que aparecem (até 3, na ordem): vazio = automática; {} = nenhuma
-- conquistas que a pessoa mostra no cartão: {"t": total de níveis, "l": [[id, nível], …] até 3}.
-- Vêm do aparelho (são calculadas lá), então servem só para enfeitar o cartão, nunca para prêmio.
alter table privado.jogadores add column if not exists conquistas jsonb;
-- "online agora" na lista de amigos: o jogo aberto anota a hora no máximo a cada 90 s;
-- quem desliga a opção não aparece (e também não vê os amigos)
alter table privado.jogadores add column if not exists online_em timestamptz;
alter table privado.jogadores add column if not exists mostrar_online boolean not null default true;
update privado.jogadores set selos = case when selo = 0 then '{}' else array[selo] end where selo is not null and selos is null;
create index if not exists jogadores_cargo on privado.jogadores (cargo) where cargo is not null;
create table if not exists privado.jogador_insignias (
  jogador int not null references privado.jogadores (id) on delete cascade,
  insignia int not null references privado.insignias (id) on delete cascade,
  dada timestamptz not null default now(),
  primary key (jogador, insignia)
);
-- Tudo o que a equipe fez (quem, o quê, em quem e por quê). A limpeza apaga depois de 1 ano.
create table if not exists privado.registro_equipe (
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(),
  autor int references privado.jogadores (id) on delete set null,
  alvo int references privado.jogadores (id) on delete set null,
  acao text not null,
  detalhe text,
  motivo text
);
create index if not exists registro_alvo on privado.registro_equipe (alvo, quando desc);
create index if not exists registro_quando on privado.registro_equipe (quando desc);
-- Avisos para o jogador (penalidades com o motivo). Aparecem quando ele abre o jogo.
create table if not exists privado.avisos (
  id bigint generated always as identity primary key,
  jogador int not null references privado.jogadores (id) on delete cascade,
  texto text not null,
  criado timestamptz not null default now(),
  visto boolean not null default false
);
alter table privado.avisos add column if not exists tipo text not null default 'moderacao';   -- 'moderacao', 'premio' (ganhou insígnia ou cargo) ou 'amizade' (pedido recebido ou aceito)
create index if not exists avisos_pendentes on privado.avisos (jogador) where not visto;

-- Insígnias e cargos de partida (rodar de novo não duplica).
insert into privado.insignias (nome, icone, cor) values
  ('Dono', '👑', '#b7791f'), ('Moderador', '🛡️', '#2b6cb0'), ('Testador', '🧪', '#6b46c1'), ('Apoiador', '💛', '#c05621')
on conflict (nome) do nothing;
-- Datas comemorativas: entregues sozinhas a quem jogar a Palavra do dia no dia (e liberam um tema animado).
insert into privado.insignias (nome, icone, cor, descricao, visual, entrega_de, entrega_ate) values
  ('Natal', '🎄', '#c0392b', 'Jogou o Letrada no Natal', 'natal', date '2026-12-24', date '2026-12-25'),
  ('Ano Novo', '🎆', '#b8860b', 'Virou o ano jogando o Letrada', 'anonovo', date '2026-12-31', date '2027-01-01'),
  -- 2027: cada ano tem a sua insígnia e o seu tema (as mesmas datas de SEASONAL_SKINS, em js/aparencia.js)
  ('Carnaval 2027', '🎭', '#c2177d', 'Jogou o Letrada no Carnaval de 2027', 'carnaval-2027', date '2027-02-06', date '2027-02-09'),
  ('Páscoa 2027', '🥚', '#a8577a', 'Jogou o Letrada na Páscoa de 2027', 'pascoa-2027', date '2027-03-26', date '2027-03-28'),
  ('Dia das Mães 2027', '💐', '#c2577a', 'Jogou o Letrada no Dia das Mães de 2027', 'maes-2027', date '2027-05-08', date '2027-05-09'),
  ('Dia dos Namorados 2027', '💌', '#c42b52', 'Jogou o Letrada no Dia dos Namorados de 2027', 'namorados-2027', date '2027-06-12', date '2027-06-12'),
  ('Festa Junina 2027', '🔥', '#e76f2e', 'Jogou o Letrada no São João de 2027', 'junina-2027', date '2027-06-23', date '2027-06-24'),
  ('Dia dos Pais 2027', '🪁', '#2a6f97', 'Jogou o Letrada no Dia dos Pais de 2027', 'pais-2027', date '2027-08-07', date '2027-08-08'),
  ('Independência 2027', '🇧🇷', '#1f8a52', 'Jogou o Letrada no 7 de Setembro de 2027', 'independencia-2027', date '2027-09-07', date '2027-09-07'),
  ('Dia das Crianças 2027', '🫧', '#ff6b6b', 'Jogou o Letrada no Dia das Crianças de 2027', 'criancas-2027', date '2027-10-12', date '2027-10-12'),
  ('Natal 2027', '🌟', '#b3261e', 'Jogou o Letrada no Natal de 2027', 'natal-2027', date '2027-12-24', date '2027-12-25'),
  ('Ano Novo 2028', '🥂', '#c9a227', 'Virou para 2028 jogando o Letrada', 'anonovo-2028', date '2027-12-31', date '2028-01-01')
on conflict (nome) do nothing;
-- Beta tester: quem jogou antes do lançamento. Libera a aparência Prancheta.
insert into privado.insignias (nome, icone, cor, descricao, visual)
values ('Beta tester', 'β', '#1b6fa8', 'Testou o Letrada antes do lançamento', 'prancheta')
on conflict (nome) do nothing;
update privado.insignias set descricao = coalesce(descricao, case nome
    when 'Dono' then 'Criou o Letrada' when 'Moderador' then 'Cuida da comunidade'
    when 'Testador' then 'Ajudou a testar o jogo' when 'Apoiador' then 'Apoia o desenvolvimento do Letrada' end),
  visual = coalesce(visual, case nome when 'Apoiador' then 'dourado' when 'Testador' then 'aurora' end)
 where nome in ('Dono', 'Moderador', 'Testador', 'Apoiador') and descricao is null;
-- aparência "Equipe" para Dono e Moderador (só uma vez: depois o dono escolhe no painel)
update privado.insignias set visual = 'equipe' where nome in ('Dono', 'Moderador') and visual is null
   and not exists (select 1 from privado.insignias where visual = 'equipe');
insert into privado.cargos (nome, insignia, permissoes, dono)
  select 'Dono', (select id from privado.insignias where nome = 'Dono'), '{apelidos,insignias,mensagens,numeros}', true
   where not exists (select 1 from privado.cargos where dono);
insert into privado.cargos (nome, insignia, permissoes)
  select 'Moderador', (select id from privado.insignias where nome = 'Moderador'), '{apelidos,insignias}'
   where not exists (select 1 from privado.cargos where nome = 'Moderador');
-- aparência "Realeza" só do dono (só uma vez: depois o dono escolhe no painel)
update privado.insignias i set visual = 'realeza'
 where i.id = (select c.insignia from privado.cargos c where c.dono limit 1) and coalesce(i.visual, 'equipe') = 'equipe'
   and not exists (select 1 from privado.insignias where visual = 'realeza');

-- TORNEIOS OFICIAIS: o dono cria pelo painel; todo mundo (com conta) joga as mesmas
-- palavras dentro do prazo; o campeão ganha a insígnia escolhida como prêmio.
create table if not exists privado.torneios (
  id int generated always as identity primary key,
  nome text not null check (char_length(nome) between 3 and 40),
  descricao text check (char_length(descricao) <= 200),
  inicio timestamptz not null,
  fim timestamptz not null check (fim > inicio),
  quantidade smallint not null check (quantidade between 1 and 10),
  insignia int references privado.insignias (id) on delete set null,   -- prêmio do campeão
  premiado boolean not null default false,
  criado timestamptz not null default now()
);
create index if not exists torneios_fim on privado.torneios (fim);
-- As palavras de cada torneio (secretas: só aparecem quando a pessoa termina cada uma).
create table if not exists privado.torneio_palavras (
  torneio int not null references privado.torneios (id) on delete cascade,
  ordem smallint not null,
  n text not null,
  w text not null,
  primary key (torneio, ordem)
);
-- Uma linha por jogador e palavra: palpites, cores e tempo.
create table if not exists privado.torneio_partidas (
  torneio int not null,
  jogador int not null references privado.jogadores (id) on delete cascade,
  ordem smallint not null,
  palpites text[] not null default '{}',
  cores text[] not null default '{}',
  comecou timestamptz not null default now(),
  terminou timestamptz,
  ganhou boolean,
  primary key (torneio, jogador, ordem),
  foreign key (torneio, ordem) references privado.torneio_palavras (torneio, ordem) on delete cascade
);

-- CHAVEAMENTO ENTRE AMIGOS: mata-mata de 4 ou 8 jogadores. Em cada rodada os dois
-- de cada confronto jogam a mesma palavra (conferida aqui); passa quem acertar com
-- menos tentativas (empate: menos tempo). Sem servidor de jogo ao vivo: cada um joga
-- quando puder, com 48 horas por confronto.
create table if not exists privado.chaves (
  id int generated always as identity primary key,
  codigo text not null unique check (codigo ~ '^[A-Z2-9]{6}$'),
  nome text not null check (char_length(nome) between 3 and 30),
  criador int not null references privado.jogadores (id) on delete cascade,
  tamanho smallint not null check (tamanho in (4, 8)),
  comecou timestamptz,                         -- preenchido quando a chave lota
  criado timestamptz not null default now()
);
create index if not exists chaves_criador on privado.chaves (criador);
create table if not exists privado.chave_jogadores (
  chave int not null references privado.chaves (id) on delete cascade,
  jogador int not null references privado.jogadores (id) on delete cascade,
  semente smallint,                            -- posição na chave (sorteada no começo)
  primary key (chave, jogador)
);
create index if not exists chave_jogadores_jogador on privado.chave_jogadores (jogador);
-- Uma palavra por confronto (rodada + mesa): quem já jogou não tem como passar a
-- palavra para quem está em outro confronto da mesma rodada.
create table if not exists privado.chave_palavras (
  chave int not null references privado.chaves (id) on delete cascade,
  rodada smallint not null,
  mesa smallint not null default 1,
  n text not null,
  w text not null,
  primary key (chave, rodada, mesa)
);
-- quem criou a tabela na versão de uma palavra por rodada: acrescenta a mesa
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'privado' and table_name = 'chave_palavras' and column_name = 'mesa') then
    alter table privado.chave_palavras add column mesa smallint not null default 1;
    alter table privado.chave_palavras drop constraint if exists chave_palavras_pkey;
    alter table privado.chave_palavras add primary key (chave, rodada, mesa);
  end if;
end $$;
create table if not exists privado.chave_partidas (
  chave int not null references privado.chaves (id) on delete cascade,
  rodada smallint not null,
  jogador int not null references privado.jogadores (id) on delete cascade,
  palpites text[] not null default '{}',
  cores text[] not null default '{}',
  comecou timestamptz not null default now(),
  terminou timestamptz,
  ganhou boolean,
  primary key (chave, rodada, jogador)
);

-- AVISOS PARA TODOS: escritos no painel (aba Moderação), aparecem no jogo para
-- qualquer pessoa, com ou sem conta, entre o início e o fim.
create table if not exists privado.anuncios (
  id int generated always as identity primary key,
  titulo text not null check (char_length(titulo) between 3 and 60),
  texto text not null check (char_length(texto) between 3 and 400),
  formato text not null default 'janela' check (formato in ('janela', 'faixa')),
  botao text check (botao is null or char_length(botao) between 2 and 24),
  acao text check (acao is null or acao in ('torneios', 'classico', 'link')),
  link text check (link is null or (char_length(link) <= 300 and link ~ '^https://[^[:space:]<>"'']+$')),
  inicio timestamptz not null default now(),
  fim timestamptz not null,
  autor int references privado.jogadores (id) on delete set null,
  criado timestamptz not null default now(),
  check (fim > inicio),
  check ((botao is null) = (acao is null)),
  check ((acao = 'link') = (link is not null))
);
create index if not exists anuncios_fim on privado.anuncios (fim);
-- enquete: de 2 a 5 opções curtas; só em aviso de janela e sem botão
alter table privado.anuncios add column if not exists opcoes text[];
alter table privado.anuncios add column if not exists resultado_publico boolean not null default false;
alter table privado.anuncios drop constraint if exists anuncios_enquete_check;
alter table privado.anuncios add constraint anuncios_enquete_check check (opcoes is null
  or (cardinality(opcoes) between 2 and 5 and formato = 'janela' and botao is null));
-- um voto por aparelho (e por conta, quem tem): votar de novo troca o voto
create table if not exists privado.enquete_votos (
  anuncio int not null references privado.anuncios (id) on delete cascade,
  visitante uuid not null,
  jogador int references privado.jogadores (id) on delete set null,
  opcao smallint not null check (opcao between 0 and 4),
  criado timestamptz not null default now(),
  primary key (anuncio, visitante)
);
create unique index if not exists enquete_votos_conta on privado.enquete_votos (anuncio, jogador) where jogador is not null;

-- CONFIGURAÇÃO E ESTADO DO SISTEMA (última limpeza, última cópia de segurança...)
create table if not exists privado.config (
  chave text primary key,
  valor jsonb not null,
  atualizado timestamptz not null default now()
);

-- APARÊNCIAS CRIADAS NO PAINEL: cores do claro e do escuro, mais a cor de identidade.
-- Ficam disponíveis para quem tem a insígnia que as libera (insignias.visual = id).
create table if not exists privado.aparencias (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{2,23}$'),
  nome text not null check (char_length(nome) between 2 and 24),
  descricao text check (char_length(descricao) <= 80),
  claro jsonb not null,
  escuro jsonb not null,
  marca text not null check (marca ~ '^#[0-9a-f]{6}$'),
  criado timestamptz not null default now(),
  atualizado timestamptz not null default now()
);

-- torneios: quem pode jogar (só contas antigas, contra conta feita para espiar) e palavras escolhidas à mão
alter table privado.torneios add column if not exists contas_antigas boolean not null default true;
alter table privado.torneios add column if not exists escolhidas boolean not null default false;

-- Segurança extra: mesmo que alguém exponha o esquema por engano, nada se lê sem regra.
alter table privado.palavras_validas enable row level security;
alter table privado.palavras_do_dia enable row level security;
alter table privado.datas_especiais enable row level security;
alter table privado.jogadores enable row level security;
alter table privado.partidas_dia enable row level security;
alter table privado.termos_bloqueados enable row level security;
alter table privado.denuncias enable row level security;
alter table privado.moderacao enable row level security;
alter table privado.visitas enable row level security;
alter table privado.admins enable row level security;
alter table privado.amizades enable row level security;
alter table privado.pedidos_amizade enable row level security;
alter table privado.mensagens enable row level security;
alter table privado.insignias enable row level security;
alter table privado.cargos enable row level security;
alter table privado.jogador_insignias enable row level security;
alter table privado.registro_equipe enable row level security;
alter table privado.avisos enable row level security;
alter table privado.torneios enable row level security;
alter table privado.torneio_palavras enable row level security;
alter table privado.torneio_partidas enable row level security;
alter table privado.chaves enable row level security;
alter table privado.anuncios enable row level security;
alter table privado.enquete_votos enable row level security;
alter table privado.convites enable row level security;
alter table privado.config enable row level security;
alter table privado.aparencias enable row level security;
alter table privado.chave_jogadores enable row level security;
alter table privado.chave_palavras enable row level security;
alter table privado.chave_partidas enable row level security;

/* ---------------------------------------------------------------------
   FUNÇÕES INTERNAS
   --------------------------------------------------------------------- */

-- Palavra (e enfeite) de um dia. Datas especiais valem a partir do nº 2.
create or replace function privado.palavra(p_dia int, out n text, out w text, out emoji text)
language plpgsql stable set search_path = '' as $$
declare
  v_total int;
begin
  if p_dia > 1 then
    select e.n, e.w, e.emoji into n, w, emoji
      from privado.datas_especiais e
     where e.mmdd = to_char(date '2026-12-08' + p_dia, 'MM-DD');
    if found then return; end if;
  end if;
  select count(*) into v_total from privado.palavras_do_dia;
  if v_total = 0 then
    raise exception 'A lista de palavras do dia está vazia: rode o diarias.sql';
  end if;
  select p.n, p.w into n, w
    from privado.palavras_do_dia p
   where p.ordem = ((p_dia - 1) % v_total + v_total) % v_total + 1;
  emoji := '';
end $$;

-- Cores de um palpite, igual ao jogo: c = posição certa, p = outra posição, a = não tem.
create or replace function privado.avaliar(p_palpite text, p_resposta text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  r text[] := array_fill('a'::text, array[length(p_resposta)]);
  resto text := '';
  i int;
  pos int;
begin
  for i in 1 .. length(p_resposta) loop
    if substr(p_palpite, i, 1) = substr(p_resposta, i, 1) then r[i] := 'c';
    else resto := resto || substr(p_resposta, i, 1);
    end if;
  end loop;
  for i in 1 .. length(p_palpite) loop
    if r[i] <> 'c' then
      pos := strpos(resto, substr(p_palpite, i, 1));
      if pos > 0 then
        r[i] := 'p';
        resto := overlay(resto placing '' from pos for 1);
      end if;
    end if;
  end loop;
  return array_to_string(r, '');
end $$;

create or replace function privado.valida(p text) returns boolean
language sql stable set search_path = '' as $$
  select p ~ '^[A-Z]{5}$' and exists (select 1 from privado.palavras_validas v where v.n = p)
$$;

-- ID público de 6 caracteres, sem letras e números que se confundem (0/O, 1/I/L).
-- Aleatório (não revela quantas contas existem) e nunca repete.
create or replace function privado.novo_codigo() returns text
language plpgsql volatile set search_path = '' as $$
declare
  letras constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v text;
begin
  loop
    v := '';
    for i in 1..6 loop
      v := v || substr(letras, 1 + floor(random() * length(letras))::int, 1);
    end loop;
    exit when not exists (select 1 from privado.jogadores j where j.codigo = v);
  end loop;
  return v;
end $$;

-- Contas criadas antes do ID ganham um agora.
do $$ declare j record; begin
  for j in select id from privado.jogadores where codigo is null loop
    update privado.jogadores set codigo = privado.novo_codigo() where id = j.id;
  end loop;
end $$;

-- Jogador da conta que está chamando. Exige login com Google; cria o
-- jogador na primeira vez.
create or replace function privado.jogador_atual() returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id int;
  v_visto timestamptz;
begin
  if v_uid is null then
    raise exception 'precisa_entrar' using errcode = '28000', hint = 'Entre com Google';
  end if;
  if not exists (select 1 from auth.identities i where i.user_id = v_uid and i.provider = 'google') then
    raise exception 'precisa_google' using errcode = '28000', hint = 'Só contas Google entram no ranking';
  end if;
  select j.id, j.visto into v_id, v_visto from privado.jogadores j where j.usuario = v_uid;
  if v_id is null then
    insert into privado.jogadores (usuario, codigo) values (v_uid, privado.novo_codigo())
      on conflict (usuario) do nothing
      returning id into v_id;
    if v_id is null then
      select j.id into v_id from privado.jogadores j where j.usuario = v_uid;
    end if;
  elsif v_visto < now() - interval '1 day' then
    update privado.jogadores set visto = now() where id = v_id;   -- no máximo uma escrita por dia
  end if;
  return v_id;
end $$;

-- Sequência que ainda vale (quem não jogou ontem nem hoje perdeu a sequência).
create or replace function privado.sequencia_viva(p_seq smallint, p_ultimo smallint) returns int
language sql stable set search_path = '' as $$
  select case when p_ultimo >= privado.hoje() - 1
               and (p_ultimo >= privado.dia_lancamento() or privado.hoje() < privado.dia_lancamento())   -- a do beta não passa do lançamento
              then p_seq else 0 end
$$;

/* ---------------------------------------------------------------------
   FUNÇÕES QUE O JOGO CHAMA
   Chamada pelo jogo: supabase.rpc('nome_da_funcao', { parâmetros })
   --------------------------------------------------------------------- */

-- Sem conta: o jogo manda todos os palpites do dia até agora (1 a 6) e
-- recebe as cores. A palavra só vem quando a partida acaba. Só o resultado
-- final entra na contagem anônima do painel (com o código do aparelho).
drop function if exists public.conferir_dia(text[]);
create or replace function public.conferir_dia(palpites text[], visitante uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_dia int := privado.hoje();
  v_palavra record;
  v_cores text[] := '{}';
  v_palpite text;
  v_fim boolean := false;
  v_ganhou boolean := false;
begin
  if palpites is null or cardinality(palpites) not between 1 and 6 then
    return jsonb_build_object('erro', 'palpites_invalidos');
  end if;
  select * into v_palavra from privado.palavra(v_dia);
  foreach v_palpite in array palpites loop
    if v_fim then return jsonb_build_object('erro', 'partida_acabou'); end if;
    if not privado.valida(v_palpite) then
      return jsonb_build_object('erro', 'palavra_invalida', 'palavra', v_palpite);
    end if;
    v_cores := v_cores || privado.avaliar(v_palpite, v_palavra.n);
    if v_palpite = v_palavra.n then v_fim := true; v_ganhou := true; end if;
  end loop;
  if cardinality(palpites) = 6 then v_fim := true; end if;
  if v_fim and visitante is not null
     and (select count(*) from privado.visitas v where v.dia = v_dia) < 50000 then
    insert into privado.visitas (dia, visitante, diaria)
    values (v_dia, visitante, case when v_ganhou then cardinality(palpites) else 0 end)
    on conflict on constraint visitas_pkey do update set diaria = excluded.diaria;
  end if;
  return jsonb_build_object('dia', v_dia, 'cores', to_jsonb(v_cores), 'fim', v_fim, 'ganhou', v_ganhou)
      || case when v_fim then jsonb_build_object('palavra', v_palavra.w, 'emoji', v_palavra.emoji) else '{}'::jsonb end;
end $$;

-- Com conta Google: um palpite por vez, gravado com a hora.
-- "comeco" só vale no 1º palpite: quem jogou sem conta e entrou depois manda os palpites de uma
-- vez, e o tempo conta desde que começou no aparelho (nunca antes da meia-noite nem depois de
-- agora), para não ganhar o desempate com um tempo de quase zero.
drop function if exists public.jogar_dia(text);
create or replace function public.jogar_dia(palpite text, comeco timestamptz default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int := privado.jogador_atual();
  v_dia int := privado.hoje();
  v_palpite text := upper(coalesce(palpite, ''));
  v_partida privado.partidas_dia;
  v_palavra record;
  v_cores text;
  v_n int;
  v_ganhou boolean;
  v_seg int;
  v_seq int;
  v_ultimo int;
  v_novas jsonb;
  j privado.jogadores;
begin
  if not privado.valida(v_palpite) then
    return jsonb_build_object('erro', 'palavra_invalida');
  end if;

  insert into privado.partidas_dia (jogador, dia, inicio)
  values (v_jogador, v_dia, least(now(), greatest(coalesce(comeco, now()),
          ((now() at time zone 'America/Sao_Paulo')::date)::timestamp at time zone 'America/Sao_Paulo')))
  on conflict do nothing;
  select * into v_partida from privado.partidas_dia
   where jogador = v_jogador and dia = v_dia
   for update;                                        -- dois aparelhos ao mesmo tempo: um espera o outro
  if v_partida.ganhou is not null then
    return jsonb_build_object('erro', 'partida_acabou');
  end if;

  select * into v_palavra from privado.palavra(v_dia);
  v_cores := privado.avaliar(v_palpite, v_palavra.n);
  v_n := v_partida.tentativas + 1;
  v_ganhou := case when v_palpite = v_palavra.n then true when v_n >= 6 then false end;
  if v_ganhou is not null then
    v_seg := greatest(0, extract(epoch from now() - v_partida.inicio))::int;
  end if;

  update privado.partidas_dia
     set palpites = palpites || v_palpite, tentativas = v_n, ganhou = v_ganhou, segundos = v_seg
   where jogador = v_jogador and dia = v_dia;

  if v_ganhou is not null then
    select * into j from privado.jogadores where id = v_jogador for update;
    v_ultimo := j.ultimo_dia;
    v_seq := case when not v_ganhou then 0
                  when v_ultimo = v_dia - 1 and v_dia <> privado.dia_lancamento() then j.sequencia + 1 else 1 end;
    update privado.jogadores
       set jogos = jogos + 1,
           vitorias = vitorias + v_ganhou::int,
           sequencia = v_seq,
           melhor = greatest(melhor, v_seq),
           ultimo_dia = v_dia,
           dist = case when v_ganhou then dist[1:v_n - 1] || (dist[v_n] + 1)::smallint || dist[v_n + 1:6] else dist end
     where id = v_jogador;
    -- insígnias de data comemorativa (ex.: Natal): quem terminou a do dia na data ganha, uma vez
    with novas as (
      insert into privado.jogador_insignias (jogador, insignia)
      select v_jogador, i.id from privado.insignias i
       where (now() at time zone 'America/Sao_Paulo')::date between i.entrega_de and i.entrega_ate
      on conflict do nothing returning insignia)
    select jsonb_agg(jsonb_build_object('nome', i.nome, 'icone', i.icone, 'visual', i.visual))
      into v_novas from novas n join privado.insignias i on i.id = n.insignia;
  end if;

  return jsonb_build_object('dia', v_dia, 'cores', v_cores, 'tentativa', v_n,
                            'fim', v_ganhou is not null, 'ganhou', coalesce(v_ganhou, false))
      || case when v_ganhou is not null
              then jsonb_build_object('palavra', v_palavra.w, 'emoji', v_palavra.emoji,
                                      'segundos', v_seg, 'sequencia', v_seq)
                   || case when v_novas is not null then jsonb_build_object('insignias_novas', v_novas) else '{}'::jsonb end
              else '{}'::jsonb end;
end $$;

-- Partida de hoje da conta (para continuar em outro aparelho).
create or replace function public.partida_de_hoje() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int := privado.jogador_atual();
  v_dia int := privado.hoje();
  v_partida privado.partidas_dia;
  v_palavra record;
  v_palpites text[] := '{}';
  v_cores text[] := '{}';
  i int;
begin
  select * into v_partida from privado.partidas_dia where jogador = v_jogador and dia = v_dia;
  if not found then
    return jsonb_build_object('dia', v_dia, 'palpites', '[]'::jsonb, 'cores', '[]'::jsonb, 'fim', false, 'ganhou', false);
  end if;
  select * into v_palavra from privado.palavra(v_dia);
  for i in 1 .. v_partida.tentativas loop
    v_palpites := v_palpites || substr(v_partida.palpites, (i - 1) * 5 + 1, 5);
    v_cores := v_cores || privado.avaliar(v_palpites[i], v_palavra.n);
  end loop;
  return jsonb_build_object('dia', v_dia, 'palpites', to_jsonb(v_palpites), 'cores', to_jsonb(v_cores),
                            'fim', v_partida.ganhou is not null, 'ganhou', coalesce(v_partida.ganhou, false))
      || case when v_partida.ganhou is not null
              then jsonb_build_object('palavra', v_palavra.w, 'emoji', v_palavra.emoji, 'segundos', v_partida.segundos)
              else '{}'::jsonb end;
end $$;

-- Perfil da conta: nome, estatísticas da Palavra do dia e progresso salvo.
create or replace function public.meu_perfil() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  j privado.jogadores;
begin
  select * into j from privado.jogadores where id = privado.jogador_atual();
  return jsonb_build_object(
    'nome', coalesce(j.nome, 'Jogador ' || j.id), 'nome_escolhido', j.nome is not null, 'codigo', j.codigo,
    'troca_em', case when j.nome is not null and not privado.e_fofo(j.nome)
                      and coalesce(j.correcao_ate, '-infinity') <= now() and j.troca_em > now() then j.troca_em end,
    'correcao_ate', case when j.correcao_ate > now() then j.correcao_ate end,
    'jogos', j.jogos, 'vitorias', j.vitorias, 'mostrar_online', j.mostrar_online,
    'sequencia', privado.sequencia_viva(j.sequencia, j.ultimo_dia), 'melhor', j.melhor,
    'ultimo_dia', j.ultimo_dia, 'dist', to_jsonb(j.dist),
    'progresso', j.progresso, 'progresso_em', j.progresso_em,
    -- insígnias que pode mostrar, a escolhida (vazio = automática, 0 = nenhuma) e a que aparece
    'insignias', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'n', o.nome, 'i', o.icone, 'c', o.cor, 'cargo', o.do_cargo,
                                                              'd', o.descricao, 'v', o.visual)), '[]')
                    from privado.opcoes_de_selo(j.id, j.usuario, j.cargo) o),
    'selos_escolhidos', j.selos, 'selo', privado.selo(j.id, j.usuario, j.cargo, j.selos),
    'equipe', privado.e_equipe(j.id),
    'sem_anuncios', j.sem_anuncios,
    -- avisos da moderação ainda não vistos (o jogo mostra e marca como vistos)
    'avisos', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'texto', a.texto, 'tipo', a.tipo, 'criado', a.criado) order by a.id), '[]')
                 from privado.avisos a where a.jogador = j.id and not a.visto));
end $$;

-- Escolhe as insígnias que aparecem ao lado do nome (até 3, na ordem), {} para
-- nenhuma, ou vazio para a automática (a do cargo, se tiver).
drop function if exists public.escolher_selo(int);
create or replace function public.escolher_selos(selos int[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  j privado.jogadores;
  v int[] := (select array_agg(x order by o) from (select distinct on (x) x, o from unnest(selos) with ordinality u(x, o) order by x, o) d);
begin
  select * into j from privado.jogadores where id = privado.jogador_atual();
  if selos is not null then
    v := coalesce(v, '{}');
    if cardinality(v) > 3 then return jsonb_build_object('erro', 'no_maximo_3'); end if;
    if exists (select 1 from unnest(v) x where x not in (select o.id from privado.opcoes_de_selo(j.id, j.usuario, j.cargo) o)) then
      return jsonb_build_object('erro', 'nao_e_sua');
    end if;
  else
    v := null;
  end if;
  update privado.jogadores set selos = v where id = j.id;
  return jsonb_build_object('ok', true, 'selos', v, 'selo', privado.selo(j.id, j.usuario, j.cargo, v));
end $$;

-- O jogo mostrou os avisos: marca como vistos.
create or replace function public.avisos_vistos(ids bigint[]) returns void
language sql security definer set search_path = '' as $$
  update privado.avisos a set visto = true
   where a.id = any (coalesce(ids, '{}')) and a.jogador = (select j.id from privado.jogadores j where j.usuario = auth.uid())
$$;

/* ---------------------------------------------------------------------
   APELIDOS: filtro, apelidos fofos e denúncias
   --------------------------------------------------------------------- */

-- Deixa o apelido no "formato de comparação": minúsculas, sem acento, números
-- e símbolos trocados pelas letras que imitam (b0st4 → bosta, @ → a) e letras
-- repetidas juntadas (merdaaa → merda).
create or replace function privado.comparavel(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(
           translate(lower(coalesce(p, '')),
                     'áàâãäéèêëíìîïóòôõöúùûüçñ4@31!05$7+8',
                     'aaaaaeeeeiiiiooooouuuucnaaeiioosstb'),
           '([a-z])\1+', '\1', 'g')
$$;

-- O apelido tem termo proibido? Confere o apelido inteiro sem separadores
-- (pega "m.e.r.d.a") e cada palavra dele (para os termos curtos).
create or replace function privado.apelido_proibido(p text) returns boolean
language sql stable set search_path = '' as $$
  with base as (select privado.comparavel(p) as c),
       junto as (select regexp_replace(c, '[^a-z]', '', 'g') as j from base),
       palavras as (select w from base, regexp_split_to_table(c, '[^a-z]+') as w where w <> '')
  select exists (
    select 1 from privado.termos_bloqueados t, junto
     where (not t.inteira and strpos(junto.j, t.termo) > 0)
        or (t.inteira and (junto.j = t.termo or exists (select 1 from palavras where palavras.w = t.termo)))
  )
$$;

-- Atalho para você acrescentar um termo proibido (já no formato de comparação).
create or replace function privado.bloquear_termo(termo text, inteira boolean default false) returns text
language sql set search_path = '' as $$
  insert into privado.termos_bloqueados (termo, inteira) values (privado.comparavel(termo), inteira)
  on conflict (termo) do update set inteira = excluded.inteira
  returning termo
$$;

-- Apelido fofo e único, como "Sr(a) Coelho(a) 4821".
create or replace function privado.apelido_fofo() returns text
language plpgsql volatile set search_path = '' as $$
declare
  bichos text[] := array['Coelho(a)', 'Gato(a)', 'Pato(a)', 'Urso(a)', 'Lobo(a)', 'Macaco(a)', 'Porquinho(a)',
                         'Pinguim', 'Panda', 'Coala', 'Capivara', 'Lontra', 'Raposinha', 'Corujinha',
                         'Tartaruguinha', 'Ouriço', 'Esquilo', 'Golfinho'];
  v text;
  tentativas int := 0;
  limite int := 9999;
begin
  -- número sorteado; se já existir alguém com o mesmo, sorteia de novo
  -- (e, se estiver ficando difícil achar um livre, passa a usar mais dígitos)
  loop
    tentativas := tentativas + 1;
    if tentativas % 20 = 0 then limite := limite * 10 + 9; end if;
    v := 'Sr(a) ' || bichos[1 + floor(random() * array_length(bichos, 1))::int] || ' ' || (1000 + floor(random() * (limite - 999)))::int;
    exit when not exists (select 1 from privado.jogadores j where lower(j.nome) = lower(v));
  end loop;
  return v;
end $$;

-- Apelido que aparece no ranking (o nome do Google nunca aparece). Apelido
-- ofensivo ou reservado não dá erro: vira um apelido fofo, e o jogo avisa.
create or replace function public.definir_nome(nome text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int := privado.jogador_atual();
  v_nome text := btrim(regexp_replace(coalesce(nome, ''), '\s+', ' ', 'g'));
  v_fofo text;
  j privado.jogadores;
begin
  select * into j from privado.jogadores where id = v_jogador for update;
  if j.bloqueado then
    return jsonb_build_object('erro', 'bloqueado');
  end if;
  -- Prazo entre trocas: a primeira escolha é livre; depois dela, 24 horas para
  -- corrigir; depois, uma troca a cada 30 dias. Quem ficou com apelido fofo
  -- (filtro ou moderação) pode escolher outro na hora.
  if j.nome is not null and not privado.e_fofo(j.nome)
     and coalesce(j.correcao_ate, '-infinity') <= now()
     and coalesce(j.troca_em, '-infinity') > now() then
    return jsonb_build_object('erro', 'espera', 'troca_em', j.troca_em);
  end if;
  if char_length(v_nome) not between 3 and 20 or v_nome !~ '^[[:alnum:]][[:alnum:] ._-]*$' then
    return jsonb_build_object('erro', 'nome_invalido');
  end if;
  if privado.apelido_proibido(v_nome) then
    v_fofo := privado.apelido_fofo();
    update privado.jogadores set nome = v_fofo, nome_em = now() where id = v_jogador;
    insert into privado.moderacao (jogador, tentou, ficou, motivo) values (v_jogador, v_nome, v_fofo, 'filtro');
    return jsonb_build_object('ok', true, 'nome', v_fofo, 'trocado', true);
  end if;
  if j.nome is null or privado.e_fofo(j.nome) and j.troca_em is null then
    -- primeira escolha: abre as 24 horas de correção
    update privado.jogadores set nome = v_nome, nome_em = now(),
           correcao_ate = now() + interval '24 hours', troca_em = now() + interval '30 days'
     where id = v_jogador;
  elsif j.correcao_ate > now() then
    -- a correção grátis (uma só): o prazo de 30 dias continua contando da primeira escolha
    update privado.jogadores set nome = v_nome, nome_em = now(), correcao_ate = null where id = v_jogador;
  else
    update privado.jogadores set nome = v_nome, nome_em = now(), correcao_ate = null,
           troca_em = now() + interval '30 days'
     where id = v_jogador;
  end if;
  return jsonb_build_object('ok', true, 'nome', v_nome);
exception when unique_violation then
  return jsonb_build_object('erro', 'nome_em_uso');
end $$;

-- Denuncia o apelido de alguém do ranking. Com 3 denúncias de pessoas
-- diferentes contra o apelido atual, ele vira um apelido fofo na hora.
create or replace function public.denunciar(alvo int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_nome text;
  v_desde timestamptz;
  v_total int;
  v_fofo text;
begin
  if alvo = v_eu then return jsonb_build_object('erro', 'proprio'); end if;
  select j.nome, coalesce(j.nome_em, j.criado) into v_nome, v_desde from privado.jogadores j where j.id = alvo for update;
  if not found or v_nome is null then return jsonb_build_object('erro', 'sem_apelido'); end if;
  if (select count(*) from privado.denuncias d where d.denunciante = v_eu and d.criado > now() - interval '1 day') >= 20 then
    return jsonb_build_object('erro', 'limite');
  end if;
  insert into privado.denuncias (denunciante, alvo, nome) values (v_eu, alvo, v_nome) on conflict do nothing;
  select count(distinct d.denunciante) into v_total from privado.denuncias d
   where d.alvo = denunciar.alvo and d.nome = v_nome and d.criado >= v_desde;
  if v_total >= 3 then
    v_fofo := privado.apelido_fofo();
    update privado.jogadores set nome = v_fofo, nome_em = now() where id = alvo;
    insert into privado.moderacao (jogador, tentou, ficou, motivo) values (alvo, v_nome, v_fofo, 'denuncias');
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Guarda o progresso do aparelho. "base" é o progresso_em que o aparelho
-- conhecia: se outro aparelho salvou depois, devolve o que está na nuvem para
-- o jogo juntar os dois e tentar de novo (nada é perdido).
create or replace function public.salvar_progresso(dados jsonb, base timestamptz default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int := privado.jogador_atual();
  j privado.jogadores;
begin
  if dados is null or jsonb_typeof(dados) <> 'object' then
    return jsonb_build_object('erro', 'dados_invalidos');
  end if;
  if octet_length(dados::text) > 16384 then
    return jsonb_build_object('erro', 'grande_demais');
  end if;
  select * into j from privado.jogadores where id = v_jogador for update;
  if j.progresso_em is not null and (base is null or base < j.progresso_em) then
    return jsonb_build_object('conflito', true, 'dados', j.progresso, 'progresso_em', j.progresso_em);
  end if;
  update privado.jogadores set progresso = dados, progresso_em = now()
   where id = v_jogador
   returning progresso_em into j.progresso_em;
  return jsonb_build_object('ok', true, 'progresso_em', j.progresso_em);
end $$;

-- Os rankings devolvem o número do jogador (para o botão de denunciar).
drop function if exists public.ranking_do_dia(int);
drop function if exists public.ranking_da_semana();
drop function if exists public.ranking_de_sequencias();
drop function if exists public.ranking_do_dia(int, boolean);
drop function if exists public.ranking_da_semana(boolean);
drop function if exists public.ranking_do_mes(boolean);
drop function if exists public.ranking_de_sequencias(boolean);

-- Quem entra no ranking "Amigos": a própria conta e os amigos dela.
create or replace function privado.circulo() returns setof int
language sql stable security definer set search_path = '' as $$
  with eu as (select j.id from privado.jogadores j where j.usuario = auth.uid())
  select id from eu
  union select case when a.a = eu.id then a.b else a.a end from privado.amizades a, eu where eu.id in (a.a, a.b)
$$;

/* ---------------------------------------------------------------------
   INSÍGNIAS E PERMISSÕES DA EQUIPE
   --------------------------------------------------------------------- */

-- Cargo que vale para o jogador: o dono (privado.admins) tem sempre o cargo de dono.
create or replace function privado.cargo_de(p_usuario uuid, p_cargo int) returns int
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from privado.admins a where a.usuario = p_usuario)
              then (select c.id from privado.cargos c where c.dono limit 1) else p_cargo end
$$;

-- Insígnias que o jogador pode mostrar: a do cargo primeiro, depois as que ganhou.
drop function if exists privado.opcoes_de_selo(int, uuid, int) cascade;
create or replace function privado.opcoes_de_selo(p_jogador int, p_usuario uuid, p_cargo int)
returns table (id int, nome text, icone text, cor text, do_cargo boolean, descricao text, visual text)
language sql stable security definer set search_path = '' as $$
  select i.id, i.nome, i.icone, i.cor, true, i.descricao, i.visual from privado.cargos c join privado.insignias i on i.id = c.insignia
   where c.id = privado.cargo_de(p_usuario, p_cargo)
  union all
  select i.id, i.nome, i.icone, i.cor, false, i.descricao, i.visual from privado.jogador_insignias ji join privado.insignias i on i.id = ji.insignia
   where ji.jogador = p_jogador
$$;

-- As insígnias que aparecem ao lado do nome: {n: nome, i: ícone, c: cor da primeira,
-- mais: [{n, i}] das outras (até 3 no total)}, ou vazio. Sem escolha, aparece só a do
-- cargo (ou a primeira que ganhou). Só é calculada para as linhas que vão para a tela.
drop function if exists privado.selo(int, uuid, int, int);
create or replace function privado.selo(p_jogador int, p_usuario uuid, p_cargo int, p_selos int[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  with o as (select * from privado.opcoes_de_selo(p_jogador, p_usuario, p_cargo)),
  escolhidas as (
    select o.*, coalesce(array_position(p_selos, o.id), 0) as ordem from o
     where p_selos is not null and o.id = any (p_selos)
    union all
    select x.* from (select o.*, 0 as ordem from o where p_selos is null order by o.do_cargo desc, o.id limit 1) x
  ), l as (select e.*, row_number() over (order by e.ordem, e.do_cargo desc, e.id) as n from escolhidas e)
  select case when not exists (select 1 from l) then null else
    (select jsonb_build_object('n', l.nome, 'i', l.icone, 'c', l.cor,
            'o', exists (select 1 from privado.cargos c where c.dono and c.insignia = l.id)) from l where l.n = 1)   -- o: é a do dono
    || jsonb_build_object('mais', (select coalesce(jsonb_agg(jsonb_build_object('n', l.nome, 'i', l.icone) order by l.n), '[]') from l where l.n between 2 and 3)) end
$$;

-- Cartão do jogador (tocar no nome no ranking): insígnias que ele mostra, com a
-- descrição, e os números da Palavra do dia. Mesmo nível de informação do ranking.
create or replace function public.cartao(jogador int) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nome', coalesce(j.nome, 'Jogador ' || j.id), 'codigo', j.codigo,
    'jogos', j.jogos, 'vitorias', j.vitorias, 'sequencia', privado.sequencia_viva(j.sequencia, j.ultimo_dia), 'melhor', j.melhor,
    'conquistas', j.conquistas,
    'insignias', (
      with o as (select * from privado.opcoes_de_selo(j.id, j.usuario, j.cargo)),
      e as (select o.*, coalesce(array_position(j.selos, o.id), 0) as ordem from o where j.selos is not null and o.id = any (j.selos)
            union all
            select x.* from (select o.*, 0 as ordem from o where j.selos is null order by o.do_cargo desc, o.id limit 1) x)
      select coalesce(jsonb_agg(jsonb_build_object('n', e.nome, 'i', e.icone, 'c', e.cor, 'd', e.descricao) order by e.ordem, e.do_cargo desc, e.id), '[]')
        from (select * from e order by e.ordem, e.do_cargo desc, e.id limit 3) e))
    from privado.jogadores j where j.id = cartao.jogador
$$;

-- Cartão pelo ID público (#ABC123), usado no online: o mesmo cartão e, para quem tem
-- conta, a relação com o jogador (eu, amigo, pedido enviado ou recebido), para o botão de amizade.
create or replace function public.cartao_codigo(codigo text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_outro int;
  v_relacao text := '';
begin
  select j.id into v_outro from privado.jogadores j where j.codigo = upper(trim(cartao_codigo.codigo));
  if v_outro is null then return null; end if;
  if v_eu = v_outro then v_relacao := 'eu';
  elsif v_eu is not null then
    v_relacao := case
      when exists (select 1 from privado.amizades a where a.a = least(v_eu, v_outro) and a.b = greatest(v_eu, v_outro)) then 'amigo'
      when exists (select 1 from privado.pedidos_amizade p where p.de = v_eu and p.para = v_outro) then 'enviado'
      when exists (select 1 from privado.pedidos_amizade p where p.de = v_outro and p.para = v_eu) then 'recebido'
      else '' end;
  end if;
  return public.cartao(v_outro) || jsonb_build_object('relacao', v_relacao, 'conta', v_eu is not null);
end $$;

-- Guarda as conquistas que aparecem no cartão (até 3, mais o total de níveis).
-- Só aceita o formato certo e valores pequenos: é enfeite, não prova de nada.
create or replace function public.mostrar_conquistas(dados jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_jogador int := privado.jogador_atual();
  v_lista jsonb := coalesce(dados -> 'l', '[]');
  v_total int;
begin
  if v_jogador is null then return jsonb_build_object('erro', 'sem_conta'); end if;
  if jsonb_typeof(dados) <> 'object' or jsonb_typeof(v_lista) <> 'array' or jsonb_array_length(v_lista) > 3
     or jsonb_typeof(dados -> 't') <> 'number' then
    return jsonb_build_object('erro', 'dados');
  end if;
  v_total := (dados ->> 't')::numeric::int;
  if v_total not between 0 and 500 or exists (
       select 1 from jsonb_array_elements(v_lista) e
        where jsonb_typeof(e) <> 'array' or jsonb_array_length(e) <> 2
           or coalesce(e ->> 0, '') !~ '^[a-z][a-z-]{2,20}$'
           or jsonb_typeof(e -> 1) <> 'number' or (e ->> 1)::numeric not between 1 and 6) then
    return jsonb_build_object('erro', 'dados');
  end if;
  update privado.jogadores set conquistas = jsonb_build_object('t', v_total, 'l', v_lista) where id = v_jogador;
  return jsonb_build_object('ok', true);
end $$;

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

-- Aceitei ou recusei: o convite sai.
create or replace function public.responder_convite(id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  delete from privado.convites c where c.id = responder_convite.id and c.para = privado.jogador_atual();
  return jsonb_build_object('ok', true);
end $$;

-- O jogo está aberto: anota "online agora" (no máximo uma escrita a cada 90 s).
create or replace function public.estou_online() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update privado.jogadores j set online_em = now()
   where j.usuario = auth.uid() and j.mostrar_online
     and (j.online_em is null or j.online_em < now() - interval '90 seconds');
  return jsonb_build_object('ok', true);
end $$;

-- Liga ou desliga o "online agora" (desligado: some na hora para os amigos).
create or replace function public.mostrar_online(liga boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  update privado.jogadores j set mostrar_online = coalesce(mostrar_online.liga, true),
         online_em = case when coalesce(mostrar_online.liga, true) then j.online_em end
   where j.id = privado.jogador_atual();
  return jsonb_build_object('ok', true);
end $$;

-- O jogador atual pode fazer isso? (o dono pode tudo)
create or replace function privado.pode(permissao text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.admins a where a.usuario = auth.uid())
      or exists (select 1 from privado.jogadores j join privado.cargos c on c.id = j.cargo
                  where j.usuario = auth.uid() and permissao = any (c.permissoes))
$$;

-- Quem da equipe está agindo (para o histórico).
create or replace function privado.autor() returns int
language sql stable security definer set search_path = '' as $$
  select j.id from privado.jogadores j where j.usuario = auth.uid()
$$;

-- Alguém da equipe (cargo ou dono)? Só o dono mexe em quem é da equipe.
create or replace function privado.e_equipe(p_jogador int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.jogadores j where j.id = p_jogador
                  and (j.cargo is not null or exists (select 1 from privado.admins a where a.usuario = j.usuario)))
$$;

-- Penalidades precisam de motivo (3 a 300 letras).
create or replace function privado.motivo_ok(m text) returns boolean
language sql immutable set search_path = '' as $$
  select char_length(btrim(coalesce(m, ''))) between 3 and 300
$$;

-- Todos os rankings: os 50 primeiros e, se a pessoa estiver fora deles, a linha
-- dela também (com a posição de verdade, como "132º"). Com amigos = true, só
-- a pessoa e os amigos dela.

-- Hoje: quem acertou, por tentativas e depois por tempo.
drop function if exists public.ranking_do_dia(int, boolean);   -- a resposta ganhou a coluna "selo"
create or replace function public.ranking_do_dia(dia int default null, amigos boolean default false)
returns table (posicao int, nome text, tentativas int, segundos int, sequencia int, eu boolean, id int, selo jsonb)
language sql stable security definer set search_path = '' as $$
  with r as (
    select (row_number() over (order by p.tentativas, p.segundos, p.jogador))::int as posicao,
           coalesce(j.nome, 'Jogador ' || j.id) as nome, p.tentativas::int as tentativas, p.segundos,
           privado.sequencia_viva(j.sequencia, j.ultimo_dia) as sequencia, j.usuario is not distinct from auth.uid() as eu, j.id,
           j.usuario, j.cargo, j.selos
      from privado.partidas_dia p
      join privado.jogadores j on j.id = p.jogador
     where p.dia = coalesce(ranking_do_dia.dia, privado.hoje()) and p.ganhou
       and (not amigos or j.id in (select privado.circulo()))
  )
  select r.posicao, r.nome, r.tentativas, r.segundos, r.sequencia, r.eu, r.id, privado.selo(r.id, r.usuario, r.cargo, r.selos)
    from r where r.posicao <= 50 or r.eu order by r.posicao
$$;

-- Pontos num intervalo de dias: acertar em 1 tentativa vale 6 pontos, em 6
-- vale 1; errar ou não jogar vale 0. Premia quem joga sempre, então uma conta
-- nova não passa na frente só por acertar um dia de primeira.
drop function if exists public.ranking_da_semana(boolean);
drop function if exists public.ranking_do_mes(boolean);
drop function if exists privado.ranking_pontos(int, int, boolean);
create or replace function privado.ranking_pontos(de int, ate int, amigos boolean)
returns table (posicao int, nome text, pontos int, dias int, segundos int, eu boolean, id int, selo jsonb)
language sql stable security definer set search_path = '' as $$
  with soma as (
    select p.jogador, sum(7 - p.tentativas)::int as pontos, count(*)::int as dias, sum(p.segundos)::int as segundos
      from privado.partidas_dia p
     where p.ganhou and p.dia between de and ate
       and (p.dia >= privado.dia_lancamento() or privado.hoje() < privado.dia_lancamento())   -- depois do lançamento, o beta não conta
       and (not amigos or p.jogador in (select privado.circulo()))
     group by p.jogador
  ), r as (
    select (row_number() over (order by s.pontos desc, s.segundos, s.jogador))::int as posicao,
           coalesce(j.nome, 'Jogador ' || j.id) as nome, s.pontos, s.dias, s.segundos,
           j.usuario is not distinct from auth.uid() as eu, j.id, j.usuario, j.cargo, j.selos
      from soma s join privado.jogadores j on j.id = s.jogador
  )
  select r.posicao, r.nome, r.pontos, r.dias, r.segundos, r.eu, r.id, privado.selo(r.id, r.usuario, r.cargo, r.selos)
    from r where r.posicao <= 50 or r.eu order by r.posicao
$$;

-- Semana: os últimos 7 dias.
create or replace function public.ranking_da_semana(amigos boolean default false)
returns table (posicao int, nome text, pontos int, dias int, segundos int, eu boolean, id int, selo jsonb)
language sql stable security definer set search_path = '' as $$
  select * from privado.ranking_pontos(privado.hoje() - 6, privado.hoje(), amigos)
$$;

-- Mês: do dia 1 do mês (horário de Brasília) até hoje. O mês sai de privado.hoje(), o mesmo
-- "hoje" da semana e de jogar_dia (assim os dois nunca discordam, e o teste consegue fingir o dia).
create or replace function public.ranking_do_mes(amigos boolean default false)
returns table (posicao int, nome text, pontos int, dias int, segundos int, eu boolean, id int, selo jsonb)
language sql stable security definer set search_path = '' as $$
  select * from privado.ranking_pontos(
    (date_trunc('month', (date '2026-12-08' + privado.hoje())::timestamp)::date - date '2026-12-08')::int,
    privado.hoje(), amigos)
$$;

-- Maiores sequências que ainda estão valendo.
drop function if exists public.ranking_de_sequencias(boolean);
create or replace function public.ranking_de_sequencias(amigos boolean default false)
returns table (posicao int, nome text, sequencia int, melhor int, eu boolean, id int, selo jsonb)
language sql stable security definer set search_path = '' as $$
  with r as (
    select (row_number() over (order by j.sequencia desc, j.melhor desc, j.id))::int as posicao,
           coalesce(j.nome, 'Jogador ' || j.id) as nome, j.sequencia::int as sequencia, j.melhor::int as melhor,
           j.usuario is not distinct from auth.uid() as eu, j.id, j.usuario, j.cargo, j.selos as s
      from privado.jogadores j
     where privado.sequencia_viva(j.sequencia, j.ultimo_dia) > 0
       and (not amigos or j.id in (select privado.circulo()))
  )
  select r.posicao, r.nome, r.sequencia, r.melhor, r.eu, r.id, privado.selo(r.id, r.usuario, r.cargo, r.s)
    from r where r.posicao <= 50 or r.eu order by r.posicao
$$;

/* ---------------------------------------------------------------------
   AMIGOS (pelo ID público: #7K3Q9P)
   Pedido e aceite, como no Discord: ninguém vira seu amigo sem você aceitar.
   --------------------------------------------------------------------- */

create or replace function privado.por_codigo(codigo text) returns int
language sql stable set search_path = '' as $$
  -- "por_codigo.codigo" é o parâmetro (sem o prefixo, o SQL entenderia a coluna j.codigo)
  select j.id from privado.jogadores j where j.codigo = upper(regexp_replace(coalesce(por_codigo.codigo, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

-- Aviso de amizade para alguém ("X quer ser seu amigo", "X aceitou seu pedido"). Um aviso igual
-- ainda não visto não se repete (pedir, cancelar e pedir de novo não enche a caixa da pessoa).
create or replace function privado.avisar_amizade(p_para int, p_de int, p_aceitou boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_texto text := (select coalesce(j.nome, 'Jogador ' || j.id) || ' (#' || j.codigo || ')' from privado.jogadores j where j.id = p_de)
                  || case when p_aceitou then ' aceitou seu pedido de amizade.' else ' quer ser seu amigo.' end;
begin
  if v_texto is null or exists (select 1 from privado.avisos a where a.jogador = p_para and a.tipo = 'amizade' and not a.visto and a.texto = v_texto) then
    return;
  end if;
  insert into privado.avisos (jogador, texto, tipo) values (p_para, v_texto, 'amizade');
end $$;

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

-- Desfaz a amizade ou cancela um pedido enviado.
create or replace function public.remover_amigo(codigo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_outro int := privado.por_codigo(codigo);
begin
  delete from privado.amizades a where a.a = least(v_eu, v_outro) and a.b = greatest(v_eu, v_outro);
  delete from privado.pedidos_amizade p where p.de = v_eu and p.para = v_outro;
  return jsonb_build_object('ok', true);
end $$;

-- Amigos, pedidos recebidos e pedidos enviados.
create or replace function public.meus_amigos() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_mostro boolean := (select j.mostrar_online from privado.jogadores j where j.id = v_eu);
begin
  return jsonb_build_object(
    'amigos', (select coalesce(jsonb_agg(x order by x.nome), '[]') from (
        select j.codigo, coalesce(j.nome, 'Jogador ' || j.id) as nome,
               privado.sequencia_viva(j.sequencia, j.ultimo_dia) as sequencia,
               (j.ultimo_dia = privado.hoje()) as jogou_hoje, privado.selo(j.id, j.usuario, j.cargo, j.selos) as selo,
               case when v_mostro and j.mostrar_online then j.online_em end as visto
          from privado.amizades a join privado.jogadores j on j.id = case when a.a = v_eu then a.b else a.a end
         where v_eu in (a.a, a.b)) x),
    'recebidos', (select coalesce(jsonb_agg(x order by x.criado desc), '[]') from (
        select j.codigo, coalesce(j.nome, 'Jogador ' || j.id) as nome, p.criado
          from privado.pedidos_amizade p join privado.jogadores j on j.id = p.de where p.para = v_eu) x),
    'enviados', (select coalesce(jsonb_agg(x order by x.criado desc), '[]') from (
        select j.codigo, coalesce(j.nome, 'Jogador ' || j.id) as nome, p.criado
          from privado.pedidos_amizade p join privado.jogadores j on j.id = p.para where p.de = v_eu) x)
  );
end $$;

-- Apaga a conta e tudo dela (botão "Apagar minha conta" no jogo).
create or replace function public.apagar_minha_conta() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('erro', 'precisa_entrar'); end if;
  delete from privado.jogadores where usuario = v_uid;
  delete from auth.users where id = v_uid;
  return jsonb_build_object('ok', true);
end $$;

/* ---------------------------------------------------------------------
   MODERAÇÃO (para você, no SQL Editor; veja supabase/LEIAME.md)
   --------------------------------------------------------------------- */

-- Denúncias recebidas, das mais recentes para as mais antigas.
create or replace view privado.denuncias_resumo as
  select j.id as jogador, j.nome as apelido_atual, d.nome as apelido_denunciado,
         count(distinct d.denunciante) as denuncias, max(d.criado) as ultima
    from privado.denuncias d join privado.jogadores j on j.id = d.alvo
   group by j.id, j.nome, d.nome
   order by ultima desc;

-- Troca o apelido de alguém por um fofo.
create or replace function privado.renomear(jogador int) returns text
language plpgsql set search_path = '' as $$
declare v text := privado.apelido_fofo();
begin
  update privado.jogadores set nome = v, nome_em = now() where id = renomear.jogador;
  return v;
end $$;

-- Impede alguém de escolher apelido (e já troca o atual por um fofo). Para desfazer: privado.desbloquear(id).
create or replace function privado.bloquear(jogador int) returns text
language plpgsql set search_path = '' as $$
begin
  update privado.jogadores set bloqueado = true where id = bloquear.jogador;
  return privado.renomear(jogador);
end $$;

create or replace function privado.desbloquear(jogador int) returns void
language sql set search_path = '' as $$
  update privado.jogadores set bloqueado = false where id = desbloquear.jogador
$$;

/* ---------------------------------------------------------------------
   PAINEL E CÓPIA DE SEGURANÇA (só para quem está em privado.admins)
   --------------------------------------------------------------------- */

-- O jogo chama uma vez por dia em cada aparelho.
-- Limite de 50 mil visitas por dia: alguém inventando códigos em massa não
-- consegue encher o banco (o painel só conta, nada depende disso).
create or replace function public.registrar_visita(visitante uuid) returns void
language sql security definer set search_path = '' as $$
  insert into privado.visitas (dia, visitante)
  select privado.hoje(), visitante
   where (select count(*) from privado.visitas v where v.dia = privado.hoje()) < 50000
  on conflict do nothing
$$;

create or replace function privado.sou_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from privado.admins a where a.usuario = auth.uid())
$$;

-- Números dos últimos dias, para painel.html.
create or replace function public.painel(dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoje int := privado.hoje();
  v_de int := privado.hoje() - least(greatest(coalesce(dias, 30), 1), 90) + 1;
begin
  if not privado.pode('numeros') then return jsonb_build_object('erro', 'sem_permissao'); end if;
  return jsonb_build_object(
    'hoje', v_hoje,
    'dias', (
      select coalesce(jsonb_agg(l order by l.dia), '[]'::jsonb) from (
        select d.dia,
               to_char(date '2026-12-08' + d.dia, 'DD/MM') as data,
               (select count(*) from privado.visitas v where v.dia = d.dia) as pessoas,
               (select count(*) from privado.visitas v where v.dia = d.dia
                  and not exists (select 1 from privado.visitas o where o.visitante = v.visitante and o.dia < d.dia)) as novas,
               case when d.dia < v_hoje then
                 (select count(*) from privado.visitas v where v.dia = d.dia
                    and exists (select 1 from privado.visitas o where o.visitante = v.visitante and o.dia = d.dia + 1))
               end as voltaram,
               (select count(*) from privado.visitas v where v.dia = d.dia and v.diaria is not null)
                 + (select count(*) from privado.partidas_dia p where p.dia = d.dia and p.ganhou is not null) as diaria,
               (select count(*) from privado.visitas v where v.dia = d.dia and v.diaria > 0)
                 + (select count(*) from privado.partidas_dia p where p.dia = d.dia and p.ganhou) as acertos,
               (select count(*) from privado.jogadores j
                 where (j.criado at time zone 'America/Sao_Paulo')::date = date '2026-12-08' + d.dia) as contas_novas
          from generate_series(v_de, v_hoje) as d(dia)
      ) l),
    'contas', (select count(*) from privado.jogadores),
    'contas_ativas_7d', (select count(*) from privado.jogadores j where j.ultimo_dia >= v_hoje - 6 or j.visto > now() - interval '7 days'),
    'pessoas_7d', (select count(distinct v.visitante) from privado.visitas v where v.dia > v_hoje - 7),
    'denuncias_pendentes', (select count(*) from privado.denuncias_resumo),
    'mensagens_novas', (select count(*) from privado.mensagens m where not m.lida and not m.resolvida)
  );
end $$;

-- Cópia de segurança de tudo o que é do jogo, num arquivo só (botão do painel).
create or replace function public.copia_de_seguranca() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.sou_admin() then return jsonb_build_object('erro', 'sem_permissao'); end if;
  perform privado.marcar('ultima_copia', to_jsonb(now()));       -- aparece no painel (Sistema)
  return jsonb_build_object(
    'letrada_backup', 1,
    'criado', now(),
    'contas', (select coalesce(jsonb_agg(x), '[]') from (
                 select u.id, u.email, u.created_at from auth.users u
                  where exists (select 1 from privado.jogadores j where j.usuario = u.id)) x),
    'jogadores', (select coalesce(jsonb_agg(j), '[]') from privado.jogadores j),
    'partidas_dia', (select coalesce(jsonb_agg(p), '[]') from privado.partidas_dia p),
    'denuncias', (select coalesce(jsonb_agg(d), '[]') from privado.denuncias d),
    'moderacao', (select coalesce(jsonb_agg(m), '[]') from privado.moderacao m),
    'mensagens', (select coalesce(jsonb_agg(m), '[]') from privado.mensagens m),
    'termos_bloqueados', (select coalesce(jsonb_agg(t), '[]') from privado.termos_bloqueados t),
    'palavras_do_dia', (select coalesce(jsonb_agg(w order by w.ordem), '[]') from privado.palavras_do_dia w),
    'admins', (select coalesce(jsonb_agg(a), '[]') from privado.admins a),
    'insignias', (select coalesce(jsonb_agg(i), '[]') from privado.insignias i),
    'cargos', (select coalesce(jsonb_agg(c), '[]') from privado.cargos c),
    'jogador_insignias', (select coalesce(jsonb_agg(x), '[]') from privado.jogador_insignias x),
    'registro_equipe', (select coalesce(jsonb_agg(r), '[]') from privado.registro_equipe r),
    'avisos', (select coalesce(jsonb_agg(a), '[]') from privado.avisos a),
    'torneios', (select coalesce(jsonb_agg(t), '[]') from privado.torneios t),
    'torneio_palavras', (select coalesce(jsonb_agg(t), '[]') from privado.torneio_palavras t),
    'torneio_partidas', (select coalesce(jsonb_agg(t), '[]') from privado.torneio_partidas t),
    'chaves', (select coalesce(jsonb_agg(c), '[]') from privado.chaves c),
    'chave_jogadores', (select coalesce(jsonb_agg(c), '[]') from privado.chave_jogadores c),
    'chave_palavras', (select coalesce(jsonb_agg(c), '[]') from privado.chave_palavras c),
    'chave_partidas', (select coalesce(jsonb_agg(c), '[]') from privado.chave_partidas c),
    'anuncios', (select coalesce(jsonb_agg(a), '[]') from privado.anuncios a),
    'enquete_votos', (select coalesce(jsonb_agg(v), '[]') from privado.enquete_votos v),
    'aparencias', (select coalesce(jsonb_agg(a), '[]') from privado.aparencias a)
  );
end $$;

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
