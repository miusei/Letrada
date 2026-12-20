/* PAINEL · Apoios (só o dono): registrar o Pix de quem apoiou (pelo ID do comentário),
   preço de "sem anúncios para sempre", promoção e os últimos apoios. */

const reais = v => `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
const ORIGENS = { pix: 'Pix', site: 'Site', playstore: 'Play Store' };
const ERROS_APOIO = {
  valor: 'Valor inválido.',
  preco: 'O preço precisa ficar entre R$ 1 e R$ 1.000.',
  promo: 'Promoção: precisa ser mais barata que o preço normal, com as duas datas, e durar no máximo 60 dias.',
};
const numero = texto => Number(String(texto || '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));

secao({
  id: 'apoios', grupo: 'Geral', nome: 'Apoios', icone: '<path d="M12 21s-7-4.4-9.3-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z"/>',
  ver: dono,
  async carregar() {
    const { data: a, error } = await chamar('admin_apoios');
    if (error || !a || a.erro) return falhou('os apoios', error);
    const c = a.config || {}, agora = a.agora || {};
    const desconto = (promo, preco) => Math.round((1 - promo / preco) * 100);
    const promoNoAr = agora.promo ? ` · <b>promoção no ar: ${reais(agora.promo)} (−${desconto(agora.promo, agora.preco)}%)</b> até ${esc(String(agora.promo_ate).split('-').reverse().join('/'))}` : '';
    const linhas = (a.ultimos || []).map(x => `<tr><td>${quando(x.quando)}</td><td>${esc(x.nome)} <small>#${esc(x.codigo)}</small></td>
      <td>${reais(x.valor)}</td><td>${esc(ORIGENS[x.origem] || x.origem)}</td><td>${x.sem_anuncios ? '✓ liberou' : '—'}</td></tr>`).join('');
    mostrar(`${cabecalho('Apoios', 'Quem apoiou o Letrada e o preço de "sem anúncios para sempre".')}
      ${bloco('Resumo', `<div class="kpis">
          <div class="kpi"><b>${reais(a.total_mes)}</b><span>neste mês</span></div>
          <div class="kpi"><b>${reais(a.total)}</b><span>no total · ${plural(a.quantos, 'apoio', 'apoios')}</span></div>
          <div class="kpi"><b>${a.sem_anuncios}</b><span>${a.sem_anuncios === 1 ? 'conta' : 'contas'} sem anúncios</span></div>
        </div>`)}
      ${bloco('Registrar um apoio', `<p class="note">Quando cair um Pix com o ID no comentário: cole o ID e o valor. A pessoa ganha a insígnia de Apoiador
          e, com pelo menos ${reais(agora.vale)}, fica sem anúncios para sempre. Ela recebe um aviso de agradecimento no jogo.</p>
        <div class="row" id="novoApoio"><input type="text" placeholder="ID, ex.: #7K3Q9P" aria-label="ID do jogador" autocomplete="off" data-apoio-id>
          <input type="text" inputmode="decimal" placeholder="Valor, ex.: 19,99" aria-label="Valor recebido" data-apoio-valor>
          <button class="btn sm pri" data-apoio-registrar>Registrar</button></div>
        <p class="note" id="apoioFeito"></p>`)}
      ${bloco('Preço de "sem anúncios"', `<p class="note">Agora: ${reais(agora.preco)}${promoNoAr}.</p>
        <div class="row" id="precoApoio">
          <label class="fld inline">Preço normal <input type="text" inputmode="decimal" value="${esc(String(c.preco || 19.99).replace('.', ','))}" data-preco></label>
          <label class="fld inline">Preço na promoção (R$) <input type="text" inputmode="decimal" placeholder="vazio = sem promoção" value="${c.promo ? esc(String(c.promo).replace('.', ',')) : ''}" data-promo></label>
          <span class="note" id="descontoPromo">${c.promo ? `−${desconto(c.promo, c.preco)}%` : ''}</span>
          <label class="fld inline">de <input type="date" value="${esc(c.promo_de || '')}" data-promo-de></label>
          <label class="fld inline">até <input type="date" value="${esc(c.promo_ate || '')}" data-promo-ate></label>
          <button class="btn sm" data-preco-salvar>Salvar</button></div>
        <p class="note">Sugestão combinada: promoções de 25% (R$ 14,99) poucas vezes por ano; 50% (R$ 9,99) no máximo uma vez; nunca abaixo de R$ 9,99.
          A promoção aparece sozinha na janela de apoio entre as datas (horário de Brasília).</p>`)}
      ${bloco('Últimos apoios', linhas ? `<div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>Quem</th><th>Valor</th><th>Por onde</th><th>Sem anúncios</th></tr></thead>
        <tbody>${linhas}</tbody></table></div>` : '<p class="note">Nenhum apoio registrado ainda.</p>')}`);
  },
  enter(e) { if (e.target.closest('#novoApoio')) this.registrar(); },
  /** Ao digitar o preço da promoção, mostra a porcentagem de desconto (é ela que aparece no jogo). */
  mudar(e) {
    if (!e.target.closest('#precoApoio')) return;
    const box = $('#precoApoio'), preco = numero(box.querySelector('[data-preco]').value), promo = numero(box.querySelector('[data-promo]').value);
    $('#descontoPromo').textContent = promo > 0 && preco > promo ? `−${Math.round((1 - promo / preco) * 100)}%` : '';
  },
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
    if ('apoioRegistrar' in b.dataset) return this.registrar();
    if ('precoSalvar' in b.dataset) {
      const box = $('#precoApoio'), campo = sel => box.querySelector(sel).value.trim();
      const promo = campo('[data-promo]') ? numero(campo('[data-promo]')) : null;
      const { data: r } = await chamar('admin_apoio_preco', {
        preco: numero(campo('[data-preco]')), promo,
        promo_de: promo ? campo('[data-promo-de]') || null : null, promo_ate: promo ? campo('[data-promo-ate]') || null : null,
      });
      if (!r || r.erro) return avisarErro(r, ERROS_APOIO);
      this.carregar();
    }
  },
});
