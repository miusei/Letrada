/* PAINEL · Histórico da equipe e Sistema (só o dono). */

const historico = { acao: '', pagina: 0 };

secao({
  id: 'historico', grupo: 'Equipe', nome: 'Histórico', icone: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ver: dono,
  async carregar() {
    const { data, error } = await chamar('admin_historico', { acao: historico.acao || null, pagina: historico.pagina });
    if (error || !data || data.erro) return falhou('o histórico', error);
    const paginas = Math.max(1, Math.ceil(data.total / 50));
    const filtro = `<label class="fld inline">Mostrar <select data-hist-acao><option value="">todas as ações</option>${data.acoes.map(a => `<option value="${esc(a)}"${a === historico.acao ? ' selected' : ''}>${esc(ACOES[a] || a)}</option>`).join('')}</select></label>`;
    mostrar(`${cabecalho('Histórico da equipe', `Tudo o que a equipe fez no painel, com o motivo. ${plural(data.total, 'registro', 'registros')}; os mais antigos que 1 ano são apagados.`, filtro)}
      ${bloco('', `${historicoHtml(data.itens, true)}
        ${paginas > 1 ? `<div class="row pag"><button class="btn sm" data-hist-pag="-1"${historico.pagina ? '' : ' disabled'}>‹ Mais recentes</button>
          <span class="note">página ${historico.pagina + 1} de ${paginas}</span>
          <button class="btn sm" data-hist-pag="1"${historico.pagina + 1 < paginas ? '' : ' disabled'}>Mais antigos ›</button></div>` : ''}`)}`);
  },
  mudar(e) { if ('histAcao' in e.target.dataset) { historico.acao = e.target.value; historico.pagina = 0; this.carregar(); } },
  agir(e) {
    const b = e.target.closest('[data-hist-pag]');
    if (b) { historico.pagina = Math.max(0, historico.pagina + Number(b.dataset.histPag)); this.carregar(); }
  },
});

/** Bytes em KB/MB legível. */
const tamanho = b => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const LIMITE_BANCO_GRATIS = 500 * 1048576;   // plano grátis do Supabase: 500 MB de banco

secao({
  id: 'sistema', grupo: 'Sistema', nome: 'Sistema', icone: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  ver: dono,
  async carregar() {
    const { data: s, error } = await chamar('admin_sistema');
    if (error || !s || s.erro) return falhou('o sistema', error);
    const uso = s.banco_bytes / LIMITE_BANCO_GRATIS;
    const fimLista = new Date(Date.now() + s.dias_restantes * 864e5).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    mostrar(`${cabecalho('Sistema', 'Saúde do servidor, a lista de Palavras do dia e ferramentas de manutenção.')}
      ${bloco('Servidor', `<div class="kpis">
          <div class="kpi${uso > 0.8 ? ' alerta' : ''}"><b>${tamanho(s.banco_bytes)}</b><span>de banco usados · ${Math.round(uso * 100)}% dos 500 MB do plano grátis</span></div>
          <div class="kpi"><b>${quando(s.ultima_limpeza)}</b><span>última limpeza diária</span></div>
          <div class="kpi"><b>${quando(s.ultima_copia)}</b><span>última cópia baixada pelo painel</span></div>
        </div>
        <div class="row"><button class="btn" data-limpeza>Rodar a limpeza agora</button><span class="note">Apaga dados vencidos e entrega prêmios de torneios que acabaram. Roda sozinha todo dia às 4h15.</span></div>`)}
      ${bloco('Palavra do dia', `<div class="kpis">
          <div class="kpi${s.dias_restantes < DIAS_ALERTA_PALAVRAS ? ' alerta' : ''}"><b>${s.dias_restantes}</b><span>dias restantes na lista (até ${fimLista})</span></div>
          <div class="kpi"><b>${s.palavras_do_dia}</b><span>palavras na lista</span></div>
        </div>
        <div class="row"><button class="btn sm" data-ver-palavra="-1">Ver a de ontem</button><button class="btn sm" data-ver-palavra="0">Ver a de hoje</button><button class="btn sm" data-ver-palavra="1">Ver a de amanhã</button>
          <span class="note" id="palavraVista">Para conferir um problema relatado. Fica registrado no histórico.</span></div>
        <p class="note">Quando faltar pouco, siga "Quando a lista de palavras do dia acabar" no supabase/LEIAME.md.</p>`)}
      ${bloco('Tabelas', `<div class="scroll"><table class="log"><thead><tr><th>Tabela</th><th>Linhas (aprox.)</th><th>Tamanho</th></tr></thead><tbody>
        ${s.tabelas.map(t => `<tr><td>${esc(t.nome)}</td><td>${Math.max(0, t.linhas).toLocaleString('pt-BR')}</td><td>${tamanho(t.bytes)}</td></tr>`).join('')}
      </tbody></table></div>`)}`);
  },
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if ('limpeza' in b.dataset) {
      if (!confirm('Rodar a limpeza agora?')) return;
      b.disabled = true;
      const { data: r } = await chamar('admin_limpeza_agora');
      if (!r || r.erro) return avisarErro(r);
      return this.carregar();
    }
    if (b.dataset.verPalavra) {
      const d = +b.dataset.verPalavra;
      if (!confirm(`Mostrar a Palavra do dia de ${['ontem', 'hoje', 'amanhã'][d + 1]}? Fica registrado no histórico.`)) return;
      const { data: r } = await chamar('admin_palavra_do_dia', { deslocamento: d });
      if (!r || r.erro) return avisarErro(r);
      $('#palavraVista').innerHTML = `Nº ${r.numero}: <b class="mono">${esc(String(r.palavra).toUpperCase())}</b>`;
    }
  },
});
