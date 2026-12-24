/* PAINEL · Equipe (membros e cargos) e Insígnias (só o dono). */

const PERMISSOES = [['apelidos', 'Apelidos e denúncias'], ['insignias', 'Dar e tirar insígnias'], ['mensagens', 'Sugestões e erros'], ['numeros', 'Números de uso'], ['anuncios', 'Avisos para todos']];

secao({
  id: 'equipe', grupo: 'Equipe', nome: 'Membros e cargos', icone: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  ver: dono,
  async carregar() {
    const { data, error } = await chamar('admin_equipe');
    if (error || !data || data.erro) return falhou('a equipe', error);
    const opcoesIns = atual => '<option value="">sem insígnia</option>' + data.insignias.map(i =>
      `<option value="${i.id}"${i.id === atual ? ' selected' : ''}>${esc(i.icone)} ${esc(i.nome)}</option>`).join('');
    const cargo = c => `<div class="item" data-cargo="${c.id}">
        <div class="cols">
          <label class="fld">Nome do cargo<input type="text" value="${esc(c.nome)}" maxlength="24" data-cnome></label>
          <label class="fld">Insígnia do cargo<select data-cins>${opcoesIns(c.insignia)}</select></label>
          <div class="fld"><span>Membros</span><b>${c.dono ? 'você · pode tudo' : plural(c.membros, 'pessoa', 'pessoas')}</b></div>
        </div>
        <div class="fld"><span>Pode no painel</span><div class="row">${PERMISSOES.map(([p, rotulo]) => `<label class="chk"><input type="checkbox" data-cperm="${p}"${c.permissoes.includes(p) ? ' checked' : ''}${c.dono ? ' disabled' : ''}> ${rotulo}</label>`).join('')}</div></div>
        <div class="row"><button class="btn sm pri" data-salvar-cargo>Salvar</button>${c.dono ? '' : '<button class="btn sm danger" data-apagar-cargo>Apagar cargo</button>'}</div>
      </div>`;
    const cargosDaveis = data.cargos.filter(c => !c.dono);
    mostrar(`${cabecalho('Membros e cargos', 'Quem ajuda a cuidar do jogo e o que cada cargo pode fazer no painel. Só o dono mexe aqui.')}
      ${bloco('Membros da equipe', `<div class="row" id="novoMembro"><input type="text" placeholder="ID do jogador, ex.: #7K3Q9P" aria-label="ID do jogador" autocomplete="off">
          <select aria-label="Cargo">${cargosDaveis.map(c => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select>
          <button class="btn sm pri" data-add-membro>Adicionar</button></div>
        ${data.membros.length ? `<div class="scroll"><table class="log"><thead><tr><th>Jogador</th><th>Cargo</th><th></th></tr></thead><tbody>
          ${data.membros.map(m => `<tr><td>${esc(m.nome || '(sem apelido)')} <small>#${esc(m.codigo)}</small></td><td>${esc(m.cargo)}</td>
            <td><button class="btn sm danger" data-tirar-membro="${esc(m.codigo)}">Tirar da equipe</button></td></tr>`).join('')}
        </tbody></table></div>` : '<p class="note">Ninguém além de você ainda.</p>'}`)}
      ${bloco('Cargos', `<p class="note">Cada cargo tem uma insígnia (aparece ao lado do nome de quem tem o cargo, que pode ocultá-la) e o que pode fazer no painel.</p>
        <div class="items">${data.cargos.map(cargo).join('')}</div>
        <div class="row" id="novoCargo"><input type="text" placeholder="Nome do novo cargo" maxlength="24" aria-label="Nome do novo cargo">
          <select aria-label="Insígnia">${opcoesIns(null)}</select><button class="btn sm" data-criar-cargo>Criar cargo</button></div>`)}`);
  },
  async agir(evento) {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    const d = alvo.dataset;
    let r;
    if ('addMembro' in d) {
      const box = $('#novoMembro');
      ({ data: r } = await chamar('admin_membro', { codigo: box.querySelector('input').value, cargo: +box.querySelector('select').value }));
    } else if (d.tirarMembro) {
      const nome = alvo.closest('tr')?.querySelector('td')?.textContent.trim() || `#${d.tirarMembro}`;
      const motivo = await pedirMotivo(`Tirar ${nome} da equipe?`, true, 'A pessoa perde o acesso ao painel na hora.');
      if (!motivo) return;
      ({ data: r } = await chamar('admin_membro', { codigo: d.tirarMembro, cargo: null, motivo }));
    } else if ('salvarCargo' in d || 'apagarCargo' in d) {
      const box = alvo.closest('[data-cargo]'), id = +box.dataset.cargo;
      if ('apagarCargo' in d) {
        const ok = await confirmar({ titulo: `Apagar o cargo "${box.querySelector('[data-cnome]').value}"?`, sim: 'Apagar cargo', perigo: true,
          texto: 'Quem tinha este cargo continua na equipe, mas fica sem cargo (e sem as permissões dele).' });
        if (!ok) return;
      }
      ({ data: r } = await chamar('admin_cargo', 'apagarCargo' in d ? { acao: 'apagar', id } : {
        acao: 'editar', id, nome: box.querySelector('[data-cnome]').value,
        insignia: +box.querySelector('[data-cins]').value || null,
        permissoes: [...box.querySelectorAll('[data-cperm]:checked')].map(x => x.dataset.cperm) }));
    } else if ('criarCargo' in d) {
      const box = $('#novoCargo');
      ({ data: r } = await chamar('admin_cargo', { acao: 'criar', nome: box.querySelector('input').value, insignia: +box.querySelector('select').value || null, permissoes: [] }));
    } else return;
    todosCargos = null;   // a ficha de jogador volta a buscar os cargos atualizados
    if (!r || r.erro) return avisarErro(r);
    this.carregar();
  },
});

/* ---------- insígnias ---------- */

const VISUAIS_EMBUTIDOS = [['dourado', 'Dourado'], ['aurora', 'Aurora'], ['prancheta', 'Prancheta'], ['equipe', 'Equipe'], ['realeza', 'Realeza'],
  ['natal', 'Natal 2026 (animado)'], ['anonovo', 'Ano Novo 2027 (animado)'],
  ['carnaval-2027', 'Carnaval 2027'], ['pascoa-2027', 'Páscoa 2027'], ['maes-2027', 'Dia das Mães 2027'],
  ['namorados-2027', 'Dia dos Namorados 2027'], ['junina-2027', 'Festa Junina 2027'], ['pais-2027', 'Dia dos Pais 2027'],
  ['independencia-2027', 'Independência 2027'], ['criancas-2027', 'Dia das Crianças 2027'], ['natal-2027', 'Natal 2027'],
  ['anonovo-2028', 'Ano Novo 2028']];
let visuais = [];

/** Formulário de uma insígnia (vazio = nova). */
function insigniaHtml(i) {
  const v = i || { id: '', nome: '', icone: '', cor: '#2b6cb0', descricao: '', visual: '' };
  return `<div class="item ins-form" data-ins-id="${v.id}" style="--sc:${esc(v.cor)}">
    <div class="cols ins-cols">
      <label class="fld">Emoji<input class="icon-input" type="text" value="${esc(v.icone)}" placeholder="🏆" maxlength="8" data-i-icone></label>
      <label class="fld">Nome<input type="text" value="${esc(v.nome)}" placeholder="Ex.: Campeão" maxlength="24" data-i-nome></label>
      <label class="fld">Cor<input type="color" value="${esc(v.cor)}" data-i-cor></label>
      ${i ? `<div class="fld"><span>Quem tem</span><b>${i.do_cargo ? 'cargo ' + esc(i.do_cargo) : plural(i.jogadores, 'jogador', 'jogadores')}</b></div>` : ''}
    </div>
    <div class="cols">
      <label class="fld">Descrição <small>(aparece no cartão do jogador)</small><input type="text" value="${esc(v.descricao || '')}" placeholder="Ex.: Venceu um torneio" maxlength="120" data-i-desc></label>
      <label class="fld">Libera a aparência<select data-i-visual><option value="">nenhuma</option>${visuais.map(([id, nome]) => `<option value="${esc(id)}"${(v.visual || '') === id ? ' selected' : ''}>${esc(nome)}</option>`).join('')}</select></label>
    </div>
    <div class="fld"><span>Entregar sozinha <small>(quem terminar a Palavra do dia, com conta, entre estas datas, em Brasília; até 31 dias)</small></span>
      <div class="cols"><label class="fld">De<input type="date" value="${esc(v.entrega_de || '')}" data-i-de></label>
        <label class="fld">Até<input type="date" value="${esc(v.entrega_ate || '')}" data-i-ate></label></div></div>
    <div class="row"><button class="btn sm pri" data-salvar-ins>${i ? 'Salvar' : 'Criar insígnia'}</button>
      ${i && !i.do_cargo ? '<button class="btn sm danger" data-apagar-ins="' + i.id + '">Apagar</button>' : ''}</div>
  </div>`;
}

/* Lista de insígnias: compacta, com busca e filtro, e o editor abre só na que você escolher. */
const insLista = { todas: [], busca: '', filtro: 'todas', aberta: null };   // aberta: id, 'nova' ou null

const FILTROS_INS = [
  ['todas', 'Todas'],
  ['avulsas', 'Dadas pelo painel'],
  ['cargo', 'De cargo'],
  ['aparencia', 'Liberam aparência'],
  ['ninguem', 'Ninguém tem'],
  ['automaticas', 'Entregues sozinhas'],
];

/** Insígnias que passam pela busca (nome, descrição ou emoji) e pelo filtro escolhido. */
function insigniasFiltradas() {
  const termo = insLista.busca.trim().toLowerCase();
  return insLista.todas
    .filter(i => !termo || `${i.nome} ${i.descricao || ''} ${i.icone}`.toLowerCase().includes(termo))
    .filter(i => ({
      todas: true,
      avulsas: !i.do_cargo,
      cargo: !!i.do_cargo,
      aparencia: !!i.visual,
      ninguem: !i.do_cargo && !i.jogadores,
      automaticas: !!i.entrega_de,
    })[insLista.filtro])
    .sort((a, b) => (!!a.do_cargo - !!b.do_cargo) || b.id - a.id);   // cargos no fim; as mais novas primeiro
}

/** 2026-12-24 → 24/12 */
const dataCurta = iso => String(iso || '').slice(8, 10) + '/' + String(iso || '').slice(5, 7);

/** Uma linha da lista; se for a aberta, o editor aparece logo abaixo dela. */
function insigniaLinha(i) {
  const achado = i.visual && visuais.find(([id]) => id === i.visual);
  const visual = achado ? achado[1] : (i.visual || '');
  const quem = i.do_cargo ? `cargo ${esc(i.do_cargo)}` : plural(i.jogadores, 'jogador', 'jogadores');
  const aberta = insLista.aberta === i.id;
  return `<div class="ins-linha${aberta ? ' on' : ''}" style="--sc:${esc(i.cor)}">
      <span class="ins-chip"><span aria-hidden="true">${esc(i.icone)}</span>${esc(i.nome)}</span>
      <small class="ins-desc">${esc(i.descricao || 'sem descrição')}</small>
      <span class="ins-meta">${quem}${visual ? ` · <span class="tag">${esc(visual)}</span>` : ''}${i.entrega_de ? ` · <span class="tag">automática ${dataCurta(i.entrega_de)}–${dataCurta(i.entrega_ate)}</span>` : ''}</span>
      <button class="btn sm" data-ins-editar="${i.id}" aria-expanded="${aberta}">${aberta ? 'Fechar' : 'Editar'}</button>
    </div>${aberta ? insigniaHtml(i) : ''}`;
}

/** Redesenha só a lista (a busca continua com o foco enquanto a pessoa digita). */
function desenharInsignias() {
  const lista = insigniasFiltradas();
  $('#insLista').innerHTML = lista.length
    ? lista.map(insigniaLinha).join('')
    : '<p class="note ins-vazio">Nenhuma insígnia com esse filtro.</p>';
  $('#insTotal').textContent = lista.length === insLista.todas.length
    ? plural(insLista.todas.length, 'insígnia', 'insígnias')
    : `${lista.length} de ${insLista.todas.length}`;
}

secao({
  id: 'insignias', grupo: 'Jogo', nome: 'Insígnias', icone: '<circle cx="12" cy="9" r="6"/><path d="M8.5 13.5L7 21l5-3 5 3-1.5-7.5"/>',
  ver: dono,
  async carregar() {
    const [{ data, error }, { data: temas }] = await Promise.all([chamar('admin_equipe'), chamar('aparencias')]);
    if (error || !data || data.erro) return falhou('as insígnias', error);
    visuais = [...VISUAIS_EMBUTIDOS, ...(Array.isArray(temas) ? temas.map(t => [t.id, `${t.nome} (do painel)`]) : [])];
    insLista.todas = data.insignias;
    mostrar(`${cabecalho('Insígnias', 'Aparecem ao lado do nome no ranking. A descrição sai no cartão do jogador; a aparência é um tema exclusivo para quem tem a insígnia. Para dar a alguém, abra a ficha da pessoa em Moderação.')}
      ${insLista.aberta === 'nova' ? bloco('Nova insígnia', insigniaHtml(null)) : ''}
      ${bloco('', `<div class="row ins-barra">
          <input type="search" value="${esc(insLista.busca)}" placeholder="Buscar por nome, descrição ou emoji" aria-label="Buscar insígnia" data-ins-busca autocomplete="off">
          <select data-ins-filtro aria-label="Filtrar insígnias">${FILTROS_INS.map(([v, n]) => `<option value="${v}"${insLista.filtro === v ? ' selected' : ''}>${n}</option>`).join('')}</select>
          <small id="insTotal"></small>
          <button class="btn sm pri" data-ins-nova>${insLista.aberta === 'nova' ? 'Fechar nova' : '+ Nova insígnia'}</button>
        </div>
        <div class="ins-lista" id="insLista"></div>`)}`);
    desenharInsignias();
  },
  digitar(evento) {
    if (!evento.target.matches('[data-ins-busca]')) return;
    insLista.busca = evento.target.value;
    desenharInsignias();
  },
  mudar(evento) {
    if (!evento.target.matches('[data-ins-filtro]')) return;
    insLista.filtro = evento.target.value;
    desenharInsignias();
  },
  async agir(evento) {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    const d = alvo.dataset;
    let r;
    if ('insNova' in d) {
      insLista.aberta = insLista.aberta === 'nova' ? null : 'nova';
      return this.carregar();
    } else if (d.insEditar) {
      insLista.aberta = insLista.aberta === +d.insEditar ? null : +d.insEditar;
      return desenharInsignias();
    } else if ('salvarIns' in d) {
      const box = alvo.closest('[data-ins-id]'), val = sel => box.querySelector(sel).value.trim();
      ({ data: r } = await chamar('admin_insignia_salvar', { id: +box.dataset.insId || null, nome: val('[data-i-nome]'), icone: val('[data-i-icone]'),
        entrega_de: val('[data-i-de]') || null, entrega_ate: val('[data-i-ate]') || null,
        cor: val('[data-i-cor]'), descricao: val('[data-i-desc]') || null, visual: val('[data-i-visual]') || null }));
    } else if (d.apagarIns) {
      const nome = alvo.closest('[data-ins-id]')?.querySelector('[data-i-nome]')?.value || 'esta insígnia';
      const ok = await confirmar({ titulo: `Apagar a insígnia "${nome}"?`, sim: 'Apagar', perigo: true,
        texto: 'Ela some do cartão de todos que a têm. Não dá para desfazer.' });
      if (!ok) return;
      ({ data: r } = await chamar('admin_insignia_apagar', { id: +d.apagarIns }));
    } else return;
    todasInsignias = null;
    todosCargos = null;
    if (!r || r.erro) return avisarErro(r, { dados: 'Confira o nome (2 a 24 letras), o emoji e a cor.', datas: 'Preencha as duas datas (o fim depois do início, até 31 dias) ou deixe as duas vazias.' });
    insLista.aberta = null;
    this.carregar();
  },
});
