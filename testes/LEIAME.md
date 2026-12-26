# Testes do Letrada

Testes automáticos que abrem o jogo num navegador de verdade (Chromium, sem janela) e jogam partidas: Clássico, Palavra do dia, Dupla e Quadra, coop e versus (inclusive online, com duas abas), dicas, segredos, novidades, telas de vários tamanhos e a conferência dos arquivos de dados.

## Rodar no seu computador

Uma vez só, para instalar:

```
pip install -r testes/requisitos.txt
python -m playwright install chromium
```

Depois, na pasta do projeto:

```
python testes/rodar.py            # todos, um de cada vez
python testes/rodar.py diaria     # só os que têm "diaria" no nome
sh testes/tudo.sh                 # todos, em paralelo (um trabalhador por núcleo; uns 6 minutos)
sh testes/tudo.sh basico online   # só esses grupos, em paralelo
sh testes/escolher.sh             # só os grupos afetados pelo que mudou (veja abaixo)
```

Antes de rodar, `tudo.sh` gera de novo o pacote (`ferramentas/juntar.py`) se `js/` ou `css/` mudaram: os testes rodam no que o jogador recebe. `tudo.sh` grava o resumo em `testes/resultado.txt` (uma linha por grupo, falhas com detalhes, `FIM`
no final) e a saída completa, com o tempo de cada teste, em `testes/resultado-completo.txt`. Cada
trabalhador tem seu navegador, seu servidor do jogo (porta própria), seu servidor de salas e seu
Supabase de mentira (que vive em cada aparelho do teste), e vai pegando o próximo grupo livre, dos
mais demorados para os mais rápidos. `TRABALHADORES=1 sh testes/tudo.sh` roda um grupo de cada vez.

Cada teste aparece com ✓ ou ✗. Se algum falhar, a mensagem diz o que era esperado e o que aconteceu.

## Só o que mudou: `escolher.sh`

`sh testes/escolher.sh` olha o que mudou em relação a `origin/main` (commits do branch, mudanças
ainda sem commit e arquivos novos) e roda só os grupos afetados. Na dúvida, roda tudo.

```
sh testes/escolher.sh            # escolhe e roda
sh testes/escolher.sh --ver      # só mostra os arquivos e os grupos escolhidos
BASE=main sh testes/escolher.sh  # compara com outro ponto
```

Alguns exemplos da escolha (a lista completa está no próprio script):

| Mudou | Roda |
|---|---|
| `testes/teste_x.py` | o grupo `x` |
| `testes/apoio.py`, `rodar.py`, `mock_supabase.js`, `rapido.js` | tudo |
| `js/painel/`, `painel.html` | servidor, servidor_b, extras |
| `css/temas/`, `js/temas/` | aparencia, qualidade, servidor_b |
| `salas/` | salas, online, extras, notificacoes + `node salas/teste/regras.test.mjs` e `avisos.test.mjs` |
| `supabase/` | qualidade, servidor, servidor_b + testes do SQL (`supabase/teste/rodar.sh`, se houver `PGHOST`) |
| outros `css/` | aparencia, qualidade, revisao, telas, basico |
| `js/jogo.js`, `js/tela.js`, `index.html`, listas de palavras… | tudo |
| só `.md` e `.github/` | nada |

Sempre que roda algum grupo, roda também `qualidade` e `dados` (rápidos). Antes de publicar,
continue rodando tudo (`sh ferramentas/checar.sh tudo`).

## Modo rápido

Os testes rodam no **modo rápido** (`testes/rapido.js`, injetado antes de a página abrir; nunca
chega a jogadores): o jogo encurta as animações e as esperas que as acompanham (peças virando,
abertura, troca de palavra no Modo Frase, janela do fim; `animationMs()` em `js/util.js`) e as
animações e transições do CSS ficam com duração zero (o nome da animação continua o mesmo).

Os testes bloqueiam todo endereço de fora (`FORA` em `testes/apoio.py`): o script do AdSense não
carrega em máquina nenhuma, como com bloqueador, e a Action vê a mesma página que a máquina local.
Teste que precise de um endereço de fora faz `ctx.route` depois de `t.contexto()`.

As esperas também mudam:

- `pg.wait_for_timeout(ms)` espera a página **assentar**, no máximo `ms`: os `setTimeout` que
  venceriam dentro de `ms` já rodaram, nenhum pedido de rede no ar, servidor de salas quieto
  (150 ms sem mensagem) e nenhuma animação finita rodando, em todas as abas do teste. Tudo o que
  uma espera fixa deixaria acontecer acontece, sem o tempo parado.
- `t.palpitar` espera as peças virarem e, se acabou, a janela do fim; não espera os avisos que
  somem sozinhos nem outros tempos longos.
- O que depende do **relógio** e não de algo marcado na página (a virada da meia-noite, a
  inatividade no servidor de salas, um tempo que só o servidor conta) não é esperado. Para isso:
  espere a condição (`pg.wait_for_function("game.day === 2", timeout=...)`, o melhor) ou use
  `t.esperar_relogio(pg, ms)`, que espera o tempo de verdade.
- Algo que chega depois do palpite por um tempo longo (por exemplo, o aviso de insígnia depois de
  o resultado ir para o servidor): espere a condição com `wait_for_function`.

Um teste que confere a animação de verdade (o meio de um giro, o que aparece durante ela) põe
`t.rapido = False` antes de abrir a página; `t.contexto(rapido=False)` desliga só naquele aparelho.
`LETRADA_RAPIDO=0 python testes/rodar.py ...` desliga em tudo, para comparar.

## Data fixa

Sem `data`, `t.contexto` e `t.pagina` abrem o jogo em **15/12/2026 12:00 de Brasília**
(`DATA_PADRAO`, em `apoio.py`): um dia comum, sem tema de data. Assim o Natal (24 e 25/12), o
Ano-Novo (31/12 e 01/01) e as outras datas especiais não ligam sozinhos e mudam o resultado da
suíte conforme o dia em que ela roda. Teste de tema de data, de Palavra do dia ou de virada de dia
passa a própria `data` (`t.contexto(data="2026-12-24T10:00:00-03:00")`); `data=False` usa o
relógio de verdade. O servidor de salas local usa o relógio de verdade de qualquer jeito.

## No GitHub

A cada envio para o repositório, o GitHub roda todos os testes sozinho (aba **Actions**), com o mesmo `sh testes/tudo.sh`; o passo falha se o resumo tiver um ✗ ou não terminar em `FIM`, e aí mostra a saída completa. Um ✓ verde ao lado do envio quer dizer que tudo passou; um ✗ vermelho mostra qual teste quebrou. O site continua sendo publicado de qualquer jeito: os testes só avisam.

## Arquivos

| Arquivo | O que testa |
|---|---|
| `teste_basico.py` | Vitória, derrota, palpite inválido, seletor de tamanho, nova partida, corrigir letra |
| `teste_palavra_do_dia.py` | Mesma palavra para todos, progresso salvo, horário de Brasília, virada da meia-noite, sequência, datas especiais |
| `teste_varias_palavras.py` | Dupla, Quadra, coop e versus com várias palavras |
| `teste_online.py` | Coop e versus online entre duas abas |
| `teste_salas.py` | Online pelo servidor de salas (local, mesmas regras da Cloudflare): partidas, quedas e reconexões |
| `teste_mudanca.py` | Mudança de endereço: do antigo para o oficial com o progresso junto, escolha quando há progresso nos dois |
| `teste_corrida.py` | Modo Speedrun: cronômetro na primeira letra, divisões, recordes, sem servidor, layout no celular |
| `teste_celular.py` | Celular em pé (360×640, 390×844, 430×932): cabeçalho com Estatísticas, Apoiar e ☰, botão de modo e chip de tamanho numa linha, dicas em pílulas, tabuleiro maior, nada estoura, avisos e promoção em camada sem mexer no tabuleiro, selo de pontos do versus, espaço de anúncio, linha extra do Speedrun, sala online |
| `teste_servidor.py`, `teste_servidor_b.py` | Conta Google, Amigos e conta (perfil, sem conta, prévia de 5 amigos, a tela Seus amigos com a busca e os pedidos enviados recolhidos, uma chamada só ao servidor, limite de 50 com o contador, remover com confirmação, insígnias que voltam para Amigos e conta), Configurações só com o atalho da conta, convites para jogar e a busca leve (60 s ativa, até 5 min parada, conferência na volta à aba e na interação, com relógio controlado; "online agora" a cada 2 min), Ranking e cartão do jogador, Palavra do dia com conta (inclusive com o servidor ainda sem o SQL novo), progresso na nuvem, painel (com o servidor de mentira de `mock_supabase.js`) |
| `teste_progresso.py` | Guardar progresso: exportar num aparelho e importar em outro |
| `teste_verbetes.py` | O fim da partida mostra o verbete das palavras pouco comuns; o `significados.json` só é baixado no 1º palpite, e o fim antes dele mostra "Carregando o significado…" e completa sozinho |
| `teste_carregamento.py` | O jogo abre antes de a lista de palavras chegar (internet lenta); o `index.html` carrega só o pacote (`pacote/`), e ele está em dia com `js/` e `css/` |
| `teste_revisao.py` | Pontos de revisões passadas: cada teste garante que um problema relatado não volta |
| `teste_zz_auditoria.py` | Só tira fotos das telas para revisão (fica fora do `tudo.sh`) |
| `teste_notificacoes.py` | Notificações com o serviço de avisos e o servidor de salas simulados: tudo desligado no começo, bloco Notificações (com e sem conta; "Amigos: pedidos e convites"), permissão pedida uma vez, registro com a sessão, Nova Palavra do dia sem conta, pedido e aceite avisando a outra pessoa, resposta da equipe pelo painel, silêncio, agrupamento e limite por dia, convite para jogar (sai na hora, descartado no silêncio, só com o interruptor dos pedidos; com o jogo aberto aparece assim que chega; tocar com o jogo fechado mostra o convite), toque que abre o lugar certo, o `sw.js` (o lembrete continua igual), sair e apagar a conta, lembrete e notificações na mesma inscrição |
| `teste_extras.py` | Modo Frase, compartilhar como imagem, lembrete diário (com o servidor de salas local), erros automáticos e limites grátis no painel |
| `teste_dicas_e_versus.py` | Efeito das dicas e pontuação do versus |
| `teste_recompensa.py` | Anúncio com recompensa nas dicas, que está desligado (`ADS.recompensa`): desligado é o jogo de sempre; ligado no teste, grátis do dia, anúncio visto, fechado ou indisponível, "Agora não", virada do dia, conta sem anúncios, Palavra do dia e online de fora, cronômetro e som parados (com um anúncio de mentira, `window.__anuncioModo`) |
| `teste_segredos_e_novidades.py` | Palavras com efeito escondido e o aviso de novidades |
| `teste_telas.py` | O tabuleiro cabe na tela em celular, tablet e PC; gaveta Modos de jogo em grupos (submenus, voltar, celular e computador), menu ☰ (setas, Esc, bolinha, "Fale com a gente"), Novidades curtas, Configurações em lista única |
| `teste_computador.py` | Computador (1024 a 1920 px): três colunas sem esticar o celular, botão de modo inteiro, chip e dicas na coluna da esquerda, peças de 104 px em tela grande, fim ao lado do tabuleiro, anúncio da coluna com altura reservada, parado e pedido só à vista, um bloco por espaço, conta sem anúncios, ranking de hoje resumido e o celular sem anúncio durante a partida |
| `teste_atualizacao.py` | Aviso de versão nova e número da versão |
| `teste_distopia.py` | Vigilância da Distopia: escada de 1 a 6 e a quebra, fuga, ficha e status, interrogatório (três respostas, sem repetir, fechado sem resposta), Resistência por etapas e a variante, versão parada, nada fora do tema, teclado usável e contraste das peças |
| `teste_aparencia.py` | Temas, animações e sons; Aparência e Temas em painel; janela de apoio que cabe sem rolar e diz "sem anúncios para sempre"; "Reduzir animações" desliga a chuva do Terminal; contraste de todos os temas (com as peças novas dos painéis, confirmações e recados), alto contraste, texto grande, tela estreita e alvos de toque de 32 px |
| `teste_janelas.py` | Janelas com foco preso e nome, fim de partida curto em ordem fixa (linhas que abrem o verbete, as estatísticas e a sugestão de modo do dia), resposta sob o tabuleiro na derrota, campos com rótulo e Enter, avisos sem repetir, fim ao lado do tabuleiro no computador; painéis (cabeçalho fixo, atalhos que marcam a seção à vista, foco e Esc), todas as perguntas na confirmação curta, Speedrun, Personalizar, Sugestão, Torneios e Como jogar no padrão de painel (botão fixo no pé, abas ligadas ao painel delas), recados no cartão da base, Estatísticas com abas e Conquistas no desenho (Quase lá, Conquistadas, Ainda não) |
| `teste_controles.py` | Trocar o número de letras sem perder a partida, confirmação da primeira dica, avisos, faixa da promoção no celular e o selo do coração, online (nome pelo link, a outra pessoa saiu, sem internet), painel do Speedrun, tour, "Novo" e sugestão de modo |
| `teste_dados.py` | palavras.json, Palavra do dia, sw.js e novidades.js bem formados; nenhuma palavra de `ferramentas/bloqueio.txt` em lista nenhuma e as de `so-palpite.txt` só como palpite, nunca como resposta |
| `teste_qualidade.py` | ESLint, HTML/CSS organizados, escala de design (`EXCECOES_ESCALA`), pesos de letra carregados, painel sem diálogos do navegador e as regras puras de `logica.test.mjs` |
| `logica.test.mjs` | Regras puras sem navegador, no node: cores do palpite, pontos do versus e o espaçamento da busca de convites (`node testes/logica.test.mjs`) |

`apoio.py` tem os atalhos usados pelos testes (entre eles `t.menu(pg, "Novidades")`, que toca no ☰ e no item do menu; `t.modo(pg, "daily")`, que abre a gaveta Modos de jogo e toca no cartão, entrando no submenu de Dupla e Quadra quando precisa; e `t.tamanho(pg, 6)`, que escolhe no chip de tamanho) e sobe, quando um teste pede `online=True`, o servidor de salas local (mesmas regras do da Cloudflare); `rodar.py` é o executor; `rapido.js` é o modo rápido; `tudo.sh` roda em paralelo e `escolher.sh` escolhe pelo que mudou.

Regra pura (conta, cor, formato, data) que não precisa de tela: prefira um teste em `logica.test.mjs`, que roda em milissegundos, a abrir uma página.

## Escrevendo um teste novo

Crie uma função que começa com `teste_` num desses arquivos (ou num arquivo novo `teste_algo.py`). Ela recebe `t`:

```python
def teste_acertar_de_primeira(t):
    pg = t.pagina()                          # abre o jogo
    t.palpitar(pg, t.resposta(pg))           # digita a resposta
    t.confere(pg.evaluate("game.won"), "deveria ter ganhado")
```
