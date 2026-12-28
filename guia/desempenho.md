# Desempenho e abertura

Abrir rápido e sem pular. Índice geral em `../GUIA.md`.

## Decisões já tomadas

- Fontes no próprio site (`fontes/*.woff2` + `css/fontes.css`), uma fonte variável por família, só
  latino e só os pesos usados: Inter 400 a 600, Lexend 500 a 700, Fraunces 600 a 700. Peso novo só
  depois de pôr no arquivo (o teste "pesos de letra só os carregados" confere o CSS).
- Só a Lexend é pré-carregada (`link rel="preload"` no `index.html`): peças, teclado e modos nascem
  com ela. A Inter não, para não disputar a rede com o primeiro desenho; a "Inter reserva"
  (Arial/Roboto com tamanho e altura acertados) ocupa o mesmo espaço até ela chegar, então nada pula.
- Fraunces com o tamanho óptico fixo em 28 (títulos de 17 a 34 px): metade do arquivo. Fica bem nos
  títulos das janelas e do "Sobre"; o nome no topo (h1) é Lexend.
- Letras de temas e estilos (Caveat, JetBrains Mono, Special Elite) continuam no Google Fonts, só
  para quem usa (`ensureFonts`, em `js/util.js`).
- Espaços de anúncio reservados desde a abertura (veja `anuncios.md`).
- Módulos sob demanda (`js/modulos.js`, `LAZY_MODULES`): o arquivo só baixa na primeira chamada de
  uma das funções listadas (hoje `js/imagem.js`, com `shareResultImage`). Continua na lista do
  `sw.js`, para funcionar sem internet.
- Efeitos de tema sob demanda (`loadThemeFx`, em `js/aparencia.js`): o cenário, os carimbos e os sons
  de cada tema (`js/temas/<id>.js` + `css/temas/<id>.css`) só baixam quando o tema entra na tela; no
  pacote ficam só a entrada em `SKINS` e as cores (as dos temas secretos em `css/extras.css`). Os temas
  secretos, então, nunca baixam para quem não liberou. Os dois mais novos (Megacidade e Distopia)
  somam cerca de 1 KB com gzip à abertura. Cenário leve: só `transform` e `opacity` nas animações
  contínuas, nada que gire dentro de SVG (a cabeça da câmera da Distopia gira em HTML), chuva em folhas
  inteiras (não uma animação por gota) e a camada pausa (`.pausado`) quando a aba fica escondida, como
  o relógio do monitor da Distopia e os temporizadores do clima e do trem da Megacidade. Medida do
  tempo de quadro no celular simulado (390×800, processador 6x mais lento): 60 qps, e o gasto de
  processador da Megacidade na chuva igual ao de antes do clima alternado e menor no tempo seco. O
  visual cyberpunk (telão, letreiros, megatorres, chão molhado e visor), na mesma medida e comparado com a
  versão anterior: 60 qps sem quadro lento e o processador cerca de 1% acima na chuva e 7% no seco. Para
  isso: névoa do céu parada, os anúncios do telão numa fita só (uma animação), só dois letreiros pequenos
  falhando, o desfoque do reflexo parado e o visor do jogo sem nenhuma animação. A
  vigilância da Distopia, na mesma medida: 60 qps em todos os degraus, na Resistência e na variante, e o
  gasto de processador dentro da variação entre medidas. Teste "megacidade e distopia baixados só quando usados".
  O Cassino é uma imagem pronta (290 KB deitada ou 216 KB em pé, só uma delas, baixada só por quem usa o tema) com
  duas folhas de brilhos por cima, dois holofotes e a poeira.
- Cópia guardada (`sw.js`): cada arquivo é conferido com o site (`cache: 'no-cache'`); o que não
  mudou volta como 304 e não baixa de novo.
- Pacote da abertura: o `index.html` carrega só duas tags, `pacote/letrada.css` e
  `pacote/letrada.js` (com `defer` e o `nonce`). Os dois são gerados por `ferramentas/juntar.py`
  a partir da lista e da ORDEM de `ferramentas/pacote.json` (cada arquivo encolhido sozinho pelo
  esbuild, sem mudar os nomes do topo, que os outros arquivos usam). A 2ª linha do pacote JS
  (`BUNDLE_PARTS`) diz de que arquivo vem cada linha, e os erros automáticos mostram o arquivo de
  origem (`errorWhere`). Nunca edite `pacote/` à mão: conflito no git se resolve gerando de novo
  (`python3 ferramentas/juntar.py --forcar`). `--conferir` só confere (sem esbuild); o
  `checar.sh`, os testes, o gancho de commit (`ferramentas/ganchos/pre-commit`) e a Action reclamam
  de pacote desatualizado.
- Arquivo novo de CSS ou JS da abertura: no lugar certo da lista de `ferramentas/pacote.json` (no
  CSS, `celular.css`, `computador.css` e `acesso.css` por último) e rode o `juntar.py`. Não entra no
  `index.html` nem no `sw.js` (o pacote já está lá). Partes sob demanda (`LAZY_MODULES`), efeitos
  de tema e o painel ficam fora do pacote (lista `fora`).
- Lista de palavras completa montada em pedaços (`loadExternalData`, com `nextTask` entre um
  pedaço e outro): a tela não trava na abertura do celular.
- Verbetes (`significados.json`, ~150 KB) só a partir do 1º palpite aceito (`loadMeanings` em
  `submitGuess`) ou quando uma tela precisa deles (fim, coleção); partida retomada com palpites
  pede logo ao abrir. Quem só abre o jogo não baixa o arquivo. Se o fim chegar antes, a janela
  mostra "Carregando o significado…" e completa sozinha.
