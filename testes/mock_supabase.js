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
  // outra aba do mesmo aparelho (o painel, por exemplo) gravou: o servidor é um só, então esta aba
  // passa a ver o mesmo estado e não apaga o que a outra gravou no próximo save()
  window.addEventListener('storage', e => {
    if (e.key !== KEY) return;
    Object.keys(st).forEach(k => delete st[k]);
    Object.assign(st, { players: {}, games: {}, nextId: 1 }, load());
  });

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
  // equipe: cargos, insígnias, histórico e avisos (como em estrutura.sql)
  st.insignias = st.insignias || [{ id: 1, nome: 'Dono', icone: '👑', cor: '#b7791f' }, { id: 2, nome: 'Moderador', icone: '🛡️', cor: '#2b6cb0' },
    { id: 3, nome: 'Testador', icone: '🧪', cor: '#6b46c1' }, { id: 4, nome: 'Apoiador', icone: '💛', cor: '#c05621' },
    { id: 5, nome: 'Beta tester', icone: 'β', cor: '#1b6fa8', descricao: 'Testou o Letrada antes do lançamento', visual: 'prancheta' },
    { id: 6, nome: 'Natal', icone: '🎄', cor: '#c0392b', descricao: 'Jogou o Letrada no Natal', visual: 'natal', entrega_de: '2026-12-24', entrega_ate: '2026-12-25' },
    { id: 7, nome: 'Ano Novo', icone: '🎆', cor: '#b8860b', descricao: 'Virou o ano jogando o Letrada', visual: 'anonovo', entrega_de: '2026-12-31', entrega_ate: '2027-01-01' }];
  st.cargos = st.cargos || [{ id: 1, nome: 'Dono', insignia: 1, permissoes: ['apelidos', 'insignias', 'mensagens', 'numeros'], dono: true },
    { id: 2, nome: 'Moderador', insignia: 2, permissoes: ['apelidos', 'insignias'], dono: false }];
  st.registro = st.registro || [];
  const me0 = () => (uid() ? st.players[uid()] : null);
  const isOwner = () => !!window.__mockSrv.admin;
  const cargoOf = p => (p && p.dono ? st.cargos.find(c => c.dono) : p && st.cargos.find(c => c.id === p.cargo)) || null;
  const pode = perm => isOwner() || !!(cargoOf(me0()) || { permissoes: [] }).permissoes.includes(perm);
  const isStaff = p => !!(p && (p.cargo || p.dono));
  const insig = id => st.insignias.find(i => i.id === id);
  const optionsOf = p => {
    const out = [], c = cargoOf(p);
    if (c && insig(c.insignia)) out.push({ ...insig(c.insignia), cargo: true });
    (p.ins || []).forEach(id => insig(id) && out.push({ ...insig(id), cargo: false }));
    return out;
  };
  const seloOf = p => {
    if (!p) return null;
    const o = optionsOf(p);
    const list = p.selos ? p.selos.map(id => o.find(x => x.id === id)).filter(Boolean) : o.slice(0, 1);
    if (!list.length) return null;
    return { n: list[0].nome, i: list[0].icone, c: list[0].cor, mais: list.slice(1, 3).map(b => ({ n: b.nome, i: b.icone })) };
  };
  const friendNote = (para, de, aceitou) => (para.avisos = para.avisos || []).push({ id: Date.now() + Math.random(), tipo: 'amizade', criado: new Date().toISOString(),
    texto: `${de.nome || 'Jogador ' + de.id} (#${de.codigo})${aceitou ? ' aceitou seu pedido de amizade.' : ' quer ser seu amigo.'}` });
  const reward = (p, texto) => (p.avisos = p.avisos || []).push({ id: Date.now() + Math.random(), texto, tipo: 'premio', criado: new Date().toISOString() });
  const okReason = m => String(m || '').trim().length >= 3;
  const byIdP = id => Object.values(st.players).find(o => o.id === id);
  const logAction = (alvo, acao, detalhe, motivo, aviso) => {
    const a = me0(), t = byIdP(alvo);
    st.registro.unshift({ quando: new Date().toISOString(), acao, detalhe, motivo: motivo || null, autor: a ? a.nome : 'Dono', alvo: t ? t.nome : null, codigo: t ? t.codigo : null, alvoId: alvo });
    if (aviso && t) (t.avisos = t.avisos || []).push({ id: Date.now() + Math.random(), texto: aviso + ' Motivo: ' + String(motivo).trim(), tipo: 'moderacao', criado: new Date().toISOString() });
  };
  const circleOf = me => new Set(me ? [me.id, ...(st.friends || []).filter(f => f.includes(me.id)).map(f => (f[0] === me.id ? f[1] : f[0]))] : []);

  const fns = {
    registrar_visita({ visitante }) {
      const day = today(); st.visits = st.visits || {};
      st.visits[day + ':' + visitante] = st.visits[day + ':' + visitante] || { dia: day, visitante, diaria: null };
      save(); return null;
    },
    painel() {
      if (!pode('numeros')) return { erro: 'sem_permissao' };
      const day = today(), visits = Object.values(st.visits || {});
      const dias = [];
      for (let d = day - 6; d <= day; d++) {
        const v = visits.filter(x => x.dia === d);
        dias.push({ dia: d, data: 'd' + d, pessoas: v.length, novas: v.length, voltaram: d < day ? 0 : null,
          diaria: v.filter(x => x.diaria !== null).length, acertos: v.filter(x => x.diaria > 0).length, contas_novas: 0 });
      }
      return { hoje: day, dias, contas: Object.keys(st.players).length, contas_ativas_7d: 0, pessoas_7d: visits.length, denuncias_pendentes: 0,
        mensagens_novas: (st.msgs || []).filter(m => !m.lida && !m.resolvida).length };
    },
    enviar_mensagem({ tipo, texto, tecnico, visitante }) {
      const t = String(texto || '').trim();
      if (!['sugestao', 'erro', 'outro'].includes(tipo)) return { erro: 'tipo' };
      if (t.length < 3) return { erro: 'curto' };
      if (t.length > 1000) return { erro: 'longo' };
      if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|br|me)\b)/i.test(t)) return { erro: 'link' };
      st.msgs = st.msgs || [];
      const me = uid() && st.players[uid()];
      const recent = st.msgs.filter(m => m.visitante === visitante && Date.now() - m.t < 864e5).length;
      if (recent >= 5) return { erro: 'limite' };
      st.msgs.push({ id: st.msgs.length + 1, tipo, texto: t, tecnico, visitante, apelido: me ? me.nome : null, codigo: me ? me.codigo : null,
        lida: false, resolvida: false, t: Date.now(), criado: new Date().toISOString() });
      save(); return { ok: true };
    },
    admin_mensagens({ resolvidas }) {
      if (!pode('mensagens')) return { erro: 'sem_permissao' };
      const all = st.msgs || [];
      return { novas: all.filter(m => !m.lida && !m.resolvida).length,
        mensagens: all.filter(m => m.resolvida === !!resolvidas).slice().reverse() };
    },
    admin_mensagem({ id, acao }) {
      if (!pode('mensagens')) return { erro: 'sem_permissao' };
      const m = (st.msgs || []).find(x => x.id === id);
      if (!m) return { erro: 'nao_encontrada' };
      if (acao === 'lida') m.lida = true;
      if (acao === 'resolvida') { m.resolvida = true; m.lida = true; }
      if (acao === 'reabrir') m.resolvida = false;
      if (acao === 'apagar') st.msgs = st.msgs.filter(x => x !== m);
      save(); return { ok: true };
    },
    admin_responder({ id, resposta }) {
      if (!pode('mensagens')) return { erro: 'sem_permissao' };
      const m = (st.msgs || []).find(x => x.id === id);
      if (!m) return { erro: 'nao_encontrada' };
      m.resposta = resposta || null; m.respondida_em = resposta ? new Date().toISOString() : null; m.resposta_vista = false; m.lida = true;
      save(); return { ok: true };
    },
    minhas_respostas({ visitante }) {
      const me = uid() && st.players[uid()];
      return (st.msgs || []).filter(m => m.resposta && !m.resposta_vista && (m.visitante === visitante || (me && m.codigo === me.codigo)))
        .map(m => ({ id: m.id, tipo: m.tipo, texto: m.texto, resposta: m.resposta, criado: m.criado, respondida_em: m.respondida_em }));
    },
    marcar_respostas_vistas({ visitante, ids }) {
      (st.msgs || []).forEach(m => { if (ids.includes(m.id) && m.visitante === visitante) m.resposta_vista = true; });
      save(); return null;
    },
    admin_moderacao() {
      if (!pode('apelidos')) return { erro: 'sem_permissao' };
      st.termos = st.termos || ['merda', 'bosta'];
      const den = Object.values(st.players).filter(p => (p.den || []).length)
        .map(p => ({ jogador: p.id, codigo: p.codigo, apelido_atual: p.nome, apelido_denunciado: p.nome, denuncias: p.den.length, ultima: new Date().toISOString(), bloqueado: !!p.bloqueado }));
      return { denuncias: den, recentes: st.log || [], termos: st.termos.map(t => ({ termo: t, inteira: false })),
        bloqueados: Object.values(st.players).filter(p => p.bloqueado).map(p => ({ jogador: p.id, nome: p.nome })), historico: st.registro.slice(0, 50) };
    },
    admin_acao({ jogador, acao, termo, motivo }) {
      if (!pode('apelidos')) return { erro: 'sem_permissao' };
      const pena = ['renomear', 'proibir', 'bloquear'].includes(acao);
      if (pena && !okReason(motivo)) return { erro: 'motivo' };
      const p = Object.values(st.players).find(o => o.id === jogador);
      if (isStaff(p) && !isOwner()) return { erro: 'equipe' };
      const antes = p.nome;
      if (['renomear', 'proibir', 'bloquear'].includes(acao)) p.nome = 'Sr(a) Lontra ' + (3000 + p.id);
      if (acao === 'bloquear') p.bloqueado = true;
      if (acao === 'desbloquear') p.bloqueado = false;
      if (acao === 'liberar_troca') { p.troca_em = 0; p.correcao_ate = 0; }
      if (acao === 'proibir') { st.termos = st.termos || []; st.termos.push(String(termo).toLowerCase()); }
      if (acao !== 'desbloquear') p.den = [];
      st.log = [{ jogador, tentou: antes, ficou: p.nome, motivo: 'equipe: ' + acao, criado: new Date().toISOString() }, ...(st.log || [])];
      logAction(jogador, acao, pena ? antes + ' → ' + p.nome : null, motivo,
        acao === 'bloquear' ? 'Seu apelido foi trocado pela moderação e você não pode mais escolher um apelido.' : pena ? 'Seu apelido foi trocado pela moderação.' : null);
      save(); return { ok: true, nome: p.nome, outros_trocados: 0 };
    },
    admin_buscar({ codigo }) {
      if (!pode('apelidos') && !pode('insignias')) return { erro: 'sem_permissao' };
      const c = String(codigo || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
      const p = Object.values(st.players).find(o => o.codigo === c);
      return p ? { jogador: p.id, codigo: p.codigo, nome: p.nome, bloqueado: !!p.bloqueado, criado: new Date().toISOString(), jogos: p.jogos || 0, vitorias: p.vitorias || 0, sequencia: p.sequencia || 0, denuncias: (p.den || []).length,
        cargo: (cargoOf(p) || {}).nome || null, equipe: isStaff(p), insignias: (p.ins || []).map(id => ({ id, n: insig(id).nome, i: insig(id).icone, c: insig(id).cor })),
        historico: st.registro.filter(r => r.alvoId === p.id).slice(0, 20) } : { erro: 'nao_encontrado' };
    },
    admin_termo({ termo, remover, motivo }) {
      if (!pode('apelidos')) return { erro: 'sem_permissao' };
      if (!remover && !okReason(motivo)) return { erro: 'motivo' };
      logAction(null, remover ? 'liberar_termo' : 'proibir_termo', termo, motivo);
      st.termos = (st.termos || []).filter(t => t !== termo);
      if (!remover) st.termos.push(termo);
      save(); return { ok: true, termo, outros_trocados: remover ? 0 : 2 };
    },
    meu_acesso() {
      return { dono: isOwner(), permissoes: ['apelidos', 'insignias', 'mensagens', 'numeros', 'anuncios'].filter(pode) };
    },
    admin_equipe() {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const ps = Object.values(st.players);
      return { cargos: st.cargos.map(c => ({ ...c, membros: ps.filter(p => p.cargo === c.id).length })),
        membros: ps.filter(p => p.cargo).map(p => ({ codigo: p.codigo, nome: p.nome, cargo: cargoOf(p).nome, cargo_id: p.cargo })),
        insignias: st.insignias.map(i => ({ ...i, jogadores: ps.filter(p => (p.ins || []).includes(i.id)).length, do_cargo: (st.cargos.find(c => c.insignia === i.id) || {}).nome || null })) };
    },
    admin_cargo({ acao, id, nome, permissoes, insignia }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const perms = [...new Set((permissoes || []).filter(x => ['apelidos', 'insignias', 'mensagens', 'numeros'].includes(x)))];
      if (acao === 'criar') {
        if (st.cargos.some(c => c.nome === nome)) return { erro: 'nome_em_uso' };
        const c = { id: Math.max(...st.cargos.map(x => x.id)) + 1, nome, insignia: insignia || null, permissoes: perms, dono: false };
        st.cargos.push(c); save(); return { ok: true, id: c.id };
      }
      const c = st.cargos.find(x => x.id === id);
      if (!c) return { erro: 'nao_encontrado' };
      if (acao === 'editar') { c.nome = nome; c.insignia = insignia || null; if (!c.dono) c.permissoes = perms; }
      if (acao === 'apagar') { if (c.dono) return { erro: 'cargo_do_dono' }; st.cargos = st.cargos.filter(x => x !== c); Object.values(st.players).forEach(p => { if (p.cargo === c.id) p.cargo = null; }); }
      save(); return { ok: true, id };
    },
    admin_membro({ codigo, cargo, motivo }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const p = Object.values(st.players).find(o => o.codigo === String(codigo).replace('#', '').toUpperCase());
      if (!p) return { erro: 'nao_encontrado' };
      if (cargoOf(p) && cargoOf(p).dono) return { erro: 'dono' };
      if (cargo && !st.cargos.some(c => c.id === cargo && !c.dono)) return { erro: 'cargo_invalido' };
      if (!cargo && p.cargo && !okReason(motivo)) return { erro: 'motivo' };
      const antes = cargoOf(p);
      p.cargo = cargo || null;
      if (cargo) reward(p, `Você entrou para a equipe do Letrada como ${cargoOf(p).nome}.`);
      logAction(p.id, cargo ? 'dar_cargo' : 'tirar_cargo', cargo ? cargoOf(p).nome : antes && antes.nome, motivo, !cargo && antes ? `Você saiu da equipe (${antes.nome}).` : null);
      save(); return { ok: true };
    },
    admin_insignia_salvar({ id, nome, icone, cor, descricao, visual, entrega_de, entrega_ate }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      if (!nome || nome.length < 2 || !icone || !/^#[0-9a-f]{6}$/i.test(cor || '') || (visual && !['dourado', 'aurora', 'equipe', 'realeza', 'prancheta', 'natal', 'anonovo'].includes(visual) && !(st.aparencias || []).some(a => a.id === visual))) return { erro: 'dados' };
      if (!entrega_de !== !entrega_ate || (entrega_de && entrega_ate < entrega_de)) return { erro: 'datas' };
      let i = id ? insig(id) : null;
      if (!i) { i = { id: Math.max(...st.insignias.map(x => x.id)) + 1 }; st.insignias.push(i); }
      Object.assign(i, { nome, icone, cor: cor.toLowerCase(), descricao: descricao || null, visual: visual || null, entrega_de: entrega_de || null, entrega_ate: entrega_ate || null });
      save(); return { ok: true, id: i.id };
    },
    cartao({ jogador }) {
      const p = byIdP(jogador); if (!p) return null;
      const s = seloOf(p), list = s ? [s, ...s.mais] : [];
      return { nome: p.nome || 'Jogador ' + p.id, codigo: p.codigo, jogos: p.jogos || 0, vitorias: p.vitorias || 0, sequencia: liveSeq(p), melhor: p.melhor || 0,
        conquistas: p.conquistas || null,
        insignias: list.map(b => { const i = st.insignias.find(x => x.nome === b.n); return { n: i.nome, i: i.icone, c: i.cor, d: i.descricao || null }; }) };
    },
    cartao_codigo({ codigo }) {
      const o = Object.values(st.players).find(p => p.codigo === String(codigo || '').trim().toUpperCase());
      if (!o) return null;
      const me = player(), f = st.friends || [], r = st.requests || [];
      const relacao = !me ? '' : me === o ? 'eu' : f.some(x => x.includes(me.id) && x.includes(o.id)) ? 'amigo'
        : r.some(x => x.de === me.id && x.para === o.id) ? 'enviado' : r.some(x => x.de === o.id && x.para === me.id) ? 'recebido' : '';
      return { ...fns.cartao({ jogador: o.id }), relacao, conta: !!me };
    },
    admin_insignia_apagar({ id }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      if (st.cargos.some(c => c.insignia === id)) return { erro: 'de_cargo' };
      st.insignias = st.insignias.filter(i => i.id !== id);
      Object.values(st.players).forEach(p => { p.ins = (p.ins || []).filter(x => x !== id); });
      save(); return { ok: true };
    },
    admin_insignias() {
      if (!pode('insignias')) return { erro: 'sem_permissao' };
      return st.insignias.map(i => ({ id: i.id, n: i.nome, i: i.icone, c: i.cor, de_cargo: st.cargos.some(c => c.insignia === i.id) }));
    },
    admin_dar_insignia({ jogador, insignia, dar, motivo }) {
      if (!pode('insignias')) return { erro: 'sem_permissao' };
      const i = insig(insignia), p = byIdP(jogador);
      if (!i || st.cargos.some(c => c.insignia === insignia)) return { erro: 'insignia_invalida' };
      if (isStaff(p) && !isOwner()) return { erro: 'equipe' };
      if (dar) {
        if (!(p.ins || []).includes(insignia)) reward(p, `Você ganhou a insígnia ${i.icone} ${i.nome}!`);
        p.ins = [...new Set([...(p.ins || []), insignia])]; logAction(jogador, 'dar_insignia', i.nome, motivo);
      }
      else {
        if (!okReason(motivo)) return { erro: 'motivo' };
        if (isStaff(p) && !isOwner()) return { erro: 'equipe' };
        p.ins = (p.ins || []).filter(x => x !== insignia);
        logAction(jogador, 'tirar_insignia', i.nome, motivo, `A insígnia "${i.nome}" foi removida.`);
      }
      save(); return { ok: true };
    },
    estou_online() {
      const me = player(); if (me && me.mostrar_online !== false) { me.online_em = new Date().toISOString(); save(); }
      return { ok: true };
    },
    mostrar_online({ liga }) {
      const me = player(); if (!me) return { erro: 'sem_conta' };
      me.mostrar_online = liga !== false; if (!me.mostrar_online) me.online_em = null; save(); return { ok: true };
    },
    convidar({ codigo, sala, modo }) {
      const me = player(), other = Object.values(st.players).find(p => p.codigo === String(codigo || '').replace('#', '').toUpperCase());
      if (!me) return { erro: 'sem_conta' };
      if (!/^[A-Z0-9]{5}$/.test(sala || '') || !['coop', 'versus'].includes(modo)) return { erro: 'dados' };
      if (!other) return { erro: 'nao_e_amigo' };
      st.convites = (st.convites || []).filter(c => !(c.de === me.id && c.para === other.id));
      st.convites.push({ id: Date.now(), de: me.id, para: other.id, sala, modo, criado: new Date().toISOString() });
      save(); return { ok: true };
    },
    meus_convites() {
      const me = player(); if (!me) return [];
      return (st.convites || []).filter(c => c.para === me.id).map(c => ({ id: c.id, nome: (byIdP(c.de) || {}).nome || 'Amigo', sala: c.sala, modo: c.modo, criado: c.criado }));
    },
    responder_convite({ id }) {
      st.convites = (st.convites || []).filter(c => c.id !== id); save(); return { ok: true };
    },
    mostrar_conquistas({ dados }) {
      const p = player(); if (!p) return { erro: 'sem_conta' };
      if (!dados || !Array.isArray(dados.l) || dados.l.length > 3) return { erro: 'dados' };
      p.conquistas = dados; save(); return { ok: true };
    },
    escolher_selos({ selos }) {
      const p = player(), list = selos ? [...new Set(selos)] : null;
      if (list && list.length > 3) return { erro: 'no_maximo_3' };
      if (list && list.some(id => !optionsOf(p).some(o => o.id === id))) return { erro: 'nao_e_sua' };
      p.selos = list; save(); return { ok: true, selos: list, selo: seloOf(p) };
    },
    admin_jogadores({ busca, bloqueados, pagina }) {
      if (!pode('apelidos') && !pode('insignias')) return { erro: 'sem_permissao' };
      const b = String(busca || '').toLowerCase(), c = b.replace(/[^a-z0-9]/g, '').toUpperCase();
      const all = Object.values(st.players).filter(p => (!bloqueados || p.bloqueado) && (!b || p.codigo === c || (p.nome || '').toLowerCase().includes(b)));
      return { total: all.length, jogadores: all.slice((pagina || 0) * 50, (pagina || 0) * 50 + 50).map(p => ({ codigo: p.codigo, nome: p.nome || 'Jogador ' + p.id,
        criado: new Date().toISOString(), visto: new Date().toISOString(), jogos: p.jogos || 0, bloqueado: !!p.bloqueado, cargo: (cargoOf(p) || {}).nome || null, insignias: (p.ins || []).length })) };
    },
    avisos_vistos({ ids }) {
      const p = player(); p.avisos = (p.avisos || []).filter(a => !ids.includes(a.id)); save(); return null;
    },
    // ----- torneios (as funções do jogo, como evaluate, já existem quando são chamadas)
    admin_torneio_criar(args) { return this.admin_torneio_salvar({ ...args, id: null }); },
    admin_torneio_salvar({ id, nome, descricao, inicio, fim, quantidade, insignia, palavras, contas_antigas }) {
      // o painel não carrega util.js: normalização própria aqui
      const normalizeWord = w => String(w).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
      if (!isOwner()) return { erro: 'sem_permissao' };
      const qtd = palavras && palavras.length ? palavras.length : quantidade;
      if (!nome || nome.length < 3 || !(new Date(fim) > new Date(inicio)) || !(qtd >= 1 && qtd <= 10)) return { erro: 'dados' };
      st.tours = st.tours || [];
      // o servidor de verdade confere na lista de palavras aceitas; aqui basta 5 letras e alguma vogal
      const ruim = (palavras || []).find(w => normalizeWord(w).length !== 5 || !/[AEIOU]/.test(normalizeWord(w)));
      if (ruim) return { erro: 'palavra', palavra: ruim };
      const escolhidas = palavras && palavras.length ? palavras.map(w => ({ w: w.toLowerCase(), n: normalizeWord(w) })) : null;
      if (id) {
        const t = st.tours.find(x => x.id === id);
        if (!t) return { erro: 'nao_existe' };
        Object.assign(t, { nome, descricao: descricao || null, inicio, fim, quantidade: qtd, insignia: insignia || null, contas_antigas: contas_antigas !== false });
        if (escolhidas) { t.palavras = escolhidas; t.escolhidas = true; }
      } else {
        st.tours.push({ id: st.tours.length + 1, nome, descricao: descricao || null, inicio, fim, quantidade: qtd, insignia: insignia || null,
          palavras: escolhidas, escolhidas: !!escolhidas, contas_antigas: contas_antigas !== false, partidas: {} });
      }
      save(); return { ok: true, id: id || st.tours.length };
    },
    admin_torneio_encerrar({ id }) {
      const t = (st.tours || []).find(x => x.id === id);
      if (!t) return { erro: 'nao_existe' };
      t.fim = new Date(Date.now() - 1000).toISOString(); save(); return { ok: true };
    },
    admin_torneio_palavras({ id }) {
      const t = (st.tours || []).find(x => x.id === id);
      return t ? (t.palavras || []).map(p => p.w) : { erro: 'nao_existe' };
    },
    admin_torneio_resultado({ id }) {
      return this.ranking_torneio({ torneio: id }).map(r => ({ ...r, codigo: 'X' + r.id }));
    },
    admin_torneios() {
      if (!isOwner()) return { erro: 'sem_permissao' };
      return (st.tours || []).map(t => ({ id: t.id, nome: t.nome, descricao: t.descricao, inicio: t.inicio, fim: t.fim, quantidade: t.quantidade,
        insignia: t.insignia, escolhidas: !!t.escolhidas, contas_antigas: t.contas_antigas !== false, jogado: Object.keys(t.partidas).length > 0,
        premio: t.insignia ? { n: insig(t.insignia).nome, i: insig(t.insignia).icone } : null, participantes: Object.keys(t.partidas).length, lider: null }));
    },
    // ----- painel: visão geral, sistema, histórico, aparências
    admin_visao() {
      if (!isOwner() && !cargoOf(me0())) return { erro: 'sem_permissao' };
      const now = Date.now();
      return { denuncias: Object.values(st.players).filter(p => (p.den || []).length).length, mensagens: (st.msgs || []).filter(m => !m.lida && !m.resolvida).length,
        pessoas_hoje: Object.values(st.visits || {}).filter(v => v.dia === today()).length, partidas_hoje: 0, contas: Object.keys(st.players).length,
        torneios_abertos: (st.tours || []).filter(t => new Date(t.inicio) <= now && now <= new Date(t.fim)).length, torneios_breve: 0,
        avisos_no_ar: this.anuncios().length, dias_restantes: 1000, ultima_limpeza: st.limpeza || null, ultima_copia: st.copia || null, erros_novos: isOwner() ? this.admin_erros().novos : 0, contas_vencendo: isOwner() ? (this.admin_contas_fixas().contas || []).filter(c => c.renova && c.renova <= new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)).map(c => ({ nome: c.nome, valor: c.valor, renova: c.renova, dias: Math.round((new Date(c.renova) - new Date(new Date().toISOString().slice(0, 10))) / 864e5) })) : [], dono: isOwner() };
    },
    admin_sistema() {
      if (!isOwner()) return { erro: 'sem_permissao' };
      return { banco_bytes: 12 * 1048576, tabelas: [{ nome: 'jogadores', linhas: Object.keys(st.players).length, bytes: 65536 }],
        dias_restantes: 1000, palavras_do_dia: 1103, ultima_limpeza: st.limpeza || null, ultima_copia: st.copia || null,
        usuarios_mes: Object.keys(st.players).length, visitas_hoje: Object.values(st.visits || {}).filter(v => v.dia === today()).length,
        visitas_mes: new Set(Object.values(st.visits || {}).map(v => v.visitante)).size };
    },
    registrar_erro({ mensagem, onde, versao, aparelho }) {
      st.erros = st.erros || [];
      const ver = /^[0-9]{1,3}(\.[0-9]{1,3}){1,2}$/.test(versao || '') ? versao : 'desconhecida';
      const assinatura = String(mensagem).replace(/[0-9]+/g, '#') + '|' + String(onde).replace(/:[0-9]+:[0-9]+$/, '');
      let e = st.erros.find(x => x.assinatura === assinatura && x.versao === ver);
      if (!e) st.erros.push(e = { assinatura, versao: ver, mensagem, onde, vezes: 0, aparelhos: {}, primeiro: new Date().toISOString(), resolvido: false });
      e.vezes++; e.ultimo = new Date().toISOString(); e.aparelhos[aparelho] = (e.aparelhos[aparelho] || 0) + 1;
      save(); return null;
    },
    admin_erros() {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const grupos = {};
      for (const e of st.erros || []) {
        const g = grupos[e.assinatura] = grupos[e.assinatura] || { assinatura: e.assinatura, mensagem: e.mensagem, onde: e.onde, vezes: 0, versoes: [], aparelhos: {}, primeiro: e.primeiro, ultimo: e.ultimo, resolvido: true };
        g.vezes += e.vezes; g.versoes.push({ versao: e.versao, vezes: e.vezes }); g.resolvido = g.resolvido && e.resolvido;
        if (e.ultimo > g.ultimo) g.ultimo = e.ultimo;
        for (const [k, v] of Object.entries(e.aparelhos)) g.aparelhos[k] = (g.aparelhos[k] || 0) + v;
      }
      const itens = Object.values(grupos).sort((a, b) => (a.resolvido - b.resolvido) || b.ultimo.localeCompare(a.ultimo));
      return { itens, novos: itens.filter(g => !g.resolvido).length };
    },
    admin_erro({ assinatura, acao }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      if (acao === 'apagar_resolvidos') { const antes = (st.erros || []).length; st.erros = (st.erros || []).filter(e => !e.resolvido); save(); return { ok: true, apagados: antes - st.erros.length }; }
      const lista = (st.erros || []).filter(e => e.assinatura === assinatura);
      if (!lista.length) return { erro: 'nao_encontrado' };
      lista.forEach(e => { e.resolvido = acao === 'resolver'; }); save(); return { ok: true };
    },
    admin_limpeza_agora() { if (!isOwner()) return { erro: 'sem_permissao' }; st.limpeza = new Date().toISOString(); save(); return { ok: true }; },
    admin_palavra_do_dia({ deslocamento }) { return isOwner() ? { numero: today() + deslocamento, palavra: 'teste' } : { erro: 'sem_permissao' }; },
    admin_historico() {
      if (!isOwner()) return { erro: 'sem_permissao' };
      return { total: (st.log || []).length, acoes: [], itens: (st.log || []).slice(0, 50) };
    },
    aparencias() { return st.aparencias || []; },
    admin_aparencia_salvar({ id, nome, descricao, claro, escuro, marca }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      if (!/^[a-z][a-z0-9-]{2,23}$/.test(id || '') || !nome || nome.length < 2) return { erro: 'dados' };
      if (['papel', 'classico', 'terminal', 'dourado', 'aurora', 'equipe', 'realeza', 'prancheta'].includes(id)) return { erro: 'nome_em_uso' };
      st.aparencias = (st.aparencias || []).filter(a => a.id !== id);
      st.aparencias.push({ id, nome, descricao, claro, escuro, marca });
      save(); return { ok: true, id };
    },
    admin_aparencia_apagar({ id }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      st.aparencias = (st.aparencias || []).filter(a => a.id !== id);
      st.insignias.forEach(i => { if (i.visual === id) i.visual = null; });
      save(); return { ok: true };
    },
    admin_torneio_apagar({ id }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      st.tours = (st.tours || []).filter(t => t.id !== id); save(); return { ok: true };
    },
    torneios() {
      const me = me0(), now = Date.now();
      (st.tours || []).forEach(t => {
        if (t.palavras || typeof WORD_SOURCES === 'undefined') return;
        const pool = WORD_SOURCES.classic.items.filter(x => x.n.length === 5);
        t.palavras = [...Array(t.quantidade)].map((_, i) => pool[(i * 37 + 11) % pool.length]);
        save();
      });
      return (st.tours || []).map(t => {
        const sit = now < new Date(t.inicio) ? 'em_breve' : now <= new Date(t.fim) ? 'aberto' : 'encerrado';
        const mine = me && t.partidas[me.id];
        const pts = mine ? mine.filter(p => p.fim).reduce((a, p) => a + (p.ganhou ? 7 - p.palpites.length : 0), 0) : 0;
        return { id: t.id, nome: t.nome, descricao: t.descricao, inicio: t.inicio, fim: t.fim, quantidade: t.quantidade, situacao: sit,
          premio: t.insignia ? { n: insig(t.insignia).nome, i: insig(t.insignia).icone, c: insig(t.insignia).cor } : null,
          conta_nova: false, participantes: Object.keys(t.partidas).length, eu: mine ? { pontos: pts, jogadas: mine.filter(p => p.fim).length, posicao: 1 } : null, campeao: null };
      });
    },
    meu_torneio({ torneio }) {
      const t = (st.tours || []).find(x => x.id === torneio), me = me0();
      return ((t && me && t.partidas[me.id]) || []).map(p => ({ ...p, palavra: p.fim ? t.palavras[p.ordem - 1].w : null }));
    },
    jogar_torneio({ torneio, ordem, palpite }) {
      const t = (st.tours || []).find(x => x.id === torneio), me = player();
      if (!t) return { erro: 'nao_existe' };
      if (Date.now() > new Date(t.fim)) return { erro: 'encerrado' };
      const list = t.partidas[me.id] = t.partidas[me.id] || [];
      if (ordem > 1 && !(list[ordem - 2] && list[ordem - 2].fim)) return { erro: 'fora_de_ordem' };
      if (!isAcceptedGuess('classic', palpite)) return { erro: 'palavra_invalida' };
      const p = list[ordem - 1] = list[ordem - 1] || { ordem, palpites: [], cores: [], fim: false, ganhou: null };
      if (p.fim) return { erro: 'partida_acabou' };
      const ans = t.palavras[ordem - 1], cores = evaluate(palpite, ans.n).join('');
      p.palpites.push(palpite); p.cores.push(cores);
      const ganhou = palpite === ans.n, fim = ganhou || p.palpites.length >= 6;
      if (fim) { p.fim = true; p.ganhou = ganhou; }
      save();
      return { cores, fim, ganhou, pontos: ganhou ? 7 - p.palpites.length : 0, ...(fim ? { palavra: ans.w } : {}) };
    },
    ranking_torneio({ torneio }) {
      const t = (st.tours || []).find(x => x.id === torneio), me = me0();
      if (!t) return [];
      return Object.entries(t.partidas).map(([id, list]) => {
        const p = byIdP(+id) || { nome: 'Jogador ' + id, id: +id };
        return { nome: p.nome, pontos: list.filter(x => x.fim).reduce((a, x) => a + (x.ganhou ? 7 - x.palpites.length : 0), 0),
          acertos: list.filter(x => x.ganhou).length, jogadas: list.filter(x => x.fim).length, segundos: 30, eu: me && p.id === me.id, id: p.id, selo: seloOf(p) };
      }).sort((a, b) => b.pontos - a.pontos).map((r, i) => ({ posicao: i + 1, ...r }));
    },
    // ----- chaveamento entre amigos (os outros jogadores são bots que erram tudo na hora)
    criar_chave({ nome, tamanho }) {
      const me = player();
      if (!nome || nome.length < 3 || nome.length > 30 || ![4, 8].includes(tamanho)) return { erro: 'dados' };
      st.chaves = st.chaves || [];
      const codigo = 'K' + String(st.chaves.length + 1).padStart(5, '7').replace(/[01]/g, '7');
      st.chaves.push({ codigo, nome, tamanho, dono: me.id, players: [me.id], comecou: null, partidas: {} });
      save(); return { ok: true, codigo };
    },
    entrar_chave({ codigo }) {
      const k = (st.chaves || []).find(c => c.codigo === codigo);
      return k ? { ok: true, codigo } : { erro: 'nao_existe' };
    },
    sair_chave({ codigo }) {
      const k = (st.chaves || []).find(c => c.codigo === codigo);
      if (!k) return { erro: 'nao_existe' };
      if (k.comecou) return { erro: 'ja_comecou' };
      st.chaves = st.chaves.filter(c => c !== k); save(); return { ok: true };
    },
    minhas_chaves() {
      const me = me0();
      return (st.chaves || []).filter(k => me && k.players.includes(me.id)).map(k => ({ codigo: k.codigo, nome: k.nome, tamanho: k.tamanho,
        comecou: !!k.comecou, inscritos: k.players.length, situacao: bracketTurn(k, me.id).situacao }));
    },
    ver_chave({ codigo }) {
      const k = (st.chaves || []).find(c => c.codigo === codigo), me = me0();
      if (!k || !me || !k.players.includes(me.id)) return { erro: 'nao_existe' };
      const rounds = k.tamanho === 8 ? 3 : 2, mesas = [];
      if (k.comecou) for (let r = 1; r <= rounds; r++) for (let m = 1; m <= k.tamanho / 2 ** r; m++) {
        const c = bracketMatch(k, r, m);
        const placar = c.v ? Object.fromEntries([c.a, c.b].map(id => [id, { t: (k.partidas[r + ':' + id] || { palpites: [] }).palpites.length || 6, g: !!(k.partidas[r + ':' + id] || {}).ganhou, s: 30 }])) : null;
        mesas.push({ r, m, a: c.a, b: c.b, v: c.v, prazo: new Date(Date.now() + 864e5).toISOString(), placar });
      }
      const turn = bracketTurn(k, me.id), mine = k.partidas[turn.rodada + ':' + me.id] || { palpites: [], cores: [] };
      return { codigo: k.codigo, nome: k.nome, tamanho: k.tamanho, comecou: k.comecou, dono: k.dono === me.id, rodadas: rounds,
        jogadores: k.players.map((id, i) => ({ id, nome: (byIdP(id) || {}).nome || 'Amigo ' + id, semente: k.comecou ? i + 1 : null, selo: null })),
        mesas, eu: { id: me.id, rodada: turn.rodada, situacao: turn.situacao, palpites: mine.palpites, cores: mine.cores } };
    },
    jogar_chave({ codigo, palpite }) {
      const k = (st.chaves || []).find(c => c.codigo === codigo), me = player();
      if (!k || !k.players.includes(me.id)) return { erro: 'nao_existe' };
      const turn = bracketTurn(k, me.id);
      if (turn.situacao !== 'jogar') return { erro: turn.situacao };
      if (!isAcceptedGuess('classic', palpite)) return { erro: 'palavra_invalida' };
      const key = turn.rodada + ':' + me.id, p = k.partidas[key] = k.partidas[key] || { palpites: [], cores: [], fim: false };
      const ans = k.words[turn.rodada - 1], cores = evaluate(palpite, ans.n).join('');
      p.palpites.push(palpite); p.cores.push(cores);
      const ganhou = palpite === ans.n, fim = ganhou || p.palpites.length >= 6;
      if (fim) { p.fim = true; p.ganhou = ganhou; }
      save();
      return { cores, fim, ganhou, rodada: turn.rodada, ...(fim ? { palavra: ans.w } : {}) };
    },
    // ----- avisos para todos
    anuncios() {
      const now = Date.now();
      return (st.anuncios || []).filter(a => new Date(a.inicio) <= now && now <= new Date(a.fim)).slice(0, 10);
    },
    admin_anuncios() {
      if (!pode('anuncios')) return { erro: 'sem_permissao' };
      const now = Date.now();
      return (st.anuncios || []).map(a => ({ ...a, autor: 'Dono',
        situacao: now < new Date(a.inicio) ? 'agendado' : now <= new Date(a.fim) ? 'no_ar' : 'encerrado',
        votos: a.opcoes ? this._votos(a) : null }));
    },
    _votos(a) {
      const v = Object.values((st.votos || {})[a.id] || {});
      return a.opcoes.map((_, i) => v.filter(x => x === i).length);
    },
    votar({ anuncio, opcao, visitante }) {
      const a = this.anuncios().find(x => x.id === anuncio && x.opcoes);
      if (!a) return { erro: 'encerrada' };
      if (!(opcao >= 0 && opcao < a.opcoes.length)) return { erro: 'opcao' };
      if (!visitante) return { erro: 'sem_aparelho' };
      st.votos = st.votos || {};
      st.votos[a.id] = { ...(st.votos[a.id] || {}), [visitante]: opcao };
      save(); return { ok: true, votos: a.resultado_publico ? this._votos(a) : null };
    },
    admin_anuncio_salvar({ titulo, texto, formato, inicio, fim, botao, acao, link, opcoes, resultado_publico }) {
      if (!pode('anuncios')) return { erro: 'sem_permissao' };
      if (!titulo || titulo.length < 3 || !texto || texto.length < 3 || !(new Date(fim) > new Date(inicio))) return { erro: 'dados' };
      if (acao === 'link' && !/^https:\/\/[^\s<>"']+$/.test(link || '')) return { erro: 'dados' };
      st.anuncios = st.anuncios || [];
      const id = st.anuncios.length + 1;
      if (opcoes && (opcoes.length < 2 || opcoes.length > 5 || formato !== 'janela' || acao)) return { erro: 'enquete' };
      st.anuncios.unshift({ id, titulo, texto, formato, inicio, fim, botao: acao ? botao : null, acao: acao || null, link: acao === 'link' ? link : null,
        opcoes: opcoes || null, resultado_publico: !!(opcoes && resultado_publico) });
      save(); return { ok: true, id };
    },
    admin_anuncio_encerrar({ id }) {
      if (!pode('anuncios')) return { erro: 'sem_permissao' };
      const a = (st.anuncios || []).find(x => x.id === id);
      if (!a) return { erro: 'nao_existe' };
      a.fim = new Date(Date.now() - 1000).toISOString(); save(); return { ok: true };   // o relógio dos testes fica parado
    },
    copia_de_seguranca() {
      if (!window.__mockSrv.admin) return { erro: 'sem_permissao' };
      st.copia = new Date().toISOString(); save();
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
    jogar_dia({ palpite, ...resto }) {
      // servidor ainda com o SQL antigo (o site novo chegou antes da Action): não conhece "comeco"
      if (window.__mockSrv.semComeco && 'comeco' in resto) {
        throw Object.assign(new Error('Could not find the function public.jogar_dia(comeco, palpite) in the schema cache'), { code: 'PGRST202' });
      }
      window.__mockSrv.comecos = [...(window.__mockSrv.comecos || []), resto.comeco || null];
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
      // insígnias de data (como no servidor): quem termina a do dia dentro das datas ganha
      let novas = [];
      if (won !== null) {
        const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
        novas = st.insignias.filter(i => i.entrega_de && i.entrega_de <= hoje && hoje <= i.entrega_ate && !(p.ins || []).includes(i.id));
        p.ins = [...(p.ins || []), ...novas.map(i => i.id)];
      }
      save();
      return { dia: day, cores: colors(g, a.n), tentativa: n, fim: won !== null, ganhou: !!won,
        ...(won !== null ? { palavra: a.n, emoji: a.emoji, segundos: game.segundos, sequencia: seq } : {}),
        ...(novas.length ? { insignias_novas: novas.map(i => ({ nome: i.nome, icone: i.icone, visual: i.visual })) } : {}) };
    },
    partida_de_hoje() {
      const p = player(), day = today(), a = answerFor(day), game = st.games[p.id + ':' + day];
      if (!game) return { dia: day, palpites: [], cores: [], fim: false, ganhou: false };
      return { dia: day, palpites: game.palpites, cores: game.palpites.map(g => colors(g, a.n)), fim: game.ganhou !== null,
        ganhou: !!game.ganhou, ...(game.ganhou !== null ? { palavra: a.n, emoji: a.emoji, segundos: game.segundos } : {}) };
    },
    meu_perfil() {
      const p = player();
      const espera = p.nome && !p.nome.startsWith('Sr(a) ') && !(p.correcao_ate > Date.now()) && p.troca_em > Date.now();
      return { nome: p.nome || 'Jogador ' + p.id, nome_escolhido: !!p.nome, codigo: p.codigo, mostrar_online: p.mostrar_online !== false,
        troca_em: espera ? new Date(p.troca_em).toISOString() : null, correcao_ate: p.correcao_ate > Date.now() ? new Date(p.correcao_ate).toISOString() : null, jogos: p.jogos, vitorias: p.vitorias,
        sequencia: liveSeq(p), melhor: p.melhor, ultimo_dia: p.ultimo_dia, dist: p.dist, progresso: p.progresso, progresso_em: p.progresso_em,
        insignias: optionsOf(p).map(o => ({ id: o.id, n: o.nome, i: o.icone, c: o.cor, cargo: o.cargo, d: o.descricao || null, v: o.visual || null })), selos_escolhidos: p.selos ?? null, selo: seloOf(p),
        equipe: isStaff(p) || isOwner(), avisos: p.avisos || [], sem_anuncios: !!p.sem_anuncios };
    },
    preco_apoio() {
      const c = st.apoioPreco || { preco: 19.99 }, agora = Date.now(), dia = (d, n = 0) => new Date(`${d}T00:00:00-03:00`).getTime() + n * 864e5;
      const p = (st.promos || []).find(x => agora >= dia(x.de) && agora < dia(x.ate, 1) && x.promo < c.preco);
      const legado = !p && c.promo && agora >= dia(c.promo_de) && agora < dia(c.promo_ate, 1) ? c.promo : null;   // testes antigos
      const promo = p ? p.promo : legado;
      const prox = !promo && (st.promos || []).filter(x => x.antecedencia > 0 && agora < dia(x.de) && agora >= dia(x.de, -x.antecedencia) && (x.previa || x.aviso))
        .sort((a, b) => a.de.localeCompare(b.de))[0];
      return { preco: c.preco, promo, promo_ate: p ? p.ate : legado ? c.promo_ate : null, vale: promo || c.preco,
        aviso: p && p.aviso ? { id: p.id, texto: p.aviso, nome: p.nome, contagem: p.contagem, estilo: p.estilo, fim: new Date(dia(p.ate, 1)).toISOString() } : null,
        previa: prox ? { id: prox.id, texto: prox.previa || prox.aviso, nome: prox.nome, estilo: prox.estilo, promo: prox.promo, preco: c.preco, inicio: new Date(dia(prox.de)).toISOString() } : null };
    },
    admin_promocao_salvar({ id, nome, de, ate, promo, aviso, contagem = true, estilo = 'festa', antecedencia = 0, previa }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const preco = (st.apoioPreco || { preco: 19.99 }).preco, lista = st.promos = st.promos || [];
      if (!(promo >= 1) || promo >= preco || !de || !ate || ate < de || (new Date(ate) - new Date(de)) / 864e5 > 60) return { erro: 'promo' };
      if (lista.some(p => p.id !== id && p.de <= ate && p.ate >= de)) return { erro: 'sobrepoe' };
      const dados = { nome: nome || null, de, ate, preco, promo, aviso: aviso || null, contagem: contagem !== false, estilo, antecedencia: antecedencia || 0, previa: previa || null };
      if (id) { const p = lista.find(x => x.id === id); if (!p) return { erro: 'nao_existe' }; Object.assign(p, dados); }
      else lista.push({ id: (st.promoId = (st.promoId || 0) + 1), vistos: 0, cliques: 0, fechados: 0, ...dados });
      save();
      return { ok: true };
    },
    admin_promocao_apagar({ id }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      st.promos = (st.promos || []).filter(p => p.id !== id);
      save();
      return { ok: true };
    },
    admin_promocoes() {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), apoios = st.apoios || [];
      const lista = (st.promos || []).slice().sort((a, b) => b.de.localeCompare(a.de)).map(p => {
        const no = apoios.filter(a => a.quando.slice(0, 10) >= p.de && a.quando.slice(0, 10) <= p.ate);
        return { ...p, situacao: hoje < p.de ? 'agendada' : hoje > p.ate ? 'encerrada' : 'no_ar', apoios: no.length,
          receita: no.reduce((t, a) => t + a.valor, 0), sem_anuncios: no.filter(a => a.sem_anuncios).length,
          dias: Math.max(0, Math.round((new Date(hoje < p.ate ? hoje : p.ate) - new Date(p.de)) / 864e5) + 1), antes_por_dia: 0 };
      });
      return { hoje, agora: this.preco_apoio(), lista };
    },
    promo_evento({ id, evento }) {
      const a = this.preco_apoio().aviso, p = a && (st.promos || []).find(x => x.id === id && x.id === a.id);
      if (!p) return null;
      if (evento === 'visto') p.vistos++;
      if (evento === 'clique') p.cliques++;
      if (evento === 'fechou') p.fechados++;
      save();
      return null;
    },
    admin_apoio_registrar({ codigo, valor }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const o = Object.values(st.players).find(p => p.codigo === String(codigo || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase());
      if (!o) return { erro: 'nao_encontrado' };
      if (!(valor > 0)) return { erro: 'valor' };
      const livre = valor >= this.preco_apoio().vale, antes = !!o.sem_anuncios;
      if (livre) o.sem_anuncios = true;
      (st.apoios = st.apoios || []).unshift({ quando: new Date().toISOString(), valor, origem: 'pix', sem_anuncios: livre, nome: o.nome, codigo: o.codigo });
      save();
      return { ok: true, nome: o.nome, codigo: o.codigo, sem_anuncios: livre || antes, liberou_agora: livre && !antes };
    },
    admin_apoio_preco({ preco, promo, promo_de, promo_ate }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      if (!(preco >= 1)) return { erro: 'preco' };
      if (promo != null && (promo >= preco || !promo_de || !promo_ate || promo_ate < promo_de)) return { erro: 'promo' };
      st.apoioPreco = { preco };
      if (promo != null) {
        st.promos = (st.promos || []).filter(p => !(p.de <= promo_ate && p.ate >= promo_de));
        st.promos.push({ id: (st.promoId = (st.promoId || 0) + 1), de: promo_de, ate: promo_ate, preco, promo, contagem: true, estilo: 'festa', antecedencia: 0, vistos: 0, cliques: 0, fechados: 0 });
      }
      save();
      return { ok: true, preco: this.preco_apoio() };
    },
    admin_financas() {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const fin = st.financas || [], apoios = st.apoios || [], agora = new Date();
      const meses = Array.from({ length: 12 }, (_, i) => {
        const d = new Date(agora.getFullYear(), agora.getMonth() - 11 + i, 1), ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const doMes = apoios.filter(a => a.quando.slice(0, 7) === ym), ad = fin.find(f => f.tipo === 'anuncios' && f.dia.slice(0, 7) === ym);
        return { mes: ym, apoios: doMes.reduce((t, a) => t + a.valor, 0), apoiadores: new Set(doMes.map(a => a.codigo)).size,
          anuncios: ad ? ad.valor : 0, anuncios_lancado: !!ad,
          outras: fin.filter(f => f.tipo === 'receita' && f.dia.slice(0, 7) === ym).reduce((t, f) => t + f.valor, 0), custos: fin.filter(f => f.tipo === 'custo' && f.dia.slice(0, 7) === ym).reduce((t, f) => t + f.valor, 0) };
      });
      return { meta: st.meta || null, meses, ticket_medio: apoios.length ? apoios.reduce((t, a) => t + a.valor, 0) / apoios.length : null,
        apoios_sem_anuncios: apoios.filter(a => a.sem_anuncios).length, apoios_livres: apoios.filter(a => !a.sem_anuncios).length,
        apoiadores: new Set(apoios.map(a => a.codigo)).size, contas: Object.values(st.players).filter(p => p.nome).length,
        contas_ativas_30d: Object.values(st.players).filter(p => p.nome).length, apoiadores_ativos_30d: new Set(apoios.map(a => a.codigo)).size,
        promocoes: st.promocoes || [], lancamentos: fin.slice().reverse() };
    },
    admin_financas_salvar({ tipo, dia, valor, descricao, categoria, recorrencia }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      if (!(valor > 0)) return { erro: 'valor' };
      if ((tipo === 'custo' || tipo === 'receita') && !descricao) return { erro: 'descricao' };
      st.financas = (st.financas || []).filter(f => !(tipo === 'anuncios' && f.tipo === 'anuncios' && f.dia.slice(0, 7) === dia.slice(0, 7)));
      st.financas.push({ id: Math.floor(Date.now() + Math.random() * 1e6), tipo, dia: tipo === 'anuncios' ? dia.slice(0, 7) + '-01' : dia, valor, descricao: descricao || null,
        categoria: tipo === 'custo' ? categoria || 'outros' : 'outros', recorrencia: tipo === 'custo' ? recorrencia || 'unico' : 'unico' });
      save(); return { ok: true };
    },
    admin_financas_editar({ id, dia, valor, descricao, categoria, recorrencia }) {
      const f = (st.financas || []).find(x => x.id === id);
      if (!f) return { erro: 'nao_existe' };
      if (!(valor > 0)) return { erro: 'valor' };
      const novoDia = f.tipo === 'anuncios' ? dia.slice(0, 7) + '-01' : dia;
      if (f.tipo === 'anuncios' && st.financas.some(x => x.id !== id && x.tipo === 'anuncios' && x.dia === novoDia)) return { erro: 'mes_ja_lancado' };
      Object.assign(f, { dia: novoDia, valor, descricao: f.tipo === 'anuncios' ? null : descricao,
        categoria: f.tipo === 'custo' ? categoria || 'outros' : 'outros', recorrencia: f.tipo === 'custo' ? recorrencia || 'unico' : 'unico' });
      save(); return { ok: true };
    },
    admin_financas_apagar({ id }) {
      st.financas = (st.financas || []).filter(f => f.id !== id); save(); return { ok: true };
    },
    admin_contas_fixas() {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const fin = this.admin_financas(), mes = fin.meses[fin.meses.length - 1];
      const hoje = new Date().toISOString().slice(0, 10);
      const renova = c => { if (!c.vence) return null; if (c.recorrencia === 'unico') return c.vence;
        const d = new Date(c.vence + 'T12:00:00Z'); while (d.toISOString().slice(0, 10) < hoje) { if (c.recorrencia === 'mensal') d.setUTCMonth(d.getUTCMonth() + 1); else d.setUTCFullYear(d.getUTCFullYear() + 1); }
        return d.toISOString().slice(0, 10); };
      return { hoje, contas: (st.contas || []).map(c => ({ ...c, renova: renova(c), lancar: null })), receita_mes: mes.apoios + mes.anuncios + mes.outras,
        receita_ano: fin.meses.filter(m => m.mes.slice(0, 4) === mes.mes.slice(0, 4)).reduce((t, m) => t + m.apoios + m.anuncios + m.outras, 0),
        lucro_total: fin.meses.reduce((t, m) => t + m.apoios + m.anuncios + m.outras - m.custos, 0) };
    },
    admin_conta_fixa_salvar({ id, nome, valor, recorrencia, vence, comentario, categoria }) {
      st.contas = st.contas || [];
      const conta = { id: id || Math.floor(Date.now() + Math.random() * 1e6), nome, valor, recorrencia, vence: vence || null, comentario: comentario || null, categoria: categoria || 'outros' };
      if (id) st.contas = st.contas.map(c => (c.id === id ? conta : c)); else st.contas.push(conta);
      save(); return { ok: true };
    },
    admin_conta_paguei({ id }) {
      const c = (st.contas || []).find(x => x.id === id);
      if (!c) return { erro: 'nao_existe' };
      const info = this.admin_contas_fixas().contas.find(x => x.id === id);
      this.admin_financas_salvar({ tipo: 'custo', dia: new Date().toISOString().slice(0, 10), valor: c.valor, descricao: c.nome, categoria: c.categoria, recorrencia: c.recorrencia });
      c.pago = info.lancar || info.renova; save(); return { ok: true, vencimento: c.pago };
    },
    admin_extrato({ de, ate }) {
      if (!isOwner()) return { erro: 'sem_permissao' };
      if (!de || !ate || ate < de) return { erro: 'dados' };
      const dentro = d => d >= de && d <= ate;
      return { hoje: new Date().toISOString().slice(0, 10),
        apoios: (st.apoios || []).map(a => ({ dia: String(a.quando).slice(0, 10), valor: a.valor, sem_anuncios: !!a.sem_anuncios })).filter(a => dentro(a.dia)),
        financas: (st.financas || []).filter(f => dentro(f.dia)).sort((a, b) => (a.dia < b.dia ? -1 : 1)) };
    },
    admin_conta_fixa_apagar({ id }) { st.contas = (st.contas || []).filter(c => c.id !== id); save(); return { ok: true }; },
    admin_apoio_meta({ meta }) { st.meta = meta || null; save(); return { ok: true }; },
    admin_apoios() {
      if (!isOwner()) return { erro: 'sem_permissao' };
      const lista = st.apoios || [];
      return { config: st.apoioPreco || { preco: 19.99 }, agora: this.preco_apoio(), total: lista.reduce((s, a) => s + a.valor, 0),
        total_mes: lista.reduce((s, a) => s + a.valor, 0), quantos: lista.length, sem_anuncios: Object.values(st.players).filter(p => p.sem_anuncios).length,
        por_origem: lista.length ? { pix: lista.reduce((s, a) => s + a.valor, 0) } : {}, ultimos: lista };
    },
    definir_nome({ nome }) {
      const p = player(), n = String(nome || '').trim().replace(/\s+/g, ' ');
      if (p.bloqueado) return { erro: 'bloqueado' };
      const fofo = (p.nome || '').startsWith('Sr(a) ');
      if (p.nome && !fofo && !(p.correcao_ate > Date.now()) && p.troca_em > Date.now()) return { erro: 'espera', troca_em: new Date(p.troca_em).toISOString() };
      if (n.length < 3 || n.length > 20 || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(n)) return { erro: 'nome_invalido' };
      const junto = n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/0/g, 'o').replace(/4/g, 'a').replace(/3/g, 'e').replace(/[^a-z]/g, '');
      if (['merda', 'bosta', 'letrada', 'myusei', 'admin'].some(t => junto.includes(t))) {
        p.nome = 'Sr(a) Coelho(a) ' + (1000 + st.nextId * 7); save();
        return { ok: true, nome: p.nome, trocado: true };
      }
      if (Object.values(st.players).some(o => o !== p && o.nome && o.nome.toLowerCase() === n.toLowerCase())) return { erro: 'nome_em_uso' };
      if (!p.nome || fofo && !p.troca_em) { p.correcao_ate = Date.now() + 864e5; p.troca_em = Date.now() + 30 * 864e5; }
      else if (p.correcao_ate > Date.now()) p.correcao_ate = 0;
      else { p.correcao_ate = 0; p.troca_em = Date.now() + 30 * 864e5; }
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
    ranking_do_dia({ amigos } = {}) {
      const day = today(), me = st.players[uid()], circle = circleOf(me);
      const rows = Object.values(st.games).filter(g => g.dia === day && g.ganhou && (!amigos || circle.has(g.jogador)))
        .sort((a, b) => a.palpites.length - b.palpites.length || a.segundos - b.segundos)
        .map((g, i) => { const p = Object.values(st.players).find(o => o.id === g.jogador);
          return { posicao: i + 1, nome: p.nome || 'Jogador ' + p.id, tentativas: g.palpites.length, segundos: g.segundos, sequencia: liveSeq(p), eu: p === me, id: p.id, selo: seloOf(p) }; });
      return rows.filter(r => r.posicao <= 50 || r.eu);
    },
    ranking_da_semana() { return []; },
    ranking_do_mes({ amigos } = {}) {
      const me = st.players[uid()], circle = circleOf(me), pts = {};
      Object.values(st.games).filter(g => g.ganhou && (!amigos || circle.has(g.jogador)))
        .forEach(g => { pts[g.jogador] = pts[g.jogador] || { pontos: 0, dias: 0, segundos: 0 }; pts[g.jogador].pontos += 7 - g.palpites.length; pts[g.jogador].dias++; pts[g.jogador].segundos += g.segundos; });
      return Object.entries(pts).sort((a, b) => b[1].pontos - a[1].pontos).map(([id, v], i) => {
        const p = Object.values(st.players).find(o => o.id === +id);
        return { posicao: i + 1, nome: p.nome || 'Jogador ' + p.id, ...v, eu: p === me, id: p.id, selo: seloOf(p) };
      }).filter(r => r.posicao <= 50 || r.eu);
    },
    ranking_de_sequencias({ amigos } = {}) {
      const me = st.players[uid()], circle = circleOf(me);
      return Object.values(st.players).filter(p => liveSeq(p) > 0 && (!amigos || circle.has(p.id))).sort((a, b) => b.sequencia - a.sequencia)
        .map((p, i) => ({ posicao: i + 1, nome: p.nome || 'Jogador ' + p.id, sequencia: p.sequencia, melhor: p.melhor, eu: p === me, id: p.id, selo: seloOf(p) }));
    },
    adicionar_amigo({ codigo }) {
      const friendsOf = id => (st.friends || []).filter(f => f.includes(id)).length;
      const me = player(), c = String(codigo || '').replace(/[^a-z0-9]/gi, '').toUpperCase();
      const o = Object.values(st.players).find(p => p.codigo === c);
      if (!o) return { erro: 'nao_encontrado' };
      if (o === me) return { erro: 'proprio' };
      st.friends = st.friends || []; st.requests = st.requests || [];
      if (st.friends.some(f => f.includes(me.id) && f.includes(o.id))) return { erro: 'ja_amigos' };
      if (friendsOf(me.id) >= 50) return { erro: 'limite_amigos' };            // o mesmo limite de estrutura.sql
      if (friendsOf(o.id) >= 50) return { erro: 'limite_amigos_outro' };
      if (st.requests.some(r => r.de === o.id && r.para === me.id)) {
        st.requests = st.requests.filter(r => !(r.de === o.id && r.para === me.id));
        st.friends.push([me.id, o.id]); friendNote(o, me, true); save(); return { ok: true, amigos: true };
      }
      if (!st.requests.some(r => r.de === me.id && r.para === o.id)) { st.requests.push({ de: me.id, para: o.id }); friendNote(o, me, false); }
      save(); return { ok: true, pedido: true };
    },
    responder_pedido({ codigo, aceitar }) {
      const friendsOf = id => (st.friends || []).filter(f => f.includes(id)).length;
      const me = player(), o = Object.values(st.players).find(p => p.codigo === codigo);
      if (!o || !(st.requests || []).some(r => r.de === o.id && r.para === me.id)) return { erro: 'sem_pedido' };
      if (aceitar && friendsOf(me.id) >= 50) return { erro: 'limite_amigos' };
      if (aceitar && friendsOf(o.id) >= 50) return { erro: 'limite_amigos_outro' };
      st.requests = (st.requests || []).filter(r => !(r.de === o.id && r.para === me.id));
      if (aceitar) { st.friends = st.friends || []; st.friends.push([me.id, o.id]); friendNote(o, me, true); }
      me.avisos = (me.avisos || []).filter(a => !(a.tipo === 'amizade' && a.texto.endsWith(`(#${o.codigo}) quer ser seu amigo.`)));
      save(); return { ok: true };
    },
    remover_amigo({ codigo }) {
      const me = player(), o = Object.values(st.players).find(p => p.codigo === codigo);
      st.friends = (st.friends || []).filter(f => !(f.includes(me.id) && f.includes(o.id)));
      st.requests = (st.requests || []).filter(r => !(r.de === me.id && r.para === o.id));
      save(); return { ok: true };
    },
    meus_amigos() {
      const me = player(), byId = id => Object.values(st.players).find(p => p.id === id);
      const mostro = me.mostrar_online !== false;
      const view = p => ({ codigo: p.codigo, nome: p.nome || 'Jogador ' + p.id, sequencia: liveSeq(p), jogou_hoje: p.ultimo_dia === today(), selo: seloOf(p),
        visto: mostro && p.mostrar_online !== false ? p.online_em || null : null });
      return {
        amigos: (st.friends || []).filter(f => f.includes(me.id)).map(f => view(byId(f[0] === me.id ? f[1] : f[0]))),
        recebidos: (st.requests || []).filter(r => r.para === me.id).map(r => view(byId(r.de))),
        enviados: (st.requests || []).filter(r => r.de === me.id).map(r => view(byId(r.para))),
      };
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
          try { return { data: call(name, args), error: null }; } catch (e) { return { data: null, error: { message: e.message, code: e.code } }; }
        },
      };
    },
  };

  /* Chaveamento no servidor de teste: a mesma regra do de verdade, mas os bots
     (ids negativos) contam como se tivessem errado tudo assim que o confronto abre. */
  function bracketMatch(k, r, m) {
    let a, b;
    if (r === 1) { a = k.players[2 * m - 2]; b = k.players[2 * m - 1]; }
    else { a = bracketMatch(k, r - 1, 2 * m - 1).v; b = bracketMatch(k, r - 1, 2 * m).v; }
    if (!a || !b) return { a, b, v: null };
    const res = id => (id < 0 ? { fim: true, ganhou: false, palpites: Array(6) } : k.partidas[r + ':' + id] || {});
    const pa = res(a), pb = res(b);
    if (!pa.fim || !pb.fim) return { a, b, v: null };
    if (pa.ganhou !== pb.ganhou) return { a, b, v: pa.ganhou ? a : b };
    return { a, b, v: pa.palpites.length <= pb.palpites.length ? a : b };
  }
  function bracketTurn(k, id) {
    if (!k.comecou) return { situacao: 'inscricao' };
    const rounds = k.tamanho === 8 ? 3 : 2;
    for (let r = 1; r <= rounds; r++) for (let m = 1; m <= k.tamanho / 2 ** r; m++) {
      const c = bracketMatch(k, r, m);
      if (c.a !== id && c.b !== id) continue;
      if (!c.a || !c.b) return { rodada: r, situacao: 'aguardando' };
      if (!c.v) return { rodada: r, situacao: (k.partidas[r + ':' + id] || {}).fim ? 'aguardando' : 'jogar' };
      if (c.v !== id) return { rodada: r, situacao: 'eliminado' };
      if (r === rounds) return { rodada: r, situacao: 'campeao' };
    }
    return { situacao: 'aguardando' };
  }

  window.__mockSrv = {
    /** Teste: completa a chave com bots e começa (com palavras fixas). */
    encherChave(codigo) {
      const k = st.chaves.find(c => c.codigo === codigo);
      while (k.players.length < k.tamanho) k.players.push(-k.players.length);
      const pool = WORD_SOURCES.classic.items.filter(x => x.n.length === 5);
      k.words = [pool[3], pool[8], pool[13]];
      k.comecou = new Date().toISOString();
      save();
    }, answerFor, state: st, save, offline: false, today: () => today() };
})();
