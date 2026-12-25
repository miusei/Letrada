/**
 * Letrada — notificações de amizade e de respostas da equipe (Web Push com conteúdo).
 *
 * Três tipos, cada um ligado à parte no jogo (só com conta): pedido de amizade recebido
 * ('pedido'), pedido aceito ('aceito') e resposta da equipe no "Fale com a gente" ('resposta').
 * O convite para jogar ('convite') vai junto com os pedidos (o mesmo interruptor, "Amigos:
 * pedidos e convites") e é urgente: sai na hora, sem agrupar; no silêncio é descartado (convite
 * velho não serve) e conta no limite por dia.
 *
 * Sem segredo compartilhado:
 * - o aparelho registra a inscrição mandando a sessão do Supabase; o servidor pergunta ao
 *   próprio Supabase quem é (`confirmar_aviso('conta')`, com a chave publicável);
 * - quem manda o pedido (ou responde no painel) pede o aviso com a própria sessão, e o
 *   Supabase só confirma se existe mesmo um pedido, uma amizade ou uma resposta recente
 *   entre os dois (`confirmar_aviso('pedido' | 'aceito' | 'resposta' | 'convite', alvo)`).
 * Assim ninguém consegue mandar notificação para quem quiser.
 *
 * Regras: horário de silêncio de Brasília (22h às 8h: guarda e manda às 8h, numa notificação
 * só), no máximo MAX_POR_DIA por pessoa por dia, vários do mesmo tipo em seguida viram um só
 * (GRUPO_MS) e o mesmo aviso entre as mesmas pessoas só uma vez por dia.
 *
 * O texto vai criptografado (RFC 8291, aes128gcm, só WebCrypto): o serviço de avisos do
 * navegador não lê nada. O aviso vazio continua sendo o lembrete diário (src/lembretes.js).
 *
 * Sem dependência da Cloudflare: a classe `Avisos` recebe o banco (a mesma cara do SQLite
 * dos Durable Objects), o relógio, a conferência no Supabase e a entrega. Usada pelo Durable
 * Object `Lembretes` (src/index.js), pelo servidor local dos testes e por teste/avisos.test.mjs.
 */
import { autorizacao, endpointValido } from './lembretes.js';

const BRASILIA_MS = 3 * 3600000;                    // Brasília: UTC−3, sem horário de verão
const DIA_MS = 86400000;
export const TIPOS = ['pedido', 'aceito', 'resposta'];               // os interruptores do jogo
export const TIPOS_AVISO = [...TIPOS, 'convite'];                     // o que dá para pedir em /aviso/avisar
const BIT = { pedido: 1, aceito: 2, resposta: 4, convite: 1 };        // convite: o mesmo interruptor dos pedidos
export const SILENCIO = { de: 22, ate: 8 };         // horas de Brasília
export const MAX_POR_DIA = 3;
export const GRUPO_MS = 3 * 60000;                  // depois de um aviso, os do mesmo tipo esperam e saem juntos
const SOMA_MS = 10 * 60000;                         // o aviso novo substitui o anterior (tag) e conta os dele
const FEITO_MS = DIA_MS;                            // o mesmo aviso (tipo, de, para) só uma vez por dia
export const CONVITE_VIDA_S = 180;                  // o convite vale 3 minutos (privado.convites): depois disso, não entrega
export const CONVITE_REPETE_MS = 2 * 60000;         // o mesmo convite (de, para) no máximo uma vez nesse tempo
export const MAX_APARELHOS = 5;                     // por conta
export const MAX_CONTAS = 50000;
export const LOTE = 40;
export const NOME_MAX = 20;
/** [quantos, em quantos ms]: por endereço de rede (antes de tudo) e por conta (depois de conferida). */
export const LIMITES = { ip: [30, 60000], conta: [20, 3600000] };

/** Dia (contado desde 1970) e hora em Brasília. */
export function horaEmBrasilia(ms) {
  const b = ms - BRASILIA_MS;
  return { dia: Math.floor(b / DIA_MS), hora: new Date(b).getUTCHours() };
}

/** Das 22h às 8h de Brasília. */
export const emSilencio = ms => {
  const { hora } = horaEmBrasilia(ms);
  return hora >= SILENCIO.de || hora < SILENCIO.ate;
};

/** As próximas 8h de Brasília (o fim do silêncio) a partir de `ms`. */
export function fimDoSilencio(ms) {
  const b = ms - BRASILIA_MS;
  let fim = Math.floor(b / DIA_MS) * DIA_MS + SILENCIO.ate * 3600000;
  if (fim <= b) fim += DIA_MS;
  return fim + BRASILIA_MS;
}

/** Apelido para o texto da notificação: sem HTML nem caracteres de controle, numa linha e curto. */
export function nomeLimpo(nome) {
  const limpo = String(nome || '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e<>&"`\\]/g, '')
    .replace(/\s+/g, ' ').trim();
  if (!limpo) return 'Alguém';
  const letras = [...limpo];
  return letras.length > NOME_MAX ? letras.slice(0, NOME_MAX - 1).join('').trim() + '…' : limpo;
}

/** ID público do jogador (#7K3Q9P) normalizado, ou null. */
export function codigoValido(codigo) {
  const c = String(codigo || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return /^[A-Z0-9]{4,12}$/.test(c) ? c : null;
}

/** { pedido, aceito, resposta } → número com um bit por tipo ligado. */
export const mascara = tipos => TIPOS.reduce((m, t) => (tipos && tipos[t] ? m | BIT[t] : m), 0);
const temTipo = (m, tipo) => (m & BIT[tipo]) !== 0;

const deB64url = texto => Uint8Array.from(atob(texto.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (texto.length % 4)) % 4)), c => c.charCodeAt(0));
function b64urlOk(texto, bytes) {
  if (typeof texto !== 'string' || !/^[A-Za-z0-9_-]+$/.test(texto) || texto.length > 200) return false;
  try { return deB64url(texto).length === bytes; } catch (e) { return false; }
}

/** Inscrição válida ({ endpoint, p256dh, auth, tipos }) ou null. */
export function inscricaoValida(c) {
  const endpoint = endpointValido(c && c.endpoint);
  const chaves = (c && c.chaves) || {};
  if (!endpoint || !b64urlOk(chaves.p256dh, 65) || !b64urlOk(chaves.auth, 16) || deB64url(chaves.p256dh)[0] !== 4) return null;
  return { endpoint, p256dh: chaves.p256dh, auth: chaves.auth, tipos: mascara(c.tipos) };
}

const QUANTOS = { pedido: ['pedido de amizade', 'pedidos de amizade'], aceito: ['pedido aceito', 'pedidos aceitos'],
  resposta: ['resposta da equipe', 'respostas da equipe'] };
const frase = partes => (partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : partes[0]);

/**
 * O que a notificação diz. `itens`: [{ tipo, n, nome }], um por tipo (n = quantos juntos).
 * Devolve { titulo, texto, tag, abrir }: a tag faz a nova substituir a anterior do mesmo tipo e
 * `abrir` diz onde o jogo abre ('pedidos' ou 'resposta').
 */
export function textoDoAviso(itens) {
  const lista = TIPOS.map(t => itens.find(i => i.tipo === t)).filter(Boolean);
  const qt = i => Math.max(1, i.n || 1);
  const abrir = lista.some(i => i.tipo !== 'resposta') ? 'pedidos' : 'resposta';
  if (lista.length > 1) {
    const partes = lista.map(i => `${qt(i)} ${QUANTOS[i.tipo][qt(i) === 1 ? 0 : 1]}`);
    return { titulo: 'Letrada', texto: `Você tem ${frase(partes)}.`, tag: 'resumo', abrir };
  }
  const [i] = lista, n = qt(i), nome = nomeLimpo(i.nome);
  const outros = n === 2 ? 'mais 1 pessoa' : `mais ${n - 1} pessoas`;
  if (i.tipo === 'pedido') {
    return n === 1 ? { titulo: 'Pedido de amizade', texto: `${nome} quer ser seu amigo.`, tag: 'pedido', abrir }
      : { titulo: `${n} pedidos de amizade`, texto: `${nome} e ${outros} querem ser seus amigos.`, tag: 'pedido', abrir };
  }
  if (i.tipo === 'aceito') {
    return n === 1 ? { titulo: 'Pedido aceito', texto: `${nome} aceitou seu pedido de amizade.`, tag: 'aceito', abrir }
      : { titulo: `${n} pedidos aceitos`, texto: `${nome} e ${outros} aceitaram seus pedidos de amizade.`, tag: 'aceito', abrir };
  }
  return n === 1 ? { titulo: 'Resposta da equipe', texto: 'A equipe do Letrada respondeu a sua mensagem. Toque para ler.', tag: 'resposta', abrir }
    : { titulo: `${n} respostas da equipe`, texto: 'A equipe do Letrada respondeu as suas mensagens. Toque para ler.', tag: 'resposta', abrir };
}

/** O convite para jogar: urgente, com tag própria (o novo substitui o anterior); tocar mostra o convite no jogo. */
export const textoDoConvite = nome => ({ titulo: 'Convite para jogar', texto: `${nomeLimpo(nome)} te chamou para jogar.`, tag: 'convite', abrir: 'convite' });

/**
 * "Nova Palavra do dia" (00:00 de Brasília; não precisa de conta, fora do silêncio e do limite por
 * dia). Vai o número interno do dia; o sw.js monta o texto com o número que o jogador vê (que
 * recomeça no lançamento), como no lembrete.
 */
export const conteudoNovaPalavra = dia => ({ tipo: 'nova', dia, tag: 'nova-palavra', abrir: 'dia' });

/* ---------- criptografia do conteúdo (RFC 8291 + RFC 8188, aes128gcm) ---------- */

const utf8 = texto => new TextEncoder().encode(texto);
const juntar = (...partes) => {
  const total = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  partes.reduce((pos, p) => { total.set(p, pos); return pos + p.length; }, 0);
  return total;
};

async function hkdf(sal, ikm, info, bytes) {
  const chave = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, chave, bytes * 8));
}

/**
 * Criptografa `texto` para a inscrição (p256dh e auth em base64url, como o navegador dá).
 * `opcoes.local` (par ECDH) e `opcoes.sal` só nos testes, para conferir com o exemplo da RFC.
 * @returns {Promise<Uint8Array>} o corpo do aviso (cabeçalho + um registro)
 */
export async function cifrar(texto, p256dh, auth, opcoes = {}) {
  const doAparelho = deB64url(p256dh), segredo = deB64url(auth);
  const par = opcoes.local || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const publica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const chaveDoAparelho = await crypto.subtle.importKey('raw', doAparelho, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: chaveDoAparelho }, par.privateKey, 256));
  const ikm = await hkdf(segredo, comum, juntar(utf8('WebPush: info\u0000'), doAparelho, publica), 32);
  const sal = opcoes.sal || crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, utf8('Content-Encoding: aes128gcm\u0000'), 16);
  const nonce = await hkdf(sal, ikm, utf8('Content-Encoding: nonce\u0000'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, juntar(utf8(texto), Uint8Array.of(2))));
  const cabecalho = new Uint8Array(21 + publica.length);
  cabecalho.set(sal, 0);
  new DataView(cabecalho.buffer).setUint32(16, 4096);   // tamanho do registro (o texto cabe em um)
  cabecalho[20] = publica.length;
  cabecalho.set(publica, 21);
  return juntar(cabecalho, cifrado);
}

/**
 * Manda um aviso com conteúdo. Devolve 'ok', 'sumiu' (inscrição cancelada: apagar) ou 'falhou'.
 * O convite vive só 3 minutos no serviço de avisos (celular desligado não recebe convite velho) e vai
 * como urgente; o resto espera até 12 horas.
 */
export async function entregar(chaves, conta, conteudo, buscar = fetch) {
  const convite = conteudo.tag === 'convite';
  try {
    const corpo = await cifrar(JSON.stringify(conteudo), conta.p256dh, conta.auth);
    const r = await buscar(conta.endpoint, {
      method: 'POST', body: corpo,
      headers: { Authorization: await autorizacao(chaves, conta.endpoint), TTL: convite ? String(CONVITE_VIDA_S) : '43200',
        Urgency: convite ? 'high' : 'normal', Topic: conteudo.tag,
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream' },
    });
    if (r.status === 404 || r.status === 410) return 'sumiu';
    return r.ok ? 'ok' : 'falhou';
  } catch (e) {
    return 'falhou';
  }
}

/* ---------- inscrições, fila e envio ---------- */

const TABELAS = [
  `create table if not exists avisos_contas (endpoint text primary key, codigo text not null, tipos integer not null,
    p256dh text not null, auth text not null, criado integer not null)`,
  'create index if not exists avisos_contas_codigo on avisos_contas (codigo)',
  `create table if not exists avisos_fila (codigo text not null, tipo text not null, n integer not null, nome text not null,
    quando integer not null, primary key (codigo, tipo))`,
  'create index if not exists avisos_fila_quando on avisos_fila (quando)',
  'create table if not exists avisos_ultimo (codigo text not null, tipo text not null, em integer not null, n integer not null, primary key (codigo, tipo))',
  'create table if not exists avisos_estado (codigo text primary key, dia integer not null, enviados integer not null)',
  'create table if not exists avisos_feitos (chave text primary key, em integer not null)',
];

export class Avisos {
  /**
   * @param {object} o
   * @param {{exec: Function}} o.sql banco com a cara do SQLite dos Durable Objects
   * @param {Function} o.confirmar (token, tipo, alvo, para) → Promise<{ de, para?, nome? } | null> (o Supabase; `para`,
   *   quem o pedido diz ser o destino, só serve ao servidor local dos testes: o de verdade confere no Supabase)
   * @param {Function} o.entregar (conta, conteudo) → Promise<'ok' | 'sumiu' | 'falhou'>
   * @param {Function} [o.agora] relógio (ms)
   * @param {Function} [o.aoSumir] (endpoint): a inscrição sumiu (o lembrete apaga a dele também)
   * @param {object} [o.limites] { ip: [n, ms], conta: [n, ms] }
   */
  constructor({ sql, confirmar, entregar: mandar, agora = () => Date.now(), aoSumir = () => {}, limites = LIMITES }) {
    Object.assign(this, { sql, confirmar, mandar, agora, aoSumir, limites });
    this.contas = new Map();          // limites por endereço e por conta (na memória: basta contra abuso)
    this.limpouEm = 0;
    TABELAS.forEach(t => sql.exec(t));
  }

  linhas(q, ...v) { return this.sql.exec(q, ...v).toArray(); }

  /** Dentro do limite? Conta mais um pedido de `chave`. */
  permitir(chave, max, janela) {
    const agora = this.agora();
    let c = this.contas.get(chave);
    if (!c || agora - c.desde >= janela) {
      if (this.contas.size > 5000) this.contas.clear();
      c = { desde: agora, n: 0 };
      this.contas.set(chave, c);
    }
    c.n++;
    return c.n <= max;
  }

  /** Alguém com esta conta ligou este tipo em algum aparelho? */
  inscrito(codigo, tipo) {
    return this.linhas('select tipos from avisos_contas where codigo = ?', codigo).some(c => temTipo(c.tipos, tipo));
  }

  /** Liga ou muda os tipos de um aparelho (com a sessão da conta). Tudo desligado apaga. */
  async inscrever(corpo, ip) {
    if (!this.permitir('ip:' + ip, ...this.limites.ip)) return { status: 'limite' };
    const c = inscricaoValida(corpo);
    if (!c) return { status: 'invalido' };
    if (!c.tipos) return this.sair(c);
    const token = typeof corpo.token === 'string' && corpo.token.length < 6000 ? corpo.token : '';
    const eu = token ? await this.confirmar(token, 'conta', '') : null;
    const codigo = eu && codigoValido(eu.de);
    if (!codigo) return { status: 'recusado' };
    const existe = this.linhas('select codigo from avisos_contas where endpoint = ?', c.endpoint)[0];
    if (!existe && this.sql.exec('select count(*) as n from avisos_contas').one().n >= MAX_CONTAS) return { status: 'lotado' };
    const meus = this.linhas('select endpoint from avisos_contas where codigo = ? and endpoint <> ? order by criado', codigo, c.endpoint);
    meus.slice(0, Math.max(0, meus.length - MAX_APARELHOS + 1)).forEach(m => this.sql.exec('delete from avisos_contas where endpoint = ?', m.endpoint));
    this.sql.exec(`insert into avisos_contas (endpoint, codigo, tipos, p256dh, auth, criado) values (?, ?, ?, ?, ?, ?)
      on conflict (endpoint) do update set codigo = excluded.codigo, tipos = excluded.tipos, p256dh = excluded.p256dh, auth = excluded.auth`,
    c.endpoint, codigo, c.tipos, c.p256dh, c.auth, this.agora());
    return { status: 'ok', codigo };
  }

  /** Desliga tudo neste aparelho (desligou os três, saiu da conta ou apagou a conta). */
  sair(corpo) {
    const endpoint = endpointValido(corpo && corpo.endpoint);
    if (!endpoint) return { status: 'invalido' };
    this.sql.exec('delete from avisos_contas where endpoint = ?', endpoint);
    return { status: 'ok' };
  }

  /**
   * Pedido de aviso de quem mandou o pedido de amizade, aceitou ou respondeu (com a sessão dela).
   * A resposta ao jogo é sempre a mesma ('ok'), tenha a pessoa notificações ou não; o motivo é só
   * para os testes. `quando`: o envio ficou para depois (silêncio ou agrupamento).
   */
  async avisar(corpo, ip) {
    if (!this.permitir('ip:' + ip, ...this.limites.ip)) return { status: 'limite' };
    const tipo = corpo && corpo.tipo, alvo = String((corpo && corpo.alvo) || '').slice(0, 40);
    const token = corpo && typeof corpo.token === 'string' && corpo.token.length < 6000 ? corpo.token : '';
    if (!TIPOS_AVISO.includes(tipo) || !token) return { status: 'invalido' };
    if (tipo === 'resposta' && !/^[0-9]{1,18}$/.test(alvo)) return { status: 'invalido' };
    const para = codigoValido(tipo === 'resposta' ? corpo.para : alvo);
    if (!para) return { status: 'invalido' };
    if (!this.inscrito(para, tipo)) return { status: 'ok', motivo: 'sem_inscricao' };
    const c = await this.confirmar(token, tipo, alvo, para);
    const de = c && codigoValido(c.de);
    if (!de || codigoValido(c.para) !== para || de === para) return { status: 'ok', motivo: 'nao_confirmado' };
    if (!this.permitir('conta:' + de, ...this.limites.conta)) return { status: 'limite' };
    if (tipo === 'convite') return this.avisarConvite(de, para, c.nome);
    const agora = this.agora(), chave = tipo === 'resposta' ? `resposta:${alvo}` : `${tipo}:${de}:${para}`;
    if (this.linhas('select 1 from avisos_feitos where chave = ? and em > ?', chave, agora - FEITO_MS).length) return { status: 'ok', motivo: 'repetido' };
    this.sql.exec('insert into avisos_feitos (chave, em) values (?, ?) on conflict (chave) do update set em = excluded.em', chave, agora);
    const quando = this.enfileirar(para, tipo, tipo === 'resposta' ? '' : nomeLimpo(c.nome), agora);
    if (quando > agora) return { status: 'ok', motivo: 'guardado', quando };
    await this.entregarDe(para);
    return { status: 'ok', motivo: 'enviado' };
  }

  /**
   * Convite para jogar: sai na hora, fora da fila e do agrupamento (não vira resumo com os outros
   * tipos). No silêncio é descartado, não guardado: às 8h o convite já venceu. Conta no limite por dia.
   */
  async avisarConvite(de, para, nome) {
    const agora = this.agora(), chave = `convite:${de}:${para}`;
    if (emSilencio(agora)) return { status: 'ok', motivo: 'silencio' };
    if (this.linhas('select 1 from avisos_feitos where chave = ? and em > ?', chave, agora - CONVITE_REPETE_MS).length) return { status: 'ok', motivo: 'repetido' };
    const hoje = this.enviadosHoje(para);
    if (hoje.enviados >= MAX_POR_DIA) return { status: 'ok', motivo: 'limite_dia' };
    this.sql.exec('insert into avisos_feitos (chave, em) values (?, ?) on conflict (chave) do update set em = excluded.em', chave, agora);
    const contas = this.linhas('select endpoint, tipos, p256dh, auth from avisos_contas where codigo = ?', para).filter(c => temTipo(c.tipos, 'convite'));
    const ok = await this.mandarPara(contas, () => textoDoConvite(nome));
    if (ok) this.contarEnvio(para, hoje);
    return { status: 'ok', motivo: ok ? 'enviado' : 'falhou' };
  }

  /** Quantos avisos a conta já recebeu hoje (dia de Brasília). */
  enviadosHoje(codigo) {
    const { dia } = horaEmBrasilia(this.agora());
    const estado = this.linhas('select dia, enviados from avisos_estado where codigo = ?', codigo)[0];
    return { dia, enviados: estado && estado.dia === dia ? estado.enviados : 0 };
  }

  /** Mais um aviso entregue hoje para a conta. */
  contarEnvio(codigo, { dia, enviados }) {
    this.sql.exec(`insert into avisos_estado (codigo, dia, enviados) values (?, ?, ?)
      on conflict (codigo) do update set dia = excluded.dia, enviados = excluded.enviados`, codigo, dia, enviados + 1);
  }

  /** Entrega a cada aparelho o texto dele; aparelho sumido é apagado. Devolve se algum recebeu. */
  async mandarPara(contas, texto) {
    const resultados = await Promise.all(contas.map(c => this.mandar(c, texto(c))));
    contas.forEach((c, i) => {
      if (resultados[i] !== 'sumiu') return;
      this.sql.exec('delete from avisos_contas where endpoint = ?', c.endpoint);
      this.aoSumir(c.endpoint);
    });
    return resultados.includes('ok');
  }

  /**
   * Põe na fila e diz quando sai: agora, depois do agrupamento ou às 8h (silêncio). `agora` é o do
   * pedido que chamou: com outra leitura do relógio, um aviso para já sairia "um instante depois",
   * ficaria esperando o alarme e o pedido seguinte se juntaria a ele.
   */
  enfileirar(codigo, tipo, nome, agora) {
    let quando = agora;
    if (emSilencio(agora)) quando = fimDoSilencio(agora);
    else {
      const u = this.linhas('select em from avisos_ultimo where codigo = ? and tipo = ?', codigo, tipo)[0];
      if (u && agora - u.em < GRUPO_MS) quando = u.em + GRUPO_MS;
    }
    this.sql.exec(`insert into avisos_fila (codigo, tipo, n, nome, quando) values (?, ?, 1, ?, ?)
      on conflict (codigo, tipo) do update set n = avisos_fila.n + 1, nome = excluded.nome, quando = min(avisos_fila.quando, excluded.quando)`,
    codigo, tipo, nome, quando);
    return this.linhas('select quando from avisos_fila where codigo = ? and tipo = ?', codigo, tipo)[0].quando;
  }

  /** Manda o que já pode sair para uma conta: uma notificação por aparelho (vários tipos viram um resumo). */
  async entregarDe(codigo) {
    const agora = this.agora();
    const itens = this.linhas('select tipo, n, nome from avisos_fila where codigo = ? and quando <= ?', codigo, agora);
    if (!itens.length) return 'nada';
    this.sql.exec('delete from avisos_fila where codigo = ? and quando <= ?', codigo, agora);
    const hoje = this.enviadosHoje(codigo);
    if (hoje.enviados >= MAX_POR_DIA) return 'limite';      // o jogo mostra os avisos ao abrir, como sempre
    const ultimos = this.linhas('select tipo, em, n from avisos_ultimo where codigo = ?', codigo);
    itens.forEach(i => {                                 // a nova substitui a anterior do mesmo tipo: conta os dela
      const u = ultimos.find(x => x.tipo === i.tipo);
      if (u && agora - u.em <= SOMA_MS) i.n += u.n;
    });
    const contas = this.linhas('select endpoint, tipos, p256dh, auth from avisos_contas where codigo = ?', codigo)
      .map(c => ({ ...c, meus: itens.filter(i => temTipo(c.tipos, i.tipo)) })).filter(c => c.meus.length);
    if (!await this.mandarPara(contas, c => textoDoAviso(c.meus))) return 'falhou';
    this.contarEnvio(codigo, hoje);
    itens.forEach(i => this.sql.exec(`insert into avisos_ultimo (codigo, tipo, em, n) values (?, ?, ?, ?)
      on conflict (codigo, tipo) do update set em = excluded.em, n = excluded.n`, codigo, i.tipo, agora, i.n));
    return 'ok';
  }

  /** O alarme: manda um lote do que venceu. Devolve quando chamar de novo (ms) ou null. */
  async processar() {
    const agora = this.agora();
    const vencidos = this.linhas('select distinct codigo from avisos_fila where quando <= ? limit ?', agora, LOTE);
    for (const v of vencidos) await this.entregarDe(v.codigo);
    if (agora - this.limpouEm > 3600000) {               // limpeza, no máximo de hora em hora
      this.limpouEm = agora;
      this.sql.exec('delete from avisos_feitos where em < ?', agora - FEITO_MS);
      this.sql.exec('delete from avisos_ultimo where em < ?', agora - DIA_MS);
      this.sql.exec('delete from avisos_estado where dia < ?', horaEmBrasilia(agora).dia);
    }
    if (vencidos.length === LOTE) return agora + 1000;
    const proximo = this.sql.exec('select min(quando) as q from avisos_fila').one().q;
    return proximo === null || proximo === undefined ? null : proximo;
  }

  /** Números para o painel (Limites grátis). */
  uso() {
    return { aparelhos: this.sql.exec('select count(*) as n from avisos_contas').one().n,
      na_fila: this.sql.exec('select count(*) as n from avisos_fila').one().n };
  }
}
