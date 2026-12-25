# Letrada

Jogo de adivinhar palavras em português, no estilo Wordle/Termo.

- **Modos:** Palavra do dia, Clássico, Dupla e Quadra (2 ou 4 palavras com os mesmos palpites, também no coop e no versus), Temas (Comidas, Lugares), Jogar junto (coop) e Versus (pontos, melhor de 3/5 e deathmatch)
- **Multiplayer:** no mesmo aparelho ou online, com código de sala
- **Personalizar:** tempo por partida ou por jogada, tentativas e dicas
- **Acessibilidade:** alto contraste para daltonismo, símbolos nas letras, texto grande, menos animações, tempo extra e leitor de tela
- Instalável no celular (PWA) e funciona offline

Desenvolvido por **Raphael V. (Myusei)**.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | Estrutura da página |
| `css/base.css` … `css/animacoes.css`, `css/datas.css` | Visual do jogo, carregado em ordem (veja `index.html`): base e cores, tabuleiro, janelas, apoio, momentos, conta, torneios, extras, animações e as cores dos temas de datas comemorativas |
| `css/painel.css`, `css/privacidade.css` | Visual do painel e da política de privacidade |
| `js/config.js` | **Configurações editáveis: doações e regras (tentativas, tempos, pontos)** |
| `js/util.js` | Funções de apoio (normalizar palavras, avisos, armazenamento) |
| `js/dados.js` | Listas embutidas (usadas se os arquivos .json faltarem) e o tema Lugares |
| `js/jogo.js` | Regras: sorteio, avaliação, dicas, rodadas, relógios, estatísticas e coleção de palavras |
| `js/frase.js` | Modo Frase: lista de ditados e frases e a troca de palavra a palavra |
| `js/online.js` | Multijogador online (pelo servidor de salas) com reconexão |
| `js/tela.js` | Tela principal: barra de modos, placar, tabuleiro, teclado, tema da vez no online |
| `js/janelas.js` | Janelas, Como jogar, estatísticas, coleção, formulários e menu de modos |
| `js/imagem.js` | Compartilhar o resultado como imagem (cartão PNG com as cores do tema) |
| `js/aparencia.js` | Configurações, acessibilidade, temas (`SKINS`), efeitos dos temas, prévia e sons |
| `js/torneios.js` | Conta, apelido, ranking e torneios |
| `js/avisos.js` | Avisos para todos e enquetes |
| `js/servicos.js` | Guardar progresso, atualização, novidades, sugestões e apoio |
| `js/lembrete.js` | Lembrete diário da Palavra do dia (notificação, opcional) |
| `js/animacoes.js` | Animações de entrada (abrir, nova partida, trocar letras), erro, acerto e troca de tema |
| `js/efeitos.js` | Efeitos das palavras secretas: modos temporários e temas escondidos (a lista fica só no código) |
| `js/conquistas.js` | Conquistas: metas pessoais calculadas no aparelho (inclui as secretas) |
| `js/convites.js` | Chamar amigos para jogar online: link da sala e convite pela lista de amigos (vale 3 minutos; busca leve e aviso por notificação) |
| `js/main.js` | Liga os eventos e inicia o jogo |
| `js/temas/`, `css/temas/` | Efeitos dos temas (todos menos o Clássico), um arquivo por tema, baixados só por quem usa o tema |
| `js/painel/` | Painel de administração, um arquivo por seção (`base.js` tem o menu e as funções comuns) |
| `js/vendor/qrcode.js` | Gerador de QR Code do Pix (Kazuhiko Arase, MIT) |
| `palavras.json`, `palavras-7.json`, `palavras-8.json` | Banco de palavras: respostas e palpites aceitos (7 e 8 letras em arquivos à parte, baixados depois) |
| `LICENSE`, `LICENCAS/` | Direitos do código próprio e licenças de terceiros |
| `ferramentas/gera_palavras.py` | Gera o `palavras.json` a partir das listas de origem |
| `manifest.webmanifest`, `sw.js`, `icones/` | Instalação como app e modo offline |
| `BOAS-PRATICAS.md`, `eslint.config.mjs`, `.prettierrc.json` | Regras do código e as ferramentas que as conferem |

Ao publicar uma versão nova, troque o número de `VERSAO` no `sw.js`.

## Ativar as doações

Abra `js/config.js` e preencha o bloco `DONATION`:

- **Pix:** `key` (sua chave), `name` (nome como no banco, até 25 letras) e `city` (até 15 letras). O jogo gera sozinho o QR Code e o "Pix copia e cola".
- **Outras plataformas:** coloque o endereço em `url` (PayPal, Ko-fi, Apoia.se, Livepix…). Pode apagar ou adicionar itens.

Com algum campo preenchido, aparecem o botão de coração no topo, a seção "Apoie o Letrada" nas Configurações e um lembrete discreto no fim das partidas. Campos vazios ficam escondidos.

## Aparência

Em Configurações → Aparência, cada pessoa escolhe:

- **Tema:** Papel e tinta (padrão), Clássico ou Terminal.
- **Animação:** Padrão, Máquina de escrever, Teclado mecânico ou Caligrafia.
- **Sons:** desligados por padrão; são gerados pelo próprio jogo (Web Audio), sem arquivos de áudio.

"Reduzir animações", nas opções de acessibilidade, desliga os estilos e a chuva de letras do Terminal.

## Guardar progresso

Em Configurações → Dados → Guardar progresso, o jogador baixa um arquivo (`letrada-progresso-AAAA-MM-DD.json`) ou copia um código que começa com `LETRADA1.`. Em outro aparelho, importa o arquivo ou cola o código. Vão junto as estatísticas, sequências, a coleção de palavras, aparência e ajustes; a partida em andamento fica de fora. Importar substitui o que houver no aparelho. Tudo acontece no próprio navegador, sem servidor. Quais dados entram está em `BACKUP_KEYS`, em `js/servicos.js`.

## Servidor (ranking e login Google)

Fica na pasta `supabase/` (passo a passo em `supabase/LEIAME.md`); a ligação com o jogo está em `js/servidor.js` e o endereço em `SERVER`, no `js/config.js`. A Palavra do dia é conferida no servidor, com ou sem conta. Entrar com Google é opcional e dá ranking e progresso na nuvem. As candidatas a Palavra do dia ficam em `ferramentas/diarias.txt`, fora do jogo; a ordem secreta só existe no servidor. Nos testes, `testes/mock_supabase.js` faz o papel do servidor.

## Segurança

- **Servidor:** as tabelas ficam num esquema que a API não expõe; o jogo só chama funções, cada uma liberada só para quem pode (visitante, conta Google ou administrador). O servidor confere cada palpite; a palavra do dia nunca sai antes do fim. Revisão das permissões nos testes de `supabase/teste/`.
- **Site:** política de segurança (Content-Security-Policy) em `index.html`, `painel.html` e `privacidade.html`: só roda script do próprio site e das CDNs das bibliotecas (versões fixas), e só conversa com o servidor do jogo e o do online. Tudo o que vem de fora (apelidos, verbetes, nomes no online) é escapado antes de aparecer na tela.
- **Online:** o anfitrião confere todas as jogadas; o convidado só recebe a resposta quando a partida acaba.
- **Segredos:** a chave do Supabase no `js/config.js` é a pública (publishable). Senha do banco, chave secret e senha das cópias ficam só no Supabase e nos segredos do GitHub.

## Publicar uma atualização

1. Aumente a versão em `versao.json` (por exemplo, de `1.0.0` para `1.1.0`) e coloque a mesma em `sw.js` (`VERSAO = 'letrada-1.1.0'`). Os testes conferem se as duas estão iguais.
2. Se quiser anunciar, acrescente um item no topo de `js/novidades.js`.
3. Envie para o GitHub.

Quem abrir o jogo depois já pega a versão nova. Quem estiver com ele aberto vê, em até 10 minutos (ou ao voltar para o jogo), o aviso "Nova versão disponível · Atualizar". Numa partida online, o aviso espera a rodada acabar. A versão aparece em Configurações → Sobre e no aviso de novidades.

## Novidades

O aviso de novidades fica em `js/novidades.js`. Para anunciar uma atualização, acrescente um item no topo da lista, com a data, um título e o que mudou. Quem ainda não viu a novidade mais recente recebe o aviso sozinho, no máximo uma vez por dia; o botão de alto-falante no topo abre a lista quando a pessoa quiser. Quem abre o jogo pela primeira vez vê só o "Como jogar".

## Horário

Tudo que depende do dia (Palavra do dia, virada da meia-noite, datas especiais e o aviso de novidades) segue o horário de Brasília, em qualquer fuso do aparelho.

## Palavra do dia

Uma palavra de 5 letras por dia, a mesma para todo mundo, com 6 tentativas e sem dicas. A palavra fica só no servidor, numa ordem secreta sorteada a partir de `ferramentas/diarias.txt` (1.103 palavras revisadas à mão, sem nomes próprios, estrangeirismos, verbos conjugados e palavras sensíveis; uns 3 anos). O jogo manda cada palpite e recebe as cores; a palavra só chega quando a partida acaba. Por isso este modo precisa de internet. Os dias contam a partir de `DAILY.start` (`js/config.js`), igual no servidor.

Depois de divulgar o jogo, não mude a data de início. O progresso e as estatísticas (com sequência de dias) ficam no aparelho; com conta Google, também no servidor.

## Verbetes

Quando a resposta é uma palavra pouco comum, o fim da partida mostra o verbete dela: divisão silábica (com a sílaba tônica), classe, significado, origem e sinônimos, com link para o Wikcionário.

Os verbetes ficam em `significados.json`, que é opcional (sem ele, o jogo funciona normalmente, só não mostra verbete). Para gerar ou atualizar, rode no seu computador, com internet:

```
python ferramentas/baixar_verbetes.py
```

Por padrão ele busca as 2.500 respostas mais raras; use `--quantas 4000` para mais. O arquivo aparece na raiz do projeto. As palavras que ficaram sem verbete vão para `ferramentas/sem_verbete.txt`. Sentidos antigos ("pera" = "para") e remissões ("ver lóbi") ficam de fora. O jogo baixa os verbetes uns segundos depois de abrir, para não atrasar o início.

## Testes

A pasta `testes/` tem testes automáticos que jogam partidas num navegador de verdade. O GitHub roda todos a cada envio (aba Actions). Para rodar no seu computador:

```
pip install -r testes/requisitos.txt
python -m playwright install chromium
python testes/rodar.py            # um de cada vez (uns 20 minutos)
sh testes/tudo.sh                 # em paralelo, um trabalhador por núcleo (uns 6 minutos); resultado em testes/resultado.txt
python testes/rodar.py "online"   # só os testes cujo nome tem "online"
```

Detalhes em `testes/LEIAME.md`. As regras de escrita do código estão em `BOAS-PRATICAS.md`, e um resumo de onde fica cada coisa e do passo a passo de publicação está em `GUIA.md`, com as decisões tomadas separadas por assunto na pasta `guia/`.

## Licenças e créditos

O código próprio do Letrada é de Raphael V. (Myusei), com todos os direitos reservados (arquivo `LICENSE`). Os itens de terceiros seguem as próprias licenças; os detalhes e os textos completos estão na pasta `LICENCAS/`.

- Dicionário: [pythonprobr/palavras](https://github.com/pythonprobr/palavras), derivado do corretor do LibreOffice — [MPL-2.0](https://mozilla.org/MPL/2.0/).
- Frequência de palavras: [FrequencyWords](https://github.com/hermitdave/FrequencyWords), de Hermit Dave, a partir do OpenSubtitles — [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- O `palavras.json` é derivado dessas duas listas, com alterações descritas em `LICENCAS/LEIAME.txt`, e é distribuído sob as mesmas licenças. O script que o gera está em `ferramentas/gera_palavras.py`.
- QR Code: "QRCode for JavaScript", de Kazuhiko Arase (MIT), na versão do qrcode-terminal (Apache 2.0).
- As fontes Fraunces, Lexend, Inter, Caveat e JetBrains Mono (OFL) e Special Elite (Apache 2.0) são carregados de fora, não fazem parte do repositório.
- Verbetes: [Wikcionário](https://pt.wiktionary.org), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), com cortes (detalhes em `LICENCAS/LEIAME.txt`).
