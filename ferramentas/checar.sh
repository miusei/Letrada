#!/bin/sh
# Confere o código antes de publicar: estilo do JavaScript (eslint), pacote em dia com js/ e css/
# (ferramentas/juntar.py --conferir), formatação do CSS (prettier) e, se pedir, os testes de uma área ou todos.
#
#   sh ferramentas/checar.sh              # só eslint + prettier (segundos)
#   sh ferramentas/checar.sh online       # + testes cujo nome tem "online"
#   sh ferramentas/checar.sh tudo         # + todos os testes, em paralelo (uns 5 minutos)
#
# Usa eslint e prettier instalados (npm i -g eslint prettier) ou via npx.
cd "$(dirname "$0")/.." || exit 1
rodar() { if command -v "$1" >/dev/null 2>&1; then "$@"; else npx --yes "$@"; fi; }
falhou=0
rodar eslint js sw.js salas testes/mock_supabase.js || falhou=1
python3 ferramentas/juntar.py --conferir || falhou=1
rodar prettier --check "css/*.css" "css/temas/*.css" >/dev/null || { echo "CSS fora do formato: rode prettier --write css/*.css css/temas/*.css"; falhou=1; }
[ "$falhou" = 0 ] && echo "eslint, pacote e prettier: ok"
if [ "$1" = "tudo" ]; then
  sh testes/tudo.sh && grep -v "✓" testes/resultado.txt | grep -v ": $"
elif [ -n "$1" ]; then
  python3 testes/rodar.py "$1" | tail -3
fi
exit $falhou
