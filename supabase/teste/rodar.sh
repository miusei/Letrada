#!/bin/sh
# Testa o servidor num PostgreSQL local, com um "Supabase de mentira" (simula_supabase.sql).
# Uso: PGHOST=... PGPORT=... PGUSER=postgres sh supabase/teste/rodar.sh   (precisa de um banco vazio)
set -e
cd "$(dirname "$0")/.."
[ -f diarias.sql ] || python3 ../ferramentas/gera_supabase.py
python3 ../ferramentas/divide_estrutura.py >/dev/null      # roda as partes, como no Supabase
for f in teste/simula_supabase.sql estrutura-parte*.sql palavras.sql bloqueadas.sql diarias.sql teste/teste.sql teste/notificacoes.sql teste/amigos.sql; do
  psql -q -X -v ON_ERROR_STOP=1 -f "$f"
done
# A estrutura e a lista de palavras precisam poder ser aplicadas de novo num banco já com dados
# (é o que a Action "Estrutura do servidor" faz a cada mudança): reaplica duas vezes, na mesma
# ordem da Action (estrutura em transação única, depois palavras.sql, que tem a própria).
for vez in 1 2; do
  PGOPTIONS='-c client_min_messages=warning' psql -q -X -v ON_ERROR_STOP=1 --single-transaction -f estrutura.sql >/dev/null
  PGOPTIONS='-c client_min_messages=warning' psql -q -X -v ON_ERROR_STOP=1 --single-transaction -f notificacoes.sql >/dev/null   # o arquivo de colar à mão
  PGOPTIONS='-c client_min_messages=warning' psql -q -X -v ON_ERROR_STOP=1 -f palavras.sql >/dev/null
done
echo "Estrutura, notificacoes.sql e palavras reaplicadas duas vezes sem erro."
