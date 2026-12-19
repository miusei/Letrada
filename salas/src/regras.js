/**
 * Letrada — regras das salas online (servidor na Cloudflare).
 *
 * Cada sala vive num Durable Object (src/index.js) e é só um repasse:
 * o anfitrião continua decidindo a partida, como era no PeerJS; o servidor
 * garante que os dois aparelhos sempre se encontram, em qualquer rede.
 *
 * Este arquivo não depende da Cloudflare: recebe um "ambiente" com os
 * sockets da sala e é usado igual no servidor de verdade e no servidor
 * local dos testes (teste/servidor-local.mjs).
 *
 * A sala não guarda estado próprio: tudo sai dos sockets abertos e do que
 * cada um carrega (papel e id). Assim ela pode "hibernar" entre mensagens
 * sem perder nada, e uma sala existe enquanto o anfitrião está conectado.
 *
 * Mensagens do servidor (campo "_"):
 *   aberta              você entrou (anfitrião: a sala é sua; convidado: achou a sala)
 *   erro   tipo         peer-unavailable (sala não existe), unavailable-id (código em uso), cheia,
 *                       sala-inativa (ninguém jogou por INATIVIDADE_MS), sala-tempo (passou de DURACAO_MAX_MS),
 *                       sala-saiu (o outro jogador saiu e não voltou em SAIDA_MS)
 *   entrou de           (para o anfitrião) um convidado chegou
 *   saiu   de           (para o anfitrião) um convidado saiu ou caiu
 *   dados  [de] d       mensagem do outro jogador
 *   perfil [de] perfil  conta conferida do outro jogador ({ nome, codigo }), quando ele tem conta
 * Mensagens dos clientes:
 *   { _: 'conta', token }: a sessão do Supabase; o servidor confere e guarda { nome, codigo }
 *   anfitrião: { para, d } entrega d ao convidado "para"; { fechar } desliga um convidado
 *   convidado: { d } entrega d ao anfitrião
 */

export const MAX_CONVIDADOS = 3;
export const INATIVIDADE_MS = 10 * 60 * 1000;   // sala sem jogada (só sinais de vida) por 10 min fecha
export const DURACAO_MAX_MS = 30 * 60 * 1000;   // e nenhuma sala passa de 30 minutos
export const SAIDA_MS = 60 * 1000;              // convidado que saiu ou caiu e não voltou em 1 min: a sala fecha
                                                // (o jogo já desiste em 30 s; isto cobre aba esquecida aberta)
export const VERIFICAR_MS = 60 * 1000;          // de quanto em quanto tempo a sala confere isso
export const MAX_MENSAGEM = 256 * 1024;     // um estado de partida tem poucos KB
const CODIGO = /^[A-Z0-9]{5}$/;
const ID = /^[a-z0-9]{6,24}$/;

/**
 * Confere o endereço pedido: /sala/CODIGO?papel=anfitriao|convidado&id=xxxxxx.
 * O anfitrião pode pedir sala aberta: &publica=coop|versus&info=resumo das regras.
 * Devolve { codigo, papel, id, publica, info } ou null.
 */
export function lerPedido(url) {
  const m = /^\/sala\/([^/]+)$/.exec(url.pathname);
  const papel = url.searchParams.get('papel');
  const id = url.searchParams.get('id') || '';
  if (!m || !CODIGO.test(m[1]) || !ID.test(id) || (papel !== 'anfitriao' && papel !== 'convidado')) return null;
  const publica = papel === 'anfitriao' && ['coop', 'versus'].includes(url.searchParams.get('publica')) ? url.searchParams.get('publica') : '';
  return { codigo: m[1], papel, id, publica, info: publica ? String(url.searchParams.get('info') || '').slice(0, 60) : '' };
}

/** A sala aberta está esperando alguém (anfitrião com conta e sem convidado)? Devolve o perfil dele ou null. */
export function esperando(amb) {
  const anfitriao = doPapel(amb, 'anfitriao')[0];
  if (!anfitriao || doPapel(amb, 'convidado').length) return null;
  return amb.info(anfitriao).perfil || null;
}

const doPapel = (amb, papel, fora) => amb.sockets().filter(s => s !== fora && amb.info(s)?.papel === papel);

/** Um socket acabou de entrar na sala (já aceito). */
export function abrir(amb, ws, { papel, id }) {
  amb.marcar(ws, { papel, id });
  const anfitrioes = doPapel(amb, 'anfitriao', ws);
  if (papel === 'anfitriao') {
    const outro = anfitrioes.find(s => amb.info(s).id !== id);
    if (outro) return recusar(amb, ws, 'unavailable-id');
    // o mesmo anfitrião voltando: a conexão velha sai e os convidados que ficaram são apresentados de novo
    anfitrioes.forEach(s => amb.fechar(s, 4000, 'substituida'));
    amb.enviar(ws, { _: 'aberta' });
    doPapel(amb, 'convidado', ws).forEach(s => {
      const c = amb.info(s);
      amb.enviar(ws, { _: 'entrou', de: c.id });
      if (c.perfil) amb.enviar(ws, { _: 'perfil', de: c.id, perfil: c.perfil });
    });
    return;
  }
  const anfitriao = anfitrioes[0];
  if (!anfitriao) return recusar(amb, ws, 'peer-unavailable');
  const mesmos = doPapel(amb, 'convidado', ws).filter(s => amb.info(s).id === id);
  mesmos.forEach(s => amb.fechar(s, 4000, 'substituida'));       // o mesmo convidado voltando
  if (doPapel(amb, 'convidado', ws).filter(s => !mesmos.includes(s)).length >= MAX_CONVIDADOS) return recusar(amb, ws, 'cheia');
  if (mesmos.length) amb.enviar(anfitriao, { _: 'saiu', de: id });   // a conexão velha conta como saída
  amb.enviar(ws, { _: 'aberta' });
  const doAnfitriao = amb.info(anfitriao).perfil;
  if (doAnfitriao) amb.enviar(ws, { _: 'perfil', perfil: doAnfitriao });
  amb.enviar(anfitriao, { _: 'entrou', de: id });
  return 'convidado-entrou';
}

function recusar(amb, ws, tipo) {
  amb.marcar(ws, { papel: 'recusado', id: '' });
  amb.enviar(ws, { _: 'erro', tipo });
  amb.fechar(ws, 4004, tipo);
}

/** Mensagem de um socket da sala. */
export function mensagem(amb, ws, texto) {
  const eu = amb.info(ws);
  if (!eu || typeof texto !== 'string' || texto.length > MAX_MENSAGEM) return;
  let m;
  try { m = JSON.parse(texto); } catch (e) { return; }
  if (!m || typeof m !== 'object') return;
  if (eu.papel === 'anfitriao') {
    const alvo = doPapel(amb, 'convidado').find(s => amb.info(s).id === (m.para || m.fechar));
    if (!alvo) return;
    if (m.fechar) amb.fechar(alvo, 4001, 'desligado');
    else if ('d' in m) amb.enviar(alvo, { _: 'dados', d: m.d });
  } else if (eu.papel === 'convidado' && 'd' in m) {
    const anfitriao = doPapel(amb, 'anfitriao')[0];
    if (anfitriao) amb.enviar(anfitriao, { _: 'dados', de: eu.id, d: m.d });
  }
}

/**
 * Um socket saiu (fechou, caiu ou deu erro). Devolve o que mudou na sala:
 * 'vazia' (ninguém ficou), 'sozinho' (o anfitrião ficou sem convidado) ou nada.
 */
export function fechar(amb, ws) {
  const eu = amb.info(ws);
  if (!eu || eu.papel === 'recusado' || eu.saiu) return;
  amb.marcar(ws, { ...eu, saiu: true });
  if (eu.papel === 'anfitriao') {
    // sem anfitrião não há sala: os convidados caem e tentam voltar sozinhos
    if (!doPapel(amb, 'anfitriao', ws).length) doPapel(amb, 'convidado', ws).forEach(s => amb.fechar(s, 4002, 'anfitriao saiu'));
    return amb.sockets().some(s => s !== ws) ? undefined : 'vazia';
  }
  // só avisa se este era mesmo o socket do convidado (não um substituído)
  const anfitriao = doPapel(amb, 'anfitriao', ws)[0];
  const outro = doPapel(amb, 'convidado', ws).some(s => amb.info(s).id === eu.id);
  if (anfitriao && !outro) amb.enviar(anfitriao, { _: 'saiu', de: eu.id });
  if (!anfitriao) return amb.sockets().some(s => s !== ws) ? undefined : 'vazia';
  return doPapel(amb, 'convidado', ws).length ? undefined : 'sozinho';
}

/**
 * A mensagem conta como atividade? O sinal de vida (ping, a cada segundo) não conta:
 * só jogada, digitação, chat e afins mantêm a sala aberta.
 */
export function contaComoAtividade(texto) {
  try {
    const m = JSON.parse(texto);
    return !(m && m.d && m.d.t === 'ping');
  } catch (e) {
    return false;
  }
}

/**
 * Confere a sala (chamado de minuto em minuto e quando o convidado sai). Fecha tudo se
 * ninguém joga há INATIVIDADE_MS, se a sala passou de DURACAO_MAX_MS ou se o anfitrião
 * está sozinho há SAIDA_MS (o convidado saiu e não voltou). Devolve true se a sala continua.
 */
export function verificar(amb, { agora, ativa, criada, sozinhoDesde = 0 }) {
  const sockets = amb.sockets();
  if (!sockets.length) return false;
  const tipo = agora - criada > DURACAO_MAX_MS ? 'sala-tempo'
    : agora - ativa > INATIVIDADE_MS ? 'sala-inativa'
      : sozinhoDesde && agora - sozinhoDesde > SAIDA_MS ? 'sala-saiu' : '';
  if (!tipo) return true;
  sockets.forEach(s => {
    amb.marcar(s, { ...amb.info(s), papel: 'recusado' });   // ninguém avisa "saiu" nesse fechamento
    amb.enviar(s, { _: 'erro', tipo });
    amb.fechar(s, { 'sala-tempo': 4006, 'sala-inativa': 4005, 'sala-saiu': 4007 }[tipo], tipo);
  });
  return false;
}

/** Perfil público que o servidor aceita guardar (vindo do Supabase, já conferido). */
export function limparPerfil(p) {
  if (!p || typeof p !== 'object' || typeof p.codigo !== 'string' || !/^[A-Z0-9]{4,12}$/.test(p.codigo)) return null;
  const nome = typeof p.nome === 'string' ? p.nome.trim().slice(0, 24) : '';
  return nome ? { nome, codigo: p.codigo } : null;
}

/** Guarda a conta conferida de um jogador e apresenta ao outro lado. */
export function definirPerfil(amb, ws, perfil) {
  const eu = amb.info(ws);
  perfil = limparPerfil(perfil);
  if (!eu || !perfil || (eu.papel !== 'anfitriao' && eu.papel !== 'convidado')) return;
  amb.marcar(ws, { ...eu, perfil });
  if (eu.papel === 'anfitriao') doPapel(amb, 'convidado').forEach(s => amb.enviar(s, { _: 'perfil', perfil }));
  else {
    const anfitriao = doPapel(amb, 'anfitriao')[0];
    if (anfitriao) amb.enviar(anfitriao, { _: 'perfil', de: eu.id, perfil });
  }
}
