# Anúncios e apoio

AdSense, "sem anúncios", Pix e insígnia de Apoiador. Índice geral em `../GUIA.md`. Promoções e
registro de apoios no painel: `painel.md`.

## Decisões já tomadas

- Insígnia de Apoiador: a pessoa escreve o ID do jogo no comentário do Pix; a insígnia é dada no painel.
- Janela de apoio cabe numa tela só: aviso da insígnia no começo, QR Code que encolhe com a
  altura da tela. O coração de apoio fica no topo também no celular (ícones encolhem em `css/apoio.css`).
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
  vez (`adblockAviso`), nunca no meio da partida; depois só uma linha discreta onde estaria o anúncio. O Google só aceita CSP com nonce: o index.html usa um nonce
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
