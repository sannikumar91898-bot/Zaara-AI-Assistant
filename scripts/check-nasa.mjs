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

/* ---- widening 2026-12-14: Devanagari, satellite, menu, order ---- */
check("apod devanagari", N.detectNasaCommand("नासा की आज की फोटो दिखाओ")?.kind === "apod");
check("apod photo-before-nasa order", N.detectNasaCommand("chand ki photo NASA se lao")?.kind === "apod");
check("donki devanagari", N.detectNasaCommand("अंतरिक्ष मौसम का हाल बताओ")?.kind === "donki");
check("eonet devanagari", N.detectNasaCommand("धरती की घटना दिखाओ")?.kind === "eonet");
check("neows devanagari", N.detectNasaCommand("कोई क्षुद्रग्रह पास आ रहा है क्या")?.kind === "neows");
check("satellite where is honest guide", N.detectNasaCommand("satellite abhi kahan hai, NASA se real data lao")?.kind === "satellite");
check("iss where is honest guide", N.detectNasaCommand("ISS abhi kahan hai")?.kind === "satellite");
check("upgrah devanagari guide", N.detectNasaCommand("उपग्रह अभी कहाँ है")?.kind === "satellite");
check("satellite explain stays model", N.detectNasaCommand("satellite kya hota hai samjhao") === null);
check("general nasa data menu", N.detectNasaCommand("NASA se data lao")?.kind === "menu");
check("latest nasa khabar menu", N.detectNasaCommand("latest NASA khabar batao")?.kind === "menu");
check("nasa devanagari menu", N.detectNasaCommand("नासा की ताज़ा खबर बताओ")?.kind === "menu");
check("explain plus action still apod", N.detectNasaCommand("aaj ki NASA photo kya hai, dikhao")?.kind === "apod");
check("earth events beats satellite word", N.detectNasaCommand("satellite se dekhi gayi dharti ki ghatna dikhao")?.kind === "eonet");
const satReply = N.formatNasaGuideReply("satellite", "hi");
check("satellite guide honest, offers doors", satReply.includes("live position") && satReply.includes("aaj ki NASA photo dikhao") && satReply.includes("Sanni Thakur"));
check("menu guide lists four doors", ["APOD", "asteroid", "space weather", "earth events"].every((w) => N.formatNasaGuideReply("menu", "hi").includes(w)));

/* ---- routing priority: NASA wins over fal/video + image gen ---- */
check("fal veto: NASA photo is not fal", F.detectFalIntent("aaj ki NASA photo dikhao") === null);
check("fal veto: APOD dikhao", F.detectFalIntent("APOD photo dikhao") === null);
check("fal veto: asteroid video dikhao", F.detectFalIntent("asteroid paas aa raha hai, video dikhao") === null);
check("fal veto: space weather photo", F.detectFalIntent("space weather ki photo dikhao") === null);
check("fal veto: earth events photo", F.detectFalIntent("earth events ki photo dikhao") === null);
check("fal veto: devanagari NASA photo is not fal", F.detectFalIntent("नासा की आज की फोटो दिखाओ") === null);
check("fal veto: satellite guide is not fal", F.detectFalIntent("satellite abhi kahan hai, photo dikhao") === null);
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

/* ---- APOD resilience: retry/backoff, science.nasa.gov fallback, stale cache ---- */
const noSleep = async () => {};
const apodBasic = [{ date: "2026-12-13", title: "Fallback Nebula", permalink: "https://science.nasa.gov/image-article/apod-fallback/", media_type: "image", explanation: "<strong>Explanation:</strong> Ek <a href=\"https://example.com\">sundar</a> nebula &amp; taare.<br><br><strong>Tomorrow's picture: </strong>kal", credit: "<a href=\"https://example.com\">Test Photographer</a>", copyright: "<a href=\"https://example.com\">Test Photographer</a>", url: "https://science.nasa.gov/image-article/apod-fallback/", hdurl: "https://assets.science.nasa.gov/fallback.jpg" }];

// 503 twice, then primary success: retry with growing backoff
N.clearNasaCache();
let tries = 0; const delays = [];
const retried = await N.fetchNasa("apod", { env: { NASA_API_KEY: KEY }, sleepFn: async (ms) => { delays.push(ms); }, fetchFn: async () => { tries++; return tries < 3 ? mockRes({}, 503) : mockRes({ title: "Retry Nebula", date: "2026-12-13", media_type: "image", url: "https://apod.nasa.gov/r.jpg", explanation: "Retry ke baad." }); } });
check("apod 503 retried then success", retried.ok === true && tries === 3 && N.formatNasaReply(retried, "hi").includes("Retry Nebula"));
check("backoff grows 400 then 1200", delays.length === 2 && delays[0] === 400 && delays[1] === 1200);

// primary down (503 all tries) -> science.nasa.gov fallback, no key sent there
N.clearNasaCache();
const fbUrls = [];
const fb = await N.fetchNasa("apod", { env: { NASA_API_KEY: KEY }, sleepFn: noSleep, fetchFn: async (url) => { fbUrls.push(String(url)); return String(url).startsWith("https://science.nasa.gov/") ? mockRes(apodBasic) : mockRes({}, 503); } });
const fbReply = N.formatNasaReply(fb, "hi");
check("apod fallback succeeds when api.nasa.gov 503", fb.ok === true && fbReply.includes("Fallback Nebula"));
check("fallback photo is hdurl image + permalink page", fbReply.includes("assets.science.nasa.gov/fallback.jpg") && fbReply.includes("science.nasa.gov/image-article/apod-fallback/"));
check("fallback explanation HTML stripped, tomorrow cut", fbReply.includes("sundar nebula & taare") && !fbReply.includes("<a href") && !fbReply.includes("Tomorrow"));
check("fallback credit plain text", fbReply.includes("Test Photographer") && !fbReply.includes("example.com"));
check("fallback URL carries NO key", fbUrls.some((u) => u === N.APOD_FALLBACK_URL) && fbUrls.filter((u) => u.includes("science.nasa.gov")).every((u) => !u.includes(KEY) && !u.includes("api_key")));
check("fallback reply has NO key + science source", !fbReply.includes(KEY) && fbReply.includes("science.nasa.gov"));

// primary timeout (network throw) -> fallback too
N.clearNasaCache();
const fb2 = await N.fetchNasa("apod", { env: { NASA_API_KEY: KEY }, sleepFn: noSleep, fetchFn: async (url) => { if (String(url).includes("science.nasa.gov")) return mockRes(apodBasic); const e = new Error("The operation was aborted due to timeout"); e.name = "TimeoutError"; throw e; } });
check("apod timeout falls back", fb2.ok === true && N.formatNasaReply(fb2, "en").includes("Fallback Nebula"));

// both doors down: honest fail, both named, no key, nothing invented
N.clearNasaCache();
const bothDown = await N.fetchNasa("apod", { env: { NASA_API_KEY: KEY }, sleepFn: noSleep, fetchFn: async (url) => String(url).includes("science.nasa.gov") ? mockRes({}, 503) : mockRes({}, 503) });
check("both down honest fail", bothDown.ok === false && bothDown.data === null && /HTTP 503/.test(bothDown.error) && bothDown.error.includes("science.nasa.gov"));
check("both down reply invents nothing, no key", N.formatNasaReply(bothDown, "hi").includes("Andaza nahi") && !N.formatNasaReply(bothDown, "hi").includes(KEY) && !bothDown.error.includes(KEY));

// stale cache: prime, expire TTL, both doors down -> yesterday's real copy, marked cached
N.clearNasaCache();
const t0 = new Date("2026-12-13T10:00:00Z");
await N.fetchNasa("apod", { env: { NASA_API_KEY: KEY }, now: t0, sleepFn: noSleep, fetchFn: async () => mockRes({ title: "Stale Nebula", date: "2026-12-13", media_type: "image", url: "https://apod.nasa.gov/s.jpg", explanation: "Purani asli copy." }) });
const stale = await N.fetchNasa("apod", { env: { NASA_API_KEY: KEY }, now: new Date(t0.getTime() + 7 * 3600_000), sleepFn: noSleep, fetchFn: async () => mockRes({}, 503) });
check("stale cache served when both down", stale.ok === true && stale.cached === true && N.formatNasaReply(stale, "hi").includes("Stale Nebula"));
check("stale reply marked cached", N.formatNasaReply(stale, "hi").includes("quota bachane"));

// normalize guard: empty/garbage payload -> null, never invented picture
check("normalize garbage null", N.normalizeApodBasic([]) === null && N.normalizeApodBasic(null) === null && N.normalizeApodBasic([{ title: "" }]) === null);

/* ---- live-call NASA tool (2026-12-14) ---- */
const liveTools = readFileSync(join(ROOT, "lib/live-tools.ts"), "utf-8");
check("live tool get_nasa_data declared", liveTools.includes('name: "get_nasa_data"') && liveTools.includes('"apod", "neows", "donki", "eonet", "satellite", "menu"'));
check("live line tells model to call nasa tool", liveTools.includes("call get_nasa_data"));
const liveRoute = readFileSync(join(ROOT, "app/api/live-tools/route.ts"), "utf-8");
check("live route runs fetchNasa server-side", liveRoute.includes('name === "get_nasa_data"') && liveRoute.includes("fetchNasa(kind as NasaKind"));
check("live route satellite guide deterministic", liveRoute.includes('kind === "satellite" || kind === "menu"'));
const liveCore = readFileSync(join(ROOT, "lib/gemini-live-core.ts"), "utf-8");
check("live prompt: nasa tool on this call", liveCore.includes("on THIS call you have the get_nasa_data tool"));
check("live prompt: no cannot-fetch nasa line", !liveCore.includes("On this voice call you cannot fetch or show it yourself"));
check("chat route guide before fal", routeSrc.includes('nasaCmd.kind === "satellite"') && routeSrc.indexOf("formatNasaGuideReply") < routeSrc.indexOf("detectFalIntent(lastUser.content)"));

/* ---- source hygiene: key read server-side only ---- */
const chatBox = readFileSync(join(ROOT, "components/ChatBox.tsx"), "utf-8");
check("ChatBox never touches NASA_API_KEY", !chatBox.includes("NASA_API_KEY"));
const nasaSrc = readFileSync(join(ROOT, "lib/nasa.ts"), "utf-8");
check("nasa.ts never logs", !/console\.(log|error|warn)/.test(nasaSrc));
check("health boolean only", readFileSync(join(ROOT, "app/api/health/route.ts"), "utf-8").includes("nasaConfigured: Boolean(process.env.NASA_API_KEY)"));

console.log(`\nnasa checks: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
