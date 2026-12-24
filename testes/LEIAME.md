# Testes do Letrada

Testes automáticos que abrem o jogo num navegador de verdade (Chromium, sem janela) e jogam partidas: Clássico, Palavra do dia, Dupla e Quadra, coop e versus (inclusive online, com duas abas), dicas, segredos, novidades, telas de vários tamanhos e a conferência dos arquivos de dados.

## Rodar no seu computador

Uma vez só, para instalar:

```
pip install -r testes/requisitos.txt
python -m playwright install chromium
```

Depois, na pasta do projeto:

```
python testes/rodar.py            # todos (uns 5 minutos)
python testes/rodar.py diaria     # só os que têm "diaria" no nome
```

Cada teste aparece com ✓ ou ✗. Se algum falhar, a mensagem diz o que era esperado e o que aconteceu.

## No GitHub

A cada envio para o repositório, o GitHub roda todos os testes sozinho (aba **Actions**). Um ✓ verde ao lado do envio quer dizer que tudo passou; um ✗ vermelho mostra qual teste quebrou. O site continua sendo publicado de qualquer jeito: os testes só avisam.

## Arquivos

| Arquivo | O que testa |
|---|---|
| `teste_basico.py` | Vitória, derrota, palpite inválido, seletor de tamanho, nova partida, corrigir letra |
| `teste_palavra_do_dia.py` | Mesma palavra para todos, progresso salvo, horário de Brasília, virada da meia-noite, sequência, datas especiais |
| `teste_varias_palavras.py` | Dupla, Quadra, coop e versus com várias palavras |
| `teste_online.py` | Coop e versus online entre duas abas |
| `teste_salas.py` | Online pelo servidor de salas (local, mesmas regras da Cloudflare): partidas, quedas e reconexões |
| `teste_mudanca.py` | Mudança de endereço: do antigo para o oficial com o progresso junto, escolha quando há progresso nos dois |
| `teste_corrida.py` | Modo Speedrun: cronômetro na primeira letra, divisões, recordes, sem servidor, layout no celular |
| `teste_extras.py` | Modo Frase, compartilhar como imagem, lembrete diário (com o servidor de salas local), erros automáticos e limites grátis no painel |
| `teste_dicas_e_versus.py` | Efeito das dicas e pontuação do versus |
| `teste_segredos_e_novidades.py` | Palavras com efeito escondido e o aviso de novidades |
| `teste_telas.py` | O tabuleiro cabe na tela em celular, tablet e PC |
| `teste_atualizacao.py` | Aviso de versão nova e número da versão |
| `teste_aparencia.py` | Temas, animações e sons; "Reduzir animações" desliga a chuva do Terminal |
| `teste_dados.py` | palavras.json, Palavra do dia, sw.js e novidades.js bem formados |

`apoio.py` tem os atalhos usados pelos testes e sobe, quando um teste pede `online=True`, o servidor de salas local (mesmas regras do da Cloudflare); `rodar.py` é o executor.

## Escrevendo um teste novo

Crie uma função que começa com `teste_` num desses arquivos (ou num arquivo novo `teste_algo.py`). Ela recebe `t`:

```python
def teste_acertar_de_primeira(t):
    pg = t.pagina()                          # abre o jogo
    t.palpitar(pg, t.resposta(pg))           # digita a resposta
    t.confere(pg.evaluate("game.won"), "deveria ter ganhado")
```
