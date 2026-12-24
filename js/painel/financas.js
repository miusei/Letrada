/* PAINEL · Finanças (só o dono; nenhum cargo da equipe vê).
   Este arquivo tem o que as seções de Finanças usam em comum (dinheiro, datas, categorias,
   períodos) e a seção Resumo. As outras seções:
     lancamentos.js  tudo o que entrou e saiu, lançar, corrigir, apagar e baixar planilha
     contas.js       contas a pagar (mensais, anuais, de uma vez), "Paguei" e cobertura
     balanco.js      resultado por período e categoria, diluir anuais, previsão
     apoios.js       registrar Pix de apoio, apoiadores, preço de "sem anúncios" e promoções
   De onde vem cada número:
     entradas: apoios (privado.apoios), AdSense (financas 'anuncios', um por mês) e outras
               receitas (financas 'receita');
     saídas:   custos lançados (financas 'custo'), com categoria e frequência.
   Contas a pagar NÃO entram no resultado sozinhas: só quando lançadas (botão "Paguei").
   Meses são os do calendário (horário de Brasília); não há "fechamento" manual. */

const reais = v => `${Number(v) < 0 ? '−' : ''}R$ ${Math.abs(Number(v || 0)).toFixed(2).replace('.', ',')}`;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nomeMes = ym => `${MESES[+ym.slice(5, 7) - 1]}/${ym.slice(2, 4)}`;
const pctDe = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
const desconto = (promo, preco) => Math.round((1 - promo / preco) * 100);
const hojeBR = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const dataBR = d => d.split('-').reverse().join('/');
const dataISO = d => d.toISOString().slice(0, 10);
const diasAte = (data, hoje) => Math.round((new Date(data) - new Date(hoje)) / 864e5);
/** "1.234,56", "1234,56" ou "1234.56" viram número. */
const numero = texto => Number(String(texto || '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));

const ERROS_FIN = {
  valor: 'Valor inválido.',
  preco: 'O preço precisa ficar entre R$ 1 e R$ 1.000.',
  promo: 'Promoção: precisa ser mais barata que o preço normal, com as duas datas, e durar no máximo 60 dias.',
  descricao: 'Escreva o que é (por exemplo, "Domínio").',
  mes_ja_lancado: 'Esse mês já tem o AdSense lançado: corrija o lançamento dele em vez de criar outro.',
  dados: 'Algum campo está com um valor que não vale.',
  nao_existe: 'Esse lançamento não existe mais (recarregue a página).',
};

/** Categorias de gasto (as mesmas do servidor: CHECK em privado.financas e privado.contas_fixas). */
const CATEGORIAS_CUSTO = {
  dominio: 'Domínio', servidor: 'Servidores e hospedagem', loja: 'Lojas de apps', divulgacao: 'Divulgação',
  ferramentas: 'Ferramentas', impostos: 'Impostos e taxas', outros: 'Outros',
};
/** Frequência de um gasto (lançamento ou conta a pagar). Só "anual" é diluído no Balanço. */
const FREQUENCIAS = { unico: 'Uma vez', mensal: 'Mensal', anual: 'Anual' };
const TIPOS_LANC = { custo: 'Custo', anuncios: 'AdSense', receita: 'Outra receita', apoio: 'Apoio' };

const opcoes = (mapa, atual) => Object.entries(mapa).map(([v, n]) => `<option value="${v}"${v === atual ? ' selected' : ''}>${n}</option>`).join('');
const opcoesCategoria = atual => opcoes(CATEGORIAS_CUSTO, atual || 'outros');
const opcoesFrequencia = atual => opcoes(FREQUENCIAS, atual || 'unico');

/** "renova em 3 dias", "renova hoje", "venceu há 2 dias". */
function quandoRenova(dias, unico) {
  if (dias < 0) return `venceu há ${plural(-dias, 'dia', 'dias')}`;
  const verbo = unico ? 'vence' : 'renova';
  return dias === 0 ? `${verbo} hoje` : dias === 1 ? `${verbo} amanhã` : `${verbo} em ${dias} dias`;
}

/** Receita de um mês de admin_financas (apoios + AdSense + outras receitas). */
const receitaDe = m => m.apoios + m.anuncios + (m.outras || 0);

/* ---------- Períodos (Balanço e Lançamentos) ---------- */

const PERIODOS = {
  mes: 'Este mês', mes_passado: 'Mês passado', trimestre: 'Este trimestre', ano: 'Este ano',
  ano_passado: 'Ano passado', tudo: 'Tudo', livre: 'Escolher datas',
};
const INICIO_DO_JOGO = '2026-12-01';      // nada foi lançado antes disso ("Tudo" começa aqui)

/** Datas (de, ate) de um período ({ periodo, de, ate }), no horário de Brasília. */
function datasDoPeriodo(estado, hoje) {
  const [a, m] = hoje.split('-').map(Number);
  const dia = (ano, mes, d) => dataISO(new Date(Date.UTC(ano, mes - 1, d)));
  switch (estado.periodo) {
    case 'mes': return [dia(a, m, 1), hoje];
    case 'mes_passado': return [dia(a, m - 1, 1), dia(a, m, 0)];
    case 'trimestre': return [dia(a, Math.floor((m - 1) / 3) * 3 + 1, 1), hoje];
    case 'ano_passado': return [`${a - 1}-01-01`, `${a - 1}-12-31`];
    case 'tudo': return [INICIO_DO_JOGO, hoje];
    case 'livre': return [estado.de || dia(a, m, 1), estado.ate || hoje];
    default: return [`${a}-01-01`, hoje];
  }
}

/** Botões de período e, em "Escolher datas", os dois campos. */
const periodoHtml = (estado, de, ate) => `<div class="row periodos">${Object.entries(PERIODOS)
  .map(([k, n]) => `<button class="btn sm${estado.periodo === k ? ' pri' : ''}" data-periodo="${k}">${n}</button>`).join('')}</div>
  ${estado.periodo === 'livre' ? `<div class="row"><label class="fld inline">De <input type="date" value="${esc(de)}" data-periodo-de></label>
    <label class="fld inline">até <input type="date" value="${esc(ate)}" data-periodo-ate></label><button class="btn sm" data-periodo-aplicar>Ver</button></div>` : ''}`;

/** Trata os botões de período; devolve true se mudou (a seção recarrega). */
function trocarPeriodo(estado, b) {
  if (b.dataset.periodo) {
    estado.periodo = b.dataset.periodo;
    return true;
  }
  if ('periodoAplicar' in b.dataset) {
    const de = $('[data-periodo-de]').value, ate = $('[data-periodo-ate]').value;
    if (!de || !ate || ate < de) {
      erroNoCampo(!de ? '[data-periodo-de]' : '[data-periodo-ate]', 'Escolha as duas datas, a primeira antes da segunda.');
      return false;
    }
    Object.assign(estado, { de, ate });
    return true;
  }
  return false;
}

/* ---------- Resumo ---------- */

/** Gráfico mês a mês: receita empilhada (apoios embaixo, AdSense e outras em cima); o custo é uma marca. */
function graficoMeses(meses) {
  const max = Math.max(1, ...meses.map(m => Math.max(receitaDe(m), m.custos)));
  return `<div class="chart fin" role="img" aria-label="Receita por mês">${meses.map(m => {
    const total = receitaDe(m);
    return `<div class="col" title="${nomeMes(m.mes)}: apoios ${reais(m.apoios)}, anúncios ${reais(m.anuncios)}, outras ${reais(m.outras || 0)}, custos ${reais(m.custos)}">
      <div class="bar" style="height:${(100 * total) / max}%"><i style="height:${total ? (100 * (m.anuncios + (m.outras || 0))) / total : 0}%"></i></div>
      ${m.custos ? `<span class="cost" style="bottom:${(100 * m.custos) / max}%"></span>` : ''}<small>${nomeMes(m.mes)}</small></div>`;
  }).join('')}</div>
    <div class="legend"><span class="a">apoios</span><span>anúncios e outras</span><span class="c">custos</span></div>`;
}

/** Faixa do próximo mês pelos últimos 3 meses completos com receita (null se ainda não há). */
const MESES_PARA_PREVER = 3;
function previsao(meses) {
  const completos = meses.slice(0, -1).filter(m => receitaDe(m) > 0).slice(-MESES_PARA_PREVER);
  if (completos.length < MESES_PARA_PREVER) return null;
  const receitas = completos.map(receitaDe);
  return { min: Math.min(...receitas), max: Math.max(...receitas), media: receitas.reduce((a, b) => a + b, 0) / receitas.length };
}

secao({
  id: 'financas', grupo: 'Finanças', nome: 'Resumo', icone: '<path d="M3 3v18h18"/><path d="M7 14l4-4 3 3 5-6"/>',
  ver: dono,
  async carregar() {
    const [{ data: f, error }, { data: cf, error: e2 }] = await Promise.all([chamar('admin_financas'), chamar('admin_contas_fixas')]);
    if (error || e2 || !f || f.erro || !cf || cf.erro) return falhou('as finanças', error || e2);
    const meses = f.meses || [], mes = meses[meses.length - 1] || { apoios: 0, anuncios: 0, outras: 0, custos: 0 };
    const receitaMes = receitaDe(mes), resultadoMes = receitaMes - mes.custos;
    const ano = meses.filter(m => m.mes.slice(0, 4) === mes.mes.slice(0, 4));
    const resultadoAno = ano.reduce((t, m) => t + receitaDe(m) - m.custos, 0);
    const prev = previsao(meses);
    const atencao = (cf.contas || []).filter(c => c.lancar || (c.renova && diasAte(c.renova, cf.hoje) <= 7 && diasAte(c.renova, cf.hoje) >= 0 && !(c.pago && c.pago >= c.renova)));
    const meta = f.meta ? `<div class="meta"><div class="meta-bar"><i style="width:${Math.min(100, (100 * receitaMes) / f.meta)}%"></i></div>
        <span class="note">${reais(receitaMes)} de ${reais(f.meta)} (${pctDe(receitaMes, f.meta)})${receitaMes < f.meta ? ` · faltam ${reais(f.meta - receitaMes)}` : ' · ✓ batida'}</span></div>` : '';
    const linhasMes = meses.slice().reverse().filter(m => receitaDe(m) || m.custos).map(m => `<tr><td>${nomeMes(m.mes)}</td>
      <td>${reais(m.apoios)}${m.apoiadores ? ` <small>(${m.apoiadores})</small>` : ''}</td><td>${m.anuncios_lancado ? reais(m.anuncios) : '<small>não lançado</small>'}</td>
      <td>${reais(m.outras || 0)}</td><td>${reais(m.custos)}</td><td class="${receitaDe(m) - m.custos < 0 ? 'neg' : ''}"><b>${reais(receitaDe(m) - m.custos)}</b></td></tr>`).join('');
    mostrar(`${cabecalho('Finanças · Resumo', 'Como o jogo está indo em dinheiro. Só o dono vê. Os números são os que você lança: apoios, AdSense, outras receitas e custos.')}
      ${atencao.length ? bloco('Precisa de atenção', `<ul class="todo">${atencao.map(c => `<li><button data-ir="contas">${esc(c.nome)}: ${c.lancar
        ? `venceu em ${dataBR(c.lancar)} e falta lançar como pago` : quandoRenova(diasAte(c.renova, cf.hoje), c.recorrencia === 'unico')} (${reais(c.valor)})${icone('<path d="M9 6l6 6-6 6"/>')}</button></li>`).join('')}</ul>`) : ''}
      ${bloco('Este mês', `<div class="kpis">
          <div class="kpi"><b>${reais(receitaMes)}</b><span>entradas · ${reais(mes.apoios)} de apoios, ${mes.anuncios_lancado ? reais(mes.anuncios) + ' de anúncios' : 'anúncios não lançados'}${mes.outras ? `, ${reais(mes.outras)} de outras` : ''}</span></div>
          <div class="kpi"><b>${reais(mes.custos)}</b><span>saídas</span></div>
          <div class="kpi${resultadoMes < 0 ? ' alerta' : ''}"><b>${reais(resultadoMes)}</b><span>${resultadoMes < 0 ? 'prejuízo' : 'lucro'} do mês</span></div>
        </div>${meta}
        <div class="row" id="metaMes"><label class="fld inline">Meta de entradas por mês (R$) <input type="text" inputmode="decimal" value="${f.meta ? esc(String(f.meta).replace('.', ',')) : ''}" placeholder="vazio = sem meta" data-meta></label>
          <button class="btn sm" data-meta-salvar>Salvar meta</button></div>
        <p class="note">A meta é de entradas do mês e não carrega o prejuízo de outros meses; para isso, veja "Este ano" abaixo.</p>`)}
      ${bloco(`Este ano (${mes.mes.slice(0, 4)})`, `<div class="kpis">
          <div class="kpi${resultadoAno < 0 ? ' alerta' : ''}"><b>${reais(resultadoAno)}</b><span>${resultadoAno < 0 ? 'prejuízo' : 'lucro'} no ano até agora</span></div>
          ${resultadoAno < 0 ? `<div class="kpi"><b>${reais(-resultadoAno)}</b><span>de entradas a mais para fechar o ano no zero</span></div>` : ''}
          <div class="kpi"><b>${prev ? `${reais(prev.min)} a ${reais(prev.max)}` : '—'}</b><span>${prev ? 'de entradas esperadas no próximo mês' : `previsão aparece com ${MESES_PARA_PREVER} meses de histórico`}</span></div>
        </div>
        <div class="row"><button class="btn sm" data-ir="balanco">Ver o Balanço completo</button><button class="btn sm" data-ir="lancamentos">Lançar ou corrigir</button><button class="btn sm" data-ir="contas">Contas a pagar</button></div>`)}
      ${bloco('Mês a mês (últimos 12)', `${graficoMeses(meses)}
        ${linhasMes ? `<div class="scroll"><table class="log"><thead><tr><th>Mês</th><th>Apoios <small>(pessoas)</small></th><th>AdSense</th><th>Outras</th><th>Custos</th><th>Resultado</th></tr></thead><tbody>${linhasMes}</tbody></table></div>` : '<p class="note">Nada lançado ainda.</p>'}`)}`);
  },
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if ('metaSalvar' in b.dataset) {
      const { data: r } = await chamar('admin_apoio_meta', { meta: numero($('[data-meta]').value) || 0 });
      if (!r || r.erro) return avisarErro(r, ERROS_FIN);
      return this.carregar();
    }
  },
});
