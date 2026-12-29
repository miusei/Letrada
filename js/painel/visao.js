/* PAINEL · Visão geral: o que precisa de atenção hoje, com atalhos para cada seção. */

const DIAS_ALERTA_PALAVRAS = 75;   // avisa quando a lista de Palavras do dia está perto de acabar
const DIAS_ALERTA_COPIA = 14;      // avisa quando a última cópia baixada pelo painel ficou velha

/** Há quantos dias foi uma data (null se nunca). */
const diasDesde = d => (d ? Math.floor((Date.now() - new Date(d)) / 864e5) : null);

/** Cartão da visão geral: número grande, legenda e atalho opcional para uma seção. */
const cartao = (valor, legenda, ir, alerta) => `<button class="kpi${alerta ? ' alerta' : ''}"${ir ? ` data-ir="${ir}"` : ' disabled'}>
    <b>${valor}</b><span>${legenda}</span>${ir ? icone('<path d="M9 6l6 6-6 6"/>') : ''}</button>`;

secao({
  id: 'visao', grupo: 'Geral', nome: 'Visão geral', icone: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/>',
  ver: () => !!acesso,
  async carregar() {
    const { data: v, error } = await chamar('admin_visao');
    if (error || !v || v.erro) return falhou('a visão geral', error);
    const pendencias = [];
    if (pode('apelidos') && v.denuncias) pendencias.push(['moderacao', `${plural(v.denuncias, 'apelido denunciado', 'apelidos denunciados')} esperando decisão`]);
    if (pode('mensagens') && v.mensagens) pendencias.push(['mensagens', `${plural(v.mensagens, 'mensagem nova', 'mensagens novas')} de jogadores`]);
    if (v.dono && v.erros_novos) pendencias.push(['erros', `${plural(v.erros_novos, 'erro novo', 'erros novos')} no jogo nas últimas 24 h`]);
    if (v.dono && v.dias_restantes < DIAS_ALERTA_PALAVRAS) pendencias.push(['sistema', `Faltam ${v.dias_restantes} dias de Palavras do dia: faça a continuação`]);
    const semLimpeza = diasDesde(v.ultima_limpeza);
    if (v.dono && (semLimpeza === null || semLimpeza > 2)) pendencias.push(['sistema', semLimpeza === null ? 'A limpeza diária ainda não rodou (confira o Cron do Supabase)' : `A limpeza diária não roda há ${semLimpeza} dias`]);
    const semCopia = diasDesde(v.ultima_copia);
    if (v.dono && (semCopia === null || semCopia > DIAS_ALERTA_COPIA)) pendencias.push(['sistema', semCopia === null ? 'Nenhuma cópia de segurança baixada pelo painel ainda' : `Última cópia de segurança há ${semCopia} dias`]);
    for (const c of v.contas_vencendo || []) {             // só o dono recebe (contas a pagar, aba Apoios)
      pendencias.push(['contas', c.lancar ? `${c.nome} venceu e falta lançar como pago (${reais(c.valor)})` : `${c.nome} ${quandoRenova(c.dias, false)} (${reais(c.valor)})`]);
    }
    if (v.dono) {   // plano grátis perto do teto: avisa qual serviço é (detalhe em Sistema → Limites grátis)
      const [{ data: s }, uso] = await Promise.all([chamar('admin_sistema'), usoDasSalas()]);
      if (s && !s.erro) {
        for (const l of limitesProximos(s, uso)) {
          pendencias.push(['sistema', `${l.servico}: ${l.alvo} em ${l.pct}% do limite grátis (${l.detalhe})`]);
        }
      }
    }
    mostrar(`${cabecalho('Visão geral', 'O que está acontecendo no Letrada agora e o que precisa de você.')}
      ${bloco('Precisa de atenção', pendencias.length
        ? `<ul class="todo">${pendencias.map(([ir, texto]) => `<li><button data-ir="${ir}">${esc(texto)}${icone('<path d="M9 6l6 6-6 6"/>')}</button></li>`).join('')}</ul>`
        : '<p class="ok-line">Tudo em dia. 🎉</p>')}
      ${bloco('Hoje', `<div class="kpis">
        ${cartao(v.pessoas_hoje, 'pessoas abriram o jogo', pode('numeros') ? 'numeros' : null)}
        ${cartao(v.partidas_hoje, 'Palavras do dia terminadas (com conta)', pode('numeros') ? 'numeros' : null)}
        ${cartao(v.contas, 'contas Google', pode('apelidos') || pode('insignias') ? 'jogadores' : null)}
        ${cartao(v.torneios_abertos, `torneios abertos${v.torneios_breve ? ` · ${v.torneios_breve} em breve` : ''}`, v.dono ? 'torneios' : null)}
        ${cartao(v.avisos_no_ar, 'avisos no ar', pode('anuncios') ? 'avisos' : null)}
        ${v.dono ? cartao(v.dias_restantes, 'dias de Palavras do dia na lista', 'sistema', v.dias_restantes < DIAS_ALERTA_PALAVRAS) : ''}
      </div>`)}`);
  },
});
