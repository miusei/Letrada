-- LETRADA — estrutura do servidor, PARTE 1 DE 2.
-- Gerado de estrutura.sql por ferramentas/divide_estrutura.py. Rode as partes EM ORDEM
-- (cada uma numa query nova do SQL Editor). Pode rodar de novo: nada é apagado.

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
-- convite para jogar online: vale 2 minutos e some (um por par de amigos; convidar de novo troca)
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
alter table privado.avisos add column if not exists tipo text not null default 'moderacao';   -- 'moderacao' ou 'premio' (ganhou insígnia ou cargo)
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
  select case when p_ultimo >= privado.hoje() - 1 then p_seq else 0 end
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
create or replace function public.jogar_dia(palpite text) returns jsonb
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

  insert into privado.partidas_dia (jogador, dia) values (v_jogador, v_dia) on conflict do nothing;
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
    v_seq := case when not v_ganhou then 0 when v_ultimo = v_dia - 1 then j.sequencia + 1 else 1 end;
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

-- Convidar um amigo para a sala online que acabou de ser criada. O convite vale 2 minutos.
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
  delete from privado.convites c where c.criado < now() - interval '2 minutes';      -- os vencidos saem na hora
  insert into privado.convites (de, para, sala, modo) values (v_eu, v_amigo, convidar.sala, convidar.modo)
  on conflict (de, para) do update set sala = excluded.sala, modo = excluded.modo, criado = now();
  return jsonb_build_object('ok', true);
end $$;

-- Convites para mim que ainda valem (dos últimos 2 minutos).
create or replace function public.meus_convites() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', coalesce(j.nome, 'Jogador ' || j.id), 'sala', c.sala, 'modo', c.modo,
                                               'criado', c.criado) order by c.criado desc), '[]')
    from privado.convites c join privado.jogadores j on j.id = c.de
   where c.para = (select x.id from privado.jogadores x where x.usuario = auth.uid())   -- leitura simples: sem escrita a cada consulta
     and c.criado > now() - interval '2 minutes'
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

-- Mês: do dia 1 do mês (horário de Brasília) até hoje.
create or replace function public.ranking_do_mes(amigos boolean default false)
returns table (posicao int, nome text, pontos int, dias int, segundos int, eu boolean, id int, selo jsonb)
language sql stable security definer set search_path = '' as $$
  select * from privado.ranking_pontos(
    (date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date - date '2026-12-08')::int,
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
     where j.sequencia > 0 and j.ultimo_dia >= privado.hoje() - 1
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

-- Manda pedido de amizade. Se a outra pessoa já tinha pedido, vira amizade na hora.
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
  if exists (select 1 from privado.pedidos_amizade p where p.de = v_outro and p.para = v_eu) then
    delete from privado.pedidos_amizade p where (p.de, p.para) in ((v_outro, v_eu), (v_eu, v_outro));
    insert into privado.amizades (a, b) values (least(v_eu, v_outro), greatest(v_eu, v_outro));
    return jsonb_build_object('ok', true, 'amigos', true);
  end if;
  if (select count(*) from privado.amizades a where v_eu in (a.a, a.b)) >= 200 then
    return jsonb_build_object('erro', 'limite_amigos');
  end if;
  if (select count(*) from privado.pedidos_amizade p where p.de = v_eu and p.criado > now() - interval '1 day') >= 30 then
    return jsonb_build_object('erro', 'limite_pedidos');
  end if;
  insert into privado.pedidos_amizade (de, para) values (v_eu, v_outro) on conflict do nothing;
  return jsonb_build_object('ok', true, 'pedido', true);
end $$;

-- Aceita ou recusa um pedido recebido.
create or replace function public.responder_pedido(codigo text, aceitar boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_eu int := privado.jogador_atual();
  v_outro int := privado.por_codigo(codigo);
begin
  delete from privado.pedidos_amizade p where p.de = v_outro and p.para = v_eu;
  if not found then return jsonb_build_object('erro', 'sem_pedido'); end if;
  if aceitar then
    insert into privado.amizades (a, b) values (least(v_eu, v_outro), greatest(v_eu, v_outro)) on conflict do nothing;
  end if;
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
