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
  esse texto fiel ao jogo quando regras mudarem. `robots.txt` e `sitemap.xml` na raiz. Nunca em menus cheios de botões, perto do teclado
  ou do tabuleiro no celular, nem trocando sozinho: um lugar só pede anúncio novo quando a
  pessoa reabre a janela e depois de `ADS.gapMs`. Sem anúncios: conta com `sem_anuncios` (servidor), liberada pelo dono no painel → Apoios ao
  registrar um Pix de pelo menos o preço do momento (R$ 19,99; promoções pelo painel: 25% poucas vezes
  ao ano, 50% no máximo uma vez, nunca abaixo de R$ 9,99). Todo apoio dá a insígnia de Apoiador.
  Pagamento automático fica para a Play Store (o "sem anúncios" mora na conta, então qualquer porta
  de pagamento libera a mesma coisa; tabela `privado.apoios` guarda a origem).
  Recarregar a página para gerar anúncios novos é proibido (infla exibições).
  Bloqueador de anúncios (três sinais: script não carregou, isca escondida, unidade não processada): aviso amigável uma única
  vez (`adblockAviso`), nunca no meio da partida; depois só uma linha discreta onde estaria o anúncio. O Google só aceita CSP com nonce: o index.html usa um nonce
  fixo com 'strict-dynamic' e toda tag de script precisa dele (o teste de segurança confere).
