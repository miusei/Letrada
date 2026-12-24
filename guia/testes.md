# Testes e publicação

Comandos do dia a dia e ajudantes dos testes. Índice geral em `../GUIA.md`; o passo a passo de
publicar fica no próprio `GUIA.md`. Detalhes em `testes/LEIAME.md`.

## Comandos

```
sh ferramentas/checar.sh               # eslint + prettier (segundos)
sh ferramentas/checar.sh online        # + testes de uma área
sh ferramentas/checar.sh tudo          # + todos os testes em 3 filas (~10 min)
python ferramentas/foto.py --tema dourado --escuro --palpites PRATO --recorte 0,180,390,420
python ferramentas/medir.py abertura   # tempo para abrir no 4G e 3G
python ferramentas/medir.py fluidez    # quadros por segundo de cada tema
python ferramentas/divide_estrutura.py # gera as partes do SQL (hoje 3) para o editor do Supabase
python testes/rodar.py salas           # online pelo servidor de salas local (mesmas regras da Cloudflare)
node salas/teste/regras.test.mjs       # só as regras do servidor de salas
sh supabase/teste/rodar.sh             # testes do SQL num PostgreSQL local (precisa de um banco vazio)
```

Testes: ajudantes em `testes/apoio.py` (`t.pagina`, `t.contexto(data=..., online=True)`,
`t.palpitar`, `t.resposta`), servidor de mentira em `testes/mock_supabase.js`. Para testes do
painel e do servidor, `entrar`, `_abrir_painel` e `_outro_jogador` ficam em `testes/teste_servidor.py`.
