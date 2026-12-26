# Fluxo de trabalho

Como o trabalho é dividido, juntado e publicado. As regras do produto estão em `regras.md`; os
testes, em `testes/LEIAME.md`.

## Branches em paralelo

- Cada tarefa tem o seu branch, num worktree próprio (`git worktree add -b <branch> <pasta> main`),
  com os arquivos secretos copiados à mão para a pasta (`supabase/diarias*.sql`, que nunca vão para o git).
- Quem trabalha num branch:
  - faz commits só nele, sem push, sem mudar a versão (`sw.js` e `versao.json`) e sem escrever Novidades;
  - nunca usa `git stash` (é compartilhado entre os worktrees);
  - mexe em arquivos de outra área só no mínimo necessário e avisa;
  - depois de mexer em `js/` ou `css/`, gera o pacote de novo (`python3 ferramentas/juntar.py`) e o
    inclui no commit;
  - roda só os grupos de teste afetados (`sh testes/escolher.sh --ver`) e o lint (`sh ferramentas/checar.sh`);
  - confere mudanças visuais com print em 360×640, 390×844 e 1366×768, no tema padrão, num tema de
    data e num escuro.
- Commits sem nenhum trailer (nada de `Co-Authored-By`) e nomes de arquivo discretos.
- Teste que quebrou por mudança intencional é atualizado sem afrouxar o que confere; o que mudou
  ganha teste novo (acessibilidade, regras novas).

## Relatório de cada tarefa

Curto: o que foi feito (e o que não, com o motivo), arquivos mudados, testes novos, prints, o que
depende do Raphael, o texto para o guia e o último commit.

## Juntar e publicar

1. Juntar os branches em `main` (um merge por branch). Conflito em `pacote/`: gerar de novo com
   `python3 ferramentas/juntar.py --forcar`, nunca à mão.
2. Encaixar no guia os textos dos relatórios.
3. Versão nova em `sw.js` e `versao.json`; Novidade no topo de `js/novidades.js` (nunca citando segredos).
4. `sh testes/tudo.sh` todo verde, terminando em FIM.
5. Conferir que `supabase/diarias*.sql` e `supabase/troca-ofensivas.sql` não entraram e que os
   commits não têm trailer.
6. Push em `main` e acompanhar as Actions (Testes, Pages, Servidor de salas).
7. Mudança no banco: separar um arquivo pequeno e idempotente em `supabase/` para colar no SQL
   Editor enquanto a Action de estrutura não tiver o segredo `SUPABASE_DB_URL`.
