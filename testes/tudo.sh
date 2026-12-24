#!/bin/sh
# Roda todos os testes em 3 filas paralelas (mais ou menos o mesmo tempo cada).
# Resultado: uma linha por área em testes/resultado.txt (falhas com detalhes), terminando em FIM.
# Uso: sh testes/tudo.sh    (de dentro da pasta do projeto)
cd "$(dirname "$0")/.." || exit 1
SAIDA=testes/resultado.txt
: > "$SAIDA"
fila() {
  for area in "$@"; do
    python3 testes/rodar.py "$area ›" 2>&1 | grep -A3 "✗\|passaram" | grep -v "^\s*at " | sed "s/^/$area: /" >> "$SAIDA"
  done
}
fila servidor qualidade dados carregamento verbetes aparencia progresso dicas_e_versus &
fila servidor_b atualizacao telas segredos_e_novidades salas mudanca extras &
fila palavra_do_dia revisao online basico varias_palavras corrida &
wait
echo FIM >> "$SAIDA"
