/* =====================================================================
   NOVIDADES
   Para anunciar uma atualização, acrescente um item NO TOPO da lista.

   - data:   dia do anúncio, 'AAAA-MM-DD'. Quem ainda não viu a novidade
             mais recente recebe o aviso sozinho, no máximo uma vez por dia
             (horário de Brasília). O botão de novidades no topo abre a
             lista quando a pessoa quiser.
   - titulo: uma linha curta.
   - itens:  o que mudou, uma frase por item.

   Quem abre o jogo pela primeira vez vê o "Como jogar", não as novidades.
   ===================================================================== */

const NOVIDADES = [
  {
    data: '2026-12-10',
    titulo: 'Estatísticas organizadas',
    itens: [
      'Nas estatísticas, os modos agora ficam num seletor separado por grupos (Diário, Palavras e Temas), com quantos jogos você fez em cada um.',
      'Este aviso de novidades: ele aparece sozinho quando tem algo novo, no máximo uma vez por dia. Para rever, toque no alto-falante no topo da tela ou em Configurações → Sobre.',
    ],
  },
  {
    data: '2026-12-09',
    titulo: 'Dupla, Quadra e mais',
    itens: [
      'Novos modos Dupla e Quadra: duas ou quatro palavras com os mesmos palpites (em Outros modos → Várias palavras).',
      'No coop e no versus, também dá para jogar com 2 ou 4 palavras ao mesmo tempo, inclusive online.',
      'Palavra do dia: a mesma palavra para todo mundo, que muda à meia-noite (horário de Brasília).',
      'Botão "Nova partida" no fim de cada jogo.',
      'Lista de palavras revisada: menos nomes próprios e palavras estrangeiras pouco usadas.',
      'Dizem que algumas palavras escondem surpresas… 👀',
    ],
  },
];
