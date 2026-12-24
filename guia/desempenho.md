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
- Cópia guardada (`sw.js`): cada arquivo é conferido com o site (`cache: 'no-cache'`); o que não
  mudou volta como 304 e não baixa de novo.
- Arquivo novo de CSS ou JS: no `index.html` (scripts clássicos com `defer` e o `nonce`) e na lista
  `ARQUIVOS` do `sw.js`.
