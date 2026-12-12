#!/usr/bin/env node
/**
 * check-decision-format.mjs — Autonomous Decision Format
 * (SANNI 2026-12-12): whenever Zaara makes an autonomous decision
 * or prioritises a finding, the reply is 4 strict parts —
 * (1) Clear Decision/Verdict first line, no gol-mol;
 * (2) 3 Data-Backed Reasons with real citations (success chance
 *     only as a labelled estimate with basis, never an invented
 *     precise %; safety/speed; evidence);
 * (3) Potential Risks/Limits; (4) Action plan + Final Approval
 *     Request to the human doctor/scientist (Golden Rule).
 * Simple/emotional chat and kids mode unaffected.
 * No network, no key. Run: node scripts/check-decision-format.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-decision-check-"));
{
  const source = readFileSync(join(ROOT, "lib/decision-engine.ts"), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(join(dir, "decision-engine.cjs"), outputText);
}
const require = createRequire(import.meta.url);
const D = require(join(dir, "decision-engine.cjs"));
const read = (p) => readFileSync(join(ROOT, p), "utf-8");

let pass = 0;
let fail = 0;
function check(name, ok) {
  if (ok) pass += 1;
  else {
    fail += 1;
    console.log(`FAIL: ${name}`);
  }
}

/* Guidance carries SANNI's rule, both languages */
for (const [label, g] of [
  ["EN", D.DECISION_FORMAT_GUIDANCE_EN],
  ["HI", D.DECISION_FORMAT_GUIDANCE_HI],
]) {
  check(`${label} guidance: never vague`, /never give a vague|kabhi gol-mol/i.test(g));
  check(`${label} guidance: 4 parts`, /\(1\)/.test(g) && /\(2\)/.test(g) && /\(3\)/.test(g) && /\(4\)/.test(g));
  check(`${label} guidance: estimate labelled`, /estimate|andaaz/i.test(g));
  check(`${label} guidance: no invented precise %`, /never an invented precise|man se banaya hua pakka percentage kabhi nahi/i.test(g));
  check(`${label} guidance: real citations only`, /PubMed/.test(g) && /arXiv/.test(g));
  check(`${label} guidance: Golden Rule human final`, /Golden Rule/.test(g));
  check(`${label} guidance: simple/emotional unaffected`, /emotional/i.test(g));
}
check("live line: verdict first + approval", /verdict first/i.test(D.DECISION_LIVE_LINE) && /final approval/i.test(D.DECISION_LIVE_LINE));
check("kids EN: grown-up decides, no format", /grown-up/i.test(D.DECISION_KIDS_EN) && /never use a formal decision format/i.test(D.DECISION_KIDS_EN));
check("kids HI: bada/doctor faisla", /doctor faisla/i.test(D.DECISION_KIDS_HI));

/* Formatter: strict 4 parts, headings in order, both languages */
const sample = {
  verdict: "Pehle Heart/Stroke red-flag checklist taiyaar hogi, TB/Cancer uske baad.",
  reasons: [
    "Safalta ki sambhavna — andaaz: zyada, kyunki early signs par research sabse zyada hai aur checklist seedha doctor tak pahunchati hai.",
    "Suraksha/raftaar: koi diagnosis daava nahi, sirf red-flag par specialist salah; ek din me taiyaar ho sakti hai.",
    "Saboot: WHO cardiovascular fact sheet aur PubMed review (PMID: 12345678) early warning signs ko support karte hain.",
  ],
  risks: "Checklist galat samjhi ja sakti hai; kuch cases me lakshan der se dikhte hain, isliye doctor jaanch phir bhi zaroori hai.",
  actionPlan: "Kal subah checklist ka draft, shaam ko review, phir scientist ko bhejna.",
};
for (const locale of ["hi", "en"]) {
  const out = D.formatAutonomousDecision(sample, locale);
  const h = D.DECISION_FORMAT_HEADINGS[locale];
  check(`${locale} format: 4 headings in order`,
    h.every((x) => out.includes(x)) &&
    out.indexOf(h[0]) < out.indexOf(h[1]) &&
    out.indexOf(h[1]) < out.indexOf(h[2]) &&
    out.indexOf(h[2]) < out.indexOf(h[3]));
  check(`${locale} format: verdict first line`, out.split("\n")[0].includes("Heart/Stroke"));
  check(`${locale} format: passes own audit`, D.decisionFormatIssues(out).length === 0);
  check(`${locale} format: sign-off request`, /sign-off/i.test(out));
}

/* Formatter refuses vague / incomplete decisions */
for (const [name, bad] of [
  ["vague verdict", { ...sample, verdict: "Shayad kuch ho sakta hai, dekhte hain." }],
  ["empty verdict", { ...sample, verdict: "" }],
  ["two reasons", { ...sample, reasons: [sample.reasons[0], sample.reasons[1]] }],
  ["no risks", { ...sample, risks: "" }],
  ["no action plan", { ...sample, actionPlan: "" }],
]) {
  let threw = false;
  try { D.formatAutonomousDecision(bad, "hi"); } catch { threw = true; }
  check(`formatter refuses: ${name}`, threw);
}

/* Audit catches broken replies */
const good = D.formatAutonomousDecision(sample, "hi");
check("audit: missing part 3 flagged",
  D.decisionFormatIssues(good.replace(D.DECISION_FORMAT_HEADINGS.hi[2], "Note")).some((i) => /missing part 3/.test(i)));
check("audit: vague verdict flagged",
  D.decisionFormatIssues(good.replace(sample.verdict, "Shayad kuch hoga, dekhte hain.")).some((i) => /vague verdict/.test(i)));
check("audit: no citation flagged",
  D.decisionFormatIssues(good.replace("PMID: 12345678", "ek paper")).some((i) => /real citation/.test(i)));
check("audit: invented precise % flagged",
  D.decisionFormatIssues(good.replace("andaaz: zyada, kyunki", "pakka 93% safal hogi kyunki")).some((i) => /not labelled an estimate/.test(i)));
check("audit: labelled estimate % allowed",
  D.decisionFormatIssues(good.replace("andaaz: zyada,", "andaaz lagbhag 70% sambhavna,")).length === 0);
check("audit: no approval flagged",
  D.decisionFormatIssues(good.replace(/Kripya[\s\S]*$/, "Bas itna hi.")).some((i) => /approval|sign-off/.test(i)));

/* Detector: decision asks yes, simple/emotional no */
for (const t of [
  "Tum khud faisla karo pehle kya karein",
  "Kaunsi finding pehle aayegi, tum decide karo",
  "Prioritise the findings for tomorrow",
  "You decide the research direction",
  "Research ki disha tum chuno, khud decision lo",
]) check(`detector yes: ${t.slice(0, 32)}`, D.needsDecisionFormat(t) === true);
for (const t of [
  "Aaj man udaas hai",
  "Ek shayari sunao",
  "Kaise ho Zaara?",
  "I am sad today",
  "2 din se halki khaansi hai",
  "",
]) check(`detector no: ${t.slice(0, 32) || "(empty)"}`, D.needsDecisionFormat(t) === false);

/* Wiring: persona EN+HI, kids, Live */
const persona = read("lib/persona.ts");
check("persona imports decision guidance", persona.includes("DECISION_FORMAT_GUIDANCE_EN") && persona.includes("DECISION_FORMAT_GUIDANCE_HI"));
check("persona EN uses guidance", persona.includes("${DECISION_FORMAT_GUIDANCE_EN}"));
check("persona HI uses guidance", persona.includes("${DECISION_FORMAT_GUIDANCE_HI}"));
const audience = read("lib/audience.ts");
check("kids wired, no 4-part format for kids",
  audience.includes("${DECISION_KIDS_EN}") && audience.includes("${DECISION_KIDS_HI}") &&
  !audience.includes("DECISION_FORMAT_GUIDANCE"));
const live = read("lib/gemini-live-core.ts");
check("live wired", live.includes("${DECISION_LIVE_LINE}"));

console.log(`\ndecision-format checks: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
