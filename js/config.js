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
  /* Texto que aparece no topo da janela de apoio. */
  message: 'O Letrada é gratuito e sem anúncios. Se você curte o jogo, pode ajudar a mantê-lo e a criar novos modos.',

  /* Pix. O jogo gera sozinho o QR Code e o "Pix copia e cola" a partir destes dados.
     key:  sua chave Pix (e-mail, telefone com +55, CPF/CNPJ só números, ou chave aleatória)
     name: nome de quem recebe, como está no banco (até 25 letras, sem acento é mais seguro)
     city: cidade de quem recebe (até 15 letras) */
  pix: {
    key: '',
    name: '',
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

/* =====================================================================
   TEMA POKÉMON
   Pokémon é marca da Nintendo. Num jogo de fã gratuito o risco é baixo,
   mas pedir dinheiro (doações, anúncios) junto com o tema é o que
   costuma motivar pedidos de remoção.
     'auto' → o tema aparece só enquanto não houver doação configurada
     true   → sempre aparece (por sua conta e risco)
     false  → nunca aparece
   Se um dia colocar anúncios, deixe false.
   ===================================================================== */
const POKEMON_THEME = false;

/* Easter egg: digitar POKEMON (em qualquer modo) libera o tema escondido no
   aparelho de quem digitou. Se um dia colocar anúncios, deixe false. */
const POKEMON_EASTER_EGG = true;

/* Recado que aparece quando alguém digita MYUSEI. */
const DEV_MESSAGE = 'Oi! Aqui é o Raphael (Myusei), quem fez o Letrada. Obrigado por jogar e por encontrar este segredo. Boas palavras!';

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
   PALAVRA DO DIA
   Todo mundo recebe a mesma palavra no mesmo dia (horário de Brasília,
   em qualquer fuso). A palavra fica só no servidor, numa ordem secreta;
   o jogo manda os palpites e recebe as cores. A palavra só aparece quando
   a partida acaba. Por isso este modo precisa de internet.
   ATENÇÃO: depois de divulgar, não mude a data de início (o servidor
   conta os dias a partir dela, em supabase/estrutura.sql).
   ===================================================================== */
const DAILY = {
  start: [2026, 12, 9],   // dia da Palavra do dia nº 1 (ano, mês, dia)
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
