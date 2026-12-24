/* PAINEL · Moderação: denúncias, ficha do jogador (busca pelo ID), termos proibidos e bloqueados. */

const MOTIVOS = { filtro: 'filtro automático', denuncias: '3 denúncias', 'termo novo': 'termo proibido depois' };
const ACOES = {
  renomear: 'trocou o apelido', proibir: 'trocou e proibiu o termo', bloquear: 'trocou e bloqueou', desbloquear: 'desbloqueou',
  ignorar: 'ignorou as denúncias', liberar_troca: 'liberou a troca de apelido', proibir_termo: 'proibiu o termo', liberar_termo: 'tirou o termo da lista',
  dar_insignia: 'deu a insígnia', tirar_insignia: 'tirou a insígnia', dar_cargo: 'deu o cargo', tirar_cargo: 'tirou da equipe',
  cargo_criar: 'criou o cargo', cargo_editar: 'editou o cargo', cargo_apagar: 'apagou o cargo', criar_insignia: 'criou a insígnia', apagar_insignia: 'apagou a insígnia',
  anuncio: 'publicou o aviso', enquete: 'publicou a enquete', anuncio_encerrado: 'tirou o aviso do ar', criar_torneio: 'criou o torneio', editar_torneio: 'editou o torneio',
  encerrar_torneio: 'encerrou o torneio', ver_palavras_torneio: 'viu as palavras do torneio', criar_aparencia: 'criou a aparência',
  editar_aparencia: 'editou a aparência', apagar_aparencia: 'apagou a aparência', limpeza: 'rodou a limpeza', ver_palavra_do_dia: 'viu a Palavra do dia',
  apoio: 'registrou o apoio', preco_apoio: 'mudou o preço de sem anúncios',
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

const buscaHtml = () => bloco('Ficha de jogador', `<div class="row" id="busca"><input type="text" placeholder="ID, ex.: #7K3Q9P" aria-label="ID do jogador" autocomplete="off"><button class="btn sm pri" data-buscar>Abrir ficha</button></div>
    <div id="achado"></div>`);

let todasInsignias = null;   // lista para dar insígnias (carregada uma vez)
let todosCargos = null;      // cargos da equipe, para o dono escolher na ficha (carregados uma vez)

/** Linha da ficha onde o dono coloca, troca ou tira o cargo da pessoa. */
function cargoNaFicha(r) {
  if (!dono() || !todosCargos) return '';
  const atual = todosCargos.find(c => c.nome === r.cargo);
  if (atual && atual.dono) return '';
  const opcoes = todosCargos.filter(c => !c.dono)
    .map(c => `<option value="${c.id}"${atual && atual.id === c.id ? ' selected' : ''}>${esc(c.nome)}</option>`).join('');
  return `<div class="row">Equipe: <select data-cargo-ficha${atual ? ' data-tem-cargo' : ''} aria-label="Cargo na equipe"><option value="">fora da equipe</option>${opcoes}</select>
      <button class="btn sm" data-salvar-cargo-ficha>Salvar cargo</button></div>`;
}

/** Ficha de um jogador pelo código. */
async function buscarJogador(codigo) {
  if (codigo) $('#busca input').value = codigo;
  const { data: r } = await chamar('admin_buscar', { codigo: $('#busca input').value });
  const box = $('#achado');
  if (!r || r.erro) { box.innerHTML = `<p class="note">${r && r.erro === 'nao_encontrado' ? 'Nenhum jogador com esse ID.' : 'Não deu para buscar.'}</p>`; return; }
  if (pode('insignias') && !todasInsignias) ({ data: todasInsignias } = await chamar('admin_insignias'));
  if (dono() && !todosCargos) {
    const { data: eq } = await chamar('admin_equipe');
    todosCargos = eq && eq.cargos ? eq.cargos : null;
  }
  const protegido = r.equipe && !dono();          // só o dono mexe em quem é da equipe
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
        · ${plural(r.denuncias, 'denúncia', 'denúncias')}${r.bloqueado ? ' · <b>bloqueado</b>' : ''}</div>
      ${protegido ? '<p class="note">É da equipe: só o dono pode penalizar.</p>' : ''}
      ${insignias}
      ${cargoNaFicha(r)}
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

/** Denúncias, termos, bloqueados e apelidos trocados (para quem cuida de apelidos). */
async function moderacaoHtml() {
  const { data, error } = await chamar('admin_moderacao');
  if (error || !data || data.erro) return `<div class="msg">Não deu para carregar a moderação${error ? ': ' + esc(error.message) : ''}.</div>`;
  contador('nDen', data.denuncias.length);
  const den = data.denuncias.map(d => `
    <div class="den" data-j="${d.jogador}">
      <h3>${esc(d.apelido_denunciado)}</h3>
      <div class="note">${plural(d.denuncias, 'denúncia', 'denúncias')} · última em ${quando(d.ultima)} · ID #${esc(d.codigo || '?')}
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
    </div>`).join('') || '<p class="ok-line">Nenhuma denúncia pendente. 🎉</p>';
  const log = data.recentes.map(m => `<tr><td>${quando(m.criado)}</td><td>${esc(m.tentou)}</td><td>${esc(m.ficou)}</td><td>${esc(MOTIVOS[m.motivo] || m.motivo)}</td></tr>`).join('');
  const bloq = data.bloqueados.map(b => `<span>nº ${b.jogador} · ${esc(b.nome || '')} <button data-desbloquear="${b.jogador}" title="Desbloquear">desbloquear</button></span>`).join('');
  const termos = data.termos.map(t => `<span>${esc(t.termo)}${t.inteira ? ' <small>(inteira)</small>' : ''} <button data-remover="${esc(t.termo)}" title="Tirar da lista">×</button></span>`).join('');
  return `
    ${bloco(`Denúncias${data.denuncias.length ? ` (${data.denuncias.length})` : ''}`, `<p class="note">"Proibir" coloca o termo na lista: ninguém mais consegue usar, e quem já usa vira apelido fofo. Dá para encurtar o termo (por exemplo, só a parte ofensiva do apelido).</p>${den}`)}
    ${bloco('Proibir um termo', `<div class="row" id="novoTermo"><input type="text" placeholder="termo" aria-label="Termo"><label class="chk"><input type="checkbox"> só palavra inteira</label>
      <input type="text" maxlength="300" data-motivo placeholder="Motivo (obrigatório)" aria-label="Motivo"><button class="btn sm danger" data-proibir-termo>Proibir</button></div>
      <details><summary class="note">Ver os ${data.termos.length} termos proibidos</summary><div class="termos">${termos}</div></details>`)}
    ${bloq ? bloco('Jogadores bloqueados', `<div class="termos">${bloq}</div>`) : ''}
    ${bloco('Apelidos trocados recentemente', log ? `<div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>Era</th><th>Ficou</th><th>Por quê</th></tr></thead><tbody>${log}</tbody></table></div>` : '<p class="note">Nada ainda.</p>')}
    ${bloco('Últimas ações da equipe', historicoHtml(data.historico, true))}`;
}

secao({
  id: 'moderacao', grupo: 'Comunidade', nome: 'Moderação', contador: 'nDen',
  icone: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  ver: () => pode('apelidos') || pode('insignias'),
  async carregar() {
    const corpo = pode('apelidos') ? await moderacaoHtml() : '';
    mostrar(`${cabecalho('Moderação', 'Apelidos denunciados, termos proibidos e a ficha de cada jogador.')}${buscaHtml()}${corpo}`);
  },
  enter(e) { if (e.target.closest('#busca')) buscarJogador(); },
  async agir(evento) {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    if ('buscar' in alvo.dataset) return buscarJogador();
    const card = alvo.closest('[data-j]');
    const motivoDoCartao = () => ((card && card.querySelector('[data-motivo]')) || {}).value || '';
    let r, recarregarBusca = false;
    if (alvo.dataset.acao) {
      const jogador = +card.dataset.j, acao = alvo.dataset.acao, motivo = motivoDoCartao().trim();
      if (PENALIDADES.includes(acao) && motivo.length < 3) return erroNoCampo(card.querySelector('[data-motivo]'), ERROS.motivo);
      const campoTermo = card.querySelector('[data-termo]');
      const termo = campoTermo ? campoTermo.value : null, inteira = !!(card.querySelector('[data-inteira]') || {}).checked;
      if (acao === 'bloquear') {
        const nome = card.querySelector('h3')?.firstChild?.textContent.trim();
        const ok = await confirmar({ titulo: nome ? `Bloquear o apelido "${nome}"?` : 'Bloquear o apelido deste jogador?', sim: 'Bloquear', perigo: true,
          texto: 'O apelido é trocado por um automático e a pessoa não pode escolher outro até você desbloquear.' });
        if (!ok) return;
      }
      alvo.disabled = true;
      ({ data: r } = await chamar('admin_acao', { jogador, acao, termo, inteira, motivo: motivo || null }));
      recarregarBusca = !!card.closest('#achado');
    } else if ('darIns' in alvo.dataset) {
      ({ data: r } = await chamar('admin_dar_insignia', { jogador: +card.dataset.j, insignia: +card.querySelector('[data-ins]').value, dar: true, motivo: motivoDoCartao().trim() || null }));
      recarregarBusca = true;
    } else if ('salvarCargoFicha' in alvo.dataset) {
      const cargo = +card.querySelector('[data-cargo-ficha]').value || null;
      let motivo = motivoDoCartao().trim() || null;
      const tinhaCargo = card.querySelector('[data-cargo-ficha]').hasAttribute('data-tem-cargo');
      if (!cargo && !tinhaCargo) return;
      if (!cargo && !(motivo && motivo.length >= 3)) {
        motivo = await pedirMotivo('Tirar esta pessoa da equipe?', true, 'Ela perde o acesso ao painel na hora.');
        if (!motivo) return;
      }
      ({ data: r } = await chamar('admin_membro', { codigo: $('#busca input').value, cargo, motivo }));
      recarregarBusca = true;
    } else if (alvo.dataset.tirarIns) {
      const motivo = motivoDoCartao().trim().length >= 3 ? motivoDoCartao().trim()
        : await pedirMotivo('Tirar esta insígnia?', true, 'Ela some do cartão desta pessoa.');
      if (!motivo) return;
      ({ data: r } = await chamar('admin_dar_insignia', { jogador: +card.dataset.j, insignia: +alvo.dataset.tirarIns, dar: false, motivo }));
      recarregarBusca = true;
    } else if ('proibirTermo' in alvo.dataset) {
      const box = $('#novoTermo'), motivo = box.querySelector('[data-motivo]').value.trim();
      if (motivo.length < 3) return erroNoCampo(box.querySelector('[data-motivo]'), ERROS.motivo);
      ({ data: r } = await chamar('admin_termo', { termo: box.querySelector('input[type=text]').value, inteira: box.querySelector('input[type=checkbox]').checked, motivo }));
    } else if (alvo.dataset.remover) {
      const motivo = await pedirMotivo(`Tirar "${alvo.dataset.remover}" da lista de termos proibidos?`, false,
        'Apelidos com esse termo voltam a ser aceitos.');
      if (motivo === null) return;
      ({ data: r } = await chamar('admin_termo', { termo: alvo.dataset.remover, remover: true, motivo: motivo || null }));
    } else if (alvo.dataset.desbloquear) {
      ({ data: r } = await chamar('admin_acao', { jogador: +alvo.dataset.desbloquear, acao: 'desbloquear' }));
    } else return;
    if (!r || r.erro) { alvo.disabled = false; return avisarErro(r); }
    if (alvo.dataset.acao === 'liberar_troca') avisar('Pronto: essa pessoa já pode trocar o apelido.', 'ok');
    if (r.outros_trocados) avisar(`Pronto. Mais ${r.outros_trocados} ${r.outros_trocados === 1 ? 'apelido usava' : 'apelidos usavam'} esse termo e ${r.outros_trocados === 1 ? 'foi trocado' : 'foram trocados'}.`, 'ok');
    if (recarregarBusca) return buscarJogador();
    this.carregar();
  },
});

/* ---------- lista de jogadores ---------- */

const lista = { busca: '', bloqueados: false, pagina: 0 };

secao({
  id: 'jogadores', grupo: 'Comunidade', nome: 'Jogadores', icone: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .8 3.2 2.6 3.7 5.5"/>',
  ver: () => pode('apelidos') || pode('insignias'),
  async carregar() {
    const { data, error } = await chamar('admin_jogadores', { busca: lista.busca || null, bloqueados: lista.bloqueados, pagina: lista.pagina });
    if (error || !data || data.erro) return falhou('os jogadores', error);
    const paginas = Math.max(1, Math.ceil(data.total / 50));
    mostrar(`${cabecalho('Jogadores', `${plural(data.total, 'jogador', 'jogadores')} · os que entraram por último aparecem primeiro.`)}
      ${bloco('', `<div class="row" id="filtro"><input type="text" value="${esc(lista.busca)}" placeholder="Apelido ou ID" aria-label="Buscar jogador" autocomplete="off">
        <button class="btn sm pri" data-filtrar>Buscar</button>
        <label class="chk"><input type="checkbox" data-so-bloq${lista.bloqueados ? ' checked' : ''}> só bloqueados</label></div>
      ${data.jogadores.length ? `<div class="scroll"><table class="log"><thead><tr><th>Jogador</th><th>Visto</th><th>Partidas</th><th>Situação</th><th></th></tr></thead><tbody>
        ${data.jogadores.map(j => `<tr><td>${esc(j.nome)} <small>#${esc(j.codigo)}</small>${j.cargo ? ` <span class="tag">${esc(j.cargo)}</span>` : ''}</td>
          <td>${quando(j.visto)}</td><td>${j.jogos}</td>
          <td>${j.bloqueado ? '<b>bloqueado</b>' : 'ok'}${j.insignias ? ` · ${plural(j.insignias, 'insígnia', 'insígnias')}` : ''}</td>
          <td><button class="btn sm" data-ficha="${esc(j.codigo)}">Abrir ficha</button></td></tr>`).join('')}
      </tbody></table></div>` : '<p class="note">Ninguém encontrado.</p>'}
      ${paginas > 1 ? `<div class="row pag"><button class="btn sm" data-pag="-1"${lista.pagina ? '' : ' disabled'}>‹ Anterior</button>
        <span class="note">página ${lista.pagina + 1} de ${paginas}</span>
        <button class="btn sm" data-pag="1"${lista.pagina + 1 < paginas ? '' : ' disabled'}>Próxima ›</button></div>` : ''}`)}`);
  },
  enter(e) { if (e.target.closest('#filtro')) { lista.busca = e.target.value.trim(); lista.pagina = 0; this.carregar(); } },
  agir(evento) {
    const alvo = evento.target.closest('button, input[type=checkbox]');
    if (!alvo) return;
    const d = alvo.dataset;
    if ('filtrar' in d) { lista.busca = $('#filtro input[type=text]').value.trim(); lista.pagina = 0; return this.carregar(); }
    if ('soBloq' in d) { lista.bloqueados = alvo.checked; lista.pagina = 0; return this.carregar(); }
    if (d.pag) { lista.pagina = Math.max(0, lista.pagina + Number(d.pag)); return this.carregar(); }
    if (d.ficha) {                                         // abre a ficha na Moderação
      aba = 'moderacao';
      marcarMenu();
      secaoAtual().carregar().then(() => buscarJogador(d.ficha));
    }
  },
});
