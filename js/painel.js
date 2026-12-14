/* Painel do Letrada: só para contas em privado.admins (veja supabase/LEIAME.md).
   Mostra números da contagem anônima de visitas e das partidas da Palavra do dia. */
const URLS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
  'https://unpkg.com/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
];
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => (b ? Math.round(100 * a / b) + '%' : '—');
let sb = null;

function carregar(urls) {
  return urls.reduce((p, url) => p.catch(() => new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = erro; document.head.append(s);
  })), Promise.reject());
}

function mostrar(html) { $('#conteudo').innerHTML = html; }

async function iniciar() {
  try { if (!window.supabase) await carregar(URLS); } catch (e) { return mostrar('<div class="msg">Sem conexão com o servidor.</div>'); }
  sb = window.supabase.createClient(SERVER.url, SERVER.key, {
    auth: { storageKey: 'letrada-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  });
  sb.auth.onAuthStateChange((evento, sessao) => setTimeout(() => sessao ? atualizar() : pedirLogin(), 0));
}

function pedirLogin() {
  $('#acoes').hidden = true;
  $('#abas').hidden = true;
  mostrar(`<div class="msg"><p>Entre com a conta Google de administrador do Letrada.</p>
    <button class="btn pri" id="entrar">Entrar com Google</button></div>`);
  $('#entrar').onclick = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
}

let aba = 'numeros';

async function atualizar() {
  if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname);
  if (aba === 'moderacao') return carregarModeracao();
  if (aba === 'mensagens') return carregarMensagens();
  const { data, error } = await sb.rpc('painel', { dias: +$('#dias').value });
  if (error) return mostrar(`<div class="msg">Erro ao carregar: ${esc(error.message)}</div>`);
  if (data.erro) {
    $('#acoes').hidden = true;
    $('#abas').hidden = true;
    return mostrar(`<div class="msg"><p><b>Esta conta não é administradora.</b></p>
      <p class="note">Para liberar, rode no SQL Editor do Supabase (trocando pelo seu e-mail):</p>
      <p><code>insert into privado.admins select id from auth.users where email = 'SEU-EMAIL@gmail.com';</code></p>
      <button class="btn" id="sair2">Sair</button></div>`), ($('#sair2').onclick = () => sb.auth.signOut());
  }
  $('#acoes').hidden = false;
  $('#abas').hidden = false;
  marcarNovas(data.mensagens_novas);
  desenhar(data);
}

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
const quando = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

async function carregarModeracao() {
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
    </div>`).join('') || '<p class="note">Nenhuma denúncia pendente. 🎉</p>';
  const log = data.recentes.map(m => `<tr><td>${quando(m.criado)}</td><td>${esc(m.tentou)}</td><td>${esc(m.ficou)}</td><td>${esc(MOTIVOS[m.motivo] || m.motivo)}</td></tr>`).join('');
  const bloq = data.bloqueados.map(b => `<span>nº ${b.jogador} · ${esc(b.nome || '')} <button data-desbloquear="${b.jogador}" title="Desbloquear">desbloquear</button></span>`).join('');
  const termos = data.termos.map(t => `<span>${esc(t.termo)}${t.inteira ? ' <small>(inteira)</small>' : ''} <button data-remover="${esc(t.termo)}" title="Tirar da lista">×</button></span>`).join('');
  mostrar(`
    <h2>Buscar jogador pelo ID</h2>
    <div class="row" id="busca"><input type="text" placeholder="#7K3Q9P" aria-label="ID do jogador" autocomplete="off"><button class="btn sm" data-buscar>Buscar</button></div>
    <div id="achado"></div>
    <h2>Denúncias</h2>
    <p class="note">"Proibir" coloca o termo na lista: ninguém mais consegue usar, e quem já usa vira apelido fofo. Dá para encurtar o termo (por exemplo, só a parte ofensiva do apelido).</p>
    ${den}
    <h2>Proibir um termo</h2>
    <div class="row" id="novoTermo"><input type="text" placeholder="termo" aria-label="Termo"><label class="chk"><input type="checkbox"> só palavra inteira</label><button class="btn sm danger" data-proibir-termo>Proibir</button></div>
    ${bloq ? `<h2>Jogadores bloqueados</h2><div class="termos">${bloq}</div>` : ''}
    <h2>O que mudou recentemente</h2>
    ${log ? `<div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>Era</th><th>Ficou</th><th>Por quê</th></tr></thead><tbody>${log}</tbody></table></div>` : '<p class="note">Nada ainda.</p>'}
    <h2>Termos proibidos (${data.termos.length})</h2>
    <details><summary class="note">Ver a lista</summary><div class="termos">${termos}</div></details>`);
}

async function buscarJogador() {
  const { data: r } = await sb.rpc('admin_buscar', { codigo: $('#busca input').value });
  const box = $('#achado');
  if (!r || r.erro) { box.innerHTML = `<p class="note">${r && r.erro === 'nao_encontrado' ? 'Nenhum jogador com esse ID.' : 'Não deu para buscar.'}</p>`; return; }
  box.innerHTML = `<div class="den" data-j="${r.jogador}">
      <h3>${esc(r.nome || '(sem apelido)')} <small class="note">#${esc(r.codigo)}</small></h3>
      <div class="note">conta desde ${quando(r.criado)} · ${r.jogos} partidas do dia · ${r.vitorias} vitórias · sequência ${r.sequencia}
        · ${r.denuncias} ${r.denuncias === 1 ? 'denúncia' : 'denúncias'}${r.bloqueado ? ' · <b>bloqueado</b>' : ''}</div>
      <div class="row">
        <button class="btn sm" data-acao="renomear">Trocar apelido</button>
        ${r.troca_em ? `<button class="btn sm" data-acao="liberar_troca" title="Pode trocar em ${quando(r.troca_em)}">Liberar troca de apelido agora</button>` : ''}
        ${r.bloqueado ? '<button class="btn sm" data-acao="desbloquear">Desbloquear</button>' : '<button class="btn sm danger" data-acao="bloquear">Trocar e bloquear jogador</button>'}
      </div>
      <div class="row">
        <input type="text" value="${esc(r.nome || '')}" aria-label="Termo a proibir" data-termo>
        <label class="chk"><input type="checkbox" data-inteira> só palavra inteira</label>
        <button class="btn sm danger" data-acao="proibir">Trocar e proibir este termo</button>
      </div></div>`;
}

async function moderar(evento) {
  const alvo = evento.target.closest('button');
  if (!alvo) return;
  if ('buscar' in alvo.dataset) return buscarJogador();
  let r;
  if (alvo.dataset.acao) {
    const card = alvo.closest('[data-j]'), jogador = +card.dataset.j, acao = alvo.dataset.acao;
    const termo = card.querySelector('[data-termo]').value, inteira = card.querySelector('[data-inteira]').checked;
    if (acao === 'bloquear' && !confirm('Trocar o apelido e impedir este jogador de escolher outro?')) return;
    alvo.disabled = true;
    ({ data: r } = await sb.rpc('admin_acao', { jogador, acao, termo, inteira }));
  } else if ('proibirTermo' in alvo.dataset) {
    const box = $('#novoTermo');
    ({ data: r } = await sb.rpc('admin_termo', { termo: box.querySelector('input[type=text]').value, inteira: box.querySelector('input[type=checkbox]').checked }));
  } else if (alvo.dataset.remover) {
    if (!confirm(`Tirar "${alvo.dataset.remover}" da lista de termos proibidos?`)) return;
    ({ data: r } = await sb.rpc('admin_termo', { termo: alvo.dataset.remover, remover: true }));
  } else if (alvo.dataset.desbloquear) {
    ({ data: r } = await sb.rpc('admin_acao', { jogador: +alvo.dataset.desbloquear, acao: 'desbloquear' }));
  } else return;
  if (!r || r.erro) return alert(r && r.erro === 'termo_curto' ? 'O termo precisa ter pelo menos 2 letras.' : 'Não deu certo. Tente de novo.');
  if (alvo.dataset.acao === 'liberar_troca') alert('Pronto: essa pessoa já pode trocar o apelido.');
  if (r.outros_trocados) alert(`Pronto. Mais ${r.outros_trocados} ${r.outros_trocados === 1 ? 'apelido usava' : 'apelidos usavam'} esse termo e ${r.outros_trocados === 1 ? 'foi trocado' : 'foram trocados'}.`);
  carregarModeracao();
}

/* ---------- sugestões e erros ---------- */

const TIPOS = { sugestao: 'Sugestão', erro: 'Erro', outro: 'Outro' };
let verResolvidas = false;

function marcarNovas(n) {
  const b = $('#nMsg');
  b.hidden = !n;
  b.textContent = n || '';
}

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
    <div class="row"><h2 style="margin-right:auto">${verResolvidas ? 'Resolvidas' : 'Pendentes'}</h2>
      <button class="btn sm" data-alternar>${verResolvidas ? 'Ver pendentes' : 'Ver resolvidas'}</button></div>
    ${lista}
    <p class="note">A resposta aparece no jogo da pessoa na próxima vez que ela abrir: no aparelho de onde mandou ou, se tinha conta, em qualquer aparelho. Quem não tinha conta e limpou o navegador não recebe. As resolvidas são apagadas sozinhas depois de 6 meses; as outras, depois de 1 ano.</p>`);
}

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
  $('#dias').hidden = aba !== 'numeros';
  atualizar();
};
$('#conteudo').addEventListener('click', e => { if (aba === 'moderacao') moderar(e); else if (aba === 'mensagens') agirMensagem(e); });
$('#conteudo').addEventListener('keydown', e => { if (aba === 'moderacao' && e.key === 'Enter' && e.target.closest('#busca')) buscarJogador(); });
$('#backup').onclick = baixarBackup;
$('#sair').onclick = () => sb.auth.signOut();
iniciar();
