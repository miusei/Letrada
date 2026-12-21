# Guia rápido do projeto

Resumo para quem vai mexer no código: onde fica cada coisa, as decisões já tomadas e o passo
a passo de publicação. Os detalhes ficam em `README.md`, `BOAS-PRATICAS.md`,
`supabase/LEIAME.md`, `salas/LEIAME.md` e `testes/LEIAME.md`.

## Onde fica cada coisa

| Assunto | Arquivo |
|---|---|
| Regras do jogo, partidas, estatísticas, coleção, segredos | `js/jogo.js` |
| Tela principal: tabuleiro, teclado, placar, tema da vez no online | `js/tela.js` |
| Janelas, Como jogar, estatísticas, formulários, menu de modos | `js/janelas.js` |
| Configurações, acessibilidade, temas (`SKINS`), `THEME_FX`, prévia, sons | `js/aparencia.js` |
| Conta, ranking, torneios | `js/torneios.js` |
| Avisos e enquetes | `js/avisos.js` |
| Progresso, atualização, novidades, sugestões, apoio (Pix) | `js/servicos.js` |
| Online (salas, coop, versus) | `js/online.js` |
| Modo Frase (lista de frases e a troca palavra a palavra) | `js/frase.js` |
| Compartilhar como imagem | `js/imagem.js` |
| Lembrete diário (notificação) | `js/lembrete.js` + `salas/src/lembretes.js` + `push` no `sw.js` |
| Conexão com o servidor de salas (WebSocket, com a cara de Peer/DataConnection) | `js/salas.js` |
| Servidor de salas na Cloudflare (regras, Worker, publicação) | `salas/` (veja `salas/LEIAME.md`) |
| Chamadas ao servidor | `js/servidor.js` |
| Conquistas / modos secretos / animações / convites | `js/conquistas.js`, `js/efeitos.js`, `js/animacoes.js`, `js/convites.js` |
| Textos da janela de Novidades | `js/novidades.js` |
| Endereço do servidor, do servidor de salas (`ROOMS`), chave pública, Pix | `js/config.js` |
| Liga os eventos e abre o jogo | `js/main.js` |
| Efeito de cada tema (baixado só por quem usa) | `js/temas/<id>.js` + `css/temas/<id>.css` |
| Visual (a ordem importa) | `css/base.css` … `css/animacoes.css` e `css/datas.css` (cores dos temas de data), ordem em `index.html` |
| Painel de administração | `painel.html`, `js/painel/*.js`, `css/painel.css` |
| Servidor (tabelas, segurança, funções) | `supabase/estrutura.sql` |
| Cópia guardada no aparelho, versão | `sw.js` (`VERSAO`) e `versao.json` |

Os scripts não são módulos: rodam na ordem do `index.html` e dividem o mesmo espaço de nomes.
Antes de criar um nome, procure se já existe (`grep -n "nome" js/*.js`).

## Decisões já tomadas

- Português do Brasil em tudo. Datas e horas no horário de Brasília.
- Visual profissional e calmo. Nada de personagens ou marcas de terceiros.
- A janela de Novidades nunca cita palavras secretas, modos secretos nem temas secretos.
- Todo tema animado tem versão parada e bonita para "Reduzir animações".
- Tema que nasceu escuro (`dark: true`: Neon, Terminal, Ano Novo) é sempre escuro.
- Animação contínua só com `transform` e `opacity` (o teste de qualidade confere).
- Letras (fontes): o `index.html` pede só Fraunces, Lexend e Inter. Letra usada só por um tema ou estilo
  entra em `LAZY_FONTS` (`js/util.js`) e é pedida com `ensureFonts()` quando o tema ou estilo aparece.
- Efeito de tema pesado tem versão mais leve em celular simples (veja o Dourado).
- Todo tema precisa ter cenário também no celular (o Neon ganhou tubos laterais, chuva e luzes);
  placas e enfeites grandes podem ficar só nas telas largas.
- `light-dark()` só para cores; para números use `--is-dark` (em `css/base.css`).
- No online, a tela fica no tema de quem está na vez; verde e amarelo das letras são sempre os de quem olha.
- Insígnia de Apoiador: a pessoa escreve o ID do jogo no comentário do Pix; a insígnia é dada no painel.
- Modo difícil (`a11y.hard`, em Configurações → Geral): decidido no 1º palpite da partida, só com um
  tabuleiro e sem coop/versus; o resultado compartilhado leva `*`.
- Temas: Aparência mostra só o tema atual; a lista fica na janela `showThemes()` (cresce sem
  pesar Aparência). Temas de apoiador (`badge: 'Apoiador'`, como o Dourado) aparecem trancados
  para quem não tem: dá para ver a prévia, e tocar explica e leva ao apoio (`showSupporterLook`).
- Janela de apoio cabe numa tela só: aviso da insígnia no começo, QR Code que encolhe com a
  altura da tela. O coração de apoio fica no topo também no celular (ícones encolhem em `css/apoio.css`).
- Conta: com conta, a aba Geral mostra só um cartão (`accountCardHtml`); tudo da conta fica em
  "Sua conta" (`showAccount`), e as telas dela voltam para lá (`showAccountHome`).
- Palavra do dia sem conta: aviso discreto "Entre para o ranking" ao lado do número (`RANK_HINT`),
  que abre as Configurações; o "Quer mais? Clássico" continua embaixo.
- Prancheta: depois de desenhar, a mesa continua viva (régua T, encaixes, compasso, esquadro,
  lápis, réguas que procuram), só com transform e opacity; parada, tudo quieto e no lugar.
  Só dela: palpite em andamento a lápis (Caveat), que vira tinta letra por letra no giro ao
  enviar (`bp-ink`, a letra muda no meio do giro), carimbo "Projeto aprovado" na vitória
  (`showStamp`, com Rev. = nº de vitórias) e a prancha assinada com o apelido e o ID da conta.
- Janelas: "voltar" é sempre o link no alto (`backButton` / `settingsBackLink`); botões embaixo são ações.
- O jogo abre na Palavra do dia enquanto a de hoje não foi jogada; depois, no último modo usado.
- Anúncios: Google AdSense, editor `ca-pub-4063759559656648` (script no `<head>` do index.html e
  `ads.txt` na raiz). Regra do Raphael: nada intrusivo (sem pop-up, sem anúncio que cubra o jogo ou
  redirecione), então os "anúncios automáticos" de tela cheia e âncora ficam desligados no AdSense
  e os espaços são escolhidos no código (`js/publicidade.js`, número da unidade em `ADS.slot`):
  no texto "Sobre o Letrada", um depois de "Como jogar" (`#articleAd`) e um depois das perguntas
  (`#articleAd2`), cada um pedido só quando a pessoa rola até perto (dois é o máximo para o
  tamanho do texto; mais anúncio só com mais texto), e
  o espaço do painel lateral no computador. O cartão abaixo das janelas de fim de partida,
  estatísticas e ranking (`modalAd`) está DESLIGADO (`ADS.modais: false`) desde 21/12/2026: o
  AdSense recusou o site por "anúncios em telas sem conteúdo do editor". Não religar antes de o
  site ser aprovado; se religar, é por conta e risco de nova recusa.
  O index.html precisa ter texto de verdade: o jogo ocupa a tela (`.app` com 100dvh) e, abaixo,
  para quem rola, vem o artigo "Sobre o Letrada" (como jogar, modos, dicas, perguntas). Texto
  sempre à vista de quem rola, nunca escondido (texto escondido para robô é proibido). Manter
  esse texto fiel ao jogo quando regras mudarem. `robots.txt` e `sitemap.xml` na raiz. Nunca em menus cheios de botões, perto do teclado
  ou do tabuleiro no celular, nem trocando sozinho: um lugar só pede anúncio novo quando a
  pessoa reabre a janela e depois de `ADS.gapMs`. Sem anúncios: conta com `sem_anuncios` (servidor), liberada pelo dono no painel → Apoios ao
  registrar um Pix de pelo menos o preço do momento (R$ 19,99; promoções pelo painel: 25% poucas vezes
  ao ano, 50% no máximo uma vez, nunca abaixo de R$ 9,99). Todo apoio dá a insígnia de Apoiador.
  Pagamento automático fica para a Play Store (o "sem anúncios" mora na conta, então qualquer porta
  de pagamento libera a mesma coisa; tabela `privado.apoios` guarda a origem).
- Finanças no painel (grupo "Finanças", só o dono; nenhum cargo da equipe vê, nem com permissão).
  Arquivos: `financas.js` (funções comuns e Resumo), `lancamentos.js`, `contas.js`, `balanco.js`,
  `apoios.js`, `promocoes.js`. O painel não lê banco do AdSense nem do banco: só o que é lançado ali.
  - Entradas: apoios (`privado.apoios`, registrados pelo ID), AdSense (`financas` 'anuncios', um
    por mês, o mês em que pagou) e outras receitas (`financas` 'receita'). Saídas: custos
    (`financas` 'custo', com categoria e frequência uma vez/mensal/anual).
  - Resumo: mês (entradas, saídas, lucro, meta de entradas do mês, que não carrega prejuízo de
    outros meses), ano até agora (e quanto falta para fechar o ano no zero), próximo mês (faixa com
    3 meses de histórico), gráfico e tabela dos últimos 12 meses, e contas que pedem atenção.
  - Lançamentos: lançar, corrigir (`admin_financas_editar`, o tipo não muda; AdSense não pode cair
    num mês já lançado), apagar, filtrar (período, entradas/saídas, categoria, busca) e baixar CSV
    (";" e BOM, abre no Excel em português). Apoios aparecem na lista, mas só se mexe em Apoios.
  - Contas a pagar (`privado.contas_fixas`): lembrete do que precisa ser pago, com categoria,
    renovação calculada sozinha, aviso 7 dias antes e cobertura (mensais × receita do mês, anuais ×
    do ano, de uma vez × lucro acumulado). "Paguei" (`admin_conta_paguei`) lança o custo de hoje
    com a categoria e a frequência da conta e marca o vencimento (`pago`); vencimento passado sem
    "Paguei" fica em vermelho e em "Precisa de atenção" por até 30 dias (`privado.falta_lancar`).
    As contas NÃO entram no resultado sozinhas (sem lançamento automático: assinatura cancelada
    ou com preço novo viraria gasto que não aconteceu).
  - Balanço: período, categorias com desmarcar (só na tela, `painel:balancoFora`), anuais
    diluídos em 12 meses (só os de frequência anual; `painel:balancoDiluir`, ligado de início),
    tabelas por mês, trimestre e ano com acumulado, e previsão para o fim do mês, do trimestre e do
    ano. Dados: `admin_extrato(de, ate)`.
  - Apoios: registrar Pix, apoiadores e o preço normal de "sem anúncios" (`admin_apoio_preco(preco)`).
  - Promoções (`privado.promocoes`, uma por período, sem sobrepor, até 60 dias): datas, desconto ou
    preço (um calcula o outro), nome e o aviso especial no jogo. `preco_apoio` devolve o preço do
    momento, `aviso` (promoção no ar com texto) e `previa` (aviso antecipado de 0 a 7 dias, padrão 0;
    texto próprio, visual calmo, preço não muda). No jogo (`js/promocao.js`, desenho em
    `js/faixa-promocao.js`, também usado na prévia do painel; visual em `css/promocao.css`): faixa
    tipo cupom com selo, a linha fixa "Sem anúncios para sempre" (diz o que é, seja qual for o texto), seta "Ver oferta" sempre à vista (no celular só a seta), "Últimas horas!" em vermelho na contagem a menos de 24h do fim, preço normal riscado e o da promoção em vermelho pulsando (parado na prévia), animação festa/brilho/simples (só transform/opacity; parada com "Reduzir
    animações"), contagem regressiva opcional; some durante a partida e volta no fim; fechar esconde
    aquela fase (`promoFechada`); contas sem anúncios não veem; tocar abre Apoiar com "Sem anúncios".
    `promo_evento` conta visto/clique/fechou uma vez por aparelho (`promoEventos`), só da que está no ar.
    Painel: destaque "Agora" com números, prévia ao vivo, criar/editar/encerrar/apagar, lista com
    efeito (apoios/dia ÷ 30 dias antes). Aviso antecipado: 1–2 dias em datas especiais; nas comuns, só no dia.
  - Meses são os do calendário (Brasília); não há fechamento de mês manual.
  Recarregar a página para gerar anúncios novos é proibido (infla exibições).
  Bloqueador de anúncios (três sinais: script não carregou, isca escondida, unidade não processada): aviso amigável uma única
  vez (`adblockAviso`), nunca no meio da partida; depois só uma linha discreta onde estaria o anúncio. O Google só aceita CSP com nonce: o index.html usa um nonce
  fixo com 'strict-dynamic' e toda tag de script precisa dele (o teste de segurança confere).
- Endereço oficial: `https://jogueletrada.com.br/` (`SITE` em `js/config.js`; DNS no Registro.br
  apontando para o GitHub Pages). O antigo, `miusei.github.io/Letrada`, leva ao novo com o
  progresso junto (servicos.js, "Mudança de endereço"): só na primeira ida, compactado depois do
  `#`; no novo, entra sozinho se ali não há partidas, senão o jogador escolhe. A sessão da conta
  não vai junto. Como o jogo abre pela cópia guardada, quem tinha a versão com a mudança continua
  sendo levado mesmo depois que o GitHub passa a redirecionar o endereço antigo.
  O servidor de salas aceita os dois endereços (`ORIGENS` em `salas/wrangler.toml`); o login
  precisa dos dois nas Redirect URLs do Supabase.
- Dois servidores, cada um com seu trabalho: **Supabase** guarda tudo que é da conta (Palavra do
  dia, ranking, amigos, insígnias, torneios de "cada um joga quando puder"); **Cloudflare**
  (`salas/`) cuida só do que acontece ao mesmo tempo (salas online). Torneio ao vivo é ideia em
  aberto: não fazer sem conversar antes.
  Partida ao vivo que vale algo para a conta manda só o resultado para o Supabase.
- O servidor de salas só repassa mensagens; a sala existe enquanto o anfitrião está conectado
  (não guarda estado próprio, por causa da hibernação). Regras em `salas/src/regras.js`, que
  não depende da Cloudflare e é a mesma do servidor local dos testes.
- Salas online (regras em `salas/src/regras.js`, mensagens em `PEER_ERRORS` de `js/online.js`):
  fecham com 10 min sem jogada (o ping de cada segundo não conta), com 30 min de duração, e
  quando o convidado sai ou cai e não volta em 1 min (o jogo já desiste em 30 s). Sala sem
  ninguém sai da lista na hora e some (com a partida guardada no árbitro) depois de 1 min. O jogo não tenta reconectar numa sala fechada assim.
- Online: "Sair da sala" fica na linha de informações (`#info`), com confirmação se a partida
  já começou. O nome na sala, se ficou o padrão "Jogador", vira o apelido da conta
  (`onlineDisplayName`). Na troca de vez, os cenários se cruzam (`.decor-out`, 0,6 s) e as
  cores do fundo e do teclado mudam em 0,5 s; com "Reduzir animações", troca direto.
- Quem muda a vez sem redesenhar a tela inteira chama `syncTurnLook()` (o tema da vez).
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
- Palavra protegida (`salas/src/arbitro.js`): com o servidor de salas, nem o anfitrião tem a
  palavra. O servidor sorteia (`game.arb` = id da partida lá), confere cada palpite
  (`arbitratedGuess` → `applyGuessResults`), dá as dicas de letra e de eliminar
  (`arbitratedHint` → `completeHint`) e só revela no fim (`revealArbitrated`); pedir a palavra
  encerra a partida lá. As respostas do servidor saem de `palavras.json` e `js/dados.js` por
  `node ferramentas/respostas_servidor.mjs` (rode de novo quando as listas mudarem). Sem
  resposta ao sortear, a partida segue com a palavra do aparelho, como antes.
- Salas abertas e partida rápida: só quem tem conta abre sala aberta (o nome na lista é o
  apelido conferido). O saguão (`salas/src/saguao.js`, Durable Object `Saguao`) recebe aviso da
  sala só quando ela entra, enche ou fecha; o jogo lê a lista de 6 em 6 s só com a janela à vista.
- Janela de sala curta: "Jogar agora" (partida rápida e salas abertas), "Entrar com código" e
  "Criar uma sala", que abre uma tela à parte com as regras (`showCreateRoom`).
- O online passa só pelo servidor de salas (o PeerJS foi retirado em 20/12/2026). Com `ROOMS.url`
  vazio o modo online fica indisponível. `makePeer` (online.js) devolve um `RoomServerPeer`
  (salas.js), com a cara de Peer/DataConnection; os testes usam o servidor de salas local.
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
- Conquista oculta "Abre-alas" 👀 (`s-aureo`, `hidden`: nem o "???" aparece antes): vencer `VOWEL_OPENER_GOAL` (10) partidas **seguidas** abrindo com uma das palavras de `VOWEL_OPENERS` (AUREO, ÁUDIO, UNIÃO…); só abrir com outra palavra zera; perder abrindo com uma delas não soma nem zera (`recordVowelOpener`, guardado em `abreAlas`, vai no
  "Guardar progresso"). Como toda secreta, não entra nas Novidades.
- Avisos de amizade (`privado.avisar_amizade`, tipo 'amizade' em `privado.avisos`): quem recebe
  um pedido é avisado ("X (#ID) quer ser seu amigo.") e quem pediu é avisado quando aceitam (pelo
  botão Aceitar ou quando os dois pedem). Aviso igual ainda não visto não se repete; responder ao
  pedido marca o aviso dele como visto. No jogo, a janela "Amigos 👋" tem "Ver pedidos"/"Ver amigos".
- Lista de amigos: nome em cima (inteiro, quebra linha se precisar), situação embaixo e botões ao
  lado; abaixo de 440px os botões descem para baixo do nome.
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
- Modo Frase difícil: com "Modo difícil" ligado no começo da frase, as palavras curtas também
  ficam escondidas e não há dicas (`game.frase.dificil`).
- Tema liberado por insígnia: aviso uma vez só ("O tema X foi liberado", onde fica e "Usar
  agora"), junto do aviso da insígnia ou numa janela própria, nunca no meio da partida
  (`noteUnlockedLooks` em `js/avisos.js`, lista em `looksAvisados`). Aparelho novo só anota.
- Compartilhar como imagem (`js/imagem.js`): cartão 1080×1350 com as cores do tema de quem
  joga, placar e quadradinhos, sem letras (não entrega a palavra). Web Share com arquivo no
  celular; sem ele, baixa o PNG.
- Lembrete diário: opcional, desligado de início (Configurações → Geral → Lembrete diário).
  A inscrição fica no servidor de salas (Cloudflare, `Lembretes`), não no Supabase; o cron de
  hora em hora avisa quem escolheu a hora e ainda não jogou. O aviso chega vazio e o texto
  sai do `sw.js` (nº da Palavra do dia pela data de Brasília: se `DAILY.start` mudar, mude
  `DIA_1` no `sw.js` e em `salas/src/lembretes.js`). Chaves VAPID nascem e ficam na
  Cloudflare; nada para configurar. No iPhone só com o jogo na tela de início.
- Erros automáticos (`js/servidor.js`, "ERROS AUTOMÁTICOS"): erro de programação em arquivo do
  jogo vai para `registrar_erro` (mensagem, arquivo:linha, versão, tipo de aparelho; nada da
  pessoa), no máximo 5 por sessão e 20 por dia por aparelho; falhas de rede ficam de fora. No
  servidor, iguais se juntam por versão e somem 30 dias depois. Painel → Erros do jogo (só o
  dono) e aviso em "Precisa de atenção" quando aparece erro novo em 24 h. Depois de publicar a
  correção, marque "Resolvido".
- Painel → Sistema → Limites grátis: banco e contas ativas (Supabase) e pedidos do dia ao
  servidor de salas (estimativa dele mesmo, `/uso`), contra os planos grátis. É alerta, não a
  conta oficial.
- Temas de data são únicos por ano (Natal 2026 ≠ Natal 2027). Para um tema novo de data: entrada em
  `SKINS` (com `event` = 1º dia, `exclusive`, `badge`), linha em `SEASONAL_SKINS` (`js/aparencia.js`),
  cores em `css/datas.css`, cenário em `js/temas/<id>.js` + `css/temas/<id>.css`, insígnia com as
  mesmas datas em `supabase/estrutura.sql` (insert com `entrega_de`/`entrega_ate` e o id em
  `aparencias_embutidas`) e o nome em `VISUAIS_EMBUTIDOS` (`js/painel/equipe.js`). O tema fica
  escondido em Aparência até a data chegar.

## Segurança (nunca)

- Nunca enviar `supabase/diarias.sql` nem `diarias-continuacao.sql` (a ordem secreta das palavras do dia).
- No código só entram o endereço do Supabase e a chave pública (`sb_publishable_…`). A chave
  `service_role`, a senha do banco e o segredo do Google ficam só no Supabase e nos segredos do GitHub.
- A chave da Cloudflare (`CLOUDFLARE_API_TOKEN`) e o ID da conta ficam só nos segredos do GitHub;
  quem publica o servidor de salas é a Action `Servidor de salas`.
- Texto de jogador ou do servidor entra no HTML por `escapeHtml()` (no painel, `esc()`); cores por `safeColor()`.

## Comandos

```
sh ferramentas/checar.sh               # eslint + prettier (segundos)
sh ferramentas/checar.sh online        # + testes de uma área
sh ferramentas/checar.sh tudo          # + todos os testes em 3 filas (~10 min)
python ferramentas/foto.py --tema dourado --escuro --palpites PRATO --recorte 0,180,390,420
python ferramentas/medir.py abertura   # tempo para abrir no 4G e 3G
python ferramentas/medir.py fluidez    # quadros por segundo de cada tema
python ferramentas/divide_estrutura.py # gera as partes do SQL (hoje 3) para o editor do Supabase
python testes/rodar.py salas           # online pelo servidor de salas local (mesmas regras da Cloudflare)
node salas/teste/regras.test.mjs       # só as regras do servidor de salas
```

Testes: ajudantes em `testes/apoio.py` (`t.pagina`, `t.contexto(data=..., online=True)`,
`t.palpitar`, `t.resposta`), servidor de mentira em `testes/mock_supabase.js`. Para testes do
painel e do servidor, `entrar`, `_abrir_painel` e `_outro_jogador` ficam em `testes/teste_servidor.py`.

## Publicar uma versão

1. `sh ferramentas/checar.sh tudo`: tudo passando.
2. Trocar a versão em `sw.js` (`VERSAO = 'letrada-X.Y.Z'`) e em `versao.json` (iguais). Sem isso,
   os jogadores continuam com os arquivos antigos (o jogo abre pela cópia guardada).
3. Novidade visível para o jogador? Uma entrada curta no topo de `js/novidades.js`. Correções
   pequenas não entram, para não encher a janela.
4. Mudou o servidor? `python ferramentas/divide_estrutura.py` e rodar as partes, em ordem, no
   editor de SQL do Supabase (parte 1, depois parte 2).
5. Mudou `salas/`? Rodar `python testes/rodar.py salas`. Ao enviar, a Action `Servidor de salas`
   publica sozinha na Cloudflare. Se mudou o jeito de conversar (mensagens), o jogo e o servidor
   precisam continuar se entendendo com a versão anterior do jogo, que ainda fica nos aparelhos
   até atualizar.
6. Enviar para o GitHub; o site atualiza sozinho em alguns minutos.
