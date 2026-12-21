/* PAINEL · Balanço (só o dono): quanto entrou e saiu num período (mês, trimestre, ano, tudo ou
   datas livres), separado por categoria, com mês a mês, trimestre a trimestre, acumulado e a
   previsão para o fim do mês, do trimestre e do ano. Dá para desmarcar gastos (um lançamento ou uma categoria inteira)
   para ver "como ficaria sem eles": o desmarcado fica guardado neste navegador e não apaga nada.
   Usa admin_extrato (lançamento por lançamento), admin_contas_fixas (contas a pagar, para a
   previsão) e admin_financas (receita dos últimos meses, para a média). Depende de apoios.js. */

const PERIODOS = {
  mes: 'Este mês', mes_passado: 'Mês passado', trimestre: 'Este trimestre', ano: 'Este ano',
  ano_passado: 'Ano passado', tudo: 'Tudo', livre: 'Escolher datas',
};
const INICIO_DO_JOGO = '2026-12-01';      // nada foi lançado antes disso ("Tudo" começa aqui)
const MESES_DA_MEDIA = 3;                 // a receita prevista é a média dos últimos 3 meses completos
const balanco = { periodo: 'ano', de: '', ate: '' };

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

const dataISO = d => d.toISOString().slice(0, 10);
const mesDe = iso => iso.slice(0, 7);
const trimestreDe = iso => `${iso.slice(0, 4)} · T${Math.floor((+iso.slice(5, 7) - 1) / 3) + 1}`;

/** Datas (de, ate) do período escolhido, no horário de Brasília. */
function datasDoPeriodo(hoje) {
  const [a, m] = hoje.split('-').map(Number);
  const dia = (ano, mes, d) => dataISO(new Date(Date.UTC(ano, mes - 1, d)));
  switch (balanco.periodo) {
    case 'mes': return [dia(a, m, 1), hoje];
    case 'mes_passado': return [dia(a, m - 1, 1), dia(a, m, 0)];
    case 'trimestre': return [dia(a, Math.floor((m - 1) / 3) * 3 + 1, 1), hoje];
    case 'ano_passado': return [`${a - 1}-01-01`, `${a - 1}-12-31`];
    case 'tudo': return [INICIO_DO_JOGO, hoje];
    case 'livre': return [balanco.de || dia(a, m, 1), balanco.ate || hoje];
    default: return [`${a}-01-01`, hoje];
  }
}

/** Lançamentos do extrato num formato só: entradas (+) e saídas (−), com categoria. */
function movimentos(extrato, fora) {
  const lista = [
    ...extrato.apoios.map(x => ({ dia: x.dia, valor: Number(x.valor), entrada: true, origem: 'apoios' })),
    ...extrato.financas.map(f => ({
      id: f.id, dia: f.dia, valor: Number(f.valor), entrada: f.tipo === 'anuncios', origem: f.tipo,
      descricao: f.descricao, categoria: f.categoria || 'outros',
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
      <ul>${itens.map(x => `<li class="${x.conta ? '' : 'fora'}"><label class="chk"><input type="checkbox" data-bal-id="${x.id}"${fora.ids.has(x.id) ? '' : ' checked'}${catFora ? ' disabled' : ''}>
        ${dataBR(x.dia)} · ${esc(x.descricao || '')}</label><span>${reais(x.valor)}</span></li>`).join('')}</ul></details>`;
  }).join('');
}

/** Renovações das contas a pagar de amanhã até `fim` (mensais em cada mês; anuais e de uma vez quando vencem). */
function gastosPrevistos(contas, hoje, fim, fora) {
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
    } else if (c.renova > hoje && c.renova <= fim) itens.push({ nome: c.nome, data: c.renova, valor: Number(c.valor) });
  }
  return itens.sort((x, y) => (x.data < y.data ? -1 : 1));
}

/** Média de receita (apoios + anúncios) nos últimos meses completos. */
function receitaMedia(meses) {
  const completos = meses.slice(0, -1).slice(-MESES_DA_MEDIA).filter(m => m.apoios || m.anuncios_lancado);
  return completos.length ? completos.reduce((t, m) => t + m.apoios + m.anuncios, 0) / completos.length : null;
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
function previsaoHtml(anoLista, contas, meses, hoje, fora) {
  const media = receitaMedia(meses);
  const linhas = finsDePeriodo(hoje).map(p => {
    const ateHoje = somar(anoLista.filter(x => x.dia >= p.de && x.dia <= hoje)), atual = ateHoje.entradas - ateHoje.saidas;
    const gastos = gastosPrevistos(contas, hoje, p.fim, fora).reduce((t, g) => t + g.valor, 0);
    const receita = media === null ? null : media * mesesAte(hoje, p.fim), final = atual + (receita || 0) - gastos;
    return `<tr><td><b>${p.nome}</b> <small>(${dataBR(p.fim)})</small></td><td class="${atual < 0 ? 'neg' : 'pos'}">${reais(atual)}</td>
      <td>${receita === null ? '—' : `+${reais(receita)}`}</td><td>${gastos ? `−${reais(gastos)}` : reais(0)}</td>
      <td class="${final < 0 ? 'neg' : 'pos'}"><b>${reais(final)}</b></td></tr>`;
  }).join('');
  const doAno = gastosPrevistos(contas, hoje, `${hoje.slice(0, 4)}-12-31`, fora);
  return `<div class="scroll"><table class="log balanco"><thead><tr><th>Até</th><th>Resultado até hoje</th><th>Receita prevista</th><th>Contas a vencer</th><th>Previsão</th></tr></thead>
      <tbody>${linhas}</tbody></table></div>
    ${media === null ? `<p class="note">A receita prevista aparece quando houver ${MESES_DA_MEDIA} meses de histórico; até lá, a previsão conta só os gastos.</p>`
      : `<p class="note">Receita prevista: média de ${reais(media)} por mês nos últimos meses completos.</p>`}
    ${doAno.length ? `<details><summary>Contas que vencem até 31/12 (${reais(doAno.reduce((t, g) => t + g.valor, 0))})</summary><div class="scroll"><table class="log"><thead><tr><th>Vence</th><th>Conta</th><th>Valor</th></tr></thead><tbody>
      ${doAno.map(g => `<tr><td>${dataBR(g.data)}</td><td>${esc(g.nome)}</td><td>${reais(g.valor)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
    <p class="note">Gastos previstos: as contas a pagar (mensais em cada mês, anuais e de uma vez quando vencem). Receita: estimativa; um apoio grande ou um mês bom de anúncios mudam bastante. Categorias desmarcadas ficam fora daqui também.</p>`;
}

secao({
  id: 'balanco', grupo: 'Geral', nome: 'Balanço', icone: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  ver: dono,
  async carregar() {
    const hoje = hojeBR(), [de, ate] = datasDoPeriodo(hoje), inicioAno = `${hoje.slice(0, 4)}-01-01`;
    const [{ data: ex, error }, { data: ano, error: e2 }, { data: cf, error: e3 }, { data: f, error: e4 }] = await Promise.all([
      chamar('admin_extrato', { de, ate }), chamar('admin_extrato', { de: inicioAno, ate: hoje }),
      chamar('admin_contas_fixas'), chamar('admin_financas')]);
    if (error || e2 || e3 || e4 || !ex || ex.erro || !ano || ano.erro || !cf || cf.erro || !f || f.erro) return falhou('o balanço', error || e2 || e3 || e4);
    const fora = foraDoBalanco(), lista = movimentos(ex, fora), s = somar(lista), resultado = s.entradas - s.saidas;
    const apoios = lista.filter(x => x.origem === 'apoios'), anuncios = lista.filter(x => x.origem === 'anuncios');
    const somaDe = l => l.reduce((t, x) => t + x.valor, 0);
    const meses = (ate.slice(0, 4) - de.slice(0, 4)) * 12 + (+ate.slice(5, 7) - +de.slice(5, 7)) + 1;
    mostrar(`${cabecalho('Balanço', 'Quanto entrou e saiu, por período e por categoria. Desmarque um gasto para ver como ficaria sem ele (não apaga nada; fica guardado neste navegador).')}
      <div class="row periodos">${Object.entries(PERIODOS).map(([k, n]) => `<button class="btn sm${balanco.periodo === k ? ' pri' : ''}" data-bal-periodo="${k}">${n}</button>`).join('')}</div>
      ${balanco.periodo === 'livre' ? `<div class="row"><label class="fld inline">De <input type="date" value="${esc(de)}" data-bal-de></label>
        <label class="fld inline">até <input type="date" value="${esc(ate)}" data-bal-ate></label><button class="btn sm" data-bal-aplicar>Ver</button></div>` : ''}
      <p class="note">${dataBR(de)} a ${dataBR(ate)}</p>
      ${bloco('Resultado', `<div class="kpis">
          <div class="kpi"><b>${reais(s.entradas)}</b><span>entradas</span></div>
          <div class="kpi"><b>${reais(s.saidas)}</b><span>saídas${s.fora ? ` (sem ${reais(s.fora)} desmarcados)` : ''}</span></div>
          <div class="kpi${resultado < 0 ? ' alerta' : ''}"><b>${reais(resultado)}</b><span>${resultado < 0 ? 'prejuízo' : 'lucro'}${s.fora ? ' sem os desmarcados' : ''}</span></div>
          ${s.fora ? `<div class="kpi${resultado - s.fora < 0 ? ' alerta' : ''}"><b>${reais(resultado - s.fora)}</b><span>com todos os gastos</span></div>` : ''}
        </div>`)}
      ${bloco('Entradas', `<div class="kpis">
          <div class="kpi"><b>${reais(somaDe(apoios))}</b><span>apoios · ${plural(apoios.length, 'apoio', 'apoios')}</span></div>
          <div class="kpi"><b>${reais(somaDe(anuncios))}</b><span>anúncios (AdSense) · ${plural(anuncios.length, 'mês lançado', 'meses lançados')}</span></div>
        </div>`)}
      ${bloco('Saídas por categoria', `${categoriasHtml(lista, fora)}
        ${fora.ids.size || fora.cats.size ? '<button class="btn sm" data-bal-todos>Marcar todos de novo</button>' : ''}`)}
      ${bloco('Evolução', `${tabelaPor(lista, mesDe, nomeMes, 'Por mês')}
        ${meses > 3 ? tabelaPor(lista, trimestreDe, k => k, 'Por trimestre') : ''}
        ${meses > 12 ? tabelaPor(lista, iso => iso.slice(0, 4), k => k, 'Por ano') : ''}
        ${lista.length ? '' : '<p class="note">Nada lançado neste período.</p>'}`)}
      ${bloco('Previsão', previsaoHtml(movimentos(ano, fora), cf.contas, f.meses || [], hoje, fora))}`);
  },
  mudar(e) {
    const x = e.target, fora = foraDoBalanco();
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
    if (b.dataset.balPeriodo) {
      balanco.periodo = b.dataset.balPeriodo;
      return this.carregar();
    }
    if ('balAplicar' in b.dataset) {
      balanco.de = $('[data-bal-de]').value;
      balanco.ate = $('[data-bal-ate]').value;
      if (!balanco.de || !balanco.ate || balanco.ate < balanco.de) return alert('Escolha as duas datas, a primeira antes da segunda.');
      return this.carregar();
    }
    if ('balTodos' in b.dataset) {
      guardarFora({ ids: new Set(), cats: new Set() });
      return this.carregar();
    }
  },
});
