# Painel e finanças

Painel de administração (`painel.html`, `js/painel/*.js`). Índice geral em `../GUIA.md`. O que cada
aba faz para a equipe está em `supabase/LEIAME.md` (seção Painel).

## Decisões já tomadas

- Finanças no painel (grupo "Finanças", só o dono; nenhum cargo da equipe vê, nem com permissão).
  Arquivos: `financas.js` (funções comuns e Resumo), `lancamentos.js`, `contas.js`, `balanco.js`,
  `apoios.js`, `promocoes.js`. O painel não lê banco do AdSense nem do banco: só o que é lançado ali.
  - Entradas: apoios (`privado.apoios`, registrados pelo ID), AdSense (`financas` 'anuncios', um
    por mês, o mês em que pagou) e outras receitas (`financas` 'receita'). Saídas: custos
    (`financas` 'custo', com categoria e frequência uma vez/mensal/anual).
  - Resumo: mês (entradas, saídas, lucro, meta de entradas do mês, que não carrega prejuízo de
    outros meses), ano até agora (e quanto falta para fechar o ano no zero), próximo mês (faixa com
    3 meses de histórico), gráfico e tabela dos últimos 12 meses, e contas que pedem atenção.
  - Lançamentos: lançar, corrigir (`admin_financas_editar`, o tipo não muda; AdSense não pode cair
    num mês já lançado), apagar, filtrar (período, entradas/saídas, categoria, busca) e baixar CSV
    (";" e BOM, abre no Excel em português). Apoios aparecem na lista, mas só se mexe em Apoios.
  - Contas a pagar (`privado.contas_fixas`): lembrete do que precisa ser pago, com categoria,
    renovação calculada sozinha, aviso 7 dias antes e cobertura (mensais × receita do mês, anuais ×
    do ano, de uma vez × lucro acumulado). "Paguei" (`admin_conta_paguei`) lança o custo de hoje
    com a categoria e a frequência da conta e marca o vencimento (`pago`); vencimento passado sem
    "Paguei" fica em vermelho e em "Precisa de atenção" por até 30 dias (`privado.falta_lancar`).
    As contas NÃO entram no resultado sozinhas (sem lançamento automático: assinatura cancelada
    ou com preço novo viraria gasto que não aconteceu).
  - Balanço: período, categorias com desmarcar (só na tela, `painel:balancoFora`), anuais
    diluídos em 12 meses (só os de frequência anual; `painel:balancoDiluir`, ligado de início),
    tabelas por mês, trimestre e ano com acumulado, e previsão para o fim do mês, do trimestre e do
    ano. Dados: `admin_extrato(de, ate)`.
  - Apoios: registrar Pix, apoiadores e o preço normal de "sem anúncios" (`admin_apoio_preco(preco)`).
  - Promoções (`privado.promocoes`, uma por período, sem sobrepor, até 60 dias): datas, desconto ou
    preço (um calcula o outro), nome e o aviso especial no jogo. `preco_apoio` devolve o preço do
    momento, `aviso` (promoção no ar com texto) e `previa` (aviso antecipado de 0 a 7 dias, padrão 0;
    texto próprio, visual calmo, preço não muda). No jogo (`js/promocao.js`, desenho em
    `js/faixa-promocao.js`, também usado na prévia do painel; visual em `css/promocao.css`): faixa
    tipo cupom com selo, a linha fixa "Sem anúncios para sempre" (diz o que é, seja qual for o texto), seta "Ver oferta" sempre à vista (no celular só a seta), "Últimas horas!" em vermelho na contagem a menos de 24h do fim, preço normal riscado e o da promoção em vermelho pulsando (parado na prévia), animação festa/brilho/simples (só transform/opacity; parada com "Reduzir
    animações"), contagem regressiva opcional; some durante a partida e volta no fim; fechar esconde
    aquela fase (`promoFechada`); contas sem anúncios não veem; tocar abre Apoiar com "Sem anúncios".
    `promo_evento` conta visto/clique/fechou uma vez por aparelho (`promoEventos`), só da que está no ar.
    Painel: destaque "Agora" com números, prévia ao vivo, criar/editar/encerrar/apagar, lista com
    efeito (apoios/dia ÷ 30 dias antes). Aviso antecipado: 1–2 dias em datas especiais; nas comuns, só no dia.
  - Meses são os do calendário (Brasília); não há fechamento de mês manual.

### Jeito do painel

- Sem `alert`, `confirm` nem `prompt` (o teste de qualidade confere): erro junto do campo
  (`erroNoCampo`, com `aria-invalid`), aviso no canto que some sozinho (`avisar`, em `#avisosPainel`)
  e confirmação numa janela própria (`confirmar`, um `<dialog>`), que diz o que vai sumir; "perigo"
  pinta o botão de vermelho. Nos testes, `_aceitar_confirmacoes` (`testes/teste_servidor.py`)
  responde sozinho.
- Lançamentos: campos com rótulo, o tipo (Custo, AdSense, Outra receita) num segmento e a data
  também por extenso ("ter., 15/12"). No celular, atalhos para as seções num menu de baixo.
- Avisos: alerta de pontuação logo abaixo do campo (`alertasPontuacao`, em `js/painel/avisos.js`):
  espaço antes de "!", "?", ":" ou ";" e pontuação repetida. Não impede publicar.

### Erros e limites

- Erros automáticos (`js/servidor.js`, "ERROS AUTOMÁTICOS"): erro de programação em arquivo do
  jogo vai para `registrar_erro` (mensagem, arquivo:linha, versão, tipo de aparelho; nada da
  pessoa), no máximo 5 por sessão e 20 por dia por aparelho; falhas de rede ficam de fora. No
  servidor, iguais se juntam por versão e somem 30 dias depois. Painel → Erros do jogo (só o
  dono) e aviso em "Precisa de atenção" quando aparece erro novo em 24 h. Depois de publicar a
  correção, marque "Resolvido".
- Painel → Sistema → Limites grátis: banco e contas ativas (Supabase) e pedidos do dia ao
  servidor de salas (estimativa dele mesmo, `/uso`), contra os planos grátis. É alerta, não a
  conta oficial.
