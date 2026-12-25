/* PAINEL · Mensagens (sugestões e erros dos jogadores) e Avisos para todos. */

const TIPOS = { sugestao: 'Sugestão', erro: 'Erro', outro: 'Outro' };
let verResolvidas = false;

/**
 * Respondeu a quem tinha conta: pede ao servidor de salas a notificação (salas/src/avisos.js). A pessoa
 * só recebe se ligou "Respostas da equipe"; o servidor confere no Supabase, com a sessão de quem
 * respondeu, que a resposta existe e é recente. Sem servidor de salas ou sem internet, ela vê no jogo.
 */
async function avisarResposta(id, codigo) {
  if (typeof ROOMS === 'undefined' || !ROOMS.url || !sb) return;
  try {
    const { data } = await sb.auth.getSession();
    const token = data && data.session && data.session.access_token;
    if (!token) return;
    await fetch(`${ROOMS.url.replace(/^ws/, 'http').replace(/\/$/, '')}/aviso/avisar`, {
      method: 'POST', body: JSON.stringify({ tipo: 'resposta', alvo: String(id), para: codigo, token }),
    });
  } catch (e) { /* a resposta aparece no jogo de qualquer jeito */ }
}

secao({
  id: 'mensagens', grupo: 'Comunidade', nome: 'Mensagens', contador: 'nMsg',
  icone: '<path d="M4 5h16v11H8l-4 4z"/>',
  ver: () => pode('mensagens'),
  async carregar() {
    const { data, error } = await chamar('admin_mensagens', { resolvidas: verResolvidas });
    if (error || !data || data.erro) return falhou('as mensagens', error);
    contador('nMsg', data.novas);
    const tec = t => Object.entries(t || {}).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(' · ');
    const itens = data.mensagens.map(m => `
      <div class="den mens${!m.lida && !m.resolvida ? ' nova' : ''}" data-m="${m.id}"${m.codigo ? ` data-cod="${esc(m.codigo)}"` : ''}>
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
      </div>`).join('') || `<p class="ok-line">${verResolvidas ? 'Nenhuma mensagem resolvida.' : 'Nenhuma mensagem pendente. 🎉'}</p>`;
    mostrar(`${cabecalho('Mensagens', 'Sugestões e erros enviados pelos jogadores. A resposta aparece no jogo de quem mandou.',
      `<button class="btn sm" data-alternar>${verResolvidas ? 'Ver pendentes' : 'Ver resolvidas'}</button>`)}
      ${bloco(verResolvidas ? 'Resolvidas' : 'Pendentes', itens)}
      <p class="note">A resposta aparece na próxima vez que a pessoa abrir o jogo: no aparelho de onde mandou ou, se tinha conta, em qualquer aparelho. Quem tem conta e ligou "Respostas da equipe" também recebe uma notificação. Quem não tinha conta e limpou o navegador não recebe. As resolvidas são apagadas sozinhas depois de 6 meses; as outras, depois de 1 ano.</p>`);
  },
  async agir(evento) {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    if ('alternar' in alvo.dataset) { verResolvidas = !verResolvidas; return this.carregar(); }
    const acao = alvo.dataset.msg;
    if (!acao) return;
    const card = alvo.closest('[data-m]');
    if (acao === 'responder') { const f = card.querySelector('.resp-form'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('textarea').focus(); return; }
    if (acao === 'enviar_resposta' || acao === 'apagar_resposta') {
      const texto = acao === 'apagar_resposta' ? '' : card.querySelector('.resp-form textarea').value.trim();
      if (acao === 'enviar_resposta' && !texto) return erroNoCampo(card.querySelector('.resp-form textarea'), 'Escreva a resposta.');
      alvo.disabled = true;
      const { data: r } = await chamar('admin_responder', { id: +card.dataset.m, resposta: texto });
      if (!r || r.erro) avisar('Não deu certo. Tente de novo.');
      else if (texto && card.dataset.cod) avisarResposta(card.dataset.m, card.dataset.cod);
      return this.carregar();
    }
    if (acao === 'apagar') {
      const trecho = card.querySelector('.texto')?.textContent.trim() || '';
      const ok = await confirmar({ titulo: 'Apagar esta mensagem?', sim: 'Apagar', perigo: true,
        texto: `"${trecho.length > 120 ? trecho.slice(0, 120) + '…' : trecho}" e a sua resposta, se houver, somem para sempre. Não dá para desfazer.` });
      if (!ok) return;
    }
    alvo.disabled = true;
    const { data: r } = await chamar('admin_mensagem', { id: +card.dataset.m, acao });
    if (!r || r.erro) avisar('Não deu certo. Tente de novo.');
    this.carregar();
  },
});

/* ---------- avisos para todos ---------- */

const ACOES_AVISO = [['', 'Sem botão'], ['torneios', 'Abrir os torneios'], ['classico', 'Ir para o Clássico'], ['link', 'Abrir um link']];
const SITUACAO_AVISO = { no_ar: '<b class="tag ok">no ar</b>', agendado: '<b class="tag">agendado</b>', encerrado: '<span class="tag off">encerrado</span>' };
const ERROS_AVISO = {
  dados: 'Confira: título de 3 a 60 letras, texto de 3 a 400, fim depois do começo, e o botão com texto (e link começando com https://).',
  enquete: 'Enquete: de 2 a 5 opções diferentes, com até 40 letras cada.',
  ja_acabou: 'A data de término já passou.', longo_demais: 'Um aviso pode ficar no ar por no máximo 60 dias.', sem_permissao: 'Sem permissão para avisos.',
};

const MAX_OPCOES = 5;

/**
 * Alertas de pontuação do aviso (não impedem publicar): espaço antes de "!", "?", ":" ou ";" e
 * pontuação repetida ("!!!", "! ! !", "??", mais de três pontos). Devolve as frases do alerta.
 */
function alertasPontuacao(texto) {
  const alertas = [];
  if (/\S\s+[!?;:](?=\s|$)/.test(texto)) alertas.push('Tem espaço antes de "!", "?", ":" ou ";". Em português a pontuação vem colada: "Inauguração!".');
  if (/([!?])(\s*\1)+|\.{4,}|,\s*,/.test(texto)) alertas.push('Tem pontuação repetida. Uma só basta: "Inauguração!" em vez de "Inauguração ! ! !".');
  return alertas;
}

/** Mostra (ou tira) o alerta de pontuação logo abaixo do campo do aviso. */
function alertarPontuacao(campo) {
  const id = `${campo.dataset.avTitulo !== undefined ? 'alertaTitulo' : 'alertaTexto'}`;
  const alertas = alertasPontuacao(campo.value);
  let caixa = document.getElementById(id);
  const outros = (campo.getAttribute('aria-describedby') || '').split(' ').filter(x => x && x !== id);
  if (!alertas.length) {
    caixa?.remove();
    if (outros.length) campo.setAttribute('aria-describedby', outros.join(' '));
    else campo.removeAttribute('aria-describedby');
    return;
  }
  if (!caixa) {
    caixa = Object.assign(document.createElement('p'), { id, className: 'campo-alerta' });
    caixa.setAttribute('role', 'status');
    campo.closest('label').after(caixa);
  }
  caixa.textContent = alertas.join(' ');
  campo.setAttribute('aria-describedby', [...outros, id].join(' '));
}

/** Resultado de uma enquete: uma barra por opção, com votos e porcentagem. */
function resultadoEnquete(a) {
  const votos = Array.isArray(a.votos) ? a.votos : a.opcoes.map(() => 0);
  const total = votos.reduce((x, y) => x + y, 0), maior = Math.max(...votos);
  return `<div class="enq-res">${a.opcoes.map((op, i) => `<div class="enq-linha${total && votos[i] === maior ? ' lider' : ''}">
      <span>${esc(op)}</span><i><b style="width:${total ? Math.round((100 * votos[i]) / total) : 0}%"></b></i><small>${plural(votos[i], 'voto', 'votos')}${total ? ' · ' + pct(votos[i], total) : ''}</small></div>`).join('')}
    <p class="note">${plural(total, 'voto', 'votos')} no total · um por aparelho (e por conta, para quem entrou)${a.resultado_publico ? ' · quem vota vê o resultado' : ' · só a equipe vê o resultado'}.</p></div>`;
}

/**
 * Publica um aviso (também usado pelos torneios, para anunciar um torneio novo).
 * @returns {Promise<object>} resposta do servidor
 */
async function publicarAviso(aviso) {
  const { data } = await chamar('admin_anuncio_salvar', aviso);
  return data;
}

secao({
  id: 'avisos', grupo: 'Comunidade', nome: 'Avisos', icone: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1zM17 8a5 5 0 0 1 0 8"/>',
  ver: () => pode('anuncios'),
  async carregar() {
    const { data, error } = await chamar('admin_anuncios');
    if (error || !Array.isArray(data)) return falhou('os avisos', error);
    const linhas = data.map(a => `<tr><td><b>${esc(a.titulo)}</b><br><small>${esc(a.texto.slice(0, 90))}${a.texto.length > 90 ? '…' : ''}</small></td>
        <td>${a.opcoes ? 'Enquete' : a.formato === 'faixa' ? 'Faixa' : 'Janela'}</td><td>${quando(a.inicio)} – ${quando(a.fim)}</td>
        <td>${SITUACAO_AVISO[a.situacao] || ''}</td><td>${esc(a.autor || '—')}</td>
        <td>${a.situacao === 'encerrado' ? '' : `<button class="btn sm danger" data-encerrar-aviso="${a.id}">${a.situacao === 'agendado' ? 'Cancelar' : a.opcoes ? 'Encerrar' : 'Tirar do ar'}</button>`}</td></tr>
        ${a.opcoes ? `<tr class="enq-tr"><td colspan="6">${resultadoEnquete(a)}</td></tr>` : ''}`).join('');
    mostrar(`${cabecalho('Avisos para todos', 'Aparece no jogo para todo mundo, com ou sem conta. <b>Janela</b>: abre uma vez em cada aparelho. <b>Faixa</b>: fica no topo até a pessoa fechar. Todos ficam no quadro de avisos do jogo.')}
      <section class="blk" id="avisos">
        <div class="blk-h"><h2>Novo aviso</h2></div>
        <div class="form" id="novoAviso">
          <div class="fld"><span>Tipo</span><div class="row">
            <label class="chk"><input type="radio" name="avTipo" value="aviso" checked> Aviso</label>
            <label class="chk"><input type="radio" name="avTipo" value="enquete"> Enquete <small>(os jogadores votam numa opção)</small></label></div></div>
          <label class="fld">Título<input type="text" maxlength="60" placeholder="Ex.: Torneio de Natal!" data-av-titulo></label>
          <label class="fld">Texto<textarea maxlength="400" rows="3" placeholder="O que você quer avisar (na enquete, a pergunta)" data-av-texto></textarea></label>
          <div class="fld so-enquete"><span>Opções <small>(de 2 a ${MAX_OPCOES}; deixe em branco as que não usar)</small></span>
            <div class="enq-ops">${Array.from({ length: MAX_OPCOES }, (_, i) => `<input type="text" maxlength="40" placeholder="Opção ${i + 1}${i < 2 ? '' : ' (opcional)'}" aria-label="Opção ${i + 1}" data-av-opcao>`).join('')}</div>
            <label class="chk"><input type="checkbox" data-av-publico> Mostrar o resultado para quem votar</label>
            <p class="note">A enquete abre como janela (uma vez em cada aparelho) e fica no quadro de avisos. Cada aparelho vota uma vez e pode trocar o voto até ela acabar. O resultado aparece aqui embaixo.</p></div>
          <div class="fld so-aviso"><span>Formato</span><div class="row">
            <label class="chk"><input type="radio" name="avFormato" value="janela" checked> Janela</label>
            <label class="chk"><input type="radio" name="avFormato" value="faixa"> Faixa no topo</label></div></div>
          <div class="cols">
            <label class="fld">Começa<input type="datetime-local" data-av-ini value="${agoraLocal()}"></label>
            <label class="fld">Termina<input type="datetime-local" data-av-fim value="${agoraLocal(72)}"></label>
          </div>
          <div class="cols so-aviso">
            <label class="fld">Botão<select data-av-acao>${ACOES_AVISO.map(([v, r]) => `<option value="${v}">${r}</option>`).join('')}</select></label>
            <label class="fld">Texto do botão<input type="text" maxlength="24" placeholder="Ex.: Jogar agora" data-av-botao></label>
            <label class="fld">Link<input type="url" maxlength="300" placeholder="https://..." data-av-link></label>
          </div>
          <div class="row"><button class="btn pri" data-publicar-aviso>Publicar</button><span class="note">Horários de Brasília. No máximo 60 dias no ar.</span></div>
        </div>
      </section>
      ${bloco('Avisos recentes', linhas ? `<div class="scroll"><table class="log"><thead><tr><th>Aviso</th><th>Formato</th><th>Período</th><th>Situação</th><th>Por</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>`
        : '<p class="note">Nenhum aviso nos últimos 30 dias.</p>')}`);
  },
  mudar(evento) {
    if (evento.target.name === 'avTipo') $('#novoAviso').classList.toggle('is-enquete', evento.target.value === 'enquete');
  },
  digitar(evento) {
    if (evento.target.matches('[data-av-titulo], [data-av-texto]')) alertarPontuacao(evento.target);
  },
  async agir(evento) {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    let r;
    if ('publicarAviso' in alvo.dataset) {
      const box = $('#novoAviso'), val = sel => box.querySelector(sel).value.trim();
      const enquete = box.classList.contains('is-enquete');
      const acao = enquete ? null : val('[data-av-acao]') || null;
      const opcoes = [...box.querySelectorAll('[data-av-opcao]')].map(i => i.value.trim()).filter(Boolean);
      if (enquete && opcoes.length < 2) {
        const vazia = [...box.querySelectorAll('[data-av-opcao]')].find(i => !i.value.trim());
        return erroNoCampo(vazia, 'Escreva pelo menos duas opções.');
      }
      const pontuacao = alertasPontuacao(`${val('[data-av-titulo]')} ${val('[data-av-texto]')}`);
      const ok = await confirmar({ titulo: `Publicar ${enquete ? 'esta enquete' : 'este aviso'} para todos os jogadores?`, sim: 'Publicar',
        texto: `"${val('[data-av-titulo]')}" aparece no jogo de todo mundo, com ou sem conta.${pontuacao.length ? ' Atenção: ' + pontuacao.join(' ') : ''}` });
      if (!ok) return;
      r = await publicarAviso({
        titulo: val('[data-av-titulo]'), texto: val('[data-av-texto]'),
        formato: enquete ? 'janela' : box.querySelector('[name=avFormato]:checked').value,
        inicio: paraIso(val('[data-av-ini]')), fim: paraIso(val('[data-av-fim]')),
        botao: acao ? val('[data-av-botao]') : null, acao, link: acao === 'link' ? val('[data-av-link]') : null,
        opcoes: enquete ? opcoes : null, resultado_publico: enquete && box.querySelector('[data-av-publico]').checked,
      });
    } else if (alvo.dataset.encerrarAviso) {
      const titulo = alvo.closest('tr')?.querySelector('b')?.textContent || 'este aviso';
      const ok = await confirmar({ titulo: `Tirar "${titulo}" do ar agora?`, sim: alvo.textContent.trim(), perigo: true,
        texto: 'Ele some do jogo e do quadro de avisos na hora. Os votos de uma enquete ficam guardados aqui.' });
      if (!ok) return;
      ({ data: r } = await chamar('admin_anuncio_encerrar', { id: +alvo.dataset.encerrarAviso }));
    } else return;
    if (!r || r.erro) return avisarErro(r, ERROS_AVISO);
    this.carregar();
  },
});
