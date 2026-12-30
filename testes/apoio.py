"""Ferramentas compartilhadas pelos testes do Letrada.

Cada teste recebe um objeto `t` (a classe Teste abaixo) com atalhos para abrir
o jogo num navegador de verdade (Chromium, via Playwright), digitar palpites,
fixar a data e conferir resultados. Se a página tiver qualquer erro de
JavaScript, o teste falha automaticamente.
"""
import atexit
import json
import os
import re
import socket
import subprocess
import time
import urllib.request

from playwright.sync_api import Error as ErroPlaywright, Page

PASTA = os.path.dirname(os.path.abspath(__file__))
MOCK_SUPABASE = open(os.path.join(PASTA, "mock_supabase.js"), encoding="utf-8").read()
RAPIDO_JS = open(os.path.join(PASTA, "rapido.js"), encoding="utf-8").read()

# Modo rápido (padrão): animações quase instantâneas e esperas que terminam quando a página assenta.
# LETRADA_RAPIDO=0 desliga em tudo (para comparar); t.rapido = False desliga num teste só.
RAPIDO_PADRAO = os.environ.get("LETRADA_RAPIDO", "1") != "0"

# Data de todos os testes que não pedem uma: um dia comum, sem tema de data (Natal, Ano-Novo...),
# para o resultado não mudar conforme o dia em que a suíte roda. data=False usa o relógio de verdade.
DATA_PADRAO = "2026-12-15T12:00:00-03:00"

# Jogador que já conhece o jogo: sem "Como jogar", sem aviso de novidades, sem o tour dos ícones
# e sem a confirmação da primeira dica (já marcou "Não perguntar de novo").
JA_JOGOU = ("localStorage.setItem('palpite:seen','true');"
            "localStorage.setItem('palpite:newsSeen',JSON.stringify('2099-01-01'));"
            "localStorage.setItem('palpite:dicaSemPerguntar','true');")


# Endereços de fora (o script do AdSense no <head>, o Google Sign-In...): nenhum teste depende deles e
# cada máquina os recebia de um jeito (num computador sem acesso, nada carrega; no GitHub, o script
# do Google carregava e acrescentava à página os próprios elementos ins.adsbygoogle, e os testes que
# contam anúncios viam um a mais). Bloqueados em todo aparelho, a suíte vê sempre a mesma página
# (como com bloqueador de anúncios) e nunca manda pedido de anúncio de verdade para a conta do site.
# Um teste pode entregar algo num endereço de fora com ctx.route depois de t.contexto() (vale o último).
FORA = re.compile(r"^https?://(?!(127\.0\.0\.1|localhost|\[::1\])(:\d+)?/)")


def data_fixa(iso):
    """Script que faz o navegador achar que agora é `iso` (ex.: '2026-12-10T09:00:00-03:00')."""
    return f"""(()=>{{const R=Date, base=new R('{iso}').getTime(), t0=R.now();
    class F extends R{{constructor(...a){{ if(!a.length) super(base+(R.now()-t0)); else super(...a);}}
      static now(){{return base+(R.now()-t0);}}}}
    window.Date=F;}})();"""



_sala_local = {}


def servidor_de_salas_local():
    """Endereço (ws://) de um servidor de salas local, com as mesmas regras do da Cloudflare
    (salas/teste/servidor-local.mjs). Sobe um só por execução, na primeira vez que um teste pede."""
    if "url" not in _sala_local:
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            porta = s.getsockname()[1]
        proc = subprocess.Popen(["node", "--disable-warning=ExperimentalWarning", os.path.join(os.path.dirname(PASTA), "salas", "teste", "servidor-local.mjs"), str(porta)],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        atexit.register(proc.kill)
        proc.stdout.readline()                       # "pronto"
        _sala_local["url"] = f"ws://127.0.0.1:{porta}"
    return _sala_local["url"]


# Os scripts da abertura chegam num pacote só (ferramentas/juntar.py), com o js/config.js dentro, já encolhido.
PACOTE_JS = "pacote/letrada.js"


def trocar_config(texto, salas=""):
    """O código do pacote (ou do js/config.js) com ROOMS.url trocado por `salas` e sem os blocos de anúncio (ADS.slot e ADS.slots)."""
    texto = re.sub(r"""url:\s*(['"])wss://[^'"]*\1""", lambda m: f"url:'{salas}'", texto)
    texto = re.sub(r"""(lateral|artigo1|artigo2|celular|janelas):\s*(['"])[0-9]*\2""", r"\1:''", texto)  # ADS.slots
    return re.sub(r"""slot:\s*(['"])[0-9]*\1""", "slot:''", texto)


def _servidor_de_salas(url):
    """Entrega o pacote com ROOMS.url trocado (vazio: sem modo online; ou um servidor de salas
    local) e sem a unidade de anúncio (os testes de anúncio põem uma de mentira). Nada sai da máquina."""
    def trocar(rota):
        resposta = rota.fetch()
        rota.fulfill(response=resposta, body=trocar_config(resposta.text(), url))
    return trocar

class Falhou(AssertionError):
    pass


# ---------- esperas ----------
_esperar_relogio = Page.wait_for_timeout          # a espera fixa original do Playwright
_teste_do_contexto = {}                           # contexto → Teste (para saber se está no modo rápido)
_ASSENTOU = "([prazo, soCurtos]) => !window.__letradaAssentou || window.__letradaAssentou(prazo, soCurtos)"


def _assentou(paginas, prazo, so_curtos, condicao):
    if condicao:
        try:
            if not paginas[0].evaluate(condicao):
                return False
        except ErroPlaywright:
            return False
    for pg in paginas:
        if pg.is_closed():
            continue
        try:
            if not pg.evaluate(_ASSENTOU, [prazo, so_curtos]):
                return False
        except ErroPlaywright:              # recarregando ou navegando: ainda não assentou
            return False
    return True


def esperar_assentar(pg, ms, so_curtos=False, condicao=None):
    """Espera até a página (e as outras abas do mesmo teste) assentar, no máximo `ms`.
    Assentar: os setTimeout que venceriam dentro de `ms` já rodaram, nenhum pedido de rede no ar,
    servidor de salas quieto e nenhuma animação finita rodando. Assim, tudo o que uma espera fixa
    de `ms` deixaria acontecer acontece, sem sobrar tempo parado. so_curtos=True ignora os
    setTimeout longos (avisos que somem sozinhos, enfeites): usado depois de um palpite.
    condicao: expressão JS que também precisa ser verdadeira em `pg`."""
    teste = _teste_do_contexto.get(pg.context)
    paginas = [pg] + [p for p in teste.paginas() if p != pg] if teste else [pg]
    fim = time.time() * 1000 + ms
    while True:
        if _assentou(paginas, fim, so_curtos, condicao):
            break
        falta = fim - time.time() * 1000
        if falta <= 0:
            return
        _esperar_relogio(pg, min(20, falta))
    # um quadro para a tela desenhar o que mudou
    _esperar_relogio(pg, min(16, max(0, fim - time.time() * 1000)))


def _espera_do_teste(pg, timeout):
    """pg.wait_for_timeout dos testes: no modo rápido espera a página assentar (no máximo
    `timeout`); fora dele (ou fora de um teste), espera o tempo fixo, como o Playwright."""
    if pg.context in _teste_do_contexto:
        return esperar_assentar(pg, timeout)
    return _esperar_relogio(pg, timeout)


Page.wait_for_timeout = _espera_do_teste


class Teste:
    def __init__(self, navegador, url):
        self.navegador = navegador
        self.url = url
        self.erros = []
        self.contextos = []
        self.rapido = RAPIDO_PADRAO      # um teste que confere a animação de verdade põe False antes de abrir

    def paginas(self):
        """Todas as abas abertas pelo teste (em todos os aparelhos)."""
        return [pg for ctx in self.contextos for pg in ctx.pages]

    def esperar_relogio(self, pg, ms):
        """Espera `ms` de relógio de verdade, mesmo no modo rápido. Para o que depende da hora
        e não de algo marcado na página: a virada da meia-noite, a inatividade no servidor de salas."""
        _esperar_relogio(pg, ms)

    # ---------- abrir o jogo ----------
    def contexto(self, largura=390, altura=844, data=None, armazenamento=JA_JOGOU, online=False, salas="", **opcoes):
        """Um "aparelho" novo (sem nada salvo). Use .pagina(ctx) para abrir o jogo nele.
        data: o "agora" do navegador (ISO com fuso); sem ela, DATA_PADRAO; False, a hora de verdade."""
        # bypass_csp: a política de segurança do site proíbe "eval", que o Playwright usa em wait_for_function
        rapido = opcoes.pop("rapido", self.rapido)
        ctx = self.navegador.new_context(viewport={"width": largura, "height": altura}, bypass_csp=True, **opcoes)
        ctx.route(FORA, lambda rota: rota.abort("blockedbyclient"))
        if rapido:
            ctx.add_init_script(RAPIDO_JS)
        if data is None:
            data = DATA_PADRAO
        if data:
            ctx.add_init_script(data_fixa(data))
        if online and not salas:
            salas = servidor_de_salas_local()        # o online passa pelo servidor de salas local
        if armazenamento:
            ctx.add_init_script(armazenamento)
        ctx.add_init_script(MOCK_SUPABASE)        # nenhum teste fala com o servidor de verdade
        # nem com o servidor de salas de verdade: online=True aponta ROOMS.url para um servidor local
        ctx.route(f"**/{PACOTE_JS}", _servidor_de_salas(salas))
        ctx.route("**/js/config.js", _servidor_de_salas(salas))      # o painel (painel.html) carrega o config.js solto
        self.contextos.append(ctx)
        if rapido:
            _teste_do_contexto[ctx] = self
        return ctx

    # o jogo está pronto: partida montada, lista de palavras carregada e animação de abertura terminada
    PRONTO = ("() => typeof game !== 'undefined' && game && typeof fullDictionary !== 'undefined' && fullDictionary !== null"
              " && !(typeof runningIntro !== 'undefined' && runningIntro) && !(typeof animating !== 'undefined' && animating)")

    # as peças já viraram (no online, o convidado também espera a resposta de quem confere)
    PALPITE_ASSENTOU = "typeof animating === 'undefined' || !animating"

    def pagina(self, ctx=None, esperar=None, inicio=False, **opcoes):
        """Abre o jogo e espera ficar pronto (em vez de um tempo fixo; esperar=ms força um tempo fixo).
        O jogo abre na Palavra do dia; os testes começam no Clássico, a não ser
        que peçam inicio=True (para testar a tela de início como ela é)."""
        ctx = ctx or self.contexto(**opcoes)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: self.erros.append(str(e)))
        pg.goto(self.url)
        if esperar is None:
            pg.wait_for_function(self.PRONTO, timeout=15000, polling=20)
            pg.wait_for_timeout(400)          # janelas que abrem logo depois (novidades, avisos)
        else:
            _esperar_relogio(pg, esperar)     # tempo fixo pedido pelo teste
        pg.evaluate("DONATION.semAnuncios = true; renderSupportButton()")   # a área de apoio fica desligada no jogo (config.js)
        if not inicio and pg.evaluate("typeof game !== 'undefined' && game && game.mode === 'daily' && !game.g.length"):
            pg.evaluate("setMode('classic')")
            pg.wait_for_timeout(200)
        return pg

    # ---------- jogar ----------
    @staticmethod
    def palpitar(pg, palavra, esperar=2600):
        """Digita e envia. Depois espera as peças virarem (e, se acabou, a janela do fim):
        no modo rápido, até o palpite assentar (no máximo `esperar`); fora dele, `esperar` fixo."""
        pg.keyboard.type(palavra)
        pg.keyboard.press("Enter")
        if pg.context in _teste_do_contexto:
            esperar_assentar(pg, esperar, so_curtos=True, condicao=Teste.PALPITE_ASSENTOU)
        else:
            _esperar_relogio(pg, esperar)

    @staticmethod
    def resposta(pg, tabuleiro=0):
        if pg.evaluate("game.mode === 'daily' && game.srv"):      # Palavra do dia: está no servidor (de mentira)
            return pg.evaluate("__mockSrv.answerFor(game.day).n")
        if pg.evaluate("!!(game.arb && !game.over)"):            # online: só o árbitro do servidor de salas sabe
            base = pg.evaluate("ROOMS.url").replace("ws://", "http://")
            codigo = pg.evaluate("roomCode || (game.coop && game.coop.room)")
            with urllib.request.urlopen(f"{base}/teste/resposta?codigo={codigo}") as r:
                return (json.load(r) or [""])[tabuleiro]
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

    # ---------- cabeçalho: menu ☰, gaveta de modos e chip de tamanho ----------
    @staticmethod
    def menu(pg, item):
        """Toca no ☰ do cabeçalho e escolhe `item` no menu ("Configurações", "Novidades", "Como jogar",
        "Nova partida", "Conquistas", "Aparência", "Amigos e conta", "Apoiar o Letrada")."""
        pg.click("#bMenu")
        pg.wait_for_selector("#md .mais [role=menuitem]", state="visible")
        nome = re.compile(r"^\s*" + re.escape(item))
        alvo = pg.locator("#md .mais [role=menuitem]").filter(has_text=nome)
        Teste.confere(alvo.count() == 1, f"o menu ☰ não tem o item {item!r}")
        alvo.click()
        # o menu fecha (o item pode abrir outra janela no lugar dele)
        pg.wait_for_function("!(isModalOpen() && document.getElementById('ov').classList.contains('ov-menu'))")
        pg.wait_for_timeout(200)

    #: modos que ficam dentro de um submenu da gaveta (data-view)
    SUBMENU_DO_MODO = {"dupla": "multi", "quadra": "multi"}

    @staticmethod
    def modo(pg, id_modo):
        """Troca de modo pelo botão de modo ("Clássico · Modos ⌄"): abre a gaveta de modos e toca no
        cartão (Dupla e Quadra ficam no submenu). O cartão do modo atual só fecha a gaveta."""
        pg.click("#modes [data-more]")
        pg.wait_for_selector("#ov.ov-gaveta #md .gv-card", state="visible")
        sub = Teste.SUBMENU_DO_MODO.get(id_modo)
        if sub and not pg.locator(f"#md [data-modo='{id_modo}']").count():
            pg.click(f"#md [data-view='{sub}']")
            pg.wait_for_selector(f"#md [data-pick='{id_modo}']", state="visible")
        alvo = pg.locator(f"#md [data-pick='{id_modo}'], #md [data-modo='{id_modo}']")
        Teste.confere(alvo.count() > 0, f"a gaveta de modos não tem o modo {id_modo!r}")
        alvo.first.click()
        # a gaveta fecha (um modo já acabado, como a Palavra do dia jogada, pode abrir o fim no lugar dela)
        pg.wait_for_function("!(isModalOpen() && document.getElementById('ov').classList.contains('ov-gaveta'))")
        pg.wait_for_timeout(300)

    @staticmethod
    def tamanho(pg, valor):
        """Escolhe o tamanho da palavra pelo chip ("5 letras ⌄"): 4 a 8 ou 'auto'."""
        pg.click("#modes [data-tam]")
        pg.click(f"#tamMenu [data-tam-op='{valor}']")
        pg.wait_for_timeout(300)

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
            _teste_do_contexto.pop(ctx, None)
            try:
                ctx.close()
            except Exception:
                pass
        if self.erros:
            raise Falhou("erro de JavaScript na página: " + " | ".join(self.erros[:3]))
