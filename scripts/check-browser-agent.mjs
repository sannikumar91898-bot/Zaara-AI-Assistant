#!/usr/bin/env node
/**
 * check-browser-agent.mjs — Zaara browser agent checks (2026-12-13).
 * No network: fetch is mocked. Proves intent detection (YouTube/web
 * search, summarize-url), unsafe-action refusal (login/password/
 * payment/comment/form), kids topic filter, ordinary talk and
 * publish asks NOT hijacked, real-source replies, honest empty
 * search, extractive summary only from read text.
 * Run: node scripts/check-browser-agent.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-browser-agent-"));
for (const name of ["browse", "search", "browser-agent"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(join(dir, `${name}.cjs`), outputText.replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")'));
}
const require = createRequire(import.meta.url);
const B = require(join(dir, "browser-agent.cjs"));

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`); } else { fail++; console.log(`FAIL ${name}`); } };

/* ---- intent detection ---- */
check("youtube search hindi", B.detectBrowserAgentIntent("YouTube par GitaTalk kundli search karo")?.kind === "youtube-search");
check("youtube query cleaned", B.detectBrowserAgentIntent("YouTube par GitaTalk kundli search karo")?.query === "gitatalk kundli");
check("youtube video dikhao", B.detectBrowserAgentIntent("youtube pe hanuman chalisa video dikhao")?.kind === "youtube-search");
check("web search hindi", B.detectBrowserAgentIntent("web par monsoon 2026 search karo")?.kind === "web-search");
check("internet dhoondho", B.detectBrowserAgentIntent("internet par sasta phone dhoondho")?.kind === "web-search");
check("summarize url", B.detectBrowserAgentIntent("is link ka summary do https://example.com/page")?.kind === "summarize-url");
check("bare link not hijacked", B.detectBrowserAgentIntent("https://example.com") === null);
check("ordinary talk not hijacked", B.detectBrowserAgentIntent("aaj man udaas hai, baat karo") === null);
check("topic alone not hijacked", B.detectBrowserAgentIntent("monsoon kya hota hai samjhao") === null);
check("publish upload not hijacked", B.detectBrowserAgentIntent("youtube par upload karo") === null);
check("connect guide not hijacked", B.detectBrowserAgentIntent("youtube login kaise karein") === null);

/* ---- unsafe actions ---- */
check("login refused", B.detectBrowserAgentIntent("mere gmail account me login karo")?.action === "login");
check("password refused", B.detectBrowserAgentIntent("site par mera password daalo")?.action === "password");
check("otp refused", B.detectBrowserAgentIntent("otp daalo website par")?.action === "password");
check("payment refused", B.detectBrowserAgentIntent("amazon par order kar do ye phone")?.action === "payment");
check("comment refused", B.detectBrowserAgentIntent("youtube par comment karo is video par")?.action === "post");
check("form refused", B.detectBrowserAgentIntent("ye form bhar do online")?.action === "form");
check("unsafe reply no password ask", /kabhi mat bhejna/.test(B.unsafeBrowserReply("login", true, false)));
check("kids unsafe reply adult", /bado ke saath/.test(B.unsafeBrowserReply("login", true, true)));

/* ---- kids filter ---- */
check("kids unsafe topic", B.kidsUnsafeTopic("adult video") === true);
check("kids safe topic", B.kidsUnsafeTopic("taare aur grah") === false);

/* ---- mocked network runs ---- */
const ddgHtml = `<html><body>
<a href="/l/?uddg=${encodeURIComponent("https://www.youtube.com/watch?v=abc123XYZ09")}">v</a>
<a href="/l/?uddg=${encodeURIComponent("https://example.com/monsoon")}">m</a>
</body></html>`;
const pageHtml = `<html><head><title>Monsoon Page</title><meta name="description" content="Monsoon brings rain to India every year."></head>
<body><h1>Monsoon</h1><p>The southwest monsoon reaches Kerala in early June most years. It brings most of India's yearly rainfall for farming. Farmers wait for the monsoon before sowing kharif crops in the fields.</p></body></html>`;

let mode = "ok";
globalThis.fetch = async (url) => {
  const u = String(url);
  if (mode === "empty") return new Response("<html><body>nothing</body></html>", { status: 200, headers: { "content-type": "text/html" } });
  if (u.includes("lite.duckduckgo.com")) return new Response(ddgHtml, { status: 200, headers: { "content-type": "text/html" } });
  if (u.includes("youtube.com/oembed")) return new Response(JSON.stringify({ title: "Kundli Video", author_name: "GitaTalk", thumbnail_url: "https://i.ytimg.com/x.jpg" }), { status: 200, headers: { "content-type": "application/json" } });
  if (u.includes("wikipedia.org")) return new Response(JSON.stringify(["q", [], [], []]), { status: 200, headers: { "content-type": "application/json" } });
  return new Response(pageHtml, { status: 200, headers: { "content-type": "text/html" } });
};

const yt = await B.runBrowserAgent({ kind: "youtube-search", query: "gitatalk kundli" }, { hi: true, kids: false });
check("youtube run real video link", yt.reply.includes("youtube.com/watch?v=abc123XYZ09"));
check("youtube run preview card", yt.pagePreview?.video?.title === "Kundli Video");
check("youtube run no transcript claim", /transcript/.test(yt.reply) && /daava nahi/.test(yt.reply));
check("youtube sources real", yt.sources.length >= 1 && yt.sources[0].url.includes("youtube.com"));

const web = await B.runBrowserAgent({ kind: "web-search", query: "monsoon" }, { hi: true, kids: false });
check("web run sources listed", web.sources.length >= 1);
check("web run summary from page", /saar/.test(web.reply) && /monsoon/i.test(web.reply));

const sum = await B.runBrowserAgent({ kind: "summarize-url", query: "https://example.com/monsoon" }, { hi: false, kids: false });
check("summarize run source line", sum.reply.includes("Source: https://example.com/monsoon"));
check("summarize extractive only", /Kerala|rainfall|Monsoon brings/.test(sum.reply));

mode = "empty";
const empty = await B.runBrowserAgent({ kind: "web-search", query: "zzzzqqqq" }, { hi: true, kids: false });
check("empty search honest", /andaze se jawab nahi/.test(empty.reply) && empty.sources.length === 0);
const emptyYt = await B.runBrowserAgent({ kind: "youtube-search", query: "zzzzqqqq" }, { hi: true, kids: false });
check("empty youtube honest + search link", /andaze se video nahi/.test(emptyYt.reply) && emptyYt.reply.includes("youtube.com/results"));
mode = "ok";

const kidsBlock = await B.runBrowserAgent({ kind: "web-search", query: "adult video" }, { hi: true, kids: true });
check("kids run blocked", /bachon ke liye theek nahi/.test(kidsBlock.reply));
const unsafeRun = await B.runBrowserAgent({ kind: "unsafe-action", query: "", action: "payment" }, { hi: true, kids: false });
check("unsafe run refused", /nahi kar sakti/.test(unsafeRun.reply));

console.log(`\n${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
