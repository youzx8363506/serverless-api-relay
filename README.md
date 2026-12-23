# serverless-api-relay

A tiny, dependency-free relay for OpenAI-compatible chat APIs, deployable to free serverless tiers. Built for developers whose apps need a stable HTTPS endpoint in a supported region, with a hot-swappable backup backend.

## Why

- **No server to maintain** — runs on Netlify Functions, Supabase Edge Functions, or Cloudflare Workers free tiers.
- **Streaming passthrough** — response bodies are streamed back untouched, so SSE chat completions work as-is.
- **Token-gated** — optional `x-proxy-token` access token so your endpoint is not an open proxy.
- **Strict surface** — only `POST /v1/chat/completions` is forwarded; everything else 404s. Request bodies are size-capped and validated (model + messages required) before anything goes upstream.
- **Header hygiene** — only `Authorization`, `Content-Type`, and `Accept` are forwarded upstream. Client IP / geo headers (`cf-*`, `x-forwarded-for`, …) are stripped, which matters because some upstream APIs reject requests that look like they originate from unsupported regions.
- **Your key stays yours** — the caller's `Authorization` header is passed through; no API key is stored in the relay.

## Backends

| Folder | Platform | Notes |
| --- | --- | --- |
| `netlify/` | Netlify Functions | Primary deployment. Zip the folder and drag it into Netlify's manual deploy, set the site to Public. |
| `supabase/` | Supabase Edge Functions | Backup deployment. Deploy `chat` via the dashboard editor, turn **Verify JWT** off, add the `ACCESS_TOKEN` secret. |
| `cloudflare/` | Cloudflare Workers | Generic single-upstream reverse proxy template (`UPSTREAM_BASE` + optional `ACCESS_TOKEN`). Note: some upstreams block Workers egress entirely. |

Running two backends on different platforms means a paused free project or a platform outage is a one-line `base_url` change in the client, not downtime.

## Usage

Point any OpenAI SDK at your relay:

```python
from openai import OpenAI

client = OpenAI(
    api_key="sk-...",  # your real upstream key
    base_url="https://your-relay.example.com/v1",
    default_headers={"x-proxy-token": "your-access-token"},
)

stream = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "Hello"}],
    stream=True,
)
for chunk in stream:
    print(chunk.choices[0].delta.content or "", end="")
```

Health check: `GET /health` → `{"ok": true, "service": "api"}`.

## Configuration

- `ACCESS_TOKEN` (secret, recommended): when set, requests without a matching `x-proxy-token` header get `401 bad_proxy_token`.
- Cloudflare template only: `UPSTREAM_BASE` (e.g. `https://api.openai.com`).

## Operational notes

- Free tiers pause or cap: Supabase free projects pause after about a week of low database activity, Netlify free plans meter credits. A daily health-check ping plus a second backend covers both.
- Keep the access token secret; rotate it in the platform's secrets UI if it leaks.

## License

MIT
