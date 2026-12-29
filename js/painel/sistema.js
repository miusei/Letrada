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
/* Planos grátis (conferidos em dez/2026): Supabase 500 MB de banco e 50 mil usuários ativos por
   mês; Cloudflare Workers 100 mil pedidos por dia e Durable Objects 100 mil pedidos por dia (cada
   20 mensagens de WebSocket contam como 1). */
const LIMITES = { usuariosMes: 50000, pedidosDia: 100000 };

/** Uma linha de limite: nome, barra e "x de y". */
function limiteHtml(nome, usado, limite, detalhe) {
  const parte = limite ? usado / limite : 0;
  return `<div class="limite${parte > 0.8 ? ' alerta' : ''}"><span>${esc(nome)}</span>
    <div class="meta-bar" role="img" aria-label="${Math.round(parte * 100)}%"><i style="width:${Math.min(100, Math.max(parte ? 1 : 0, parte * 100)).toFixed(1)}%"></i></div>
    <b>${esc(detalhe || `${Math.round(usado).toLocaleString('pt-BR')} de ${limite.toLocaleString('pt-BR')}`)}</b></div>`;
}

/** Uso do servidor de salas (estimativa contada por ele mesmo; salas/src/uso.js). */
async function usoDasSalas() {
  if (!ROOMS.url) return null;
  try {
    const r = await fetch(`${ROOMS.url.replace(/^ws/, 'http').replace(/\/$/, '')}/uso`, { cache: 'no-store' });
    return r.ok ? await r.json() : null;
  } catch (e) {
    return null;
  }
}

/** As linhas de limite do plano grátis, por serviço — uma fonte só para a barra (Sistema) e o aviso (Resumo). */
function linhasDeLimite(s, uso) {
  const hoje = uso && uso.dias && uso.dias[0] ? uso.dias[0] : {};
  const n = k => Number(hoje[k] || 0);
  const linhas = [
    { servico: 'Supabase', nome: 'Banco (Supabase)', alvo: 'o banco', usado: s.banco_bytes, limite: LIMITE_BANCO_GRATIS, detalhe: `${tamanho(s.banco_bytes)} de 500 MB` },
    { servico: 'Supabase', nome: 'Contas ativas no mês (Supabase)', alvo: 'as contas ativas no mês', usado: s.usuarios_mes || 0, limite: LIMITES.usuariosMes },
  ];
  if (uso) {
    linhas.push({ servico: 'Cloudflare', nome: 'Pedidos hoje ao servidor de salas', alvo: 'os pedidos de hoje ao servidor de salas', usado: n('listas') + n('conexoes'), limite: LIMITES.pedidosDia });
    linhas.push({ servico: 'Cloudflare', nome: 'Pedidos hoje às salas (Durable Objects)', alvo: 'os pedidos de hoje às salas (Durable Objects)', usado: n('listas') + n('conexoes') + Math.ceil(n('mensagens') / 20) + n('salas'), limite: LIMITES.pedidosDia });
  }
  return linhas;
}

/** Serviços cujo uso passou do limiar (0 a 1) do plano grátis; cada item diz qual serviço é (para o aviso do Resumo). */
function limitesProximos(s, uso, limiar = 0.8) {
  return linhasDeLimite(s, uso)
    .filter(l => l.limite && l.usado / l.limite >= limiar)
    .map(l => ({ servico: l.servico, alvo: l.alvo, pct: Math.round((100 * l.usado) / l.limite),
      detalhe: l.detalhe || `${Math.round(l.usado).toLocaleString('pt-BR')} de ${l.limite.toLocaleString('pt-BR')}` }));
}

/** Bloco "Limites grátis": quanto do plano grátis de cada servidor está em uso. */
function limitesHtml(s, uso) {
  const hoje = uso && uso.dias && uso.dias[0] ? uso.dias[0] : {};
  const n = k => Number(hoje[k] || 0);
  const avisos = uso && uso.lembretes ? uso.lembretes : null;
  const enviadosHoje = avisos ? Math.max(0, ...Object.entries(avisos.enviados || {}).map(([, v]) => Number(v))) : 0;
  return `<div class="limites">
      ${linhasDeLimite(s, uso).map(l => limiteHtml(l.nome, l.usado, l.limite, l.detalhe)).join('')}
      ${uso ? '' : '<p class="note">O servidor de salas não respondeu agora; o uso dele aparece quando ele voltar.</p>'}
    </div>
    <div class="kpis">
      <div class="kpi"><b>${Number(s.visitas_hoje || 0).toLocaleString('pt-BR')}</b><span>aparelhos hoje · ${Number(s.visitas_mes || 0).toLocaleString('pt-BR')} em 30 dias</span></div>
      ${uso ? `<div class="kpi"><b>${n('salas')}</b><span>salas online hoje · ${n('minutos')} min no total</span></div>` : ''}
      ${avisos ? `<div class="kpi"><b>${Number(avisos.inscricoes || 0).toLocaleString('pt-BR')}</b><span>com lembrete diário ligado · ${enviadosHoje} avisos no último dia</span></div>` : ''}
    </div>
    ${uso && uso.dias && uso.dias.length > 1 ? `<div class="scroll"><table class="log"><thead><tr><th>Dia</th><th>Salas</th><th>Conexões</th><th>Mensagens</th><th>Consultas à lista</th></tr></thead><tbody>
      ${uso.dias.slice(0, 7).map(d => `<tr><td>${esc(String(d.dia).split('-').reverse().join('/'))}</td><td>${Number(d.salas || 0)}</td><td>${Number(d.conexoes || 0)}</td><td>${Number(d.mensagens || 0).toLocaleString('pt-BR')}</td><td>${Number(d.listas || 0).toLocaleString('pt-BR')}</td></tr>`).join('')}
    </tbody></table></div>` : ''}
    <p class="note">Contas do próprio jogo, sem acesso às da Cloudflare e do Supabase: servem de alerta. O tráfego de saída (5 GB/mês no Supabase) e o tempo de processamento não entram; a conta oficial fica no site de cada um.</p>`;
}

secao({
  id: 'sistema', grupo: 'Sistema', nome: 'Sistema', icone: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  ver: dono,
  async carregar() {
    const [{ data: s, error }, uso] = await Promise.all([chamar('admin_sistema'), usoDasSalas()]);
    if (error || !s || s.erro) return falhou('o sistema', error);
    const fimLista = new Date(Date.now() + s.dias_restantes * 864e5).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    mostrar(`${cabecalho('Sistema', 'Saúde do servidor, a lista de Palavras do dia e ferramentas de manutenção.')}
      ${bloco('Servidor', `<div class="kpis">
          <div class="kpi"><b>${quando(s.ultima_limpeza)}</b><span>última limpeza diária</span></div>
          <div class="kpi"><b>${quando(s.ultima_copia)}</b><span>última cópia baixada pelo painel</span></div>
        </div>
        <div class="row"><button class="btn" data-limpeza>Rodar a limpeza agora</button><span class="note">Apaga dados vencidos e entrega prêmios de torneios que acabaram. Roda sozinha todo dia às 4h15.</span></div>`)}
      ${bloco('Limites grátis', limitesHtml(s, uso))}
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
      const ok = await confirmar({ titulo: 'Rodar a limpeza agora?', sim: 'Rodar a limpeza',
        texto: 'Apaga já o que passou do prazo (o mesmo que a limpeza automática apagaria).' });
      if (!ok) return;
      b.disabled = true;
      const { data: r } = await chamar('admin_limpeza_agora');
      if (!r || r.erro) return avisarErro(r);
      return this.carregar();
    }
    if (b.dataset.verPalavra) {
      const d = +b.dataset.verPalavra;
      const ok = await confirmar({ titulo: `Mostrar a Palavra do dia de ${['ontem', 'hoje', 'amanhã'][d + 1]}?`, sim: 'Mostrar',
        texto: 'Fica registrado no histórico.' });
      if (!ok) return;
      const { data: r } = await chamar('admin_palavra_do_dia', { deslocamento: d });
      if (!r || r.erro) return avisarErro(r);
      $('#palavraVista').innerHTML = `Nº ${r.numero}: <b class="mono">${esc(String(r.palavra).toUpperCase())}</b>`;
    }
  },
});
