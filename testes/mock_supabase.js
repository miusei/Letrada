/* Supabase de mentira para os testes: imita as funções de supabase/estrutura.sql
   e o login do Google, sem internet. O estado fica no localStorage do "aparelho"
   (sobrevive a recarregar). A palavra de cada dia vem de __mockSrv.answerFor(dia). */
(() => {
  const KEY = '__mockSrv';
  const ANSWERS = ['FACIL', 'TERMO', 'MUNDO', 'PRAIA', 'LIVRO', 'NOITE', 'CAMPO', 'FESTA', 'PEDRA', 'VENTO'];
  const SPECIAL = { '12-25': ['NATAL', '🎄'], '01-01': ['FESTA', '🎆'] };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const st = Object.assign({ players: {}, games: {}, nextId: 1 }, load());
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));

  const dayDate = day => new Date(Date.UTC(2026, 11, 8) + day * 86400000);
  const today = () => (typeof todayNumber === 'function' ? todayNumber()
    : Math.floor((Date.now() - 3 * 3600e3 - Date.UTC(2026, 11, 8)) / 86400e3));   // no painel.html não há todayNumber
  const answerFor = day => {
    const d = dayDate(day), mmdd = String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
    if (day > 1 && SPECIAL[mmdd]) return { n: SPECIAL[mmdd][0], emoji: SPECIAL[mmdd][1] };
    return { n: ANSWERS[(day - 1) % ANSWERS.length], emoji: '' };
  };
  const valid = p => /^[A-Z]{5}$/.test(p) && !!(fullDictionary && fullDictionary.has(p));
  const colors = (g, a) => evaluate(g, a).join('');

  let session = null;
  try { session = JSON.parse(localStorage.getItem('letrada-auth')); } catch (e) { /* nada */ }
  const uid = () => (session ? session.user.id : null);
  const player = () => {
    const id = uid();
    if (!id) throw new Error('precisa_entrar');
    if (!st.players[id]) { st.players[id] = { id: st.nextId++, codigo: 'K7Q' + (100 + st.nextId), nome: null, jogos: 0, vitorias: 0, sequencia: 0, melhor: 0, ultimo_dia: 0, dist: [0, 0, 0, 0, 0, 0], progresso: null, progresso_em: null }; save(); }
    return st.players[id];
  };
  const liveSeq = p => (p.ultimo_dia >= today() - 1 ? p.sequencia : 0);

  const fns = {
    registrar_visita({ visitante }) {
      const day = today(); st.visits = st.visits || {};
      st.visits[day + ':' + visitante] = st.visits[day + ':' + visitante] || { dia: day, visitante, diaria: null };
      save(); return null;
    },
    painel() {
      if (!window.__mockSrv.admin) return { erro: 'sem_permissao' };
      const day = today(), visits = Object.values(st.visits || {});
      const dias = [];
      for (let d = day - 6; d <= day; d++) {
        const v = visits.filter(x => x.dia === d);
        dias.push({ dia: d, data: 'd' + d, pessoas: v.length, novas: v.length, voltaram: d < day ? 0 : null,
          diaria: v.filter(x => x.diaria !== null).length, acertos: v.filter(x => x.diaria > 0).length, contas_novas: 0 });
      }
      return { hoje: day, dias, contas: Object.keys(st.players).length, contas_ativas_7d: 0, pessoas_7d: visits.length, denuncias_pendentes: 0 };
    },
    admin_moderacao() {
      if (!window.__mockSrv.admin) return { erro: 'sem_permissao' };
      st.termos = st.termos || ['merda', 'bosta'];
      const den = Object.values(st.players).filter(p => (p.den || []).length)
        .map(p => ({ jogador: p.id, codigo: p.codigo, apelido_atual: p.nome, apelido_denunciado: p.nome, denuncias: p.den.length, ultima: new Date().toISOString(), bloqueado: !!p.bloqueado }));
      return { denuncias: den, recentes: st.log || [], termos: st.termos.map(t => ({ termo: t, inteira: false })),
        bloqueados: Object.values(st.players).filter(p => p.bloqueado).map(p => ({ jogador: p.id, nome: p.nome })) };
    },
    admin_acao({ jogador, acao, termo }) {
      if (!window.__mockSrv.admin) return { erro: 'sem_permissao' };
      const p = Object.values(st.players).find(o => o.id === jogador);
      const antes = p.nome;
      if (['renomear', 'proibir', 'bloquear'].includes(acao)) p.nome = 'Sr(a) Lontra ' + (3000 + p.id);
      if (acao === 'bloquear') p.bloqueado = true;
      if (acao === 'desbloquear') p.bloqueado = false;
      if (acao === 'proibir') { st.termos = st.termos || []; st.termos.push(String(termo).toLowerCase()); }
      if (acao !== 'desbloquear') p.den = [];
      st.log = [{ jogador, tentou: antes, ficou: p.nome, motivo: 'admin: ' + acao, criado: new Date().toISOString() }, ...(st.log || [])];
      save(); return { ok: true, nome: p.nome, outros_trocados: 0 };
    },
    admin_buscar({ codigo }) {
      if (!window.__mockSrv.admin) return { erro: 'sem_permissao' };
      const c = String(codigo || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
      const p = Object.values(st.players).find(o => o.codigo === c);
      return p ? { jogador: p.id, codigo: p.codigo, nome: p.nome, bloqueado: !!p.bloqueado, criado: new Date().toISOString(), jogos: p.jogos || 0, vitorias: p.vitorias || 0, sequencia: p.sequencia || 0, denuncias: (p.den || []).length } : { erro: 'nao_encontrado' };
    },
    admin_termo({ termo, remover }) {
      if (!window.__mockSrv.admin) return { erro: 'sem_permissao' };
      st.termos = (st.termos || []).filter(t => t !== termo);
      if (!remover) st.termos.push(termo);
      save(); return { ok: true, termo, outros_trocados: remover ? 0 : 2 };
    },
    copia_de_seguranca() {
      if (!window.__mockSrv.admin) return { erro: 'sem_permissao' };
      return { letrada_backup: 1, jogadores: Object.values(st.players), partidas_dia: Object.values(st.games) };
    },
    conferir_dia({ palpites, visitante }) {
      const day = today(), a = answerFor(day), cores = [];
      if (!Array.isArray(palpites) || palpites.length < 1 || palpites.length > 6) return { erro: 'palpites_invalidos' };
      let fim = false, ganhou = false;
      for (const g of palpites) {
        if (fim) return { erro: 'partida_acabou' };
        if (!valid(g)) return { erro: 'palavra_invalida', palavra: g };
        cores.push(colors(g, a.n));
        if (g === a.n) fim = ganhou = true;
      }
      if (palpites.length === 6) fim = true;
      if (fim && visitante) { st.visits = st.visits || {}; st.visits[day + ':' + visitante] = { dia: day, visitante, diaria: ganhou ? palpites.length : 0 }; save(); }
      return { dia: day, cores, fim, ganhou, ...(fim ? { palavra: a.n, emoji: a.emoji } : {}) };
    },
    jogar_dia({ palpite }) {
      const p = player(), day = today(), a = answerFor(day), g = String(palpite || '').toUpperCase();
      if (!valid(g)) return { erro: 'palavra_invalida' };
      const key = p.id + ':' + day;
      const game = st.games[key] || (st.games[key] = { jogador: p.id, dia: day, palpites: [], ganhou: null, inicio: Date.now(), segundos: null });
      if (game.ganhou !== null) return { erro: 'partida_acabou' };
      game.palpites.push(g);
      const n = game.palpites.length;
      const won = g === a.n ? true : n >= 6 ? false : null;
      let seq;
      if (won !== null) {
        game.ganhou = won; game.segundos = Math.round((Date.now() - game.inicio) / 1000);
        seq = !won ? 0 : p.ultimo_dia === day - 1 ? p.sequencia + 1 : 1;
        p.jogos++; p.vitorias += won ? 1 : 0; p.sequencia = seq; p.melhor = Math.max(p.melhor, seq); p.ultimo_dia = day;
        if (won) p.dist[n - 1]++;
      }
      save();
      return { dia: day, cores: colors(g, a.n), tentativa: n, fim: won !== null, ganhou: !!won,
        ...(won !== null ? { palavra: a.n, emoji: a.emoji, segundos: game.segundos, sequencia: seq } : {}) };
    },
    partida_de_hoje() {
      const p = player(), day = today(), a = answerFor(day), game = st.games[p.id + ':' + day];
      if (!game) return { dia: day, palpites: [], cores: [], fim: false, ganhou: false };
      return { dia: day, palpites: game.palpites, cores: game.palpites.map(g => colors(g, a.n)), fim: game.ganhou !== null,
        ganhou: !!game.ganhou, ...(game.ganhou !== null ? { palavra: a.n, emoji: a.emoji, segundos: game.segundos } : {}) };
    },
    meu_perfil() {
      const p = player();
      return { nome: p.nome || 'Jogador ' + p.id, nome_escolhido: !!p.nome, codigo: p.codigo, jogos: p.jogos, vitorias: p.vitorias,
        sequencia: liveSeq(p), melhor: p.melhor, ultimo_dia: p.ultimo_dia, dist: p.dist, progresso: p.progresso, progresso_em: p.progresso_em };
    },
    definir_nome({ nome }) {
      const p = player(), n = String(nome || '').trim().replace(/\s+/g, ' ');
      if (p.bloqueado) return { erro: 'bloqueado' };
      if (n.length < 3 || n.length > 20 || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(n)) return { erro: 'nome_invalido' };
      const junto = n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/0/g, 'o').replace(/4/g, 'a').replace(/3/g, 'e').replace(/[^a-z]/g, '');
      if (['merda', 'bosta', 'letrada', 'myusei', 'admin'].some(t => junto.includes(t))) {
        p.nome = 'Sr(a) Coelho(a) ' + (1000 + st.nextId * 7); save();
        return { ok: true, nome: p.nome, trocado: true };
      }
      if (Object.values(st.players).some(o => o !== p && o.nome && o.nome.toLowerCase() === n.toLowerCase())) return { erro: 'nome_em_uso' };
      p.nome = n; save();
      return { ok: true, nome: n };
    },
    salvar_progresso({ dados, base }) {
      const p = player();
      if (!dados || typeof dados !== 'object') return { erro: 'dados_invalidos' };
      if (JSON.stringify(dados).length > 16384) return { erro: 'grande_demais' };
      if (p.progresso_em && (!base || base < p.progresso_em)) return { conflito: true, dados: p.progresso, progresso_em: p.progresso_em };
      p.progresso = dados; p.progresso_em = new Date(Date.now() + (st.tick = (st.tick || 0) + 1)).toISOString(); save();
      return { ok: true, progresso_em: p.progresso_em };
    },
    ranking_do_dia() {
      const day = today(), me = st.players[uid()];
      return Object.values(st.games).filter(g => g.dia === day && g.ganhou)
        .sort((a, b) => a.palpites.length - b.palpites.length || a.segundos - b.segundos)
        .map((g, i) => { const p = Object.values(st.players).find(o => o.id === g.jogador);
          return { posicao: i + 1, nome: p.nome || 'Jogador ' + p.id, tentativas: g.palpites.length, segundos: g.segundos, sequencia: liveSeq(p), eu: p === me, id: p.id }; });
    },
    ranking_da_semana() { return []; },
    ranking_de_sequencias() {
      const me = st.players[uid()];
      return Object.values(st.players).filter(p => liveSeq(p) > 0).sort((a, b) => b.sequencia - a.sequencia)
        .map((p, i) => ({ posicao: i + 1, nome: p.nome || 'Jogador ' + p.id, sequencia: p.sequencia, melhor: p.melhor, eu: p === me, id: p.id }));
    },
    denunciar({ alvo }) {
      const p = player(), target = Object.values(st.players).find(o => o.id === alvo);
      if (!target || target === p) return { erro: 'proprio' };
      target.den = [...new Set([...(target.den || []), p.id])];
      if (target.den.length >= 3) { target.nome = 'Sr(a) Panda ' + (2000 + target.id); target.den = []; }
      save(); return { ok: true };
    },
    apagar_minha_conta() {
      const id = uid(); if (!id) return { erro: 'precisa_entrar' };
      const p = st.players[id];
      if (p) { for (const k of Object.keys(st.games)) if (st.games[k].jogador === p.id) delete st.games[k]; delete st.players[id]; }
      save(); return { ok: true };
    },
  };

  const call = (name, args) => {
    st.calls = (st.calls || 0) + 1;
    if (window.__mockSrv.offline) throw new Error('offline');
    return JSON.parse(JSON.stringify(fns[name](args || {})));
  };

  // chamadas sem conta (fetch direto)
  const realFetch = window.fetch.bind(window);
  window.fetch = (url, opts) => {
    const u = String(url);
    const m = u.match(/\/rest\/v1\/rpc\/(\w+)$/);
    if (!m) return realFetch(url, opts);
    if (window.__mockSrv.offline) return Promise.reject(new TypeError('Failed to fetch'));
    try {
      const data = call(m[1], JSON.parse((opts && opts.body) || '{}'));
      return Promise.resolve(new Response(JSON.stringify(data), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    } catch (e) {
      return Promise.resolve(new Response(JSON.stringify({ message: e.message }), { status: 400 }));
    }
  };

  // biblioteca supabase-js
  const listeners = [];
  const emit = (event, s = session) => listeners.forEach(cb => cb(event, s));
  window.supabase = {
    createClient() {
      const inicial = session;
      setTimeout(() => emit('INITIAL_SESSION', inicial), 0);   // como a biblioteca de verdade: com ou sem sessão
      return {
        auth: {
          onAuthStateChange(cb) { listeners.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
          async signInWithOAuth() {
            const n = window.__mockSrv.nextUser || 'u1';
            session = { user: { id: 'user-' + n, email: n + '@gmail.com' } };
            localStorage.setItem('letrada-auth', JSON.stringify(session));
            window.__mockSrv.logins = (window.__mockSrv.logins || 0) + 1;
            setTimeout(() => emit('SIGNED_IN'), 0);
            return { error: null };
          },
          async signOut() { session = null; localStorage.removeItem('letrada-auth'); setTimeout(() => emit('SIGNED_OUT'), 0); return { error: null }; },
        },
        async rpc(name, args) {
          try { return { data: call(name, args), error: null }; } catch (e) { return { data: null, error: { message: e.message } }; }
        },
      };
    },
  };

  window.__mockSrv = { answerFor, state: st, offline: false, today: () => today() };
})();
