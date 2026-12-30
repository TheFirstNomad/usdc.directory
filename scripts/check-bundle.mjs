// Fails when the browser bundle still imports an empty stand-in for a Node module.
// That is what broke the wallet code on Dec 30, 2026: `node:buffer` became an empty stub in the
// Cloudflare build and the site showed only the "couldn't load" screen.
// Run after `vite build`: node scripts/check-bundle.mjs
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? ".output/public/assets";
const bad = [];
for (const f of readdirSync(dir)) {
  if (!f.endsWith(".js")) continue;
  const src = readFileSync(join(dir, f), "utf8");
  if (f.startsWith("__vite-browser-external")) bad.push(`${f} exists (a Node module was replaced by an empty stub)`);
  else if (src.includes("__vite-browser-external")) bad.push(`${f} imports the empty browser stub`);
}
if (bad.length) {
  console.error("Bundle check failed:\n- " + bad.join("\n- "));
  process.exit(1);
}
console.log(`Bundle check passed (${readdirSync(dir).filter((f) => f.endsWith(".js")).length} scripts, no empty Node-module stubs).`);
