/* PAINEL · Finanças · Apoios (só o dono): registrar o Pix de quem apoiou (pelo ID do comentário),
   apoiadores, preço de "sem anúncios para sempre", promoções e o efeito delas. Os valores entram
   no Resumo e no Balanço como entradas. Funções comuns (dinheiro, datas): financas.js. */

const ORIGENS = { pix: 'Pix', site: 'Site', playstore: 'Play Store' };
const ERROS_APOIO = { ...ERROS_FIN, nao_encontrado: 'Nenhum jogador com esse ID.' };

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

secao({
  id: 'apoios', grupo: 'Finanças', nome: 'Apoios', icone: '<path d="M12 21s-7-4.4-9.3-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z"/>',
  ver: dono,
  async carregar() {
    const [{ data: a, error }, { data: f, error: error2 }] = await Promise.all([chamar('admin_apoios'), chamar('admin_financas')]);
    if (error || error2 || !a || a.erro || !f || f.erro) return falhou('os apoios', error || error2);
    const c = a.config || {}, agora = a.agora || {};
    const promoNoAr = agora.promo ? ` · <b>promoção no ar: ${reais(agora.promo)} (−${desconto(agora.promo, agora.preco)}%)</b> até ${esc(String(agora.promo_ate).split('-').reverse().join('/'))}` : '';
    const promos = (f.promocoes || []).map(p => {
      const porDia = p.dias ? p.apoios / p.dias : 0;
      const efeito = p.antes_por_dia ? `${(porDia / p.antes_por_dia).toFixed(1).replace('.', ',')}×` : p.apoios ? 'sem apoios antes para comparar' : '—';
      return `<tr><td>${esc(p.de.split('-').reverse().join('/'))} a ${esc(p.ate.split('-').reverse().join('/'))}</td>
        <td>${reais(p.preco)} → ${reais(p.promo)} (−${desconto(p.promo, p.preco)}%)</td>
        <td>${p.apoios} (${porDia.toFixed(2).replace('.', ',')}/dia)</td><td>${String(p.antes_por_dia).replace('.', ',')}/dia</td><td>${efeito}</td></tr>`;
    }).join('');
    const linhas = (a.ultimos || []).map(x => `<tr><td>${quando(x.quando)}</td><td>${esc(x.nome)} <small>#${esc(x.codigo)}</small></td>
      <td>${reais(x.valor)}</td><td>${esc(ORIGENS[x.origem] || x.origem)}</td><td>${x.sem_anuncios ? '✓ liberou' : '—'}</td></tr>`).join('');
    mostrar(`${cabecalho('Finanças · Apoios', 'Quem apoiou o jogo pelo Pix. Registrar aqui dá a insígnia de Apoiador e, com o preço, tira os anúncios da conta para sempre.')}
      ${bloco('Registrar um apoio', `<p class="note">Quando cair um Pix com o ID no comentário: cole o ID e o valor. A pessoa ganha a insígnia de Apoiador
          e, com pelo menos ${reais(agora.vale)}, fica sem anúncios para sempre. Ela recebe um aviso de agradecimento no jogo.</p>
        <div class="row" id="novoApoio"><input type="text" placeholder="ID, ex.: #7K3Q9P" aria-label="ID do jogador" autocomplete="off" data-apoio-id>
          <input type="text" inputmode="decimal" placeholder="Valor, ex.: 19,99" aria-label="Valor recebido" data-apoio-valor>
          <button class="btn sm pri" data-apoio-registrar>Registrar</button></div>
        <p class="note" id="apoioFeito"></p>`)}
      ${bloco('Apoiadores', `<div class="kpis">
          <div class="kpi"><b>${f.ticket_medio ? reais(f.ticket_medio) : '—'}</b><span>apoio médio · ${plural(a.quantos, 'apoio', 'apoios')} no total</span></div>
          <div class="kpi"><b>${pctDe(f.apoios_sem_anuncios, f.apoios_sem_anuncios + f.apoios_livres)}</b><span>escolheram "sem anúncios" (o resto foi valor livre)</span></div>
          <div class="kpi"><b>${pctDe(f.apoiadores, f.contas)}</b><span>das contas já apoiaram (${f.apoiadores} de ${f.contas})</span></div>
          <div class="kpi"><b>${pctDe(f.apoiadores_ativos_30d, f.contas_ativas_30d)}</b><span>dos ativos no último mês são apoiadores</span></div>
        </div>`)}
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
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset, campo = sel => $(sel).value.trim();
    if ('apoioRegistrar' in d) return this.registrar();
    if ('precoSalvar' in d) {
      const promo = campo('#precoApoio [data-promo]') ? numero(campo('#precoApoio [data-promo]')) : null;
      const { data: r } = await chamar('admin_apoio_preco', {
        preco: numero(campo('#precoApoio [data-preco]')), promo,
        promo_de: promo ? campo('#precoApoio [data-promo-de]') || null : null, promo_ate: promo ? campo('#precoApoio [data-promo-ate]') || null : null,
      });
      if (!r || r.erro) return avisarErro(r, ERROS_APOIO);
      return this.carregar();
    }
  },
});
