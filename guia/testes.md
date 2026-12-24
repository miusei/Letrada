# Testes e publicação

Comandos do dia a dia e ajudantes dos testes. Índice geral em `../GUIA.md`; o passo a passo de
publicar fica no próprio `GUIA.md`. Detalhes em `testes/LEIAME.md`.

## Comandos

```
sh ferramentas/checar.sh               # eslint + prettier + pacote em dia (segundos)
python3 ferramentas/juntar.py          # gera o pacote (pacote/) depois de mexer em js/ ou css/
sh ferramentas/checar.sh online        # + testes de uma área
sh ferramentas/checar.sh tudo          # + todos os testes, em paralelo (uns 6 min)
sh testes/tudo.sh                      # só os testes, em paralelo (resumo em testes/resultado.txt)
sh testes/escolher.sh                  # só os grupos afetados pelo que mudou
node testes/logica.test.mjs            # regras puras, sem navegador (milissegundos)
python ferramentas/foto.py --tema dourado --escuro --palpites PRATO --recorte 0,180,390,420
python ferramentas/medir.py abertura   # tempo para abrir no 4G e 3G
python ferramentas/medir.py fluidez    # quadros por segundo de cada tema
python ferramentas/divide_estrutura.py # gera as partes do SQL (hoje 3) para o editor do Supabase
python testes/rodar.py salas           # online pelo servidor de salas local (mesmas regras da Cloudflare)
node salas/teste/regras.test.mjs       # só as regras do servidor de salas
sh supabase/teste/rodar.sh             # testes do SQL num PostgreSQL local (precisa de um banco vazio)
```

Testes: ajudantes em `testes/apoio.py` (`t.pagina`, `t.contexto(data=..., online=True)`,
`t.palpitar`, `t.resposta`, `t.esperar_relogio`; no cabeçalho, `t.menu(pg, "Configurações")` pelo
menu ☰, `t.modo(pg, "daily")` pela gaveta Modos de jogo e `t.tamanho(pg, 6)` pelo chip de tamanho),
servidor de mentira em `testes/mock_supabase.js`. Troque de modo e abra janelas pelos ajudantes, como
a pessoa faz, e não chamando `setMode` ou `showSettings` direto.

- Data fixa: sem `data`, todo teste roda em 15/12/2026 12:00 de Brasília (`DATA_PADRAO`), um dia
  sem tema de data, para a suíte dar o mesmo resultado no Natal, no Ano-Novo ou em qualquer dia.
  Teste de tema de data ou de virada de dia passa a própria `data`; `data=False` usa o relógio de verdade.
- Modo rápido (padrão): animações quase instantâneas (`animationMs` em `js/util.js`, que o
  Speedrun também usa) e `wait_for_timeout` que termina quando a página assenta. O que depende do
  relógio de verdade (cronômetro do Speedrun, meia-noite) usa `wait_for_function` ou
  `t.esperar_relogio`; teste que confere o meio de uma animação põe `t.rapido = False`.
- No GitHub, a Action Testes roda `sh testes/tudo.sh` e falha se o resumo tiver um ✗ ou não terminar em FIM. Para testes do
painel e do servidor, `entrar`, `_abrir_painel` e `_outro_jogador` ficam em `testes/teste_servidor.py`.
