/* Painel do Letrada: para o dono (privado.admins) e a equipe (cargos com permissões).
   Cada aba aparece só para quem pode usá-la (veja supabase/LEIAME.md). */
const URLS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
  'https://unpkg.com/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
];
// o painel nunca abre dentro de outro site (evita clique enganado por cima de uma página falsa)
if (window.top !== window.self) { document.documentElement.innerHTML = ''; throw new Error('painel dentro de outra página'); }
const $ = s => document.querySelector(s);
/** Escapa texto para colocar no HTML. */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Porcentagem arredondada (— quando não há base). */
const pct = (a, b) => (b ? Math.round(100 * a / b) + '%' : '—');
let sb = null;

/** Carrega a biblioteca do Supabase, tentando cada endereço. */
function carregar(urls) {
  return urls.reduce((p, url) => p.catch(() => new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = erro; document.head.append(s);
  })), Promise.reject());
}

/** Põe o conteúdo da aba atual na tela. */
function mostrar(html) { $('#conteudo').innerHTML = html; }

/** Liga o painel: conecta ao servidor e confere o acesso. */
async function iniciar() {
  try { if (!window.supabase) await carregar(URLS); } catch (e) { return mostrar('<div class="msg">Sem conexão com o servidor.</div>'); }
  sb = window.supabase.createClient(SERVER.url, SERVER.key, {
    auth: { storageKey: 'letrada-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  });
  sb.auth.onAuthStateChange((evento, sessao) => setTimeout(() => sessao ? atualizar() : pedirLogin(), 0));
}

/** Tela de entrar com Google. */
function pedirLogin() {
  $('#acoes').hidden = true;
  $('#abas').hidden = true;
  mostrar(`<div class="msg"><p>Entre com a conta Google de administrador do Letrada.</p>
    <button class="btn pri" id="entrar">Entrar com Google</button></div>`);
  $('#entrar').onclick = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
}

let aba = null;
let acesso = null;           // { dono, permissoes: [...] } de meu_acesso
/** A pessoa tem esta permissão? */
const pode = p => !!acesso && (acesso.dono || acesso.permissoes.includes(p));
/* Abas e quem vê cada uma. */
const ABAS = {
  numeros: () => pode('numeros'),
  moderacao: () => pode('apelidos') || pode('insignias') || pode('anuncios'),
  jogadores: () => pode('apelidos') || pode('insignias'),
  mensagens: () => pode('mensagens'),
  torneios: () => acesso && acesso.dono,
  equipe: () => acesso && acesso.dono,
};

/** Recarrega a aba atual. */
async function atualizar() {
  if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname);
  if (!acesso) {
    const { data, error } = await sb.rpc('meu_acesso');
    if (error) return mostrar(`<div class="msg">Erro ao carregar: ${esc(error.message)}</div>`);
    acesso = data;
    if (!acesso.dono && !acesso.permissoes.length) {
      acesso = null;
      $('#acoes').hidden = true;
      $('#abas').hidden = true;
      return mostrar(`<div class="msg"><p><b>Esta conta não faz parte da equipe.</b></p>
        <p class="note">O dono libera pela aba Equipe. Para virar dono, rode no SQL Editor do Supabase (trocando pelo seu e-mail):</p>
        <p><code>insert into privado.admins select id from auth.users where email = 'SEU-EMAIL@gmail.com';</code></p>
        <button class="btn" id="sair2">Sair</button></div>`), ($('#sair2').onclick = () => sb.auth.signOut());
    }
    document.querySelectorAll('#abas [data-aba]').forEach(b => { b.hidden = !ABAS[b.dataset.aba](); });
    $('#backup').hidden = !acesso.dono;
    if (!aba || !ABAS[aba]()) aba = Object.keys(ABAS).find(a => ABAS[a]());
    document.querySelectorAll('#abas button').forEach(x => x.setAttribute('aria-pressed', x.dataset.aba === aba));
  }
  $('#acoes').hidden = false;
  $('#abas').hidden = false;
  $('#dias').hidden = aba !== 'numeros';
  if (aba === 'moderacao') return carregarModeracao();
  if (aba === 'mensagens') return carregarMensagens();
  if (aba === 'equipe') return carregarEquipe();
  if (aba === 'jogadores') return carregarJogadores();
  if (aba === 'torneios') return carregarTorneios();
  const { data, error } = await sb.rpc('painel', { dias: +$('#dias').value });
  if (error || !data || data.erro) return mostrar(`<div class="msg">Erro ao carregar${error ? ': ' + esc(error.message) : ''}.</div>`);
  marcarNovas(data.mensagens_novas);
  desenhar(data);
}

/** Aba "Números": visitas, partidas e gráficos. */
function desenhar(p) {
  const dias = p.dias, hoje = dias[dias.length - 1] || {}, ontem = dias[dias.length - 2] || {};
  const max = Math.max(1, ...dias.map(d => d.pessoas));
  const comVolta = dias.filter(d => d.voltaram !== null && d.pessoas);
  const voltaMedia = comVolta.length ? pct(comVolta.reduce((a, d) => a + d.voltaram, 0), comVolta.reduce((a, d) => a + d.pessoas, 0)) : '—';
  mostrar(`
    <h2>Hoje</h2>
    <div class="cards">
      <div class="card"><b>${hoje.pessoas || 0}</b><small>pessoas abriram o jogo</small></div>
      <div class="card"><b>${hoje.novas || 0}</b><small>pela primeira vez</small></div>
      <div class="card"><b>${hoje.diaria || 0}</b><small>terminaram a Palavra do dia · ${pct(hoje.acertos, hoje.diaria)} acertaram</small></div>
      <div class="card"><b>${pct(ontem.voltaram, ontem.pessoas)}</b><small>de quem veio ontem voltou hoje</small></div>
    </div>
    <h2>No período</h2>
    <div class="cards">
      <div class="card"><b>${voltaMedia}</b><small>voltam no dia seguinte (média)</small></div>
      <div class="card"><b>${p.pessoas_7d}</b><small>pessoas diferentes nos últimos 7 dias</small></div>
      <div class="card"><b>${p.contas}</b><small>contas Google · ${p.contas_ativas_7d} ativas na semana</small></div>
      <div class="card"><b>${p.denuncias_pendentes}</b><small>apelidos denunciados</small></div>
      <div class="card"><b>${p.mensagens_novas || 0}</b><small>sugestões e erros novos</small></div>
    </div>
    <h2>Pessoas por dia</h2>
    <div class="chart" role="img" aria-label="Pessoas por dia">${dias.map(d => `<div class="bar" style="height:${100 * d.pessoas / max}%" title="${esc(d.data)}: ${d.pessoas} pessoas, ${d.novas} novas"><i style="height:${d.pessoas ? 100 * d.novas / d.pessoas : 0}%"></i></div>`).join('')}</div>
    <div class="legend"><span class="a">quem voltou</span><span>primeira vez</span></div>
    <h2>Dia a dia</h2>
    <div class="scroll"><table>
      <thead><tr><th>Dia</th><th>Pessoas</th><th>Novas</th><th>Voltaram no dia seguinte</th><th>Palavra do dia</th><th>Acertos</th><th>Contas novas</th></tr></thead>
      <tbody>${dias.slice().reverse().map(d => `<tr><td>${esc(d.data)}</td><td>${d.pessoas}</td><td>${d.novas}</td>
        <td>${d.voltaram === null ? '—' : `${d.voltaram} (${pct(d.voltaram, d.pessoas)})`}</td><td>${d.diaria}</td><td>${pct(d.acertos, d.diaria)}</td><td>${d.contas_novas}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="note">Contagem sem rastreador: cada aparelho tem um código aleatório, guardado por 90 dias, sem nome nem e-mail. Quem limpa o navegador conta como pessoa nova. "Palavra do dia" soma quem jogou com e sem conta.</p>`);
}

/* ---------- moderação ---------- */

const MOTIVOS = { filtro: 'filtro automático', denuncias: '3 denúncias', 'termo novo': 'termo proibido depois' };
/** Data e hora curtas no horário de Brasília. */
const quando = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const ACOES = {
  renomear: 'trocou o apelido', proibir: 'trocou e proibiu o termo', bloquear: 'trocou e bloqueou', desbloquear: 'desbloqueou',
  ignorar: 'ignorou as denúncias', liberar_troca: 'liberou a troca de apelido', proibir_termo: 'proibiu o termo', liberar_termo: 'tirou o termo da lista',
  dar_insignia: 'deu a insígnia', tirar_insignia: 'tirou a insígnia', dar_cargo: 'deu o cargo', tirar_cargo: 'tirou da equipe',
  cargo_criar: 'criou o cargo', cargo_editar: 'editou o cargo', cargo_apagar: 'apagou o cargo', criar_insignia: 'criou a insígnia', apagar_insignia: 'apagou a insígnia',
};
const PENALIDADES = ['renomear', 'proibir', 'bloquear'];
/** Campo de motivo, obrigatório em toda penalidade. */
const campoMotivo = () => '<input type="text" maxlength="300" data-motivo placeholder="Motivo (obrigatório para trocar, bloquear e proibir; a pessoa vê)" aria-label="Motivo">';

/** Tabela do histórico da equipe. */
function historicoHtml(lista, comAlvo) {
  if (!lista || !lista.length) return '<p class="note">Nada ainda.</p>';
  return `<div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th>${comAlvo ? '<th>Em quem</th>' : ''}<th>Motivo</th></tr></thead><tbody>
    ${lista.map(h => `<tr><td>${quando(h.quando)}</td><td>${esc(h.autor || '—')}</td><td>${esc(ACOES[h.acao] || h.acao)}${h.detalhe ? ` <small>${esc(h.detalhe)}</small>` : ''}</td>
      ${comAlvo ? `<td>${h.alvo ? esc(h.alvo) + (h.codigo ? ` <small>#${esc(h.codigo)}</small>` : '') : '—'}</td>` : ''}<td>${esc(h.motivo || '—')}</td></tr>`).join('')}
  </tbody></table></div>`;
}

const buscaHtml = `<h2>Buscar jogador pelo ID</h2>
    <div class="row" id="busca"><input type="text" placeholder="#7K3Q9P" aria-label="ID do jogador" autocomplete="off"><button class="btn sm" data-buscar>Buscar</button></div>
    <div id="achado"></div>`;

/** Aba "Moderação": denúncias, apelidos e termos bloqueados. */
async function carregarModeracao() {
  const avisos = pode('anuncios') ? await avisosHtml() : '';
  if (!pode('apelidos')) return mostrar(avisos + (pode('insignias') ? buscaHtml : ''));   // sem apelidos: só o que a pessoa pode
  const { data, error } = await sb.rpc('admin_moderacao');
  if (error || !data || data.erro) return mostrar(`<div class="msg">Não deu para carregar a moderação${error ? ': ' + esc(error.message) : ''}.</div>`);
  const den = data.denuncias.map(d => `
    <div class="den" data-j="${d.jogador}">
      <h3>${esc(d.apelido_denunciado)}</h3>
      <div class="note">${d.denuncias} ${d.denuncias === 1 ? 'denúncia' : 'denúncias'} · última em ${quando(d.ultima)} · ID #${esc(d.codigo || '?')}
        ${d.apelido_atual !== d.apelido_denunciado ? ` · hoje se chama <b>${esc(d.apelido_atual)}</b>` : ''}${d.bloqueado ? ' · <b>bloqueado</b>' : ''}</div>
      <div class="row">
        <button class="btn sm" data-acao="ignorar">Está ok (ignorar)</button>
        <button class="btn sm" data-acao="renomear">Trocar apelido</button>
        <button class="btn sm danger" data-acao="bloquear">Trocar e bloquear jogador</button>
      </div>
      <div class="row">
        <input type="text" value="${esc(d.apelido_denunciado)}" aria-label="Termo a proibir" data-termo>
        <label class="chk"><input type="checkbox" data-inteira> só palavra inteira</label>
        <button class="btn sm danger" data-acao="proibir">Trocar e proibir este termo</button>
      </div>
      <div class="row">${campoMotivo()}</div>
    </div>`).join('') || '<p class="note">Nenhuma denúncia pendente. 🎉</p>';
  const log = data.recentes.map(m => `<tr><td>${quando(m.criado)}</td><td>${esc(m.tentou)}</td><td>${esc(m.ficou)}</td><td>${esc(MOTIVOS[m.motivo] || m.motivo)}</td></tr>`).join('');
  const bloq = data.bloqueados.map(b => `<span>nº ${b.jogador} · ${esc(b.nome || '')} <button data-desbloquear="${b.jogador}" title="Desbloquear">desbloquear</button></span>`).join('');
  const termos = data.termos.map(t => `<span>${esc(t.termo)}${t.inteira ? ' <small>(inteira)</small>' : ''} <button data-remover="${esc(t.termo)}" title="Tirar da lista">×</button></span>`).join('');
  mostrar(`
    ${avisos}
    ${buscaHtml}
    <h2>Denúncias</h2>
    <p class="note">"Proibir" coloca o termo na lista: ninguém mais consegue usar, e quem já usa vira apelido fofo. Dá para encurtar o termo (por exemplo, só a parte ofensiva do apelido).</p>
    ${den}
    <h2>Proibir um termo</h2>
    <div class="row" id="novoTermo"><input type="text" placeholder="termo" aria-label="Termo"><label class="chk"><input type="checkbox"> só palavra inteira</label>
      <input type="text" maxlength="300" data-motivo placeholder="Motivo (obrigatório)" aria-label="Motivo"><button class="btn sm danger" data-proibir-termo>Proibir</button></div>
    ${bloq ? `<h2>Jogadores bloqueados</h2><div class="termos">${bloq}</div>` : ''}
    <h2>O que a equipe fez</h2>
    ${historicoHtml(data.historico, true)}
    <h2>Apelidos trocados recentemente</h2>
    ${log ? `<div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>Era</th><th>Ficou</th><th>Por quê</th></tr></thead><tbody>${log}</tbody></table></div>` : '<p class="note">Nada ainda.</p>'}
    <h2>Termos proibidos (${data.termos.length})</h2>
    <details><summary class="note">Ver a lista</summary><div class="termos">${termos}</div></details>`);
}

let todasInsignias = null;   // lista para dar insígnias (carregada uma vez)

/** Ficha de um jogador pelo apelido ou código. */
async function buscarJogador() {
  const { data: r } = await sb.rpc('admin_buscar', { codigo: $('#busca input').value });
  const box = $('#achado');
  if (!r || r.erro) { box.innerHTML = `<p class="note">${r && r.erro === 'nao_encontrado' ? 'Nenhum jogador com esse ID.' : 'Não deu para buscar.'}</p>`; return; }
  if (pode('insignias') && !todasInsignias) ({ data: todasInsignias } = await sb.rpc('admin_insignias'));
  const protegido = r.equipe && !acesso.dono;          // só o dono mexe em quem é da equipe
  const daveis = (todasInsignias || []).filter(i => !i.de_cargo && !(r.insignias || []).some(x => x.id === i.id));
  const insignias = pode('insignias') ? `
      <div class="row">Insígnias: ${(r.insignias || []).map(i => `<span class="tag" style="--sc:${esc(i.c)}">${esc(i.i)} ${esc(i.n)}
          ${protegido ? '' : `<button data-tirar-ins="${i.id}" title="Tirar (pede motivo)">×</button>`}</span>`).join('') || '<span class="note">nenhuma</span>'}
        ${daveis.length ? `<select data-ins aria-label="Insígnia">${daveis.map(i => `<option value="${i.id}">${esc(i.i)} ${esc(i.n)}</option>`).join('')}</select>
          <button class="btn sm" data-dar-ins>Dar insígnia</button>` : ''}</div>` : '';
  const apelido = pode('apelidos') && !protegido;
  box.innerHTML = `<div class="den" data-j="${r.jogador}">
      <h3>${esc(r.nome || '(sem apelido)')} <small class="note">#${esc(r.codigo)}</small>${r.cargo ? ` <span class="tag">${esc(r.cargo)}</span>` : ''}</h3>
      <div class="note">conta desde ${quando(r.criado)} · ${r.jogos} partidas do dia · ${r.vitorias} vitórias · sequência ${r.sequencia}
        · ${r.denuncias} ${r.denuncias === 1 ? 'denúncia' : 'denúncias'}${r.bloqueado ? ' · <b>bloqueado</b>' : ''}</div>
      ${protegido ? '<p class="note">É da equipe: só o dono pode penalizar.</p>' : ''}
      ${insignias}
      ${apelido ? `<div class="row">
        <button class="btn sm" data-acao="renomear">Trocar apelido</button>
        ${r.troca_em ? `<button class="btn sm" data-acao="liberar_troca" title="Pode trocar em ${quando(r.troca_em)}">Liberar troca de apelido agora</button>` : ''}
        ${r.bloqueado ? '<button class="btn sm" data-acao="desbloquear">Desbloquear</button>' : '<button class="btn sm danger" data-acao="bloquear">Trocar e bloquear jogador</button>'}
      </div>
      <div class="row">
        <input type="text" value="${esc(r.nome || '')}" aria-label="Termo a proibir" data-termo>
        <label class="chk"><input type="checkbox" data-inteira> só palavra inteira</label>
        <button class="btn sm danger" data-acao="proibir">Trocar e proibir este termo</button>
      </div>` : ''}
      ${apelido || pode('insignias') ? `<div class="row">${campoMotivo()}</div>` : ''}
      <h3>Histórico</h3>${historicoHtml(r.historico, false)}</div>`;
}

const ERROS = {
  motivo: 'Escreva o motivo (pelo menos 3 letras). Nas penalidades ele é obrigatório e a pessoa vê.',
  termo_curto: 'O termo precisa ter pelo menos 2 letras.',
  equipe: 'Essa pessoa é da equipe: só o dono pode fazer isso.',
  sem_permissao: 'Seu cargo não permite isso.',
  nome_em_uso: 'Já existe um com esse nome.',
  cargo_do_dono: 'O cargo do dono não pode ser apagado.',
  de_cargo: 'Essa insígnia é de um cargo. Troque a insígnia do cargo antes.',
  dados: 'Confira o nome (2 a 24 letras), o emoji e a cor.',
  nao_encontrado: 'Nenhum jogador com esse ID.',
};
/** Avisa um erro vindo do servidor. */
const avisarErro = r => alert(ERROS[r && r.erro] || 'Não deu certo. Tente de novo.');
/* Pede o motivo numa caixinha (para ações fora do cartão). Vazio = cancelou, se for obrigatório. */
function pedirMotivo(texto, obrigatorio) {
  const m = prompt(texto + (obrigatorio ? ' (obrigatório; a pessoa vê)' : ' (opcional)'));
  if (m === null) return null;
  if (obrigatorio && m.trim().length < 3) { alert(ERROS.motivo); return null; }
  return m.trim();
}

/** Cliques da aba de moderação. */
async function moderar(evento) {
  const alvo = evento.target.closest('button');
  if (!alvo) return;
  if (alvo.closest('#avisos')) return agirAvisos(alvo);
  if ('buscar' in alvo.dataset) return buscarJogador();
  const card = alvo.closest('[data-j]');
  const motivoDoCartao = () => ((card && card.querySelector('[data-motivo]')) || {}).value || '';
  let r, recarregarBusca = false;
  if (alvo.dataset.acao) {
    const jogador = +card.dataset.j, acao = alvo.dataset.acao, motivo = motivoDoCartao().trim();
    if (PENALIDADES.includes(acao) && motivo.length < 3) return alert(ERROS.motivo);
    const campoTermo = card.querySelector('[data-termo]');
    const termo = campoTermo ? campoTermo.value : null, inteira = !!(card.querySelector('[data-inteira]') || {}).checked;
    if (acao === 'bloquear' && !confirm('Trocar o apelido e impedir este jogador de escolher outro?')) return;
    alvo.disabled = true;
    ({ data: r } = await sb.rpc('admin_acao', { jogador, acao, termo, inteira, motivo: motivo || null }));
    recarregarBusca = !!card.closest('#achado');
  } else if ('darIns' in alvo.dataset) {
    ({ data: r } = await sb.rpc('admin_dar_insignia', { jogador: +card.dataset.j, insignia: +card.querySelector('[data-ins]').value, dar: true, motivo: motivoDoCartao().trim() || null }));
    recarregarBusca = true;
  } else if (alvo.dataset.tirarIns) {
    const motivo = motivoDoCartao().trim().length >= 3 ? motivoDoCartao().trim() : pedirMotivo('Por que tirar esta insígnia?', true);
    if (!motivo) return;
    ({ data: r } = await sb.rpc('admin_dar_insignia', { jogador: +card.dataset.j, insignia: +alvo.dataset.tirarIns, dar: false, motivo }));
    recarregarBusca = true;
  } else if ('proibirTermo' in alvo.dataset) {
    const box = $('#novoTermo'), motivo = box.querySelector('[data-motivo]').value.trim();
    if (motivo.length < 3) return alert(ERROS.motivo);
    ({ data: r } = await sb.rpc('admin_termo', { termo: box.querySelector('input[type=text]').value, inteira: box.querySelector('input[type=checkbox]').checked, motivo }));
  } else if (alvo.dataset.remover) {
    const motivo = pedirMotivo(`Tirar "${alvo.dataset.remover}" da lista de termos proibidos? Motivo`, false);
    if (motivo === null) return;
    ({ data: r } = await sb.rpc('admin_termo', { termo: alvo.dataset.remover, remover: true, motivo: motivo || null }));
  } else if (alvo.dataset.desbloquear) {
    ({ data: r } = await sb.rpc('admin_acao', { jogador: +alvo.dataset.desbloquear, acao: 'desbloquear' }));
  } else return;
  if (!r || r.erro) { alvo.disabled = false; return avisarErro(r); }
  if (alvo.dataset.acao === 'liberar_troca') alert('Pronto: essa pessoa já pode trocar o apelido.');
  if (r.outros_trocados) alert(`Pronto. Mais ${r.outros_trocados} ${r.outros_trocados === 1 ? 'apelido usava' : 'apelidos usavam'} esse termo e ${r.outros_trocados === 1 ? 'foi trocado' : 'foram trocados'}.`);
  if (recarregarBusca) return buscarJogador();
  carregarModeracao();
}

/* ---------- lista de jogadores ---------- */

const lista = { busca: '', bloqueados: false, pagina: 0 };

/** Aba "Jogadores": lista com busca, filtro e páginas. */
async function carregarJogadores() {
  const { data, error } = await sb.rpc('admin_jogadores', { busca: lista.busca || null, bloqueados: lista.bloqueados, pagina: lista.pagina });
  if (error || !data || data.erro) return mostrar(`<div class="msg">Não deu para carregar os jogadores${error ? ': ' + esc(error.message) : ''}.</div>`);
  const paginas = Math.max(1, Math.ceil(data.total / 50));
  mostrar(`
    <div class="row" id="filtro"><input type="text" value="${esc(lista.busca)}" placeholder="Apelido ou ID" aria-label="Buscar jogador" autocomplete="off">
      <button class="btn sm" data-filtrar>Buscar</button>
      <label class="chk"><input type="checkbox" data-so-bloq${lista.bloqueados ? ' checked' : ''}> só bloqueados</label></div>
    <p class="note">${data.total} ${data.total === 1 ? 'jogador' : 'jogadores'} · os que entraram por último aparecem primeiro</p>
    ${data.jogadores.length ? `<div class="scroll"><table class="log"><thead><tr><th>Jogador</th><th>Visto</th><th>Partidas</th><th>Situação</th><th></th></tr></thead><tbody>
      ${data.jogadores.map(j => `<tr><td>${esc(j.nome)} <small>#${esc(j.codigo)}</small>${j.cargo ? ` <span class="tag">${esc(j.cargo)}</span>` : ''}</td>
        <td>${quando(j.visto)}</td><td>${j.jogos}</td>
        <td>${j.bloqueado ? '<b>bloqueado</b>' : 'ok'}${j.insignias ? ` · ${j.insignias} ${j.insignias === 1 ? 'insígnia' : 'insígnias'}` : ''}</td>
        <td><button class="btn sm" data-ficha="${esc(j.codigo)}">Abrir ficha</button></td></tr>`).join('')}
    </tbody></table></div>` : '<p class="note">Ninguém encontrado.</p>'}
    ${paginas > 1 ? `<div class="row"><button class="btn sm" data-pag="-1"${lista.pagina ? '' : ' disabled'}>‹ Anterior</button>
      <span class="note">página ${lista.pagina + 1} de ${paginas}</span>
      <button class="btn sm" data-pag="1"${lista.pagina + 1 < paginas ? '' : ' disabled'}>Próxima ›</button></div>` : ''}`);
}

/** Cliques da lista de jogadores. */
function agirJogadores(evento) {
  const alvo = evento.target.closest('button, input[type=checkbox]');
  if (!alvo) return;
  const d = alvo.dataset;
  if ('filtrar' in d) { lista.busca = $('#filtro input[type=text]').value.trim(); lista.pagina = 0; return carregarJogadores(); }
  if ('soBloq' in d) { lista.bloqueados = alvo.checked; lista.pagina = 0; return carregarJogadores(); }
  if (d.pag) { lista.pagina = Math.max(0, lista.pagina + Number(d.pag)); return carregarJogadores(); }
  if (d.ficha) {                                         // abre a ficha na aba Moderação
    aba = 'moderacao';
    document.querySelectorAll('#abas button').forEach(x => x.setAttribute('aria-pressed', x.dataset.aba === aba));
    carregarModeracao().then(() => { $('#busca input').value = d.ficha; buscarJogador(); });
  }
}

/* ---------- avisos para todos (aba Moderação, permissão "anuncios") ---------- */

const ACOES_AVISO = [['', 'Sem botão'], ['torneios', 'Abrir os torneios'], ['classico', 'Ir para o Clássico'], ['link', 'Abrir um link']];
const SITUACAO_AVISO = { no_ar: '<b class="tag ok">no ar</b>', agendado: '<b class="tag">agendado</b>', encerrado: '<span class="tag off">encerrado</span>' };
const ERROS_AVISO = {
  dados: 'Confira: título de 3 a 60 letras, texto de 3 a 400, fim depois do começo, e o botão com texto (e link começando com https://).',
  ja_acabou: 'A data de término já passou.', longo_demais: 'Um aviso pode ficar no ar por no máximo 60 dias.', sem_permissao: 'Sem permissão para avisos.',
};

/** Formulário para escrever um aviso e a lista dos que estão no ar, agendados ou acabaram há pouco. */
async function avisosHtml() {
  const { data } = await sb.rpc('admin_anuncios');
  const lista = Array.isArray(data) ? data : [];
  const linhas = lista.map(a => `<tr><td><b>${esc(a.titulo)}</b><br><small>${esc(a.texto.slice(0, 90))}${a.texto.length > 90 ? '…' : ''}</small></td>
      <td>${a.formato === 'faixa' ? 'Faixa' : 'Janela'}</td><td>${quando(a.inicio)} – ${quando(a.fim)}</td>
      <td>${SITUACAO_AVISO[a.situacao] || ''}</td><td>${esc(a.autor || '—')}</td>
      <td>${a.situacao === 'encerrado' ? '' : `<button class="btn sm danger" data-encerrar-aviso="${a.id}">${a.situacao === 'agendado' ? 'Cancelar' : 'Tirar do ar'}</button>`}</td></tr>`).join('');
  return `<section id="avisos">
    <h2>Avisos para todos</h2>
    <p class="note">Aparece no jogo para todo mundo, com ou sem conta. <b>Janela</b>: abre uma vez em cada aparelho. <b>Faixa</b>: fica no topo do jogo até a pessoa fechar.</p>
    <div class="den" id="novoAviso">
      <div class="row"><input type="text" maxlength="60" placeholder="Título (ex.: Torneio de Natal!)" data-av-titulo aria-label="Título do aviso"></div>
      <div class="row"><textarea maxlength="400" rows="3" placeholder="Texto do aviso" data-av-texto aria-label="Texto do aviso"></textarea></div>
      <div class="row">
        <label class="chk"><input type="radio" name="avFormato" value="janela" checked> Janela</label>
        <label class="chk"><input type="radio" name="avFormato" value="faixa"> Faixa no topo</label>
        <label class="chk">Começa <input type="datetime-local" data-av-ini value="${agoraLocal()}"></label>
        <label class="chk">Termina <input type="datetime-local" data-av-fim value="${agoraLocal(72)}"></label>
      </div>
      <div class="row">
        <label class="chk">Botão <select data-av-acao>${ACOES_AVISO.map(([v, r]) => `<option value="${v}">${r}</option>`).join('')}</select></label>
        <input type="text" maxlength="24" placeholder="Texto do botão (ex.: Jogar agora)" data-av-botao aria-label="Texto do botão">
        <input type="url" maxlength="300" placeholder="https://..." data-av-link aria-label="Link do botão">
      </div>
      <div class="row"><button class="btn sm" data-publicar-aviso>Publicar aviso</button>
        <span class="note">Horários de Brasília. No máximo 60 dias no ar.</span></div>
    </div>
    ${linhas ? `<div class="scroll"><table class="log"><thead><tr><th>Aviso</th><th>Formato</th><th>Período</th><th>Situação</th><th>Por</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>`
      : '<p class="note">Nenhum aviso nos últimos 30 dias.</p>'}
  </section>`;
}

/** Publicar, tirar do ar ou cancelar um aviso. */
async function agirAvisos(alvo) {
  let r;
  if ('publicarAviso' in alvo.dataset) {
    const box = $('#novoAviso'), val = sel => box.querySelector(sel).value.trim();
    const acao = val('[data-av-acao]') || null;
    if (!confirm('Publicar este aviso para todos os jogadores?')) return;
    ({ data: r } = await sb.rpc('admin_anuncio_salvar', {
      titulo: val('[data-av-titulo]'), texto: val('[data-av-texto]'), formato: box.querySelector('[name=avFormato]:checked').value,
      inicio: paraIso(val('[data-av-ini]')), fim: paraIso(val('[data-av-fim]')),
      botao: acao ? val('[data-av-botao]') : null, acao, link: acao === 'link' ? val('[data-av-link]') : null,
    }));
  } else if (alvo.dataset.encerrarAviso) {
    if (!confirm('Tirar este aviso do ar agora?')) return;
    ({ data: r } = await sb.rpc('admin_anuncio_encerrar', { id: +alvo.dataset.encerrarAviso }));
  } else return;
  if (!r || r.erro) return alert(ERROS_AVISO[r && r.erro] || 'Não deu certo. Tente de novo.');
  carregarModeracao();
}

/* ---------- torneios oficiais (só o dono) ---------- */

/** "2026-12-20T18:00" do campo de data para ISO com o fuso de Brasília. */
const paraIso = local => (local ? new Date(local + ':00-03:00').toISOString() : null);
/** Data e hora de Brasília no formato do campo datetime-local. */
const agoraLocal = (horas = 0) => new Date(Date.now() + horas * 3600e3 - 3 * 3600e3).toISOString().slice(0, 16);

/** Aba "Torneios": criar, listar e apagar torneios oficiais. */
async function carregarTorneios() {
  const [{ data, error }, { data: ins }] = await Promise.all([sb.rpc('admin_torneios'), sb.rpc('admin_insignias')]);
  if (error || !data || data.erro) return mostrar(`<div class="msg">Não deu para carregar os torneios${error ? ': ' + esc(error.message) : ''}.</div>`);
  const premios = (Array.isArray(ins) ? ins : []).filter(i => !i.de_cargo);
  const situacao = t => (new Date(t.inicio) > new Date() ? 'vai começar' : new Date(t.fim) >= new Date() ? '<b>aberto</b>' : t.premiado ? 'encerrado e premiado' : 'encerrado');
  mostrar(`
    <h2>Novo torneio</h2>
    <div class="den" id="novoTorneio">
      <div class="row"><input type="text" maxlength="40" placeholder="Nome (ex.: Torneio de Natal)" data-t-nome aria-label="Nome do torneio">
        <label class="chk">Palavras <input class="num-input" type="number" min="1" max="10" value="5" data-t-qtd aria-label="Quantidade de palavras"></label></div>
      <div class="row"><input type="text" maxlength="200" placeholder="Descrição (opcional)" data-t-desc aria-label="Descrição"></div>
      <div class="row"><label class="chk">Começa <input type="datetime-local" data-t-ini value="${agoraLocal()}"></label>
        <label class="chk">Termina <input type="datetime-local" data-t-fim value="${agoraLocal(72)}"></label>
        <label class="chk">Prêmio <select data-t-premio><option value="">sem insígnia</option>${premios.map(i => `<option value="${i.id}">${esc(i.i)} ${esc(i.n)}</option>`).join('')}</select></label></div>
      <div class="row"><button class="btn sm" data-criar-torneio>Criar torneio</button>
        <span class="note">As palavras são sorteadas na hora, longe das próximas Palavras do dia. Horários de Brasília.</span></div>
    </div>
    <h2>Torneios</h2>
    ${data.length ? `<div class="scroll"><table class="log"><thead><tr><th>Torneio</th><th>Período</th><th>Situação</th><th>Jogadores</th><th>Líder</th><th></th></tr></thead><tbody>
      ${data.map(t => `<tr><td><b>${esc(t.nome)}</b> <small>${t.quantidade} palavras${t.premio ? ' · ' + esc(t.premio.i) + ' ' + esc(t.premio.n) : ''}</small></td>
        <td>${quando(t.inicio)} – ${quando(t.fim)}</td><td>${situacao(t)}</td><td>${t.participantes}</td><td>${esc(t.lider || '—')}</td>
        <td><button class="btn sm danger" data-apagar-torneio="${t.id}">Apagar</button></td></tr>`).join('')}
    </tbody></table></div>` : '<p class="note">Nenhum torneio ainda.</p>'}
    <p class="note">O campeão recebe a insígnia escolhida e um aviso no jogo quando o torneio termina (na limpeza diária ou quando alguém abre a lista de torneios).</p>`);
}

/** Cliques da aba de torneios. */
async function agirTorneios(evento) {
  const alvo = evento.target.closest('button');
  if (!alvo) return;
  let r;
  if ('criarTorneio' in alvo.dataset) {
    const box = $('#novoTorneio'), val = sel => box.querySelector(sel).value.trim();
    ({ data: r } = await sb.rpc('admin_torneio_criar', { nome: val('[data-t-nome]'), descricao: val('[data-t-desc]') || null,
      inicio: paraIso(val('[data-t-ini]')), fim: paraIso(val('[data-t-fim]')), quantidade: +val('[data-t-qtd]'), insignia: +val('[data-t-premio]') || null }));
  } else if (alvo.dataset.apagarTorneio) {
    if (!confirm('Apagar este torneio e todas as partidas dele? Não dá para desfazer.')) return;
    ({ data: r } = await sb.rpc('admin_torneio_apagar', { id: +alvo.dataset.apagarTorneio }));
  } else return;
  if (!r || r.erro) return alert({ dados: 'Confira o nome (3 a 40 letras), as datas (o fim depois do começo) e as palavras (1 a 10).', ja_acabou: 'A data de término já passou.' }[r && r.erro] || 'Não deu certo. Tente de novo.');
  carregarTorneios();
}

/* ---------- equipe: cargos, membros e insígnias (só o dono) ---------- */

const PERMISSOES = [['apelidos', 'Apelidos e denúncias'], ['insignias', 'Dar e tirar insígnias'], ['mensagens', 'Sugestões e erros'], ['numeros', 'Números de uso'], ['anuncios', 'Avisos para todos']];

/** Aba "Equipe": membros, cargos e insígnias. */
async function carregarEquipe() {
  const { data, error } = await sb.rpc('admin_equipe');
  if (error || !data || data.erro) return mostrar(`<div class="msg">Não deu para carregar a equipe${error ? ': ' + esc(error.message) : ''}.</div>`);
  const opcoesIns = atual => '<option value="">sem insígnia</option>' + data.insignias.map(i =>
    `<option value="${i.id}"${i.id === atual ? ' selected' : ''}>${esc(i.icone)} ${esc(i.nome)}</option>`).join('');
  const cargo = c => `<div class="den" data-cargo="${c.id}">
      <div class="row"><input type="text" value="${esc(c.nome)}" maxlength="24" data-cnome aria-label="Nome do cargo">
        <select data-cins aria-label="Insígnia do cargo">${opcoesIns(c.insignia)}</select>
        <span class="note">${c.dono ? 'você · pode tudo' : `${c.membros} ${c.membros === 1 ? 'pessoa' : 'pessoas'}`}</span></div>
      <div class="row">${PERMISSOES.map(([p, rotulo]) => `<label class="chk"><input type="checkbox" data-cperm="${p}"${c.permissoes.includes(p) ? ' checked' : ''}${c.dono ? ' disabled' : ''}> ${rotulo}</label>`).join('')}</div>
      <div class="row"><button class="btn sm" data-salvar-cargo>Salvar</button>${c.dono ? '' : '<button class="btn sm danger" data-apagar-cargo>Apagar cargo</button>'}</div>
    </div>`;
  const cargosDaveis = data.cargos.filter(c => !c.dono);
  mostrar(`
    <h2>Membros da equipe</h2>
    <div class="row" id="novoMembro"><input type="text" placeholder="#7K3Q9P" aria-label="ID do jogador" autocomplete="off">
      <select aria-label="Cargo">${cargosDaveis.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select>
      <button class="btn sm" data-add-membro>Adicionar</button></div>
    ${data.membros.length ? `<div class="scroll"><table class="log"><thead><tr><th>Jogador</th><th>Cargo</th><th></th></tr></thead><tbody>
      ${data.membros.map(m => `<tr><td>${esc(m.nome || '(sem apelido)')} <small>#${esc(m.codigo)}</small></td><td>${esc(m.cargo)}</td>
        <td><button class="btn sm danger" data-tirar-membro="${esc(m.codigo)}">Tirar da equipe</button></td></tr>`).join('')}
    </tbody></table></div>` : '<p class="note">Ninguém além de você ainda.</p>'}
    <h2>Cargos</h2>
    <p class="note">Cada cargo tem uma insígnia (aparece ao lado do nome de quem tem o cargo, que pode ocultá-la) e o que pode fazer no painel.</p>
    ${data.cargos.map(cargo).join('')}
    <div class="row" id="novoCargo"><input type="text" placeholder="Nome do novo cargo" maxlength="24" aria-label="Nome do novo cargo">
      <select aria-label="Insígnia">${opcoesIns(null)}</select><button class="btn sm" data-criar-cargo>Criar cargo</button></div>
    <h2>Insígnias</h2>
    <p class="note">A descrição aparece no cartão do jogador (tocar no nome no ranking). A aparência é um visual exclusivo que quem tem a insígnia pode usar.</p>
    ${data.insignias.map(i => insigniaHtml(i)).join('')}
    <h3>Nova insígnia</h3>
    ${insigniaHtml(null)}
    <p class="note">Insígnias que não são de cargo podem ser dadas a qualquer jogador na aba Moderação (busca pelo ID).</p>`);
}

const VISUAIS = [['', 'sem aparência exclusiva'], ['dourado', 'libera a aparência Dourado'], ['aurora', 'libera a aparência Aurora'], ['equipe', 'libera a aparência Equipe'], ['realeza', 'libera a aparência Realeza'], ['prancheta', 'libera a aparência Prancheta']];
/** Formulário de uma insígnia (vazio = nova). */
function insigniaHtml(i) {
  const v = i || { id: '', nome: '', icone: '', cor: '#2b6cb0', descricao: '', visual: '' };
  return `<div class="den ins-form" data-ins-id="${v.id}" style="--sc:${esc(v.cor)}">
    <div class="row"><input class="icon-input" type="text" value="${esc(v.icone)}" placeholder="Emoji" maxlength="8" data-i-icone aria-label="Emoji">
      <input type="text" value="${esc(v.nome)}" placeholder="Nome" maxlength="24" data-i-nome aria-label="Nome">
      <input type="color" value="${esc(v.cor)}" data-i-cor aria-label="Cor do nome">
      ${i ? `<span class="note">${i.do_cargo ? 'insígnia do cargo ' + esc(i.do_cargo) : i.jogadores + ' ' + (i.jogadores === 1 ? 'jogador' : 'jogadores')}</span>` : ''}</div>
    <div class="row"><input type="text" value="${esc(v.descricao || '')}" placeholder="Descrição (ex.: Ajudou a testar o jogo)" maxlength="120" data-i-desc aria-label="Descrição">
      <select data-i-visual aria-label="Aparência exclusiva">${VISUAIS.map(([id, rotulo]) => `<option value="${id}"${(v.visual || '') === id ? ' selected' : ''}>${rotulo}</option>`).join('')}</select></div>
    <div class="row"><button class="btn sm" data-salvar-ins>${i ? 'Salvar' : 'Criar insígnia'}</button>
      ${i && !i.do_cargo ? '<button class="btn sm danger" data-apagar-ins="' + i.id + '">Apagar</button>' : ''}</div>
  </div>`;
}

/** Cliques da aba da equipe. */
async function agirEquipe(evento) {
  const alvo = evento.target.closest('button');
  if (!alvo) return;
  const d = alvo.dataset;
  let r;
  if ('addMembro' in d) {
    const box = $('#novoMembro');
    ({ data: r } = await sb.rpc('admin_membro', { codigo: box.querySelector('input').value, cargo: +box.querySelector('select').value }));
  } else if (d.tirarMembro) {
    const motivo = pedirMotivo('Por que tirar da equipe?', true);
    if (!motivo) return;
    ({ data: r } = await sb.rpc('admin_membro', { codigo: d.tirarMembro, cargo: null, motivo }));
  } else if ('salvarCargo' in d || 'apagarCargo' in d) {
    const box = alvo.closest('[data-cargo]'), id = +box.dataset.cargo;
    if ('apagarCargo' in d && !confirm('Apagar este cargo? Quem tinha fica sem cargo.')) return;
    ({ data: r } = await sb.rpc('admin_cargo', 'apagarCargo' in d ? { acao: 'apagar', id } : {
      acao: 'editar', id, nome: box.querySelector('[data-cnome]').value,
      insignia: +box.querySelector('[data-cins]').value || null,
      permissoes: [...box.querySelectorAll('[data-cperm]:checked')].map(x => x.dataset.cperm) }));
  } else if ('criarCargo' in d) {
    const box = $('#novoCargo');
    ({ data: r } = await sb.rpc('admin_cargo', { acao: 'criar', nome: box.querySelector('input').value, insignia: +box.querySelector('select').value || null, permissoes: [] }));
  } else if ('salvarIns' in d) {
    const box = alvo.closest('[data-ins-id]'), val = sel => box.querySelector(sel).value.trim();
    ({ data: r } = await sb.rpc('admin_insignia_salvar', { id: +box.dataset.insId || null, nome: val('[data-i-nome]'), icone: val('[data-i-icone]'),
      cor: val('[data-i-cor]'), descricao: val('[data-i-desc]') || null, visual: val('[data-i-visual]') || null }));
    todasInsignias = null;
  } else if (d.apagarIns) {
    if (!confirm('Apagar esta insígnia? Ela some de todos que a têm.')) return;
    ({ data: r } = await sb.rpc('admin_insignia_apagar', { id: +d.apagarIns }));
    todasInsignias = null;
  } else return;
  if (!r || r.erro) return avisarErro(r);
  carregarEquipe();
}

/* ---------- sugestões e erros ---------- */

const TIPOS = { sugestao: 'Sugestão', erro: 'Erro', outro: 'Outro' };
let verResolvidas = false;

/** Mostra quantas mensagens novas há (no selo da aba). */
function marcarNovas(n) {
  const b = $('#nMsg');
  b.hidden = !n;
  b.textContent = n || '';
}

/** Aba "Mensagens": sugestões e erros enviados pelos jogadores. */
async function carregarMensagens() {
  const { data, error } = await sb.rpc('admin_mensagens', { resolvidas: verResolvidas });
  if (error || !data || data.erro) return mostrar(`<div class="msg">Não deu para carregar as mensagens${error ? ': ' + esc(error.message) : ''}.</div>`);
  marcarNovas(data.novas);
  const tec = t => Object.entries(t || {}).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(' · ');
  const lista = data.mensagens.map(m => `
    <div class="den mens${!m.lida && !m.resolvida ? ' nova' : ''}" data-m="${m.id}">
      <div class="note"><span class="tipo ${esc(m.tipo)}">${TIPOS[m.tipo] || esc(m.tipo)}</span> · ${quando(m.criado)}
        · ${m.codigo ? `${esc(m.apelido || '(sem apelido)')} #${esc(m.codigo)}` : 'sem conta'}${!m.lida && !m.resolvida ? ' · <b>nova</b>' : ''}</div>
      <p class="texto">${esc(m.texto)}</p>
      <div class="note">${tec(m.tecnico)}</div>
      ${m.resposta ? `<div class="resp"><div class="note">Sua resposta · ${quando(m.respondida_em)} · ${m.resposta_vista ? 'vista ✓' : 'ainda não vista'}</div><p class="texto">${esc(m.resposta)}</p></div>` : ''}
      <div class="row resp-form" hidden><textarea rows="3" maxlength="1000" placeholder="Sua resposta (aparece no jogo da pessoa)" aria-label="Resposta">${esc(m.resposta || '')}</textarea>
        <button class="btn sm pri" data-msg="enviar_resposta">Enviar resposta</button>${m.resposta ? '<button class="btn sm" data-msg="apagar_resposta">Apagar resposta</button>' : ''}</div>
      <div class="row">
        <button class="btn sm" data-msg="responder">${m.resposta ? 'Editar resposta' : 'Responder'}</button>
        ${m.resolvida ? '<button class="btn sm" data-msg="reabrir">Reabrir</button>'
          : `${m.lida ? '' : '<button class="btn sm" data-msg="lida">Marcar como lida</button>'}<button class="btn sm" data-msg="resolvida">Resolvida</button>`}
        <button class="btn sm danger" data-msg="apagar">Apagar</button>
      </div>
    </div>`).join('') || `<p class="note">${verResolvidas ? 'Nenhuma mensagem resolvida.' : 'Nenhuma mensagem pendente. 🎉'}</p>`;
  mostrar(`
    <div class="row"><h2 class="u-mr-auto">${verResolvidas ? 'Resolvidas' : 'Pendentes'}</h2>
      <button class="btn sm" data-alternar>${verResolvidas ? 'Ver pendentes' : 'Ver resolvidas'}</button></div>
    ${lista}
    <p class="note">A resposta aparece no jogo da pessoa na próxima vez que ela abrir: no aparelho de onde mandou ou, se tinha conta, em qualquer aparelho. Quem não tinha conta e limpou o navegador não recebe. As resolvidas são apagadas sozinhas depois de 6 meses; as outras, depois de 1 ano.</p>`);
}

/** Cliques da aba de mensagens (responder, resolver). */
async function agirMensagem(evento) {
  const alvo = evento.target.closest('button');
  if (!alvo) return;
  if ('alternar' in alvo.dataset) { verResolvidas = !verResolvidas; return carregarMensagens(); }
  const acao = alvo.dataset.msg;
  if (!acao) return;
  const card = alvo.closest('[data-m]');
  if (acao === 'responder') { const f = card.querySelector('.resp-form'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('textarea').focus(); return; }
  if (acao === 'enviar_resposta' || acao === 'apagar_resposta') {
    const texto = acao === 'apagar_resposta' ? '' : card.querySelector('.resp-form textarea').value.trim();
    if (acao === 'enviar_resposta' && !texto) return alert('Escreva a resposta.');
    alvo.disabled = true;
    const { data: r } = await sb.rpc('admin_responder', { id: +card.dataset.m, resposta: texto });
    if (!r || r.erro) alert('Não deu certo. Tente de novo.');
    return carregarMensagens();
  }
  if (acao === 'apagar' && !confirm('Apagar esta mensagem? Não dá para desfazer.')) return;
  alvo.disabled = true;
  const { data: r } = await sb.rpc('admin_mensagem', { id: +alvo.closest('[data-m]').dataset.m, acao });
  if (!r || r.erro) alert('Não deu certo. Tente de novo.');
  carregarMensagens();
}

/** Baixa a cópia de segurança do servidor. */
async function baixarBackup() {
  const botao = $('#backup');
  botao.disabled = true; botao.textContent = 'Preparando…';
  const { data, error } = await sb.rpc('copia_de_seguranca');
  botao.disabled = false; botao.textContent = 'Baixar cópia de segurança';
  if (error || !data || data.erro) return alert('Não deu para gerar a cópia agora.');
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `letrada-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

$('#dias').onchange = atualizar;
$('#abas').onclick = e => {
  const b = e.target.closest('[data-aba]');
  if (!b) return;
  aba = b.dataset.aba;
  document.querySelectorAll('#abas button').forEach(x => x.setAttribute('aria-pressed', x === b));
  atualizar();
};
$('#conteudo').addEventListener('click', e => {
  if (aba === 'moderacao') moderar(e);
  else if (aba === 'mensagens') agirMensagem(e);
  else if (aba === 'equipe') agirEquipe(e);
  else if (aba === 'jogadores') agirJogadores(e);
  else if (aba === 'torneios') agirTorneios(e);
});
$('#conteudo').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (aba === 'moderacao' && e.target.closest('#busca')) buscarJogador();
  if (aba === 'jogadores' && e.target.closest('#filtro')) { lista.busca = e.target.value.trim(); lista.pagina = 0; carregarJogadores(); }
});
$('#backup').onclick = baixarBackup;
$('#sair').onclick = () => { acesso = null; sb.auth.signOut(); };
iniciar();
