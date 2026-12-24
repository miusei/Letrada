#!/bin/sh
# Roda os grupos de testes (um grupo = um arquivo testes/teste_<grupo>.py) em paralelo, com um
# trabalhador por núcleo (nproc). Cada trabalhador tem seu navegador, seu servidor do jogo (porta
# própria), seu servidor de salas e seu Supabase de mentira (que vive em cada aparelho do teste),
# e vai pegando da fila o próximo grupo livre, dos mais demorados para os mais rápidos.
#
# Resultado: testes/resultado.txt, uma linha por grupo (falhas com detalhes), em ordem alfabética,
# terminando em FIM. A saída completa, com o tempo de cada teste, fica em testes/resultado-completo.txt.
#
# Uso (de dentro da pasta do projeto):
#   sh testes/tudo.sh                 # todos os grupos (menos zz_auditoria, que só tira fotos)
#   sh testes/tudo.sh basico online   # só esses grupos
#   TRABALHADORES=1 sh testes/tudo.sh # um de cada vez (para medir sem disputa)
cd "$(dirname "$0")/.." || exit 1
SAIDA=testes/resultado.txt
COMPLETO=testes/resultado-completo.txt

# grupos mais demorados primeiro, para os trabalhadores terminarem juntos; os que não estão aqui
# (grupos novos) entram logo depois deles
DEMORADOS="extras servidor_b servidor salas aparencia palavra_do_dia online revisao basico segredos_e_novidades telas"

if [ $# -gt 0 ]; then
  GRUPOS="$*"
else
  GRUPOS=$(ls testes/teste_*.py | sed 's|testes/teste_||; s|\.py$||' | grep -v '^zz_auditoria$')
fi
FILA=""
for g in $DEMORADOS; do
  echo "$GRUPOS" | tr ' ' '\n' | grep -qx "$g" && FILA="$FILA $g"
done
for g in $GRUPOS; do
  echo " $DEMORADOS " | grep -q " $g " || FILA="$FILA $g"
done

# os testes rodam no que o jogador recebe: o pacote (pacote/) é gerado de novo se js/ ou css/ mudaram
if ! python3 ferramentas/juntar.py; then
  printf '%s\n' "juntar: ✗ ferramentas/juntar.py falhou (veja acima); nenhum teste rodou" FIM > "$SAIDA"
  exit 1
fi

N=${TRABALHADORES:-$(nproc 2>/dev/null || echo 2)}
PASTA=$(mktemp -d)
trap 'rm -rf "$PASTA"' EXIT
i=0
while [ "$i" -lt "$N" ]; do
  # shellcheck disable=SC2086
  python3 testes/rodar.py --fila "$PASTA" $FILA > "$PASTA/trabalhador-$i.log" 2>&1 &
  i=$((i + 1))
done
wait

: > "$SAIDA"
: > "$COMPLETO"
for g in $(echo "$GRUPOS" | tr ' ' '\n' | sort); do
  if [ -f "$PASTA/$g.txt" ]; then
    sed "s/^/$g: /" "$PASTA/$g.txt" >> "$COMPLETO"
    grep -A3 "✗\|passaram" "$PASTA/$g.txt" | grep -v "^\s*at " | sed "s/^/$g: /" >> "$SAIDA"
  else       # o trabalhador caiu no meio do grupo: mostra o que deu para ver
    echo "$g: ✗ o grupo não terminou" >> "$SAIDA"
    cat "$PASTA"/trabalhador-*.log "$PASTA/$g.parcial" 2>/dev/null | tail -5 | sed "s/^/$g: /" >> "$SAIDA"
  fi
done
echo FIM >> "$SAIDA"
