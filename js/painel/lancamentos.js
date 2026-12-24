/* PAINEL · Finanças · Lançamentos (só o dono): tudo o que entrou e saiu, num período, com filtros,
   total, e as ações: lançar (custo, AdSense do mês, outra receita), corrigir, apagar e baixar a
   planilha (CSV, abre no Excel e no Google Planilhas). Os apoios aparecem na lista, mas são
   registrados e corrigidos em Finanças · Apoios. */

const lancEstado = { periodo: 'ano', de: '', ate: '', tipo: 'custo', filtro: 'todos', cat: '', busca: '', editando: null };

/** Lista única: apoios e lançamentos do extrato, mais recentes primeiro. */
function linhasDoExtrato(ex) {
  return [
    ...ex.apoios.map(a => ({ tipo: 'apoio', dia: a.dia, valor: Number(a.valor), descricao: a.sem_anuncios ? 'Apoio (sem anúncios)' : 'Apoio' })),
    ...ex.financas.map(f => ({ ...f, valor: Number(f.valor), descricao: f.tipo === 'anuncios' ? `AdSense de ${nomeMes(f.dia.slice(0, 7))}` : f.descricao })),
  ].sort((a, b) => (a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : (b.id || 0) - (a.id || 0)));
}

/** Aplica os filtros de tipo, categoria e busca. */
function filtrarLancamentos(linhas) {
  const busca = lancEstado.busca.toLowerCase();
  return linhas.filter(l => (lancEstado.filtro === 'todos' || (lancEstado.filtro === 'saidas') === (l.tipo === 'custo'))
    && (!lancEstado.cat || l.categoria === lancEstado.cat)
    && (!busca || String(l.descricao || '').toLowerCase().includes(busca)));
}

/** Formulário de lançar (ou corrigir, com os campos preenchidos e o tipo travado). Rótulos sempre à vista. */
function formularioLancamento(editando) {
  const tipo = editando ? editando.tipo : lancEstado.tipo, v = editando || {};
  // o tipo é um seletor de segmento (um só ligado), com outro visual que o dos filtros de período
  const abas = editando ? '' : `<div class="segmento" role="group" aria-label="Tipo de lançamento">${['custo', 'anuncios', 'receita']
    .map(t => `<button type="button" aria-pressed="${t === tipo}" data-lanc-tipo="${t}">${TIPOS_LANC[t]}</button>`).join('')}</div>`;
  const data = tipo === 'anuncios'
    ? `<label class="fld">Mês em que o AdSense pagou<input type="month" value="${esc((v.dia || hojeBR()).slice(0, 7))}" data-lanc-dia></label>`
    : `<label class="fld">Data<input type="date" value="${esc(v.dia || hojeBR())}" data-lanc-dia></label>`;
  const descricao = tipo === 'anuncios' ? ''
    : `<label class="fld lanc-desc">${tipo === 'custo' ? 'O quê' : 'De onde'}<input type="text" maxlength="80" placeholder="${tipo === 'custo' ? 'ex.: Domínio' : 'ex.: Patrocínio'}" value="${esc(v.descricao || '')}" data-lanc-desc></label>`;
  const extras = tipo === 'custo' ? `<label class="fld">Categoria<select data-lanc-cat>${opcoesCategoria(v.categoria)}</select></label>
    <label class="fld">Frequência<select data-lanc-freq title="Anual pode ser diluído em 12 meses no Balanço">${opcoesFrequencia(v.recorrencia)}</select></label>` : '';
  return `${editando ? `<h3>Corrigindo: ${esc(TIPOS_LANC[tipo])} de ${dataBR(v.dia)}</h3>` : abas}
    <div class="form-lanc" id="formLanc">${data}${descricao}${extras}
      <label class="fld">Valor (R$)<input type="text" inputmode="decimal" placeholder="ex.: 35,40" value="${v.valor ? esc(String(v.valor).replace('.', ',')) : ''}" data-lanc-valor></label>
      <div class="row lanc-btns"><button class="btn sm pri" data-lanc-salvar>${editando ? 'Salvar correção' : 'Lançar'}</button>${editando ? '<button class="btn sm" data-lanc-cancelar>Cancelar</button>' : ''}</div></div>
    <p class="note">${tipo === 'anuncios' ? 'AdSense: uma vez por mês, o valor que caiu na conta (lançar de novo o mesmo mês substitui).'
      : tipo === 'custo' ? 'Custo: o que foi pago, no dia em que foi pago. Frequência "Anual" pode ser diluída em 12 meses no Balanço. Conta cadastrada? Use "Paguei" em Contas a pagar.'
      : 'Outra receita: qualquer entrada que não seja apoio nem AdSense (patrocínio, venda, prêmio...).'}</p>`;
}

/** Planilha CSV (separada por ";", que o Excel em português abre direto). */
function baixarCsv(linhas, de, ate) {
  const campo = t => `"${String(t ?? '').replace(/"/g, '""')}"`;
  const corpo = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Frequência', 'Valor'].join(';'),
    ...linhas.map(l => [dataBR(l.dia), TIPOS_LANC[l.tipo], l.descricao, l.tipo === 'custo' ? CATEGORIAS_CUSTO[l.categoria] || '' : '',
      l.tipo === 'custo' ? FREQUENCIAS[l.recorrencia] || '' : '', (l.tipo === 'custo' ? -l.valor : l.valor).toFixed(2).replace('.', ',')].map(campo).join(';'))];
  const blob = new Blob(['\ufeff' + corpo.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `letrada-financas-${de}-a-${ate}.csv` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

secao({
  id: 'lancamentos', grupo: 'Finanças', nome: 'Lançamentos', icone: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  ver: dono,
  async carregar() {
    const hoje = hojeBR(), [de, ate] = datasDoPeriodo(lancEstado, hoje);
    const { data: ex, error } = await chamar('admin_extrato', { de, ate });
    if (error || !ex || ex.erro) return falhou('os lançamentos', error);
    const todas = linhasDoExtrato(ex), linhas = filtrarLancamentos(todas);
    this.linhas = linhas;
    this.datas = [de, ate];
    const entradas = linhas.filter(l => l.tipo !== 'custo').reduce((t, l) => t + l.valor, 0);
    const saidas = linhas.filter(l => l.tipo === 'custo').reduce((t, l) => t + l.valor, 0);
    const editando = lancEstado.editando && todas.find(l => l.id === lancEstado.editando && l.tipo !== 'apoio');
    const tabela = linhas.map(l => `<tr><td>${l.tipo === 'anuncios' ? nomeMes(l.dia.slice(0, 7)) : dataBR(l.dia)}</td><td>${TIPOS_LANC[l.tipo]}</td>
      <td>${esc(l.descricao || '')}${l.tipo === 'custo' ? ` <small class="note">· ${esc(CATEGORIAS_CUSTO[l.categoria] || 'Outros')}${l.recorrencia && l.recorrencia !== 'unico' ? ` · ${FREQUENCIAS[l.recorrencia].toLowerCase()}` : ''}</small>` : ''}</td>
      <td class="${l.tipo === 'custo' ? 'neg' : ''}">${l.tipo === 'custo' ? '−' : '+'}${reais(l.valor)}</td>
      <td class="acoes">${l.tipo === 'apoio' ? '<small class="note">em Apoios</small>'
        : `<button class="btn sm" data-lanc-editar="${l.id}" title="Corrigir">✎</button><button class="btn sm" data-lanc-apagar="${l.id}" title="Apagar">×</button>`}</td></tr>`).join('');
    mostrar(`${cabecalho('Finanças · Lançamentos', 'Tudo o que entrou e saiu. Lance aqui o AdSense, os custos e outras receitas; corrija ou apague o que estiver errado.')}
      ${bloco(editando ? 'Corrigir' : 'Lançar', formularioLancamento(editando))}
      ${bloco('Extrato', `${periodoHtml(lancEstado, de, ate)}
        <div class="row">
          <select data-lanc-filtro aria-label="Mostrar">${opcoes({ todos: 'Entradas e saídas', entradas: 'Só entradas', saidas: 'Só saídas' }, lancEstado.filtro)}</select>
          <select data-lanc-fcat aria-label="Categoria"><option value="">Todas as categorias</option>${opcoes(CATEGORIAS_CUSTO, lancEstado.cat)}</select>
          <input type="search" placeholder="Buscar na descrição" aria-label="Buscar" value="${esc(lancEstado.busca)}" data-lanc-busca>
          <button class="btn sm" data-lanc-csv${linhas.length ? '' : ' disabled'}>Baixar planilha</button></div>
        <p class="note">${dataBR(de)} a ${dataBR(ate)} · ${plural(linhas.length, 'lançamento', 'lançamentos')} ·
          entradas <b>${reais(entradas)}</b> · saídas <b>${reais(saidas)}</b> · resultado <b class="${entradas - saidas < 0 ? 'neg' : ''}">${reais(entradas - saidas)}</b></p>
        ${tabela ? `<div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>Tipo</th><th>Descrição</th><th>Valor</th><th></th></tr></thead><tbody>${tabela}</tbody></table></div>`
          : '<p class="note">Nada neste período com esses filtros.</p>'}`)}`);
  },
  mudar(e) {
    const x = e.target;
    if ('lancFiltro' in x.dataset) lancEstado.filtro = x.value;
    else if ('lancFcat' in x.dataset) lancEstado.cat = x.value;
    else if ('lancBusca' in x.dataset) lancEstado.busca = x.value.trim();
    else return;
    this.carregar();
  },
  enter(e) {
    if (e.target.closest('#formLanc')) this.lancar();
    else if (e.target.matches('[data-lanc-busca]')) {
      lancEstado.busca = e.target.value.trim();
      this.carregar();
    }
  },
  /** Lança ou corrige com o que está no formulário. */
  async lancar() {
    const box = $('#formLanc'), val = sel => (box.querySelector(sel) ? box.querySelector(sel).value.trim() : '');
    const editando = lancEstado.editando ? this.linhas.find(l => l.id === lancEstado.editando) : null;
    const tipo = editando ? editando.tipo : lancEstado.tipo, valor = numero(val('[data-lanc-valor]'));
    let dia = val('[data-lanc-dia]');
    if (tipo === 'anuncios' && dia) dia += '-01';
    if (!dia) return erroNoCampo('#formLanc [data-lanc-dia]', tipo === 'anuncios' ? 'Escolha o mês em que o AdSense pagou.' : 'Escolha a data do lançamento.');
    if (tipo !== 'anuncios' && !val('[data-lanc-desc]')) return erroNoCampo('#formLanc [data-lanc-desc]', ERROS_FIN.descricao);
    if (!(valor > 0)) return erroNoCampo('#formLanc [data-lanc-valor]', 'Escreva o valor, ex.: 35,40.');
    const args = { dia, valor, descricao: val('[data-lanc-desc]') || null, categoria: val('[data-lanc-cat]') || 'outros', recorrencia: val('[data-lanc-freq]') || 'unico' };
    const { data: r } = editando ? await chamar('admin_financas_editar', { id: editando.id, ...args }) : await chamar('admin_financas_salvar', { tipo, ...args });
    if (!r || r.erro) {
      const campo = { valor: '[data-lanc-valor]', descricao: '[data-lanc-desc]', mes_ja_lancado: '[data-lanc-dia]' }[r && r.erro];
      return avisarErro(r, ERROS_FIN, campo ? `#formLanc ${campo}` : null);
    }
    lancEstado.editando = null;
    this.carregar();
  },
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (trocarPeriodo(lancEstado, b)) return this.carregar();
    if (d.lancTipo) {
      lancEstado.tipo = d.lancTipo;
      return this.carregar();
    }
    if ('lancSalvar' in d) return this.lancar();
    if (d.lancEditar || 'lancCancelar' in d) {
      lancEstado.editando = d.lancEditar ? +d.lancEditar : null;
      await this.carregar();
      $('#formLanc').scrollIntoView({ block: 'center' });
      return;
    }
    if (d.lancApagar) {
      const l = (this.linhas || []).find(x => x.id === +d.lancApagar);
      const ok = await confirmar({ titulo: 'Apagar este lançamento?', sim: 'Apagar', perigo: true,
        texto: `${l ? `${l.tipo === 'anuncios' ? l.descricao : `${TIPOS_LANC[l.tipo]} de ${dataBR(l.dia)}${l.descricao ? ': ' + l.descricao : ''}`} (${reais(l.valor)}). ` : ''}Ele sai do Balanço e da planilha. Não dá para desfazer.` });
      if (!ok) return;
      const { data: r } = await chamar('admin_financas_apagar', { id: +d.lancApagar });
      if (!r || r.erro) return avisarErro(r, ERROS_FIN);
      return this.carregar();
    }
    if ('lancCsv' in d) return baixarCsv(this.linhas || [], ...(this.datas || ['', '']));
  },
});
