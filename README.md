# Letrada

Jogo de adivinhar palavras em português, no estilo Wordle/Termo.

- **Modos:** Palavra do dia, Clássico, Dupla e Quadra (2 ou 4 palavras com os mesmos palpites, também no coop e no versus), Temas (Comidas, Lugares; Pokémon pronto, mas desligado), Jogar junto (coop) e Versus (pontos, melhor de 3/5 e deathmatch)
- **Multiplayer:** no mesmo aparelho ou online, com código de sala
- **Personalizar:** tempo por partida ou por jogada, tentativas e dicas
- **Acessibilidade:** alto contraste para daltonismo, símbolos nas letras, texto grande, menos animações, tempo extra e leitor de tela
- Instalável no celular (PWA) e funciona offline

Desenvolvido por **Raphael V. (Myusei)**.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | Estrutura da página |
| `css/letrada.css` | Visual, temas claro/escuro, layouts e acessibilidade |
| `js/config.js` | **Configurações editáveis: doações e regras (tentativas, tempos, pontos)** |
| `js/util.js` | Funções de apoio (normalizar palavras, avisos, armazenamento) |
| `js/dados.js` | Listas embutidas (usadas se os arquivos .json faltarem) e o tema Lugares |
| `js/jogo.js` | Regras: sorteio, avaliação, dicas, rodadas, relógios e estatísticas |
| `js/online.js` | Multijogador online (PeerJS) com reconexão |
| `js/interface.js` | Desenho da tela, janelas, menus, configurações e área de apoio |
| `js/main.js` | Liga os eventos e inicia o jogo |
| `js/vendor/qrcode.js` | Gerador de QR Code do Pix (Kazuhiko Arase, MIT) |
| `palavras.json`, `palavras-7.json`, `palavras-8.json` | Banco de palavras: respostas, Palavra do dia e palpites aceitos (7 e 8 letras em arquivos à parte, baixados depois) |
| `LICENSE`, `LICENCAS/` | Direitos do código próprio e licenças de terceiros |
| `ferramentas/gera_palavras.py` | Gera o `palavras.json` a partir das listas de origem |
| `pokemon.json` | Lista completa de Pokémon (opcional; gere com `ferramentas/baixar_pokemon.py`) |
| `manifest.webmanifest`, `sw.js`, `icones/` | Instalação como app e modo offline |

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

Em Configurações → Dados → Guardar progresso, o jogador baixa um arquivo (`letrada-progresso-AAAA-MM-DD.json`) ou copia um código que começa com `LETRADA1.`. Em outro aparelho, importa o arquivo ou cola o código. Vão junto as estatísticas, sequências, segredos, aparência e ajustes; a partida em andamento fica de fora. Importar substitui o que houver no aparelho. Tudo acontece no próprio navegador, sem servidor. Quais dados entram está em `BACKUP_KEYS`, em `js/interface.js`.

## Servidor (ranking e login Google)

Fica na pasta `supabase/`. Passo a passo em `supabase/LEIAME.md`. O jogo ainda não usa o servidor: a ligação entra quando o projeto do Supabase estiver criado.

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

Uma palavra de 5 letras por dia, a mesma para todo mundo, com 6 tentativas e sem dicas. Não precisa de servidor: o jogo pega a palavra da lista `diarias` do `palavras.json` na posição do dia, contando a partir da data de início em `js/config.js` (`DAILY.start`). A lista foi revisada à mão (sem nomes próprios, estrangeirismos, verbos conjugados e palavras sensíveis) e tem 1.103 palavras, uns 3 anos.

Depois de divulgar o jogo, não mude a data de início nem a ordem da lista, senão as palavras dos dias mudam. Para aumentar a lista, acrescente palavras no fim. O progresso e as estatísticas (com sequência de dias) ficam salvos no aparelho de cada jogador.

## Verbetes

Quando a resposta é uma palavra pouco comum, o fim da partida mostra o verbete dela: divisão silábica (com a sílaba tônica), classe, significado, origem e sinônimos, com link para o Wikcionário.

Os verbetes ficam em `significados.json`, que é opcional (sem ele, o jogo funciona normalmente, só não mostra verbete). Para gerar ou atualizar, rode no seu computador, com internet:

```
python ferramentas/baixar_verbetes.py
```

Por padrão ele busca as 2.500 respostas mais raras; use `--quantas 4000` para mais. O arquivo aparece na raiz do projeto. As palavras que ficaram sem verbete vão para `ferramentas/sem_verbete.txt`. Sentidos antigos ("pera" = "para") e remissões ("ver lóbi") ficam de fora. O jogo baixa os verbetes uns segundos depois de abrir, para não atrasar o início.

## Tema Pokémon

Pokémon é marca da Nintendo. Em `js/config.js`, a opção `POKEMON_THEME` controla o tema:

- `false` (atual): o tema fica desligado. O código e as listas continuam no projeto para quando precisar.
- `'auto'`: o tema aparece só enquanto não houver doação configurada.
- `true`: sempre aparece.

## Testes

A pasta `testes/` tem testes automáticos que jogam partidas num navegador de verdade. O GitHub roda todos a cada envio (aba Actions). Para rodar no seu computador:

```
pip install -r testes/requisitos.txt
python -m playwright install chromium
python testes/rodar.py
```

Detalhes em `testes/LEIAME.md`.

## Licenças e créditos

O código próprio do Letrada é de Raphael V. (Myusei), com todos os direitos reservados (arquivo `LICENSE`). Os itens de terceiros seguem as próprias licenças; os detalhes e os textos completos estão na pasta `LICENCAS/`.

- Dicionário: [pythonprobr/palavras](https://github.com/pythonprobr/palavras), derivado do corretor do LibreOffice — [MPL-2.0](https://mozilla.org/MPL/2.0/).
- Frequência de palavras: [FrequencyWords](https://github.com/hermitdave/FrequencyWords), de Hermit Dave, a partir do OpenSubtitles — [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- O `palavras.json` é derivado dessas duas listas, com alterações descritas em `LICENCAS/LEIAME.txt`, e é distribuído sob as mesmas licenças. O script que o gera está em `ferramentas/gera_palavras.py`.
- QR Code: "QRCode for JavaScript", de Kazuhiko Arase (MIT), na versão do qrcode-terminal (Apache 2.0).
- PeerJS (MIT) e as fontes Fraunces, Lexend, Inter, Caveat e JetBrains Mono (OFL) e Special Elite (Apache 2.0) são carregados de fora, não fazem parte do repositório.
- Verbetes: [Wikcionário](https://pt.wiktionary.org), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), com cortes (detalhes em `LICENCAS/LEIAME.txt`).
- Pokémon: dados da [PokéAPI](https://pokeapi.co). Pokémon é marca de Nintendo, Creatures e GAME FREAK; projeto de fã, sem ligação com essas empresas.
