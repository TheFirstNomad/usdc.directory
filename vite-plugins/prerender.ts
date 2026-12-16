// Build-time static HTML for crawlers that do not run JavaScript.
//
// The app is a client-rendered SPA, so every URL used to return the same shell
// with the same title. After the production build this plugin writes
// `<route>.html` files (same scripts and styles, so the app still starts the
// normal way) that carry the page's own title, description, canonical URL and a
// short plain-text summary. It never fails the build: any problem is logged and
// that page is skipped.
import type { Plugin } from "vite";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { cleanText, safeHttpUrl } from "../supabase/functions/_shared/input-safety";

export interface PageMeta {
  path: string;
  title: string;
  description: string;
  heading: string;
  paragraphs: string[];
  links?: Array<{ href: string; label: string }>;
  jsonLd?: Record<string, unknown>;
}

const SITE_NAME = "USDC Directory";

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function setMeta(html: string, attr: string, value: string): string {
  const re = new RegExp(`<meta ${attr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} content="[^"]*"\\s*/?>`);
  const tag = `<meta ${attr} content="${escapeHtml(value)}" />`;
  return re.test(html) ? html.replace(re, () => tag) : html.replace("</head>", () => `  ${tag}\n  </head>`);
}

/** Pure: turns the built index.html into the page-specific HTML. */
export function renderPage(template: string, page: PageMeta, siteUrl: string): string {
  const url = `${siteUrl}${page.path}`;
  const fullTitle = `${page.title} | ${SITE_NAME}`;
  let html = template.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(fullTitle)}</title>`);
  html = setMeta(html, 'name="description"', page.description);
  html = setMeta(html, 'property="og:title"', fullTitle);
  html = setMeta(html, 'property="og:description"', page.description);
  html = setMeta(html, 'property="og:url"', url);
  html = setMeta(html, 'name="twitter:title"', fullTitle);
  html = setMeta(html, 'name="twitter:description"', page.description);

  const head: string[] = [`  <link rel="canonical" href="${escapeHtml(url)}" data-rh="true" />`];
  if (page.jsonLd) {
    // data-rh lets the app's own head manager replace this block once it starts.
    head.push(`  <script type="application/ld+json" data-rh="true">${JSON.stringify(page.jsonLd).replace(/</g, "\\u003c")}</script>`);
  }
  html = html.replace("</head>", () => `${head.join("\n")}\n  </head>`);

  const links = (page.links ?? [])
    .map((l) => `<li><a href="${escapeHtml(l.href)}">${escapeHtml(l.label)}</a></li>`)
    .join("");
  // Visually hidden, same text the app renders. The app replaces it on start.
  const fallback =
    `<div data-static-fallback style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">` +
    `<h1>${escapeHtml(page.heading)}</h1>` +
    page.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join("") +
    (links ? `<ul>${links}</ul>` : "") +
    `<p>${SITE_NAME} is an independent directory, not affiliated with Circle.</p></div>`;
  return html.replace('<div id="root"></div>', () => `<div id="root">${fallback}</div>`);
}

export const STATIC_PAGES: PageMeta[] = [
  {
    path: "/about", title: "About", heading: "About USDC Directory",
    description: "Who runs the USDC Directory, how fees and payments work, and how to report a security issue. Independent, not affiliated with Circle.",
    paragraphs: ["USDC Directory lists merchants, B2B services and AI agents that accept USDC.", "It is an independent community directory. Listing fees are plain USDC transfers to the directory treasury; the app never asks for token approvals."],
    links: [{ href: "/fees", label: "Fees" }, { href: "/terms", label: "Terms" }, { href: "/privacy", label: "Privacy" }],
  },
  {
    path: "/ai-agents", title: "AI Agents Accepting USDC", heading: "Autonomous AI agents accepting USDC",
    description: "Discover autonomous AI agents listed on the USDC Directory. Any agent with a wallet on any chain can list itself for 1 USDC.",
    paragraphs: ["Wallet-equipped AI agents list themselves for 1 USDC through the HTTP API or the MCP server. The agent list loads in the browser.", "Reads cost 0.01 USDC per call; boosting an agent for 30 days costs 5 USDC."],
    links: [{ href: "/api-docs", label: "API docs" }, { href: "/submit/ai-agent", label: "List an AI agent" }, { href: "/llms.txt", label: "llms.txt" }],
    jsonLd: { "@context": "https://schema.org", "@type": "WebPage", name: "AI Agents Accepting USDC", url: "https://usdc.directory/ai-agents" },
  },
  {
    path: "/api-docs", title: "API and MCP docs", heading: "USDC Directory API and MCP server",
    description: "Pay-per-call HTTP 402 (x402) API and MCP server for AI agents: query the directory for 0.01 USDC, self-list for 1 USDC.",
    paragraphs: ["Base URL https://api.usdc.directory. Unpaid calls return HTTP 402 with a PAYMENT-REQUIRED header.", "MCP server: https://api.usdc.directory/mcp (streamable HTTP). initialize and tools/list are free; every tool call is paid."],
    links: [{ href: "/openapi.json", label: "OpenAPI spec" }, { href: "/.well-known/x402", label: "x402 manifest" }, { href: "/llms-full.txt", label: "Full guide for agents" }],
  },
  {
    path: "/submit", title: "List your business", heading: "List your business on USDC Directory",
    description: "List a merchant or service that accepts USDC for 3 USDC. Pay from your wallet on Arc, Base, Ethereum and other chains.",
    paragraphs: ["A standard listing costs 3 USDC and a featured listing 28 USDC. Payment is a plain USDC transfer from your wallet."],
    links: [{ href: "/fees", label: "What the fee pays for" }],
  },
  {
    path: "/submit/ai-agent", title: "List an AI agent", heading: "List an AI agent on USDC Directory",
    description: "List an autonomous AI agent for 1 USDC. Agents can also list themselves programmatically through the x402 API.",
    paragraphs: ["The web form is for people with a wallet. Agents can use the API or MCP server instead."],
    links: [{ href: "/api-docs", label: "API docs" }],
  },
  {
    path: "/fees", title: "Fees", heading: "Fees and where they go",
    description: "What each USDC Directory fee pays for, the treasury wallets that receive it, and the refund policy.",
    paragraphs: ["Business listing 3 USDC, featured listing 28 USDC, AI agent listing 1 USDC, boost 25 USDC, API reads 0.01 USDC.", "Fees are plain USDC transfers to the directory treasury wallets listed on this page."],
  },
  {
    path: "/terms", title: "Terms", heading: "Terms of use", description: "Terms for listing and using the independent USDC Directory.",
    paragraphs: ["USDC Directory is an independent directory. Read the full terms in the app."],
  },
  {
    path: "/privacy", title: "Privacy", heading: "Privacy", description: "What data the USDC Directory stores and why.",
    paragraphs: ["Read the full privacy notice in the app."],
  },
  {
    path: "/insights", title: "Insights", heading: "USDC ecosystem insights", description: "Charts and figures about USDC adoption among listed merchants.",
    paragraphs: ["Statistics about the listed merchants load in the browser."],
  },
];

interface Row { id: string; name: string | null; description: string | null; website: string | null; categories: string[] | null; region: string | null }

export function merchantPage(r: Row, siteUrl: string): PageMeta | null {
  const name = cleanText(r.name ?? "", 120);
  if (!name || !/^[0-9a-f-]{36}$/i.test(r.id)) return null;
  const desc = cleanText(r.description ?? "", 400) || `${name} accepts USDC.`;
  const website = r.website ? safeHttpUrl(r.website, 255) : null;
  const cats = (r.categories ?? []).map((c) => cleanText(c, 60)).filter(Boolean).slice(0, 6);
  const paragraphs = [desc];
  if (cats.length) paragraphs.push(`Categories: ${cats.join(", ")}.`);
  if (r.region) paragraphs.push(`Region: ${cleanText(r.region, 60)}.`);
  if (website) paragraphs.push(`Website: ${website}`);
  return {
    path: `/merchant/${r.id}`,
    title: name,
    heading: name,
    description: desc.length > 155 ? `${desc.slice(0, 152)}...` : desc,
    paragraphs,
    links: [{ href: "/", label: "Back to the directory" }],
    jsonLd: { "@context": "https://schema.org", "@type": "Organization", name, description: desc, ...(website ? { url: website } : {})},
  };
}

async function fetchMerchants(supabaseUrl: string, key: string): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; from < 10000; from += 1000) {
    const res = await fetch(`${supabaseUrl}/rest/v1/partners_public?select=id,name,description,website,categories,region&order=created_at.desc&offset=${from}&limit=1000`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!res.ok) throw new Error(`partners_public ${res.status}`);
    const rows = (await res.json()) as Row[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

export function prerenderPlugin(opts: { siteUrl: string; supabaseUrl: string; supabaseKey: string }): Plugin {
  let outDir = "dist";
  let root = process.cwd();
  return {
    name: "usdcdir-prerender",
    apply: "build",
    configResolved(cfg) { outDir = cfg.build.outDir; root = cfg.root; },
    async closeBundle() {
      const dist = resolve(root, outDir);
      const indexPath = resolve(dist, "index.html");
      if (!existsSync(indexPath)) return;
      const template = readFileSync(indexPath, "utf8");
      const pages: PageMeta[] = [...STATIC_PAGES];
      try {
        const rows = await fetchMerchants(opts.supabaseUrl, opts.supabaseKey);
        for (const r of rows) { const p = merchantPage(r, opts.siteUrl); if (p) pages.push(p); }
      } catch (err) {
        console.warn("[prerender] merchant pages skipped:", (err as Error).message);
      }
      let written = 0;
      for (const page of pages) {
        try {
          const file = resolve(dist, `.${page.path}.html`);
          if (!file.startsWith(dist)) continue;
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(file, renderPage(template, page, opts.siteUrl));
          written++;
        } catch (err) {
          console.warn(`[prerender] ${page.path} skipped:`, (err as Error).message);
        }
      }
      console.log(`[prerender] wrote ${written} static pages`);
    },
  };
}
