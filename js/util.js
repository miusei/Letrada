/**
 * Letrada — funções utilitárias sem dependência do estado do jogo.
 * Carregado primeiro: os outros arquivos usam tudo o que está aqui.
 */

/** Tamanho mínimo e máximo das palavras jogáveis. */
const MIN_LETTERS = 4;
const MAX_LETTERS = 8;

/**
 * Modo rápido dos testes automáticos: testes/apoio.py define window.__letradaRapido antes de a
 * página abrir. Nunca liga para jogadores. Só encurta animações e as esperas que acompanham uma
 * animação (peças girando, abertura, janela do fim); as regras e os outros tempos não mudam.
 * Fora do navegador (scripts de ferramentas/ que leem as listas no node), nunca liga.
 */
const FAST_TESTS = typeof window !== 'undefined' && window.__letradaRapido === true;

/** Duração de uma animação (ou da espera por ela): no modo rápido dos testes, quase nada. */
const animationMs = ms => (FAST_TESTS ? Math.min(ms, 30) : ms);

/** Atalho para document.querySelector. */
const $ = selector => document.querySelector(selector);

/**
 * Forma usada para comparar palavras: sem acentos, maiúscula e só com letras.
 * "Coração" → "CORACAO", "Mr. Mime" → "MRMIME".
 */
const normalizeWord = text =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');

/** Letras de uma palavra como ela deve aparecer na tela, com acentos ("CORAÇÃO" → ["C","O",…]). */
const displayLetters = text => [...text.normalize('NFC').toUpperCase()].filter(ch => /\p{L}/u.test(ch));

/** Uma entrada de lista ({w, n}) tem tamanho jogável? */
const hasPlayableLength = entry => entry.n.length >= MIN_LETTERS && entry.n.length <= MAX_LETTERS;

/** Remove repetidas (pela forma normalizada) e as de tamanho fora do jogo. */
function uniquePlayable(entries) {
  const seen = new Set();
  return entries.filter(e => hasPlayableLength(e) && !seen.has(e.n) && seen.add(e.n));
}

/** Escapa texto para ser inserido com segurança dentro de HTML. */
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

/** Um item qualquer da lista. */
const randomItem = list => list[Math.floor(Math.random() * list.length)];

/** Segundos no formato de relógio: 75 → "1:15". */
function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Segundos curtos como "45 s"; a partir de um minuto, como relógio. */
const formatSeconds = s => (s < 60 ? `${s} s` : formatClock(s));

/**
 * Armazenamento local com tolerância a falhas (modo privado, navegador sem
 * espaço). O prefixo "palpite:" vem do nome antigo do jogo e foi mantido para
 * não apagar o progresso de quem já jogava.
 */
const store = {
  get(key, fallback) {
    try {
      const value = localStorage.getItem('palpite:' + key);
      return value ? JSON.parse(value) : fallback;
    } catch (e) {
      return fallback;
    }
  },
  set(key, value) {
    try { localStorage.setItem('palpite:' + key, JSON.stringify(value)); } catch (e) { /* sem espaço: ignora */ }
  },
  del(key) {
    try { localStorage.removeItem('palpite:' + key); } catch (e) { /* armazenamento bloqueado */ }
  },
};

/** Cor vinda do servidor só entra num estilo se for #rrggbb (defesa extra contra injeção de CSS). */
const isHexColor = c => /^#[0-9a-fA-F]{6}$/.test(c || '');
const safeColor = c => (isHexColor(c) ? c : '#888888');

/** Celular em pé: o layout de css/celular.css (camadas por cima do jogo, topo enxuto). */
const PHONE_LAYOUT = '(max-width: 600px) and (orientation: portrait)';
const isPhoneLayout = () => matchMedia(PHONE_LAYOUT).matches;
const TOAST_PHONE_MAX = 2;
// as mesmas faixas em que css/janelas.css e css/computador.css põem os avisos no pé da coluna
const SIDE_TOASTS = '(min-width: 900px) and (min-height: 600px)';

/**
 * No celular, abaixo de quê os avisos rápidos ficam: do cabeçalho, em geral; no Speedrun, da
 * linha extra (o cronômetro não pode sumir); no Modo Frase, da linha da frase.
 */
function phoneToastAnchor() {
  if (document.querySelector('.app.modo-corrida') && document.getElementById('linhaExtra')) return document.getElementById('linhaExtra');
  if (document.querySelector('#lens .frase-strip')) return document.querySelector('.bar');
  return document.querySelector('.topbar');
}

/**
 * Onde os avisos rápidos aparecem: com janela aberta, logo acima dela; no celular, numa camada
 * logo abaixo do cabeçalho (sobre as abas de modo, sem tampar palpites nem teclado; no Speedrun
 * e na Frase, abaixo da linha que mostra o tempo ou a frase); no resto, sobre o tabuleiro (no
 * computador o CSS leva para o pé da coluna da direita).
 */
function placeToasts() {
  const box = $('#toasts'), board = $('#board'), panel = document.getElementById('md');
  box.style.top = '';
  // no computador os avisos vão para o pé de uma coluna (bottom em css/janelas.css, a partir de
  // 900×600): um top na mão, deixado de antes, os puxava para cima do tabuleiro e dos cartões
  if (matchMedia(SIDE_TOASTS).matches) return;
  const sheetOpen = document.getElementById('ov') && document.getElementById('ov').classList.contains('on');
  const anchor = isPhoneLayout() && phoneToastAnchor();
  if (sheetOpen && panel) box.style.top = Math.max(12, Math.round(panel.getBoundingClientRect().top) - 52) + 'px';
  else if (anchor) box.style.top = Math.round(anchor.getBoundingClientRect().bottom) + 6 + 'px';
  else if (board && board.offsetParent) box.style.top = Math.max(8, Math.round(board.getBoundingClientRect().top) + 10) + 'px';
}

/** Aviso na tela → quando ele sai (para um aviso repetido ficar mais um pouco). */
const toastTimers = new WeakMap();

/**
 * Aviso rápido. Um aviso igual a outro que ainda está na tela não se repete (o que está lá fica
 * mais um pouco). Regra de escrita dos avisos: frase curta sem ponto final; ponto só entre duas frases.
 * Com `action`, o aviso ganha um botão (um só aviso com botão por vez), é lido pelo leitor de tela
 * e não some enquanto o ponteiro ou o foco estiverem nele. O foco só vai ao botão se a pessoa levar.
 * @param {string} message
 * @param {number} [duration] milissegundos na tela
 * @param {{label: string, run: () => void}} [action] botão do aviso
 * @returns {HTMLElement} o aviso
 */
function toast(message, duration = 1800, action = null) {
  const box = $('#toasts');
  if (action) box.querySelectorAll('.toast-action').forEach(old => old.remove());
  const same = !action && [...box.querySelectorAll('.toast')].find(old => old.textContent === message);
  if (same) {
    clearTimeout(toastTimers.get(same));
    toastTimers.set(same, setTimeout(() => same.remove(), duration));
    return same;
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  // sobre o tabuleiro (e não em cima das abas de modo)
  placeToasts();
  // no celular, no máximo dois de cada vez: uma pilha comprida descia sobre o tabuleiro
  // (o aviso com botão conta, mas não sai antes da hora)
  if (isPhoneLayout()) {
    const plain = [...box.querySelectorAll('.toast:not(.toast-action)')];
    const room = TOAST_PHONE_MAX - 1 - box.querySelectorAll('.toast-action').length;
    plain.slice(0, Math.max(0, plain.length - room)).forEach(old => old.remove());
  }
  if (action) addToastAction(el, action, duration);
  box.append(el);
  toastTimers.set(el, setTimeout(() => el.remove(), duration));
  return el;
}

/** Põe o botão no aviso, segura o tempo enquanto a pessoa está nele e avisa o leitor de tela. */
function addToastAction(el, { label, run }, duration) {
  el.classList.add('toast-action');
  const button = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
  el.append(' ', button);
  let cameFrom = null;                       // quem tinha o foco antes de ele ir para o botão
  const hold = () => clearTimeout(toastTimers.get(el));
  const release = () => {
    if (el.matches(':hover, :focus-within')) return;
    hold();
    toastTimers.set(el, setTimeout(() => el.remove(), duration));
  };
  el.addEventListener('pointerenter', hold);
  el.addEventListener('pointerleave', release);
  el.addEventListener('focusin', event => { cameFrom = event.relatedTarget || cameFrom; hold(); });
  el.addEventListener('focusout', () => setTimeout(release));
  button.addEventListener('mousedown', event => event.preventDefault());   // tocar não tira o foco de onde estava
  button.addEventListener('click', () => {
    const hadFocus = document.activeElement === button;
    hold();
    el.remove();
    if (hadFocus && cameFrom && cameFrom.isConnected) cameFrom.focus();
    run();
  });
  readAloud(`${el.firstChild.textContent}. Botão ${label} disponível`);
}

/** Texto para o leitor de tela, pela região viva da página (#sr). */
function readAloud(text) {
  const region = $('#sr');
  region.textContent = '';
  setTimeout(() => { region.textContent = text; }, 50);
}

/** Copia texto para a área de transferência. Só funciona a partir de um clique. */
function copyText(text, successMessage) {
  const fallback = () => toast('Copie manualmente: ' + text, 4000);
  if (!navigator.clipboard) return fallback();
  navigator.clipboard.writeText(text).then(() => toast(successMessage), fallback);
}

/* =====================================================================
   HORÁRIO DE BRASÍLIA
   O jogo inteiro (Palavra do dia, virada da meia-noite, datas especiais e
   novidades) segue o horário de Brasília, seja qual for o fuso do aparelho.
   ===================================================================== */

let brasiliaFormat = null;
try {
  brasiliaFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
} catch (e) { /* navegador sem fusos: usa UTC−3 fixo abaixo */ }

/** Data e hora de agora em Brasília: {y, m, d, h, mi, s} (mês de 1 a 12). */
function brasiliaNow(now = new Date()) {
  if (brasiliaFormat) {
    const p = {};
    brasiliaFormat.formatToParts(now).forEach(({ type, value }) => { p[type] = +value; });
    return { y: p.year, m: p.month, d: p.day, h: p.hour % 24, mi: p.minute, s: p.second };
  }
  const t = new Date(now.getTime() - 3 * 3600 * 1000);   // Brasília sem horário de verão: UTC−3
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), s: t.getUTCSeconds() };
}

/** Data de hoje em Brasília no formato 'AAAA-MM-DD'. */
function brasiliaDate(now = new Date()) {
  const { y, m, d } = brasiliaNow(now);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Número sorteado entre min e max, com casas decimais fixas (para variáveis do CSS). */
/**
 * Letras que só alguns temas e estilos usam: baixadas do Google Fonts só quando aparecem,
 * para a primeira abertura do jogo não esperar por elas (as do dia a dia ficam no index.html).
 */
const LAZY_FONTS = { Caveat: 'Caveat:wght@700', 'JetBrains Mono': 'JetBrains+Mono:wght@500;600;700', 'Special Elite': 'Special+Elite' };
const loadedFonts = new Set();
/** Baixa (uma vez) as famílias pedidas que ainda não chegaram. */
function ensureFonts(...families) {
  const missing = families.filter(f => LAZY_FONTS[f] && !loadedFonts.has(f));
  if (!missing.length) return;
  missing.forEach(f => loadedFonts.add(f));
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${missing.map(f => `family=${LAZY_FONTS[f]}`).join('&')}&display=swap`;
  document.head.append(link);
}

const rand = (min, max, digits = 2) => (min + Math.random() * (max - min)).toFixed(digits);

