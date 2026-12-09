"""
Letrada: baixa a lista completa de Pokémon da PokéAPI (https://pokeapi.co) e gera pokemon.json.

Como usar (precisa de Python 3 e internet, não precisa instalar nada):
    python baixar_pokemon.py

O arquivo pokemon.json aparece na mesma pasta. Coloque-o na raiz do repositório,
ao lado do index.html, e o tema Pokémon passa a usar todos os Pokémon.

O script respeita a política de uso da PokéAPI: guarda cada resposta em cache
(pasta cache_pokeapi) e espera um pouco entre as chamadas. Se a internet cair
no meio, rode de novo: ele continua de onde parou.
"""
import json
import os
import sys
import time
import urllib.request

API = "https://pokeapi.co/api/v2"
PASTA_CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cache_pokeapi")
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pokemon.json")
PAUSA = 0.15  # segundos entre chamadas novas

TIPOS = {
    "normal": "Normal", "fire": "Fogo", "water": "Água", "grass": "Planta", "electric": "Elétrico",
    "ice": "Gelo", "fighting": "Lutador", "poison": "Veneno", "ground": "Terra", "flying": "Voador",
    "psychic": "Psíquico", "bug": "Inseto", "rock": "Pedra", "ghost": "Fantasma", "dragon": "Dragão",
    "dark": "Noturno", "steel": "Aço", "fairy": "Fada", "stellar": "Estelar",
}
GERACOES = {"generation-i": 1, "generation-ii": 2, "generation-iii": 3, "generation-iv": 4,
            "generation-v": 5, "generation-vi": 6, "generation-vii": 7, "generation-viii": 8,
            "generation-ix": 9, "generation-x": 10}


def buscar(caminho):
    """Busca um endereço da API, usando o cache quando já foi baixado."""
    os.makedirs(PASTA_CACHE, exist_ok=True)
    arquivo = os.path.join(PASTA_CACHE, caminho.strip("/").replace("/", "_").replace("?", "_") + ".json")
    if os.path.exists(arquivo):
        with open(arquivo, encoding="utf-8") as f:
            return json.load(f)
    url = caminho if caminho.startswith("http") else API + caminho
    for tentativa in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Letrada/1.0 (jogo de palavras de fã)"})
            with urllib.request.urlopen(req, timeout=30) as r:
                dados = json.loads(r.read().decode("utf-8"))
            break
        except Exception as erro:
            if tentativa == 3:
                raise
            print(f"  falhou ({erro}), tentando de novo…")
            time.sleep(2 * (tentativa + 1))
    with open(arquivo, "w", encoding="utf-8") as f:
        json.dump(dados, f)
    time.sleep(PAUSA)
    return dados


def nome_em(lista, idioma):
    for item in lista:
        if item["language"]["name"] == idioma:
            return item["name"]
    return None


def main():
    especies = buscar("/pokemon-species?limit=5000")["results"]
    total = len(especies)
    print(f"{total} espécies encontradas. Baixando detalhes…")
    saida = []
    for i, e in enumerate(especies, 1):
        sp = buscar(e["url"])
        padrao = next(v for v in sp["varieties"] if v["is_default"])
        pk = buscar(padrao["pokemon"]["url"])
        # os nomes dos Pokémon são os mesmos em português; usamos o nome oficial em inglês
        nome = nome_em(sp["names"], "en") or sp["name"].title()
        evolui_de = None
        if sp.get("evolves_from_species"):
            anterior = buscar(sp["evolves_from_species"]["url"])
            evolui_de = nome_em(anterior["names"], "en") or anterior["name"].title()
        saida.append({
            "id": sp["id"],
            "nome": nome,
            "geracao": GERACOES.get(sp["generation"]["name"], 0),
            "tipos": [TIPOS.get(t["type"]["name"], t["type"]["name"].title()) for t in sorted(pk["types"], key=lambda t: t["slot"])],
            "evolui_de": evolui_de,
        })
        if i % 50 == 0 or i == total:
            print(f"  {i}/{total}")
    saida.sort(key=lambda p: p["id"])
    with open(SAIDA, "w", encoding="utf-8") as f:
        json.dump(saida, f, ensure_ascii=False, indent=1)
    print(f"Pronto: {len(saida)} Pokémon salvos em {SAIDA}")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit("\nInterrompido. Rode de novo para continuar de onde parou.")
