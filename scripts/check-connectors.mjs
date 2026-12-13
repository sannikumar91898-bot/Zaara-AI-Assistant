#!/usr/bin/env node
/** Connectors expansion checks: catalog honesty (real vs coming-soon
 * vs not-in-India), env NAMES only, guides, detection, Sheets scope. */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-connectors-"));
for (const name of ["connectors-catalog", "connect-guides", "gmail", "google-apis"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(join(dir, `${name}.cjs`), outputText);
}
const require = createRequire(import.meta.url);
const C = require(join(dir, "connectors-catalog.cjs"));
const G = require(join(dir, "connect-guides.cjs"));
const GM = require(join(dir, "gmail.cjs"));
const GA = require(join(dir, "google-apis.cjs"));
const read = (p) => readFileSync(join(ROOT, p), "utf-8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) pass++; else { fail++; console.log(`FAIL ${n}`); } };

const ids = C.CONNECTOR_CATALOG.map((c) => c.id);
for (const id of ["gmail","google-calendar","drive","google-sheets","canva","dropbox","zoom",
  "youtube","instagram","facebook","messenger","threads","instagram-messages","spotify",
  "telegram","whatsapp","peloton","eight-sleep","github","meta-business",
  "debenhams","argos","justpark","webhooks"]) {
  check(`catalog has ${id}`, ids.includes(id));
}
check("unique ids", new Set(ids).size === ids.length);
check("groups cover all", C.CONNECTOR_CATALOG.every((c) => C.CONNECTOR_GROUPS.includes(c.group)));
check("every row has steps+willDo+kids", C.CONNECTOR_CATALOG.every((c) => c.ownerSteps.length > 0 && c.willDo && c.kidsNote));
const kind = (id) => C.catalogById(id)?.kind;
for (const id of ["gmail","google-calendar","drive","google-sheets","youtube","instagram","telegram","whatsapp","github","webhooks"])
  check(`${id} real`, kind(id) === "real");
for (const id of ["facebook","messenger","threads","instagram-messages","spotify","canva","dropbox","zoom","meta-business","peloton","eight-sleep"])
  check(`${id} coming-soon`, kind(id) === "coming-soon");
for (const id of ["debenhams","argos","justpark"])
  check(`${id} not-applicable`, kind(id) === "not-applicable");
check("UK rows no env", ["debenhams","argos","justpark"].every((id) => C.catalogById(id).envVars.length === 0));
check("env names only shape", C.CONNECTOR_CATALOG.every((c) => c.envVars.every((v) => /^[A-Z][A-Z0-9_]+$/.test(v))));
check("no secret-looking values", !/sk-|AIza|ghp_|xox[bap]-/.test(JSON.stringify(C.CONNECTOR_CATALOG)));
check("search spotify", C.searchCatalog("spotify").length === 1);
check("search health group", C.searchCatalog("health").length >= 2);
check("guidance honesty EN", /Coming Soon/.test(C.CONNECTORS_GUIDANCE_EN) && /never claim/.test(C.CONNECTORS_GUIDANCE_EN));
check("guidance confirmation HI", /manzoori/.test(C.CONNECTORS_GUIDANCE_HI));
check("kids no connect", /never connect accounts/.test(C.CONNECTORS_KIDS_EN));
check("live line confirmation", /explicit confirmation/.test(C.CONNECTORS_LIVE_LINE));

/* Guides */
for (const k of ["sheets","facebook","spotify","canva","dropbox","zoom","meta-business","peloton","eight-sleep","debenhams","argos","justpark","threads","messenger","instagram-messages"]) {
  const hi = G.formatConnectGuide(k, "hi"), en = G.formatConnectGuide(k, "en");
  check(`guide ${k} hi+en`, hi.length > 80 && en.length > 80 && /Kabhi mat do/.test(hi) && /Never share/.test(en));
}
check("facebook guide honest", /Coming Soon/.test(G.formatConnectGuide("facebook", "hi")));
check("argos guide India honest", /India me service nahi/.test(G.formatConnectGuide("argos", "hi")));
check("sheets guide read-only", /read-only/.test(G.formatConnectGuide("sheets", "en")));
check("detect spotify", G.detectConnectGuideIntent("Spotify connect kaise karein") === "spotify");
check("detect sheets", G.detectConnectGuideIntent("google sheets connect karo") === "sheets");
check("detect facebook", G.detectConnectGuideIntent("facebook connect kaise karun") === "facebook");
check("detect insta dm before instagram", G.detectConnectGuideIntent("instagram dm connect kaise karein") === "instagram-messages");
check("detect meta business", G.detectConnectGuideIntent("meta business manager connect karo") === "meta-business");
check("detect zoom", G.detectConnectGuideIntent("zoom connect karna hai") === "zoom");
check("emotional no guide", G.detectConnectGuideIntent("aaj man udaas hai") === null);
check("analytics no hijack", G.detectConnectGuideIntent("mere youtube analytics ka haal batao") === null);
check("long analytical no hijack", G.detectConnectGuideIntent("Benford forensic framework analysis " + "x".repeat(300)) === null);

/* Sheets scope + id parsing */
check("sheets scope", GM.GMAIL_SCOPES.sheets.includes("spreadsheets.readonly"));
check("sheets auth scopes", GM.googleAuthScopes("sheets").includes("spreadsheets.readonly"));
check("parse sheet url", GA.parseSpreadsheetId("https://docs.google.com/spreadsheets/d/1AbC_dEfGhIjKlMnOpQrStUv/edit#gid=0") === "1AbC_dEfGhIjKlMnOpQrStUv");
check("parse sheet raw id", GA.parseSpreadsheetId("1AbC_dEfGhIjKlMnOpQrStUv") === "1AbC_dEfGhIjKlMnOpQrStUv");
check("parse sheet junk null", GA.parseSpreadsheetId("hello world") === null);

/* Page / route honesty (source checks) */
const page = read("app/connectors/page.tsx");
check("page uses catalog", /CONNECTOR_CATALOG/.test(page) && /Not in India/.test(page));
check("page details not fake connect", /Details/.test(page) && /never a fake Connect/.test(page));
check("page 44px targets", (page.match(/min-h-\[44px\]/g) ?? []).length >= 10);
check("status env booleans only", /envConfigured/.test(read("app/api/connectors/status/route.ts")));
check("sheets route exists", /spreadsheets\.readonly|readSpreadsheet/.test(read("app/api/sheets/read/route.ts")));
check("callback truthful scopes", /tokens\.scope \|\| googleAuthScopes/.test(read("app/api/gmail/callback/route.ts")));
check("persona wired", /CONNECTORS_GUIDANCE_EN/.test(read("lib/persona.ts")));
check("kids wired", /CONNECTORS_KIDS_EN/.test(read("lib/audience.ts")));
check("live wired", /CONNECTORS_LIVE_LINE/.test(read("lib/gemini-live-core.ts")));

console.log(`connectors checks: ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
