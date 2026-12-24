/* PAINEL · Finanças · Apoios (só o dono): registrar o Pix de quem apoiou (pelo ID do comentário),
   apoiadores e o preço normal de "sem anúncios para sempre" (promoções: promocoes.js). Os valores entram
   no Resumo e no Balanço como entradas. Funções comuns (dinheiro, datas): financas.js. */

const ORIGENS = { pix: 'Pix', site: 'Site', playstore: 'Play Store' };
const ERROS_APOIO = { ...ERROS_FIN, nao_encontrado: 'Nenhum jogador com esse ID.' };

secao({
  id: 'apoios', grupo: 'Finanças', nome: 'Apoios', icone: '<path d="M12 21s-7-4.4-9.3-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z"/>',
  ver: dono,
  async carregar() {
    const [{ data: a, error }, { data: f, error: error2 }] = await Promise.all([chamar('admin_apoios'), chamar('admin_financas')]);
    if (error || error2 || !a || a.erro || !f || f.erro) return falhou('os apoios', error || error2);
    const c = a.config || {}, agora = a.agora || {};
    const promoNoAr = agora.promo ? ` · <b>promoção no ar: ${reais(agora.promo)} (−${desconto(agora.promo, agora.preco)}%)</b> até ${esc(dataBR(String(agora.promo_ate)))}` : '';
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
          <button class="btn sm" data-preco-salvar>Salvar</button></div>
        <p class="note">Promoções (datas, desconto e o aviso especial no jogo) ficam em <button class="btn sm" data-ir="promocoes">Finanças → Promoções</button>.</p>`)}
      ${bloco('Últimos apoios', linhas ? `<div class="scroll"><table class="log"><thead><tr><th>Quando</th><th>Quem</th><th>Valor</th><th>Por onde</th><th>Sem anúncios</th></tr></thead>
        <tbody>${linhas}</tbody></table></div>` : '<p class="note">Nenhum apoio registrado ainda.</p>')}`);
  },
  enter(e) { if (e.target.closest('#novoApoio')) this.registrar(); },
  async registrar() {
    const box = $('#novoApoio'), codigo = box.querySelector('[data-apoio-id]').value.trim();
    const valor = numero(box.querySelector('[data-apoio-valor]').value);
    if (!codigo) return erroNoCampo('[data-apoio-id]', 'Escreva o ID que veio no comentário do Pix.');
    if (!(valor > 0)) return erroNoCampo('[data-apoio-valor]', 'Escreva o valor recebido, ex.: 19,99.');
    const ok = await confirmar({ titulo: 'Registrar este apoio?', sim: 'Registrar',
      texto: `${reais(valor)} de ${codigo}. A pessoa ganha a insígnia de Apoiador e recebe um aviso de agradecimento no jogo.` });
    if (!ok) return;
    const { data: r } = await chamar('admin_apoio_registrar', { codigo, valor });
    if (!r || r.erro) return avisarErro(r, ERROS_APOIO, r && r.erro === 'nao_encontrado' ? '[data-apoio-id]' : null);
    await this.carregar();
    $('#apoioFeito').textContent = `Pronto: ${r.nome} (#${r.codigo}) ganhou a insígnia de Apoiador${r.liberou_agora ? ' e ficou sem anúncios' : r.sem_anuncios ? ' (já estava sem anúncios)' : ''}.`;
  },
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset, campo = sel => $(sel).value.trim();
    if ('apoioRegistrar' in d) return this.registrar();
    if ('precoSalvar' in d) {
      const { data: r } = await chamar('admin_apoio_preco', { preco: numero(campo('#precoApoio [data-preco]')) });
      if (!r || r.erro) return avisarErro(r, ERROS_APOIO, '#precoApoio [data-preco]');
      return this.carregar();
    }
  },
});
