# Boas práticas do código do Letrada

Regras que valem para todo o projeto (JavaScript, HTML, CSS e SQL). O teste
`testes/teste_qualidade.py` confere as que dá para conferir sozinho.

## JavaScript

- Rode `npx eslint js sw.js testes/mock_supabase.js` antes de publicar: tem que sair sem nenhum aviso.
  As regras estão em `eslint.config.mjs` (`const`/`let` em vez de `var`, `===`, nada de variável sobrando,
  nada de `eval`, nenhum nome declarado duas vezes).
- Toda função de topo tem um comentário curto dizendo o que faz (`/** ... */`). Funções maiores dizem
  também os parâmetros (`@param`).
- Os scripts não são módulos: tudo que é declarado no topo de um arquivo é visto pelos outros.
  Por isso, antes de criar um nome novo, procure se ele já existe (`grep -n "nome" js/*.js`).
- Texto que vem do servidor ou de outra pessoa (apelidos, nomes de chave, mensagens) entra no HTML
  sempre por `escapeHtml()` (no painel, `esc()`), e cores só por `safeColor()`/`isHexColor()`.
- Erros de rede viram mensagem para a pessoa (nunca uma tela travada): `try { ... } catch (e) { ... }`
  em toda chamada `rpc()`.
- Números mágicos viram constantes com nome (`LOCAL_MAX_PLAYERS`, `DEFAULT_MAX_HINTS`...).

## HTML

- Nada de `<style>`, `style="..."`, `<script>` sem `src` ou `onclick=` nas páginas: estilos ficam
  nos `.css`, scripts nos `.js` e eventos são ligados pelo JavaScript.
- Todo campo tem rótulo (`<label>` ou `aria-label`); todo botão só com ícone tem `aria-label`.
- Toda página tem `lang="pt-BR"`, `viewport` e a política de segurança (CSP) igual às outras.

## CSS

- Tema novo (lista `SKINS` em `js/interface.js`) precisa de `mark`, a cor de identidade que aparece no
  selo do placar online. O tema do outro jogador nunca muda as cores do tabuleiro e do teclado de quem olha.

- Antes de criar uma classe, procure se o nome já existe (`grep -n "\.nome" css/*.css`). Componentes novos
  usam um prefixo próprio (`.t...` nos torneios, `.ann...` nos avisos) para não pegar estilo de outro lugar.

- Cores sempre pelas variáveis de `:root` (`var(--ok)`, `var(--mute)`...), para funcionar nos temas
  claro, escuro e nos visuais.
- No HTML montado pelo JavaScript, `style="..."` só para valores calculados (largura de barra,
  cor de insígnia). O resto vira classe no CSS (há utilitários `.u-*` no fim de `css/letrada.css`).
- Formatação pelo Prettier (`npx prettier --write css/*.css`), com `.prettierrc.json`.
- Animações respeitam `prefers-reduced-motion`.
- **Tema animado sempre tem versão parada.** Com "Reduzir animações" (`:root[data-motion]`) ou
  `prefers-reduced-motion`, o cenário continua bonito, só sem movimento: cada peça tem posição própria
  (ex.: os flocos do Natal ficam espalhados, os fogos do Ano Novo viram um desenho). Nunca esconder o
  cenário inteiro; e nada pode piscar rápido (sensibilidade à luz). Exemplos: Natal, Ano Novo, Terminal,
  Prancheta e Dourado.
- **Toda publicação troca a VERSAO do `sw.js`** (e o `versao.json`, iguais). O jogo abre pela cópia
  guardada; sem trocar a VERSAO, os jogadores continuam com os arquivos antigos.
- Scripts no HTML com `defer`, na ordem em que dependem um do outro: baixam juntos e rodam em ordem.
- **Tema que nasceu escuro é sempre escuro**: marque `dark: true` em SKINS (Neon, Terminal, Ano Novo).
  Ele ignora o modo claro do aparelho e do jogo; os demais têm as duas versões (`light-dark()`).
- **Efeito de tema mora em arquivo próprio**: `js/temas/<id>.js` (registra `THEME_FX.<id>`) e
  `css/temas/<id>.css`, ligados pelo campo `fx` em SKINS. Só baixam quando alguém usa o tema, então
  temas novos (eventos de cada ano, insígnias) não pesam para os outros. As cores do tema continuam em
  `css/letrada.css` (aparecem na hora). Não entram na lista do `sw.js`: ficam guardadas no primeiro uso.
- Animação que fica rodando (cenário de tema, brilhos) usa só `transform` e `opacity`: o celular move
  sem redesenhar a tela. `top`, `left`, `box-shadow` e `background-position` a cada quadro travam o jogo
  (o teste de qualidade confere os `@keyframes` de `css/temas`).
- `light-dark()` só serve para cores. Para opacidade e números que mudam entre claro e escuro, use
  `calc(CLARO + (ESCURO - CLARO) * var(--is-dark))` (a variável `--is-dark` fica em `css/letrada.css`).

## SQL (Supabase)

- Tabelas no esquema `privado`, com RLS ligado. Funções que o jogo chama ficam em `public`,
  com `security definer set search_path = ''`, e entram na lista de permissões no fim do
  `estrutura.sql` (só o necessário para `anon` e `authenticated`).
- `estrutura.sql` pode ser rodado de novo a qualquer hora sem perder dados. Depois de mudar, rode
  `python ferramentas/divide_estrutura.py`: o SQL Editor corta colagens com mais de ~100 mil caracteres,
  então no Supabase se rodam as partes (`estrutura-parte1.sql`, ...), em ordem.
- O teste `supabase/teste/teste.sql` termina com uma auditoria de segurança que falha se alguma
  tabela ficar sem RLS, alguma função privilegiada sem `search_path` ou alguma função nova aberta para quem não entrou.

## Antes de publicar

1. `python testes/rodar.py` (todos passando) e os testes do servidor (`supabase/teste/rodar.sh`).
2. Versão nova em `sw.js` (`VERSAO`) e em `versao.json` (as duas iguais).
3. Uma entrada em `js/novidades.js` quando algo muda para quem joga.
