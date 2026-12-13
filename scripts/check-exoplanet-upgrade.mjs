#!/usr/bin/env node
/**
 * check-exoplanet-upgrade.mjs — 2026-12-13 feedback upgrade checks.
 * No network: TOI fetch is exercised with a mocked fetch (Archive
 * success, ExoFOP fallback, total honest failure). Transit sandbox
 * runs on labelled simulated data + pasted-pair parsing. Code guard
 * covers the exact np.np.linspace bug.
 * Run: node scripts/check-exoplanet-upgrade.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-exo-upgrade-"));
for (const name of ["code", "exoplanet", "exoplanet-live", "credit"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(
    join(dir, `${name}.cjs`),
    outputText.replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")'),
  );
}
const require = createRequire(import.meta.url);
const C = require(join(dir, "code.cjs"));
const X = require(join(dir, "exoplanet-live.cjs"));

let pass = 0;
let fail = 0;
const check = (name, cond) => {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
};

/* ---- 1) np.np.linspace bug guard ---- */
check("repairCodeTypos fixes np.np.linspace",
  C.repairCodeTypos("x = np.np.linspace(0, 1, 5)") === "x = np.linspace(0, 1, 5)");
check("repairCodeTypos fixes pd/plt/math doubles",
  C.repairCodeTypos("pd.pd.DataFrame plt.plt.plot math.math.exp") === "pd.DataFrame plt.plot math.exp");
check("correct code untouched",
  C.repairCodeTypos("x = np.linspace(0, 1, 5)") === "x = np.linspace(0, 1, 5)");
check("reply guard repairs fence, keeps prose about the bug",
  C.repairCodeTyposInReply("Bug np.np.linspace tha.\n```python\nx = np.np.linspace(0,1,3)\n```")
    .includes("Bug np.np.linspace tha.") &&
  C.repairCodeTyposInReply("```python\nx = np.np.linspace(0,1,3)\n```").includes("np.linspace(0,1,3)") &&
  !C.repairCodeTyposInReply("```python\nx = np.np.linspace(0,1,3)\n```").includes("np.np."));
const buggyRun = C.runSafeSnippetWithRepair("x = np.np.linspace(0, 1, 5)\nprint(len(x))", "python");
check("sandbox repairs + runs np.np.linspace code", buggyRun.ok && buggyRun.output === "5" && buggyRun.repaired);
const npRun = C.runSafeSnippetWithRepair(
  "import numpy as np\np = np.arange(0.5, 2.0, 0.5)\nprint(len(p))\nprint(np.median([3, 1, 2]))", "python");
check("sandbox runs np.arange + np.median", npRun.ok && npRun.output === "3\n2");
const noImport = C.runSafeSnippet("x = np.linspace(0, 1, 3)", "python");
check("np.* without import refused honestly (real Python parity)",
  !noImport.ok && noImport.detail === "missing-import");
check("code instruction forbids doubled prefix",
  C.codeSystemInstruction("python", "write", "en").includes("np.np.linspace"));

/* ---- 2) Command detection ---- */
check("latest TOI command (HI)", X.detectExoplanetCommand("latest TOI dikhao")?.kind === "latest-toi");
check("TESS naye candidate command", X.detectExoplanetCommand("TESS naye candidate batao")?.kind === "latest-toi");
check("ExoFOP scan command", X.detectExoplanetCommand("ExoFOP par naye TOI check karo")?.kind === "latest-toi");
check("TOI explanation not hijacked", X.detectExoplanetCommand("TOI kya hota hai?") === null);
check("colab script command + TIC",
  X.detectExoplanetCommand("TIC 25155310 ke liye lightkurve script banao")?.ticId === "25155310");
check("simulated transit command",
  X.detectExoplanetCommand("simulated transit test chalao")?.simulated === true);
check("emotional chat not hijacked", X.detectExoplanetCommand("aaj man udaas hai") === null);

/* ---- 3) Live TOI fetch (mocked network) ---- */
const tapCsv = [
  "toi,tid,tfopwg_disp,pl_orbper,pl_trandurh,pl_trandep,pl_rade,st_tmag,toi_created,rowupdate",
  "7001.01,123456789,PC,3.29,2.5,6000,2.1,11.2,2026-12-10,2026-12-11",
  "7000.01,987654321,,5.1,3.0,1200,1.4,12.0,2026-12-09,2026-12-10",
].join("\n");
const okFetch = async () => ({ ok: true, status: 200, text: async () => tapCsv });
const tap = await X.fetchLatestTois(8, okFetch);
check("Archive TAP rows parsed newest-first",
  tap.ok && tap.tois.length === 2 && tap.tois[0].toi === "7001.01" && tap.tois[0].depthPpm === 6000);
check("ExoFOP link per TOI", tap.tois[0].exofopUrl.endsWith("id=TOI-7001.01"));
check("TAP url is Archive toi table, no key",
  X.buildToiTapUrl(8).startsWith("https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=") &&
  decodeURIComponent(X.buildToiTapUrl(8)).includes("from toi where toi_created >"));

const exofopCsv = [
  "TOI,TIC ID,TFOPWG Disposition,Period (days),Depth (ppm),Tmag,TOI Alerted",
  "7002.01,111222333,PC,4.2,3000,10.5,2026-12-12",
].join("\n");
let calls = 0;
const fallbackFetch = async () => {
  calls++;
  if (calls === 1) throw new Error("Archive down");
  return { ok: true, status: 200, text: async () => exofopCsv };
};
const fb = await X.fetchLatestTois(8, fallbackFetch);
check("ExoFOP fallback when Archive fails", fb.ok && fb.tois[0].toi === "7002.01" && fb.source.includes("ExoFOP"));

const deadFetch = async () => { throw new Error("network down"); };
const dead = await X.fetchLatestTois(8, deadFetch);
check("total failure is honest, no invented rows", !dead.ok && dead.tois.length === 0 && dead.error.includes("network down"));
const deadReply = X.formatToiReply(dead, "hi");
check("failure reply invents nothing", deadReply.includes("man se nahi banaungi") && !deadReply.includes("TOI-7"));
const okReply = X.formatToiReply(tap, "hi");
check("TOI reply: candidate language + source + links",
  okReply.includes("UMMEEDVAAR") && okReply.includes("NASA Exoplanet Archive") &&
  okReply.includes("TOI-7001.01") && okReply.includes("starspots"));

/* ---- 4) Transit sandbox ---- */
const sim = X.simulateLightCurve();
const res = X.analyzeTransit(sim.times, sim.flux);
check("simulated scan recovers period ~3.29d", res.ok && Math.abs(res.periodDays - 3.29) < 0.05);
check("simulated depth ~6000ppm, SNR strong", res.depthPpm > 4000 && res.depthPpm < 8000 && res.snr >= 7);
check("odd/even both present + secondary shallow",
  res.oddDepthPpm > 3000 && res.evenDepthPpm > 3000 &&
  (res.secondaryDepthPpm === null || Math.abs(res.secondaryDepthPpm) < res.depthPpm / 2));
check("folded bins + ASCII + SVG graph data",
  res.foldedBins.length === 40 && X.asciiFoldedPlot(res.foldedBins).includes("*") &&
  X.svgFoldedPlot(res.foldedBins).startsWith("<svg") && X.svgFoldedPlot(res.foldedBins).includes("polyline"));
const simReply = X.formatTransitReply(res, "hi", { simulated: true });
check("simulated reply labelled + candidate + lightkurve honesty",
  simReply.includes("SIMULATED") && simReply.includes("UMMEEDVAAR") &&
  simReply.includes("lightkurve") && simReply.includes("Vercel"));
const pastedText = "transit data check karo\n" +
  sim.times.slice(0, 400).map((t, i) => `${t}, ${sim.flux[i]}`).join("\n");
const parsed = X.parseLightCurve(pastedText);
check("pasted time/flux pairs parsed", parsed.times.length === 400);
check("pasted data triggers sandbox command",
  X.detectExoplanetCommand(pastedText)?.kind === "transit-sandbox");
check("too little data refused honestly",
  !X.analyzeTransit([0, 1, 2], [1, 1, 1]).ok);
const flat = X.simulateLightCurve({ depthPpm: 0 });
const flatRes = X.analyzeTransit(flat.times, flat.flux);
check("no-transit data gives weak SNR (no fake claim)", !flatRes.ok || flatRes.snr < 7);

/* ---- 5) Colab script correctness ---- */
const script = X.colabLightkurveScript("25155310");
check("colab script: lightkurve + TIC + sigma=10",
  script.includes("import lightkurve as lk") && script.includes("TIC_ID = 25155310") &&
  script.includes("sigma=10"));
check("colab script: np.arange grid + np.linspace, NO np.np bug",
  script.includes("np.arange(0.5, 15.0, 0.001)") && script.includes("np.linspace") &&
  !script.includes("np.np."));
check("colab script: odd-even + per-sector + candidate note",
  script.includes("odd") && script.includes("single.sector") && script.includes("Candidate != discovery"));
check("colab reply states Vercel limit plainly",
  X.formatColabReply("hi").includes("Vercel par nahi chal sakta"));

/* ---- 6) Wiring ---- */
const chat = readFileSync(join(ROOT, "app/api/chat/route.ts"), "utf-8");
check("chat route wires exoplanet branch + reply guard + repair run",
  chat.includes("detectExoplanetCommand") && chat.includes("repairCodeTyposInReply") &&
  chat.includes("runSafeSnippetWithRepair"));
const route = readFileSync(join(ROOT, "app/api/exoplanet/route.ts"), "utf-8");
check("api route honest + rate limited", route.includes("fetchLatestTois") && route.includes("rateLimited"));
const persona = readFileSync(join(ROOT, "lib/exoplanet.ts"), "utf-8");
check("guidance carries live TOI + sandbox + np.np rule",
  persona.includes("latest TOI dikhao") && persona.includes("BLS-like") && persona.includes("np.np.linspace"));

console.log(`\nexopl-anet-upgrade ${pass}/${pass + fail} checks passed`.replace("exopl-anet", "exoplanet"));
process.exit(fail ? 1 : 0);
