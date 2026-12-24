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

Outras regras de segurança ficam junto do assunto: CSP com nonce e texto escondido proibido em
`anuncios.md`; segredos dos workflows em `servidor.md`.
