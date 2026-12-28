/* =====================================================================
   NOVIDADES
   Para anunciar uma atualização, acrescente um item NO TOPO da lista.

   - data:   dia do anúncio, 'AAAA-MM-DD'. Para uma segunda novidade no
             mesmo dia, acrescente um número: '2026-12-10 2'. Quem ainda não viu a novidade
             mais recente recebe o aviso sozinho, no máximo uma vez por dia
             (horário de Brasília). O botão de novidades no topo abre a
             lista quando a pessoa quiser.
   - titulo: uma linha curta.
   - itens:  o que mudou, uma frase por item.

   Quem abre o jogo pela primeira vez vê o "Como jogar", não as novidades.
   ===================================================================== */

const NOVIDADES = [
  {
    data: '2026-12-28 02',
    titulo: 'Cada festa do seu jeito',
    itens: [
      'Os temas das datas comemorativas ganharam teclado, cenário, carimbo e comemoração próprios.',
      'O primeiro é o Ano Novo, no dia 31. O Natal e o Fim da 6x1 também mudaram.',
    ],
  },
  {
    data: '2026-12-28 01',
    titulo: 'Temas com casas próprias',
    itens: [
      'Nos temas das datas comemorativas de 2027, as casas do tabuleiro ganham forma própria. O primeiro é o Carnaval, em fevereiro.',
      'O Dourado, dos apoiadores, ganhou placas e letras em folha de ouro.',
      'No Terminal, os botões de dica não encostam mais em "Nova partida" no celular.',
    ],
  },
  {
    data: '2026-12-26 01',
    titulo: 'Sobrevivência no Speedrun',
    itens: [
      'Novo no Speedrun: Sobrevivência. As palavras vêm sem parar até você errar uma.',
      'O recorde é quantas palavras você acertou; no empate, vale o menor tempo médio.',
      'Tocar no nome de um amigo agora abre o cartão dele.',
    ],
  },
  {
    data: '2026-12-25 03',
    titulo: 'Amigos e conta num lugar só',
    itens: [
      'Amigos e conta agora reúne tudo da sua conta, e as Configurações ficaram mais enxutas.',
      'A lista de amigos ganhou uma tela própria, com busca e os pedidos enviados guardados embaixo.',
      'Cada conta pode ter até 50 amigos.',
      'O Speedrun ficou mais arrumado no computador: o cronômetro fica na coluna da esquerda e o tabuleiro ganhou espaço.',
      'Os sons ao digitar agora vêm ligados (dá para desligar em Aparência).',
    ],
  },
  {
    data: '2026-12-25 02',
    titulo: 'Notificações',
    itens: [
      'Novo em Configurações, no bloco Notificações: um aviso à meia-noite quando sai a Palavra do dia nova.',
      'Com conta, dá para receber também os pedidos de amizade, os pedidos aceitos e as respostas da equipe, mesmo com o jogo fechado.',
      'Quando um amigo te chamar para jogar, a notificação chega na hora (é o mesmo botão dos pedidos de amizade).',
      'Cada uma liga e desliga à parte, e todas começam desligadas.',
    ],
  },
  {
    data: '2026-12-25 01',
    titulo: 'Janelas no visual novo',
    itens: [
      'As Configurações agora ficam numa lista só, com atalhos no alto para cada parte.',
      'Em Conquistas, "Quase lá" mostra as que estão mais perto, com uma barra de quanto falta.',
      'Amigos e conta ficam num lugar só: seu ID, seus amigos, os pedidos e as opções da conta.',
      'As perguntas antes de abandonar, apagar ou sair ficaram mais claras, com o botão em vermelho quando não dá para desfazer.',
      'Para mandar uma sugestão ou avisar de um erro, toque em "Fale com a gente", no menu ☰. Quando chega uma resposta, ele ganha uma bolinha.',
    ],
  },
  {
    data: '2026-12-24 21',
    titulo: 'Visual novo',
    itens: [
      'Os modos de jogo agora ficam em cartões, separados em Todo dia, À vontade e Com amigos: é só tocar no botão do modo, no alto.',
      'O topo ficou mais limpo: Nova partida, Novidades, Como jogar, Aparência e Configurações estão no menu ☰, com uma bolinha quando há novidade.',
      'No celular, o tabuleiro ficou maior, e as dicas viraram botões pequenos ao lado de Nova partida.',
      'O fim da partida ficou mais curto: o resultado e os botões à vista, e o significado e as estatísticas a um toque.',
      'No computador, uma coluna ao lado do tabuleiro mostra o resumo do dia e o ranking de hoje.',
      'O jogo abre mais rápido.',
    ],
  },
  {
    data: '2026-12-24 15',
    titulo: 'Mais fácil de ler e de jogar',
    itens: [
      'Alto contraste agora vale em todos os temas, e as letras das casas, das teclas e dos textos ficaram mais legíveis.',
      'Texto grande ficou maior e respeita o tamanho de letra escolhido no celular.',
      'No celular, o botão Compartilhar abre as opções do aparelho, e a janela do fim da partida ficou mais clara, com a resposta à vista quando não dá certo.',
      'Trocar o número de letras não perde mais a partida: ela fica guardada e volta quando você escolhe o mesmo tamanho. A primeira dica pergunta antes de gastar uma tentativa.',
      'No online, quem entra pelo link da sala escolhe o nome antes de entrar.',
      'O jogo abre mais rápido e sem a tela pular enquanto carrega.',
    ],
  },
  {
    data: '2026-12-24 10',
    titulo: 'Speedrun e celular com mais espaço',
    itens: [
      'Novo modo Speedrun, em Outros modos: corra contra o relógio com 1, 5 ou 10 palavras, ou veja quantas acerta em 3 minutos. O tempo começa na primeira letra, com divisões, comparação com o seu recorde e divisões de ouro.',
      'No celular, o tabuleiro ficou maior: o topo está mais enxuto e os avisos aparecem por cima, sem empurrar o jogo.',
      'No online, a linha da sala não corta mais no celular e os pontos de cada rodada aparecem no placar de quem pontuou.',
      'Correção: a Palavra do dia jogada logo ao abrir o jogo, antes de a conta carregar, agora conta no ranking. Se a sua sessão terminar, o jogo avisa antes do primeiro palpite.',
      'Revisamos a lista de palavras e tiramos termos ofensivos.',
    ],
  },
  {
    data: '2026-12-21 11',
    titulo: 'Mais frases',
    itens: ['Trinta frases novas no Modo Frase, daquelas que todo mundo já ouviu por aí.'],
  },
  {
    data: '2026-12-21 10',
    titulo: 'Frase no modo difícil',
    itens: [
      'Com o Modo difícil ligado, o Modo Frase esconde a frase inteira, até as palavras curtas, e fica sem dicas.',
    ],
  },
  {
    data: '2026-12-21 01',
    titulo: 'Avisos de amizade',
    itens: [
      'Quando alguém manda um pedido de amizade para você, ou aceita o seu, aparece um aviso no jogo, com um atalho para a lista de amigos.',
      'Na lista de amigos, o nome aparece inteiro no celular, com a situação logo embaixo.',
    ],
  },
  {
    data: '2026-12-20 19',
    titulo: 'Temas liberados e frases explicadas',
    itens: [
      'Ganhou uma insígnia que libera um tema? Agora o aviso conta qual tema foi liberado, onde ele fica e já deixa usar na hora.',
      'No Modo Frase, o fim da partida explica o que a frase quer dizer.',
    ],
  },
  {
    data: '2026-12-20 17',
    titulo: 'Modo Frase, imagem e lembrete',
    itens: [
      'Modo Frase, em Outros modos: descubra um ditado ou uma frase conhecida, uma palavra por vez. Cada acerto entra na frase e ajuda na próxima.',
      'No fim da partida, "Compartilhar como imagem" cria um cartão com o seu resultado nas cores do seu tema, sem entregar a palavra.',
      'Lembrete diário, em Configurações: um aviso por dia, na hora que você escolher, só se ainda não jogou a Palavra do dia.',
    ],
  },
  {
    data: '2026-12-20 15',
    titulo: 'Sem anúncios para sempre',
    itens: [
      'Quem apoia o Letrada pelo Pix a partir de R$ 19,99, com o ID da conta no comentário, fica sem anúncios para sempre, além de ganhar a insígnia de Apoiador e o tema Dourado.',
      'Na janela de apoio, escolha "Sem anúncios" e o Pix já vem com o valor preenchido.',
    ],
  },
  {
    data: '2026-12-20 13',
    titulo: 'Anúncios discretos',
    itens: [
      'Para o Letrada continuar gratuito, vão aparecer alguns anúncios, sempre fora da partida: abaixo do resultado, das estatísticas e do ranking, e no painel lateral do computador.',
      'Nenhum anúncio abre por cima do jogo, aparece no meio da partida ou troca sozinho.',
    ],
  },
  {
    data: '2026-12-20',
    titulo: 'Prancheta com assinatura',
    itens: [
      'Quem tem o tema Prancheta agora digita a lápis: o palpite vira tinta quando é enviado.',
      'A vitória na Prancheta ganha o carimbo "Projeto aprovado", com o número da revisão e a data.',
      'A mesa da Prancheta leva a sua assinatura: a nota de agradecimento com o seu apelido e, em telas grandes, a legenda da prancha com o seu ID.',
    ],
  },
  {
    data: '2026-12-19 24',
    titulo: 'Conta num lugar só e Prancheta mais viva',
    itens: [
      'Tudo o que é da sua conta (perfil, amigos, insígnias, apelido e sair) agora fica na janela "Sua conta", e as Configurações ficaram mais curtas.',
      'O tema Prancheta ganhou vida: régua T deslizando, compasso girando, esquadro, lápis passeando pelas notas e pontos de encaixe piscando.',
      'Na Palavra do dia, quem está sem conta vê um aviso discreto de como aparecer no ranking.',
    ],
  },
  {
    data: '2026-12-19 23',
    titulo: 'Endereço novo e temas mais organizados',
    itens: [
      'O Letrada agora mora em jogueletrada.com.br. Quem abrir pelo endereço antigo é levado para lá com o progresso junto.',
      'Os temas ganharam uma janela só deles, em Aparência, para caber todos com folga.',
      'O tema Dourado, dos apoiadores, aparece na lista para todos: dá para ver como fica antes de apoiar.',
      'A janela de apoio ficou mais compacta e cabe inteira na tela, com o aviso da insígnia logo no começo.',
      'O botão de apoio voltou ao topo também no celular.',
    ],
  },
  {
    data: '2026-12-19 17',
    titulo: 'Online mais firme',
    itens: [
      'As salas online agora passam por um servidor próprio: conectam no 4G, no Wi-Fi do trabalho ou da faculdade e em qualquer rede.',
      'Caiu a internet no meio da partida? Ao voltar, você entra de novo na mesma sala sozinho.',
      'Novo botão "Sair da sala", sempre à mão durante a partida online.',
      'Com conta, seu apelido já aparece como nome na sala.',
      'A sala fecha sozinha quando um jogador sai, quando ninguém joga por 10 minutos ou depois de 30 minutos de partida.',
      'Na troca de vez, o tema de um jogador se desfaz suavemente no do outro.',
      'Com conta, você aparece com seu apelido, e tocar no nome do outro jogador abre o perfil dele, com o botão de adicionar aos amigos.',
      'Recarregou a página ou o celular fechou o jogo no meio da partida? Ao abrir de novo, você volta para a mesma sala.',
      'Reações rápidas (👏 😂 🔥…) e revanche: a próxima começa quando os dois aceitam, e a sala guarda o placar entre vocês.',
      'Com o jogo em outra aba, o título avisa quando chega a sua vez.',
      'Partida rápida e salas abertas: entre na sala de alguém que está esperando, ou abra a sua (com conta).',
      'A palavra das partidas online fica guardada no servidor até o fim: ninguém consegue espiar.',
      'A janela de sala ficou mais curta: criar a sala abre uma tela própria.',
    ],
  },
  {
    data: '2026-12-18 8',
    titulo: 'Sábado de folga',
    itens: [
      'Novo tema "Fim da 6x1", liberado para todo mundo: um amanhecer para comemorar a escala 5x2, em vigor desde 16/12/2026.',
      'Em Aparência, os temas agora aparecem em grupos e só os que você já tem.',
      'As insígnias da sua conta ganharam uma janela própria, mais fácil de escolher e ordenar.',
    ],
  },
  {
    data: '2026-12-18 7',
    titulo: 'Um ano inteiro de festa',
    itens: [
      'Em 2027, as principais datas comemorativas vão ganhar tema animado e insígnia própria, de Carnaval a Ano Novo.',
      'Jogue a Palavra do dia com sua conta no dia da festa para ganhar a insígnia daquele ano e ficar com o tema para sempre.',
      'Cada ano tem os seus temas: quem pegou o de 2027 tem uma lembrança que não volta.',
    ],
  },
  {
    data: '2026-12-18 6',
    titulo: 'Os temas ganharam vida',
    itens: [
      'Cada tema agora tem seus próprios efeitos: manchas de nanquim no Papel e tinta, aurora boreal, letras caindo no Terminal e muito mais. O Clássico continua limpo, para quem prefere.',
      'No Natal, o trenó do Papai Noel cruza o céu na frente da lua de vez em quando.',
      'Prancheta (Beta tester) e Dourado (Apoiador) ficaram especiais: réguas que seguem o dedo e notas a lápis em um; feixes de luz, folhas de ouro e medalhão no outro.',
      'Em Aparência, passe o mouse ou segure o dedo sobre um tema para ver como fica.',
      'Temas pensados para a noite, como Terminal e Ano Novo, ficam sempre no modo escuro.',
      'Com Reduzir animações ligado, os efeitos ficam parados, mas o tema continua bonito.',
    ],
  },
  {
    data: '2026-12-18 5',
    titulo: 'No online, cada um com seu tema',
    itens: [
      'Na vez de cada jogador, a tela muda para o tema dele: fundo, botões, efeitos e a moldura do tabuleiro.',
      'O verde e o amarelo das letras jogadas continuam os seus, para a partida ficar fácil de ler.',
      'Prefere ficar sempre com o seu tema? Desligue em Aparência.',
    ],
  },
  {
    data: '2026-12-18 4',
    titulo: 'Mais rápido, modo difícil e acabamento',
    itens: [
      'O jogo abre até 3 vezes mais rápido no celular e, depois da primeira vez, quase na hora, mesmo com internet fraca.',
      'Novo modo difícil, em Configurações → Geral: toda letra descoberta precisa entrar nos próximos palpites. Quem acerta nele compartilha com um *.',
      'Digitar de novo uma palavra que você já tentou não gasta mais a tentativa.',
      'O Como jogar ficou mais direto, e as janelas com abas não mudam mais de tamanho.',
      'Quer a insígnia de Apoiador? Na janela de apoio, copie seu ID e escreva no comentário do Pix.',
    ],
  },
  {
    data: '2026-12-17 1',
    titulo: 'Natal e Ano Novo no Letrada',
    itens: [
      'Jogue a Palavra do dia com sua conta em 24 ou 25/12 e ganhe a insígnia 🎄 Natal, com um tema animado de neve e pisca-pisca.',
      'Em 31/12 ou 1º/1, a insígnia 🎆 Ano Novo libera um tema com céu estrelado e fogos.',
      'Nesses dias, os temas ligam sozinhos para todo mundo. Prefere outro? É só escolher em Aparência.',
      'Com Reduzir animações ligado, os temas ficam parados, mas continuam enfeitados.',
    ],
  },
  {
    data: '2026-12-16 7',
    titulo: 'Chame os amigos para jogar',
    itens: [
      'Na lista de amigos, o botão Jogar cria a sala e chama o amigo na hora, se ele estiver com o jogo aberto.',
      'Ao criar uma sala, Enviar link manda um convite pelo WhatsApp ou onde quiser: quem toca no link já entra na sala.',
      'Na lista de amigos, a bolinha verde mostra quem está online agora. Para ficar invisível, desligue em Configurações.',
    ],
  },
  {
    data: '2026-12-16 6',
    titulo: 'Conquistas no seu cartão',
    itens: [
      'Com conta, suas 3 conquistas de nível mais alto aparecem no seu cartão, quando alguém toca no seu nome no ranking.',
    ],
  },
  {
    data: '2026-12-16 5',
    titulo: 'Mais vida nas partidas',
    itens: [
      'O jogo abre com o tabuleiro caindo no lugar, e cada partida nova começa numa onda de casas.',
      'Mudar o número de letras, errar uma palavra e acertar ganharam animação, com confete na vitória.',
      'Trocar de tema ou de claro/escuro agora espalha o visual novo a partir do toque.',
      'Quem prefere sem movimento: Configurações → Acessibilidade → Reduzir animações desliga tudo.',
    ],
  },
  {
    data: '2026-12-16 3',
    titulo: 'Conquistas',
    itens: [
      'Metas que você ganha jogando, em Estatísticas → Conquistas: coleção, sequência, vitórias, temas e mais.',
      'Cada conquista sobe de nível, de Bronze a Lendário, e mostra quanto falta para o próximo.',
      'O que você já tinha feito antes entra sozinho, e um nível conquistado não se perde.',
      'Três grupos: Palavra do dia, outros modos e partidas com amigos (coop e versus).',
    ],
  },
  {
    data: '2026-12-16 2',
    titulo: 'Sua coleção de palavras',
    itens: [
      'Cada Palavra do dia que você termina entra na sua coleção, em Estatísticas → Coleção.',
      'Toque numa palavra para ver o significado e o dia em que ela saiu. As que escaparam ficam apagadinhas.',
      'Com conta Google a coleção vai junto para qualquer aparelho; sem conta, use Guardar progresso para não perder.',
    ],
  },
  {
    data: '2026-12-16 1',
    titulo: 'Enquetes e avisar erros',
    itens: [
      'Os avisos agora podem ser enquetes: toque numa opção para votar e dê sua opinião sobre o futuro do jogo.',
      'Achou algo errado numa palavra? O fim da partida tem um atalho para avisar, já com a palavra preenchida.',
      'O Como jogar e a coluna do computador também têm o atalho para mandar sugestões e erros.',
    ],
  },
  {
    data: '2026-12-15 5',
    titulo: 'Aparências novas a caminho',
    itens: [
      'O jogo agora recebe aparências especiais criadas pela equipe, sem precisar atualizar.',
      'Elas são liberadas por insígnias: fique de olho nos torneios.',
    ],
  },
  {
    data: '2026-12-15 4',
    titulo: 'Seu tema no online',
    itens: [
      'No versus e no jogar junto online, o placar mostra o tema de cada jogador, com a cor dele.',
      'Cada um continua vendo o tabuleiro com o próprio tema: o do outro aparece só no selo.',
    ],
  },
  {
    data: '2026-12-15 3',
    titulo: 'Ajustes e acabamento',
    itens: [
      'Quadro de avisos: os avisos do jogo ficam junto das novidades para reler quando quiser.',
      'Quadra e Dupla no celular usam a tela toda, com peças maiores.',
      'Significado também para palavras no plural, no feminino e verbos conjugados (MAPAS mostra o de MAPA).',
      'Símbolos de acessibilidade maiores e diferentes: ✓ na posição certa e ⇄ em outra posição.',
      'Apagar estatísticas e sair do versus no meio agora pedem confirmação.',
      'Versus no computador com o placar arrumado, e os pontos só aparecem depois de as letras virarem.',
      'Nova insígnia β Beta tester, para quem testou o Letrada antes do lançamento, com a aparência exclusiva Prancheta.',
    ],
  },
  {
    data: '2026-12-15 2',
    titulo: 'Torneios de cara nova',
    itens: [
      'Cartões com prazo, jogadores, prêmio e uma barra com o seu progresso.',
      'Pódio na classificação e chaveamento com linhas ligando cada confronto.',
      'Para ser justo com todos: cada jogador recebe as palavras do torneio numa ordem própria, e só participa quem já tinha conta antes do início.',
      'No chaveamento entre amigos, cada confronto tem a sua própria palavra.',
    ],
  },
  {
    data: '2026-12-15',
    titulo: 'Torneios',
    itens: [
      'Novo menu Torneios, em Outros modos, com três jeitos de disputar.',
      'Oficiais: todo mundo joga as mesmas palavras dentro do prazo, com classificação e insígnia de prêmio para o campeão.',
      'Entre amigos: crie uma chave de 4 ou 8, mande o código e dispute no mata-mata, cada um jogando quando puder.',
      'Neste aparelho: de 2 a 6 pessoas passando o celular, sem internet nem conta.',
    ],
  },
  {
    data: '2026-12-14 7',
    titulo: 'Insígnias com vantagens',
    itens: [
      'Toque no nome de alguém no ranking para ver o cartão do jogador, com as insígnias e o que cada uma significa.',
      'Algumas insígnias liberam aparências exclusivas: Dourado, Aurora, Equipe (da moderação) e Realeza (só do dono).',
      'Quem tem insígnia ganha comemoração nas cores dela ao acertar, e a casa selecionada na mesma cor.',
      'No fim da partida, Compartilhar fica sempre à mão.',
    ],
  },
  {
    data: '2026-12-14 6',
    titulo: 'Insígnias',
    itens: [
      'Agora algumas pessoas têm insígnias ao lado do nome no ranking, como a da equipe de moderação, e a linha delas ganha a cor da insígnia.',
      'Quem ganha uma insígnia recebe um aviso e escolhe até 3 para mostrar (ou nenhuma) em Configurações → Geral.',
      'Quando a moderação troca um apelido, a pessoa vê um aviso com o motivo.',
    ],
  },
  {
    data: '2026-12-14 5',
    titulo: 'Dicas mais claras',
    itens: [
      'Agora aparece quantas dicas você já usou e o motivo quando elas acabam.',
      'A conta de respostas possíveis leva em conta a dica do tema.',
      'O gráfico dos temas vai até a última tentativa das palavras mais longas.',
    ],
  },
  {
    data: '2026-12-14 4',
    titulo: 'Correções',
    itens: [
      'Mais nomes de pessoas saíram das respostas do Clássico.',
      'O número de tentativas diminui quando uma dica gasta uma, e o gráfico da Dupla e da Quadra vai até a última tentativa.',
      'Letras digitadas e ainda não enviadas continuam lá quando você troca de modo e volta.',
      'Corrigido o teclado que ficava com as cores da partida anterior.',
    ],
  },
  {
    data: '2026-12-14 3',
    titulo: 'Ajustes',
    itens: [
      'Trocar de modo no meio de uma partida não perde mais o jogo: ao voltar, ela continua de onde parou.',
      'Letras mais fáceis de ler nas peças amarelas, e teclado mais claro no modo escuro.',
      'Avisos aparecem sobre o tabuleiro, e a casa selecionada continua visível com a linha cheia.',
    ],
  },
  {
    data: '2026-12-14 2',
    titulo: 'Configurações mais organizadas',
    itens: [
      'As Configurações agora têm abas: Geral, Acessibilidade, Dados e Sobre.',
    ],
  },
  {
    data: '2026-12-14',
    titulo: 'Fale com a gente',
    itens: [
      'Achou um erro ou teve uma ideia? Agora dá para mandar direto pelo jogo, em Configurações → Enviar sugestão ou erro.',
      'Se a gente responder, a resposta aparece no seu jogo.',
    ],
  },
  {
    data: '2026-12-11 5',
    titulo: 'Troca de apelido',
    itens: [
      'Na primeira escolha do apelido, dá para corrigir uma vez nas 24 horas seguintes.',
      'Depois disso, o apelido pode mudar uma vez a cada 30 dias, para o ranking ficar fácil de acompanhar.',
    ],
  },
  {
    data: '2026-12-11 4',
    titulo: 'Amigos e ranking do mês',
    itens: [
      'Adicione amigos pelo ID (Configurações → Amigos) e veja só vocês na aba Amigos do ranking.',
      'Novo ranking do mês: os mesmos pontos da semana, do dia 1 até hoje.',
      'Mesmo fora do top 50, o ranking mostra a sua posição.',
    ],
  },
  {
    data: '2026-12-11 3',
    titulo: 'Seu ID e apelidos mais seguros',
    itens: [
      'Quem entra com Google ganha um ID único, como #7K3Q9P, em Configurações. Use para pedir ajuda.',
      'Apelidos ofensivos viram um apelido fofo, e dá para denunciar apelidos no ranking (⚑).',
      'No fim da Palavra do dia, o significado da palavra.',
    ],
  },
  {
    data: '2026-12-11 2',
    titulo: 'Começa pela Palavra do dia',
    itens: [
      'O jogo agora abre na Palavra do dia enquanto você não jogou a de hoje.',
      'Quer mais? No Clássico e nos outros modos não tem limite: jogue quantas partidas quiser.',
      'Janelas e menus abrem de um jeito mais suave.',
    ],
  },
  {
    data: '2026-12-11',
    titulo: 'Versão 1.3.0: ranking e login com Google',
    itens: [
      'A Palavra do dia agora é conferida no servidor: a palavra só aparece no fim, para ninguém espiar. Por isso esse modo precisa de internet.',
      'Entrando com Google (em Configurações), você aparece no ranking do dia, da semana e de sequências, com um apelido à sua escolha.',
      'Com a conta, seu progresso fica guardado na nuvem e vai com você para qualquer aparelho. Entrar é opcional: sem conta, tudo continua como antes.',
    ],
  },
  {
    data: '2026-12-10 7',
    titulo: 'Versão 1.2.0: verbetes',
    itens: [
      'Quando a resposta é uma palavra pouco comum, o fim da partida mostra o verbete: divisão silábica, significado, origem e sinônimos.',
      'São mais de 2 mil palavras, com textos do Wikcionário e link para a página completa.',
    ],
  },
  {
    data: '2026-12-10 6',
    titulo: 'Versão 1.1.0: guarde seu progresso',
    itens: [
      'Em Configurações → Dados → Guardar progresso, você baixa um arquivo ou copia um código com suas estatísticas, sequências e aparência.',
      'No outro aparelho, é só importar o arquivo ou colar o código. Não precisa de conta, e nada passa por servidor.',
    ],
  },
  {
    data: '2026-12-10 5',
    titulo: 'Versão 1.0.0 e aviso de atualização',
    itens: [
      'O jogo agora tem número de versão: ele aparece aqui e em Configurações → Sobre.',
      'Quando sair uma versão nova com o jogo aberto, aparece um aviso com o botão Atualizar. Sua partida fica salva.',
      'No online, o aviso espera a rodada acabar, e a sala avisa se vocês estiverem em versões diferentes.',
    ],
  },
  {
    data: '2026-12-10 4',
    titulo: 'Aparência: temas, animações e sons',
    itens: [
      'Novo menu em Configurações → Aparência, com prévia ao vivo.',
      'Tema Terminal: verde-fósforo, fonte de código e letras caindo ao fundo.',
      'Animações para escolher: Máquina de escrever, Teclado mecânico e Caligrafia.',
      'Sons opcionais, combinando com cada animação (desligados por padrão).',
    ],
  },
  {
    data: '2026-12-10 3',
    titulo: 'Dicas, versus e palavras',
    itens: [
      'Dicas mais úteis: "Eliminar letras" agora tira quatro das letras mais comuns, e cada dica mostra quantas respostas possíveis sobraram.',
      'No fim da partida aparece o resumo das dicas que você usou.',
      'Versus mais equilibrado: cada palpite rende no máximo 6 pontos de descoberta, e acertar cedo vale mais do que acertar no fim.',
      'Menos respostas estranhas: saíram verbos conjugados (como "direi" e "porei") e alguns nomes próprios.',
      'O jogo abre mais rápido no celular: as listas de 7 e 8 letras chegam depois, em segundo plano.',
    ],
  },
  {
    data: '2026-12-10 2',
    titulo: 'Cara nova: papel e tinta',
    itens: [
      'Visual novo, com cara de papel e tinta: letras que parecem peças, teclas que afundam ao toque e um logo próprio.',
      'Acertou? A partida ganha um carimbo. Errou? A resposta aparece escrita, letra por letra.',
      'Na Palavra do dia, sua sequência de dias aparece no fim da partida (e, no computador, num painel ao lado).',
      'Prefere o visual antigo? Ele continua em Configurações → Visual → Clássico.',
      'As estatísticas agora têm um seletor de modos, separado por grupos.',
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
    ],
  },
];
