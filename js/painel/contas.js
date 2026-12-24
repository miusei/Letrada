/* PAINEL · Finanças · Contas a pagar (só o dono): o que o jogo precisa manter (mensais, anuais
   ou de uma vez), com categoria, próxima renovação (calculada sozinha), aviso 7 dias antes, o
   botão "Paguei" (lança o custo e marca o vencimento) e quanto falta para cobrir cada grupo.
   As contas não descontam nada sozinhas: o resultado só muda quando o pagamento é lançado. */

const DIAS_AVISO_CONTA = 7;              // a conta aparece em destaque (e na Visão geral) a partir de 7 dias antes
let contaEditando = null;                // conta aberta no formulário para editar

/** Uma linha "faltam X" ou "✓ coberto" para um grupo de contas a pagar. */
function cobertura(rotulo, precisa, tem, base) {
  if (!precisa) return '';
  const falta = precisa - tem;
  return `<div class="cobre${falta <= 0 ? ' ok' : ''}"><div><b>${rotulo}: ${reais(precisa)}</b><span class="note">${base}: ${reais(tem)}</span></div>
    <div class="meta-bar"><i style="width:${Math.min(100, (100 * Math.max(0, tem)) / precisa)}%"></i></div>
    <span>${falta <= 0 ? `✓ coberto${falta < 0 ? ` (sobram ${reais(-falta)})` : ''}` : `faltam <b>${reais(falta)}</b>`}</span></div>`;
}

/** Contas a pagar: lista, formulário e quanto falta para cobrir cada grupo. */
function contasHtml(cf) {
  const soma = tipo => cf.contas.filter(c => c.recorrencia === tipo).reduce((t, c) => t + c.valor, 0);
  const mensal = soma('mensal'), anual = soma('anual'), unico = soma('unico');
  const linhas = cf.contas.map(c => {
    const dias = c.renova ? diasAte(c.renova, cf.hoje) : null, perto = dias !== null && dias <= DIAS_AVISO_CONTA;
    const pagoProximo = c.pago && c.renova && c.pago >= c.renova;          // a próxima já foi lançada (paga adiantado)
    const vencida = c.recorrencia === 'unico' && !c.lancar && dias !== null && dias < 0;
    const situacao = c.lancar ? ` <b class="neg">· venceu em ${dataBR(c.lancar)}: falta lançar</b>`
      : pagoProximo ? ' <small>· ✓ paga</small>' : perto ? ` <b>· ${quandoRenova(dias, c.recorrencia === 'unico')}</b>` : '';
    return `<tr class="${(perto && !pagoProximo && !vencida) || c.lancar ? 'perto' : ''}${vencida ? ' feito' : ''}"><td>${esc(c.nome)} <small class="note">· ${esc(CATEGORIAS_CUSTO[c.categoria] || 'Outros')}</small>${c.comentario ? `<br><small class="note">${esc(c.comentario)}</small>` : ''}</td>
      <td>${FREQUENCIAS[c.recorrencia]}</td><td>${reais(c.valor)}</td>
      <td>${c.recorrencia === 'anual' ? `${reais(c.valor / 12)}/mês` : c.recorrencia === 'mensal' ? `${reais(c.valor)}/mês` : '—'}</td>
      <td>${c.renova ? `${dataBR(c.renova)}${situacao}` : '—'}</td>
      <td class="acoes"><button class="btn sm${c.lancar ? ' pri' : ''}" data-conta-pagou="${c.id}" title="Lançar como custo pago hoje">Paguei</button><button class="btn sm" data-conta-editar="${c.id}" title="Editar">✎</button><button class="btn sm" data-conta-apagar="${c.id}" title="Apagar">×</button></td></tr>`;
  }).join('');
  const e = cf.contas.find(c => c.id === contaEditando) || null;
  return `${cf.contas.length ? `<div class="cobres">
      ${cobertura('Mensais', mensal, cf.receita_mes, 'receita deste mês')}
      ${cobertura('Anuais', anual, cf.receita_ano, 'receita neste ano')}
      ${cobertura('De uma vez', unico, cf.lucro_total, 'lucro acumulado')}
    </div>
    <p class="note">Por mês, para manter tudo: <b>${reais(mensal + anual / 12)}</b> (as mensais mais 1/12 das anuais).</p>
    <div class="scroll"><table class="log"><thead><tr><th>Conta</th><th>Tipo</th><th>Valor</th><th>Por mês</th><th>Próxima renovação</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>`
    : '<p class="note">Cadastre o que o jogo precisa pagar (domínio, Play Store, servidor...) para ver quanto falta para cobrir.</p>'}
    <h3>${e ? `Editando: ${esc(e.nome)}` : 'Nova conta'}</h3>
    <div class="row" id="novaConta"><input type="text" maxlength="60" placeholder="Conta, ex.: Domínio" aria-label="Nome da conta" value="${e ? esc(e.nome) : ''}" data-conta-nome>
      <input type="text" inputmode="decimal" placeholder="Valor" aria-label="Valor da conta" value="${e ? esc(String(e.valor).replace('.', ',')) : ''}" data-conta-valor>
      <select data-conta-tipo aria-label="De quanto em quanto tempo">${opcoesFrequencia(e ? e.recorrencia : 'mensal')}</select>
      <select data-conta-cat aria-label="Categoria">${opcoesCategoria(e && e.categoria)}</select>
      <label class="fld inline">Renova em <input type="date" value="${e && e.vence ? esc(e.vence) : ''}" data-conta-vence></label></div>
    <div class="row"><input type="text" maxlength="200" placeholder="Comentário (opcional): plano, login, onde paga..." aria-label="Comentário" value="${e && e.comentario ? esc(e.comentario) : ''}" data-conta-obs>
      <button class="btn sm pri" data-conta-salvar>${e ? 'Salvar' : 'Adicionar'}</button>${e ? '<button class="btn sm" data-conta-cancelar>Cancelar</button>' : ''}</div>
    <p class="note">Mensal e anual: qualquer data de renovação serve, a próxima é calculada sozinha. Uma vez: o dia de pagar
      (depois de lançada ou de 30 dias vencida, fica apagadinha na lista até você tirar).
      A partir de ${DIAS_AVISO_CONTA} dias antes, a conta aparece em destaque aqui e em "Precisa de atenção" na Visão geral.
      "Paguei" lança o valor como custo de hoje (aparece no Balanço, com a categoria e a frequência da conta) e marca o vencimento como pago.
      Vencimento sem "Paguei" aparece em vermelho e em "Precisa de atenção" até ser lançado (ou por 30 dias). As contas em si não descontam nada sozinhas.</p>`;
}


secao({
  id: 'contas', grupo: 'Finanças', nome: 'Contas a pagar', icone: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  ver: dono,
  async carregar() {
    const { data: cf, error } = await chamar('admin_contas_fixas');
    if (error || !cf || cf.erro) return falhou('as contas a pagar', error);
    mostrar(`${cabecalho('Finanças · Contas a pagar', 'O que o jogo precisa pagar para continuar no ar. Aqui é o lembrete; o resultado só muda quando você lança o pagamento ("Paguei").')}
      ${bloco('Contas', contasHtml(cf))}`);
  },
  /** Chama o servidor e, dando certo, recarrega. */
  async salvar(funcao, args) {
    const { data: r } = await chamar(funcao, args);
    if (!r || r.erro) return avisarErro(r, ERROS_FIN);
    this.carregar();
  },
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset, campo = sel => $(sel).value.trim();
    if ('contaSalvar' in d) {
      const valor = numero(campo('[data-conta-valor]'));
      if (campo('[data-conta-nome]').length < 2) return erroNoCampo('[data-conta-nome]', 'Escreva o nome da conta (pelo menos 2 letras).');
      if (!(valor > 0)) return erroNoCampo('[data-conta-valor]', 'Escreva o valor da conta, ex.: 40,00.');
      const id = contaEditando;
      contaEditando = null;
      return this.salvar('admin_conta_fixa_salvar', { id, nome: campo('[data-conta-nome]'), valor, recorrencia: $('[data-conta-tipo]').value,
        vence: campo('[data-conta-vence]') || null, comentario: campo('[data-conta-obs]') || null, categoria: $('[data-conta-cat]').value });
    }
    if (d.contaEditar || 'contaCancelar' in d) {
      contaEditando = d.contaEditar ? +d.contaEditar : null;
      await this.carregar();
      if (contaEditando) $('#novaConta').scrollIntoView({ block: 'center' });
      return;
    }
    if (d.contaApagar) {
      const { data: cf } = await chamar('admin_contas_fixas');
      const c = cf && cf.contas && cf.contas.find(x => x.id === +d.contaApagar);
      const ok = await confirmar({ titulo: `Tirar "${c ? c.nome : 'esta conta'}" da lista?`, sim: 'Tirar da lista', perigo: true,
        texto: `${c ? reais(c.valor) + ' · ' : ''}Some só o lembrete: os pagamentos já lançados continuam no Balanço.` });
      if (!ok) return;
      return this.salvar('admin_conta_fixa_apagar', { id: +d.contaApagar });
    }
    if (d.contaPagou) {
      const { data: cf } = await chamar('admin_contas_fixas');
      const c = cf && cf.contas && cf.contas.find(x => x.id === +d.contaPagou);
      if (!c || !(await confirmar({ titulo: `Lançar o pagamento de "${c.nome}"?`, sim: 'Lançar',
        texto: `${reais(c.valor)} entra como custo pago hoje, com a categoria e a frequência da conta.` }))) return;
      return this.salvar('admin_conta_paguei', { id: c.id });
    }
  },
});
