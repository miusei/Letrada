# Telas, temas e aparência

Visual, temas, janelas e telas. Índice geral em `../GUIA.md`.

## Decisões já tomadas

- Visual profissional e calmo. Nada de personagens ou marcas de terceiros.
- Todo tema animado tem versão parada e bonita para "Reduzir animações".
- Tema que nasceu escuro (`dark: true`: Neon, Terminal, Ano Novo, Megacidade, Distopia, Resistência) é sempre escuro.
- Animação contínua só com `transform` e `opacity` (o teste de qualidade confere).
- Sons ao digitar (`soundOn`, `store` `sound`, Aparência → Sons) vêm **ligados** por padrão; são gerados pelo próprio jogo (Web Audio) e só tocam depois de um toque ou tecla, como o navegador exige.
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

- Todo tema tem casas próprias, não só outra cor de fundo (pedido do Raphael). As de data ficam no fim de cada
  `css/temas/<id>.css`: lantejoula (Carnaval), ovo (Páscoa), pétala (Mães), envelope (Namorados), bandeirinha
  (Junina), pipa (Pais), fita no canto (Independência), bloco de montar (Crianças), bola de Natal (Natal 2027) e globo
  de espelhos (Ano Novo 2028); Dourado é placa de ouro e Realeza é brasão. Só forma, borda e desenho parado por cima:
  a cor de certa, em outra posição e ausente continua vindo de `--ok`, `--mid` e `--no`, e a letra não encosta no enfeite.
- Cada festa é única por inteiro (pedido do Raphael): além das casas, teclas próprias (no fim do CSS dela), carimbo com
  palavra e frases dela, comemoração no lugar do confete (`celebrate`: presentes no Natal, serpentinas e máscaras no
  Carnaval, pintinhos na Páscoa, pipoca na Junina...) e um desenho no pé da tela, que no celular fica embaixo do teclado
  (`.festa-pe`). O que é comum mora em `js/temas/festa.js` e `css/temas/festa.css`, baixados junto (`loadThemeFx`, para
  todo tema com `event`): `THEME_FX.festa.create({ win, word, lines })`, com os movimentos em `FESTA_MOVES`. Festa nova:
  desenhos, palavra, casas e teclas que nenhuma outra tenha; o teste "cada festa é única" confere. Os arquivos de tema
  dividem o mesmo escopo: nome de constante não pode repetir entre eles. Festas não têm som próprio (ele dispensou).
- Temas: Aparência mostra só o tema atual; a lista fica na janela `showThemes()` (cresce sem
  pesar Aparência). Temas de apoiador (`badge: 'Apoiador'`, como o Dourado) aparecem trancados
  para quem não tem: dá para ver a prévia, e tocar explica e leva ao apoio (`showSupporterLook`).
- Tema liberado por insígnia: aviso uma vez só ("O tema X foi liberado", onde fica e "Usar
  agora"), junto do aviso da insígnia ou numa janela própria, nunca no meio da partida
  (`noteUnlockedLooks` em `js/avisos.js`, lista em `looksAvisados`). Aparelho novo só anota.
- Temas secretos (`secret`, `hidden`, `exclusive` em `SKINS`): liberados por uma palavra secreta digitada
  como palpite (`SECRETS` em `js/jogo.js` chama `unlockSecretLook`, em `js/efeitos.js`), guardados em
  `secrets.unlocked`. Digitar a palavra liga o tema na hora (na primeira vez e nas seguintes), com a
  troca em círculo e o aviso "Tema X ativado" com "Desfazer"; numa festa, vale como escolha da pessoa
  (`chooseLook`) e vence o tema da data. "Desfazer" devolve o que estava guardado antes
  (`saveLookChoice`/`restoreLookChoice`); a partida não muda. Antes de liberar, em Temas
  cada um é só um cartão "???", sem nome, cor nem pista, que leva às conquistas secretas; a conquista de cada um (grupo
  Secretas, em `js/conquistas.js`) fica como ??? com o enigma (veja "Enigmas das secretas" em `jogo.md`); depois, o tema
  aparece no grupo Secretos e a conquista ganha o nome. As palavras não entram no guia, nas Novidades nem
  em textos para o jogador.
- Cassino (secreto, sempre escuro; `js/temas/cassino.js` e `css/temas/cassino.css`, prefixo `cs-`): salão de Las Vegas
  renderizado em 3D para o jogo (`img/temas/cassino-larga.webp` e `-alta.webp`, conforme a tela; os arquivos da cena
  não ficam no repositório). Por cima da imagem, só luz (`csScene`): lâmpadas cintilando em dois turnos, nas posições
  em % da própria imagem (`CS_SCENES`), máquinas que jogam sozinhas, letreiros acendendo e a roleta da mesa girando (`csLive`: cada peça é
  deitada sobre a imagem por uma `matrix3d` calculada dos cantos em `CS_SCENES`), holofotes, poeira dourada e a faixa de recados nas
  telas largas. Casas como janelas de rolo (a letra digitada fica no marfim), sons próprios (`CS_SOUNDS`), eventos por
  palavra (`CS_EVENTS`; a roleta de 26 letras também é 3D), fichas caindo na vitória e luzes que caem na derrota.
  - Quase sem vantagem para quem tem o tema (regra do Raphael, vale para qualquer tema): pedir uma dica cobra a
    tentativa e pergunta (`csTakeHint`, por `hint` em `THEME_FX`) se a pessoa quer só a dica ou tentar um prêmio junto
    (Revelar no caça-níquel, Eliminar na roleta, em vermelho, preto ou verde). A dica é sempre dela; não ganhou, fica só
    com a dica (pedido do Raphael). Por isso os prêmios são raros ou pequenos: somam na média ~10% ao valor da dica no
    caça-níquel, 7% em vermelho ou preto e 10% no verde (`CS_VALUE` e `CS_BONUS`, em bits de respostas cortadas). Como
    num cassino de verdade, algum prêmio sai em cerca de 1 a cada 3 giros e o grande (777) é raríssimo (~1,6%). O
    teste "prêmio pequeno na média" confere: mexeu em prêmio ou na fita, rode.
  - Apostar a dica (pedido do Raphael): se o giro do caça-níquel ou da roleta não paga na rodada 1, a pessoa pode
    **Ficar com a dica** (`data-cs-ficar-dica`, entrega a dica garantida) ou **Apostar a dica** (`data-cs-aposta`,
    `play(true)`) por mais um giro, tudo ou nada. Na aposta vale só o resultado (`csOutcome({allin:true})` usa
    `CS_PRIZES[i].aposta`): ganhou, leva um prêmio maior e **não** recebe a dica base à parte; perdeu, fica sem nada.
    `csSettle` sabe por `spin.allin`. É risco de verdade, sem vantagem: rende na média ~75% do valor da dica
    (teste "aposta da dica é justa"). `CS_PRIZES` traz, por combinação, `gives` (rodada 1) e `aposta` (tudo ou nada);
    `csOddsHtml`/`csWheelRulesHtml` recebem o modo (`fun`/`normal`/`aposta`) e mostram a tabela certa.
  - Nada aparece antes do resultado: o sorteio só acontece quando a pessoa joga, e `csSettle` é o único que entrega.
  - O prêmio se distingue da dica normal: `game.premios` marca letra e posição, a tecla e a casa ganham `.premio-p`, e o
    detalhe diz "🎰 Prêmio". Quem ganhou vê uma linha só sob o tabuleiro (`prizeNoteHtml`), que abre as pistas ao tocar. Ao fechar o jogo,
    `csCelebrate` faz a entrega no teclado: bolinha quicando (roleta), fichas voando (caça-níquel), casa rodando letras.
    O prêmio grande (777 ou verde) chama ainda a festa de tela cheia `csJackpot` (raios, "JACKPOT!" e fonte de
    moedas; parada, só um selo), em vez da chuva simples dos prêmios pequenos.
  - Só há prêmio jogando sozinho (`csCanSpin`: fora Palavra do dia, torneio, online, coop, versus, Speedrun e
    várias palavras). Em qualquer modo, o botão do alto (`csLobbyButton`) abre os jogos só por diversão (`csOpenFun`),
    com o aviso "Não muda nada na sua partida": não tocam na partida, nas estatísticas nem no placar.
  - A experiência é de cassino, sem dinheiro nem nada parecido: só letras e tentativas, sem moeda, saldo ou compra.
  - Justo e aleatório (pedido do Raphael): `csRandomInt` usa `crypto.getRandomValues` sem viés; cada rolo para sozinho
    numa das 12 casas de `CS_STRIP`, a mesma fita que se vê girando, e o prêmio é o que cair; a tabela (`CS_ODDS`) é
    contada nas combinações da fita (12³), não escrita à mão. Mudou a fita, a tabela muda sozinha. Nada de "quase ganhou"
    forjado nem de chance que muda conforme a pessoa joga.
  - O resultado é guardado em `game.giro` antes de girar: recarregar ou fechar não perde nem repete.
  - Nunca vender giro, dar giro a quem paga nem dar giro a mais por anúncio: seria vantagem de quem tem o tema, e prêmio
    sorteado pago é caixa de recompensa, proibida para menores pela Lei 15.211/2025. O anúncio com recompensa das dicas
    (`anuncios.md`), quando ligar, vale igual em todos os temas, antes da escolha.
  - Fluidez: `csEaseOff` mede os quadros e, em aparelho que não acompanha, põe `.leve` (menos efeitos).
- Megacidade (secreto, sempre escuro): noite cyberpunk numa cidade sem fim, com excesso de luz e magenta, ciano e
  amarelo brigando. Céu sem vazio: névoa colorida (magenta e ciano) parada, com megatorres ao fundo e a lua atrás da
  névoa. Duas camadas de prédios em SVG com
  janelas acesas (geradas com números fixos: a cidade é sempre a mesma), tubos de néon nas quinas, faixas acesas,
  placas no alto e, nos do fundo, cabos pendurados com lanternas (`megaNeon`, com um sorteio próprio que não mexe no
  desenho dos prédios); chão molhado no pé da tela (`.mc-rua`: os prédios da frente de novo, de ponta-cabeça e com
  desfoque parado, e faixas do néon refletido, mais fortes na chuva) e névoa baixa colorida. Um trem elevado com janelas
  acesas e rastro de luz que passa entre elas sobre um trilho de vez em quando (a cada 25 a 45 s, para
  um lado ou para o outro; no celular, menor e no vão entre o tabuleiro e os botões), carros voadores,
  letreiros que falham devagar (o vertical é o do hotel cápsula) e, nas três colunas, o painel de
  anúncio e a faixa de notícias no pé.
  Telão da Vértice (megacorporação inventada, nome e logo próprios: um V de duas lâminas com um losango) no alto de
  uma torre, com quatro anúncios de humor distópico numa fita que sobe devagar (uma animação só), e letreiros pequenos
  em português de vários tamanhos (aluguel de cápsula, água de chuva filtrada, conserto de braço biônico, memórias
  usadas, crédito social, oxigênio 24h, seguro contra robôs). Ficam no espaço livre ao lado do tabuleiro, nunca por
  cima do jogo: `megaRoom` (em `js/temas/megacidade.js`) só lê onde estão o tabuleiro e as colunas e põe a posição em
  variáveis `--mc-*` na camada (refaz com a tela ou o tabuleiro mudando). O telão vai do lado direito (ou na margem de
  fora, se for maior) e os letreiros do esquerdo, abaixo da lua; os que não cabem na altura saem. No celular com
  faixas dos lados, o telão fica de pé e estreito (letras em pé, uma palavra por anúncio), os letreiros curtos em pé
  e o hotel cápsula na faixa da esquerda; sem faixas (tabuleiro de lado a lado), o telão deita na parte vazia da
  linha de cima do tabuleiro (a do "6 tentativas") e os letreiros pequenos saem.
  O jogo vira um visor: casas e teclas com borda de néon ciano e dois cantos chanfrados (`clip-path`; a borda que o
  corte come volta como uma linha diagonal no fundo), brilho por dentro, letra digitada com brilho e uma leve
  separação de cores (magenta e ciano) só de enfeite, moldura com cantoneiras magenta em volta do tabuleiro e do
  teclado e linhas de varredura paradas por cima das casas. Nada do jogo muda de lugar nem de tamanho. As casas de
  estado continuam com `--ok`, `--mid` e `--no` (e as cores do alto contraste), com a borda um tom mais claro. O tempo alterna (`data-clima` na camada): chuva inclinada na
  frente (duas folhas de gotas que descem inteiras, uma animação por folha) ou tempo seco, com fiapos
  de vapor subindo dos bueiros e das saídas dos prédios (no celular, só os das bordas, que ficam à
  vista); cada fase dura de 90 a 120 s, a troca leva uns 5 s (a chuva rareia e o vapor surge) e a
  partida abre numa fase sorteada. Acabada a troca, a fase que saiu fica fora da tela (`sem-chuva` ou
  `sem-vapor`). Fases e trem usam temporizadores que param com a aba escondida (`megaTimers`), e a camada
  inteira pausa (`.pausado`, com `!important` para vencer as animações declaradas depois). Ao errar, a linha perde o sinal (deslocada, com as cores
  separadas); ao acertar, uma faixa de luz varre o tabuleiro e o carimbo vira "Acesso liberado".
  Eventos por palavra na Megacidade: certas palavras digitadas no começo da linha mudam o cenário por
  3 a 6 s (`words` em `THEME_FX`, `themeWord` em `js/aparencia.js`; a lista fica só no código). Letreiros pequenos e telão
  entram nos eventos (cor da lua, invasão, faíscas; param na câmera lenta). São só
  efeitos de cenário, sem pessoas, falas ou marcas; não gastam tentativa, não contam como segredo nem
  conquista, e o mesmo evento só se repete depois de 10 s. Com "Reduzir animações", só cor, luz e
  peças paradas.
  No fim da partida (vitória ou derrota), uma vez só, um foguete sobe atrás dos prédios até a lua (nas telas sem lua, ela aparece discreta num vão em volta da janela do fim durante o voo), com som se os sons estiverem ligados; parado, só aparece perto da lua com um traço de luz.
  Parada: tempo seco, sem chuva nem vapor, a cidade acesa, o trem parado sobre o trilho, o telão no primeiro
  anúncio e os letreiros, o chão molhado e o visor no lugar, sem nada trocando com o tempo.
- Distopia (secreto, sempre escuro): concreto aparente com furos de forma e ferrugem, faixas de alerta,
  a luz de uma sirene distante pulsando e varrendo a parede, poeira, câmera de vigilância que vira
  devagar, linhas de varredura e ruído leve; nas três colunas, o monitor da câmera (hora de Brasília e
  REC) e placas oficiais, com a placa "Cidadão #ID" (a conta de quem joga). Peças e teclas de painel
  (raio pequeno); carimbos de tinta gasta: NEGADO no palpite recusado, APROVADO na vitória (com o nº
  da inspeção e o veredito pelo número de tentativas) e REPROVADO na derrota. Parada: tudo no lugar,
  sem poeira e sem varredura.
- Vigilância da Distopia (`js/temas/distopia.js`, só com a Distopia na tela, jogando sozinho num
  tabuleiro; nada no online, no coop, no versus nem na variante). Usa as aberturas de `VOWEL_OPENERS`
  (`js/conquistas.js`), a mesma lista do Abre-alas, e nenhum texto fala de conquista.
  - Nada do jogo sai do lugar com a escada. O cenário fica atrás; o que precisa aparecer na frente (`.ds-hud`) é preso em posição absoluta: câmeras e faixa do alto-falante no cabeçalho, holofote sobre o tabuleiro abaixo de 1280 px e, nessas telas, uma tarja acima do tabuleiro no lugar do monitor, das placas e da pista.
  - Escada (`moment('palpite')`): palpites seguidos com uma abertura sobem um degrau (classes `nv1`…`nv6`
    na camada): 1 câmera mira o tabuleiro, REC mais rápido, monitor "PADRÃO SUSPEITO"; 2 faixa do
    alto-falante no alto (no celular, no pé) e a placa "sob observação"; 3 segunda câmera e etiqueta
    "RASTREADA" nas vogais (`:root[data-ds-rastreio]`, `::before`; no celular, só o sinal ◉), com as cores
    de estado e as teclas funcionando; 4 holofote atrás do tabuleiro e "ROSTO RECONHECIDO" com o ID;
    5 faixas piscando devagar, sirene vermelha, "ÚLTIMO AVISO" e um alarme curto (`playSound('alarme')`);
    6 Operação Vogal: luzes apagadas, só o holofote. Errar o 6º: carimbo DETIDO e a ficha vai a inimigo, com
    interrogatório no fim; acertar: carimbo "Fugiu da vigilância", câmeras sem sinal e status FORAGIDO.
    Palavra fora da lista: o cenário desce um degrau a cada 1,4 s. Nas telas sem o monitor (abaixo de
    1280 px), cada degrau vira um carimbo pequeno sobre a próxima linha. Partida nova ou retomada volta ao
    degrau dela (a camada observa o `#board`).
  - Ficha do cidadão (`store` `cidadao`: `n`, `foragido`, `mentiroso`, `interrog`, `pendente`, `resist`; só
    no aparelho, fora do "Guardar progresso" e da nuvem): cada partida aberta com uma abertura conta, com o
    carimbo "Infração registrada · Abertura vocálica"; status na placa: advertido (1), sob observação (3),
    suspeito (5), inimigo do vocabulário (10); FORAGIDO vence os outros.
  - Interrogatório (`beforeEnd`): no fim, antes do resultado, quando a ficha está em suspeito ou inimigo e
    a pessoa vence abrindo com a tática, ou depois do DETIDO; uma vez por etapa. Cartão do recado
    (`openModal(..., 'recado')`, foco na 1ª resposta, descrito pela pergunta), cena com a luz balançando e
    três respostas, cada uma com carimbo e fala (lidos pelo `#sr`) e guardada em `interrog`. Fechar sem
    responder segue para o resultado e deixa pendente para o próximo fim; outra janela aberta ou partida
    nova também adiam. Quem fugiu não é interrogado.
  - Resistência (depois da resposta rebelde): uma etapa por partida acabada (`rs1`…`rs5`): pichação, outra
    pichação e a câmera falhando, câmera quebrada com faísca e monitor sem sinal, placa oficial riscada e,
    por fim, a pichação com a pista da palavra secreta da variante.
  - Parada: os mesmos textos e carimbos, sem movimento (holofote parado sobre o tabuleiro, faixa parada no
    meio, sem faísca).
- Resistência (secreto, sempre escuro, variante da Distopia): `js/temas/resistencia.js` carrega o cenário
  da Distopia (`loadThemeFx('distopia')`) e liga a variante: o mesmo concreto com as etapas da Resistência
  todas à vista, cores de revolta (`css/extras.css` e `css/temas/resistencia.css`), cartazes nas telas largas,
  placa "LIVRE" e carimbos CENSURADO (recusado), LIBERTO (vitória) e ADIADO (derrota). Sem vigilância.
- Os dois são diferentes do Neon (tubos rosa e ciano) e do Terminal (fósforo verde). Sem personagens,
  marcas, nomes de terceiros nem escrita estrangeira de enfeite.
- Ganchos do tema (`THEME_FX.<id>`, em `js/aparencia.js`), opcionais e só com o cenário dele na tela
  (`shownThemeFx`): `sound(tipo, kit)` (sons próprios: tecla, apagar, enviar, erro e acerto; `false`
  usa o som comum), `moment(nome)` (`'erro'`, `'palpite'` (palpite revelado), `'vitoria'`, `'derrota'`,
  chamados por `themeMoment` em `js/jogo.js`), `stamp(tentativas, linhas)` (carimbo próprio da vitória em
  `showStamp`) e `beforeEnd(next)` (`themeBeforeEnd`: mostra algo antes do resultado e devolve true, chamando
  `next()` depois; só a Distopia usa). Megacidade e Distopia usam os três primeiros (a Megacidade tem também `words`, os eventos por palavra, via `themeWord`); os sons respeitam o interruptor de sons e só tocam com o tema na tela. O som
  de apagar (`'erase'`) só existe nos temas que têm som próprio.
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

- Aviso com botão: `toast(mensagem, duração, { label, run })`. Um por vez, lido pelo leitor de tela
  (`#sr`), não rouba o foco e não some com o ponteiro ou o foco nele; use uns 6 s.
- Janelas: "voltar" é sempre o link no alto (o `back` do `openPanel`; nas antigas, `backButton`);
  botões embaixo são ações. O rótulo do voltar é o nome da janela de destino ("‹ Configurações",
  "‹ Amigos e conta", "‹ Modos de jogo").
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
- Conta: tudo da conta mora em "Amigos e conta" (`showAccount`, `js/torneios.js`): perfil, apelido,
  insígnias, "Mostrar quando estou online", Notificações (leva a `showSettings('notificacoes')`),
  ranking, Painel da equipe, sair e apagar. Nas Configurações, a seção Conta tem uma linha só:
  "Amigos e conta ›" (com o nome, o ID e a bolinha dos pedidos) ou, sem conta, "Entrar com Google",
  que abre Amigos e conta com o convite. As telas da conta voltam para lá (`showAccountHome`).
- Lista de amigos: nome em cima (inteiro, quebra linha se precisar), situação embaixo e botões ao
  lado; sem espaço, os botões descem para baixo do nome (`.pn-pessoa`).
- No online, a tela fica no tema de quem está na vez; verde e amarelo das letras são sempre os de quem olha.

### Painéis (janelas secundárias) e confirmação curta

Todas as janelas secundárias (Configurações, Estatísticas e Conquistas, Ranking, Amigos e conta,
Apoie, Aparência, Temas, Torneios, Speedrun, Como jogar, Sugestão ou erro, Lembrete, Guardar
progresso…) seguem o padrão da gaveta de modos e do menu ☰. A base fica em `js/paineis.js` e
`css/paineis.css` (no pacote, logo depois de `janelas.js` e antes de `celular.css`). Tudo abre por
`openModal`: foco preso, Esc fecha e o foco volta a quem abriu. Textos que vêm do jogador passam por
`escapeHtml()` antes de entrar nas peças. Não crie estilo de painel paralelo: se faltar uma peça,
ela entra na base, de forma genérica.

Mesma aparência em tudo (painel, confirmação, recado, gaveta, menu ☰ e fim de partida): título em
Fraunces, fechar de 40 px com fundo `--surf` e raio `--r-md` (44 de toque; `.pn-x` e `.md > .x`),
cartões com raio `--r-lg` e borda `--line`, botões do sistema único (`.btn`, `.btn.pri`,
`.btn.perigo`) e espaços `--s*`.

- `openPanel({ title, body, nav, head, foot, back, onBack, wide, id, start, keep })`: no celular,
  gaveta que sobe de baixo, quase até o alto (`openModal(html, keep, 'painel')`, que também liga
  `ov-gaveta`); no computador, centrada, com altura fixa (até 720 px; `.ov-painel .md:has(.pn)`
  vence a regra mais baixa das janelas com abas, `.md:has(.stabs[role="tablist"])`) e 560 px de
  largura (`wide`: 680). Só o corpo (`.pn-corpo`) rola. O cabeçalho é fixo, de cima para baixo:
  - alça (celular) e, com `back`, o "‹ Voltar" (`onBack` decide para onde);
  - título e fechar;
  - `nav`: fila de atalhos `[[id, rótulo], …]`. Rola até a seção, leva o foco ao título dela e
    marca a seção à vista (`aria-current`). A seção pedida por um atalho fica marcada mesmo se não
    chega ao alto (as últimas), até a pessoa rolar por conta própria; aí volta a valer a seção do
    alto (`panelWanted`, `panelWantedTop`);
  - `head`: HTML fixo (`.pn-cabeca`), à vista enquanto o corpo rola. Serve a três usos:
    abas com `panelTabs` (Estatísticas, Torneios), filtros com `.seg.pn-seg` (o período e
    Todos/Amigos do Ranking) e cartões (o perfil de Amigos e conta, a prévia de Aparência e Temas).
    Com abas, `linkPanelTabs` liga cada aba (`aria-controls`) ao painel delas e o painel à aba
    marcada (`aria-labelledby`): o `[role="tabpanel"]` que o corpo já tiver (Torneios, `#tourBody`,
    que se desenha quando o servidor responde) ou, sem ele, o próprio corpo (Estatísticas). As
    abas encostam no pé do cabeçalho e a linha delas faz a separação;
  - `foot`: pé fixo (`.pn-pe`) com o botão principal de um formulário (Jogar, Pronto, Enviar),
    sempre à vista.

  `id` dá nome ao painel (`data-painel`): o redesenho do mesmo painel mantém a rolagem; `start`
  abre rolando até uma seção (sem animação); `keep` mantém o clique da janela, para redesenhar a
  cada opção (como o `keepHandler` de `openModal`). Rolagem suave só sem "Reduzir animações".
  Ajudantes: `panelScrollTo(id, suave)` e `markPanelSection()`.
- Peças (devolvem HTML):
  - `panelSection(título, conteúdo, id?, depois?)`: rótulo em maiúsculas pequenas e um cartão;
    `conteúdo` é HTML ou uma lista; `id` (sem ele, sai do título) serve aos atalhos e ao `start`
    (`#pn-<id>`, título `#pn-<id>-t`); `depois` é o que vem abaixo do cartão (uma `.note`).
  - `panelRow({ title, sub, icon, emoji, tone, end, attrs, href, external, danger, subId, extra, cls })`:
    linha de 56 px ou mais. Com `attrs` (os `data-*` que a janela ou o `MODAL_ACTIONS` tratam), a
    linha toda é um botão com seta (um `end` em HTML, como um contador, entra antes da seta; botão
    de ligar e desligar, com `aria-pressed` em `attrs`, fica sem seta). Com `href`, é um link
    (`external`: outra aba, com ↗ e `noopener noreferrer`). Com um controle no fim (`end` com
    `.sw` ou `.btn`), a linha é só texto. `icon` são os traços de 24×24; `emoji` troca o ícone por
    um emoji num quadrado maior (conquistas, insígnias); `tone`: `'ok'` ou `'perigo'`; `danger`
    pinta a linha com `--perigo-tx`; `extra` entra embaixo da linha de apoio (uma barra de
    progresso); `cls` acrescenta classes (`pn-mudo`: ainda não alcançada, só o ícone apaga).
  - `panelToggle({ title, on, attrs, sub, icon })`: linha com o interruptor `.sw` (`role="switch"`,
    nome = título, descrição = linha de apoio). Ex.: `attrs: 'data-sw="hard"'` (`applyFormClick`).
  - `panelSegment({ title, name, options, value, sub })`: escolha de uma entre poucas, embaixo do
    título (`data-set`/`data-v`, `aria-pressed`, `role="group"`).
  - `panelStat(valor, rótulo)` e `panelStats([[valor, rótulo], …])`: números em destaque (quatro
    cabem numa linha em 360 px).
  - `panelTabs([[id, rótulo], …], marcada, atributo, nome?)`: abas para o `head` (`role="tablist"`,
    `.stabs.pn-abas`); os ids, o Tab só na marcada e as setas ←/→ vêm de `openModal`
    (`enhanceModalTabs`). Quem abre o painel trata o clique (o `atributo`, como `data-stats-tab`
    ou `data-ttab`, leva o id) e redesenha.
  - `panelProgress(valor, meta, nome)`: barra fina (`role="progressbar"`, com valor e nome).
  - `panelAvatar(nome, minha?)`: bolinha com a inicial (enfeite, `aria-hidden`; a da pessoa no verde).
  - Livres: `.pn-bloco` (texto, campo ou cartão antigo dentro do cartão), `.pn-texto` (texto
    corrido com `h4`, como no Como jogar), `.pn-valor` (valor no fim da linha, em números
    alinhados), `.pn-links` com `.pn-link` (links pequenos no pé da seção), `<details class="pn-det">`
    com `<summary class="pn-linha pn-toque">` (recolhido), `.pn-perfil` (cartão do perfil),
    `.pn-lista` com `.pn-linha.pn-pessoa` (pessoas: o nome nunca fica espremido; sem espaço, os
    botões descem), `.pn-campo` (rótulo, entrada e botão, com `.pn-erro` e o contador `.pn-contador`),
    `.pn-busca` (busca no `head`: rótulo, campo e o número de resultados), `.pn-vazio` (estado vazio
    de uma tela: ícone, `h3`, frase e o botão principal), `.pn-ib` (botão só com
    ícone no fim da linha, 40 px e 44 de toque), `.pn-grade` (grade de cartões solta, sem o cartão
    em volta), `.pn-intro` (texto de abertura do corpo) e `.pn-acoes` (fila de botões no fim).
- `confirmDialog({ title, text, confirm, cancel, danger, icon, extra, onConfirm, onCancel })`:
  pergunta curta (`role="alertdialog"`, descrita pela frase): ícone, título, frase, `extra` (HTML
  entre a frase e os botões: um resumo, a caixa "Não perguntar de novo") e dois botões, do mesmo
  tamanho lado a lado; sem caber, um embaixo do outro. Perigosa: confirmar em `.btn.perigo`
  (`--perigo`), ícone ⚠ e foco inicial em Cancelar; sem perigo, o foco começa em confirmar.
  Confirmar fecha e chama `onConfirm(janela)` (a janela fechada ainda está no documento, para ler o
  que havia em `extra`); Cancelar chama `onCancel` (para voltar à janela de antes) ou só fecha; Esc
  e tocar fora fecham. Botões: `data-cf-ok` e `data-cf-cancel`. Todas as perguntas do jogo usam a
  confirmação curta: Abandonar, Sair da partida, Usar a dica, Zerar recordes, Recomeçar a corrida,
  Encerrar o torneio, Sair da chave, Importar progresso, Qual progresso manter, Remover amigo,
  Apagar a conta, Denunciar apelido e as outras.
- `messageDialog({ title, text, body, icon, button, attrs, more })`: recado curto no mesmo cartão
  (jeito `'recado'`, que herda `'confirmar'`; `role="dialog"`, não alertdialog): ícone, título,
  frase, conteúdo livre e o botão principal, com o foco, que fecha (`attrs`, padrão `data-close`;
  `more` é outro botão antes dele). Comemorações e avisos de uma tela só: Tema novo, Um recado,
  Mensagem enviada, apelido trocado, a outra pessoa saiu da sala. Ícones em `DIALOG_ICONS` (check,
  bulb, palette, login, swap) e `PANEL_ICONS.warning`.
- Cores: só tokens. `--perigo` (fundo do botão, letra `--on-perigo`) e `--perigo-tx` (texto e
  ícone sobre a página) ficam em `css/base.css`. O teste de contraste mede atalhos, rótulo, linha,
  linha perigosa, ícones, links, números, abas, pé, valor, texto corrido, conquistas, insígnias,
  ranking, perfil, campo, Pix, a confirmação e o recado em todos os temas.
- Testes: `teste_painel_cabecalho_fixo_atalhos_foco_e_esc`,
  `teste_confirmacao_curta_com_foco_em_cancelar_quando_perigosa`,
  `teste_todas_as_perguntas_usam_a_confirmacao_curta`, `teste_janelas_secundarias_no_padrao_de_painel`,
  `teste_comemoracoes_no_cartao_da_base` e
  `teste_estatisticas_em_painel_com_abas_e_conquistas_no_desenho` (`testes/teste_janelas.py`); as
  Configurações em `testes/teste_telas.py`; Amigos e conta, Ranking e cartão em
  `testes/teste_servidor.py`. Nos testes, o atalho é `#md [data-panel-go=<id>]`.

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

// com abas no cabeçalho: o corpo vira o painel da aba marcada
function showExemploAbas(tab = 'a') {
  openPanel({ id: `abas-${tab}`, title: 'Exemplo', head: panelTabs([['a', 'Uma'], ['b', 'Outra']], tab, 'data-ex-tab'),
    body: panelSection('Conteúdo', panelRow({ title: tab === 'a' ? 'Uma' : 'Outra' })) });
  $('#md').onclick = event => { const t = event.target.closest('[data-ex-tab]'); if (t) showExemploAbas(t.dataset.exTab); };
}
```

As Configurações (`showSettings`, `js/aparencia.js`) são o exemplo completo: lista única com Jogo,
Notificações, Visual, Acessibilidade, Conta (a linha "Amigos e conta"), Dados (Guardar progresso e
Apagar estatísticas) e Sobre; `showSettings('acesso')`, `('notificacoes')`, `('conta')`, `('dados')`,
`('sobre')` e os nomes antigos `('geral')` e `('amigos')` rolam até a seção (`SETTINGS_ALIASES`).

#### Cada janela no padrão

- Estatísticas (`showStats`, `js/janelas.js`): abas Números, Coleção (N) e Conquistas no `head`.
  Números: modo, os quatro números, acertos por tentativa e a linha do Ranking. Coleção: as palavras
  da Palavra do dia; tocar abre a palavra num painel (`showCollectionWord`, "‹ Coleção" volta).
- Conquistas (aba de Estatísticas; o ☰ → Conquistas abre nela): resumo no topo (conquistadas de N
  e níveis), "Quase lá" (até 3, as mais perto do próximo nível, com barra; `nearAchievements`, a
  mesma regra da "Próxima conquista"), "Conquistadas" (com o nível, também para o leitor de tela) e
  "Ainda não". Cada conquista aparece uma vez; as secretas ficam como ???; a oculta não aparece.
- Ranking (`showRanking`, `js/avisos.js`): período (Hoje, Semana, Mês, Sequências) e, com conta,
  Todos ou Amigos no `head`; tocar num nome abre o cartão do jogador (`showPlayerCard`, "‹ Ranking"
  volta). Sem amigos, o vazio manda para "Amigos e conta".
- Amigos e conta (`showAccount(seção)`, `js/torneios.js`): perfil com o ID e "Copiar ID" no `head`;
  "Pedidos para você (N)" sempre no topo; "Seus amigos (N)" com uma prévia de até 5 (online, depois
  os vistos há pouco, depois por nome: `sortFriends`) e "Ver todos os amigos (N) ›" só com mais de 5
  (com 5 ou menos e pedidos enviados, a linha "Pedidos enviados (N) ›"); "Adicionar amigo" (Enter
  adiciona; com 40 ou mais, "N de 50 amigos" embaixo do campo; com 50, a mensagem do limite sem
  perguntar ao servidor); no fim, a conta (apelido, insígnias, online, Notificações, ranking, painel
  da equipe, sair e apagar). Sem conta: estado vazio (`.pn-vazio`) com "Entrar com Google", o motivo
  (ranking, amigos, progresso em qualquer aparelho), "É opcional" e "Ver o ranking"; o ☰, as
  Configurações, o aviso do ranking e os torneios abrem esse mesmo painel. O "Ver pedidos"/"Ver
  amigos" do aviso de amizade abre Amigos e conta na seção (`data-friends="pedidos"`).
- Em todas as linhas de pessoa (amigos, pedidos), o **nome é um botão** (`data-fcard`, `.rk-name`) que abre o cartão do jogador (`showPlayerCard(código, voltar, { byCode: true })`), com "‹ Seus amigos" ou "‹ Amigos e conta" para voltar.
- Seus amigos (`showFriendsList`, `js/avisos.js`; `showFriends()` abre esta tela): "‹ Amigos e
  conta"; a lista toda na mesma ordem, cada um com Jogar e remover (com confirmação, que volta para
  a tela de onde veio); com mais de 10, a busca no `head` (`.pn-busca`: rótulo, campo e o número de
  resultados em `role="status"`; filtra na hora pelo apelido ou #ID, sem acento, sem servidor; Esc
  limpa); embaixo, "Pedidos enviados (N)" num `<details>` recolhido, com Cancelar. Os dados vêm de
  uma chamada só (`meus_amigos`), guardada em `accountFriends` enquanto a janela está aberta: ir e
  voltar entre as duas telas (`backToAccount`, que devolve o foco a "Ver todos") não pergunta de
  novo; aceitar, recusar, cancelar, remover e adicionar pedem a lista nova.
- Aparência e Temas (`showAppearance`, `showThemes`, `js/aparencia.js`): a prévia fica no `head`;
  temas em grade (`.pn-grade`); tema de apoiador trancado em `showSupporterLook`.
- Torneios (`showTournaments`, `js/torneios.js`): abas Oficiais, Entre amigos e Neste aparelho no
  `head` ("‹ Modos de jogo" volta); classificação e chave em painéis com "‹ Torneios".
- Speedrun (`showRaceSetup`, `showRaceRecords`), Personalizar (`showSoloRules`), Lembrete
  (`showReminder`), Sugestão ou erro (`showFeedback`, com as Respostas) e Guardar progresso
  (`showBackup`): painéis com o botão principal no `foot`. Como jogar (`showHelp`): curto, com
  "Jogar a Palavra do dia" no pé; o completo tem atalhos e o texto em `.pn-texto`.

### Cabeçalho e linha de cima

- Cabeçalho com três botões: Estatísticas, Apoiar (o coração, quando há como apoiar) e ☰ "Mais
  opções". O ☰ ganha uma bolinha quando há novidade ou aviso não visto (`newsPending`, em
  `js/servicos.js`; a mesma regra marca o item Novidades do menu).
- Menu ☰ (`showMoreMenu`, `js/janelas.js`): Nova partida, Novidades (com o título da última),
  Como jogar, "Fale com a gente" (com o servidor; abre Sugestão ou erro, com as respostas) e, com
  bolinha, quando há resposta não lida (`unreadReplies`, `js/servicos.js`; lidas em `fbLidas`);
  Conquistas (com a próxima), Aparência, Amigos e conta, Configurações; e, se houver como apoiar,
  "Apoiar o Letrada · Sem anúncios para sempre" (com a conta já sem anúncios, "Sua conta já está
  sem anúncios"). Sem anúncio no menu nem na gaveta.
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
- O fim da partida não muda o tamanho nem o lugar do tabuleiro e do teclado. "A palavra era X ·
  Ver significado" é uma linha sem pílula num respiro reservado: onde há linha de dicas, o respiro
  de baixo dela passa para cima do botão grande (com etiquetas de dica, a frase vai por cima delas).
  Sem linha de dicas (`.hints.sem-linha`: Palavra do dia e Speedrun), o respiro existe desde o começo;
  na Palavra do dia o botão grande, baixo, cobre a barra, e no Speedrun cobre as divisões do painel.
- Online: a linha de informações encolhe com reticências e "Sair" e a reação ficam sempre à vista;
  o relógio divide a linha com a barra de tempo. Na Palavra do dia, a linha "5 letras · 6
  tentativas" sai.
- Linha extra entre a barra e o tabuleiro (`#linhaExtra`): só existe com `.modo-corrida` no `.app`
  (hoje, o painel do Speedrun mora nela); fora disso, nenhuma altura. No computador ela fica no alto
  da coluna da direita, nunca acima do tabuleiro (detalhes em `jogo.md`, Speedrun).
- Cenários dos temas (`.skin-decor`, camada -1) ficam atrás do jogo e longe do tabuleiro e das
  teclas: no Natal, a lua grande e o pinheiro da esquerda só nas três colunas (nas duas, de 1000 a
  1279 px, ali fica o tabuleiro: a lua fica pequena no cabeçalho), o pinheiro da direita só com
  margem livre (1720 px ou mais) e as casas vazias com o fundo da página, para o trenó passar por
  trás delas, e não aparecer através delas.
- Espaço de anúncio abaixo do teclado: em `anuncios.md`.

### Textos (glossário)

- "Modos de jogo" (não "Outros modos") para a gaveta e o botão de modo; "Mais opções" para o ☰;
  "Nova partida".
- Nomes das janelas como aparecem no título: "Configurações" (seções Jogo, Notificações, Visual,
  Acessibilidade, Conta, Dados, Sobre; não "aba Geral"), "Amigos e conta" (não "Sua conta" nem
  "Configurações → Amigos"), "Seus amigos" (a lista completa), "Aparência", "Estatísticas" (abas Números, Coleção, Conquistas), "Fale com a gente" (no
  ☰; a janela é "Sugestão ou erro"). Caminho escrito para o jogador: "Mais opções ☰ → Aparência",
  "Configurações, seção Jogo".
- "Sem anúncios para sempre": o apoio a partir do preço deixa a conta sem anúncios de vez
  (`sem_anuncios` é permanente na conta, no servidor), liberado em até 1 dia.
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
