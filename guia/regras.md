# Regras e segurança

O que vale para tudo no projeto. O resumo do que nunca fazer está em `../GUIA.md`; aqui ficam os
detalhes. Regras de escrita do código: `BOAS-PRATICAS.md`.

## Decisões gerais

- Português do Brasil em tudo. Datas e horas no horário de Brasília.
- A janela de Novidades nunca cita palavras secretas, modos secretos nem temas secretos.

## Segurança (nunca)

- Nunca enviar `supabase/diarias.sql` nem `diarias-continuacao.sql` (a ordem secreta das palavras do dia).
- No código só entram o endereço do Supabase e a chave pública (`sb_publishable_…`). A chave
  `service_role`, a senha do banco e o segredo do Google ficam só no Supabase e nos segredos do GitHub.
- A chave da Cloudflare (`CLOUDFLARE_API_TOKEN`) e o ID da conta ficam só nos segredos do GitHub;
  quem publica o servidor de salas é a Action `Servidor de salas`.
- Texto de jogador ou do servidor entra no HTML por `escapeHtml()` (no painel, `esc()`); cores por `safeColor()`.
- Valor de jogador ou do servidor que vira **classe ou estilo** no HTML (nunca texto) precisa ser de uma
  lista fixa ou número: o estado da casa (`c`/`p`/`a`), o prêmio (`p`/`c`, em `prizeClass`) e `who`/`turn`
  (sempre `| 0`). `escapeHtml` não protege dentro de `class="…"`.
- Estado de partida vindo de fora (adversário no online, armazenamento, link de mudança de endereço) passa
  por `sanitizeIncomingGame()` (`js/jogo.js`) antes de ser desenhado: limita o tamanho (senão trava a tela)
  e deixa só valores esperados no que vira classe. É defesa em profundidade; a tela também só desenha classes conhecidas.
- A biblioteca de login (Supabase, de outro site) é carregada com `integrity` (SRI) e `crossorigin`; trocou a
  versão, gere o novo hash (`openssl dgst -sha384 -binary supabase.js | openssl base64 -A`) em `SUPABASE_JS_SRI`
  (`js/servidor.js`) e `SUPABASE_SRI` (`js/painel/base.js`). O `wrangler` da Action de salas é fixo numa versão.

Outras regras de segurança ficam junto do assunto: CSP com nonce e texto escondido proibido em
`anuncios.md`; segredos dos workflows em `servidor.md`.
