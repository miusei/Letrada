/* =====================================================================
   PAINEL DO LETRADA · base
   Conexão, acesso, navegação lateral e funções de apoio usadas por todas
   as seções. Cada seção (js/painel/*.js) se registra com secao({...}).
   O dono (privado.admins) vê tudo; a equipe vê só o que o cargo permite.
   ===================================================================== */

// Hash da biblioteca (SRI): o navegador recusa o arquivo se vier adulterado de fora.
const SUPABASE_SRI = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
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
function mostrar(html) {
  $('#conteudo').innerHTML = html;
  marcarDatas();
}

/* ---------- datas por extenso ao lado dos campos ----------
   O campo de data mostra o formato do navegador (mm/dd/aaaa num navegador em inglês). Ao lado
   dele vai a data por extenso, para conferir: "sáb., 26/12", "começa sáb., 26/12 às 18:00",
   "dezembro de 2026". O texto antes vem de data-extenso no campo (ex.: "começa"). */
const DIAS_SEMANA = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
const MESES_EXTENSO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const anoBR = () => +new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 4);

/** "2026-12-26" → "sáb., 26/12"; com hora, "… às 18:00"; "2026-12" → "dezembro de 2026". De outro ano, com o ano. */
function dataPorExtenso(valor, tipo = 'date') {
  if (!valor) return '';
  const [dia, hora] = valor.split('T');
  const [a, m, d] = dia.split('-').map(Number);
  if (!a || !m) return '';
  if (tipo === 'month' || !d) return `${MESES_EXTENSO[m - 1]} de ${a}`;
  const semana = DIAS_SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
  const dd = String(d).padStart(2, '0'), mm = String(m).padStart(2, '0');
  return `${semana}, ${dd}/${mm}${a !== anoBR() ? '/' + a : ''}${hora ? ' às ' + hora.slice(0, 5) : ''}`;
}

/** Põe (ou atualiza) a data por extenso de cada campo de data do conteúdo. */
function marcarDatas() {
  for (const campo of $('#conteudo').querySelectorAll('input[type=date], input[type=month], input[type=datetime-local]')) {
    let ext = campo.nextElementSibling;
    if (!ext || !ext.classList.contains('data-extenso')) {
      ext = Object.assign(document.createElement('small'), { className: 'data-extenso' });
      campo.after(ext);
    }
    const texto = campo.value ? `${campo.dataset.extenso ? campo.dataset.extenso + ' ' : ''}${dataPorExtenso(campo.value, campo.type)}` : '';
    if (ext.textContent !== texto) ext.textContent = texto;
  }
}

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
/* ---------- avisos, erros nos campos e confirmações ----------
   No lugar de alert, confirm e prompt do navegador (que interrompem tudo e somem ao fechar):
   o erro de um campo fica junto dele; o resto vira um aviso no canto, que não trava a página;
   e as confirmações abrem uma janela do próprio painel que diz o que vai acontecer. */

/** O campo (elemento ou seletor) dentro do conteúdo. */
const campoDe = c => (typeof c === 'string' ? $('#conteudo').querySelector(c) : c);

/** Tira a marca de erro de um campo (quando a pessoa corrige). */
function limparErro(campo) {
  const el = campoDe(campo);
  if (!el || el.getAttribute('aria-invalid') !== 'true') return;
  el.removeAttribute('aria-invalid');
  const id = el.dataset.erroId;
  if (id) document.getElementById(id)?.remove();
  const ligado = (el.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== id).join(' ');
  if (ligado) el.setAttribute('aria-describedby', ligado);
  else el.removeAttribute('aria-describedby');
  delete el.dataset.erroId;
}

let erroSeq = 0;
/**
 * Mostra o erro logo abaixo do campo (aria-invalid e o texto ligado por aria-describedby) e põe o
 * foco nele. Some sozinho quando a pessoa mexe no campo. Sem o campo na tela, vira um aviso.
 */
function erroNoCampo(campo, texto) {
  const el = campoDe(campo);
  if (!el) return avisar(texto);
  limparErro(el);
  const id = `erro-campo-${++erroSeq}`;
  const msg = document.createElement('p');
  msg.className = 'campo-erro';
  msg.id = id;
  msg.textContent = texto;
  (el.closest('.campo') || el).after(msg);
  el.setAttribute('aria-invalid', 'true');
  el.setAttribute('aria-describedby', [el.getAttribute('aria-describedby'), id].filter(Boolean).join(' '));
  el.dataset.erroId = id;
  el.addEventListener('input', () => limparErro(el), { once: true });
  el.addEventListener('change', () => limparErro(el), { once: true });
  el.focus();
}

/** Aviso no canto da tela (erro ou "pronto"), que não trava a página e some sozinho. */
function avisar(texto, tipo = 'erro') {
  let caixa = $('#avisosPainel');
  if (!caixa) {
    caixa = document.createElement('div');
    caixa.id = 'avisosPainel';
    caixa.className = 'avisos';
    document.body.append(caixa);
  }
  const aviso = document.createElement('div');
  aviso.className = `aviso-p ${tipo}`;
  aviso.setAttribute('role', tipo === 'erro' ? 'alert' : 'status');
  aviso.innerHTML = `<p>${esc(texto)}</p><button class="aviso-x" aria-label="Fechar aviso">×</button>`;
  aviso.querySelector('button').onclick = () => aviso.remove();
  caixa.append(aviso);
  setTimeout(() => aviso.remove(), tipo === 'erro' ? 10000 : 6000);
}

/** Avisa um erro vindo do servidor (com mensagens próprias da seção, se houver), junto do campo se ele for dado. */
const avisarErro = (r, proprios = {}, campo = null) => {
  const texto = proprios[r && r.erro] || ERROS[r && r.erro] || 'Não deu certo. Tente de novo.';
  return campo ? erroNoCampo(campo, texto) : avisar(texto);
};

/**
 * Janela de confirmação do painel (um <dialog>: o foco fica nela, Esc cancela e o fundo não
 * responde). Diz o que vai acontecer; "perigo" pinta o botão de vermelho (apagar, encerrar).
 * Com "motivo", pede um texto (obrigatorio: pelo menos 3 letras). Devolve true/false, ou o
 * texto do motivo (null se cancelou).
 */
function confirmar({ titulo, texto = '', sim = 'Confirmar', perigo = false, motivo = null, obrigatorio = false }) {
  document.getElementById('confirmar')?.remove();
  const janela = document.createElement('dialog');
  janela.id = 'confirmar';
  janela.className = 'confirmar';
  janela.setAttribute('aria-labelledby', 'confirmarTitulo');
  if (texto) janela.setAttribute('aria-describedby', 'confirmarTexto');
  janela.innerHTML = `<form method="dialog">
      <h2 id="confirmarTitulo">${esc(titulo)}</h2>
      ${texto ? `<p id="confirmarTexto">${esc(texto)}</p>` : ''}
      ${motivo !== null ? `<label class="campo"><span>${esc(motivo)}${obrigatorio ? ' (obrigatório; a pessoa vê)' : ' (opcional)'}</span>
        <textarea data-motivo-janela rows="2" maxlength="200"></textarea></label>` : ''}
      <div class="row confirmar-btns">
        <button class="btn" value="nao" data-nao>Cancelar</button>
        <button class="btn ${perigo ? 'danger cheio' : 'pri'}" value="sim" data-sim>${esc(sim)}</button>
      </div>
    </form>`;
  document.body.append(janela);
  const caixa = janela.querySelector('[data-motivo-janela]');
  return new Promise(resolve => {
    janela.querySelector('[data-sim]').addEventListener('click', e => {
      if (caixa && obrigatorio && caixa.value.trim().length < 3) {
        e.preventDefault();
        janela.querySelector('.campo-erro')?.remove();
        caixa.setAttribute('aria-invalid', 'true');
        caixa.setAttribute('aria-describedby', 'confirmarErro');
        caixa.closest('.campo').insertAdjacentHTML('afterend', `<p class="campo-erro" id="confirmarErro">${esc(ERROS.motivo)}</p>`);
        caixa.focus();
      }
    });
    janela.addEventListener('close', () => {
      const aceitou = janela.returnValue === 'sim';
      const valor = caixa ? (aceitou ? caixa.value.trim() : null) : aceitou;
      janela.remove();
      resolve(valor);
    });
    janela.showModal();
    (caixa || janela.querySelector(perigo ? '[data-nao]' : '[data-sim]')).focus();
  });
}

/** Pede o motivo numa janela do painel (para ações fora de um formulário). Devolve null se cancelou. */
const pedirMotivo = (titulo, obrigatorio, texto = '') => confirmar({ titulo, texto, motivo: 'Motivo', obrigatorio, sim: 'Continuar' });

/* ---------- entrada e acesso ---------- */

/** Carrega a biblioteca do Supabase, tentando cada endereço. */
function carregar(urls) {
  return urls.reduce((p, url) => p.catch(() => new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = url; s.integrity = SUPABASE_SRI; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = erro; document.head.append(s);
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
  $('#atalhos').hidden = true;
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
  desenharAtalhos();
}

/** Marca no menu a seção aberta. */
function marcarMenu() {
  document.querySelectorAll('#abas [data-aba], #atalhos [data-aba]').forEach(b => b.setAttribute('aria-current', b.dataset.aba === aba ? 'page' : 'false'));
  desenharBotaoSecoes();
}

/** Celular: atalho fixo, embaixo, para as seções mais usadas (as que a pessoa pode ver). */
const ATALHOS = ['visao', 'apoios', 'mensagens', 'moderacao'];
function desenharAtalhos() {
  const nav = $('#atalhos');
  if (!nav) return;
  const itens = ATALHOS.map(id => SECOES.find(s => s.id === id && s.ver())).filter(Boolean);
  nav.hidden = itens.length < 2;
  const pendente = s => s.contador && document.getElementById(s.contador) && !document.getElementById(s.contador).hidden;
  nav.innerHTML = itens.map(s => `<button data-aba="${s.id}" aria-current="${s.id === aba ? 'page' : 'false'}">${icone(s.icone)}<span>${s.nome}</span>${pendente(s)
    ? '<i class="ponto" aria-hidden="true"></i><span class="sr">(há pendências)</span>' : ''}</button>`).join('');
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
  desenharAtalhos();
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
  if (error || !data || data.erro) return avisar('Não deu para gerar a cópia agora.');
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
  $('#atalhos').onclick = e => { const b = e.target.closest('[data-aba]'); if (b) abrir(b.dataset.aba); };
  $('#conteudo').addEventListener('click', e => {
    const ir = e.target.closest('[data-ir]');             // atalhos da visão geral
    if (ir) return abrir(ir.dataset.ir);
    const s = secaoAtual();
    if (s && s.agir) s.agir(e);
  });
  $('#conteudo').addEventListener('change', e => { const s = secaoAtual(); if (s && s.mudar) s.mudar(e); });
  $('#conteudo').addEventListener('input', e => { const s = secaoAtual(); if (s && s.digitar) s.digitar(e); });
  $('#conteudo').addEventListener('input', e => { if (e.target.matches('input[type=date], input[type=month], input[type=datetime-local]')) marcarDatas(); });
  new MutationObserver(marcarDatas).observe($('#conteudo'), { childList: true, subtree: true });   // partes redesenhadas sem mostrar()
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
