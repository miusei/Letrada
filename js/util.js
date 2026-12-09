/**
 * Letrada — funções utilitárias sem dependência do estado do jogo.
 * Carregado primeiro: os outros arquivos usam tudo o que está aqui.
 */

/** Tamanho mínimo e máximo das palavras jogáveis. */
const MIN_LETTERS = 4;
const MAX_LETTERS = 8;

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
};

/** Mensagem curta que some sozinha no topo da tela. */
function toast(message, duration = 1800) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), duration);
}

/** Copia texto para a área de transferência. Só funciona a partir de um clique. */
function copyText(text, successMessage) {
  const fallback = () => toast('Copie manualmente: ' + text, 4000);
  if (!navigator.clipboard) return fallback();
  navigator.clipboard.writeText(text).then(() => toast(successMessage), fallback);
}
