/* PAINEL · Torneios oficiais (só o dono): criar, editar, duplicar, encerrar, ver palavras e resultado. */

const ERROS_TORNEIO = {
  dados: 'Confira o nome (3 a 40 letras), as datas (o fim depois do começo) e as palavras (1 a 10).',
  ja_acabou: 'A data de término já passou.',
  ja_comecou: 'O torneio já começou (ou alguém já jogou): dá para mudar só nome, descrição, prêmio e fim.',
  repetida: 'Há palavras repetidas na lista.',
  sem_palavras: 'Não há palavras suficientes na lista para sortear.',
  nao_comecou: 'Ainda não começou: para cancelar, apague o torneio.',
};
let editandoTorneio = null;       // torneio aberto no formulário (null = novo)
let torneiosCache = [];
let premiosCache = [];

/** Situação de um torneio para a lista. */
function situacaoTorneio(t) {
  const agora = new Date();
  if (new Date(t.inicio) > agora) return ['breve', 'vai começar'];
  if (new Date(t.fim) >= agora) return ['on', 'aberto'];
  return ['off', t.premiado ? 'encerrado e premiado' : 'encerrado'];
}

/** Formulário de criar (t vazio) ou editar um torneio. */
function formTorneioHtml(t) {
  const novo = !t || !t.id;
  const v = t || { nome: '', descricao: '', quantidade: 5, contas_antigas: true };
  const travado = !novo && (t.jogado || new Date(t.inicio) <= new Date());
  return `<section class="blk" id="formTorneio">
    <div class="blk-h"><h2>${novo ? (t ? 'Duplicar torneio' : 'Novo torneio') : `Editar: ${esc(t.nome)}`}</h2>
      ${!novo || t ? '<button class="btn sm" data-t-cancelar>Cancelar</button>' : ''}</div>
    ${travado ? '<p class="note warn">Já começou: dá para mudar só nome, descrição, prêmio e a data de término.</p>' : ''}
    <div class="form" id="novoTorneio">
      <div class="cols">
        <label class="fld">Nome<input type="text" maxlength="40" placeholder="Ex.: Torneio de Natal" data-t-nome value="${esc(v.nome)}"></label>
        <label class="fld">Prêmio do campeão<select data-t-premio><option value="">sem insígnia</option>${premiosCache.map(i => `<option value="${i.id}"${i.id === v.insignia ? ' selected' : ''}>${esc(i.i)} ${esc(i.n)}</option>`).join('')}</select></label>
      </div>
      <label class="fld">Descrição <small>(opcional, aparece no cartão do torneio)</small><input type="text" maxlength="200" data-t-desc value="${esc(v.descricao || '')}"></label>
      <div class="cols">
        <label class="fld">Começa<input type="datetime-local" data-t-ini value="${v.inicio ? isoParaLocal(v.inicio) : agoraLocal()}"${travado ? ' disabled' : ''}></label>
        <label class="fld">Termina<input type="datetime-local" data-t-fim value="${v.fim && !novo ? isoParaLocal(v.fim) : agoraLocal(72)}"></label>
      </div>
      <div class="fld"><span>Palavras</span>
        <div class="row">
          <label class="chk"><input type="radio" name="tPal" value="sorteio"${v.escolhidas ? '' : ' checked'}${travado ? ' disabled' : ''}> Sortear</label>
          <label class="chk"><input type="number" class="num-input" min="1" max="10" value="${v.quantidade}" data-t-qtd aria-label="Quantidade de palavras"${travado ? ' disabled' : ''}> palavras</label>
          <label class="chk"><input type="radio" name="tPal" value="escolher"${v.escolhidas ? ' checked' : ''}${travado ? ' disabled' : ''}> Escolher as palavras</label>
        </div>
        <textarea rows="2" data-t-palavras placeholder="Até 10 palavras de 5 letras, separadas por espaço ou vírgula. Ex.: natal festa ceias"${travado ? ' disabled' : ''}${v.escolhidas ? '' : ' hidden'}></textarea>
        <small class="note">O sorteio pega palavras longe das próximas 90 Palavras do dia. Escolhidas precisam estar na lista de palavras aceitas.${!novo && v.escolhidas ? ' Para trocar as escolhidas, escreva a lista de novo.' : ''}</small>
      </div>
      <label class="chk"><input type="checkbox" data-t-antigas${v.contas_antigas ? ' checked' : ''}${travado ? ' disabled' : ''}> Só contas criadas antes do início (evita conta nova feita para descobrir as palavras)</label>
      ${novo ? '<label class="chk"><input type="checkbox" data-t-aviso checked> Publicar um aviso para todos quando o torneio abrir</label>' : ''}
      <div class="row"><button class="btn pri" data-criar-torneio>${novo ? 'Criar torneio' : 'Salvar alterações'}</button><span class="note">Horários de Brasília.</span></div>
    </div>
  </section>`;
}

/** Cartão de um torneio na lista, com as ações. */
function cartaoTorneio(t) {
  const [cls, rotulo] = situacaoTorneio(t);
  return `<div class="item" data-tid="${t.id}">
    <div class="item-h"><b>${esc(t.nome)}</b><span class="tag ${cls}">${rotulo}</span></div>
    <div class="note">${quando(t.inicio)} – ${quando(t.fim)} · ${plural(t.quantidade, 'palavra', 'palavras')}${t.escolhidas ? ' escolhidas' : ''}
      · ${plural(t.participantes, 'jogador', 'jogadores')}${t.lider ? ` · líder: <b>${esc(t.lider)}</b>` : ''}${t.premio ? ` · prêmio ${esc(t.premio.i)} ${esc(t.premio.n)}` : ''}${t.contas_antigas ? '' : ' · aberto a contas novas'}</div>
    <div class="row">
      ${cls !== 'off' ? '<button class="btn sm" data-t-editar>Editar</button>' : ''}
      <button class="btn sm" data-t-duplicar>Duplicar</button>
      <button class="btn sm" data-t-palavras-ver>Ver palavras</button>
      ${t.participantes ? '<button class="btn sm" data-t-resultado>Classificação</button>' : ''}
      ${cls === 'on' ? '<button class="btn sm danger" data-t-encerrar>Encerrar agora</button>' : ''}
      <button class="btn sm danger" data-apagar-torneio="${t.id}">Apagar</button>
    </div>
    <div class="item-x" hidden></div>
  </div>`;
}

/** Lê o formulário e salva (cria ou edita). */
async function salvarTorneio() {
  const box = $('#novoTorneio'), val = sel => box.querySelector(sel).value.trim();
  const escolher = (box.querySelector('[name=tPal]:checked') || {}).value === 'escolher';
  const palavras = escolher ? val('[data-t-palavras]').split(/[\s,;]+/).filter(Boolean) : null;
  const travado = box.querySelector('[data-t-palavras]').disabled;   // já começou: as palavras não mudam mais
  if (escolher && !travado && editandoTorneio && editandoTorneio.id && !palavras.length && editandoTorneio.escolhidas) {
    return erroNoCampo(box.querySelector('[data-t-palavras]'), 'Escreva a lista de palavras de novo (por segurança, o painel não mostra as atuais aqui).');
  }
  const args = {
    id: editandoTorneio && editandoTorneio.id ? editandoTorneio.id : null,
    nome: val('[data-t-nome]'), descricao: val('[data-t-desc]') || null,
    inicio: paraIso(val('[data-t-ini]')), fim: paraIso(val('[data-t-fim]')),
    quantidade: palavras && palavras.length ? palavras.length : +val('[data-t-qtd]'),
    insignia: +val('[data-t-premio]') || null, palavras: !travado && palavras && palavras.length ? palavras : null,
    contas_antigas: box.querySelector('[data-t-antigas]').checked,
  };
  const { data: r } = await chamar('admin_torneio_salvar', args);
  if (!r || r.erro) {
    if (r && r.erro === 'palavra') return erroNoCampo(box.querySelector('[data-t-palavras]'), `"${r.palavra}" não serve: precisa ter 5 letras e estar na lista de palavras aceitas.`);
    return avisarErro(r, ERROS_TORNEIO);
  }
  const aviso = box.querySelector('[data-t-aviso]');
  if (aviso && aviso.checked) {
    const premio = premiosCache.find(i => i.id === args.insignia);
    const a = await publicarAviso({
      titulo: args.nome.slice(0, 60), formato: 'janela', inicio: args.inicio, fim: args.fim, botao: 'Ver torneios', acao: 'torneios', link: null,
      texto: `${args.descricao ? args.descricao + ' ' : ''}${plural(args.quantidade, 'palavra', 'palavras')}${premio ? `, e o campeão ganha a insígnia ${premio.i} ${premio.n}` : ''}. Jogue em Modos de jogo → Torneios.`.slice(0, 400),
    });
    if (!a || a.erro) avisar('O torneio foi criado, mas o aviso não. Publique pela seção Avisos.');
  }
  editandoTorneio = null;
  return true;
}

secao({
  id: 'torneios', grupo: 'Jogo', nome: 'Torneios', icone: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4"/>',
  ver: dono,
  async carregar() {
    const [{ data, error }, { data: ins }] = await Promise.all([chamar('admin_torneios'), chamar('admin_insignias')]);
    if (error || !Array.isArray(data)) return falhou('os torneios', error);
    torneiosCache = data;
    premiosCache = (Array.isArray(ins) ? ins : []).filter(i => !i.de_cargo);
    mostrar(`${cabecalho('Torneios', 'Todo mundo joga as mesmas palavras, cada um numa ordem própria. O campeão recebe a insígnia escolhida e um aviso no jogo quando acaba.')}
      ${formTorneioHtml(editandoTorneio)}
      ${bloco('Torneios', data.length ? `<div class="items">${data.map(cartaoTorneio).join('')}</div>` : '<p class="note">Nenhum torneio ainda.</p>')}`);
  },
  mudar(e) {
    if (e.target.name === 'tPal') $('[data-t-palavras]').hidden = e.target.value !== 'escolher';
  },
  async agir(evento) {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    const d = alvo.dataset, item = alvo.closest('[data-tid]');
    const t = item && torneiosCache.find(x => x.id === +item.dataset.tid);
    let r;
    if ('criarTorneio' in d) { if (await salvarTorneio()) this.carregar(); return; }
    if ('tCancelar' in d) { editandoTorneio = null; return this.carregar(); }
    if ('tEditar' in d) { editandoTorneio = t; await this.carregar(); return $('#formTorneio').scrollIntoView({ behavior: 'smooth' }); }
    if ('tDuplicar' in d) {
      editandoTorneio = { ...t, id: null, nome: `${t.nome} (cópia)`.slice(0, 40), inicio: null, fim: null, jogado: false, escolhidas: false };
      await this.carregar();
      return $('#formTorneio').scrollIntoView({ behavior: 'smooth' });
    }
    const extra = item && item.querySelector('.item-x');
    if ('tPalavrasVer' in d) {
      const ok = await confirmar({ titulo: `Mostrar as palavras de "${t.nome}"?`, sim: 'Mostrar',
        texto: 'Fica registrado no histórico, e você não deveria jogar este torneio depois de ver.' });
      if (!ok) return;
      ({ data: r } = await chamar('admin_torneio_palavras', { id: t.id }));
      if (!Array.isArray(r)) return avisarErro(r);
      extra.hidden = false;
      extra.innerHTML = `<p class="mono">${r.map((w, i) => `${i + 1}. ${esc(w.toUpperCase())}`).join(' · ')}</p>`;
      return;
    }
    if ('tResultado' in d) {
      ({ data: r } = await chamar('admin_torneio_resultado', { id: t.id }));
      if (!Array.isArray(r)) return avisarErro(r);
      const tempo = s => (s >= 60 ? `${Math.floor(s / 60)}min ${s % 60}s` : `${s}s`);
      extra.hidden = false;
      extra.innerHTML = `<div class="scroll"><table class="log"><thead><tr><th>#</th><th>Jogador</th><th>Pontos</th><th>Acertos</th><th>Tempo</th></tr></thead><tbody>
        ${r.map(x => `<tr><td>${x.posicao}º</td><td>${esc(x.nome)} <small>#${esc(x.codigo || '')}</small></td><td>${x.pontos}</td><td>${x.acertos}/${x.jogadas}</td><td>${tempo(x.segundos)}</td></tr>`).join('')}
      </tbody></table></div>`;
      return;
    }
    if ('tEncerrar' in d) {
      const ok = await confirmar({ titulo: `Encerrar "${t.nome}" agora?`, sim: 'Encerrar', perigo: true,
        texto: 'O líder atual vira campeão e recebe o prêmio. Ninguém mais joga este torneio.' });
      if (!ok) return;
      ({ data: r } = await chamar('admin_torneio_encerrar', { id: t.id }));
    } else if (d.apagarTorneio) {
      const nome = (torneiosCache.find(x => x.id === +d.apagarTorneio) || {}).nome;
      const ok = await confirmar({ titulo: nome ? `Apagar o torneio "${nome}"?` : 'Apagar este torneio?', sim: 'Apagar', perigo: true,
        texto: 'Somem o torneio, todas as partidas e o ranking dele. Não dá para desfazer.' });
      if (!ok) return;
      ({ data: r } = await chamar('admin_torneio_apagar', { id: +d.apagarTorneio }));
    } else return;
    if (!r || r.erro) return avisarErro(r, ERROS_TORNEIO);
    this.carregar();
  },
});
