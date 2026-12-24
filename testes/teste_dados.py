"""Conferências nos arquivos de dados, sem abrir o navegador."""
import json
import os
import re
import subprocess
import sys
import unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "ferramentas"))
from filtra_palavras import bloqueadas, so_palpite  # noqa: E402


def ler(caminho):
    with open(os.path.join(RAIZ, caminho), encoding="utf-8") as f:
        return f.read()


def normalizar(palavra):
    return "".join(c for c in unicodedata.normalize("NFD", palavra) if unicodedata.category(c) != "Mn").upper()


def teste_listas_de_palavras(t):
    """palavras.json, Palavra do dia, palavras excluídas e nomes de pessoas."""
    dados = json.loads(ler("palavras.json"))
    respostas = [w.rstrip("*") for w in dados["respostas"].split()]
    t.confere(len(respostas) > 5000, "poucas respostas no palavras.json")
    t.igual(len(respostas), len(set(map(normalizar, respostas))), "respostas repetidas")
    for tamanho, sequencia in dados["aceitas"].items():
        t.igual(len(sequencia) % int(tamanho), 0, f"lista de {tamanho} letras com tamanho quebrado")
    for tamanho in dados.get("extras", []):
        extra = json.loads(ler(f"palavras-{tamanho}.json"))["aceitas"]
        t.igual(len(extra) % tamanho, 0, f"palavras-{tamanho}.json com tamanho quebrado")

    # Palavra do dia: as candidatas não vão para o jogo
    diarias = ler("ferramentas/diarias.txt").split()
    t.confere("diarias" not in dados, "candidatas do dia não podem ir no jogo")
    t.confere(len(diarias) >= 1000, "lista da Palavra do dia curta demais")
    t.confere(all(len(normalizar(w)) == 5 for w in diarias), "Palavra do dia fora de 5 letras")
    t.igual(len(diarias), len(set(diarias)), "Palavra do dia repetida")

    # palavras tiradas das respostas (as duas listas do gerador)
    fora = set()
    for bloco in re.findall(r'RESPOSTAS_FORA\|?=set\("""(.*?)"""', ler("ferramentas/gera_palavras.py"), re.S):
        fora |= set(bloco.split())
    unicas = set(respostas)
    sobrando = sorted(fora & unicas)
    t.confere(not sobrando, f"palavras excluídas ainda saem como resposta: {sobrando[:10]}")
    nomes = {"nando", "caio", "paulo", "josé", "tiago", "lúcia", "chico", "maria", "pedro", "lucas"}
    t.igual(sorted(unicas & nomes), [], "nomes de pessoas não podem ser resposta")
    t.confere({"clara", "glória", "lima", "pele", "violeta"} <= unicas, "palavras comuns que também são nomes continuam")


# Listas que o jogo monta no navegador: palpites aceitos sem o palavras.json (com as flexões
# geradas) e o que pode sair como resposta (lista embutida do Clássico, Comidas, Lugares e as
# palavras do Modo Frase).
LISTAS_DO_JS = """
const vm = require('vm'), fs = require('fs');
const ler = f => fs.readFileSync(process.argv[1] + '/js/' + f, 'utf8');
const ctx = {};
vm.runInNewContext(['config.js', 'util.js', 'dados.js', 'frase.js'].map(ler).join('\\n') +
  ';this.r={ aceitas: [...FALLBACK_ACCEPTED], respostas: [...CLASSIC_FALLBACK.map(x => x.n), ...FOOD.map(x => x.n), ...PLACES.map(x => x.n),' +
  '...FRASES.flatMap(f => f[0].split(/[^A-Za-zÀ-ÿ]+/).filter(Boolean).map(normalizeWord))] };', ctx);
console.log(JSON.stringify(ctx.r));
"""


def teste_sinonimos_dos_verbetes(t):
    """Sinônimos e antônimos sem o marcador de acepção ("De 1:") nem pedaços de rótulo."""
    verbetes = json.loads(ler("significados.json"))["verbetes"]
    ruins = [(chave, termo) for chave, v in verbetes.items() for campo in ("sin", "ant") for termo in v.get(campo, [])
             if re.search(r"\bDe \d", termo) or termo.count("(") != termo.count(")") or termo.endswith(":") or not termo.strip()]
    t.igual(ruins, [], "sinônimo ou antônimo com lixo do Wikcionário (rode ferramentas/baixar_verbetes.py --limpar)")
    repetidos = [chave for chave, v in verbetes.items() for campo in ("sin", "ant") if len(v.get(campo, [])) != len(set(v.get(campo, [])))]
    t.igual(repetidos, [], "sinônimo repetido no mesmo verbete")


def _empacotadas(sequencia, tamanho):
    return {sequencia[i:i + tamanho] for i in range(0, len(sequencia), tamanho)}


def _listas_do_jogo(t):
    """(palpites aceitos, respostas): cada um é {nome da lista: conjunto de palavras normalizadas}."""
    dados = json.loads(ler("palavras.json"))
    aceitas, respostas = {}, {}
    for tamanho, sequencia in dados["aceitas"].items():
        aceitas[f"aceitas de {tamanho} letras"] = _empacotadas(sequencia, int(tamanho))
    for tamanho in dados.get("extras", []):
        aceitas[f"palavras-{tamanho}.json"] = _empacotadas(json.loads(ler(f"palavras-{tamanho}.json"))["aceitas"], tamanho)
    sql = re.search(r"select (\S+)::text as t", ler("supabase/palavras.sql")).group(1).strip("'")
    aceitas["supabase/palavras.sql"] = _empacotadas(sql, 5)
    respostas["respostas do Clássico"] = {normalizar(w.rstrip("*")) for w in dados["respostas"].split()}
    respostas["ferramentas/diarias.txt"] = {normalizar(w) for w in ler("ferramentas/diarias.txt").split()}
    respostas["significados.json"] = set(json.loads(ler("significados.json"))["verbetes"])
    respostas["salas/src/respostas.js"] = set(re.findall(r'"([A-Z]+)"', ler("salas/src/respostas.js")))
    r = subprocess.run(["node", "-e", LISTAS_DO_JS, RAIZ], capture_output=True, text=True)
    t.igual(r.returncode, 0, f"não deu para ler as listas do js: {r.stderr[-300:]}")
    js = json.loads(r.stdout or "{}")
    aceitas["palpites embutidos (js/dados.js)"] = set(js.get("aceitas", []))
    respostas["respostas do js (embutidas, Comidas, Lugares, Frase)"] = set(js.get("respostas", []))
    return aceitas, respostas


def teste_palavras_bloqueadas_e_so_palpite(t):
    """bloqueio.txt: em lista nenhuma. so-palpite.txt: aceitas como palpite, nunca como resposta."""
    fora, so = bloqueadas(), so_palpite()
    t.confere(len(fora) > 100, "lista de bloqueio vazia ou curta demais")
    t.confere(so, "lista só de palpite vazia")
    t.igual(len(fora & so), 0, "palavra ao mesmo tempo em bloqueio.txt e em so-palpite.txt")
    aceitas, respostas = _listas_do_jogo(t)
    # a contagem basta: o nome das palavras não precisa aparecer no resultado dos testes
    for nome, palavras in {**aceitas, **respostas}.items():
        t.igual(len(palavras & fora), 0, f"palavras bloqueadas em {nome} (rode python ferramentas/filtra_palavras.py)")
    for nome, palavras in respostas.items():
        t.igual(len(palavras & so), 0, f"palavras só de palpite em {nome}, que dá respostas (rode python ferramentas/filtra_palavras.py)")
    completas = set().union(*(p for n, p in aceitas.items() if not n.startswith("palpites embutidos") and n != "supabase/palavras.sql"))
    t.igual(len(so - completas), 0, "palavras só de palpite que faltam nos palpites aceitos (palavras*.json)")
    t.igual(len({w for w in so if len(w) == 5} - aceitas["supabase/palavras.sql"]), 0,
            "palavras só de palpite de 5 letras que o servidor recusaria (rode python ferramentas/gera_supabase.py)")
    t.confere({"PINTO", "FRESCO"} <= aceitas["palpites embutidos (js/dados.js)"], "antes da lista completa chegar, PINTO (eu pinto) e FRESCO valem")
    duvidosas = set(re.sub(r"[^A-Z]", "", w) for linha in ler("ferramentas/duvidosas.txt").splitlines()
                    for w in linha.split("#", 1)[0].split())
    t.igual(len(duvidosas & (fora | so)), 0, "palavra de duvidosas.txt também em bloqueio.txt ou so-palpite.txt")
    t.igual(subprocess.run([sys.executable, os.path.join(RAIZ, "ferramentas", "filtra_palavras.py"), "--conferir"],
                           capture_output=True, text=True).returncode, 0, "filtra_palavras.py --conferir: listas fora do dia")


def teste_arquivos_de_publicacao(t):
    """sw.js, versão e novidades prontos para publicar."""
    sw = ler("sw.js")
    arquivos = re.findall(r"'([^']+\.(?:html|json|js|css|png|svg|webmanifest|woff2|txt))'", sw)
    faltando = [a for a in arquivos if not os.path.exists(os.path.join(RAIZ, a))]
    t.confere(not faltando, f"o sw.js guarda arquivos que não existem: {faltando}")
    # tudo o que a abertura pede (e as partes que chegam sob demanda) precisa estar guardado, para abrir sem internet
    index = ler("index.html")
    abertura = re.findall(r'(?:src|href)="((?:js|css|fontes|pacote)/[^"]+)"', index)
    sob_demanda = [f"js/{m}.js" for m in re.findall(r"^\s+(\w+): \[", ler("js/modulos.js").split("LAZY_MODULES = {")[1].split("};")[0], re.M)]
    t.confere(sob_demanda, "js/modulos.js sem partes sob demanda")
    t.igual([a for a in abertura + sob_demanda if a not in arquivos], [], "arquivos do index.html que o sw.js não guarda")
    # o que já vem no pacote (ferramentas/pacote.json) não é baixado de novo à toa na instalação
    lista = json.loads(ler("ferramentas/pacote.json"))
    no_pacote = lista["js"]["arquivos"] + lista["css"]["arquivos"]
    t.igual([a for a in arquivos if a in no_pacote], [], "o sw.js guarda arquivos que já vêm no pacote")
    t.confere({"pacote/letrada.js", "pacote/letrada.css"} <= set(abertura), "o index.html carrega os pacotes")
    t.confere(re.search(r"VERSAO = 'letrada-\d+\.\d+\.\d+'", sw), "o sw.js precisa de uma VERSAO no formato letrada-1.2.3")
    versao = json.loads(ler("versao.json"))["versao"]
    t.confere(re.fullmatch(r"\d+\.\d+\.\d+", versao), f"versão fora do formato 1.2.3: {versao!r}")
    t.igual(re.search(r"VERSAO = 'letrada-([^']+)'", sw).group(1), versao, "a versão do sw.js precisa ser a mesma do versao.json")
    datas = re.findall(r"data: '([^']+)'", ler("js/novidades.js"))
    t.confere(datas, "nenhuma novidade encontrada")
    t.igual(datas, sorted(datas, reverse=True), "as novidades devem estar da mais nova para a mais antiga")
