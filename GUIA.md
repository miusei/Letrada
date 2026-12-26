# Guia rápido do projeto

Resumo para quem vai mexer no código: onde fica cada coisa, as decisões já tomadas e o passo
a passo de publicação. Os detalhes ficam em `README.md`, `BOAS-PRATICAS.md`,
`supabase/LEIAME.md`, `salas/LEIAME.md` e `testes/LEIAME.md`.
As decisões já tomadas ficam na pasta `guia/`, uma parte por assunto (índice abaixo).

## Índice por assunto

Cada decisão nova entra na parte do assunto dela (não aqui).

| Assunto | Parte | O que tem |
|---|---|---|
| Jogo e modos | `guia/jogo.md` | Chip de tamanho (número de letras), dicas em pílulas com confirmação, gaveta Modos de jogo e sugestão do dia, Modo difícil, Modo Frase, Palavra do dia (com conta) e lançamento, Speedrun, palavras ofensivas (bloqueio, só palpite, duvidosas), conquistas, compartilhar, lembrete, notificações |
| Telas, temas e aparência | `guia/aparencia.md` | Visual, letras, cores, contraste e tokens, botões, temas (de apoiador, de data, Prancheta), cabeçalho com o menu ☰, janelas (foco, gaveta, menu, fim curto, Novidades e avisos recolhidos, tour), painéis (`openPanel`, confirmação curta, recado) e cada janela no padrão, conta, lista de amigos, celular em pé (camadas, avisos, linha extra), computador em colunas, glossário de textos |
| Servidor, SQL e salas | `guia/servidor.md` | SQL automático (Action: estrutura e palavras), site novo com servidor velho, Supabase × Cloudflare, endereço oficial, salas online, conta no online, palavra protegida, notificações, amizade (limite de 50) |
| Painel e finanças | `guia/painel.md` | Finanças (Resumo, Lançamentos, Contas, Balanço, Apoios, Promoções), jeito do painel (sem alert/confirm), erros automáticos, limites grátis |
| Anúncios e apoio | `guia/anuncios.md` | AdSense, espaços (coluna do computador, artigo, celular abaixo do teclado) e um bloco por espaço (`ADS.slots`), sem anúncios para sempre, bloqueador, CSP, janela de apoio, insígnia de Apoiador, anúncio com recompensa nas dicas (desligado) |
| Desempenho e abertura | `guia/desempenho.md` | Pacote único (`ferramentas/juntar.py`), fontes no próprio site, pré-carga, lista de palavras em pedaços, verbetes só no 1º palpite, espaços de anúncio reservados, módulos sob demanda, cópia guardada |
| Testes e publicação | `guia/testes.md` | Comandos, ajudantes dos testes, data fixa, modo rápido |
| Fluxo de trabalho | `guia/fluxo.md` | Branches em paralelo (worktrees, sem stash, pacote no commit), relatório de cada tarefa, juntar e publicar |
| Regras e segurança | `guia/regras.md` | Decisões gerais, segurança em detalhe |

## Regras que sempre valem

- Português do Brasil em tudo; datas e horas no horário de Brasília.
- Nunca enviar `supabase/diarias.sql`, `diarias-continuacao.sql` nem `troca-ofensivas.sql` (estão no `.gitignore`).
- Segredos (chave `service_role`, senha do banco, segredo do Google, `CLOUDFLARE_API_TOKEN`,
  `SUPABASE_DB_URL`) ficam só no Supabase, na Cloudflare e nos segredos do GitHub: nunca no código,
  em registros, mensagens ou `echo` dos workflows. No código só o endereço do Supabase e a chave
  pública (`sb_publishable_…`). Passos com segredos nunca rodam em pull requests.
- Texto de jogador ou do servidor no HTML só por `escapeHtml()` (no painel, `esc()`).
- Novidades nunca citam palavras, modos ou temas secretos.
- `supabase/estrutura.sql` tem de poder rodar de novo sem apagar nada (veja `guia/servidor.md`).
- Jogo e SQL chegam ao mesmo tempo (GitHub Pages e a Action): o jogo novo precisa funcionar com o
  SQL antigo e o antigo com o novo (veja "Site novo com servidor velho" em `guia/servidor.md`).
- Palavra ofensiva: em `ferramentas/bloqueio.txt` (fora de tudo) ou `so-palpite.txt` (palpite,
  nunca resposta), nunca direto nas listas geradas (veja `guia/jogo.md`).
- Detalhes em `guia/regras.md`.

## Commits

- Mensagem curta em português, dizendo o que mudou (para quem joga, quando for o caso); na versão
  publicada, o número no fim: `Faixa da promoção: seta sempre à vista (1.52.2)`.
- Um assunto por commit. Sem linhas extras no fim da mensagem (nada de `Co-Authored-By`).
- A versão (`sw.js` e `versao.json`) e a entrada em `js/novidades.js` só mudam ao publicar.

## Onde fica cada coisa

| Assunto | Arquivo |
|---|---|
| Regras do jogo, partidas, estatísticas, coleção, segredos | `js/jogo.js` |
| Tela principal: botão de modo e chip de tamanho (`renderModes`), dicas em pílulas, tabuleiro (`fitBoard`), teclado, placar, tema da vez no online, selo de pontos do versus (`scoreNotice`), selo "Novo" e sugestão de modo do dia (`suggestedModeOfDay`), tour da primeira visita | `js/tela.js` |
| Janelas (`openModal`: foco preso, `inert`, jeitos `'gaveta'`, `'menu'`, `'painel'`, `'confirmar'` e `'recado'`), Como jogar, fim de partida curto, Estatísticas com Coleção e Conquistas (`showStats`), Personalizar, Guardar progresso, gaveta de modos (`showModesSheet`), menu ☰ (`showMoreMenu`, com "Fale com a gente") | `js/janelas.js` |
| Painéis das janelas secundárias (`openPanel` com `head`/`foot`, `panelSection`, `panelRow`, `panelToggle`, `panelSegment`, `panelStats`, `panelTabs`, `panelProgress`, `panelAvatar`), confirmação curta (`confirmDialog`) e recado (`messageDialog`) | `js/paineis.js` + `css/paineis.css` (veja `guia/aparencia.md`) |
| Configurações em lista única (`showSettings`, `SETTINGS_ALIASES`; a conta é uma linha que leva a Amigos e conta), acessibilidade, Aparência e Temas, temas (`SKINS`), `THEME_FX`, prévia, sons | `js/aparencia.js` |
| Amigos e conta (`showAccount`, também sem conta; `backToAccount`), torneios | `js/torneios.js` |
| Avisos e enquetes; listas recolhidas de avisos e Novidades (`noticeListHtml`, `newsListHtml`); amigos (prévia em Amigos e conta e a tela Seus amigos, `showFriends`/`showFriendsList`, com busca), apelido, insígnias (`showBadgePicker`), Ranking e cartão do jogador (`showRanking`, `showPlayerCard`) | `js/avisos.js` |
| Progresso, atualização, novidades, Sugestão ou erro e respostas (`unreadReplies`), apoio (Pix, `showDonation`) | `js/servicos.js` |
| Online (salas, coop, versus) | `js/online.js` |
| Modo Frase (lista de frases e a troca palavra a palavra) | `js/frase.js` |
| Modo Speedrun (cronômetro, divisões, recordes, painel na linha extra) | `js/corrida.js` + `css/corrida.css` |
| Anúncios (AdSense, espaços, inclusive o do celular `#phoneAd` e o da coluna `#sideAd`; bloco por espaço em `ADS.slots`) | `js/publicidade.js` (`ADS` em `js/config.js`) |
| Anúncio com recompensa nas dicas (desligado: `ADS.recompensa`) e o selo das pílulas (`syncRewardPills`) | `js/recompensa.js` (veja `guia/anuncios.md`) |
| Coluna lateral do computador: ranking de hoje resumido (`renderSideRank`) | `js/lateral.js` |
| Compartilhar como imagem (baixado sob demanda) | `js/imagem.js` (`LAZY_MODULES` em `js/modulos.js`) |
| Fontes do jogo | `fontes/*.woff2` + `css/fontes.css` |
| Alto contraste por cima de qualquer tema | `css/acesso.css` (carregado por último) |
| Lembrete diário (notificação) | `js/lembrete.js` + `salas/src/lembretes.js` + `push` no `sw.js` |
| Notificações (Nova Palavra do dia, pedidos de amizade e convites para jogar, pedidos aceitos, respostas da equipe; bloco "Notificações" das Configurações) | `js/notificacoes.js` + `salas/src/avisos.js` + `push` e `notificationclick` no `sw.js` + `confirmar_aviso` (veja `guia/jogo.md`) |
| Conexão com o servidor de salas (WebSocket, com a cara de Peer/DataConnection) | `js/salas.js` |
| Servidor de salas na Cloudflare (regras, Worker, publicação) | `salas/` (veja `salas/LEIAME.md`) |
| Chamadas ao servidor | `js/servidor.js` |
| Conquistas ("Quase lá": `nearAchievements`) / modos secretos / animações / convites | `js/conquistas.js`, `js/efeitos.js`, `js/animacoes.js`, `js/convites.js` |
| Textos da janela de Novidades | `js/novidades.js` |
| Endereço do servidor, do servidor de salas (`ROOMS`), chave pública, Pix | `js/config.js` |
| Liga os eventos e abre o jogo | `js/main.js` |
| Efeito de cada tema (baixado só por quem usa) | `js/temas/<id>.js` + `css/temas/<id>.css` |
| Visual (a ordem importa) | `css/fontes.css`, `css/base.css` (tokens: letra `--t-*`, raio `--r-*`, camadas `--z-*`, `--alvo-min`) … `css/animacoes.css`, `css/datas.css` (cores dos temas de data), `css/corrida.css`, `css/celular.css` (celular em pé), `css/computador.css` (computador em colunas) e, por último, `css/acesso.css`; ordem em `ferramentas/pacote.json` |
| Pacote da abertura (gerado: não edite) | `pacote/letrada.js` e `pacote/letrada.css`, feitos por `ferramentas/juntar.py` a partir da lista de `ferramentas/pacote.json` |
| Listas de palavras e palavras ofensivas | `palavras*.json`, `ferramentas/bloqueio.txt`, `so-palpite.txt`, `duvidosas.txt`, `filtra_palavras.py`, `gera_supabase.py`, `respostas_servidor.mjs` (veja `guia/jogo.md`) |
| Painel de administração (confirmação e avisos em `js/painel/base.js`) | `painel.html`, `js/painel/*.js`, `css/painel.css` |
| Servidor (tabelas, segurança, funções) | `supabase/estrutura.sql` |
| Aplicar a estrutura e as palavras no servidor sozinho | `.github/workflows/estrutura.yml` (veja `guia/servidor.md`) |
| Testes (navegador, em paralelo; regras puras no node) | `testes/` (`tudo.sh`, `escolher.sh`, `apoio.py`, `rapido.js`, `logica.test.mjs`; veja `testes/LEIAME.md`) |
| Cópia guardada no aparelho, versão | `sw.js` (`VERSAO`) e `versao.json` |

Os scripts não são módulos: rodam na ordem de `ferramentas/pacote.json` (juntos em `pacote/letrada.js`)
e dividem o mesmo espaço de nomes.
Antes de criar um nome, procure se já existe (`grep -n "nome" js/*.js`).

## Publicar uma versão

0. Mexeu em `js/` ou `css/`? Rode `python3 ferramentas/juntar.py` e faça o commit de `pacote/` junto
   (o jogador recebe o pacote, não os arquivos soltos). O `checar.sh`, os testes, o gancho de commit e
   a Action conferem se ele está em dia (`python3 ferramentas/juntar.py --conferir`).
1. `sh ferramentas/checar.sh tudo`: tudo passando.
2. Trocar a versão em `sw.js` (`VERSAO = 'letrada-X.Y.Z'`) e em `versao.json` (iguais). Sem isso,
   os jogadores continuam com os arquivos antigos (o jogo abre pela cópia guardada).
3. Novidade visível para o jogador? Uma entrada curta no topo de `js/novidades.js`. Correções
   pequenas não entram, para não encher a janela.
4. Mudou o servidor (`supabase/estrutura.sql` ou `palavras.sql`)? Rodar `python ferramentas/divide_estrutura.py`
   (as partes de emergência ficam em dia) e `sh supabase/teste/rodar.sh` num banco vazio. Ao
   enviar, a Action `Estrutura do servidor` testa e aplica sozinha no Supabase (estrutura, depois
   palavras); confira o ✓ em Actions. Se ela falhar, nada foi aplicado (veja `guia/servidor.md`).
   O jogo novo pode chegar antes do SQL: ele precisa aguentar o servidor antigo por alguns minutos.
5. Mudou `salas/`? Rodar `python testes/rodar.py salas`. Ao enviar, a Action `Servidor de salas`
   publica sozinha na Cloudflare. Se mudou o jeito de conversar (mensagens), o jogo e o servidor
   precisam continuar se entendendo com a versão anterior do jogo, que ainda fica nos aparelhos
   até atualizar.
6. Enviar para o GitHub; o site atualiza sozinho em alguns minutos.
