/* PAINEL · Números: visitas, partidas e retorno, por dia. */

let diasNumeros = 30;

secao({
  id: 'numeros', grupo: 'Geral', nome: 'Números', icone: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
  ver: () => pode('numeros'),
  async carregar() {
    const { data: p, error } = await chamar('painel', { dias: diasNumeros });
    if (error || !p || p.erro) return falhou('os números', error);
    const dias = p.dias, hoje = dias[dias.length - 1] || {}, ontem = dias[dias.length - 2] || {};
    const max = Math.max(1, ...dias.map(d => d.pessoas));
    const comVolta = dias.filter(d => d.voltaram !== null && d.pessoas);
    const voltaMedia = comVolta.length ? pct(comVolta.reduce((a, d) => a + d.voltaram, 0), comVolta.reduce((a, d) => a + d.pessoas, 0)) : '—';
    const periodo = `<label class="fld inline">Período <select id="dias">${[7, 30, 90].map(n => `<option value="${n}"${n === diasNumeros ? ' selected' : ''}>${n} dias</option>`).join('')}</select></label>`;
    mostrar(`${cabecalho('Números', 'Quem abre o jogo, quem volta e quem joga a Palavra do dia.', periodo)}
      ${bloco('Hoje', `<div class="kpis">
        <div class="kpi"><b>${hoje.pessoas || 0}</b><span>pessoas abriram o jogo</span></div>
        <div class="kpi"><b>${hoje.novas || 0}</b><span>pela primeira vez</span></div>
        <div class="kpi"><b>${hoje.diaria || 0}</b><span>terminaram a Palavra do dia · ${pct(hoje.acertos, hoje.diaria)} acertaram</span></div>
        <div class="kpi"><b>${pct(ontem.voltaram, ontem.pessoas)}</b><span>de quem veio ontem voltou hoje</span></div></div>`)}
      ${bloco('No período', `<div class="kpis">
        <div class="kpi"><b>${voltaMedia}</b><span>voltam no dia seguinte (média)</span></div>
        <div class="kpi"><b>${p.pessoas_7d}</b><span>pessoas diferentes nos últimos 7 dias</span></div>
        <div class="kpi"><b>${p.contas}</b><span>contas Google · ${p.contas_ativas_7d} ativas na semana</span></div></div>`)}
      ${bloco('Pessoas por dia', `<div class="chart" role="img" aria-label="Pessoas por dia">${dias.map(d => `<div class="bar" style="height:${100 * d.pessoas / max}%" title="${esc(d.data)}: ${d.pessoas} pessoas, ${d.novas} novas"><i style="height:${d.pessoas ? 100 * d.novas / d.pessoas : 0}%"></i></div>`).join('')}</div>
        <div class="legend"><span class="a">quem voltou</span><span>primeira vez</span></div>`)}
      ${bloco('Dia a dia', `<div class="scroll"><table>
        <thead><tr><th>Dia</th><th>Pessoas</th><th>Novas</th><th>Voltaram no dia seguinte</th><th>Palavra do dia</th><th>Acertos</th><th>Contas novas</th></tr></thead>
        <tbody>${dias.slice().reverse().map(d => `<tr><td>${esc(d.data)}</td><td>${d.pessoas}</td><td>${d.novas}</td>
          <td>${d.voltaram === null ? '—' : `${d.voltaram} (${pct(d.voltaram, d.pessoas)})`}</td><td>${d.diaria}</td><td>${pct(d.acertos, d.diaria)}</td><td>${d.contas_novas}</td></tr>`).join('')}</tbody>
      </table></div>
      <p class="note">Contagem sem rastreador: cada aparelho tem um código aleatório, guardado por 90 dias, sem nome nem e-mail. Quem limpa o navegador conta como pessoa nova. "Palavra do dia" soma quem jogou com e sem conta.</p>`)}`);
  },
  mudar(e) { if (e.target.id === 'dias') { diasNumeros = +e.target.value; this.carregar(); } },
});
