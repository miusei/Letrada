# Servidor, SQL e salas

Supabase (contas, Palavra do dia, ranking), SQL e o servidor de salas na Cloudflare. Índice geral
em `../GUIA.md`. Detalhes de montagem em `supabase/LEIAME.md` e `salas/LEIAME.md`.

## SQL no servidor (automático)

- `supabase/estrutura.sql` é **idempotente**: pode rodar de novo quando quiser, nada é apagado
  (`create ... if not exists`, `create or replace`, `on conflict do nothing`). Toda mudança na
  estrutura continua assim; não há pasta de migrações.
- A Action `Estrutura do servidor` (`.github/workflows/estrutura.yml`) roda quando um envio para a
  `main` muda `supabase/estrutura*.sql` ou `supabase/palavras.sql` (ou por Actions → Estrutura do
  servidor → Run workflow):
  1. testa o SQL num PostgreSQL vazio com `supabase/teste/rodar.sh`, que no fim reaplica a
     estrutura e as palavras duas vezes num banco com dados; se algo falhar, nada é aplicado;
  2. aplica `estrutura.sql` inteiro no Supabase numa transação só (`psql --single-transaction`,
     `ON_ERROR_STOP`): se uma linha falhar, nada muda no banco;
  3. depois, aplica `palavras.sql` (palpites aceitos na Palavra do dia e datas especiais), que
     apaga e põe a lista de novo dentro da própria transação: pode rodar quantas vezes for
     preciso, e o servidor passa a recusar as palavras de `ferramentas/bloqueio.txt` sozinho.
- A conexão vem do segredo `SUPABASE_DB_URL`, o mesmo da Cópia de segurança (endereço do Session
  pooler com a senha). Nunca é impresso.
- Nunca escreva no `estrutura.sql` algo que só pode rodar uma vez (apagar dados, embaralhar de
  novo): se precisar, proteja com uma marca em `privado.config`, como `embaralhar_lancamento`.
- `bloqueadas.sql` (apelidos proibidos), `diarias.sql` e `troca-ofensivas.sql` não são aplicados
  pela Action. Os dois últimos nunca vão para o GitHub (`.gitignore`) e rodam à mão no SQL Editor.
- **Site novo com servidor velho.** Depois do envio, o GitHub Pages e a Action rodam ao mesmo
  tempo: por alguns minutos, o jogo novo pode falar com o SQL antigo (e o jogo antigo, que fica
  nos aparelhos até atualizar, com o SQL novo). Toda mudança de função vale para os dois lados:
  parâmetro novo sempre com `default` (o jogo antigo continua chamando sem ele) e o jogo novo, se
  o servidor recusar o parâmetro (PostgREST `PGRST202`), tenta de novo sem ele. Exemplo:
  `jogar_dia(palpite, comeco default null)` e `playDailyGuess` em `js/servidor.js` (sem `comeco`,
  o tempo conta do primeiro palpite, como antes). Mudança que não dá para fazer assim (tirar uma
  função, mudar o que ela devolve): primeiro o SQL (Run workflow), conferir o ✓, e só depois
  enviar o jogo.

### Aplicar à mão (emergência)

Se a Action não puder rodar, as partes `estrutura-parte*.sql` continuam servindo para o SQL Editor,
como no passo antigo de publicar:

4. Mudou o servidor? `python ferramentas/divide_estrutura.py` e rodar as partes, em ordem, no
   editor de SQL do Supabase (parte 1, depois parte 2).
Hoje são 3 partes; rode todas, em ordem.

## Decisões já tomadas

- Dois servidores, cada um com seu trabalho: **Supabase** guarda tudo que é da conta (Palavra do
  dia, ranking, amigos, insígnias, torneios de "cada um joga quando puder"); **Cloudflare**
  (`salas/`) cuida só do que acontece ao mesmo tempo (salas online). Torneio ao vivo é ideia em
  aberto: não fazer sem conversar antes.
  Partida ao vivo que vale algo para a conta manda só o resultado para o Supabase.
- Endereço oficial: `https://jogueletrada.com.br/` (`SITE` em `js/config.js`; DNS no Registro.br
  apontando para o GitHub Pages). O antigo, `miusei.github.io/Letrada`, leva ao novo com o
  progresso junto (servicos.js, "Mudança de endereço"): só na primeira ida, compactado depois do
  `#`; no novo, entra sozinho se ali não há partidas, senão o jogador escolhe. A sessão da conta
  não vai junto. Como o jogo abre pela cópia guardada, quem tinha a versão com a mudança continua
  sendo levado mesmo depois que o GitHub passa a redirecionar o endereço antigo.
  O servidor de salas aceita os dois endereços (`ORIGENS` em `salas/wrangler.toml`); o login
  precisa dos dois nas Redirect URLs do Supabase.

### Salas online

- O servidor de salas só repassa mensagens; a sala existe enquanto o anfitrião está conectado
  (não guarda estado próprio, por causa da hibernação). Regras em `salas/src/regras.js`, que
  não depende da Cloudflare e é a mesma do servidor local dos testes.
- Salas online (regras em `salas/src/regras.js`, mensagens em `PEER_ERRORS` de `js/online.js`):
  fecham com 10 min sem jogada (o ping de cada segundo não conta), com 30 min de duração, e
  quando o convidado sai ou cai e não volta em 1 min (o jogo já desiste em 30 s). Sala sem
  ninguém sai da lista na hora e some (com a partida guardada no árbitro) depois de 1 min. O jogo não tenta reconectar numa sala fechada assim.
- Janela de sala curta: "Jogar agora" (partida rápida e salas abertas), "Entrar com código" e
  "Criar uma sala", que abre uma tela à parte com as regras (`showCreateRoom`).
- O online passa só pelo servidor de salas (o PeerJS foi retirado em 20/12/2026). Com `ROOMS.url`
  vazio o modo online fica indisponível. `makePeer` (online.js) devolve um `RoomServerPeer`
  (salas.js), com a cara de Peer/DataConnection; os testes usam o servidor de salas local.
- Salas abertas e partida rápida: só quem tem conta abre sala aberta (o nome na lista é o
  apelido conferido). O saguão (`salas/src/saguao.js`, Durable Object `Saguao`) recebe aviso da
  sala só quando ela entra, enche ou fecha; o jogo lê a lista de 6 em 6 s só com a janela à vista.
- Online: "Sair da sala" fica na linha de informações (`#info`), com confirmação se a partida
  já começou. O nome na sala, se ficou o padrão "Jogador", vira o apelido da conta
  (`onlineDisplayName`). Na troca de vez, os cenários se cruzam (`.decor-out`, 0,6 s) e as
  cores do fundo e do teclado mudam em 0,5 s; com "Reduzir animações", troca direto.
- Quem muda a vez sem redesenhar a tela inteira chama `syncTurnLook()` (o tema da vez).
- Entrar pelo link da sala sem conta: uma janela curta pede o nome antes (o último usado já vem
  escrito; `showLinkJoinName`, em `js/convites.js`), para a outra pessoa nunca ver um "Jogador"
  genérico. Com conta, entra com o apelido.
- Quando a outra pessoa sai, aparece "Fulano saiu da sala" e uma janela com o placar final.
- Sem internet: selo discreto "Sem internet" sob o nome do jogo (`#semNet`) e, na janela do online,
  a explicação no lugar das salas (`onlineOfflineNote`).

### Online com conta

- Online com conta: o nome na sala é sempre o apelido. O jogo manda a sessão ao servidor de
  salas (`{_: 'conta', token}`), que confere chamando `meu_perfil` no Supabase com o token do
  próprio jogador (sem chave secreta) e apresenta `{nome, codigo}` ao outro lado. O nome do
  outro vira botão (`playerNameHtml`) que abre o cartão pelo ID (`cartao_codigo`) com o botão
  de amizade.
- Recarregar no meio da sala volta para ela: sala, papel, id no servidor e partida ficam na
  `sessionStorage` (`palpite:sala`, só da aba) por até 28 s. Sair de propósito apaga.
- "Sua vez" com a aba escondida: o título pisca e toca `playSound('turn')` (com som ligado).
- Reações: só emojis fixos (`REACTIONS`), uma a cada 1,5 s; sem texto livre (nada a moderar).
- Revanche: no online, "Nova partida"/"Revanche" é pedido; começa quando os dois pedem
  (`rematchVotes`). O placar da sala fica em `game.coop.tally` (o anfitrião conta).

### Palavra protegida

- Palavra protegida (`salas/src/arbitro.js`): com o servidor de salas, nem o anfitrião tem a
  palavra. O servidor sorteia (`game.arb` = id da partida lá), confere cada palpite
  (`arbitratedGuess` → `applyGuessResults`), dá as dicas de letra e de eliminar
  (`arbitratedHint` → `completeHint`) e só revela no fim (`revealArbitrated`); pedir a palavra
  encerra a partida lá. As respostas do servidor saem de `palavras.json` e `js/dados.js` por
  `node ferramentas/respostas_servidor.mjs` (rode de novo quando as listas mudarem). Sem
  resposta ao sortear, a partida segue com a palavra do aparelho, como antes.

### Notificações (servidor de salas)

- As notificações de amizade e de respostas e a "Nova Palavra do dia" moram no Durable Object
  `Lembretes`, junto com o lembrete (a mesma inscrição do navegador e as mesmas chaves VAPID; um
  alarme só cuida de tudo). Regras em `salas/src/avisos.js` (classe `Avisos`, sem depender da
  Cloudflare; o servidor local dos testes usa a mesma, com o SQLite do Node).
- Sem segredo novo: o Worker confere tudo chamando `public.confirmar_aviso(tipo, alvo)` com a sessão
  de quem pede e a chave publicável. 'conta' devolve o ID de quem chama; 'pedido', 'aceito' e
  'resposta' só confirmam um pedido, uma amizade (com o aviso "aceitou" do próprio servidor) ou uma
  resposta da equipe de até 10 minutos entre os dois; 'convite' (1.57.1), um convite para jogar de
  quem pede para o alvo que ainda vale (3 minutos). Sem `service_role`.
- Convite (`avisarConvite`): vai para quem ligou "Amigos: pedidos e convites" (o bit dos pedidos;
  nenhum tipo novo na inscrição). Urgente: sai na hora, fora da fila e do agrupamento de 3 min, com
  tag própria (`convite`), TTL de 180 s e `Urgency: high` no serviço de avisos. No silêncio é
  descartado, nunca guardado para as 8h; conta no limite de 3 por dia; o mesmo par (de, para) no
  máximo uma vez a cada 2 min.
- O texto vai criptografado (RFC 8291, aes128gcm, WebCrypto); o aviso vazio continua sendo o
  lembrete. A resposta ao jogo é sempre igual (não conta se a outra pessoa tem notificações).
  Limites: 30 pedidos por minuto por endereço de rede e 20 avisos por hora por conta; 5 aparelhos
  por conta. Aviso devolvido como cancelado (404/410) apaga a inscrição em todo lugar.
- `confirmar_aviso` está em `estrutura.sql` e, para colar no SQL Editor enquanto a Action estiver
  sem `SUPABASE_DB_URL`, em `supabase/notificacoes.sql` (as mudanças da 1.57.0 e da 1.57.1:
  `confirmar_aviso` com 'convite', `convidar` e `meus_convites` com 3 minutos; idempotente, e o
  `rodar.sh` aplica de novo por cima da estrutura). Jogo novo com servidor velho: sem a função (ou
  sem o tipo 'convite'), o Worker não confirma e nada sai (o jogo segue igual).

### Amizade

- Avisos de amizade (`privado.avisar_amizade`, tipo 'amizade' em `privado.avisos`): quem recebe
  um pedido é avisado ("X (#ID) quer ser seu amigo.") e quem pediu é avisado quando aceitam (pelo
  botão Aceitar ou quando os dois pedem). Aviso igual ainda não visto não se repete; responder ao
  pedido marca o aviso dele como visto. No jogo, a janela "Amigos 👋" tem "Ver pedidos"/"Ver amigos".
- Limite de 50 amigos por conta (`privado.amigos_cheio`): `adicionar_amigo` e `responder_pedido`
  (ao aceitar) devolvem `limite_amigos` (eu já tenho 50) ou `limite_amigos_outro` (a outra pessoa
  já tem 50), inclusive no pedido cruzado, que viraria amizade na hora. Aceitar com 50 deixa o
  pedido esperando; recusar sempre dá. Quem já tinha mais (o limite era 200) não perde ninguém, só
  não adiciona outro. No jogo, `FRIEND_LIMIT` (`js/servidor.js`) e a mensagem "Você chegou a 50
  amigos. Remova alguém para adicionar outro."; com 50, o campo nem pergunta ao servidor. Para colar
  no SQL Editor: `supabase/amigos-limite.sql` (só essas funções); testes em `supabase/teste/amigos.sql`.
  Jogo antigo com o servidor novo: o erro novo cai em "Não deu para adicionar."; jogo novo com o
  servidor velho: o limite continua 200 até a Action aplicar.

### Convites para jogar (busca leve)

- O convite (`privado.convites`) vale **3 minutos** (1.57.1; antes, 2): com a busca de minuto em
  minuto, aparece com pelo menos 2 minutos de folga, e quem toca na notificação tem tempo de abrir o
  jogo. `INVITE_LIFE_MS` em `js/convites.js` acompanha `convidar`, `meus_convites` e a limpeza.
  Servidor velho (2 min) com jogo novo, ou o contrário, só encurta o convite.
- `meus_convites` (`checkInvites`, `js/convites.js`): só com conta, amigos na lista, aba visível e
  fora de uma sala. A cada **60 s** com a pessoa ativa; parada (sem tecla, toque ou clique há 3 min),
  o intervalo dobra a cada busca até **5 min** (`nextInvitePollDelay`). Voltar à aba, ou mexer depois
  de parada, confere na hora (no máximo uma vez a cada 15 s, `INVITE_MIN_GAP_MS`) e volta aos 60 s;
  quem está jogando não gera busca por tecla. Com a aba escondida, nada é marcado.
- O `estou_online` segue a regra de sempre: no máximo a cada 2 min com a aba visível (um relógio de
  30 s só olha a hora, sem rede), mesmo com a busca de convites em 5 min.
- A notificação de convite, com o jogo aberto, faz a janela buscar na hora (`checkInvitesNow`, sem
  os 15 s): o convite não espera a próxima busca.
