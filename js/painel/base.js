/* =====================================================================
   PAINEL DO LETRADA · base
   Conexão, acesso, navegação lateral e funções de apoio usadas por todas
   as seções. Cada seção (js/painel/*.js) se registra com secao({...}).
   O dono (privado.admins) vê tudo; a equipe vê só o que o cargo permite.
   ===================================================================== */

const URLS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
  'https://unpkg.com/@supabase/supabase-js@2.120.0/dist/umd/supabase.js',
];
// o painel nunca abre dentro de outro site (evita clique enganado por cima de uma página falsa):
// apaga a página e não liga nada (os outros scripts do painel ainda rodam, mas iniciar.js para aqui)
const EMOLDURADO = window.top !== window.self;
if (EMOLDURADO) document.documentElement.innerHTML = '';

const $ = s => document.querySelector(s);
/** Escapa texto para colocar no HTML. */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Porcentagem arredondada (— quando não há base). */
const pct = (a, b) => (b ? Math.round(100 * a / b) + '%' : '—');
/** Data e hora curtas no horário de Brasília. */
const quando = d => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : '—');
/** "2026-12-20T18:00" do campo de data para ISO com o fuso de Brasília. */
const paraIso = local => (local ? new Date(local + ':00-03:00').toISOString() : null);
/** Data e hora de Brasília no formato do campo datetime-local (agora + horas). */
const agoraLocal = (horas = 0) => new Date(Date.now() + horas * 3600e3 - 3 * 3600e3).toISOString().slice(0, 16);
/** Uma data ISO no formato do campo datetime-local, em Brasília. */
const isoParaLocal = iso => new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(0, 16);
/** Número com a palavra no singular ou no plural. */
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
/** Ícone SVG de 24×24 (só traços). */
const icone = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

let sb = null;
let acesso = null;           // { dono, permissoes: [...] } de meu_acesso
let aba = null;              // seção aberta (o nome continua "aba" por compatibilidade)
/** A pessoa tem esta permissão? (o dono tem todas) */
const pode = p => !!acesso && (acesso.dono || acesso.permissoes.includes(p));
const dono = () => !!acesso && acesso.dono;

/* ---------- seções ---------- */

/**
 * Seções do painel, na ordem do menu.
 * { id, grupo, nome, icone, ver(): boolean, carregar(): Promise, agir(evento), enter(evento) }
 */
const SECOES = [];
const GRUPOS = ['Geral', 'Finanças', 'Comunidade', 'Jogo', 'Equipe', 'Sistema'];
/** Registra uma seção (cada arquivo js/painel/*.js chama uma ou mais vezes). */
function secao(def) { SECOES.push(def); }
const secaoAtual = () => SECOES.find(s => s.id === aba);

/** Põe o conteúdo da seção na tela. */
function mostrar(html) { $('#conteudo').innerHTML = html; }

/** Cabeçalho de seção: título, explicação curta e, à direita, controles. */
const cabecalho = (titulo, explicacao, extra = '') => `<div class="head">
    <div><h1>${titulo}</h1>${explicacao ? `<p class="lead">${explicacao}</p>` : ''}</div>${extra ? `<div class="head-x">${extra}</div>` : ''}</div>`;

/** Bloco com título (os "cartões" das seções). */
const bloco = (titulo, corpo, extra = '') => `<section class="blk">${titulo ? `<div class="blk-h"><h2>${titulo}</h2>${extra}</div>` : ''}${corpo}</section>`;

/** Mensagem de erro ao carregar uma seção ("os torneios", "a equipe"...). */
const falhou = (oQue, error) => mostrar(`<div class="msg">Não deu para carregar ${oQue}${error ? ': ' + esc(error.message) : ''}.</div>`);

/** Chama uma função do servidor e devolve { data, error } (erro de rede vira error). */
async function chamar(nome, args) {
  try { return await sb.rpc(nome, args); } catch (e) { return { data: null, error: e }; }
}

const ERROS = {
  motivo: 'Escreva o motivo (pelo menos 3 letras). Nas penalidades ele é obrigatório e a pessoa vê.',
  termo_curto: 'O termo precisa ter pelo menos 2 letras.',
  equipe: 'Essa pessoa é da equipe: só o dono pode fazer isso.',
  sem_permissao: 'Seu cargo não permite isso.',
  nome_em_uso: 'Já existe um com esse nome.',
  cargo_do_dono: 'O cargo do dono não pode ser apagado.',
  de_cargo: 'Essa insígnia é de um cargo. Troque a insígnia do cargo antes.',
  dados: 'Confira os campos: algum está vazio, curto demais ou num formato que não vale.',
  nao_encontrado: 'Nenhum jogador com esse ID.',
  cargo_invalido: 'Esse cargo não existe mais. Recarregue a página.',
  dono: 'O cargo de dono não muda pelo painel.',
  nao_existe: 'Isso não existe mais. Atualize a página.',
};
/** Avisa um erro vindo do servidor (com mensagens próprias da seção, se houver). */
const avisarErro = (r, proprios = {}) => alert(proprios[r && r.erro] || ERROS[r && r.erro] || 'Não deu certo. Tente de novo.');

/** Pede o motivo numa caixinha (para ações fora de um formulário). Vazio = cancelou, se for obrigatório. */
function pedirMotivo(texto, obrigatorio) {
  const m = prompt(texto + (obrigatorio ? ' (obrigatório; a pessoa vê)' : ' (opcional)'));
  if (m === null) return null;
  if (obrigatorio && m.trim().length < 3) { alert(ERROS.motivo); return null; }
  return m.trim();
}

/* ---------- entrada e acesso ---------- */

/** Carrega a biblioteca do Supabase, tentando cada endereço. */
function carregar(urls) {
  return urls.reduce((p, url) => p.catch(() => new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = erro; document.head.append(s);
  })), Promise.reject());
}

/** Liga o painel: conecta ao servidor e espera a sessão. */
async function iniciar() {
  try { if (!window.supabase) await carregar(URLS); } catch (e) { return mostrar('<div class="msg">Sem conexão com o servidor.</div>'); }
  sb = window.supabase.createClient(SERVER.url, SERVER.key, {
    auth: { storageKey: 'letrada-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  });
  sb.auth.onAuthStateChange((evento, sessao) => setTimeout(() => (sessao ? atualizar() : pedirLogin()), 0));
}

/** Esconde o menu e os botões do topo (antes de entrar). */
function esconderMoldura() {
  $('#acoes').hidden = true;
  $('#abas').hidden = true;
  document.body.classList.remove('logado');
}

/** Tela de entrar com Google. */
function pedirLogin() {
  esconderMoldura();
  mostrar(`<div class="msg entrada"><h1>Painel do Letrada</h1><p>Entre com a conta Google de administrador ou da equipe.</p>
    <button class="btn pri" id="entrar">Entrar com Google</button></div>`);
  $('#entrar').onclick = () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
}

/** Menu lateral: só as seções que a pessoa pode ver, agrupadas. */
function desenharMenu() {
  const visiveis = SECOES.filter(s => s.ver());
  $('#abas').innerHTML = GRUPOS.map(g => {
    const itens = visiveis.filter(s => s.grupo === g);
    if (!itens.length) return '';
    return `<div class="grp"><span class="grp-n">${g}</span>${itens.map(s => `<button data-aba="${s.id}" aria-current="${s.id === aba ? 'page' : 'false'}">
      ${icone(s.icone)}<span>${s.nome}</span>${s.contador ? `<span class="badge" id="${s.contador}" hidden></span>` : ''}</button>`).join('')}</div>`;
  }).join('');
}

/** Marca no menu a seção aberta. */
function marcarMenu() {
  document.querySelectorAll('#abas [data-aba]').forEach(b => b.setAttribute('aria-current', b.dataset.aba === aba ? 'page' : 'false'));
  desenharBotaoSecoes();
}

/** Celular: botão com o nome da seção aberta (e um ponto se algo precisa de atenção). */
function desenharBotaoSecoes() {
  const botao = $('#menuSecoes'), s = SECOES.find(x => x.id === aba);
  if (!botao || !s) return;
  const pendentes = [...document.querySelectorAll('#abas .badge')].some(b => !b.hidden);
  botao.innerHTML = `${icone(s.icone)}<span><small>${s.grupo}</small>${s.nome}</span>${pendentes ? '<i class="ponto" aria-label="há pendências"></i>' : ''}
    <span class="secao-mais">Seções ${icone('<path d="M6 9l6 6 6-6"/>')}</span>`;
}

/** Celular: abre ou fecha o menu de seções (por cima da página). */
function menuSecoes(abrirMenu) {
  const aberto = abrirMenu ?? !document.body.classList.contains('menu-aberto');
  document.body.classList.toggle('menu-aberto', aberto);
  if (aberto) window.scrollTo(0, 0);
  $('#menuSecoes').setAttribute('aria-expanded', String(aberto));
}

/** Atualiza um contador do menu (mensagens novas, denúncias...). */
function contador(id, n) {
  const b = document.getElementById(id);
  if (!b) return;
  b.hidden = !n;
  b.textContent = n > 99 ? '99+' : n || '';
  desenharBotaoSecoes();
}

/** Confere o acesso (uma vez) e abre a seção atual. */
async function atualizar() {
  if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname);
  if (!acesso) {
    const { data, error } = await chamar('meu_acesso');
    if (error) return mostrar(`<div class="msg">Erro ao carregar: ${esc(error.message)}</div>`);
    acesso = data;
    if (!acesso || (!acesso.dono && !acesso.permissoes.length)) {
      acesso = null;
      esconderMoldura();
      mostrar(`<div class="msg entrada"><p><b>Esta conta não faz parte da equipe.</b></p>
        <p class="note">O dono libera pela seção Equipe. Para virar dono, rode no SQL Editor do Supabase (trocando pelo seu e-mail):</p>
        <p><code>insert into privado.admins select id from auth.users where email = 'SEU-EMAIL@gmail.com';</code></p>
        <button class="btn" id="sair2">Sair</button></div>`);
      $('#sair2').onclick = () => sb.auth.signOut();
      return;
    }
  }
  if (!aba || !SECOES.some(s => s.id === aba && s.ver())) aba = (SECOES.find(s => s.ver()) || {}).id;
  desenharMenu();
  $('#backup').hidden = !dono();
  $('#acoes').hidden = false;
  $('#abas').hidden = false;
  $('#menuSecoes').hidden = false;          // só aparece no celular (o CSS esconde no computador)
  desenharBotaoSecoes();
  document.body.classList.add('logado');
  atualizarContadores();
  const s = secaoAtual();
  if (s) await s.carregar();
}

/** Contadores do menu (denúncias e mensagens novas), sem atrapalhar a seção aberta. */
async function atualizarContadores() {
  const { data } = await chamar('admin_visao');
  if (!data || data.erro) return;
  contador('nMsg', pode('mensagens') ? data.mensagens : 0);
  contador('nDen', pode('apelidos') ? data.denuncias : 0);
}

/** Abre uma seção pelo id. */
function abrir(id) {
  aba = id;
  menuSecoes(false);
  marcarMenu();
  window.scrollTo(0, 0);
  const s = secaoAtual();
  if (s) s.carregar();
}

/** Baixa a cópia de segurança do servidor. */
async function baixarBackup() {
  const botao = $('#backup');
  botao.disabled = true; botao.textContent = 'Preparando…';
  const { data, error } = await chamar('copia_de_seguranca');
  botao.disabled = false; botao.textContent = 'Baixar cópia de segurança';
  if (error || !data || data.erro) return alert('Não deu para gerar a cópia agora.');
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `letrada-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Liga os eventos da moldura (chamado depois que todas as seções se registraram). */
function ligarPainel() {
  $('#abas').onclick = e => { const b = e.target.closest('[data-aba]'); if (b) abrir(b.dataset.aba); };
  $('#conteudo').addEventListener('click', e => {
    const ir = e.target.closest('[data-ir]');             // atalhos da visão geral
    if (ir) return abrir(ir.dataset.ir);
    const s = secaoAtual();
    if (s && s.agir) s.agir(e);
  });
  $('#conteudo').addEventListener('change', e => { const s = secaoAtual(); if (s && s.mudar) s.mudar(e); });
  $('#conteudo').addEventListener('input', e => { const s = secaoAtual(); if (s && s.digitar) s.digitar(e); });
  $('#conteudo').addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA') return;
    const s = secaoAtual();
    if (s && s.enter) s.enter(e);
  });
  $('#menuSecoes').onclick = () => menuSecoes();
  document.addEventListener('keydown', e => { if (e.key === 'Escape') menuSecoes(false); });
  $('#backup').onclick = baixarBackup;
  $('#sair').onclick = () => { acesso = null; sb.auth.signOut(); };
  iniciar();
}
