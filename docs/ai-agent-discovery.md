# AI agent and crawler discovery

How crawlers, LLM assistants and paying agents find and use usdc.directory, and how to check it.

## What is served

| Audience | Where | Notes |
|---|---|---|
| Search and AI crawlers | `robots.txt`, `sitemap.xml`, per-page static HTML | `/about`, `/ai-agents`, `/api-docs`, `/submit`, `/submit/ai-agent`, `/fees`, `/terms`, `/privacy`, `/insights` and every `/merchant/<id>` ship their own title, description, canonical URL and a short text summary, written at build time by `vite-plugins/prerender.ts`. The app still starts normally and replaces that text. |
| LLM assistants | `llms.txt`, `llms-full.txt` | Docs and pricing only. There is deliberately no free data endpoint. |
| Paying agents | `https://api.usdc.directory` (HTTP 402 / x402), `openapi.json`, `.well-known/x402`, `.well-known/agents.json` | Reads 0.01 USDC, self-list 1 USDC, boost 5 USDC. |
| MCP clients | `https://api.usdc.directory/mcp`, `.well-known/mcp.json` | Streamable HTTP. `GET` with `Accept: text/event-stream` returns 405 (no server stream). Tools carry titles and read-only/write annotations. |

What an agent can and cannot do: ChatGPT, Claude and Gemini have no wallet, so they can read the docs and `tools/list` but every paid call returns 402. Self-listing needs a wallet-equipped agent (an x402 client or an MCP client with a payment wallet) or a person using the website.

## Check it

```
scripts/check-crawlers.sh                      # live site + live API
scripts/check-crawlers.sh http://127.0.0.1:4173   # local `vite preview`, live API
```

It requests the public URLs as GPTBot, ChatGPT-User, OAI-SearchBot, ClaudeBot, Claude-User, Claude-SearchBot, PerplexityBot, Perplexity-User, Google-Extended, Googlebot, bingbot, Applebot, Bytespider, CCBot and meta-externalagent, then checks the page text without JavaScript, the 402 challenge, and the MCP calls. It never pays.

It tests from one IP address, so it shows user-agent rules but not bot-verification rules that depend on the crawler vendor's own IP ranges. Check Cloudflare firewall events for those.

## Cloudflare checks (manual)

- Security > Bots: look at "Block AI bots", AI Labyrinth, Bot Fight Mode and "Manage robots.txt". These can block GPTBot or ClaudeBot at the edge regardless of `robots.txt`.
- Security > Events: filter by user-agent after running the script and look for challenges or blocks.

## Discovery files on the API host (manual, outside the repo)

`api.usdc.directory/.well-known/x402` returns not-found, but scanners usually look for the manifest on the origin that serves the paid endpoints. Add this near the top of the existing Worker for `api.usdc.directory`, before its normal routing:

```js
const SITE = "https://usdc.directory";
const DISCOVERY = ["/.well-known/x402", "/.well-known/mcp.json", "/.well-known/agents.json", "/openapi.json", "/llms.txt", "/llms-full.txt"];

if (request.method === "GET" && DISCOVERY.includes(url.pathname)) {
  const upstream = await fetch(SITE + url.pathname, { cf: { cacheTtl: 300 } });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": url.pathname.endsWith(".txt") ? "text/plain; charset=utf-8" : "application/json",
      "access-control-allow-origin": "*",
      "cache-control": "public, max-age=300",
    },
  });
}
```

## After you publish

1. Edge functions (`mcp`, `agents-api`) need their own deploy; publishing the site alone does not update them.
2. Run `scripts/check-crawlers.sh` and expect every line to pass.
3. Hosts differ in how they serve `/about` from `about.html`. If a page still shows the generic title after publishing, tell me which URL and I will switch the output layout.
