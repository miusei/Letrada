/* PAINEL · Erros do jogo (só o dono): o que deu erro de programação nos aparelhos,
   junto por mensagem e lugar no código, com versões e tipos de aparelho. */

/** Texto de um erro para copiar: mensagem, lugar no código, quantidade, versões e aparelhos. */
const relatorioDoErro = e => [
  `Erro: ${e.mensagem}`,
  `Onde: ${e.onde || '—'}`,
  `Vezes: ${Number(e.vezes).toLocaleString('pt-BR')}`,
  `Versões: ${(e.versoes || []).map(v => `${v.versao || 'desconhecida'} (${Number(v.vezes)})`).join(', ') || '—'}`,
  `Aparelhos: ${Object.entries(e.aparelhos || {}).map(([k, v]) => `${k} (${Number(v)})`).join(', ') || '—'}`,
  `Primeira vez: ${quando(e.primeiro)}`,
  `Última vez: ${quando(e.ultimo)}`,
  `Situação: ${e.resolvido ? 'resolvido' : 'aberto'}`,
  `Assinatura: ${e.assinatura}`,
].join('\n');

secao({
  id: 'erros', grupo: 'Sistema', nome: 'Erros do jogo', icone: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  ver: dono,
  async carregar() {
    const { data, error } = await chamar('admin_erros');
    if (error || !data || data.erro) return falhou('os erros', error);
    const itens = data.itens || [];
    this.itens = itens;   // para o botão Copiar achar o erro da linha
    const resolvidos = itens.filter(e => e.resolvido).length;
    const acoes = resolvidos ? `<button class="btn sm" data-erros-limpar>Apagar os resolvidos (${resolvidos})</button>` : '';
    mostrar(`${cabecalho('Erros do jogo', 'Erros de programação que aconteceram nos aparelhos dos jogadores, enviados sozinhos pelo jogo (sem nada da pessoa). Iguais ficam juntos; somem 30 dias depois da última vez.', acoes)}
      ${bloco('', itens.length ? `<div class="scroll"><table class="log erros"><thead><tr><th>Erro</th><th>Vezes</th><th>Versões</th><th>Aparelhos</th><th>Última vez</th><th></th></tr></thead><tbody>
        ${itens.map((e, i) => `<tr class="${e.resolvido ? 'feito' : ''}">
          <td><b>${esc(e.mensagem)}</b><div class="note mono">${esc(e.onde || '—')}</div></td>
          <td>${Number(e.vezes).toLocaleString('pt-BR')}</td>
          <td>${(e.versoes || []).map(v => `<span class="tag">${esc(v.versao)} · ${Number(v.vezes)}</span>`).join(' ')}</td>
          <td class="note">${Object.entries(e.aparelhos || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} (${Number(v)})`).join(', ')}</td>
          <td>${quando(e.ultimo)}</td>
          <td class="acoes"><button class="btn sm" data-erro-copiar="${i}">Copiar</button> ${e.resolvido
            ? `<button class="btn sm" data-erro="${esc(e.assinatura)}" data-erro-acao="reabrir">Reabrir</button>`
            : `<button class="btn sm" data-erro="${esc(e.assinatura)}" data-erro-acao="resolver">Resolvido</button>`}</td>
        </tr>`).join('')}
      </tbody></table></div>
      <p class="note">Marque "Resolvido" depois de publicar a correção. Se o erro voltar numa versão nova, ele aparece de novo como novo.</p>`
        : '<p class="note">Nenhum erro nos últimos 30 dias.</p>')}`);
  },
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if ('errosLimpar' in b.dataset) {
      const ok = await confirmar({ titulo: 'Apagar os erros resolvidos?', sim: 'Apagar', perigo: true,
        texto: `${b.textContent.match(/\d+/)?.[0] || 'Os'} marcados como "Resolvido" saem da lista. Os outros ficam.` });
      if (!ok) return;
      const { data: r } = await chamar('admin_erro', { assinatura: '', acao: 'apagar_resolvidos' });
      if (!r || r.erro) return avisarErro(r);
      return this.carregar();
    }
    if (b.dataset.erroCopiar !== undefined) {
      const texto = relatorioDoErro(this.itens[Number(b.dataset.erroCopiar)]);
      const original = b.textContent;
      try {
        await navigator.clipboard.writeText(texto);
        b.textContent = 'Copiado';
      } catch (erro) {
        window.prompt('Copie o texto do erro:', texto);   // sem acesso à área de transferência
      }
      setTimeout(() => { b.textContent = original; }, 1500);
      return;
    }
    if (b.dataset.erro !== undefined) {
      b.disabled = true;
      const { data: r } = await chamar('admin_erro', { assinatura: b.dataset.erro, acao: b.dataset.erroAcao });
      if (!r || r.erro) return avisarErro(r);
      return this.carregar();
    }
  },
});
