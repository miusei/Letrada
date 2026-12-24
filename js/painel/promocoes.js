/* PAINEL · Finanças · Promoções (só o dono): o quadro de tudo sobre as promoções de "sem anúncios".
   Cada promoção tem datas, preço (ou desconto) e o aviso especial que aparece no jogo enquanto ela
   está no ar: faixa com visual próprio, animação (festa, brilho ou simples) e contagem regressiva.
   Opcional: aviso antecipado de até 7 dias, com texto próprio e visual mais calmo, sem mudar o preço.
   Aqui dá para criar, agendar, editar e apagar, ver a prévia ao vivo e os números de cada uma:
   quantos viram, tocaram e fecharam o aviso (uma vez por aparelho), apoios e receita no período e o
   efeito comparado aos 30 dias anteriores. A faixa é desenhada por js/faixa-promocao.js (a mesma do
   jogo) com o visual de css/promocao.css. */

const ESTILOS_PROMO = { festa: 'Festa (confete)', brilho: 'Brilho (reflexo)', simples: 'Simples (só o selo)' };
const SITUACAO_PROMO = { no_ar: ['No ar', 'on'], agendada: ['Agendada', 'breve'], encerrada: ['Encerrada', 'off'] };
const ERROS_PROMO = {
  ...ERROS_FIN,
  promo: 'A promoção precisa ser mais barata que o preço normal, ter as duas datas (a final depois da inicial) e durar no máximo 60 dias.',
  sobrepoe: 'Já existe outra promoção nessas datas. Mude as datas ou edite a outra.',
  nao_existe: 'Essa promoção não existe mais (recarregue a página).',
};

/** Meia-noite (Brasília) de uma data "AAAA-MM-DD", mais `dias`. */
const meiaNoiteBR = (data, dias = 0) => new Date(new Date(`${data}T00:00:00-03:00`).getTime() + dias * 864e5);
const pctTexto = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '—');

/** Faixa como o jogo mostraria (no ar ou prévia), a partir dos dados de uma promoção. */
function faixaDaPromocao(p, preco, modo) {
  const dados = modo === 'previa'
    ? { modo, texto: p.previa || p.aviso, nome: p.nome, estilo: p.estilo, inicio: meiaNoiteBR(p.de) }
    : { modo, texto: p.aviso, nome: p.nome, estilo: p.estilo, contagem: p.contagem, fim: meiaNoiteBR(p.ate, 1), promo: p.promo, preco };
  // fora do período a contagem não faz sentido: mostra a partir do começo (ou um dia antes, na prévia)
  const agora = modo === 'previa' ? Math.min(Date.now(), dados.inicio - 864e5) : Math.max(Date.now(), meiaNoiteBR(p.de).getTime());
  return `<div class="pr-previa-painel" aria-hidden="true">${faixaPromocaoHtml(dados, agora, esc)}</div>`;
}

/** Lê o formulário (também para a prévia ao vivo). */
function lerFormPromo() {
  const f = $('#formPromo');
  if (!f) return null;
  const v = s => f.querySelector(s).value.trim();
  return {
    id: f.dataset.id ? Number(f.dataset.id) : null, nome: v('[data-p-nome]'), de: v('[data-p-de]'), ate: v('[data-p-ate]'),
    promo: numero(v('[data-p-preco]')), aviso: v('[data-p-aviso]'), estilo: v('[data-p-estilo]'),
    contagem: f.querySelector('[data-p-contagem]').checked, antecedencia: Number(v('[data-p-antes]')), previa: v('[data-p-previa]'),
  };
}

/** Atualiza desconto ↔ preço, contadores de letras e a prévia enquanto digita. */
function atualizarFormPromo(e) {
  const f = e.target.closest('#formPromo');
  if (!f) return;
  const preco = Number(f.dataset.preco), campoPct = f.querySelector('[data-p-pct]'), campoPreco = f.querySelector('[data-p-preco]');
  if (e.target === campoPct) {
    const pct = numero(campoPct.value);
    campoPreco.value = pct > 0 && pct < 100 ? (Math.round(preco * (100 - pct)) / 100).toFixed(2).replace('.', ',') : '';
  } else if (e.target === campoPreco) {
    const promo = numero(campoPreco.value);
    campoPct.value = promo > 0 && promo < preco ? desconto(promo, preco) : '';
  }
  f.querySelectorAll('[data-conta]').forEach(c => { c.textContent = `${f.querySelector(c.dataset.conta).value.length}/120`; });
  f.querySelector('[data-p-previa-box]').hidden = f.querySelector('[data-p-antes]').value === '0';
  desenharPreviaPromo();
}
document.addEventListener('input', atualizarFormPromo);

function desenharPreviaPromo() {
  const box = $('#previaPromo'), p = lerFormPromo();
  if (!box || !p) return;
  const preco = Number($('#formPromo').dataset.preco);
  const ok = p.promo > 0 && p.promo < preco && p.de && p.ate;
  if (!ok || !p.aviso) {
    box.innerHTML = `<p class="note">${!ok ? 'Escolha as datas e o desconto (ou o preço) para ver a faixa.' : 'Sem texto de aviso, a promoção vale só na janela de apoio, sem faixa no jogo.'}</p>`;
    return;
  }
  box.innerHTML = `<p class="pr-rot">No ar (${dataBR(p.de)} a ${dataBR(p.ate)})</p>${faixaDaPromocao(p, preco, 'no_ar')}
    ${p.antecedencia > 0 && (p.previa || p.aviso) ? `<p class="pr-rot">Antes de começar (a partir de ${dataBR(dataISO(meiaNoiteBR(p.de, -p.antecedencia)))})</p>${faixaDaPromocao(p, preco, 'previa')}` : ''}`;
}

/** Formulário de nova promoção ou de edição. */
function formPromoHtml(p, preco) {
  const ed = !!p.id, pct = p.promo ? desconto(p.promo, preco) : '';
  const antes = [0, 1, 2, 3, 5, 7].map(n => `<option value="${n}"${n === (p.antecedencia || 0) ? ' selected' : ''}>${n ? `${plural(n, 'dia', 'dias')} antes` : 'Não, só no dia'}</option>`).join('');
  return `<div class="form pr-form" id="formPromo" data-preco="${preco}" ${ed ? `data-id="${p.id}"` : ''}>
    <div class="cols">
      <label class="fld">Nome <small>(aparece em destaque na faixa; opcional)</small><input type="text" maxlength="40" placeholder="ex.: Lançamento" value="${esc(p.nome || '')}" data-p-nome></label>
      <label class="fld">Começa <input type="date" value="${esc(p.de || '')}" data-p-de data-extenso="começa"></label>
      <label class="fld">Termina <small>(o dia inteiro)</small><input type="date" value="${esc(p.ate || '')}" data-p-ate data-extenso="termina"></label>
    </div>
    <div class="cols">
      <label class="fld">Desconto (%) <input type="text" inputmode="decimal" placeholder="ex.: 50" value="${pct}" data-p-pct></label>
      <label class="fld">ou preço na promoção (R$) <small>normal: ${reais(preco)}</small><input type="text" inputmode="decimal" placeholder="ex.: 9,99" value="${p.promo ? esc(String(p.promo).replace('.', ',')) : ''}" data-p-preco></label>
      <label class="fld">Animação <select data-p-estilo>${opcoes(ESTILOS_PROMO, p.estilo || 'festa')}</select></label>
    </div>
    <label class="fld">Aviso no jogo <small data-conta="[data-p-aviso]">${(p.aviso || '').length}/120</small>
      <input type="text" maxlength="120" placeholder="ex.: Sem anúncios para sempre pela metade do preço. Só no lançamento!" value="${esc(p.aviso || '')}" data-p-aviso></label>
    <label class="fld inline"><input type="checkbox" ${p.contagem !== false ? 'checked' : ''} data-p-contagem> Mostrar quanto tempo falta para acabar</label>
    <div class="cols">
      <label class="fld">Avisar antes? <select data-p-antes>${antes}</select></label>
      <label class="fld" data-p-previa-box ${p.antecedencia ? '' : 'hidden'}>Texto do aviso antecipado <small data-conta="[data-p-previa]">${(p.previa || '').length}/120</small>
        <input type="text" maxlength="120" placeholder="vazio = o mesmo do aviso" value="${esc(p.previa || '')}" data-p-previa></label>
    </div>
    <div class="pr-ver-previa"><h3>Prévia</h3><div id="previaPromo"></div></div>
    <div class="row"><button class="btn pri" data-promo-salvar>${ed ? 'Salvar alterações' : 'Criar promoção'}</button>
      ${ed ? '<button class="btn" data-promo-cancelar>Cancelar</button>' : ''}</div>
  </div>`;
}

/** Números de uma promoção (aviso e apoios). */
function numerosPromo(p) {
  const porDia = p.dias ? p.apoios / p.dias : 0;
  const efeito = p.situacao === 'agendada' ? '—' : p.antes_por_dia ? `${(porDia / p.antes_por_dia).toFixed(1).replace('.', ',')}×` : p.apoios ? 'sem apoios antes para comparar' : '—';
  return { porDia, efeito, taxa: p.vistos ? ` (${pctTexto(p.cliques, p.vistos)})` : '' };
}

secao({
  id: 'promocoes', grupo: 'Finanças', nome: 'Promoções', icone: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  ver: dono,
  editando: null,
  async carregar() {
    const { data: d, error } = await chamar('admin_promocoes');
    if (error || !d || d.erro) return falhou('as promoções', error);
    this.dados = d;
    const agora = d.agora || {}, preco = Number(agora.preco || 19.99), lista = d.lista || [];
    const noAr = lista.find(p => p.situacao === 'no_ar'), proxima = lista.filter(p => p.situacao === 'agendada').sort((a, b) => a.de.localeCompare(b.de))[0];
    const editar = this.editando ? lista.find(p => p.id === this.editando) || {} : {};

    const destaque = noAr ? (() => {
      const n = numerosPromo(noAr), fim = meiaNoiteBR(noAr.ate, 1);
      return `<div class="pr-destaque on"><div class="pr-dh"><span class="tag on">● No ar</span><b>${esc(noAr.nome || 'Promoção')}</b>
          <span class="note">${reais(noAr.preco)} → <b>${reais(noAr.promo)}</b> (−${desconto(noAr.promo, noAr.preco)}%) · termina em ${promoTempo(fim - Date.now())}</span></div>
        ${noAr.aviso ? faixaDaPromocao(noAr, preco, 'no_ar') : '<p class="note">Sem aviso no jogo: o preço vale só na janela de apoio.</p>'}
        <div class="kpis">
          <div class="kpi"><b>${noAr.vistos}</b><span>viram o aviso</span></div>
          <div class="kpi"><b>${noAr.cliques}<small>${n.taxa}</small></b><span>tocaram para ver a oferta</span></div>
          <div class="kpi"><b>${noAr.fechados}</b><span>fecharam o aviso</span></div>
          <div class="kpi"><b>${noAr.apoios} · ${reais(noAr.receita)}</b><span>apoios na promoção (${noAr.sem_anuncios} sem anúncios) · efeito ${n.efeito}</span></div>
        </div>
        <div class="row"><button class="btn sm" data-promo-editar="${noAr.id}">Editar</button>
          <button class="btn sm" data-promo-encerrar="${noAr.id}">Encerrar agora</button></div></div>`;
    })() : `<div class="pr-destaque"><p class="note">Nenhuma promoção no ar agora. Preço de "sem anúncios": <b>${reais(preco)}</b>.
        ${proxima ? `Próxima: <b>${esc(proxima.nome || 'Promoção')}</b>, de ${dataBR(proxima.de)} a ${dataBR(proxima.ate)} (${reais(proxima.promo)}).
          ${proxima.antecedencia ? `O aviso antecipado começa em ${dataBR(dataISO(meiaNoiteBR(proxima.de, -proxima.antecedencia)))}.` : ''}` : ''}</p>
        ${agora.previa ? `<p class="pr-rot">No jogo agora (aviso antecipado)</p>${faixaDaPromocao(proxima, preco, 'previa')}` : ''}</div>`;

    const linhas = lista.map(p => {
      const [nome, cls] = SITUACAO_PROMO[p.situacao] || [p.situacao, 'off'], n = numerosPromo(p);
      return `<tr><td><span class="tag ${cls}">${nome}</span></td>
        <td><b>${esc(p.nome || '—')}</b><br><small>${dataBR(p.de)} a ${dataBR(p.ate)}${p.antecedencia ? ` · avisa ${plural(p.antecedencia, 'dia', 'dias')} antes` : ''}</small></td>
        <td class="pr-preco">${reais(p.preco)} → <b>${reais(p.promo)}</b><br><small>−${desconto(p.promo, p.preco)}%</small></td>
        <td class="pr-aviso-cel">${p.aviso ? `${esc(p.aviso)}<br><small>${esc(ESTILOS_PROMO[p.estilo] || p.estilo)}${p.contagem ? ' · com contagem' : ''}</small>` : '<small>sem aviso</small>'}</td>
        <td>${p.vistos} / ${p.cliques}<small>${n.taxa}</small> / ${p.fechados}</td>
        <td>${p.apoios} <small>(${n.porDia.toFixed(2).replace('.', ',')}/dia)</small><br>${reais(p.receita)}</td>
        <td>${String(p.antes_por_dia).replace('.', ',')}/dia</td><td>${n.efeito}</td>
        <td class="acoes"><button class="btn sm" data-promo-editar="${p.id}">Editar</button><button class="btn sm" data-promo-apagar="${p.id}">Apagar</button></td></tr>`;
    }).join('');

    mostrar(`${cabecalho('Finanças · Promoções', 'Promoções de "sem anúncios para sempre" e o aviso especial de cada uma no jogo: uma faixa com visual próprio, animada e com contagem regressiva, que só aparece enquanto a promoção está no ar.')}
      ${bloco('Agora', destaque)}
      ${bloco(this.editando ? 'Editar promoção' : 'Nova promoção', `${formPromoHtml(editar, preco)}
        <p class="note">Como aparece: a faixa fica acima das letras, some enquanto a pessoa joga e volta no fim da partida. Quem fecha não vê mais
          (fechar o aviso antecipado não esconde o do dia). Contas sem anúncios não veem. Com "Reduzir animações", fica parada.
          Tocar na faixa abre a janela de apoio já com "Sem anúncios" no preço da promoção.</p>
        <p class="note">Sugestão combinada: 25% (R$ 14,99) poucas vezes por ano; 50% (R$ 9,99) no máximo uma vez; nunca abaixo de R$ 9,99.
          Aviso antecipado: 1 a 2 dias em datas especiais (como o lançamento); nas comuns, melhor só no dia.</p>`)}
      ${bloco('Todas as promoções', linhas ? `<div class="scroll"><table class="log pr-lista"><thead><tr><th>Situação</th><th>Promoção</th><th>Preço</th><th>Aviso</th>
          <th>Viram / tocaram / fecharam</th><th>Apoios e receita</th><th>Antes <small>(30 dias)</small></th><th>Efeito</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>
        <p class="note">"Viram", "tocaram" e "fecharam" contam uma vez por aparelho. Efeito = apoios por dia na promoção ÷ apoios por dia nos 30 dias antes.</p>`
        : '<p class="note">Nenhuma promoção criada ainda.</p>')}`);
    desenharPreviaPromo();
  },
  mudar(e) { atualizarFormPromo(e); },
  async agir(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset, lista = (this.dados && this.dados.lista) || [], achar = id => lista.find(p => p.id === Number(id));
    if ('promoEditar' in d) {
      this.editando = Number(d.promoEditar);
      await this.carregar();
      return $('#formPromo').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if ('promoCancelar' in d) { this.editando = null; return this.carregar(); }
    if ('promoSalvar' in d) {
      const p = lerFormPromo();
      const { data: r } = await chamar('admin_promocao_salvar', {
        id: p.id, nome: p.nome || null, de: p.de || null, ate: p.ate || null, promo: p.promo || null,
        aviso: p.aviso || null, contagem: p.contagem, estilo: p.estilo, antecedencia: p.antecedencia, previa: p.previa || null,
      });
      if (!r || r.erro) return avisarErro(r, ERROS_PROMO);
      this.editando = null;
      return this.carregar();
    }
    if ('promoEncerrar' in d) {
      const p = achar(d.promoEncerrar), ontem = dataISO(meiaNoiteBR(hojeBR(), -1));
      if (!p || !(await confirmar({ titulo: `Encerrar "${p.nome || 'a promoção'}" agora?`, sim: 'Encerrar', perigo: true,
        texto: 'O preço volta ao normal e a faixa some do jogo. Os números ficam guardados.' }))) return;
      // termina ontem: some na hora; se começou hoje, não há o que guardar, então apaga
      const { data: r } = p.de > ontem ? await chamar('admin_promocao_apagar', { id: p.id })
        : await chamar('admin_promocao_salvar', { id: p.id, nome: p.nome, de: p.de, ate: ontem, promo: p.promo, aviso: p.aviso, contagem: p.contagem, estilo: p.estilo, antecedencia: p.antecedencia, previa: p.previa });
      if (!r || r.erro) return avisarErro(r, ERROS_PROMO);
      return this.carregar();
    }
    if ('promoApagar' in d) {
      const p = achar(d.promoApagar);
      if (!p) return;
      const aviso = p.situacao === 'agendada' ? 'Ela não vai mais acontecer.' : 'Os números dela (quem viu, apoios no período) somem desta lista. Os apoios continuam registrados.';
      const ok = await confirmar({ titulo: `Apagar "${p.nome || 'a promoção'}" (${dataBR(p.de)} a ${dataBR(p.ate)})?`, sim: 'Apagar', perigo: true, texto: aviso });
      if (!ok) return;
      const { data: r } = await chamar('admin_promocao_apagar', { id: p.id });
      if (!r || r.erro) return avisarErro(r, ERROS_PROMO);
      if (this.editando === p.id) this.editando = null;
      return this.carregar();
    }
  },
});
