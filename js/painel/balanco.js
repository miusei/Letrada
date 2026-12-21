/* PAINEL · Balanço (só o dono): quanto entrou e saiu num período (mês, trimestre, ano, tudo ou
   datas livres), separado por categoria, com mês a mês, trimestre a trimestre, acumulado e a
   previsão para o fim do mês, do trimestre e do ano. Dá para desmarcar gastos (um lançamento ou uma categoria inteira)
   para ver "como ficaria sem eles": o desmarcado fica guardado neste navegador e não apaga nada.
   Custos anuais (lançados como "Anual") podem ser diluídos: cada um vira 12 parcelas, uma por mês a
   partir do mês em que foi pago (só os anuais: os mensais e os de uma vez ficam no dia em que foram pagos).
   Usa admin_extrato (lançamento por lançamento), admin_contas_fixas (contas a pagar, para a
   previsão) e admin_financas (receita dos últimos meses, para a média). Funções comuns: financas.js. */

const MESES_DA_MEDIA = 3;                 // a receita prevista é a média dos últimos 3 meses completos
const balanco = { periodo: 'ano', de: '', ate: '' };

/** Diluir custos anuais em 12 meses (ligado de início; guardado neste navegador). */
const diluindo = () => {
  try {
    return localStorage.getItem('painel:balancoDiluir') !== 'nao';
  } catch (e) {
    return true;
  }
};

/** Um dia 11 meses antes (para trazer os anuais pagos antes do período, que ainda têm parcelas nele). */
const onzeMesesAntes = iso => dataISO(new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 12, 1)));

/** Custos anuais viram 12 parcelas mensais (a 1ª no dia do pagamento, as outras no dia 1 de cada mês). */
function diluirAnuais(lista) {
  return lista.flatMap(x => {
    if (x.entrada || x.recorrencia !== 'anual') return [x];
    const parte = Math.floor((x.valor / 12) * 100) / 100, [a, m] = x.dia.split('-').map(Number);
    return Array.from({ length: 12 }, (_, i) => ({
      ...x, parcela: i + 1, total: x.valor, pago: x.dia,
      dia: i ? dataISO(new Date(Date.UTC(a, m - 1 + i, 1))) : x.dia,
      valor: i === 11 ? Math.round((x.valor - parte * 11) * 100) / 100 : parte,
    }));
  });
}

/** Gastos desmarcados (ids de lançamentos e categorias), guardados neste navegador. */
const foraDoBalanco = () => {
  try {
    const salvo = JSON.parse(localStorage.getItem('painel:balancoFora') || '{}');
    return { ids: new Set(salvo.ids || []), cats: new Set(salvo.cats || []) };
  } catch (e) {
    return { ids: new Set(), cats: new Set() };
  }
};
function guardarFora(fora) {
  try {
    localStorage.setItem('painel:balancoFora', JSON.stringify({ ids: [...fora.ids], cats: [...fora.cats] }));
  } catch (e) { /* sem armazenamento: vale só até recarregar */ }
}

const mesDe = iso => iso.slice(0, 7);
const trimestreDe = iso => `${iso.slice(0, 4)} · T${Math.floor((+iso.slice(5, 7) - 1) / 3) + 1}`;

/** Lançamentos do extrato num formato só: entradas (+) e saídas (−), com categoria. */
function movimentos(extrato, fora) {
  const lista = [
    ...extrato.apoios.map(x => ({ dia: x.dia, valor: Number(x.valor), entrada: true, origem: 'apoios' })),
    ...extrato.financas.map(f => ({
      id: f.id, dia: f.dia, valor: Number(f.valor), entrada: f.tipo !== 'custo', origem: f.tipo,
      descricao: f.descricao, categoria: f.categoria || 'outros', recorrencia: f.recorrencia || 'unico',
    })),
  ];
  for (const x of lista) x.conta = x.entrada || !(fora.ids.has(x.id) || fora.cats.has(x.categoria));
  return lista;
}

/** Soma de entradas e saídas (só o que conta) de uma lista. */
const somar = lista => lista.reduce((t, x) => {
  if (x.entrada) t.entradas += x.valor;
  else if (x.conta) t.saidas += x.valor;
  else t.fora += x.valor;
  return t;
}, { entradas: 0, saidas: 0, fora: 0 });

/** Tabela por grupo (mês, trimestre ou ano) com o acumulado. */
function tabelaPor(lista, chave, rotulo, nome) {
  const grupos = new Map();
  for (const x of lista) {
    const k = chave(x.dia);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(x);
  }
  let acumulado = 0;
  const linhas = [...grupos.keys()].sort().map(k => {
    const s = somar(grupos.get(k)), resultado = s.entradas - s.saidas;
    acumulado += resultado;
    return `<tr><td>${esc(rotulo(k))}</td><td>${reais(s.entradas)}</td><td>${reais(s.saidas)}</td>
      <td class="${resultado < 0 ? 'neg' : 'pos'}"><b>${reais(resultado)}</b></td><td class="${acumulado < 0 ? 'neg' : 'pos'}">${reais(acumulado)}</td></tr>`;
  }).join('');
  return linhas ? `<h3>${nome}</h3><div class="scroll"><table class="log balanco"><thead><tr><th>${nome.replace('Por ', '').replace(/^./, c => c.toUpperCase())}</th>
    <th>Entradas</th><th>Saídas</th><th>Resultado</th><th>Acumulado</th></tr></thead><tbody>${linhas}</tbody></table></div>` : '';
}

/** As parcelas de um custo anual diluído viram uma linha só (com quantas caem no período). */
function juntarParcelas(itens) {
  const porId = new Map();
  for (const x of itens) {
    const ja = porId.get(x.id);
    if (!ja) porId.set(x.id, x.parcela ? { ...x, dia: x.pago, parcelas: 1 } : x);
    else {
      ja.valor = Math.round((ja.valor + x.valor) * 100) / 100;
      ja.parcelas++;
    }
  }
  return [...porId.values()];
}

/** Saídas por categoria, com caixas para desmarcar a categoria ou um lançamento. */
function categoriasHtml(lista, fora) {
  const saidas = lista.filter(x => !x.entrada);
  if (!saidas.length) return '<p class="note">Nenhum gasto lançado neste período.</p>';
  return Object.entries(CATEGORIAS_CUSTO).map(([cat, nome]) => {
    const itens = saidas.filter(x => x.categoria === cat);
    if (!itens.length) return '';
    const total = itens.reduce((t, x) => t + x.valor, 0), catFora = fora.cats.has(cat);
    return `<details class="cat${catFora ? ' fora' : ''}"><summary>
        <label class="chk"><input type="checkbox" data-bal-cat="${cat}"${catFora ? '' : ' checked'}> <b>${esc(nome)}</b></label>
        <span>${reais(total)}</span></summary>
      <ul>${juntarParcelas(itens).map(x => `<li class="${x.conta ? '' : 'fora'}"><label class="chk"><input type="checkbox" data-bal-id="${x.id}"${fora.ids.has(x.id) ? '' : ' checked'}${catFora ? ' disabled' : ''}>
        ${dataBR(x.dia)} · ${esc(x.descricao || '')}${x.parcelas ? ` <small class="note">· anual, ${x.parcelas} de 12 parcelas de ${reais(x.total / 12)} neste período</small>` : ''}</label><span>${reais(x.valor)}</span></li>`).join('')}</ul></details>`;
  }).join('');
}

/** Renovações das contas a pagar de amanhã até `fim` (mensais em cada mês; anuais e de uma vez quando vencem). */
function gastosPrevistos(contas, hoje, fim, fora, diluir = false) {
  const itens = [];
  for (const c of contas) {
    if (!c.renova || fora.cats.has(c.categoria || 'outros')) continue;
    if (c.recorrencia === 'mensal') {
      const [a, m, d] = c.renova.split('-').map(Number);
      for (let i = 0; ; i++) {
        const data = dataISO(new Date(Date.UTC(a, m - 1 + i, Math.min(d, 28))));
        if (data > fim) break;
        if (data > hoje) itens.push({ nome: c.nome, data, valor: Number(c.valor) });
      }
    } else if (diluir && c.recorrencia === 'anual') {      // diluído: 1/12 em cada mês a partir da renovação
      const [a, m] = c.renova.split('-').map(Number);
      for (let i = 0; i < 12; i++) {
        const data = i ? dataISO(new Date(Date.UTC(a, m - 1 + i, 1))) : c.renova;
        if (data > hoje && data <= fim) itens.push({ nome: `${c.nome} (1/12)`, data, valor: Number(c.valor) / 12 });
      }
    } else if (c.renova > hoje && c.renova <= fim) itens.push({ nome: c.nome, data: c.renova, valor: Number(c.valor) });
  }
  return itens.sort((x, y) => (x.data < y.data ? -1 : 1));
}

/** Média de receita (apoios + anúncios) nos últimos meses completos. */
function receitaMedia(meses) {
  const completos = meses.slice(0, -1).slice(-MESES_DA_MEDIA).filter(m => m.apoios || m.anuncios_lancado || m.outras);
  return completos.length ? completos.reduce((t, m) => t + receitaDe(m), 0) / completos.length : null;
}

/** Fins de período a partir de hoje: mês, trimestre e ano (com o primeiro dia de cada um). */
function finsDePeriodo(hoje) {
  const [a, m] = hoje.split('-').map(Number), tri = Math.floor((m - 1) / 3);
  const ultimo = (ano, mes) => dataISO(new Date(Date.UTC(ano, mes, 0)));
  return [
    { nome: 'Fim do mês', de: `${hoje.slice(0, 7)}-01`, fim: ultimo(a, m) },
    { nome: `Fim do ${tri + 1}º trimestre`, de: dataISO(new Date(Date.UTC(a, tri * 3, 1))), fim: ultimo(a, tri * 3 + 3) },
    { nome: `Fim de ${a}`, de: `${a}-01-01`, fim: `${a}-12-31` },
  ];
}

/** Meses (com fração do atual) que faltam de hoje até `fim`. */
function mesesAte(hoje, fim) {
  const [a, m, d] = hoje.split('-').map(Number), diasNoMes = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const [fa, fm] = fim.split('-').map(Number);
  return (fa - a) * 12 + (fm - m) + (diasNoMes - d) / diasNoMes;
}

/**
 * Previsão para o fim do mês, do trimestre e do ano: o resultado do período até hoje, mais a
 * receita média dos últimos meses, menos as contas a pagar que vencem até lá.
 */
function previsaoHtml(anoLista, contas, meses, hoje, fora, diluir) {
  const media = receitaMedia(meses);
  const linhas = finsDePeriodo(hoje).map(p => {
    const ateHoje = somar(anoLista.filter(x => x.dia >= p.de && x.dia <= hoje)), atual = ateHoje.entradas - ateHoje.saidas;
    // parcelas futuras de anuais já pagos (só quando diluído) + contas que vão vencer
    const parcelas = somar(anoLista.filter(x => !x.entrada && x.dia > hoje && x.dia <= p.fim)).saidas;
    const gastos = parcelas + gastosPrevistos(contas, hoje, p.fim, fora, diluir).reduce((t, g) => t + g.valor, 0);
    const receita = media === null ? null : media * mesesAte(hoje, p.fim), final = atual + (receita || 0) - gastos;
    return `<tr><td><b>${p.nome}</b> <small>(${dataBR(p.fim)})</small></td><td class="${atual < 0 ? 'neg' : 'pos'}">${reais(atual)}</td>
      <td>${receita === null ? '—' : `+${reais(receita)}`}</td><td>${gastos ? `−${reais(gastos)}` : reais(0)}</td>
      <td class="${final < 0 ? 'neg' : 'pos'}"><b>${reais(final)}</b></td></tr>`;
  }).join('');
  const doAno = gastosPrevistos(contas, hoje, `${hoje.slice(0, 4)}-12-31`, fora, diluir);
  return `<div class="scroll"><table class="log balanco"><thead><tr><th>Até</th><th>Resultado até hoje</th><th>Receita prevista</th><th>Contas a vencer</th><th>Previsão</th></tr></thead>
      <tbody>${linhas}</tbody></table></div>
    ${media === null ? `<p class="note">A receita prevista aparece quando houver ${MESES_DA_MEDIA} meses de histórico; até lá, a previsão conta só os gastos.</p>`
      : `<p class="note">Receita prevista: média de ${reais(media)} por mês nos últimos meses completos.</p>`}
    ${doAno.length ? `<details><summary>Contas que vencem até 31/12 (${reais(doAno.reduce((t, g) => t + g.valor, 0))})</summary><div class="scroll"><table class="log"><thead><tr><th>Vence</th><th>Conta</th><th>Valor</th></tr></thead><tbody>
      ${doAno.map(g => `<tr><td>${dataBR(g.data)}</td><td>${esc(g.nome)}</td><td>${reais(g.valor)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
    <p class="note">Gastos previstos: as contas a pagar (mensais em cada mês, anuais e de uma vez quando vencem). Receita: estimativa; um apoio grande ou um mês bom de anúncios mudam bastante. Categorias desmarcadas ficam fora daqui também.</p>`;
}

secao({
  id: 'balanco', grupo: 'Finanças', nome: 'Balanço', icone: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  ver: dono,
  async carregar() {
    const hoje = hojeBR(), [de, ate] = datasDoPeriodo(balanco, hoje), inicioAno = `${hoje.slice(0, 4)}-01-01`, diluir = diluindo();
    // diluindo, busca também os 11 meses antes: um anual pago antes do período ainda tem parcelas nele
    const [{ data: ex, error }, { data: ano, error: e2 }, { data: cf, error: e3 }, { data: f, error: e4 }] = await Promise.all([
      chamar('admin_extrato', { de: diluir ? onzeMesesAntes(de) : de, ate }),
      chamar('admin_extrato', { de: diluir ? onzeMesesAntes(inicioAno) : inicioAno, ate: hoje }),
      chamar('admin_contas_fixas'), chamar('admin_financas')]);
    if (error || e2 || e3 || e4 || !ex || ex.erro || !ano || ano.erro || !cf || cf.erro || !f || f.erro) return falhou('o balanço', error || e2 || e3 || e4);
    const fora = foraDoBalanco(), noPeriodo = x => x.dia >= de && x.dia <= ate;
    const preparar = extrato => (diluir ? diluirAnuais(movimentos(extrato, fora)) : movimentos(extrato, fora));
    const lista = preparar(ex).filter(noPeriodo), s = somar(lista), resultado = s.entradas - s.saidas;
    const anoLista = preparar(ano).filter(x => x.dia >= inicioAno);
    const apoios = lista.filter(x => x.origem === 'apoios'), anuncios = lista.filter(x => x.origem === 'anuncios');
    const outras = lista.filter(x => x.origem === 'receita');
    const somaDe = l => l.reduce((t, x) => t + x.valor, 0);
    const meses = (ate.slice(0, 4) - de.slice(0, 4)) * 12 + (+ate.slice(5, 7) - +de.slice(5, 7)) + 1;
    mostrar(`${cabecalho('Balanço', 'Quanto entrou e saiu, por período e por categoria. Desmarque um gasto para ver como ficaria sem ele (não apaga nada; fica guardado neste navegador).')}
      ${periodoHtml(balanco, de, ate)}
      <p class="note">${dataBR(de)} a ${dataBR(ate)} · <label class="chk"><input type="checkbox" data-bal-diluir${diluir ? ' checked' : ''}> custos anuais diluídos em 12 meses</label>
        <small>(desmarque para ver cada custo no mês em que foi pago)</small></p>
      ${bloco('Resultado', `<div class="kpis">
          <div class="kpi"><b>${reais(s.entradas)}</b><span>entradas</span></div>
          <div class="kpi"><b>${reais(s.saidas)}</b><span>saídas${s.fora ? ` (sem ${reais(s.fora)} desmarcados)` : ''}</span></div>
          <div class="kpi${resultado < 0 ? ' alerta' : ''}"><b>${reais(resultado)}</b><span>${resultado < 0 ? 'prejuízo' : 'lucro'}${s.fora ? ' sem os desmarcados' : ''}</span></div>
          ${s.fora ? `<div class="kpi${resultado - s.fora < 0 ? ' alerta' : ''}"><b>${reais(resultado - s.fora)}</b><span>com todos os gastos</span></div>` : ''}
        </div>`)}
      ${bloco('Entradas', `<div class="kpis">
          <div class="kpi"><b>${reais(somaDe(apoios))}</b><span>apoios · ${plural(apoios.length, 'apoio', 'apoios')}</span></div>
          <div class="kpi"><b>${reais(somaDe(anuncios))}</b><span>anúncios (AdSense) · ${plural(anuncios.length, 'mês lançado', 'meses lançados')}</span></div>
          ${outras.length ? `<div class="kpi"><b>${reais(somaDe(outras))}</b><span>outras receitas · ${outras.map(x => esc(x.descricao || '')).slice(0, 3).join(', ')}${outras.length > 3 ? '…' : ''}</span></div>` : ''}
        </div>`)}
      ${bloco('Saídas por categoria', `${categoriasHtml(lista, fora)}
        ${fora.ids.size || fora.cats.size ? '<button class="btn sm" data-bal-todos>Marcar todos de novo</button>' : ''}`)}
      ${bloco('Evolução', `${tabelaPor(lista, mesDe, nomeMes, 'Por mês')}
        ${meses > 3 ? tabelaPor(lista, trimestreDe, k => k, 'Por trimestre') : ''}
        ${meses > 12 ? tabelaPor(lista, iso => iso.slice(0, 4), k => k, 'Por ano') : ''}
        ${lista.length ? '' : '<p class="note">Nada lançado neste período.</p>'}`)}
      ${bloco('Previsão', previsaoHtml(anoLista, cf.contas, f.meses || [], hoje, fora, diluir))}`);
  },
  mudar(e) {
    const x = e.target, fora = foraDoBalanco();
    if ('balDiluir' in x.dataset) {
      try {
        localStorage.setItem('painel:balancoDiluir', x.checked ? 'sim' : 'nao');
      } catch (erro) { /* vale só até recarregar */ }
      return this.carregar();
    }
    if (x.dataset.balCat) {
      if (x.checked) fora.cats.delete(x.dataset.balCat); else fora.cats.add(x.dataset.balCat);
    } else if (x.dataset.balId) {
      const id = +x.dataset.balId;
      if (x.checked) fora.ids.delete(id); else fora.ids.add(id);
    } else return;
    guardarFora(fora);
    this.carregar();
  },
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (trocarPeriodo(balanco, b)) return this.carregar();
    if ('balTodos' in b.dataset) {
      guardarFora({ ids: new Set(), cats: new Set() });
      return this.carregar();
    }
  },
});
