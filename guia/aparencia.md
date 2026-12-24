# Telas, temas e aparência

Visual, temas, janelas e telas. Índice geral em `../GUIA.md`.

## Decisões já tomadas

- Visual profissional e calmo. Nada de personagens ou marcas de terceiros.
- Todo tema animado tem versão parada e bonita para "Reduzir animações".
- Tema que nasceu escuro (`dark: true`: Neon, Terminal, Ano Novo) é sempre escuro.
- Animação contínua só com `transform` e `opacity` (o teste de qualidade confere).
- Letras (fontes): o `index.html` pede só Fraunces, Lexend e Inter. Letra usada só por um tema ou estilo
  entra em `LAZY_FONTS` (`js/util.js`) e é pedida com `ensureFonts()` quando o tema ou estilo aparece.
- Efeito de tema pesado tem versão mais leve em celular simples (veja o Dourado).
- Todo tema precisa ter cenário também no celular (o Neon ganhou tubos laterais, chuva e luzes);
  placas e enfeites grandes podem ficar só nas telas largas.
- `light-dark()` só para cores; para números use `--is-dark` (em `css/base.css`).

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
- Conta: com conta, a aba Geral mostra só um cartão (`accountCardHtml`); tudo da conta fica em
  "Sua conta" (`showAccount`), e as telas dela voltam para lá (`showAccountHome`).
- Lista de amigos: nome em cima (inteiro, quebra linha se precisar), situação embaixo e botões ao
  lado; abaixo de 440px os botões descem para baixo do nome.
- No online, a tela fica no tema de quem está na vez; verde e amarelo das letras são sempre os de quem olha.

A janela de apoio e o coração do topo estão em `anuncios.md`; o visual do online na troca de vez,
em `servidor.md` (Salas online).
