/* PAINEL · Aparências (só o dono): criar temas novos com as cores do claro e do escuro,
   com prévia ao vivo e aviso de contraste. Uma insígnia libera a aparência para quem a tem. */

/** As 10 cores de um tema, com o nome que aparece no formulário. */
const CORES_TEMA = [
  ['bg', 'Fundo'], ['ink', 'Texto'], ['mute', 'Texto suave'], ['line', 'Linhas'], ['surf', 'Superfície'],
  ['key', 'Teclas'], ['ok', 'Certa (verde)'], ['mid', 'Outra posição (amarelo)'], ['no', 'Não tem'], ['face', 'Peças'],
];
/* Pontos de partida: as cores dos temas embutidos (iguais às de css/base.css e vizinhos). */
const BASES_TEMA = {
  papel: {
    nome: 'Papel e tinta', marca: '#2a2620',
    claro: { bg: '#faf6ee', ink: '#29241c', mute: '#786e60', line: '#e3d9c7', surf: '#f2ebdd', key: '#eae0cd', ok: '#3d8b56', mid: '#cf9a2e', no: '#8b8274', face: '#fffdf8' },
    escuro: { bg: '#17150f', ink: '#efe8da', mute: '#a89f90', line: '#38322a', surf: '#221f19', key: '#312c24', ok: '#4fa067', mid: '#c99a35', no: '#4b453c', face: '#28241d' },
  },
  classico: {
    nome: 'Clássico', marca: '#787c7e',
    claro: { bg: '#ffffff', ink: '#17191e', mute: '#69707a', line: '#dcdfe4', surf: '#f3f5f7', key: '#e4e7eb', ok: '#2f9d6a', mid: '#d6a020', no: '#7a808a', face: '#ffffff' },
    escuro: { bg: '#121316', ink: '#eceef1', mute: '#9aa1aa', line: '#30333a', surf: '#1b1d21', key: '#2b2e35', ok: '#36a874', mid: '#c79a2c', no: '#3c4048', face: '#1b1d21' },
  },
  prancheta: {
    nome: 'Prancheta', marca: '#1b6fa8',
    claro: { bg: '#eef5fb', ink: '#10273d', mute: '#5a7189', line: '#cfe0ef', surf: '#e3eef8', key: '#d9e7f4', ok: '#2e9a6e', mid: '#d4a32a', no: '#7d90a6', face: '#f9fcff' },
    escuro: { bg: '#0b1a2a', ink: '#e3eefa', mute: '#8fa7c0', line: '#1f3650', surf: '#10243a', key: '#18314d', ok: '#3cae80', mid: '#d2a83a', no: '#34506e', face: '#12283f' },
  },
};
let aparencias = [];
let editandoTema = null;          // { id, nome, descricao, marca, claro, escuro, novo }

/** Contraste entre duas cores (1 a 21), pela fórmula do WCAG. */
function contraste(a, b) {
  const lum = hex => {
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Problemas de leitura num modo (claro ou escuro): texto apagado, cor que some no fundo. */
function avisosContraste(c, modo) {
  const lista = [];
  if (contraste(c.ink, c.bg) < 7) lista.push(`${modo}: o texto tem pouco contraste com o fundo (${contraste(c.ink, c.bg).toFixed(1)}; o ideal é 7 ou mais)`);
  if (contraste(c.mute, c.bg) < 4.5) lista.push(`${modo}: o texto suave fica difícil de ler (${contraste(c.mute, c.bg).toFixed(1)}; mínimo 4,5)`);
  if (contraste('#ffffff', c.ok) < 3) lista.push(`${modo}: letra branca na peça verde fica fraca (${contraste('#ffffff', c.ok).toFixed(1)}; mínimo 3)`);
  if (contraste('#2a1f06', c.mid) < 4.5) lista.push(`${modo}: letra escura na peça amarela fica fraca (${contraste('#2a1f06', c.mid).toFixed(1)}; mínimo 4,5)`);
  if (contraste(c.ok, c.mid) < 1.3) lista.push(`${modo}: verde e amarelo ficaram parecidos demais`);
  return lista;
}

/** Prévia de um modo: topo, uma linha de peças e um pedaço do teclado, com as cores do tema. */
function previaTema(c, rotulo) {
  const vars = Object.entries(c).map(([k, v]) => `--p-${k}:${v}`).join(';');
  return `<div class="tema-prev" style="${vars}">
    <div class="tp-top"><b>Letrada</b><small>${rotulo}</small></div>
    <div class="tp-row"><i class="c">T</i><i class="p">E</i><i class="a">R</i><i class="f">R</i><i></i></div>
    <div class="tp-kb"><i>Q</i><i class="c">T</i><i class="p">E</i><i class="a">R</i><i>Y</i></div>
    <p>Texto <span>e texto suave</span></p></div>`;
}

/** Campos de cor de um modo. */
const camposCores = (c, modo) => `<div class="cores">${CORES_TEMA.map(([k, nome]) =>
  `<label class="cor"><input type="color" value="${esc(c[k])}" data-cor="${modo}.${k}"><span>${nome}</span></label>`).join('')}</div>`;

/** Editor de um tema (novo ou existente). */
function editorTemaHtml() {
  const t = editandoTema;
  const avisos = [...avisosContraste(t.claro, 'Claro'), ...avisosContraste(t.escuro, 'Escuro')];
  return `<section class="blk" id="editorTema">
    <div class="blk-h"><h2>${t.novo ? 'Nova aparência' : `Editar: ${esc(t.nome)}`}</h2><button class="btn sm" data-tema-cancelar>Cancelar</button></div>
    <div class="form">
      <div class="cols">
        <label class="fld">Nome<input type="text" maxlength="24" data-tema-nome value="${esc(t.nome)}" placeholder="Ex.: Natal"></label>
        <label class="fld">Identificador <small>(não muda depois)</small><input type="text" maxlength="24" data-tema-id value="${esc(t.id)}"${t.novo ? '' : ' disabled'} placeholder="natal"></label>
        <label class="fld">Cor de identidade <small>(selo no online)</small><input type="color" data-tema-marca value="${esc(t.marca)}"></label>
      </div>
      <label class="fld">Descrição <small>(aparece no jogo, na lista de aparências)</small><input type="text" maxlength="80" data-tema-desc value="${esc(t.descricao || '')}" placeholder="Ex.: Vermelho e verde, com neve"></label>
      ${t.novo ? `<label class="fld">Começar das cores de<select data-tema-base>${Object.entries(BASES_TEMA).map(([id, b]) => `<option value="${id}">${b.nome}</option>`).join('')}</select></label>` : ''}
      <div class="tema-ed">
        <div><h3>Claro</h3>${camposCores(t.claro, 'claro')}${previaTema(t.claro, 'claro')}</div>
        <div><h3>Escuro</h3>${camposCores(t.escuro, 'escuro')}${previaTema(t.escuro, 'escuro')}</div>
      </div>
      <div id="avisosTema">${avisos.length ? `<ul class="warns">${avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="ok-line">Contraste bom no claro e no escuro.</p>'}</div>
      <div class="row"><button class="btn pri" data-tema-salvar>${t.novo ? 'Criar aparência' : 'Salvar'}</button>
        <span class="note">Depois, em Jogo → Insígnias, escolha qual insígnia libera esta aparência.</span></div>
    </div>
  </section>`;
}

/** Identificador a partir do nome: "Natal Neve" → "natal-neve". */
const slug = nome => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);

/** Atualiza só a prévia e os avisos (sem redesenhar os campos, para não perder o foco). */
function atualizarPreviaTema() {
  const ed = $('#editorTema');
  if (!ed) return;
  ed.querySelectorAll('.tema-ed > div').forEach((col, i) => {
    const modo = i ? 'escuro' : 'claro';
    col.querySelector('.tema-prev').outerHTML = previaTema(editandoTema[modo], modo);
  });
  const avisos = [...avisosContraste(editandoTema.claro, 'Claro'), ...avisosContraste(editandoTema.escuro, 'Escuro')];
  $('#avisosTema').innerHTML = avisos.length ? `<ul class="warns">${avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="ok-line">Contraste bom no claro e no escuro.</p>';
}

secao({
  id: 'aparencias', grupo: 'Jogo', nome: 'Aparências', icone: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.3"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="15.5" cy="10" r="1.3"/><path d="M12 21a3 3 0 0 1 0-6h2"/>',
  ver: dono,
  async carregar() {
    const [{ data, error }, { data: ins }] = await Promise.all([chamar('aparencias'), chamar('admin_insignias')]);
    if (error || !Array.isArray(data)) return falhou('as aparências', error);
    aparencias = data;
    const usadaPor = id => (Array.isArray(ins) ? ins : []).filter(i => i.v === id || i.visual === id).map(i => `${esc(i.i)} ${esc(i.n)}`).join(', ');
    const item = a => `<div class="item" data-tema="${esc(a.id)}">
      <div class="item-h"><span class="sw" style="background:${esc(a.claro.bg)};border-color:${esc(a.marca)}">${['ok', 'mid', 'no'].map(k => `<i style="background:${esc(a.claro[k])}"></i>`).join('')}</span>
        <b>${esc(a.nome)}</b><small class="note">${esc(a.id)}</small></div>
      <div class="note">${esc(a.descricao || 'sem descrição')} · ${usadaPor(a.id) ? `liberada por ${usadaPor(a.id)}` : 'nenhuma insígnia libera ainda'}</div>
      <div class="row"><button class="btn sm" data-tema-editar>Editar</button><button class="btn sm danger" data-tema-apagar>Apagar</button></div></div>`;
    mostrar(`${cabecalho('Aparências', 'Temas novos para o jogo, sem precisar publicar versão. Cada um tem cores para o modo claro e o escuro.',
      editandoTema ? '' : '<button class="btn pri" data-tema-novo>Nova aparência</button>')}
      ${editandoTema ? editorTemaHtml() : ''}
      ${bloco('Criadas no painel', data.length ? `<div class="items">${data.map(item).join('')}</div>` : '<p class="note">Nenhuma ainda. As embutidas (Papel, Clássico, Terminal, Dourado, Aurora, Prancheta, Equipe e Realeza) continuam no jogo.</p>')}`);
  },
  digitar(e) {
    if (!editandoTema) return;
    const cor = e.target.dataset.cor;
    if (cor) { const [modo, k] = cor.split('.'); editandoTema[modo][k] = e.target.value; return atualizarPreviaTema(); }
    if ('temaNome' in e.target.dataset) {
      editandoTema.nome = e.target.value;
      if (editandoTema.novo && !editandoTema.idManual) $('[data-tema-id]').value = editandoTema.id = slug(e.target.value);
    }
    if ('temaId' in e.target.dataset) { editandoTema.id = e.target.value; editandoTema.idManual = true; }
    if ('temaDesc' in e.target.dataset) editandoTema.descricao = e.target.value;
    if ('temaMarca' in e.target.dataset) editandoTema.marca = e.target.value;
  },
  mudar(e) {
    if (!('temaBase' in e.target.dataset)) return;
    const b = BASES_TEMA[e.target.value];
    editandoTema = { ...editandoTema, marca: b.marca, claro: { ...b.claro }, escuro: { ...b.escuro } };
    this.carregar();
  },
  async agir(evento) {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    const d = alvo.dataset, item = alvo.closest('[data-tema]');
    const a = item && aparencias.find(x => x.id === item.dataset.tema);
    if ('temaNovo' in d) {
      const b = BASES_TEMA.papel;
      editandoTema = { novo: true, id: '', nome: '', descricao: '', marca: b.marca, claro: { ...b.claro }, escuro: { ...b.escuro } };
      return this.carregar();
    }
    if ('temaCancelar' in d) { editandoTema = null; return this.carregar(); }
    if ('temaEditar' in d) {
      editandoTema = { novo: false, id: a.id, nome: a.nome, descricao: a.descricao, marca: a.marca, claro: { ...a.claro }, escuro: { ...a.escuro } };
      await this.carregar();
      return $('#editorTema').scrollIntoView({ behavior: 'smooth' });
    }
    let r;
    if ('temaSalvar' in d) {
      const t = editandoTema;
      ({ data: r } = await chamar('admin_aparencia_salvar', { id: t.id, nome: t.nome, descricao: t.descricao || null, claro: t.claro, escuro: t.escuro, marca: t.marca }));
      if (r && !r.erro) editandoTema = null;
    } else if ('temaApagar' in d) {
      const ok = await confirmar({ titulo: `Apagar a aparência "${a.nome}"?`, sim: 'Apagar', perigo: true,
        texto: 'Quem estiver usando volta para Papel e tinta, e as insígnias que a liberavam ficam sem aparência. Não dá para desfazer.' });
      if (!ok) return;
      ({ data: r } = await chamar('admin_aparencia_apagar', { id: a.id }));
    } else return;
    if (!r || r.erro) return avisarErro(r, { dados: 'Confira: nome de 2 a 24 letras e identificador só com letras minúsculas, números e hífen (3 a 24, começando com letra).', nome_em_uso: 'Esse identificador é de uma aparência embutida. Escolha outro.' });
    this.carregar();
  },
});
