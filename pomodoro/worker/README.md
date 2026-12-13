# Deploy do Ranking Global (Cloudflare Worker + KV)

O ranking do mini-game do `/pomodoro` já funciona automaticamente em modo **LOCAL** (`localStorage`). Para ativar o modo **GLOBAL** (compartilhado entre todos os visitantes do site), basta publicar este Worker gratuito no seu Cloudflare em 2 minutos.

## Opção 1 — Pelo Painel do Cloudflare (mais rápido, sem terminal)

1. Acesse [dash.cloudflare.com](https://dash.cloudflare.com) → **Storage & Databases → KV** → **Create a namespace** com o nome `RANKING_KV`.
2. Vá em **Workers & Pages → Create → Create Worker** (ex.: nome `pomodoro-ranking`) → **Deploy** → **Edit code**.
3. Substitua todo o código pelo conteúdo de `pomodoro/worker/worker.js` e clique em **Deploy**.
4. Nas configurações do Worker (**Settings → Bindings → Add → KV namespace**):
   - **Variable name:** `RANKING_KV`
   - **KV namespace:** selecione `RANKING_KV` criado no passo 1.
5. Copie a URL do Worker (ex.: `https://pomodoro-ranking.SEU-SUBDOMINIO.workers.dev/ranking`) — ou associe um domínio customizado como `https://ranking.pedrorafael.dev/ranking` — e cole em `RANKING_API_URL` no topo de `pomodoro/ranking.js`.

## Opção 2 — Via CLI (`wrangler`)

```bash
cd pomodoro/worker
npx wrangler login
npx wrangler kv namespace create RANKING_KV
# Cole o id retornado em wrangler.toml
npx wrangler deploy
```

Depois cole a URL gerada em `RANKING_API_URL` dentro de `pomodoro/ranking.js` e faça commit/push!

---

## Subdomínio `https://study.pedrorafael.dev` (Proxy transparente)

1. Em **Workers & Pages → Create → Create Worker**, crie um Worker chamado `study-proxy`.
2. Clique em **Edit code**, cole o conteúdo de `pomodoro/worker/study-proxy.js` e clique em **Deploy**.
3. Vá em **Settings → Domains & Routes → Add → Custom Domain** e digite `study.pedrorafael.dev` (o Cloudflare cria o DNS e o certificado SSL automaticamente!).
4. Atualize também o código do Worker `pomodoro-ranking` com o `pomodoro/worker/worker.js` atualizado (para liberar CORS para `https://study.pedrorafael.dev`).
