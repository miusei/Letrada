# Servidor (Supabase)

Ranking da Palavra do dia e progresso salvo com login Google. O jogo continua funcionando sem isso; o servidor só entra para quem entrar com Google.

## Arquivos

| Arquivo | O que é | Vai pro GitHub? |
|---|---|---|
| `estrutura.sql` | Tabelas, regras de segurança, funções que conferem os palpites, rankings e limpeza automática (o original, para editar) | Sim |
| `estrutura-parte1.sql`, `estrutura-parte2.sql`, ... | O mesmo `estrutura.sql` dividido em partes que cabem no SQL Editor (ele corta colagens com mais de ~100 mil caracteres). **É isto que se roda à mão no Supabase** (a Action aplica o `estrutura.sql` sozinha) | Sim |
| `notificacoes.sql` | Só as mudanças da 1.57.0 e da 1.57.1 (`confirmar_aviso` das notificações, com o tipo 'convite'; convite para jogar valendo 3 minutos), para colar no SQL Editor e rodar enquanto a Action estiver sem o segredo `SUPABASE_DB_URL`. Pode rodar de novo; já está dentro do `estrutura.sql` | Sim |
| `amigos-limite.sql` | Só o limite de 50 amigos (`adicionar_amigo`, `responder_pedido` e `privado.amigos_cheio`), para colar no SQL Editor e rodar uma vez enquanto a Action estiver sem o segredo `SUPABASE_DB_URL`. Pode rodar de novo; já está dentro do `estrutura.sql` | Sim |
| `palavras.sql` | Palavras aceitas como palpite e datas especiais (gerado; a Action aplica sozinha depois da estrutura) | Sim |
| `bloqueadas.sql` | Lista inicial de palavras proibidas em apelidos e nomes reservados | Sim |
| `diarias.sql` | **Ordem secreta** das palavras do dia (gerado) | **Não** (está no `.gitignore`) |
| `teste/` | Testes num PostgreSQL local | Sim |
| `../painel.html` | Painel de uso e cópia de segurança (só para administradores) | Sim |
| `../.github/workflows/backup.yml` | Cópia de segurança semanal automática | Sim |
| `../.github/workflows/estrutura.yml` | Testa e aplica `estrutura.sql` no Supabase quando ele muda | Sim |

## Montar o servidor (uma vez)

1. Crie o projeto em [supabase.com](https://supabase.com), plano grátis, região São Paulo.
2. **Authentication → Sign In / Providers**:
   - ligue **Google** (veja abaixo);
   - **deixe Anonymous desligado** (o jogo não usa);
   - em **Email**, desligue "Allow new users to sign up" (só Google entra no ranking).
3. **Authentication → URL Configuration**: Site URL `https://jogueletrada.com.br/` e, em Redirect URLs,
   `https://jogueletrada.com.br/**` e `https://miusei.github.io/Letrada/**` (endereço antigo, enquanto houver quem abra por ele).
4. **Integrations → Cron**: ative (é o que roda a limpeza diária).
5. **SQL Editor → New query**: cole e rode, nesta ordem, `estrutura-parte1.sql`, `estrutura-parte2.sql` (cada um numa query nova), `palavras.sql`, `bloqueadas.sql` e `diarias.sql`. Se rodar a estrutura antes de ativar o Cron, rode ele de novo depois.
6. Mande para o desenvolvedor só a **URL do projeto** e a **chave anon/publishable** (Project Settings → API). Essas duas são públicas: vão dentro do jogo.

> Nunca compartilhe a chave `service_role`/secret, a senha do banco nem o Client Secret do Google.

### Login com Google

No [Google Cloud Console](https://console.cloud.google.com): crie um projeto → **APIs e serviços → Tela de consentimento OAuth** (tipo Externo, nome "Letrada") → **Credenciais → Criar credenciais → ID do cliente OAuth** → tipo **Aplicativo da Web**. Em "URIs de redirecionamento autorizados", cole o endereço que a tela do Google no Supabase mostra (`https://SEU-PROJETO.supabase.co/auth/v1/callback`). Copie o Client ID e o Client Secret gerados **direto** para a tela do Google no Supabase.

## Atualizar

- Mudou `estrutura.sql`: gere as partes com `python ferramentas/divide_estrutura.py` e envie para a `main`. A Action **Estrutura do servidor** (`.github/workflows/estrutura.yml`) testa o SQL e, se passar, aplica o `estrutura.sql` no Supabase numa transação só (e depois o `palavras.sql`), com o mesmo segredo `SUPABASE_DB_URL` da cópia de segurança (veja abaixo). Também dá para mandar rodar em **Actions → Estrutura do servidor → Run workflow**. Sem a Action (emergência): rode cada parte, em ordem, numa query nova do SQL Editor (não apaga nada). Detalhes em `guia/servidor.md`.
- Mudou a lista de palavras do jogo (ou `ferramentas/bloqueio.txt` ou `so-palpite.txt`): `python ferramentas/filtra_palavras.py`, `python ferramentas/gera_supabase.py` e `node ferramentas/respostas_servidor.mjs`, e envie para a `main`: a mesma Action aplica o `palavras.sql` novo depois da estrutura (ele também tira do servidor as palavras bloqueadas). Sem a Action, rode o `palavras.sql` no SQL Editor. **Não** rode o `diarias.sql` novo: rodar de novo não muda os dias que já existem, só acrescentaria palavras no fim. Guarde o `diarias.sql` original fora do GitHub (ou não guarde: a ordem já está no banco). Dias que já tinham caído numa palavra que não pode ser resposta: `troca-ofensivas.sql`, à mão e nunca no GitHub.

## Painel

Em **https://jogueletrada.com.br/painel.html** (não tem link no jogo). O menu à esquerda tem cinco grupos; cada pessoa da equipe só vê o que o cargo permite:

- **Geral:** *Visão geral* (o que precisa de atenção — denúncias, mensagens, limpeza que não rodou, lista de palavras perto do fim, cópia antiga — e os números de hoje) e *Números* (aberturas, novos, quem voltou, Palavras do dia terminadas e acertadas, contas).
- **Comunidade:** *Moderação* (denúncias, termos proibidos, bloqueados), *Jogadores* (buscar por código, penalidades, insígnias e, para o dono, o cargo na equipe), *Mensagens* (sugestões e erros) e *Avisos* (para todos).
- **Jogo:** *Torneios*, *Aparências* e *Insígnias*.
- **Equipe:** *Membros e cargos* e *Histórico* (tudo o que a equipe fez, com filtro por ação).
- **Sistema** (só o dono): tamanho do banco perto do limite de 500 MB do plano grátis, linhas por tabela, quando rodaram a limpeza e a última cópia, botão para rodar a limpeza agora e ver a Palavra do dia de ontem, hoje ou amanhã (fica no histórico).

No topo fica o botão de **cópia de segurança** manual.

A contagem não usa rastreador: cada aparelho cria um código aleatório (sem nome, e-mail ou nada da pessoa) e o jogo avisa o servidor uma vez por dia. Os códigos ficam 90 dias.

Para liberar o painel para a sua conta (uma vez, depois de entrar com Google no jogo ou no painel):

```sql
insert into privado.admins select id from auth.users where email = 'SEU-EMAIL@gmail.com';
```

## Avisos para todos

Na seção **Avisos** do painel publica um recado no jogo sem precisar de versão nova: título, texto, começo e fim (horário de Brasília, até 60 dias) e, se quiser, um botão que abre os torneios, o Clássico ou um link `https://`.

- **Janela:** abre uma vez em cada aparelho.
- **Faixa:** fica no topo do jogo até a pessoa fechar.

Aparece para todo mundo, com ou sem conta. "Tirar do ar" encerra na hora (o que ainda não começou é cancelado). Quem pode publicar: o dono e os cargos com a permissão **Avisos para todos** (aba Equipe). Cada aviso fica no histórico da equipe.

## Torneios

- **Oficiais:** só o dono cria, pela seção **Torneios** do painel: nome, descrição, período em horário de Brasília, insígnia de prêmio e as palavras — **sorteadas** (1 a 10, longe das próximas 90 Palavras do dia) ou **escolhidas** por você (precisam estar na lista de palavras aceitas). Opções: só contas criadas antes do início e publicar um aviso para todos junto. Dá para **editar** (depois de começar, só nome, descrição, prêmio e fim), **duplicar**, ver as palavras (fica no histórico), ver a classificação e **encerrar agora**. Acertar na 1ª tentativa vale 6 pontos, na 6ª vale 1; empate: menos tempo. Quando acaba, o campeão recebe a insígnia e um aviso no jogo.
- **Chaveamento entre amigos:** qualquer pessoa com conta cria uma chave de 4 ou 8 e passa o código; só amigos de quem criou entram. Quando lota, o servidor sorteia as posições e uma palavra por rodada. Cada confronto tem 48 horas; quem não jogar no prazo perde para quem jogou.
- **Neste aparelho:** não usa o servidor.

Tudo é conferido no servidor (ninguém vê a palavra antes de terminar, nem o placar do adversário antes de jogar). A limpeza diária apaga torneios com mais de 1 ano e chaves velhas.

## Enquetes

Na seção **Avisos** do painel, escolha o tipo **Enquete**: título, a pergunta no texto e de 2 a 5 opções. Ela abre como janela uma vez em cada aparelho e fica no quadro de avisos até acabar. Cada aparelho vota uma vez (quem tem conta vale um voto mesmo em vários aparelhos) e pode trocar o voto enquanto ela estiver no ar. O resultado aparece na lista de avisos recentes, com barras e porcentagens; marque **Mostrar o resultado para quem votar** se quiser que os jogadores vejam também. Quem não tem conta é contado pelo código aleatório do aparelho, então serve para medir opinião, não para decisões em que alguém ganharia algo trapaceando.

## Insígnias de data (entregues sozinhas)

Uma insígnia pode ter **datas de entrega** (seção Insígnias do painel, "Entregar sozinha"): quem terminar a Palavra do dia com conta entre essas datas (horário de Brasília, até 31 dias) ganha na hora e recebe um aviso. Já vêm prontas:

- **🎄 Natal** — 24 e 25/12/2026, libera o tema animado **Natal** (neve, pisca-pisca e pinheiros).
- **🎆 Ano Novo** — 31/12/2026 e 01/01/2027, libera o tema animado **Ano Novo** (céu estrelado, fogos e o ano que chega).

Cada ano tem as suas insígnias e os seus temas (o Natal de 2027 é outro tema, com outra insígnia). Já vêm prontas as de 2027, com tema animado, ligado para todos nas datas:

| Insígnia | Datas (Brasília) |
|---|---|
| 🎭 Carnaval 2027 | 06 a 09/02/2027 |
| 🥚 Páscoa 2027 | 26 a 28/03/2027 |
| 💐 Dia das Mães 2027 | 08 e 09/05/2027 |
| 💌 Dia dos Namorados 2027 | 12/06/2027 |
| 🔥 Festa Junina 2027 | 23 e 24/06/2027 |
| 🪁 Dia dos Pais 2027 | 07 e 08/08/2027 |
| 🇧🇷 Independência 2027 | 07/09/2027 |
| 🫧 Dia das Crianças 2027 | 12/10/2027 |
| 🌟 Natal 2027 | 24 e 25/12/2027 |
| 🥂 Ano Novo 2028 | 31/12/2027 e 01/01/2028 |

As datas da insígnia (aqui) e do tema ligado para todos (`SEASONAL_SKINS`, em `js/aparencia.js`) precisam ser iguais. Os temas também podem ser escolhidos como "aparência que a insígnia libera" em qualquer outra insígnia.

## Aparências

Na seção **Aparências** do painel o dono cria temas novos sem publicar versão: nome, descrição, cor de identidade (o selo no online) e as 10 cores para o modo claro e o escuro, com prévia ao vivo e aviso quando o contraste fica fraco. Toda aparência criada é **exclusiva**: para liberar, escolha-a como visual de uma insígnia (seção Insígnias) e dê a insígnia. O jogo baixa a lista ao abrir e guarda para funcionar sem internet. Apagar uma aparência tira ela das insígnias; quem estava usando volta ao padrão.

## Cópia de segurança

O plano grátis do Supabase não guarda cópias. Há dois jeitos de ter uma:

**Manual, quando quiser:** no painel, **Baixar cópia de segurança** baixa um arquivo `.json` com tudo do jogo (jogadores, partidas, moderação, a ordem secreta das palavras). Guarde num lugar seu: ele tem os e-mails das contas.

**Automática, toda segunda:** o GitHub faz a cópia sozinho e guarda por 90 dias, protegida por senha. Para ligar (uma vez):

1. No Supabase: botão **Connect** → **Connection String** → escolha **Session pooler**. Copie o endereço (começa com `postgresql://postgres.zmusrjsmulrnkufqemjb:`) e troque `[YOUR-PASSWORD]` pela senha do banco, a que você criou com o projeto. Esqueceu? Em **Project Settings → Database → Reset database password** você cria outra.
2. No GitHub: repositório Letrada → **Settings → Secrets and variables → Actions → New repository secret**, e crie dois segredos:
   - `SUPABASE_DB_URL`: o endereço do passo 1, já com a senha. A Action **Estrutura do servidor** usa este mesmo segredo para aplicar o `estrutura.sql` e o `palavras.sql`.
   - `BACKUP_SENHA`: uma senha nova, só para abrir as cópias. Guarde no seu gerenciador de senhas; sem ela, as cópias não abrem.
3. Para testar: **Actions → Cópia de segurança → Run workflow**. Em um minuto aparece um arquivo `letrada-backup-AAAA-MM-DD.7z` no fim da página da execução.

Os segredos ficam só no GitHub (nem aparecem nos registros). Nunca cole a senha do banco aqui no chat nem em arquivos do repositório.

**Para restaurar** (se o projeto do Supabase se perder):

1. Baixe o `.7z` da aba Actions e abra com o [7-Zip](https://www.7-zip.org) usando a `BACKUP_SENHA`. Saem dois arquivos: `0-contas.sql` e `1-jogo.sql`.
2. Crie um projeto novo no Supabase, configure o login como na primeira vez e rode só as partes da estrutura (`estrutura-parte1.sql` e as seguintes, em ordem).
3. Com o PostgreSQL instalado no computador, rode os dois arquivos, nessa ordem, no banco novo (endereço do Session pooler do projeto novo):
   `psql "ENDEREÇO" -f 0-contas.sql -f 1-jogo.sql`
4. Troque a URL e a chave em `SERVER`, no `js/config.js`, e publique.

## Apelidos e moderação

Proteções automáticas:

- **Filtro:** apelido com palavrão, ofensa ou nome reservado (em português, inglês e espanhol) (Letrada, Myusei, admin, moderador, suporte, oficial…) vira na hora um apelido fofo, como "Sr(a) Coelho(a) 4821", e o jogo explica por quê. O filtro entende disfarces como `b0st4` e `m.e.r.d.a`. O número do apelido fofo é sorteado e nunca repete.
- **Denúncias:** cada linha do ranking tem um ⚑. Quando 3 pessoas diferentes denunciam o mesmo apelido, ele vira um apelido fofo. Uma pessoa sozinha não troca nada, e cada uma pode fazer até 20 denúncias por dia.

**Equipe, cargos e insígnias:** no painel, a aba **Equipe** é só do dono (quem está em `privado.admins`). Lá você:
- adiciona ou tira pessoas da equipe pelo ID (#7K3Q9P), escolhendo o cargo (tirar da equipe pede motivo e a pessoa é avisada);
- cria, edita e apaga cargos e escolhe o que cada um pode fazer: *Apelidos e denúncias*, *Dar e tirar insígnias*, *Sugestões e erros*, *Números de uso*. A cópia de segurança e a aba Equipe são sempre só do dono. O cargo **Dono** não se apaga e não se dá a ninguém;
- cria e apaga insígnias (nome, emoji e cor do nome). Já vêm Dono 👑, Moderador 🛡️, Testador 🧪 e Apoiador 💛.

Cada cargo pode ter uma insígnia, que aparece ao lado do nome no ranking e na lista de amigos. Insígnias que não são de cargo (Testador, Apoiador e as que você criar) são dadas na aba **Moderação**, buscando o jogador pelo ID. Quem ganha uma insígnia ou cargo recebe um aviso no jogo. Cada jogador mostra até 3 insígnias (a primeira dá a cor do nome e da linha no ranking) e escolhe quais, ou nenhuma, em Configurações → Geral. Quem é da equipe tem o botão **Painel da equipe** em Configurações → Geral.

**O que as insígnias dão no jogo:** cada insígnia pode ter uma **descrição** (aparece no cartão do jogador, ao tocar no nome no ranking) e liberar uma **aparência exclusiva** (Dourado, Aurora, Prancheta, Equipe ou Realeza), escolhidas no painel → Equipe. Quem tem insígnia à mostra também ganha a comemoração nas cores dela ao acertar e a casa selecionada na cor dela. Já vêm configuradas: Apoiador libera Dourado, Testador libera Aurora, **Beta tester** (β, para quem jogou antes do lançamento) libera Prancheta (papel quadriculado azul de projeto, com um β no topo), Moderador libera Equipe (azul-marinho e prata) e Dono libera Realeza (vinho e ouro). O nome do dono ainda brilha em dourado no ranking, nos amigos e no cartão.

**Lista de jogadores:** a aba **Jogadores** do painel mostra todo mundo (50 por página, os vistos mais recentemente primeiro), com busca por apelido ou ID e o filtro "só bloqueados". "Abrir ficha" leva à ficha do jogador na aba Moderação.

**Motivos e histórico:** toda penalidade precisa de motivo — trocar apelido, bloquear, proibir termo, tirar insígnia e tirar da equipe. A pessoa vê o aviso com o motivo na próxima vez que abrir o jogo. Nas outras ações (ignorar denúncia, desbloquear, liberar troca, dar insígnia) o motivo é opcional. Tudo fica no histórico (aba Moderação e na ficha de cada jogador), apagado sozinho depois de 1 ano. Ninguém da equipe, além do dono, pode penalizar outra pessoa da equipe.

**Sugestões e erros:** o botão "Enviar sugestão ou erro" (Configurações do jogo) manda a mensagem para o servidor, com dados técnicos (versão, aparelho e navegador, tela, modo, aparência). Limites: 5 por aparelho ou conta por dia e 500 no total por dia; links são recusados. Para ler: painel → aba **Mensagens** (o número vermelho mostra as novas). Cada mensagem pode ser marcada como lida, resolvida ou apagada. Em **Responder** você escreve uma resposta: ela aparece no jogo da pessoa na próxima vez que ela abrir (no aparelho de onde mandou ou, se tinha conta, em qualquer aparelho), e fica para reler em Configurações → Respostas recebidas. O painel mostra se a resposta já foi vista. Quem mandou sem conta e depois limpou o navegador não recebe. A limpeza automática apaga as resolvidas depois de 6 meses e as outras depois de 1 ano.

**Troca de apelido:** a primeira escolha é livre e, nas 24 horas seguintes, dá para corrigir uma vez. Depois disso, cada um troca no máximo uma vez a cada 30 dias. Quem ficou com apelido fofo (filtro ou moderação) pode escolher outro na hora. Para liberar alguém antes do prazo: painel → Moderação → buscar pelo ID → **Liberar troca de apelido agora**.

**ID de cada conta:** quem entra com Google ganha um ID curto e único, como `#7K3Q9P` (aleatório, nunca muda, sem 0/O nem 1/I). Ele aparece em Configurações, com botão de copiar. Se alguém pedir ajuda, peça o ID e procure no painel.

**Pelo painel** (aba **Moderação** em `painel.html`), sem precisar de SQL:

- **buscar jogador pelo ID** e agir direto sobre ele;

- cada apelido denunciado aparece com o número de denúncias e quatro opções: **está ok** (apaga as denúncias), **trocar apelido**, **trocar e bloquear o jogador** e **trocar e proibir o termo**. Este último põe o apelido (ou só a parte que você deixar na caixa) na lista de proibidos: ninguém mais consegue usar, e quem já usava vira apelido fofo na hora;
- **proibir um termo** direto, sem esperar denúncia;
- ver o que o filtro e as denúncias trocaram sozinhos, desbloquear jogadores e tirar termos da lista.

Ou, se preferir, no SQL Editor:

```sql
-- denúncias recebidas
select * from privado.denuncias_resumo;
-- o que o filtro e as denúncias trocaram sozinhos
select * from privado.moderacao order by criado desc;
-- trocar o apelido de alguém por um fofo (o número do jogador aparece nas consultas acima)
select privado.renomear(123);
-- impedir alguém de escolher apelido (já troca o atual); para desfazer: privado.desbloquear(123)
select privado.bloquear(123);
-- proibir mais um termo (em qualquer parte do apelido / só como palavra inteira)
select privado.bloquear_termo('termo');
select privado.bloquear_termo('xyz', true);
```

Como "Myusei" é reservado, para usar esse apelido você mesmo, depois de entrar com Google no jogo:

```sql
update privado.jogadores set nome = 'Myusei', nome_em = now()
 where usuario = (select id from auth.users where email = 'SEU-EMAIL@gmail.com');
```

## Quando a lista de palavras do dia acabar

São 1.103 palavras, uma por dia a partir de 09/12/2026. **A última sai em 14/12/2029.** Se nada for feito, no dia seguinte a lista recomeça do começo, na mesma ordem (o jogo não quebra, só repete).

Para conferir quantos dias faltam, rode no SQL Editor:

```sql
select (select count(*) from privado.palavras_do_dia) - privado.hoje() as dias_restantes;
```

**Lembrete: em outubro de 2029** (uns dois meses antes), faça a continuação:

1. Se quiser palavras novas, acrescente em `ferramentas/diarias.txt` (separadas por espaço, com acento). Pode pular este passo e reaproveitar as mesmas.
2. No computador, na pasta do projeto: `python ferramentas/gera_supabase.py --continuar`
3. Ele cria `supabase/diarias-continuacao.sql`: uma nova rodada com todas as palavras, numa ordem secreta nova, colocada depois da última. Os dias que já passaram não mudam.
4. Cole no SQL Editor do Supabase e clique em Run **uma vez só** (cada vez que roda, acrescenta mais uma rodada).
5. Rode a conferência acima: os dias restantes devem ter aumentado em uns 3 anos.

O `diarias-continuacao.sql` também é segredo e não vai pro GitHub.

## Como funciona

- O jogo manda **palpites**, nunca pontos. O servidor confere (palavra válida, no máximo 6, uma partida por dia, dia de Brasília), grava e calcula tempo, tentativas e sequência.
- A palavra do dia só sai do servidor quando a partida acaba.
- Sem conta: `conferir_dia` devolve as cores e não grava nada.
- Com Google: `jogar_dia`, `partida_de_hoje`, `meu_perfil`, `definir_nome`, `salvar_progresso`, `denunciar`, `apagar_minha_conta`.
- Painel (só admin): `painel`, `copia_de_seguranca`. Contagem anônima: `registrar_visita` e o código do aparelho em `conferir_dia`.
- Rankings (qualquer um vê): `ranking_do_dia`, `ranking_da_semana` (soma dos últimos 7 dias, premia quem joga todo dia), `ranking_do_mes` (do dia 1 até hoje), `ranking_de_sequencias`. Todos mostram os 50 primeiros e, se a pessoa estiver fora deles, a linha dela; com `amigos: true`, só ela e os amigos.
- Amigos (com Google): `adicionar_amigo`, `responder_pedido`, `remover_amigo`, `meus_amigos`, pelo ID público. Ninguém vira amigo sem aceitar. Aparece o apelido escolhido, nunca o nome do Google.
- Espaço: partidas ficam 30 dias (a limpeza apaga às 04:15 de Brasília); estatísticas e progresso ficam num bloco por jogador (máx. 16 KB).

## Testar no computador

Com PostgreSQL instalado e um banco vazio:

```
PGUSER=postgres PGDATABASE=letrada_teste sh supabase/teste/rodar.sh
```

O `teste/simula_supabase.sql` imita a parte do Supabase que o servidor usa (contas e login).
