/**
 * Letrada — configurações que você pode editar sem mexer no resto do código.
 */

/* =====================================================================
   DOAÇÕES
   Preencha os campos abaixo e a área "Apoiar" aparece sozinha no jogo
   (botão de coração no topo e seção nas Configurações).
   Campos vazios ficam escondidos. Com tudo vazio, o jogo mostra
   "em breve" no lugar das formas de pagamento.
   ===================================================================== */
const DONATION = {
  /* semAnuncios: a oferta de pagar para tirar os anúncios (escolha "Sem anúncios" no Pix, faixa da
     promoção, texto do bloqueador). Desligada até os anúncios funcionarem; o apoio livre segue ligado.
     Para voltar, troque para true. */
  semAnuncios: false,

  /* Texto que aparece no topo da janela de apoio. */
  message: 'O Letrada é gratuito e feito por uma pessoa só. Se você curte o jogo, pode ajudar a mantê-lo no ar e a criar novos modos.',

  /* Pix. O jogo gera sozinho o QR Code e o "Pix copia e cola" a partir destes dados.
     key:  sua chave Pix (e-mail, telefone com +55, CPF/CNPJ só números, ou chave aleatória)
     name: nome de quem recebe, como está no banco (até 25 letras, sem acento é mais seguro)
     city: cidade de quem recebe (até 15 letras) */
  pix: {
    key: '61a13232-11bb-4ec7-9d54-1a6831335684',
    name: 'Letrada',
    city: '',
  },

  /* Outras formas de apoio. Cada item vira um botão que abre o link.
     Deixe a url vazia para esconder o botão. */
  links: [
    { label: 'PayPal', url: '' },
    { label: 'Ko-fi', url: '' },
    { label: 'Apoia.se', url: '' },
    { label: 'Livepix', url: '' },
  ],
};

/* Recado que aparece quando alguém digita MYUSEI. */
const DEV_MESSAGE = 'Oi! Aqui é o Raphael (Myusei), quem fez o Letrada. Obrigado por jogar. Boas palavras!';

/* =====================================================================
   SERVIDOR (Supabase)
   Palavra do dia conferida no servidor, login com Google, ranking e
   progresso na nuvem. Estrutura e passo a passo em supabase/LEIAME.md.
   A URL e a chave "publishable" são públicas (vão em qualquer site que
   use Supabase); o que protege os dados são as regras do servidor.
   NUNCA coloque aqui a chave secret/service_role.
   ===================================================================== */
const SERVER = {
  url: 'https://zmusrjsmulrnkufqemjb.supabase.co',
  key: 'sb_publishable_ABLuJY1pnhE8V07XSD8M6A_sAaSXBZW',
};

/* =====================================================================
   SALAS ONLINE (Cloudflare)
   Endereço do servidor de salas (pasta salas/), começando com wss://.
   Vazio: o modo online fica indisponível. Passo a passo em salas/LEIAME.md.
   ===================================================================== */
const ROOMS = {
  url: 'wss://letrada-salas.letrada.workers.dev',
};

/* =====================================================================
   ENDEREÇO DO JOGO
   url: endereço oficial (com / no fim), usado nos convites compartilhados.
   oldHosts: endereços antigos. Quem abre o jogo por um deles é levado ao
   oficial com o progresso junto, assim que o oficial estiver no ar
   (servicos.js, "Mudança de endereço").
   ===================================================================== */
const SITE = {
  url: 'https://jogueletrada.com.br/',
  oldHosts: ['miusei.github.io'],
};

/* =====================================================================
   PUBLICIDADE (Google AdSense) — js/publicidade.js
   slot: o número da unidade de anúncio "display" criada no AdSense
     (Anúncios → Por unidade de anúncio). Vazio = nenhum anúncio aparece.
   gapMs: um mesmo lugar só pede anúncio novo depois desse tempo.
   modais: anúncio nas janelas de resultado, estatísticas e ranking. Desligado desde 21/12/2026:
     o AdSense recusou por "anúncios em telas sem conteúdo do editor". Os anúncios ficam junto do
     texto "Sobre o Letrada" (abaixo do jogo) e no painel lateral do computador.
   slots: um bloco próprio do AdSense para cada espaço, para ver no AdSense quanto rende cada um.
     Vazio = usa o `slot` acima (reserva). Espaços: lateral (coluna do computador), artigo1 e
     artigo2 (texto "Sobre o Letrada"), celular (abaixo do teclado, depois da partida) e janelas
     (só com modais: true).
   Quem apoiou com pelo menos o preço de "sem anúncios" (painel → Apoios) não vê anúncios.
   (A oferta de "sem anúncios" fica desligada em DONATION.semAnuncios, no topo deste arquivo.)
   ===================================================================== */
const ADS = {
  client: 'ca-pub-4063759559656648',
  slot: '6266841979',
  slots: { lateral: '2989701665', artigo1: '9644766042', artigo2: '1676619996', celular: '8050456650', janelas: '' },
  gapMs: 60000,
  modais: false,
  /* celular: espaço fixo abaixo do teclado, só com a partida acabada (js/publicidade.js).
     Desligado desde 29/12/2026: a tela de fim não tem conteúdo do editor (revisão do AdSense
     "Requer atenção"). false tira o espaço inteiro (o tabuleiro e o teclado ficam com a altura toda). */
  celular: false,
  /* recompensa: anúncio com recompensa nas dicas (H5 Games Ads do AdSense, js/recompensa.js).
     DESLIGADO até o Google aprovar o site no beta do H5 Games Ads: ligar sem aprovação pode dar
     problema de política na conta (passo a passo em guia/anuncios.md). Ligado, cada dica tem 1 uso
     grátis por dia (horário de Brasília) e os usos seguintes pedem um anúncio curto, um por vez.
     recompensaTeste: modo de teste do Google (data-adbreak-test="on"), para conferir antes de ligar
     de verdade. Tire antes de publicar para os jogadores. */
  recompensa: false,
  recompensaTeste: false,
};

/* =====================================================================
   PALAVRA DO DIA
   Todo mundo recebe a mesma palavra no mesmo dia (horário de Brasília,
   em qualquer fuso). A palavra fica só no servidor, numa ordem secreta;
   o jogo manda os palpites e recebe as cores. A palavra só aparece quando
   a partida acaba. Por isso este modo precisa de internet.
   ATENÇÃO: depois de divulgar, não mude a data de início (o servidor
   conta os dias a partir dela, em supabase/estrutura.sql).
   ===================================================================== */
const DAILY = {
  start: [2026, 12, 9],   // primeiro dia da Palavra do dia (beta); a contagem interna nunca recomeça
  /* Lançamento: neste dia a Palavra do dia volta a ser "nº 1" na tela (por dentro o número continua,
     para não misturar com o beta), e a sequência recomeça para todo mundo. Os dias anteriores
     aparecem como "beta". O servidor tem o mesmo dia em privado.dia_lancamento(). */
  launch: [2027, 1, 1],
  letters: 5,
  attempts: 6,
  /* Datas especiais ('MM-DD'): a palavra do dia vira esta e ganha um enfeite.
     Só valem a partir do nº 2, para não mudar o primeiro dia. */
  special: {
    '01-01': ['festa', '🎆'],
    '04-01': ['piada', '🤡'],
    '06-24': ['milho', '🌽'],
    '12-09': ['letra', '🎂'],   // aniversário do Letrada
    '12-25': ['natal', '🎄'],
  },
};

/* =====================================================================
   REGRAS DO JOGO
   ===================================================================== */

/** Tentativas por tamanho de palavra (regra padrão). */
const ATTEMPTS_BY_LENGTH = { 4: 6, 5: 6, 6: 7, 7: 7, 8: 8 };

/** Dicas por partida no solo e no coop (regra padrão). */
const DEFAULT_MAX_HINTS = 2;

/** Tempos padrão, em segundos. Crescem com o tamanho da palavra. */
const DEFAULT_TIMES = {
  game: L => (L <= 5 ? 180 : L <= 7 ? 240 : 300),           // solo/coop: partida inteira
  versusMove: L => (L <= 5 ? 30 : L <= 7 ? 40 : 45),        // versus: por jogada
  deathmatchBank: L => (L <= 5 ? 90 : L <= 7 ? 120 : 150),  // deathmatch: banco de cada jogador
  deathmatchMove: L => (L <= 5 ? 20 : L <= 7 ? 25 : 30),    // deathmatch: por jogada
};

/**
 * Pontuação do versus. Só pontua o que é novo no tabuleiro.
 *  - green / yellow: posição verde descoberta / letra amarela nova
 *  - maxPerGuess: teto de pontos de descoberta por palpite (em cada palavra),
 *    para um palpite de sorte não decidir a partida sozinho
 *  - acertar a palavra: solve + perUnknown × posições que ainda não eram verdes
 *    (acertar cedo vale mais, mas o palpite que acerta não soma as descobertas)
 *  - hint: custo de uma dica no formato por pontos
 */
const VERSUS_POINTS = { green: 2, yellow: 1, maxPerGuess: 6, solve: 3, perUnknown: 1, hint: -2 };

/** Deathmatch: segundos tirados do banco ao estourar a jogada e devolvidos a cada palpite. */
const DEATHMATCH_PENALTY = 10;
const DEATHMATCH_BONUS = 3;

/** Multiplicador da opção de acessibilidade "Tempo extra" (só solo e coop). */
const EXTRA_TIME_FACTOR = 1.5;
