#!/bin/sh
# Roda só os grupos de testes afetados pelo que mudou em relação a origin/main (commits do branch,
# mudanças ainda não salvas em commit e arquivos novos). Na dúvida, roda tudo.
#
# Uso (de dentro da pasta do projeto):
#   sh testes/escolher.sh            # escolhe e roda (por testes/tudo.sh, em paralelo)
#   sh testes/escolher.sh --ver      # só mostra os arquivos mudados e os grupos escolhidos
#   BASE=main sh testes/escolher.sh  # compara com outro ponto em vez de origin/main
#
# Mudou supabase/ e há um PostgreSQL configurado (PGHOST)? Roda também supabase/teste/rodar.sh.
# Mudou salas/? Roda também node salas/teste/regras.test.mjs e avisos.test.mjs.
cd "$(dirname "$0")/.." || exit 1
BASE=${BASE:-origin/main}

if ! git rev-parse --verify --quiet "$BASE" >/dev/null; then
  echo "Não achei $BASE: rodando tudo."
  exec sh testes/tudo.sh
fi
ARQUIVOS=$( {
  git diff --name-only "$(git merge-base "$BASE" HEAD)"
  git ls-files --others --exclude-standard
} | sort -u)

TUDO=0
GRUPOS=""
SQL=0
REGRAS=0
junta() { GRUPOS="$GRUPOS $*"; }

for f in $ARQUIVOS; do
  case "$f" in
    # só texto, sem efeito no jogo
    *.md|LICENSE|LICENCAS|CNAME|ads.txt|robots.txt|sitemap.xml|.gitignore|.prettierrc.json|.github/*) ;;
    testes/escolher.sh|testes/requisitos.txt|ferramentas/foto.py|ferramentas/medir.py|ferramentas/ganchos/*) ;;
    # um arquivo de teste: o próprio grupo
    testes/teste_zz_auditoria.py) ;;
    testes/teste_*.py) junta "$(basename "$f" .py | sed 's/^teste_//')" ;;
    # a base dos testes: todos
    testes/*) TUDO=1 ;;
    # o pacote (gerado de js/ e css/, que já escolhem os grupos) e o jeito de gerá-lo
    pacote/*) junta carregamento atualizacao ;;
    ferramentas/juntar.py|ferramentas/pacote.json) TUDO=1 ;;
    # painel
    painel.html|js/painel/*|css/painel.css) junta servidor servidor_b extras notificacoes ;;
    # temas
    css/temas/*|js/temas/*) junta aparencia qualidade servidor_b distopia ;;
    js/aparencia.js|js/efeitos.js) junta aparencia servidor_b segredos_e_novidades extras notificacoes ;;
    # servidor (Supabase) e o servidor de salas
    supabase/*) SQL=1; junta qualidade servidor servidor_b ;;
    ferramentas/divide_estrutura.py|ferramentas/gera_supabase.py) SQL=1; junta qualidade ;;
    salas/*) REGRAS=1; junta salas online extras notificacoes ;;
    js/salas.js|js/online.js|js/convites.js) junta salas online varias_palavras dicas_e_versus mudanca servidor_b ;;
    js/servidor.js|js/torneios.js|js/conquistas.js) junta servidor servidor_b extras palavra_do_dia progresso mudanca notificacoes ;;
    js/promocao.js|js/faixa-promocao.js|css/promocao.css) junta extras servidor servidor_b aparencia celular ;;
    # anúncios e o layout do computador
    js/recompensa.js) junta recompensa dicas_e_versus controles basico ;;
    js/publicidade.js|js/lateral.js) junta computador extras servidor servidor_b aparencia celular carregamento ;;
    css/computador.css) junta computador aparencia qualidade revisao telas basico janelas carregamento ;;
    # Speedrun e o layout do celular
    js/corrida.js|css/corrida.css) junta corrida celular telas ;;
    css/celular.css) junta celular aparencia qualidade revisao telas basico corrida ;;
    js/frase.js|js/imagem.js) junta extras ;;
    js/lembrete.js|js/notificacoes.js) junta extras notificacoes ;;
    js/novidades.js) junta segredos_e_novidades dados ;;
    js/avisos.js|js/servicos.js) junta servidor servidor_b extras segredos_e_novidades mudanca ;;
    sw.js|versao.json|manifest.webmanifest) junta atualizacao dados carregamento notificacoes ;;
    significados.json) junta verbetes dados ;;
    privacidade.html) junta servidor_b ;;
    icones/*) junta dados ;;
    # estilos gerais: telas e aparência
    css/*) junta aparencia qualidade revisao telas basico ;;
    # o resto (jogo.js, tela.js, index.html, listas de palavras…) mexe em tudo
    *) TUDO=1 ;;
  esac
done

# toda mudança de código passa também pelos grupos rápidos de conferência (eslint, dados)
[ -n "$GRUPOS" ] && junta qualidade dados
GRUPOS=$(echo "$GRUPOS" | tr ' ' '\n' | grep . | sort -u | while read -r g; do
  if [ -f "testes/teste_$g.py" ]; then echo "$g"; fi
done | tr '\n' ' ')

echo "Mudou (contra $BASE):"
if [ -n "$ARQUIVOS" ]; then echo "$ARQUIVOS" | sed 's/^/  /'; else echo "  nada"; fi
if [ "$TUDO" = 1 ]; then
  echo "Grupos: todos"
elif [ -n "$GRUPOS" ]; then
  echo "Grupos: $GRUPOS"
else
  echo "Grupos: nenhum"
fi
[ "$SQL" = 1 ] && echo "Testes do SQL: sim"
[ "$REGRAS" = 1 ] && echo "Regras do servidor de salas: sim"
[ "$1" = "--ver" ] && exit 0

falhou=0
if [ "$REGRAS" = 1 ]; then
  node salas/teste/regras.test.mjs || falhou=1
  node --disable-warning=ExperimentalWarning salas/teste/avisos.test.mjs || falhou=1
fi
if [ "$SQL" = 1 ]; then
  if [ -n "$PGHOST" ]; then
    sh supabase/teste/rodar.sh || falhou=1
  else
    echo "Testes do SQL: pulados (sem PGHOST; veja supabase/teste/rodar.sh)"
  fi
fi
if [ "$TUDO" = 1 ]; then
  sh testes/tudo.sh
elif [ -n "$GRUPOS" ]; then
  # shellcheck disable=SC2086
  sh testes/tudo.sh $GRUPOS
else
  exit $falhou
fi
cat testes/resultado.txt
grep -q "✗" testes/resultado.txt && falhou=1
exit $falhou
