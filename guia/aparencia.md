# Telas, temas e aparência

Visual, temas, janelas e telas. Índice geral em `../GUIA.md`.

## Decisões já tomadas

- Visual profissional e calmo. Nada de personagens ou marcas de terceiros.
- Todo tema animado tem versão parada e bonita para "Reduzir animações".
- Tema que nasceu escuro (`dark: true`: Neon, Terminal, Ano Novo) é sempre escuro.
- Animação contínua só com `transform` e `opacity` (o teste de qualidade confere).
- Letras (fontes): Fraunces, Lexend e Inter ficam no próprio site (`fontes/` + `css/fontes.css`; veja
  `desempenho.md`). Pesos só os carregados: Inter 400 a 600, Lexend 500 a 700, Fraunces 600 a 700 (o
  teste "pesos de letra só os carregados" confere). Letra usada só por um tema ou estilo entra em
  `LAZY_FONTS` (`js/util.js`) e é pedida ao Google Fonts com `ensureFonts()` quando o tema ou estilo aparece.
- Efeito de tema pesado tem versão mais leve em celular simples (veja o Dourado).
- Todo tema precisa ter cenário também no celular (o Neon ganhou tubos laterais, chuva e luzes);
  placas e enfeites grandes podem ficar só nas telas largas.
- `light-dark()` só para cores; para números use `--is-dark` (em `css/base.css`).

### Cores, contraste e tokens

- Tokens no `:root` de `css/base.css`: tamanhos de letra `--t-2xs` (11) a `--t-3xl` (36), sempre
  em rem; raios `--r-xs` (4), `--r-sm` (8), `--r-md` (12), `--r-lg` (16), `--r-full`; espaços
  `--s*`; camadas `--z-*`; alvo de toque `--alvo-min` (32 px). Letra e raio novos usam os tokens;
  valor fora da escala falha no teste "valores fora da escala de design" (`testes/teste_qualidade.py`).
  Caso antigo e justificado entra em `EXCECOES_ESCALA`, com o motivo.
- Letra sobre as cores das casas: `--on-ok`, `--on-mid` e `--on-kno` (tecla ausente sobre `--kno`).
  No online, as cores fixas de cada jogador (`PINNED_COLORS`, `js/tela.js`) levam `--on-ok`/`--on-mid`;
  cor escolhida no painel ganha letra clara ou escura por `readableOn` (`js/aparencia.js`).
- Mínimos de contraste, conferidos em todo tema de `SKINS`, no claro e no escuro, com e sem alto
  contraste ("contraste de todos os temas", em `testes/teste_aparencia.py`): letra na casa 3:1, letra
  na tecla e texto secundário (`--mute`) 4,5:1, borda da casa vazia 3:1. As peças novas também entram
  na medida (selo "Sem internet", tour, "Novo", verbete, próxima conquista, erro de campo,
  confirmação da dica, sugestão de modo, selo da promoção). Peça nova com texto entra lá.
- Verde do tema não serve como cor de texto pequeno nos temas claros (não chega a 4,5:1): link e
  resumo ficam em `--ink`, com o verde no sublinhado (como "Ver o verbete").
- Alto contraste vale em todos os temas, inclusive os de data e as aparências do painel:
  `css/acesso.css`, carregado por último, troca `--ok`/`--mid` e as letras pelos `--cb-*` (laranja e azul).
- Texto grande: o `html` vai a 125% e tudo em rem cresce junto; o tamanho de letra do aparelho também
  vale. Casas e teclas ficam fora (o tabuleiro se ajusta). Abaixo de 360 px (400 px com texto
  grande), o botão de modo perde o "Modos" e fica só o nome do modo, com o nome acessível inteiro.
- Alvos de toque de pelo menos 32 px: botão pequeno ganha um `::before` invisível em volta (lista em
  `css/base.css`, junto de `.ib`); o teste "alvos de toque" confere.
- Botões, um sistema só (`css/janelas.css`): `.btn` (secundário), `.btn.pri` (principal),
  `.btn.discreto` (sem fundo) e `.btn.perigo` × tamanhos grande (48 px), `.btn-m` (40) e `.btn-p`
  (32). Apelidos antigos: `.sm`/`.btn-sm` = `.btn-p`, `.danger` = `.perigo`. Interruptor único `.sw`.

### Temas

- Temas: Aparência mostra só o tema atual; a lista fica na janela `showThemes()` (cresce sem
  pesar Aparência). Temas de apoiador (`badge: 'Apoiador'`, como o Dourado) aparecem trancados
  para quem não tem: dá para ver a prévia, e tocar explica e leva ao apoio (`showSupporterLook`).
- Tema liberado por insígnia: aviso uma vez só ("O tema X foi liberado", onde fica e "Usar
  agora"), junto do aviso da insígnia ou numa janela própria, nunca no meio da partida
  (`noteUnlockedLooks` em `js/avisos.js`, lista em `looksAvisados`). Aparelho novo só anota.
- Prancheta: depois de desenhar, a mesa continua viva (régua T, encaixes, compasso, esquadro,
  lápis, réguas que procuram), só com transform e opacity; parada, tudo quieto e no lugar.
  Só dela: palpite em andamento a lápis (Caveat), que vira tinta letra por letra no giro ao
  enviar (`bp-ink`, a letra muda no meio do giro), carimbo "Projeto aprovado" na vitória
  (`showStamp`, com Rev. = nº de vitórias) e a prancha assinada com o apelido e o ID da conta.

### Temas de data

- Temas de data são únicos por ano (Natal 2026 ≠ Natal 2027). Para um tema novo de data: entrada em
  `SKINS` (com `event` = 1º dia, `exclusive`, `badge`), linha em `SEASONAL_SKINS` (`js/aparencia.js`),
  cores em `css/datas.css`, cenário em `js/temas/<id>.js` + `css/temas/<id>.css`, insígnia com as
  mesmas datas em `supabase/estrutura.sql` (insert com `entrega_de`/`entrega_ate` e o id em
  `aparencias_embutidas`) e o nome em `VISUAIS_EMBUTIDOS` (`js/painel/equipe.js`). O tema fica
  escondido em Aparência até a data chegar.

### Janelas e telas

- Janelas: "voltar" é sempre o link no alto (`backButton` / `settingsBackLink`); botões embaixo são ações.
- Toda janela abre por `openModal`: o foco entra (no título ou no campo com `autofocus`), fica preso
  (Tab e Shift+Tab não saem), o resto da página fica `inert`, a janela tem nome (`aria-labelledby`
  no título) e, ao fechar, o foco volta ao botão que abriu. Esc fecha. O Enter no botão focado pelo
  Tab aciona o botão (não envia palpite).
- Campos com `<label>` de verdade, `enterkeyhint` e Enter que segue; o erro fica junto do campo
  (`.field-err` com `role="alert"`, `setFieldError`), nunca só num aviso.
- Fim de partida curto (`showGameEnd`): cabe sem rolar no 390×844, sempre nesta ordem: etiqueta
  (modo ou "Palavra do dia nº N") e título; o cartão do resultado (palavra em casas pequenas,
  tentativas e quadradinhos); o botão principal (na Palavra do dia, Compartilhar; nos outros modos,
  Nova partida) e, lado a lado, o outro ("Jogar mais no Clássico" ou Compartilhar) e o de imagem;
  os 4 números; linhas que abrem detalhes (`<details name="fim">`, uma aberta de cada vez):
  "O que significa X" (verbete), "Estatísticas" (distribuição, próxima conquista, nunca as
  secretas, e, na Palavra do dia, o ranking de hoje) e, só na Palavra do dia, "Hoje experimente: …"
  (`suggestedModeOfDay`, um toque abre o modo); no pé, links pequenos. Os botões ficam num
  `.end-top`, que o CSS do computador usa para pôr a janela ao lado do tabuleiro. Na derrota,
  "A palavra era X · Ver significado" fica sob o tabuleiro depois de fechar. Verbetes ainda
  chegando: "Carregando o significado…" e o cartão entra sozinho (`fillPendingVerbetes`).
  Compartilhar usa `navigator.share` no celular e copia no computador.
- Computador: o fim fica ao lado do tabuleiro, que continua à vista (desde 1100 px em
  `css/janelas.css`; de 1024 a 1279 px sobre a coluna da direita e de 1280 px em diante sobre a
  coluna da esquerda, em `css/computador.css`, com `.ov:has(.end-top)`). Celular deitado: verbete
  recolhido e números numa linha.
- Gaveta (`openModal(html, false, 'gaveta')`, `#ov.ov-gaveta`): sobe de baixo no celular e fica
  centrada no computador; é a dos Modos de jogo e dos submenus dela. Menu (`'menu'`,
  `#ov.ov-menu`): painel pequeno sob o botão que abriu (`placeMoreMenu`), com `role="menu"`, ↑/↓
  entre os itens e Esc. Os dois continuam com o foco preso e o foco volta ao botão que abriu.
- Novidades: as 3 mais recentes abertas e as não vistas (destacadas); o resto em "Ver anteriores",
  agrupado por mês (`newsListHtml`, `NEWS_OPEN`). Quadro de avisos: os 3 primeiros e os não vistos
  abertos, o resto em "Ver outros avisos" (`noticeListHtml`, `NOTICES_OPEN`). As duas em `js/avisos.js`.
- Como jogar curto, com "Jogar a Palavra do dia" no pé; o resto em "Ver todos os modos e regras".
- Primeira visita: depois do Como jogar, um tour de 3 passos (Estatísticas, Mais opções ☰ e o
  botão de modo), uma vez só (`tourIcones`, `ICON_TOUR_STEPS` em `js/tela.js`). É um balão, não janela: sai da frente
  quando uma janela abre e usa a camada `--z-janelas`.
- Ranking com reticências nos nomes compridos; apoio com "Entre com Google" e o ID com "Copiar".
- Conta: com conta, a aba Geral mostra só um cartão (`accountCardHtml`); tudo da conta fica em
  "Sua conta" (`showAccount`), e as telas dela voltam para lá (`showAccountHome`).
- Lista de amigos: nome em cima (inteiro, quebra linha se precisar), situação embaixo e botões ao
  lado; abaixo de 440px os botões descem para baixo do nome.
- No online, a tela fica no tema de quem está na vez; verde e amarelo das letras são sempre os de quem olha.

### Painéis (janelas secundárias) e confirmação curta

Configurações, Conquistas, Amigos e as outras janelas secundárias seguem o padrão da gaveta de modos
e do menu ☰. A base fica em `js/paineis.js` e `css/paineis.css` (no pacote, logo depois de
`janelas.js` e antes de `celular.css`). Tudo abre por `openModal`: foco preso, Esc fecha e o foco
volta a quem abriu. Textos que vêm do jogador passam por `escapeHtml()` antes de entrar nas peças.

- `openPanel({ title, body, nav, back, onBack, wide, id, start, keep })`: no celular, gaveta que
  sobe de baixo, quase até o alto (`openModal(html, keep, 'painel')`, que também liga `ov-gaveta`);
  no computador, centrada, com altura fixa (até 720 px) e 560 px de largura (`wide`: 680). O
  cabeçalho é fixo: alça (celular), título em Fraunces, fechar de 40 px (44 de toque) e, com `back`,
  o "‹ Voltar" (`onBack` decide para onde). `nav` é a fila de atalhos `[[id, rótulo], …]`: rola até
  a seção, leva o foco ao título dela e marca a seção à vista (`aria-current`). Só o corpo
  (`.pn-corpo`) rola. `id` dá nome ao painel (`data-painel`): o redesenho do mesmo painel mantém a
  rolagem; `start` abre rolando até uma seção (sem animação); `keep` mantém o clique da janela,
  para redesenhar a cada opção (como o `keepHandler` de `openModal`). Rolagem suave só sem
  "Reduzir animações". Ajudantes: `panelScrollTo(id, suave)` e `markPanelSection()`.
- Peças (devolvem HTML):
  - `panelSection(título, conteúdo, id?, depois?)`: rótulo em maiúsculas pequenas e um cartão;
    `conteúdo` é HTML ou uma lista; `id` (sem ele, sai do título) serve aos atalhos e ao `start`
    (`#pn-<id>`, título `#pn-<id>-t`); `depois` é o que vem abaixo do cartão (uma `.note`).
  - `panelRow({ title, sub, icon, tone, end, attrs, href, external, danger, subId })`: linha de
    56 px ou mais. Com `attrs` (os `data-*` que a janela ou o `MODAL_ACTIONS` tratam), a linha toda é
    um botão com seta (um `end` em HTML, como um contador, entra antes da seta). Com `href`, é um
    link (`external`: outra aba, com ↗). Com um controle no fim (`end` com `.sw` ou `.btn`), a
    linha é só texto. `icon` são os traços de 24×24; `tone`: `'ok'` ou `'perigo'`; `danger` pinta a
    linha com `--perigo-tx`.
  - `panelToggle({ title, on, attrs, sub, icon })`: linha com o interruptor `.sw` (`role="switch"`,
    nome = título, descrição = linha de apoio). Ex.: `attrs: 'data-sw="hard"'` (`applyFormClick`).
  - `panelSegment({ title, name, options, value, sub })`: escolha de uma entre poucas, embaixo do
    título (`data-set`/`data-v`, `aria-pressed`, `role="group"`).
  - `panelStat(valor, rótulo)` e `panelStats([[valor, rótulo], …])`: números em destaque.
  - Livres: `.pn-bloco` (texto ou cartão antigo dentro do cartão), `.pn-links` com `.pn-link`
    (links pequenos no pé da seção, cor da tinta com o sublinhado no verde) e
    `<details class="pn-det">` com `<summary class="pn-linha pn-toque">` (recolhido).
- `confirmDialog({ title, text, confirm, cancel, danger, icon, onConfirm, onCancel })`: pergunta
  curta (`role="alertdialog"`, descrita pela frase): ícone, título, frase e dois botões. Perigosa:
  confirmar em `.btn.perigo` (`--perigo`), ícone ⚠ e foco inicial em Cancelar; sem perigo, o foco
  começa em confirmar. Confirmar fecha e chama `onConfirm`; Cancelar chama `onCancel` (para voltar
  à janela de antes) ou só fecha; Esc e tocar fora fecham. Botões: `data-cf-ok` e `data-cf-cancel`.
- Cores: só tokens. `--perigo` (fundo do botão, letra `--on-perigo`) e `--perigo-tx` (texto e
  ícone sobre a página) ficam em `css/base.css`. O teste de contraste mede atalhos, rótulo, linha,
  linha perigosa, ícones, links, números e a confirmação em todos os temas.
- Testes: `teste_painel_cabecalho_fixo_atalhos_foco_e_esc` e
  `teste_confirmacao_curta_com_foco_em_cancelar_quando_perigosa` (`testes/teste_janelas.py`); as
  Configurações em `testes/teste_telas.py`. Nos testes, o atalho é `#md [data-panel-go=<id>]`.

Exemplo:

```js
function showExemplo(section) {
  const c = { hard: !!store.get('hard') };
  const draw = (first = false) => openPanel({
    id: 'exemplo', title: 'Exemplo', nav: [['jogo', 'Jogo'], ['dados', 'Dados']],
    back: 'Configurações', onBack: () => showSettings(), start: first ? section : '', keep: !first,
    body: panelSection('Jogo', [
      panelToggle({ title: 'Modo difícil', on: c.hard, attrs: 'data-sw="hard"', sub: 'Letras descobertas entram nos próximos palpites' }),
      panelSegment({ title: 'Tema', name: 'theme', value: 'auto', options: [['auto', 'Automático'], ['dark', 'Escuro']] }),
    ], 'jogo') + panelSection('Dados', [
      panelStats([[12, 'Partidas'], ['83%', 'Vitórias']]),
      panelRow({ title: 'Apagar estatísticas', sub: 'Zera os números', icon: SETTINGS_ICONS.trash, attrs: 'data-exemplo-apagar', danger: true }),
    ], 'dados'),
  });
  draw(true);
  $('#md').onclick = event => {
    const button = event.target.closest('button');
    if (button && 'exemploApagar' in button.dataset) {
      return confirmDialog({ title: 'Apagar as estatísticas?', text: 'Não dá para desfazer.', confirm: 'Apagar', danger: true,
        onConfirm: () => toast('Apagadas'), onCancel: () => showExemplo('dados') });
    }
    if (button && applyFormClick(c, button.dataset)) { store.set('hard', c.hard); draw(); }
  };
}
```

As Configurações (`showSettings`, `js/aparencia.js`) são o exemplo completo: lista única com Jogo,
Visual, Acessibilidade, Conta e dados e Sobre; `showSettings('acesso')`, `('dados')`, `('sobre')` e
`('geral')` rolam até a seção (`SETTINGS_ALIASES`).

### Cabeçalho e linha de cima

- Cabeçalho com três botões: Estatísticas, Apoiar (o coração, quando há como apoiar) e ☰ "Mais
  opções". O ☰ ganha uma bolinha quando há novidade ou aviso não visto (`newsPending`, em
  `js/servicos.js`; a mesma regra marca o item Novidades do menu).
- Menu ☰ (`showMoreMenu`, `js/janelas.js`): Nova partida, Novidades (com o título da última),
  Como jogar; Conquistas (com a próxima), Aparência, Amigos e conta, Configurações; e, se houver
  como apoiar, "Apoiar o Letrada · Ajude a manter o jogo no ar". Sem anúncio no menu nem na gaveta.
- Linha de cima do jogo (`renderModes`, `js/tela.js`): o botão do modo atual (ícone, nome e
  "Modos ⌄"; abre a gaveta Modos de jogo, `showModesSheet`) e o chip de tamanho ("5 letras ⌄"; na
  Palavra do dia, "Nº 16", só para ver). Os dois com 44 px de altura. Uma bolinha no ícone do modo
  avisa que a Palavra do dia de hoje ainda não foi jogada.
- `showMoreMenu` e `showModesSheet` são `function` no topo de `js/janelas.js` (ficam em `window`).

### Computador

- `css/computador.css` (carregado depois de `celular.css` e antes de `acesso.css`): o layout do
  celular não é esticado. De 1024 a 1279 px, duas colunas (tabuleiro e teclado | modos, tamanho,
  dicas e a coluna lateral). De 1280 px em diante, três colunas: à esquerda o botão de modo (linha
  inteira), o chip de tamanho embaixo, as dicas e "Nova partida" alinhada à esquerda; no centro o
  tabuleiro e o teclado; à direita (`.tips`) o resumo da Palavra do dia, o anúncio fixo e o ranking
  de hoje resumido (`js/lateral.js`). Cada parte vai para a área da grade pelo contêiner (`.modes`,
  `.bar`, `.hints`, `.log`, `.wrap`, `.kb`, `.tips`).
- Peças: até 72 px no celular, 78 em tela larga, 92 em tela alta e 104 px a partir de 1280×1000
  (`fitBoard`).
- O ranking resumido pede ao servidor só quando está à vista: um pedido ao abrir, no máximo um a
  cada 10 min (`SIDE_RANK_TTL_MS`) e um ao terminar a Palavra do dia.

### Celular em pé

- `css/celular.css` (até 600 px de largura, em pé) é carregado por último e vence as regras gerais.
  Cabeçalho, abas, placar e linhas de informação mais baixos: a altura vai para o tabuleiro e o
  teclado (em tela alta sem o espaço de anúncio, teclas maiores).
- Camadas (`z-index`) só pelas variáveis de `css/base.css`, de baixo para cima: `--z-base`,
  `--z-avisos`, `--z-janelas`, `--z-toasts`, `--z-alertas`, `--z-efeitos`. Número solto só dentro
  de um componente que já tem a própria camada.
- Nada tampa palpites nem o teclado: a faixa de aviso (`#ann`) flutua logo abaixo do cabeçalho,
  por cima das abas (camada de avisos), sem empurrar o tabuleiro. A faixa da promoção (`#promo`) é
  uma linha só, no fluxo, só antes da primeira partida da abertura; depois vira o selo do desconto
  no coração do topo (`js/promocao.js`). Os avisos rápidos vão para baixo do cabeçalho (no Speedrun
  e na Frase, abaixo do cronômetro ou da frase) (`placeToasts`, no máximo `TOAST_PHONE_MAX` = 2 de cada
  vez) e, com janela aberta, logo acima dela. Os pontos do versus viram um selo "+4" sobre o
  cartão de quem pontuou (`scoreNotice`; no online, a mensagem leva `p`, e a versão antiga do jogo
  ignora e mostra o aviso comum).
- Online: a linha de informações encolhe com reticências e "Sair" e a reação ficam sempre à vista;
  o relógio divide a linha com a barra de tempo. Na Palavra do dia, a linha "5 letras · 6
  tentativas" sai.
- Linha extra entre a barra e o tabuleiro (`#linhaExtra`): só existe com `.modo-corrida` no `.app`
  (hoje, o painel do Speedrun mora nela); fora disso, nenhuma altura.
- Espaço de anúncio abaixo do teclado: em `anuncios.md`.

### Textos (glossário)

- "Modos de jogo" (não "Outros modos") para a gaveta e o botão de modo; "Mais opções" para o ☰;
  "Nova partida".
- "partida" (não "jogo" nem "rodada", fora do versus); "Entrar"/"Sair" (conta e sala); "Palavra do
  dia" com P maiúsculo; "a sessão terminou"; "para" (não "pra"); "Jogar mais no Clássico".
- Avisos rápidos curtos, sem ponto final (ponto só entre duas frases); um aviso igual ao que está na
  tela não se repete (`toast`, em `js/util.js`).
- Sem masculino genérico: "a outra pessoa", "quem joga", "Boas-vindas" (no lugar de "o outro
  jogador", "o jogador", "Bem-vindo").
- Verbetes sem o marcador "De N:" nos sinônimos e sem sinônimos estranhos ou pejorativos.
- Novidades e textos para o jogador nunca citam temas, modos ou palavras secretas.

A janela de apoio e o coração do topo estão em `anuncios.md`; o visual do online na troca de vez,
em `servidor.md` (Salas online).
