#!/usr/bin/env node
/**
 * check-nasa.mjs — NASA API integration checks (2026-12-13).
 * No network, no real key: fetch is mocked. Proves detection,
 * honest no-key reply, key never leaks into reply/error/URL shown,
 * EONET gets no key, cache + 429 honesty, kids calm framing.
 * Run: node scripts/check-nasa.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-nasa-"));
for (const name of ["nasa-intent", "fal-intent", "nasa", "types"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(join(dir, `${name}.cjs`), outputText.replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")'));
}
const require = createRequire(import.meta.url);
const N = require(join(dir, "nasa.cjs"));
const F = require(join(dir, "fal-intent.cjs"));

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`); } else { fail++; console.log(`FAIL ${name}`); } };

/* ---- detection ---- */
check("apod hindi", N.detectNasaCommand("aaj ki NASA photo dikhao")?.kind === "apod");
check("apod english", N.detectNasaCommand("show today's APOD")?.kind === "apod");
check("neows hindi", N.detectNasaCommand("koi asteroid paas aa raha hai kya")?.kind === "neows");
check("donki", N.detectNasaCommand("space weather ka haal batao")?.kind === "donki");
check("eonet", N.detectNasaCommand("earth events dikhao")?.kind === "eonet");
check("explain-only not hijacked", N.detectNasaCommand("asteroid kya hota hai samjhao") === null);
check("emotional not hijacked", N.detectNasaCommand("aaj man udaas hai") === null);
check("toi still exoplanet, not nasa", N.detectNasaCommand("latest TOI dikhao") === null);

/* ---- routing priority: NASA wins over fal/video + image gen ---- */
check("fal veto: NASA photo is not fal", F.detectFalIntent("aaj ki NASA photo dikhao") === null);
check("fal veto: APOD dikhao", F.detectFalIntent("APOD photo dikhao") === null);
check("fal veto: asteroid video dikhao", F.detectFalIntent("asteroid paas aa raha hai, video dikhao") === null);
check("fal veto: space weather photo", F.detectFalIntent("space weather ki photo dikhao") === null);
check("fal veto: earth events photo", F.detectFalIntent("earth events ki photo dikhao") === null);
check("own photo video still fal", F.detectFalIntent("meri is photo se video banao") === "video");
check("own photo avatar still fal", F.detectFalIntent("mera avatar banao") === "video");
check("own photo image still fal", F.detectFalIntent("meri photo se ek achhi image banao") === "image");
check("bare video banao still fal", F.detectFalIntent("video banao") === "video");
const routeSrc = readFileSync(join(ROOT, "app/api/chat/route.ts"), "utf-8");
check("route: NASA branch before fal guard", routeSrc.indexOf("detectNasaCommand(lastUser.content)") > -1 && routeSrc.indexOf("detectNasaCommand(lastUser.content)") < routeSrc.indexOf("detectFalIntent(lastUser.content)"));
check("route: NASA branch before image gen", routeSrc.indexOf("detectNasaCommand(lastUser.content)") < routeSrc.indexOf("wantsImage(lastUser.content)"));
check("wantsImage vetoes NASA", readFileSync(join(ROOT, "lib/image-gen.ts"), "utf-8").includes("if (detectNasaCommand(text)) return false;"));

/* ---- key handling ---- */
const KEY = "TESTKEY-not-real-1234567890";
check("nasaConfigured boolean", N.nasaConfigured({ NASA_API_KEY: KEY }) === true && N.nasaConfigured({}) === false);
check("apod url carries key to api.nasa.gov only", N.buildNasaUrl("apod", KEY).startsWith("https://api.nasa.gov/") && N.buildNasaUrl("apod", KEY).includes(KEY));
check("eonet url has NO key", !N.buildNasaUrl("eonet", KEY).includes(KEY) && !N.buildNasaUrl("eonet", KEY).includes("api_key"));
check("sanitise strips key", !N.sanitiseNasaError(`fail https://api.nasa.gov/x?api_key=${KEY}`, KEY).includes(KEY));

const mockRes = (json, status = 200, headers = {}) => ({
  ok: status >= 200 && status < 300, status,
  headers: { get: (h) => headers[h.toLowerCase()] ?? null },
  json: async () => json,
});

/* ---- no key: honest, tells SANNI Vercel, never asks chat ---- */
N.clearNasaCache();
const noKey = await N.fetchNasa("apod", { env: {}, fetchFn: async () => { throw new Error("must not fetch"); } });
check("no-key result honest", noKey.ok === false && noKey.noKey === true);
const noKeyReply = N.formatNasaReply(noKey, "hi");
check("no-key reply says Vercel NASA_API_KEY, never chat", noKeyReply.includes("NASA_API_KEY") && noKeyReply.includes("Vercel") && noKeyReply.includes("chat me kabhi mat bhejna"));

/* ---- APOD success + cache + no key in reply ---- */
N.clearNasaCache();
let calls = 0;
const apodFetch = async (url) => { calls++; check("fetch url is api.nasa.gov", String(url).startsWith("https://api.nasa.gov/")); return mockRes({ title: "Test Nebula", date: "2026-12-13", media_type: "image", url: "https://apod.nasa.gov/x.jpg", explanation: "Ek sundar nebula.", copyright: "Test" }, 200, { "x-ratelimit-remaining": "999" }); };
const apod = await N.fetchNasa("apod", { env: { NASA_API_KEY: KEY }, fetchFn: apodFetch });
const apodReply = N.formatNasaReply(apod, "hi");
check("apod reply title+link+credit", apodReply.includes("Test Nebula") && apodReply.includes("apod.nasa.gov/x.jpg") && apodReply.includes("Sanni Thakur"));
check("apod reply has NO key", !apodReply.includes(KEY));
const apod2 = await N.fetchNasa("apod", { env: { NASA_API_KEY: KEY }, fetchFn: apodFetch });
check("apod cached, one upstream call", apod2.cached === true && calls === 1);

/* ---- NeoWs + kids calm ---- */
N.clearNasaCache();
const neo = await N.fetchNasa("neows", { env: { NASA_API_KEY: KEY }, fetchFn: async () => mockRes({ near_earth_objects: { "2026-12-13": [{ name: "(2026 AB)", is_potentially_hazardous_asteroid: false, nasa_jpl_url: "https://ssd.jpl.nasa.gov/x", estimated_diameter: { meters: { estimated_diameter_max: 42 } }, close_approach_data: [{ miss_distance: { kilometers: "1234567" }, relative_velocity: { kilometers_per_hour: "54321" } }] }] } }) });
const neoKids = N.formatNasaReply(neo, "hi", { kids: true });
check("neows distance shown", neoKids.includes("12,34,567 km") || neoKids.includes("1,234,567 km"));
check("kids asteroid calm, no fear", neoKids.includes("Ghabrana bilkul nahi"));
check("neows reply has NO key", !neoKids.includes(KEY));

/* ---- DONKI + EONET ---- */
N.clearNasaCache();
const donki = await N.fetchNasa("donki", { env: { NASA_API_KEY: KEY }, fetchFn: async () => mockRes([{ messageIssueTime: "2026-12-12T10:00Z", messageType: "FLR", messageBody: "Solar flare note from NASA." }]) });
check("donki note shown + no-danger line", N.formatNasaReply(donki, "en").includes("Solar flare note") && N.formatNasaReply(donki, "en").includes("no danger"));
const eonet = await N.fetchNasa("eonet", { env: {}, fetchFn: async (url) => { check("eonet fetch carries no key", !String(url).includes("api_key")); return mockRes({ events: [{ title: "Test Wildfire", categories: [{ title: "Wildfires" }], link: "https://eonet.gsfc.nasa.gov/x" }] }); } });
check("eonet works without key", eonet.ok === true && N.formatNasaReply(eonet, "en").includes("Test Wildfire"));

/* ---- failure honesty: 429 + network, no invented data ---- */
N.clearNasaCache();
const limited = await N.fetchNasa("donki", { env: { NASA_API_KEY: KEY }, fetchFn: async () => mockRes({}, 429) });
check("429 honest", limited.ok === false && /rate limit/i.test(limited.error));
const netFail = await N.fetchNasa("apod", { env: { NASA_API_KEY: KEY }, fetchFn: async () => { throw new Error(`boom api_key=${KEY}`); } });
check("network error sanitised, no key", netFail.ok === false && !netFail.error.includes(KEY));
check("failure reply invents nothing", N.formatNasaReply(netFail, "hi").includes("Andaza nahi"));

/* ---- source hygiene: key read server-side only ---- */
const chatBox = readFileSync(join(ROOT, "components/ChatBox.tsx"), "utf-8");
check("ChatBox never touches NASA_API_KEY", !chatBox.includes("NASA_API_KEY"));
const nasaSrc = readFileSync(join(ROOT, "lib/nasa.ts"), "utf-8");
check("nasa.ts never logs", !/console\.(log|error|warn)/.test(nasaSrc));
check("health boolean only", readFileSync(join(ROOT, "app/api/health/route.ts"), "utf-8").includes("nasaConfigured: Boolean(process.env.NASA_API_KEY)"));

console.log(`\nnasa checks: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
