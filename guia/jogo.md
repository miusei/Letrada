# Jogo e modos

Regras de cada modo, Palavra do dia, conquistas, compartilhar, lembrete e notificações. Índice geral em `../GUIA.md`.

## Decisões já tomadas

- O jogo abre na Palavra do dia enquanto a de hoje não foi jogada; depois, no último modo usado.
- Palavra do dia sem conta: aviso discreto "Entre para o ranking" ao lado do número (`RANK_HINT`),
  que abre as Configurações; o "Quer mais? Clássico" continua embaixo.
- Trocar o número de letras pelo chip ao lado do botão de modo ("5 letras ⌄", um menu com 4 a 8 e
  "Personalizar partida"; `chooseWordLength` em `js/main.js`, `toggleSizeMenu` em `js/tela.js`;
  na Palavra do dia o chip só mostra o número, "Nº 16") guarda a partida em andamento naquele tamanho (`sizePauseKey`, por até `PAUSE_DAYS` dias) e volta a ela quando o
  tamanho é escolhido de novo. Partida que não pode ser guardada (`canPauseGame`: coop, versus,
  online, Palavra do dia…) pergunta antes, como o botão de Nova partida.
- Dicas em pílulas ("Revelar −1", "Eliminar −1"; 36 px de desenho em 44 px de toque) com "Nova partida"
  como link ao lado (`showsNewGameLink`); no fim, o botão grande (`#hAgain`) ocupa a linha com a mesma
  altura, e o tabuleiro não pula. A primeira dica pede confirmação com o
  custo ("Usar a dica?", em tentativa ou, no versus por pontos, em pontos); "Não perguntar de novo"
  vem marcado (`dicaSemPerguntar`). Os testes já começam com ele marcado (`JA_JOGOU`, em `testes/apoio.py`).
  A pergunta é a confirmação curta (`confirmDialog` com `extra`). O anúncio com recompensa nas dicas
  (1 uso grátis por dia, depois um anúncio a pedido) está pronto e desligado: `anuncios.md`.
- Trocar de modo não mostra o aviso "Modo X": o próprio botão de modos já diz qual é.
- Modos de jogo (gaveta em cartões, `showModesSheet` em `js/janelas.js`, aberta pelo botão de modo
  "Clássico · Modos ⌄"): grupos "Todo dia" (Palavra do dia, com "Jogar" ou "Jogada"), "À vontade"
  (Clássico, Frase, Speedrun, Dupla e Quadra e os temas liberados) e "Com amigos" (Jogar junto,
  Versus e Torneios). O modo atual leva "Jogando" e só fecha a gaveta. Os submenus (Dupla e
  Quadra, coop, versus, online) abrem dentro dela, com "‹ Modos de jogo" no alto
  (`showModesMenu(view)`; `'root'` é a própria gaveta). Speedrun com a linha de apoio
  (`SPEEDRUN_HELP`), o Deathmatch com a dele (`DEATHMATCH_HELP`) e o selo "Novo" até 07/01/2027
  (`MODE_NEW_UNTIL`, em `js/tela.js`); o mesmo selo serve para modos novos depois.
- Fim da Palavra do dia: "Hoje experimente: …" sugere um modo por dia, em rodízio
  (`DAILY_MODE_SUGGESTIONS`, nunca os secretos), logo abaixo do compartilhar; um toque abre o modo.
- Modo difícil (`a11y.hard`, em Configurações, seção Jogo): decidido no 1º palpite da partida, só com um
  tabuleiro e sem coop/versus; o resultado compartilhado leva `*`.

### Modo Frase

- Modo Frase (`js/frase.js`): ditados, expressões populares e trechos de obras em domínio público
  (com autor). Frases comuns que lembram filmes, séries ou jogos (aprovadas pelo Raphael em
  21/12/2026) só se forem curtas e do dia a dia, como "Expressão popular", sem citar obra,
  personagem ou marca, nem na explicação; nunca trechos longos ou característicos. Cada palavra de 4 a 8
  letras aceita como palpite vira um tabuleiro (até 5, as mais longas), na ordem da frase; as
  curtas já vêm à mostra. Acertou, vem a próxima (`advancePhrase`); errou uma, acaba e mostra a
  frase. Frase nova: uma linha em `FRASES` ([texto, origem, significado escrito por nós]); o
  teste confere que tem pelo menos 2 palavras jogáveis e o significado. No fim aparece a frase
  inteira, a origem e "O que quer dizer". Entre uma palavra e outra não aparece "Nova partida"
  (`nextStepAction` devolve null).
- Modo Frase difícil: com "Modo difícil" ligado no começo da frase, as palavras curtas também
  ficam escondidas e não há dicas (`game.frase.dificil`).

### Palavra do dia e lançamento

- Palavra do dia com conta (`js/servidor.js`): o palpite espera a conta carregar
  (`waitForSavedSession`) em vez de ir sem ela; se a sessão caiu sem a pessoa sair, pergunta antes
  do 1º palpite ("Entrar" ou "Jogar sem contar", `confirmDailyWithoutAccount`). A partida de hoje
  feita sem conta neste aparelho sobe para a conta ao entrar, na ordem e também já terminada
  (`syncDailyWithServer` → `pullDailyFromServer`/`uploadDailyGuesses`, uma conversa por vez); só
  não sobe a terminada com "Jogar sem contar" (`game.semConta`) ou quando a conta já tem palpites
  de hoje (vale a da conta, para continuar em outro aparelho). O 1º palpite enviado leva `comeco`
  (`game.ini`, a hora do começo no aparelho): o tempo do ranking conta desde o começo de verdade,
  sem tempo zero. `ranking_do_mes` usa `privado.hoje()`, o mesmo dia da semana e do `jogar_dia`.

- Lançamento (01/01/2027, `DAILY.launch` no jogo e `privado.dia_lancamento()` = 24 no servidor):
  a Palavra do dia volta a aparecer como "nº 1" (`dailyNumber`/`dailyLabel`), mas o número
  interno continua (coleção, ranking e partidas guardam o interno; nunca recomeçar de verdade).
  Depois do lançamento, os dias do beta aparecem como "beta nº X". A sequência recomeça para todos
  (jogo e servidor: `sequencia_viva`, `recordStats`, `currentStreak`) e os rankings de pontos
  deixam de contar o beta. Personal (estatísticas, coleção, conquistas, recorde) continua.
  `privado.embaralhar_lancamento()` embaralhou no banco, uma vez só e antes do lançamento, as
  palavras do dia 24 em diante: o `diarias.sql` local não é mais a ordem real (o banco é);
  rodar o `diarias.sql` de novo não muda nada (não sobrescreve). O `sw.js` (`LANCAMENTO`) mostra o
  nº certo na notificação do lembrete.

### Speedrun

- Speedrun (`js/corrida.js`, `css/corrida.css`), em Modos de jogo: corrida contra o relógio, toda
  no aparelho (nada vai ao servidor; recordes em `corrida`, a escolha em `corridaCfg`).
  Categorias: 1, 5 ou 10 palavras, quantas acertar em 3 minutos, ou Sobrevivência; de 4 a 8
  letras; "Pular com +30 s" opcional nas de 1, 5 e 10 (recordes à parte). O cronômetro começa na primeira letra; cada acerto é uma
  divisão, comparada com o recorde pessoal (verde à frente, vermelho atrás, dourado na melhor
  divisão da história). Sem dicas e sem pausa: errar perde a corrida (nos 3 minutos, só passa) e
  sair do modo ou fechar a página perde a corrida em andamento (nunca é guardada). Esc recomeça
  (depois de 1 minuto, pergunta antes).
- Sobrevivência (categoria `sob`): palavras sem fim, sem repetir na corrida; acaba na primeira não
  acertada ou em "Desistir" (no lugar de "Recomeçar" com o relógio correndo, com confirmação). O
  cronômetro não para fora da aba. Recorde por número de letras (`sob-5`…): mais palavras e, no
  empate, menor tempo médio por palavra (tempo até o último acerto). Recomeçar (Esc) ou sair do
  modo descarta a corrida, sem recorde; com palavra já acertada, Esc pergunta antes. Não conta nas
  conquistas do Speedrun. No painel: acertadas em destaque, tempo total e médio, recorde e só as
  últimas palavras (`RACE_LAST_WORDS`; no celular, a última e a da vez).
- O painel mora na linha extra entre a barra e o tabuleiro (`#linhaExtra`, que só existe com
  `.modo-corrida` no `.app`). Fora do modo, nada reserva altura. O botão de modos mostra
  "Speedrun", como os outros modos mostram o próprio nome.
- Layout do painel por tamanho (nada nunca fica em cima do tabuleiro nem tira altura dele):
  - celular em pé e tablet em pé: linha compacta acima do tabuleiro (cronômetro, últimas divisões e
    botões; em tela baixa, uma divisão só);
  - celular deitado: na coluna da direita, compacto, acima do teclado;
  - de 900 px (com 600 px de altura) em diante: painel ao lado do jogo, com a lista inteira e as
    somas. Nas duas colunas (900 a 1279 px), na coluna da direita, abaixo do botão de modo (sem o
    anúncio lateral). Nas três colunas (1280 px ou mais, `css/computador.css`), na coluna da
    **esquerda**, logo abaixo do botão de modo ("Correr de novo", no fim, fica entre os dois), e
    vai até o lado do teclado. A coluna da direita é a mesma do Clássico: resumo do dia, anúncio
    lateral (fora da área de jogo, com o espaço reservado, `anuncios.md`), ranking e "Avisar". O
    centro continua só do tabuleiro e do teclado, com as mesmas peças do Clássico. A janela do fim
    abre sobre a coluna da esquerda, como nos outros modos.
  - Na coluna da direita, em qualquer modo, só o ranking encolhe (e rola por dentro): o "Avisar"
    fica na tela sem rolar, mesmo com a lista cheia e o anúncio de 600 px.
  - O painel tem no máximo a altura da coluna: a linha dele é `minmax(0, auto)` (nas três colunas,
    ele ocupa a linha flexível e a do teclado) e o painel é um item flexível que encolhe; quando
    não cabe (10 palavras, 3 minutos, tela baixa ou zoom de 125%), a lista rola por dentro, com o
    cabeçalho parado e a palavra da vez sempre à vista (`showCurrentSplit`).
  - O teste `corrida › layout sem sobreposicao em varios tamanhos` mede, de 360×640 a 2560×1300,
    com e sem o Natal (também a 1536×696, o 1920×870 com o zoom de 125% do Windows), quadrado ×
    tecla × painel com retângulos e `elementFromPoint` e, nas três colunas, o painel à esquerda e o
    anúncio, o resumo e o "Avisar" à vista, no mesmo lugar do Clássico. Mudou o layout do modo:
    rode-o.
  Avisos (conquista, "Era …") vão para a camada de avisos, nunca sobre o tabuleiro. Nas três
  colunas, o respiro abaixo do painel é o lugar deles.
- Painel com cabeçalho ("nº, palavra, tempo, total, dif.") e rótulos nas divisões; a categoria é um
  botão de verdade, com "Trocar" (no celular estreito, só o ícone; o nome do botão continua dizendo
  "Trocar"). Os avisos ficam abaixo do painel, nunca sobre ele nem sobre o tabuleiro. O aviso de bloqueador de
  anúncios não abre com o cronômetro correndo.
- As peças viram mais rápido no modo (`raceRevealMs`, que respeita `animationMs` dos testes).
  Conquistas Corredor e Relâmpago (grupo "Speedrun").

### Palavras ofensivas

Três listas em `ferramentas/`, uma palavra só em uma delas (o teste de dados confere):

- `bloqueio.txt`: fora de tudo, nem palpite nem resposta (palavrões, insultos preconceituosos,
  termos sexuais, com as flexões). Palavras comuns que colidem com termos bloqueados (cágado,
  gozado, transe, judia, broche, Paraíba) ficam no jogo.
- `so-palpite.txt`: valem como palpite, mas **nunca** como resposta (Clássico, Palavra do dia,
  salas, torneios, lista embutida). Decisão do Raphael em 24/12/2026: ROLA, ROLAS, PICA, PICAS,
  PINTO, FRESCO, FRESCOS, GOSTOSA e GOSTOSAS (pinto de galinha, "eu pinto", rola de pássaro…).
  Desde 26/12/2026 também guarda as respostas injustas (gírias como QUALÉ, formas de Portugal,
  nomes de pessoas, palavras estrangeiras pouco usadas) e assuntos pesados (PEDÓFILO, SUICIDA,
  NAZISMO), em grupos comentados no arquivo.
- `duvidosas.txt`: palavras comuns com sentido ofensivo secundário que ficaram no jogo como
  qualquer outra (decisão de 24/12/2026: só nomes de animais e insultos leves; DÉBIL, GOZAR, BURRA
  e PORCA foram para o bloqueio).

Mudar uma palavra de lista: edite os `.txt` e rode, nesta ordem, `python ferramentas/filtra_palavras.py`
(palpites aceitos em `palavras*.json`, respostas, `significados.json` e `ferramentas/diarias.txt`),
`python ferramentas/gera_supabase.py` (`supabase/palavras.sql`) e `node ferramentas/respostas_servidor.mjs`
(`salas/src/respostas.js`). `gera_palavras.py`, quando as listas de origem forem geradas de novo,
aplica as mesmas regras. No servidor, o `palavras.sql` novo entra sozinho pela Action (veja
`servidor.md`). Dia da Palavra do dia que já tinha caído numa palavra que não pode ser resposta é
trocado à mão pelo `supabase/troca-ofensivas.sql`, que nunca vai para o GitHub.

### Conquistas

- Conquistas na aba de Estatísticas (desenho aprovado): resumo (conquistadas de N e níveis),
  "Quase lá" (até 3, com barra: `nearAchievements`, só as que já começaram e nunca as secretas ou a
  oculta), "Conquistadas" (com o nível) e "Ainda não" (secretas como ???). A "Próxima conquista"
  do fim de partida e do ☰ usa a mesma regra.

- Conquista oculta "Abre-alas" 👀 (`s-aureo`, `hidden`: nem o "???" aparece antes): vencer `VOWEL_OPENER_GOAL` (10) partidas **seguidas** abrindo com uma das palavras de `VOWEL_OPENERS` (AUREO, ÁUDIO, UNIÃO…); só abrir com outra palavra zera; perder abrindo com uma delas não soma nem zera (`recordVowelOpener`, guardado em `abreAlas`, vai no
  "Guardar progresso"). Como toda secreta, não entra nas Novidades. A vigilância da Distopia usa a
  mesma lista (veja `aparencia.md`), sem nenhum texto que fale de conquista, para o Abre-alas continuar oculto.

- Enigmas das secretas: toda conquista secreta visível (palavras, efeitos, temas e a Detetive) tem um enigma
  só (`hint`, versos separados por `\n`), de dificuldade fixa, sem pistas progressivas. Na aba Conquistas,
  o ??? de "Ainda não" é uma linha que se abre no lugar (`riddleRow`, `<details>` como "Créditos e
  licenças"); depois de descoberta, a conquista vai para "Conquistadas" com o nome e a mesma linha guarda
  o enigma com "Resolvido!". Os enigmas rimam e brincam com sentido e letras, não citam personagens nem
  marcas e nunca trazem a palavra, o nome da conquista nem o do tema (o teste "enigmas das secretas"
  confere). Temas secretos não aparecem trancados em Temas: o enigma de cada um fica na conquista dele.
  A oculta (Abre-alas) continua sem enigma: ela nasce de um jeito de jogar, não de uma palavra, e mostrar
  ??? acabaria com a surpresa do "Achou que eu não ia perceber?". As respostas não entram no guia.

### Compartilhar e lembrete

- Compartilhar (texto): `navigator.share` no celular; sem ele, copia. Compartilhar como imagem
  (`js/imagem.js`, baixado só quando usado; veja `desempenho.md`): cartão 1080×1350 com as cores do tema de quem
  joga, placar e quadradinhos, sem letras (não entrega a palavra). Web Share com arquivo no
  celular; sem ele, baixa o PNG.
- Lembrete diário: opcional, desligado de início (Configurações, seção Jogo → Lembrete diário; painel `showReminder`, com os botões no pé).
  A inscrição fica no servidor de salas (Cloudflare, `Lembretes`), não no Supabase; o cron de
  hora em hora avisa quem escolheu a hora e ainda não jogou. O aviso chega vazio e o texto
  sai do `sw.js` (nº da Palavra do dia pela data de Brasília: se `DAILY.start` mudar, mude
  `DIA_1` no `sw.js` e em `salas/src/lembretes.js`). Chaves VAPID nascem e ficam na
  Cloudflare; nada para configurar. No iPhone só com o jogo na tela de início.

### Notificações (1.57.0)

- Bloco "Notificações" nas Configurações, logo depois de Jogo (`notificationsSection` em
  `js/notificacoes.js`): "Nova Palavra do dia", "Lembrete diário" e, só com conta, "Amigos: pedidos
  e convites" (era "Pedidos de amizade"; a chave guardada continua `pedido`), "Pedidos aceitos" e
  "Respostas da equipe". Sem conta, no lugar dos três, uma linha
  discreta "Entre para receber avisos de amigos" (`data-login`). Tudo desligado no começo, cada um
  liga e desliga à parte; ao ligar o primeiro, o navegador pede a permissão. Erro (bloqueado,
  sessão vencida, sem internet) aparece no `#pushMsg`, embaixo do bloco.
- Nada de notificação de ranking ou de "amigo jogou" (decisão do Raphael). No iPhone, só com o
  jogo na tela de início, como o lembrete.
- "Nova Palavra do dia": sem conta, inscrição anônima (`/lembrete/nova`), à 00:00 de Brasília pelo
  cron de hora em hora, em lotes. Fica fora do silêncio e do limite por dia; independente do
  lembrete (os dois podem tocar). Texto "Palavra do dia nº N já está disponível" (o nº sai do
  `sw.js`, com o recomeço do lançamento); tocar abre a Palavra do dia.
- Amizade e respostas: o aparelho registra a inscrição mandando a sessão do Supabase; quem manda o
  pedido (`addFriend`), aceita (`answerFriend`) ou responde no painel (`avisarResposta`, em
  `js/painel/mensagens.js`) pede o aviso com a própria sessão (`pushAlertNotify`), e o servidor só
  manda se o Supabase confirmar (`confirmar_aviso`). Texto: "Fulano quer ser seu amigo.",
  "Fulano aceitou seu pedido de amizade.", "A equipe do Letrada respondeu a sua mensagem."
- Regras (no servidor, `salas/src/avisos.js`): das 22h às 8h de Brasília fica guardado e sai às 8h
  numa notificação só ("Você tem 2 pedidos de amizade e 1 resposta da equipe."); no máximo 3 por
  pessoa por dia; vários do mesmo tipo em 3 minutos viram um ("3 pedidos de amizade"); o mesmo
  aviso entre as mesmas pessoas só uma vez por dia; a nova substitui a anterior do mesmo tipo (tag).
- Convite para jogar (1.57.1): quem chama um amigo (`sendPendingInvite`, depois do `convidar`) pede
  o aviso 'convite'; "Fulano te chamou para jogar." chega na hora, fora do agrupamento, com tag
  própria (o novo substitui o anterior). Das 22h às 8h é descartado (convite velho não serve) e conta
  no limite de 3 por dia. Com o jogo aberto, o `sw.js` avisa a janela assim que chega
  (`{ convite: true }`) e o convite aparece sem esperar a busca (`checkInvitesNow`).
- Tocar: "pedidos" abre Amigos e conta nos pedidos; "resposta" abre a resposta da equipe
  (`openLatestReplies`); "dia" abre a Palavra do dia; "convite" confere os convites na hora e mostra
  a janela do convite. Com o jogo fechado, o `sw.js` abre `./?abrir=…`; com ele aberto, manda uma
  mensagem à janela (`initPushAlerts`).
- A inscrição do navegador é uma só para o lembrete e as notificações: só é cancelada quando nada
  mais usa (`pushSubscriptionInUse`). Sair da conta ou apagar a conta desliga os três da conta e
  tira a ligação no servidor (`unlinkPushAlerts`; sem internet, tenta de novo ao abrir:
  `avisosSair`). Outra conta entrando no aparelho passa as notificações para ela (`refreshPushAlerts`).
