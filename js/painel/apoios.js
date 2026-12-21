/* PAINEL · Apoios e finanças (só o dono; nenhum cargo da equipe vê): registrar o Pix de quem
   apoiou (pelo ID do comentário), preço de "sem anúncios para sempre" e promoção, o que o AdSense
   pagou em cada mês, custos, lucro, meta, previsão e o efeito das promoções. */

const reais = v => `${Number(v) < 0 ? '−' : ''}R$ ${Math.abs(Number(v || 0)).toFixed(2).replace('.', ',')}`;
const ORIGENS = { pix: 'Pix', site: 'Site', playstore: 'Play Store' };
const ERROS_APOIO = {
  valor: 'Valor inválido.',
  preco: 'O preço precisa ficar entre R$ 1 e R$ 1.000.',
  promo: 'Promoção: precisa ser mais barata que o preço normal, com as duas datas, e durar no máximo 60 dias.',
  descricao: 'Escreva o que é o custo (por exemplo, "Domínio").',
};
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nomeMes = ym => `${MESES[+ym.slice(5, 7) - 1]}/${ym.slice(2, 4)}`;
const pctDe = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');
const desconto = (promo, preco) => Math.round((1 - promo / preco) * 100);
const MESES_PARA_PREVER = 3;
const hojeBR = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

/** Previsão do próximo mês: faixa dos últimos 3 meses completos com receita (null se ainda não há dados). */
function previsao(meses) {
  const completos = meses.slice(0, -1).filter(m => m.apoios + m.anuncios > 0).slice(-MESES_PARA_PREVER);
  if (completos.length < MESES_PARA_PREVER) return null;
  const receitas = completos.map(m => m.apoios + m.anuncios);
  return { min: Math.min(...receitas), max: Math.max(...receitas), media: receitas.reduce((a, b) => a + b, 0) / receitas.length };
}

/**
 * Promoção, enquanto digita: pela porcentagem calcula o preço, pelo preço calcula a porcentagem,
 * e mostra o desconto (o que aparece no jogo é a porcentagem arredondada).
 */
function atualizarDesconto(e) {
  const box = e.target.closest('#precoApoio');
  if (!box) return;
  const campoPreco = box.querySelector('[data-promo]'), campoPct = box.querySelector('[data-promo-pct]');
  const preco = numero(box.querySelector('[data-preco]').value);
  if (e.target === campoPct) {
    const pct = numero(campoPct.value);
    campoPreco.value = pct > 0 && pct < 100 && preco > 0 ? (Math.round(preco * (100 - pct)) / 100).toFixed(2).replace('.', ',') : '';
  } else if (e.target === campoPreco || e.target.matches('[data-preco]')) {
    const promo = numero(campoPreco.value);
    campoPct.value = promo > 0 && preco > promo ? desconto(promo, preco) : '';
  }
  const promo = numero(campoPreco.value);
  $('#descontoPromo').textContent = promo > 0 && preco > promo ? `−${desconto(promo, preco)}% · ${reais(promo)}` : promo ? 'mais caro que o preço normal' : '';
}
// em tempo real, a cada tecla (o painel só avisa as seções no "change")
document.addEventListener('input', atualizarDesconto);

const RECORRENCIAS = { mensal: 'Mensal', anual: 'Anual', unico: 'Uma vez' };
/** Categorias de gasto (as mesmas do servidor: privado.financas.categoria e contas_fixas.categoria). */
const CATEGORIAS_CUSTO = {
  dominio: 'Domínio', servidor: 'Servidores e hospedagem', loja: 'Lojas de apps', divulgacao: 'Divulgação',
  ferramentas: 'Ferramentas', impostos: 'Impostos e taxas', outros: 'Outros',
};
const opcoesCategoria = atual => Object.entries(CATEGORIAS_CUSTO)
  .map(([v, n]) => `<option value="${v}"${v === (atual || 'outros') ? ' selected' : ''}>${n}</option>`).join('');
const DIAS_AVISO_CONTA = 7;              // a conta aparece em destaque (e na Visão geral) a partir de 7 dias antes
let contaEditando = null;                // conta a pagar aberta no formulário para editar
const dataBR = d => d.split('-').reverse().join('/');
const diasAte = (data, hoje) => Math.round((new Date(data) - new Date(hoje)) / 864e5);

/** "renova em 3 dias", "renova hoje", "venceu há 2 dias" (para a Visão geral e a tabela). */
function quandoRenova(dias, unico) {
  if (dias < 0) return `venceu há ${plural(-dias, 'dia', 'dias')}`;
  const verbo = unico ? 'vence' : 'renova';
  return dias === 0 ? `${verbo} hoje` : dias === 1 ? `${verbo} amanhã` : `${verbo} em ${dias} dias`;
}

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
    const vencida = c.recorrencia === 'unico' && dias !== null && dias < -3;
    return `<tr class="${perto && !vencida ? 'perto' : ''}${vencida ? ' feito' : ''}"><td>${esc(c.nome)} <small class="note">· ${esc(CATEGORIAS_CUSTO[c.categoria] || 'Outros')}</small>${c.comentario ? `<br><small class="note">${esc(c.comentario)}</small>` : ''}</td>
      <td>${RECORRENCIAS[c.recorrencia]}</td><td>${reais(c.valor)}</td>
      <td>${c.recorrencia === 'anual' ? `${reais(c.valor / 12)}/mês` : c.recorrencia === 'mensal' ? `${reais(c.valor)}/mês` : '—'}</td>
      <td>${c.renova ? `${dataBR(c.renova)}${perto ? ` <b>· ${quandoRenova(dias, c.recorrencia === 'unico')}</b>` : ''}` : '—'}</td>
      <td class="acoes"><button class="btn sm" data-conta-pagou="${c.id}" title="Lançar como custo pago hoje">Paguei</button><button class="btn sm" data-conta-editar="${c.id}" title="Editar">✎</button><button class="btn sm" data-conta-apagar="${c.id}" title="Apagar">×</button></td></tr>`;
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
      <select data-conta-tipo aria-label="De quanto em quanto tempo">${Object.entries(RECORRENCIAS).map(([v, n]) => `<option value="${v}"${e && e.recorrencia === v ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <select data-conta-cat aria-label="Categoria">${opcoesCategoria(e && e.categoria)}</select>
      <label class="fld inline">Renova em <input type="date" value="${e && e.vence ? esc(e.vence) : ''}" data-conta-vence></label></div>
    <div class="row"><input type="text" maxlength="200" placeholder="Comentário (opcional): plano, login, onde paga..." aria-label="Comentário" value="${e && e.comentario ? esc(e.comentario) : ''}" data-conta-obs>
      <button class="btn sm pri" data-conta-salvar>${e ? 'Salvar' : 'Adicionar'}</button>${e ? '<button class="btn sm" data-conta-cancelar>Cancelar</button>' : ''}</div>
    <p class="note">Mensal e anual: qualquer data de renovação serve, a próxima é calculada sozinha. Uma vez: o dia de pagar
      (depois de vencida, fica apagadinha na lista até você tirar, e sai do aviso 3 dias depois).
      A partir de ${DIAS_AVISO_CONTA} dias antes, a conta aparece em destaque aqui e em "Precisa de atenção" na Visão geral.
      "Paguei" lança o valor como custo de hoje (aparece no Balanço); as contas em si não descontam nada sozinhas.</p>`;
}

/** Gráfico mês a mês: apoios e anúncios empilhados; o custo aparece como uma marca. */
function graficoMeses(meses) {
  const max = Math.max(1, ...meses.map(m => Math.max(m.apoios + m.anuncios, m.custos)));
  return `<div class="chart fin" role="img" aria-label="Receita por mês">${meses.map(m => {
    const total = m.apoios + m.anuncios;
    return `<div class="col" title="${nomeMes(m.mes)}: apoios ${reais(m.apoios)}, anúncios ${reais(m.anuncios)}, custos ${reais(m.custos)}">
      <div class="bar" style="height:${(100 * total) / max}%"><i style="height:${total ? (100 * m.anuncios) / total : 0}%"></i></div>
      ${m.custos ? `<span class="cost" style="bottom:${(100 * m.custos) / max}%"></span>` : ''}<small>${nomeMes(m.mes)}</small></div>`;
  }).join('')}</div>
    <div class="legend"><span class="a">apoios</span><span>anúncios</span><span class="c">custos</span></div>`;
}

const numero = texto => Number(String(texto || '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));

secao({
  id: 'apoios', grupo: 'Geral', nome: 'Apoios', icone: '<path d="M12 21s-7-4.4-9.3-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z"/>',
  ver: dono,
  async carregar() {
    const [{ data: a, error }, { data: f, error: error2 }, { data: cf, error: error3 }] =
      await Promise.all([chamar('admin_apoios'), chamar('admin_financas'), chamar('admin_contas_fixas')]);
    if (error || error2 || error3 || !a || a.erro || !f || f.erro || !cf || cf.erro) return falhou('os apoios', error || error2 || error3);
    const c = a.config || {}, agora = a.agora || {}, meses = f.meses || [];
    const mes = meses[meses.length - 1] || { apoios: 0, anuncios: 0, custos: 0 };
    const receitaMes = mes.apoios + mes.anuncios, lucroMes = receitaMes - mes.custos;
    const total = meses.reduce((t, m) => ({ r: t.r + m.apoios + m.anuncios, c: t.c + m.custos }), { r: 0, c: 0 });
    const prev = previsao(meses);
    const promoNoAr = agora.promo ? ` · <b>promoção no ar: ${reais(agora.promo)} (−${desconto(agora.promo, agora.preco)}%)</b> até ${esc(String(agora.promo_ate).split('-').reverse().join('/'))}` : '';
    const meta = f.meta ? `<div class="meta"><div class="meta-bar"><i style="width:${Math.min(100, (100 * receitaMes) / f.meta)}%"></i></div>
        <span class="note">${reais(receitaMes)} de ${reais(f.meta)} (${pctDe(receitaMes, f.meta)})</span></div>` : '';
    const linhasMes = meses.slice().reverse().filter(m => m.apoios || m.anuncios || m.custos).map(m => `<tr><td>${nomeMes(m.mes)}</td>
      <td>${reais(m.apoios)}${m.apoiadores ? ` <small>(${m.apoiadores})</small>` : ''}</td><td>${m.anuncios_lancado ? reais(m.anuncios) : '<small>não lançado</small>'}</td>
      <td>${reais(m.custos)}</td><td><b>${reais(m.apoios + m.anuncios - m.custos)}</b></td></tr>`).join('');
    const promos = (f.promocoes || []).map(p => {
      const porDia = p.dias ? p.apoios / p.dias : 0;
      const efeito = p.antes_por_dia ? `${(porDia / p.antes_por_dia).toFixed(1).replace('.', ',')}×` : p.apoios ? 'sem apoios antes para comparar' : '—';
      return `<tr><td>${esc(p.de.split('-').reverse().join('/'))} a ${esc(p.ate.split('-').reverse().join('/'))}</td>
        <td>${reais(p.preco)} → ${reais(p.promo)} (−${desconto(p.promo, p.preco)}%)</td>
        <td>${p.apoios} (${porDia.toFixed(2).replace('.', ',')}/dia)</td><td>${String(p.antes_por_dia).replace('.', ',')}/dia</td><td>${efeito}</td></tr>`;
    }).join('');
    const lanc = (f.lancamentos || []).map(l => `<tr><td>${l.tipo === 'anuncios' ? nomeMes(l.dia.slice(0, 7)) : esc(l.dia.split('-').reverse().join('/'))}</td>
      <td>${l.tipo === 'anuncios' ? 'AdSense' : `${esc(l.descricao)} <small class="note">· ${esc(CATEGORIAS_CUSTO[l.categoria] || 'Outros')}</small>`}</td><td>${l.tipo === 'custo' ? '−' : ''}${reais(l.valor)}</td>
      <td><button class="btn sm" data-lanc-apagar="${l.id}" title="Apagar">×</button></td></tr>`).join('');
    const linhas = (a.ultimos || []).map(x => `<tr><td>${quando(x.quando)}</td><td>${esc(x.nome)} <small>#${esc(x.codigo)}</small></td>
      <td>${reais(x.valor)}</td><td>${esc(ORIGENS[x.origem] || x.origem)}</td><td>${x.sem_anuncios ? '✓ liberou' : '—'}</td></tr>`).join('');
    mostrar(`${cabecalho('Apoios e finanças', 'Só o dono vê esta área. Os valores são os que você registra aqui: apoios pelo ID, o que o AdSense pagou e os custos.')}
      ${bloco('Este mês', `<div class="kpis">
          <div class="kpi"><b>${reais(receitaMes)}</b><span>receita · ${reais(mes.apoios)} de apoios + ${mes.anuncios_lancado ? reais(mes.anuncios) + ' de anúncios' : 'anúncios ainda não lançados'}</span></div>
          <div class="kpi"><b>${reais(mes.custos)}</b><span>custos</span></div>
          <div class="kpi${lucroMes < 0 ? ' alerta' : ''}"><b>${reais(lucroMes)}</b><span>lucro</span></div>
        </div>${meta}
        <div class="row" id="metaMes"><label class="fld inline">Meta do mês (R$) <input type="text" inputmode="decimal" value="${f.meta ? esc(String(f.meta).replace('.', ',')) : ''}" placeholder="vazio = sem meta" data-meta></label>
          <button class="btn sm" data-meta-salvar>Salvar meta</button></div>`)}
      ${bloco('Contas a pagar', contasHtml(cf))}
      ${bloco('Previsão', prev ? `<p>Próximo mês: entre <b>${reais(prev.min)}</b> e <b>${reais(prev.max)}</b> de receita (média dos últimos ${MESES_PARA_PREVER} meses: ${reais(prev.media)}).</p>
          <p class="note">É uma estimativa pelos meses anteriores: um apoio grande ou uma promoção mudam bastante.</p>`
        : `<p class="note">A previsão aparece quando houver ${MESES_PARA_PREVER} meses completos com receita (apoios ou anúncios lançados).</p>`)}
      ${bloco('Mês a mês (últimos 12)', `${graficoMeses(meses)}
        ${linhasMes ? `<div class="scroll"><table class="log"><thead><tr><th>Mês</th><th>Apoios <small>(pessoas)</small></th><th>Anúncios</th><th>Custos</th><th>Lucro</th></tr></thead><tbody>${linhasMes}</tbody></table></div>` : ''}
        <p class="note">Em 12 meses: ${reais(total.r)} de receita, ${reais(total.c)} de custos, <b>${reais(total.r - total.c)}</b> de lucro.</p>`)}
      ${bloco('Apoiadores', `<div class="kpis">
          <div class="kpi"><b>${f.ticket_medio ? reais(f.ticket_medio) : '—'}</b><span>apoio médio · ${plural(a.quantos, 'apoio', 'apoios')} no total</span></div>
          <div class="kpi"><b>${pctDe(f.apoios_sem_anuncios, f.apoios_sem_anuncios + f.apoios_livres)}</b><span>escolheram "sem anúncios" (o resto foi valor livre)</span></div>
          <div class="kpi"><b>${pctDe(f.apoiadores, f.contas)}</b><span>das contas já apoiaram (${f.apoiadores} de ${f.contas})</span></div>
          <div class="kpi"><b>${pctDe(f.apoiadores_ativos_30d, f.contas_ativas_30d)}</b><span>dos ativos no último mês são apoiadores</span></div>
        </div>`)}
      ${bloco('Registrar um apoio', `<p class="note">Quando cair um Pix com o ID no comentário: cole o ID e o valor. A pessoa ganha a insígnia de Apoiador
          e, com pelo menos ${reais(agora.vale)}, fica sem anúncios para sempre. Ela recebe um aviso de agradecimento no jogo.</p>
        <div class="row" id="novoApoio"><input type="text" placeholder="ID, ex.: #7K3Q9P" aria-label="ID do jogador" autocomplete="off" data-apoio-id>
          <input type="text" inputmode="decimal" placeholder="Valor, ex.: 19,99" aria-label="Valor recebido" data-apoio-valor>
          <button class="btn sm pri" data-apoio-registrar>Registrar</button></div>
        <p class="note" id="apoioFeito"></p>`)}
      ${bloco('Anúncios e custos', `<div class="row" id="lancAnuncios"><label class="fld inline">AdSense pagou em <input type="month" value="${hojeBR().slice(0, 7)}" data-lanc-mes></label>
          <input type="text" inputmode="decimal" placeholder="Valor, ex.: 35,40" aria-label="Valor pago pelo AdSense" data-lanc-valor>
          <button class="btn sm" data-lanc-anuncios>Lançar</button></div>
        <div class="row" id="lancCusto"><label class="fld inline">Custo em <input type="date" value="${hojeBR()}" data-custo-dia></label>
          <input type="text" maxlength="80" placeholder="O quê, ex.: Domínio" aria-label="Descrição do custo" data-custo-desc>
          <select data-custo-cat aria-label="Categoria do custo">${opcoesCategoria()}</select>
          <input type="text" inputmode="decimal" placeholder="Valor" aria-label="Valor do custo" data-custo-valor>
          <button class="btn sm" data-lanc-custo>Lançar</button></div>
        <p class="note">AdSense: uma vez por mês, o valor que caiu na conta (lançar de novo o mesmo mês substitui). Custos: domínio, conta da Play Store, o que aparecer.</p>
        ${lanc ? `<div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>O quê</th><th>Valor</th><th></th></tr></thead><tbody>${lanc}</tbody></table></div>` : ''}`)}
      ${bloco('Preço de "sem anúncios"', `<p class="note">Agora: ${reais(agora.preco)}${promoNoAr}.</p>
        <div class="row" id="precoApoio">
          <label class="fld inline">Preço normal <input type="text" inputmode="decimal" value="${esc(String(c.preco || 19.99).replace('.', ','))}" data-preco></label>
          <label class="fld inline">Desconto (%) <input type="text" inputmode="decimal" placeholder="ex.: 25" value="${c.promo ? desconto(c.promo, c.preco) : ''}" data-promo-pct></label>
          <label class="fld inline">ou preço na promoção (R$) <input type="text" inputmode="decimal" placeholder="vazio = sem promoção" value="${c.promo ? esc(String(c.promo).replace('.', ',')) : ''}" data-promo></label>
          <span class="note" id="descontoPromo">${c.promo ? `−${desconto(c.promo, c.preco)}%` : ''}</span>
          <label class="fld inline">de <input type="date" value="${esc(c.promo_de || '')}" data-promo-de></label>
          <label class="fld inline">até <input type="date" value="${esc(c.promo_ate || '')}" data-promo-ate></label>
          <button class="btn sm" data-preco-salvar>Salvar</button></div>
        <p class="note">Sugestão combinada: promoções de 25% (R$ 14,99) poucas vezes por ano; 50% (R$ 9,99) no máximo uma vez; nunca abaixo de R$ 9,99.
          A promoção aparece sozinha na janela de apoio entre as datas (horário de Brasília).</p>
        ${promos ? `<h3>Efeito das promoções</h3><div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>Preço</th><th>Apoios na promoção</th><th>Antes <small>(30 dias)</small></th><th>Efeito</th></tr></thead><tbody>${promos}</tbody></table></div>` : ''}`)}
      ${bloco('Últimos apoios', linhas ? `<div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>Quem</th><th>Valor</th><th>Por onde</th><th>Sem anúncios</th></tr></thead>
        <tbody>${linhas}</tbody></table></div>` : '<p class="note">Nenhum apoio registrado ainda.</p>')}`);
  },
  enter(e) { if (e.target.closest('#novoApoio')) this.registrar(); },
  mudar(e) { atualizarDesconto(e); },
  async registrar() {
    const box = $('#novoApoio'), codigo = box.querySelector('[data-apoio-id]').value.trim();
    const valor = numero(box.querySelector('[data-apoio-valor]').value);
    if (!codigo || !(valor > 0)) return alert('Escreva o ID e o valor recebido.');
    if (!confirm(`Registrar ${reais(valor)} de ${codigo}?`)) return;
    const { data: r } = await chamar('admin_apoio_registrar', { codigo, valor });
    if (!r || r.erro) return avisarErro(r, ERROS_APOIO);
    await this.carregar();
    $('#apoioFeito').textContent = `Pronto: ${r.nome} (#${r.codigo}) ganhou a insígnia de Apoiador${r.liberou_agora ? ' e ficou sem anúncios' : r.sem_anuncios ? ' (já estava sem anúncios)' : ''}.`;
  },
  /** Chama o servidor e, dando certo, recarrega a aba. */
  async salvar(funcao, args) {
    const { data: r } = await chamar(funcao, args);
    if (!r || r.erro) return avisarErro(r, ERROS_APOIO);
    this.carregar();
  },
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset, campo = sel => $(sel).value.trim();
    if ('apoioRegistrar' in d) return this.registrar();
    if ('metaSalvar' in d) return this.salvar('admin_apoio_meta', { meta: numero(campo('[data-meta]')) || 0 });
    if ('lancAnuncios' in d) {
      const valor = numero(campo('[data-lanc-valor]'));
      if (!campo('[data-lanc-mes]') || !(valor > 0)) return alert('Escolha o mês e escreva o valor.');
      return this.salvar('admin_financas_salvar', { tipo: 'anuncios', dia: campo('[data-lanc-mes]') + '-01', valor });
    }
    if ('lancCusto' in d) {
      const valor = numero(campo('[data-custo-valor]'));
      if (!campo('[data-custo-dia]') || !campo('[data-custo-desc]') || !(valor > 0)) return alert('Escreva a data, o que é e o valor.');
      return this.salvar('admin_financas_salvar', { tipo: 'custo', dia: campo('[data-custo-dia]'), valor, descricao: campo('[data-custo-desc]'),
        categoria: $('[data-custo-cat]').value });
    }
    if (d.contaPagou) {
      const { data: cf } = await chamar('admin_contas_fixas');
      const c = cf && cf.contas && cf.contas.find(x => x.id === +d.contaPagou);
      if (!c || !confirm(`Lançar ${reais(c.valor)} de "${c.nome}" como custo pago hoje?`)) return;
      return this.salvar('admin_financas_salvar', { tipo: 'custo', dia: hojeBR(), valor: c.valor, descricao: c.nome.slice(0, 80), categoria: c.categoria || 'outros' });
    }
    if ('contaSalvar' in d) {
      const valor = numero(campo('[data-conta-valor]'));
      if (campo('[data-conta-nome]').length < 2 || !(valor > 0)) return alert('Escreva o nome da conta e o valor.');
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
      if (!confirm('Tirar esta conta da lista?')) return;
      return this.salvar('admin_conta_fixa_apagar', { id: +d.contaApagar });
    }
    if (d.lancApagar) {
      if (!confirm('Apagar este lançamento?')) return;
      return this.salvar('admin_financas_apagar', { id: +d.lancApagar });
    }
    if ('precoSalvar' in d) {
      const promo = campo('#precoApoio [data-promo]') ? numero(campo('#precoApoio [data-promo]')) : null;
      return this.salvar('admin_apoio_preco', {
        preco: numero(campo('#precoApoio [data-preco]')), promo,
        promo_de: promo ? campo('#precoApoio [data-promo-de]') || null : null, promo_ate: promo ? campo('#precoApoio [data-promo-ate]') || null : null,
      });
    }
  },
});
