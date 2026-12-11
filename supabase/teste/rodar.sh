#!/bin/sh
# Testa o servidor num PostgreSQL local, com um "Supabase de mentira" (simula_supabase.sql).
# Uso: PGHOST=... PGPORT=... PGUSER=postgres sh supabase/teste/rodar.sh   (precisa de um banco vazio)
set -e
cd "$(dirname "$0")/.."
[ -f diarias.sql ] || python3 ../ferramentas/gera_supabase.py
for f in teste/simula_supabase.sql estrutura.sql palavras.sql bloqueadas.sql diarias.sql teste/teste.sql; do
  psql -q -v ON_ERROR_STOP=1 -f "$f"
done
