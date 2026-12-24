# Jogo e modos

Regras de cada modo, Palavra do dia, conquistas, compartilhar e lembrete. Índice geral em `../GUIA.md`.

## Decisões já tomadas

- O jogo abre na Palavra do dia enquanto a de hoje não foi jogada; depois, no último modo usado.
- Palavra do dia sem conta: aviso discreto "Entre para o ranking" ao lado do número (`RANK_HINT`),
  que abre as Configurações; o "Quer mais? Clássico" continua embaixo.
- Modo difícil (`a11y.hard`, em Configurações → Geral): decidido no 1º palpite da partida, só com um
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

### Conquistas

- Conquista oculta "Abre-alas" 👀 (`s-aureo`, `hidden`: nem o "???" aparece antes): vencer `VOWEL_OPENER_GOAL` (10) partidas **seguidas** abrindo com uma das palavras de `VOWEL_OPENERS` (AUREO, ÁUDIO, UNIÃO…); só abrir com outra palavra zera; perder abrindo com uma delas não soma nem zera (`recordVowelOpener`, guardado em `abreAlas`, vai no
  "Guardar progresso"). Como toda secreta, não entra nas Novidades.

### Compartilhar e lembrete

- Compartilhar como imagem (`js/imagem.js`): cartão 1080×1350 com as cores do tema de quem
  joga, placar e quadradinhos, sem letras (não entrega a palavra). Web Share com arquivo no
  celular; sem ele, baixa o PNG.
- Lembrete diário: opcional, desligado de início (Configurações → Geral → Lembrete diário).
  A inscrição fica no servidor de salas (Cloudflare, `Lembretes`), não no Supabase; o cron de
  hora em hora avisa quem escolheu a hora e ainda não jogou. O aviso chega vazio e o texto
  sai do `sw.js` (nº da Palavra do dia pela data de Brasília: se `DAILY.start` mudar, mude
  `DIA_1` no `sw.js` e em `salas/src/lembretes.js`). Chaves VAPID nascem e ficam na
  Cloudflare; nada para configurar. No iPhone só com o jogo na tela de início.
