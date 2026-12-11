# Servidor (Supabase)

Ranking da Palavra do dia e progresso salvo com login Google. O jogo continua funcionando sem isso; o servidor só entra para quem entrar com Google.

## Arquivos

| Arquivo | O que é | Vai pro GitHub? |
|---|---|---|
| `estrutura.sql` | Tabelas, regras de segurança, funções que conferem os palpites, rankings e limpeza automática | Sim |
| `palavras.sql` | Palavras aceitas como palpite e datas especiais (gerado) | Sim |
| `bloqueadas.sql` | Lista inicial de palavras proibidas em apelidos e nomes reservados | Sim |
| `diarias.sql` | **Ordem secreta** das palavras do dia (gerado) | **Não** (está no `.gitignore`) |
| `teste/` | Testes num PostgreSQL local | Sim |

## Montar o servidor (uma vez)

1. Crie o projeto em [supabase.com](https://supabase.com), plano grátis, região São Paulo.
2. **Authentication → Sign In / Providers**:
   - ligue **Google** (veja abaixo);
   - **deixe Anonymous desligado** (o jogo não usa);
   - em **Email**, desligue "Allow new users to sign up" (só Google entra no ranking).
3. **Authentication → URL Configuration**: Site URL `https://miusei.github.io/Letrada/`.
4. **Integrations → Cron**: ative (é o que roda a limpeza diária).
5. **SQL Editor → New query**: cole e rode, nesta ordem, `estrutura.sql`, `palavras.sql`, `bloqueadas.sql` e `diarias.sql`. Se rodar o `estrutura.sql` antes de ativar o Cron, rode ele de novo depois.
6. Mande para o desenvolvedor só a **URL do projeto** e a **chave anon/publishable** (Project Settings → API). Essas duas são públicas: vão dentro do jogo.

> Nunca compartilhe a chave `service_role`/secret, a senha do banco nem o Client Secret do Google.

### Login com Google

No [Google Cloud Console](https://console.cloud.google.com): crie um projeto → **APIs e serviços → Tela de consentimento OAuth** (tipo Externo, nome "Letrada") → **Credenciais → Criar credenciais → ID do cliente OAuth** → tipo **Aplicativo da Web**. Em "URIs de redirecionamento autorizados", cole o endereço que a tela do Google no Supabase mostra (`https://SEU-PROJETO.supabase.co/auth/v1/callback`). Copie o Client ID e o Client Secret gerados **direto** para a tela do Google no Supabase.

## Atualizar

- Mudou `estrutura.sql`: rode de novo no SQL Editor (não apaga nada).
- Mudou a lista de palavras do jogo: `python ferramentas/gera_supabase.py` e rode o `palavras.sql` novo. **Não** rode o `diarias.sql` novo: rodar de novo não muda os dias que já existem, só acrescentaria palavras no fim. Guarde o `diarias.sql` original fora do GitHub (ou não guarde: a ordem já está no banco).

## Apelidos e moderação

Proteções automáticas:

- **Filtro:** apelido com palavrão, ofensa ou nome reservado (em português, inglês e espanhol) (Letrada, Myusei, admin, moderador, suporte, oficial…) vira na hora um apelido fofo, como "Sr(a) Coelho(a) 4821", e o jogo explica por quê. O filtro entende disfarces como `b0st4` e `m.e.r.d.a`. O número do apelido fofo é sorteado e nunca repete.
- **Denúncias:** cada linha do ranking tem um ⚑. Quando 3 pessoas diferentes denunciam o mesmo apelido, ele vira um apelido fofo. Uma pessoa sozinha não troca nada, e cada uma pode fazer até 20 denúncias por dia.

No SQL Editor, para você:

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
- Rankings (qualquer um vê): `ranking_do_dia`, `ranking_da_semana` (soma dos últimos 7 dias, premia quem joga todo dia), `ranking_de_sequencias`. Aparece o apelido escolhido, nunca o nome do Google.
- Espaço: partidas ficam 30 dias (a limpeza apaga às 04:15 de Brasília); estatísticas e progresso ficam num bloco por jogador (máx. 16 KB).

## Testar no computador

Com PostgreSQL instalado e um banco vazio:

```
PGUSER=postgres PGDATABASE=letrada_teste sh supabase/teste/rodar.sh
```

O `teste/simula_supabase.sql` imita a parte do Supabase que o servidor usa (contas e login).
