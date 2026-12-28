# Anúncios e apoio

AdSense, "sem anúncios", Pix e insígnia de Apoiador. Índice geral em `../GUIA.md`. Promoções e
registro de apoios no painel: `painel.md`.

## Decisões já tomadas

- Insígnia de Apoiador: a pessoa escreve o ID do jogo no comentário do Pix; a insígnia é dada no painel.
- Janela de apoio (`showDonation`, `js/servicos.js`) é um painel e cabe sem rolar, até em 360×640:
  aviso da insígnia no começo ("sua conta fica sem anúncios para sempre; liberado em até 1 dia",
  com o ID e "Copiar" ou "Entrar com Google"), o Pix (Sem anúncios · preço ou Valor livre, QR Code
  que encolhe com a altura da tela, copia e cola e a chave) e as outras formas. O "sem anúncios" é
  para sempre: `sem_anuncios` é um booleano permanente na conta (`supabase/estrutura.sql`); nunca
  escreva que é por um ano ou por um tempo. O item do ☰ diz "Sem anúncios para sempre". O coração de apoio fica no topo também no celular (ícones encolhem em `css/apoio.css`).
  Em 360×640 precisa sobrar folga (16 px), não só caber: em tela baixa a "Chave" fica na linha da
  chave, os textos ficam mais justos e no Terminal (letra mais larga) um tamanho menor; o QR Code usa
  `100dvh - 42.5rem` para ceder com letra maior. Teste: `janela de apoio tem folga com outras letras`.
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
  esse texto fiel ao jogo quando regras mudarem. `robots.txt` e `sitemap.xml` na raiz. Nunca em menus cheios de botões, por cima do
  tabuleiro ou entre o tabuleiro e o teclado, nem trocando sozinho: um lugar só pede anúncio novo
  quando a pessoa reabre a janela e depois de `ADS.gapMs`. A única exceção perto do teclado é o
  espaço do celular abaixo dele, nas condições do item seguinte. Sem anúncios: conta com `sem_anuncios` (servidor), liberada pelo dono no painel → Apoios ao
  registrar um Pix de pelo menos o preço do momento (R$ 19,99; promoções pelo painel: 25% poucas vezes
  ao ano, 50% no máximo uma vez, nunca abaixo de R$ 9,99). Todo apoio dá a insígnia de Apoiador.
  Pagamento automático fica para a Play Store (o "sem anúncios" mora na conta, então qualquer porta
  de pagamento libera a mesma coisa; tabela `privado.apoios` guarda a origem).
  Recarregar a página para gerar anúncios novos é proibido (infla exibições).
  Bloqueador de anúncios (três sinais: script não carregou, isca escondida, unidade não processada): aviso amigável uma única
  vez (`adblockAviso`), só com 3 partidas já terminadas (`AD_NOTICE_MIN_GAMES`) e a de agora encerrada
  (`canShowAdBlockNotice`; tabuleiro vazio não serve, a pessoa pode estar digitando); depois só uma linha discreta onde estaria o anúncio. O Google só aceita CSP com nonce: o index.html usa um nonce
  fixo com 'strict-dynamic' e toda tag de script precisa dele (o teste de segurança confere).
- Espaços reservados (`.ad-reservado`, 272 px: rótulo + unidade de 250 px, em `css/base.css`): o do
  painel lateral no computador já nasce reservado no `index.html` e os do texto "Sobre" são
  reservados ao abrir (`reserveAdSpaces`), para o anúncio chegar sem empurrar nada. Sem anúncios
  (conta que apoiou ou sem unidade), o espaço do painel lateral sai (`dropSideAdSpace`); com
  bloqueador, o do "Sobre" vira uma linha só quando está fora da tela. No celular nada é
  reservado acima do teclado: a faixa da promoção (no fluxo, uma linha) só aparece antes da
  primeira partida e o espaço abaixo do teclado segue o item seguinte.
- Anúncio no celular abaixo do teclado (`#phoneAd`, `ADS.celular` em `js/config.js`): **aceito pelo
  Raphael em 24/12/2026**. Substitui a regra antiga "nunca perto do teclado no celular", mas vale
  **só** nestas condições (`syncPhoneAd`, em `js/publicidade.js`, e `css/celular.css`):
  - só no celular em pé e com altura de sobra (`AD_PHONE_MEDIA`: até 600 px de largura e pelo
    menos 740 px de altura); em tela mais baixa o espaço nem existe, para não tirar altura do tabuleiro;
  - espaço de altura fixa (68 px, faixa 320×50), com 12 px de margem e uma linha separando das
    teclas, e o rótulo "Publicidade": o anúncio entrar ou sair nunca mexe no tabuleiro;
  - vazio durante a partida: o anúncio só é pedido depois do fim, com as letras já viradas, sem
    janela aberta, com a aba à vista e depois de `AD_PHONE_CALM_MS` (2,5 s) sem toque nem tecla no
    jogo (contra toque sem querer); começou outra partida, sai na hora;
  - nada troca sozinho (respeita `ADS.gapMs`) e contas sem anúncios não têm o espaço.
  Para desligar: `ADS.celular: false` (o espaço some inteiro e o tabuleiro e o teclado ficam com a altura toda).
- Um bloco do AdSense por espaço (`ADS.slots` em `js/config.js`: `lateral`, `artigo1`, `artigo2`,
  `celular` e `janelas`; `adSlotFor`): cada espaço tem o próprio relatório de rendimento no AdSense.
  Espaço sem bloco usa o de reserva (`ADS.slot`). Para separar, crie os blocos no AdSense e escreva
  os números em `ADS.slots`.
- Coluna lateral do computador (`#sideAd`, de 1000 px em diante; o arranjo em `css/computador.css`):
  altura reservada desde a abertura (rótulo + 250 px; rótulo + 600 px, faixa 300×600, a partir de
  1280×1040), parada (`position: sticky`) e longe do teclado e dos botões; fica à vista também
  durante a partida porque está fora da área de jogo. O anúncio só é pedido quando o espaço está à
  vista (`IntersectionObserver`) e uma vez só (respeita `ADS.gapMs`). Conta sem anúncios: o espaço
  nem existe, e a coluna fecha o buraco (o ranking de hoje sobe).
- Sem anúncio na gaveta Modos de jogo nem no menu ☰ (menus cheios de botões), em nenhuma tela.
- Onde cada anúncio aparece e por quê: coluna lateral no computador (espaço que sobra ao lado do
  jogo, sem pulo nem cobertura); artigo "Sobre o Letrada" (dois, para quem rola até lá: conteúdo do
  editor); celular abaixo do teclado só depois do fim (a partida nunca tem anúncio perto do dedo);
  janelas de leitura desligadas (`ADS.modais: false`).

## Anúncio com recompensa nas dicas (DESLIGADO)

Pronto no código e **desligado** (`ADS.recompensa: false` em `js/config.js`) até o Google aprovar o
site no beta do H5 Games Ads (Ad Placement API do AdSense). Ligar sem a aprovação pode dar problema
de política na conta. Desligado, nada de `js/recompensa.js` roda: nenhuma chamada a
`adBreak`/`adConfig`, nenhuma mudança na tag do AdSense, sem selo nas pílulas, e as dicas funcionam
como sempre (o clique vai direto para `askHint`, em `js/main.js`). Não sai em Novidades enquanto
estiver desligado.

A regra (ideia do Raphael: o primeiro uso do dia grátis):

- cada dica (Revelar, Eliminar e a dica do Tema) tem 1 uso grátis por dia, na data de Brasília
  (`dicasGratis` no store, zera sozinho à meia-noite de Brasília);
- os usos seguintes oferecem "Ver anúncio para usar": um anúncio curto por vez, sempre a pedido da
  pessoa, numa confirmação no cartão da base ("Mais uma dica?", "Agora não" / "Ver anúncio"). A dica
  continua custando o mesmo (1 tentativa, ou pontos no versus): o anúncio só libera o uso além do grátis;
- só se oferece anúncio para uma dica que vai funcionar (regra do Google: nunca oferecer recompensa
  que não pode ser resgatada);
- sem anúncio disponível, a dica sai por nossa conta ("Sem anúncio agora; esta é por nossa conta"):
  ninguém fica preso. Anúncio fechado antes do fim: a dica não sai, com um aviso gentil;
- tema Cassino: "Mais um giro" (caça-níquel) e "Mais uma bola" (roleta) usam a mesma oferta (`offerReward`, com `kind: 'giro'`), até 2 por
  partida. O Google aceita prêmio sorteado se as chances aparecerem antes do anúncio, inclusive a de não ganhar nada:
  a tabela ou as regras vão na própria confirmação (`rules` em `CS_GAMES`) e não pode sair de lá;
- durante o anúncio a confirmação continua aberta por baixo, então o cronômetro para, e o som do
  jogo é desligado;
- fora: Palavra do dia e torneio (não têm dicas), online (a disputa e o ranking não misturam
  vantagem com tempo de anúncio), Speedrun e contas sem anúncios;
- nas pílulas, um selo no canto (`.premio`, `syncRewardPills`, chamado no fim de `renderHints`):
  "grátis hoje" ou "▶ anúncio" ("grátis"/"▶" em tela estreita). Fica por cima da borda: a pílula
  não muda de largura e a linha das dicas não quebra. O nome acessível da pílula ganha o estado.

Como ligar:

1. Pedir no AdSense o acesso ao H5 Games Ads (Ad Placement API) para o site e esperar a aprovação.
2. Testar com `ADS.recompensa: true` e `ADS.recompensaTeste: true` (põe `data-adbreak-test="on"`
   na tag do AdSense: anúncios de teste do Google) num envio que não vai para os jogadores, ou só
   localmente.
3. Com tudo certo, tirar `recompensaTeste` (deixar `false`) e publicar com `ADS.recompensa: true`.
   A tag do AdSense recebe `data-ad-frequency-hint="30s"` sozinha (`markAdsenseTag`).
4. Para desligar de novo: `ADS.recompensa: false`.

Testes: `testes/teste_recompensa.py` (desligado = jogo de sempre; grátis do dia, anúncio visto,
fechado ou indisponível, "Agora não", virada do dia, conta sem anúncios, Palavra do dia e online de
fora, cronômetro e som parados, dica que não funcionaria).
