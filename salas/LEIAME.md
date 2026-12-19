# Servidor de salas online (Cloudflare)

O online do Letrada (coop e versus em aparelhos diferentes) passa por este servidor:
cada aparelho se conecta a ele e ele repassa as jogadas. Assim a sala conecta em
qualquer rede (4G, Wi-Fi de empresa ou faculdade), o que a ligação direta do PeerJS
não garante.

- **Onde roda:** Cloudflare Workers + Durable Objects (uma "sala" por código), no plano grátis.
- **O que faz:** só repassa as mensagens. Quem decide a partida continua sendo o anfitrião,
  como no PeerJS. A sala existe enquanto o anfitrião está conectado.
- **Arquivos:** `src/regras.js` (as regras, sem depender da Cloudflare), `src/index.js`
  (Worker e Durable Object), `wrangler.toml` (configuração), `teste/` (testes e um servidor
  local que os testes do jogo usam).
- **No jogo:** `js/salas.js` conversa com o servidor; `ROOMS.url` em `js/config.js` liga o uso.
  Com `ROOMS.url` vazio, o jogo continua usando o PeerJS.

## Colocar no ar (uma vez)

São 4 passos, todos pelo navegador. Nenhuma senha ou chave vai para o código nem para a conversa.

1. **Conta na Cloudflare:** crie uma conta grátis em cloudflare.com. Entre em
   **Workers & Pages** e, se pedir, escolha o subdomínio `workers.dev` da conta
   (por exemplo `letrada`). O endereço do servidor vai ser
   `letrada-salas.SEU-SUBDOMINIO.workers.dev`.
2. **ID da conta:** no painel da Cloudflare, o **Account ID** aparece na página da conta
   (menu da conta → Account home, ou na lateral de Workers & Pages). Copie.
3. **Chave para o GitHub publicar:** em **My Profile → API Tokens → Create Token**, use o
   modelo **Edit Cloudflare Workers**, escolha a sua conta e crie. Copie a chave (ela só
   aparece uma vez).
4. **Segredos no GitHub:** no repositório, **Settings → Secrets and variables → Actions →
   New repository secret**, crie:
   - `CLOUDFLARE_ACCOUNT_ID` com o ID do passo 2;
   - `CLOUDFLARE_API_TOKEN` com a chave do passo 3.

Depois, em **Actions → Servidor de salas → Run workflow**. Quando terminar (verde), abra
`https://letrada-salas.SEU-SUBDOMINIO.workers.dev`: deve aparecer
"Letrada: servidor de salas no ar".

Por último, o endereço entra no jogo, em `js/config.js`:

```js
const ROOMS = {
  url: 'wss://letrada-salas.SEU-SUBDOMINIO.workers.dev',
};
```

o mesmo endereço entra no `connect-src` da política de segurança no `index.html` (sem isso o
navegador bloqueia a conexão e a sala fica em "Criando sala…"; um teste de `teste_salas.py`
confere), e sai uma versão nova do jogo (passo a passo em `GUIA.md`). Daí em diante, toda mudança
nesta pasta é publicada sozinha pelo GitHub.

## Segurança

- A chave da Cloudflare (`CLOUDFLARE_API_TOKEN`) fica só nos segredos do GitHub. Nunca no
  código, nunca na conversa.
- Só o site do jogo abre salas: a lista fica em `ORIGENS`, no `wrangler.toml`. Se o jogo
  ganhar outro endereço (domínio próprio, por exemplo), acrescente lá.
- O endereço `wss://…workers.dev` é público, como o do Supabase.

## Salas paradas e salas longas

- Sala em que ninguém joga por **10 minutos** fecha sozinha (os sinais de vida, a cada segundo,
  não contam; jogada, digitação e afins contam). Vale também para quem cria a sala e fica
  esperando sem ninguém entrar.
- Nenhuma sala passa de **30 minutos**.
- Se o convidado sai ou cai e não volta em **1 minuto**, a sala fecha (o jogo do anfitrião já
  desiste em 30 s; o servidor cobre a aba esquecida aberta). Se o anfitrião sai, os
  convidados caem na hora e o jogo deles desiste em 30 s se ele não voltar.
- Sala sem ninguém sai da lista de salas abertas na hora; a partida fica guardada por mais
  **1 minuto** (para quem recarregou a página voltar) e depois tudo some e o código fica livre.
- A sala confere isso de minuto em minuto (um "alarme" do Durable Object). Os dois jogadores
  recebem o motivo ("Sala encerrada: …") e o jogo não tenta reconectar.
- Os limites ficam em `src/regras.js` (`INATIVIDADE_MS`, `DURACAO_MAX_MS`, `SAIDA_MS`).

## Limites do plano grátis

- 100.000 requisições por dia (zera às 21h de Brasília). Abrir uma conexão conta 1; cada
  20 mensagens recebidas pelo servidor contam 1. Uma partida gasta poucas dezenas.
- Se um dia passar do limite, as salas param até zerar. O plano pago dos Workers resolve.
- Acompanhe em **Workers & Pages → letrada-salas → Metrics**.

## Testar sem publicar

`python testes/rodar.py salas` sobe um servidor local com as mesmas regras
(`teste/servidor-local.mjs`) e joga partidas de verdade entre dois navegadores, com quedas
e reconexões. `node salas/teste/regras.test.mjs` testa só as regras.

## Palavra protegida e salas abertas

- **Árbitro** (`src/arbitro.js`): o servidor sorteia a palavra, confere os palpites, dá as dicas
  e só revela no fim. Conferir não grava nada; sortear e revelar gravam uma vez por partida.
  As respostas ficam em `src/respostas.js`, gerado por `node ferramentas/respostas_servidor.mjs`.
- **Saguão** (`src/saguao.js` e o Durable Object `Saguao`): a lista de salas abertas, lida em
  `GET /salas?modo=coop|versus` pelo jogo (só com a janela à vista, de 6 em 6 s).
- **Contas**: o jogo manda a sessão (`{_: 'conta', token}`); a sala confere chamando
  `meu_perfil` no Supabase com o token do jogador e a chave pública (`SUPABASE_URL` e
  `SUPABASE_CHAVE` no `wrangler.toml`). Nenhuma chave secreta fica aqui.

## Próximos passos

1. Depois de uma semana com o servidor no ar sem problema: tirar o PeerJS do jogo
   (`loadPeerJs`, `PEERJS_URLS` e `makePeer` em `js/online.js`; `mock_peerjs.js` nos testes).
Ideia em aberto, sem decisão: torneio ao vivo (todos jogando ao mesmo tempo). Não fazer sem conversar antes.
