/*
 * Regras de qualidade do código (ESLint 9+). Rodar: npx eslint js testes/mock_supabase.js
 * O jogo usa scripts comuns (sem módulos): cada arquivo enxerga o que os outros
 * declaram no topo. Por isso a lista de globais é montada lendo os próprios arquivos.
 */
import { readFileSync, readdirSync } from 'node:fs';

const BROWSER = ['window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'history', 'screen',
  'fetch', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
  'console', 'alert', 'confirm', 'prompt', 'URL', 'URLSearchParams', 'Blob', 'File', 'FileReader', 'Image', 'Audio', 'AudioContext',
  'webkitAudioContext', 'ResizeObserver', 'MutationObserver', 'IntersectionObserver', 'CustomEvent', 'Event', 'KeyboardEvent',
  'getComputedStyle', 'matchMedia', 'performance', 'crypto', 'atob', 'btoa', 'TextEncoder', 'TextDecoder', 'Intl',
  'structuredClone', 'queueMicrotask', 'caches', 'self', 'clients', 'indexedDB', 'Notification', 'HTMLElement', 'Node',
  'DOMParser', 'AbortController', 'innerWidth', 'innerHeight', 'addEventListener', 'removeEventListener', 'scrollTo',
  'devicePixelRatio', 'open', 'close', 'print', 'isSecureContext', 'QRCodeEncoder', 'importScripts', 'skipWaiting', 'Response', 'Request', 'Headers', 'CompressionStream', 'DecompressionStream', 'Peer', 'supabase', 'WebSocket'];

/** Nomes declarados no topo de cada script de uma pasta (function, const, let, class). */
function sharedGlobals(dir = 'js') {
  const names = {};
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.js')) continue;
    const code = readFileSync(`${dir}/${file}`, 'utf8');
    for (const [, kind, name] of code.matchAll(/^(?:async\s+)?(function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      names[name] = kind === 'let' ? 'writable' : 'readonly';
    }
  }
  return names;
}

const browser = Object.fromEntries(BROWSER.map(name => [name, 'readonly']));

const rules = {
  'no-template-curly-in-string': 'error',        // ${...} entre aspas aparece cru na tela: use crases
  'no-undef': 'error',
  'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
  'no-redeclare': ['error', { builtinGlobals: false }],
  'no-dupe-keys': 'error',
  'no-duplicate-case': 'error',
  'no-unreachable': 'error',
  'no-fallthrough': 'error',
  'no-self-compare': 'error',
  'no-self-assign': 'error',
  'no-unsafe-finally': 'error',
  'no-empty': ['error', { allowEmptyCatch: true }],
  'no-useless-escape': 'error',
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  'no-script-url': 'error',
  'no-var': 'error',
  'prefer-const': ['error', { destructuring: 'all' }],
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'no-shadow-restricted-names': 'error',
  'no-sparse-arrays': 'error',
  'no-unsafe-negation': 'error',
  'use-isnan': 'error',
  'valid-typeof': 'error',
};

export default [
  { ignores: ['js/vendor/**'] },             // bibliotecas de terceiros, como vieram
  {
    files: ['js/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...browser, ...sharedGlobals() } },
    rules,
  },
  {
    files: ['js/temas/*.js'],         // efeitos dos temas: baixados depois, enxergam o que o jogo declara
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...browser, ...sharedGlobals() } },
    rules,
  },
  {
    files: ['js/painel/*.js'],        // o painel é uma página à parte: enxerga o config.js e os próprios arquivos
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...browser, SERVER: 'readonly', ROOMS: 'readonly', faixaPromocaoHtml: 'readonly', promoTempo: 'readonly', ...sharedGlobals('js/painel') } },
    rules,
  },
  {
    files: ['sw.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...browser } },
    rules,
  },
  {
    files: ['salas/**/*.js', 'salas/**/*.mjs'],
    ignores: ['salas/src/respostas.js'],   // servidor de salas (Cloudflare) e o servidor local dos testes
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: { console: 'readonly', Response: 'readonly', Request: 'readonly', URL: 'readonly', WebSocketPair: 'readonly', WebSocket: 'readonly', fetch: 'readonly', globalThis: 'readonly', Buffer: 'readonly', process: 'readonly', setTimeout: 'readonly', setInterval: 'readonly', crypto: 'readonly', btoa: 'readonly', atob: 'readonly', TextEncoder: 'readonly', TextDecoder: 'readonly' },
    },
    rules,
  },
  {
    files: ['testes/mock_supabase.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...browser, ...sharedGlobals() } },
    rules,
  },
];
