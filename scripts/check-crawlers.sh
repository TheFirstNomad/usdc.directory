#!/usr/bin/env bash
# Checks how usdc.directory answers the main AI and search crawlers, and that the
# paid API and MCP server behave as documented. Safe: read-only, never pays.
# Usage: scripts/check-crawlers.sh [site-url] [api-url]
SITE="${1:-https://usdc.directory}"
API="${2:-https://api.usdc.directory}"
FAIL=0
pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1"; FAIL=$((FAIL+1)); }

UAS=(
  "GPTBot/1.1"
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ChatGPT-User/1.0; +https://openai.com/bot)"
  "OAI-SearchBot/1.0"
  "ClaudeBot/1.0"
  "Claude-User/1.0"
  "Claude-SearchBot/1.0"
  "PerplexityBot/1.0"
  "Perplexity-User/1.0"
  "Mozilla/5.0 (compatible; Google-Extended)"
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
  "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)"
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (Applebot/0.1)"
  "Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)"
  "CCBot/2.0 (https://commoncrawl.org/faq/)"
  "meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)"
)
URLS=("/" "/ai-agents" "/api-docs" "/llms.txt" "/llms-full.txt" "/robots.txt" "/sitemap.xml" "/openapi.json" "/.well-known/x402" "/.well-known/mcp.json" "/.well-known/agents.json")

echo "== Crawler access to $SITE =="
for ua in "${UAS[@]}"; do
  bad=""
  for u in "${URLS[@]}"; do
    code=$(curl -s -o /dev/null -w "%{http_code}" -m 20 -A "$ua" "$SITE$u")
    [ "$code" = "200" ] || bad="$bad $u=$code"
  done
  short=$(echo "$ua" | grep -oE "(GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-User|Claude-SearchBot|PerplexityBot|Perplexity-User|Google-Extended|Googlebot|bingbot|Applebot|Bytespider|CCBot|meta-externalagent)" | head -1)
  if [ -z "$bad" ]; then pass "$short gets 200 on all ${#URLS[@]} public URLs"; else fail "$short blocked or erroring:$bad"; fi
done

echo "== Page content without JavaScript =="
body=$(curl -s -m 20 -A "GPTBot/1.1" "$SITE/ai-agents")
echo "$body" | grep -q "<title>AI Agents Accepting USDC" && pass "/ai-agents has its own title" || fail "/ai-agents still returns the generic shell title"
echo "$body" | grep -q 'rel="canonical" href="https://usdc.directory/ai-agents"' && pass "/ai-agents has a canonical link" || fail "/ai-agents has no page-specific canonical"
echo "$body" | grep -q 'data-ssr-summary' && pass "/ai-agents has readable text without JavaScript" || fail "/ai-agents has no page text in the server response"
code=$(curl -s -o /dev/null -w "%{http_code}" -m 20 -A "GPTBot/1.1" "$SITE/this-page-does-not-exist")
[ "$code" = "404" ] && pass "unknown pages return a real 404" || fail "unknown page returned $code (expected 404)"
mid=$(curl -s -m 20 "$SITE/sitemap.xml" | grep -oE "/merchant/[0-9a-f-]{36}" | head -1)
if [ -n "$mid" ]; then
  mb=$(curl -s -m 20 -A "ClaudeBot/1.0" "$SITE$mid")
  echo "$mb" | grep -q 'data-ssr-summary' && pass "$mid has readable text without JavaScript" || fail "$mid is still an empty shell"
fi

echo "== API and MCP at $API =="
code=$(curl -s -o /tmp/cc-body -D /tmp/cc-head -m 20 "$API/agents" -w "%{http_code}")
[ "$code" = "402" ] && pass "GET /agents returns 402" || fail "GET /agents returned $code"
grep -qi "^payment-required:" /tmp/cc-head && pass "402 carries a PAYMENT-REQUIRED header" || fail "402 has no PAYMENT-REQUIRED header"
code=$(curl -s -o /dev/null -m 20 -H "Accept: text/event-stream" "$API/mcp" -w "%{http_code}")
[ "$code" = "405" ] && pass "MCP GET with Accept: text/event-stream returns 405" || fail "MCP stream GET returned $code (expected 405)"
init=$(curl -s -m 20 -X POST "$API/mcp" -H "content-type: application/json" -H "accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"check","version":"1"}}}')
echo "$init" | grep -q '"serverInfo"' && pass "MCP initialize works" || fail "MCP initialize failed: ${init:0:120}"
tools=$(curl -s -m 20 -X POST "$API/mcp" -H "content-type: application/json" -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}')
n=$(echo "$tools" | grep -o '"inputSchema"' | wc -l)
[ "$n" -ge 6 ] && pass "MCP tools/list returns $n tools" || fail "MCP tools/list returned $n tools"
echo "$tools" | grep -q '"annotations"' && pass "tools carry annotations" || fail "tools have no annotations yet"
call=$(curl -s -m 20 -X POST "$API/mcp" -H "content-type: application/json" -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_agents","arguments":{}}}')
echo "$call" | grep -q '"code": *402' && pass "unpaid tools/call returns JSON-RPC 402" || fail "unpaid tools/call did not return 402: ${call:0:120}"

echo
[ "$FAIL" = "0" ] && echo "All checks passed." || echo "$FAIL check(s) failed."
exit $((FAIL>0))
