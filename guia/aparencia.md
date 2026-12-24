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
  vale. Casas e teclas ficam fora (o tabuleiro se ajusta). Abaixo de 360 px, "Outros modos" vira
  "Mais" (`more-full`/`more-short`, em `js/tela.js`), com o nome acessível inteiro.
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
- Fim de partida, sempre na mesma ordem: resultado e os dois botões no topo (na Palavra do dia,
  Compartilhar é o principal e o outro é "Jogar mais no Clássico"; nos outros modos, Nova partida),
  "Compartilhar como imagem", a sugestão de modo do dia (só na Palavra do dia, `suggestModeHtml`),
  próxima conquista (nunca as secretas), verbete, números, ranking num cartão só e links pequenos
  no pé. Na derrota, "A palavra era X · Ver significado" fica sob o tabuleiro depois de fechar.
  Compartilhar usa `navigator.share` no celular e copia no computador.
- Computador a partir de 1100 px: o fim fica numa coluna ao lado do tabuleiro, que continua à vista.
  Celular deitado: verbete recolhido e números numa linha.
- Como jogar curto, com "Jogar a Palavra do dia" no pé; o resto em "Ver todos os modos e regras".
- Primeira visita: depois do Como jogar, um tour de 3 passos pelos ícones (Estatísticas,
  Configurações, Outros modos), uma vez só (`tourIcones`). É um balão, não janela: sai da frente
  quando uma janela abre e usa a camada `--z-janelas`.
- Ranking com reticências nos nomes compridos; apoio com "Entre com Google" e o ID com "Copiar".
- Conta: com conta, a aba Geral mostra só um cartão (`accountCardHtml`); tudo da conta fica em
  "Sua conta" (`showAccount`), e as telas dela voltam para lá (`showAccountHome`).
- Lista de amigos: nome em cima (inteiro, quebra linha se precisar), situação embaixo e botões ao
  lado; abaixo de 440px os botões descem para baixo do nome.
- No online, a tela fica no tema de quem está na vez; verde e amarelo das letras são sempre os de quem olha.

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
