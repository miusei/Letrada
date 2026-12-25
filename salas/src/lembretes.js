/**
 * Letrada — lembrete diário da Palavra do dia (Web Push).
 *
 * Quem liga o lembrete no jogo manda a inscrição do navegador e a hora que quer
 * (horário de Brasília). De hora em hora, o Worker (cron) pede ao Durable Object
 * `Lembretes` para avisar quem escolheu aquela hora e ainda não jogou o dia.
 * O aviso vai sem conteúdo (só "acorda"): o próprio jogo monta o texto no aparelho,
 * então não há nada a criptografar e nada da pessoa sai daqui.
 *
 * As chaves VAPID nascem no próprio servidor no primeiro uso e ficam guardadas só
 * no armazenamento do Durable Object (a chave privada nunca sai da Cloudflare).
 *
 * Sem dependência da Cloudflare: usado pelo Durable Object (src/index.js), pelo
 * servidor local dos testes e pelos testes (teste/lembretes.test.mjs).
 */

export const DIA_1 = Date.UTC(2026, 11, 9);         // Palavra do dia nº 1 (o mesmo de DAILY.start em js/config.js)
const BRASILIA_MS = 3 * 3600000;                     // Brasília: UTC−3, sem horário de verão
export const MAX_INSCRICOES = 50000;
export const LOTE = 40;                              // avisos por vez (cada um é uma chamada de rede)
export const HORAS = Array.from({ length: 24 }, (_, h) => h);
export const CONTATO = 'https://jogueletrada.com.br/';

/** Serviços de aviso dos navegadores (só esses: o servidor não chama endereços quaisquer). */
const SERVICOS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/, /^[a-z0-9.-]+\.push\.apple\.com$/];

/** Número da Palavra do dia e hora em Brasília num instante. */
export function agoraEmBrasilia(ms = Date.now()) {
  const b = ms - BRASILIA_MS;
  return { dia: Math.floor((b - DIA_1) / 86400000) + 1, hora: new Date(b).getUTCHours() };
}

/** Endereço de um serviço de aviso dos navegadores (normalizado) ou null. */
export function endpointValido(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return null;
  let url;
  try { url = new URL(endpoint); } catch (e) { return null; }
  if (url.protocol !== 'https:' || !SERVICOS.some(r => r.test(url.hostname))) return null;
  return url.href;
}

/** Inscrição válida ({endpoint, hora}) ou null. */
export function inscricaoValida(c) {
  const endpoint = endpointValido(c && c.endpoint);
  if (!endpoint) return null;
  const hora = Number(c.hora);
  if (!Number.isInteger(hora) || hora < 0 || hora > 23) return null;
  return { endpoint, hora };
}

const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const texto64 = obj => b64url(new TextEncoder().encode(JSON.stringify(obj)));

/** Par de chaves VAPID novo: { publica (base64url, formato do navegador), privada (JWK) }. */
export async function criarChaves() {
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const publica = b64url(await crypto.subtle.exportKey('raw', par.publicKey));
  return { publica, privada: await crypto.subtle.exportKey('jwk', par.privateKey) };
}

/** Cabeçalho Authorization (VAPID, RFC 8292) para um serviço de avisos. */
export async function autorizacao(chaves, endpoint, agora = Date.now()) {
  const aud = new URL(endpoint).origin;
  const chave = await crypto.subtle.importKey('jwk', chaves.privada, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const corpo = `${texto64({ typ: 'JWT', alg: 'ES256' })}.${texto64({ aud, exp: Math.floor(agora / 1000) + 12 * 3600, sub: CONTATO })}`;
  const assinatura = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, new TextEncoder().encode(corpo));
  return `vapid t=${corpo}.${b64url(assinatura)}, k=${chaves.publica}`;
}

/** Manda um aviso vazio. Devolve 'ok', 'sumiu' (inscrição cancelada: apagar) ou 'falhou'. */
export async function avisar(chaves, endpoint, buscar = fetch) {
  try {
    const r = await buscar(endpoint, {
      method: 'POST',
      headers: { Authorization: await autorizacao(chaves, endpoint), TTL: '21600', Urgency: 'normal', 'Content-Length': '0' },
    });
    if (r.status === 404 || r.status === 410) return 'sumiu';
    return r.ok ? 'ok' : 'falhou';
  } catch (e) {
    return 'falhou';
  }
}
