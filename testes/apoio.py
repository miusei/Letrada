"""Ferramentas compartilhadas pelos testes do Letrada.

Cada teste recebe um objeto `t` (a classe Teste abaixo) com atalhos para abrir
o jogo num navegador de verdade (Chromium, via Playwright), digitar palpites,
fixar a data e conferir resultados. Se a página tiver qualquer erro de
JavaScript, o teste falha automaticamente.
"""
import os
import re

PASTA = os.path.dirname(os.path.abspath(__file__))
MOCK_PEERJS = open(os.path.join(PASTA, "mock_peerjs.js"), encoding="utf-8").read()
MOCK_SUPABASE = open(os.path.join(os.path.dirname(__file__), "mock_supabase.js"), encoding="utf-8").read()

# Jogador que já conhece o jogo: sem "Como jogar" e sem aviso de novidades.
JA_JOGOU = ("localStorage.setItem('palpite:seen','true');"
            "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));")


def data_fixa(iso):
    """Script que faz o navegador achar que agora é `iso` (ex.: '2026-12-10T09:00:00-03:00')."""
    return f"""(()=>{{const R=Date, base=new R('{iso}').getTime(), t0=R.now();
    class F extends R{{constructor(...a){{ if(!a.length) super(base+(R.now()-t0)); else super(...a);}}
      static now(){{return base+(R.now()-t0);}}}}
    window.Date=F;}})();"""



def _servidor_de_salas(url):
    """Entrega o config.js com ROOMS.url trocado (vazio: o online dos testes usa o PeerJS de mentira;
    ou o servidor de salas local de teste_salas.py) e sem a unidade de anúncio (os testes de
    anúncio põem uma de mentira). Nada sai da máquina."""
    def trocar(rota):
        resposta = rota.fetch()
        texto = re.sub(r"url: 'wss://[^']*'", f"url: '{url}'", resposta.text())
        rota.fulfill(response=resposta, body=re.sub(r"slot: '[0-9]*'", "slot: ''", texto))
    return trocar

class Falhou(AssertionError):
    pass


class Teste:
    def __init__(self, navegador, url):
        self.navegador = navegador
        self.url = url
        self.erros = []
        self.contextos = []

    # ---------- abrir o jogo ----------
    def contexto(self, largura=390, altura=844, data=None, armazenamento=JA_JOGOU, online=False, salas="", **opcoes):
        """Um "aparelho" novo (sem nada salvo). Use .pagina(ctx) para abrir o jogo nele."""
        # bypass_csp: a política de segurança do site proíbe "eval", que o Playwright usa em wait_for_function
        ctx = self.navegador.new_context(viewport={"width": largura, "height": altura}, bypass_csp=True, **opcoes)
        if data:
            ctx.add_init_script(data_fixa(data))
        if online:
            ctx.add_init_script(MOCK_PEERJS)
        if armazenamento:
            ctx.add_init_script(armazenamento)
        ctx.add_init_script(MOCK_SUPABASE)        # nenhum teste fala com o servidor de verdade
        # nem com o servidor de salas de verdade: o online usa o PeerJS de mentira, e
        # teste_salas.py aponta ROOMS.url para o servidor de salas local
        ctx.route("**/js/config.js", _servidor_de_salas(salas))
        self.contextos.append(ctx)
        return ctx

    # o jogo está pronto: partida montada, lista de palavras carregada e animação de abertura terminada
    PRONTO = ("() => typeof game !== 'undefined' && game && typeof fullDictionary !== 'undefined' && fullDictionary !== null"
              " && !(typeof runningIntro !== 'undefined' && runningIntro) && !(typeof animating !== 'undefined' && animating)")

    def pagina(self, ctx=None, esperar=None, inicio=False, **opcoes):
        """Abre o jogo e espera ficar pronto (em vez de um tempo fixo; esperar=ms força um tempo fixo).
        O jogo abre na Palavra do dia; os testes começam no Clássico, a não ser
        que peçam inicio=True (para testar a tela de início como ela é)."""
        ctx = ctx or self.contexto(**opcoes)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: self.erros.append(str(e)))
        pg.goto(self.url)
        if esperar is None:
            pg.wait_for_function(self.PRONTO, timeout=15000, polling=50)
            pg.wait_for_timeout(400)          # janelas que abrem logo depois (novidades, avisos)
        else:
            pg.wait_for_timeout(esperar)
        if not inicio and pg.evaluate("typeof game !== 'undefined' && game && game.mode === 'daily' && !game.g.length"):
            pg.evaluate("setMode('classic')")
            pg.wait_for_timeout(200)
        return pg

    # ---------- jogar ----------
    @staticmethod
    def palpitar(pg, palavra, esperar=2600):
        pg.keyboard.type(palavra)
        pg.keyboard.press("Enter")
        pg.wait_for_timeout(esperar)

    @staticmethod
    def resposta(pg, tabuleiro=0):
        if pg.evaluate("game.mode === 'daily' && game.srv"):      # Palavra do dia: está no servidor (de mentira)
            return pg.evaluate("__mockSrv.answerFor(game.day).n")
        return pg.evaluate(f"boardAnswer({tabuleiro}).n")

    @staticmethod
    def outra_palavra(pg, tamanho=None, exceto=()):
        """Uma palavra válida que não é nenhuma das respostas da partida nem já foi tentada
        (o jogo recusa palavra repetida)."""
        exc = list(exceto) or pg.evaluate("allAnswers().map(x => x.n)") + [Teste.resposta(pg)]
        exc = exc + pg.evaluate("(game && game.g) || []")
        tam = tamanho or pg.evaluate("game.L")
        return pg.evaluate(
            f"WORD_SOURCES.classic.items.find(x => x.n.length === {tam} && !{exc!r}.includes(x.n)).n")

    @staticmethod
    def texto_modal(pg):
        return pg.inner_text("#md") if pg.evaluate("isModalOpen()") else ""

    # ---------- conferir ----------
    @staticmethod
    def confere(condicao, mensagem):
        if not condicao:
            raise Falhou(mensagem)

    def igual(self, obtido, esperado, mensagem):
        self.confere(obtido == esperado, f"{mensagem}: esperava {esperado!r}, veio {obtido!r}")

    def fechar(self):
        for ctx in self.contextos:
            try:
                ctx.close()
            except Exception:
                pass
        if self.erros:
            raise Falhou("erro de JavaScript na página: " + " | ".join(self.erros[:3]))
