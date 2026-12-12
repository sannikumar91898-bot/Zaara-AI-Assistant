#!/usr/bin/env node
/**
 * check-outreach.mjs — Scientist Outreach rules (SANNI 2026-12-12,
 * India-first v2 + pre-contact background verification).
 * Transpiles lib/outreach.ts (+ credit, decision-engine) with the
 * repo's typescript package and verifies: exact intro/prize lines,
 * official-domain classification, foreign/personal/non-official
 * blocks, personal-detail leak block, kids block, verification
 * gate (report first), draft template, verification report
 * (citations required, honest "koi aarop nahi mila"), Tier-2
 * decision category, and persona/kids/Live wiring.
 * No network, no key, nobody is emailed.
 * Run: node scripts/check-outreach.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-outreach-check-"));
for (const name of ["credit", "outreach", "decision-engine"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(
    join(dir, `${name}.cjs`),
    outputText
      .replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")')
      .replace(/require\("@\/lib\/([a-z-]+)"\)/g, 'require("./$1.cjs")'),
  );
}

const require = createRequire(import.meta.url);
const O = require(join(dir, "outreach.cjs"));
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

/* Exact SANNI lines */
check(
  "intro exact",
  O.OUTREACH_INTRO_HI ===
    "Main Sanni ki AI assistant Zaara hoon. Sanni Bihar (India) se ek student hain aur apne desh aur insaaniyat ki sewa ke liye is research par kaam kar rahe hain.",
);
check(
  "prize exact",
  O.OUTREACH_PRIZE_HI ===
    "Is research ka pura credit aur koi bhi inaam (prize) Khan Sir (Patna, Bihar) ke madhyam se diya jaye, kyunki Sanni unke student hain.",
);
check("institutes named incl DRDO", ["ICMR", "AIIMS", "Tata Memorial Centre", "CSIR", "DRDO"].every((i) => O.OUTREACH_APPROVED_INSTITUTES.includes(i)));

/* Domain classification */
check("gov.in official", O.classifyOutreachEmail("scientist@icmr.gov.in") === "official-indian");
check("nic.in official", O.classifyOutreachEmail("a.b@aiims.nic.in") === "official-indian");
check("ac.in official", O.classifyOutreachEmail("prof@iitb.ac.in") === "official-indian");
check("subdomain gov.in official", O.classifyOutreachEmail("x@lab.csir.gov.in") === "official-indian");
check("gmail personal", O.classifyOutreachEmail("scientist@gmail.com") === "personal");
check("yahoo personal", O.classifyOutreachEmail("scientist@yahoo.in") === "personal");
check("nih.gov foreign", O.classifyOutreachEmail("scientist@nih.gov") === "foreign");
check("harvard.edu foreign", O.classifyOutreachEmail("prof@harvard.edu") === "foreign");
check("ac.uk foreign", O.classifyOutreachEmail("prof@ox.ac.uk") === "foreign");
check("indian .org non-official", O.classifyOutreachEmail("a@tmc.org.in") === "non-official");
check("indian .edu non-official (strict rule)", O.classifyOutreachEmail("a@aiims.edu") === "foreign" || O.classifyOutreachEmail("a@aiims.edu") === "non-official");
check("garbage invalid", O.classifyOutreachEmail("not-an-email") === "invalid");
check("empty invalid", O.classifyOutreachEmail("") === "invalid");

/* Personal-detail leak scan */
check("mobile detected", O.containsPersonalDetail("Mera number 9876543210 hai"));
check("+91 mobile detected", O.containsPersonalDetail("Call +91 98765 43210"));
check("aadhaar shape detected", O.containsPersonalDetail("1234 5678 9012"));
check("home address phrase detected", O.containsPersonalDetail("ghar ka pata hai: Mahua"));
check("year/PMID clean", !O.containsPersonalDetail("PMID 38123456, published 2026, 250 patients"));
check("clean draft clean", !O.containsPersonalDetail("Research proposal on early cancer detection."));

/* Guard */
const VERIFIED = { identityVerified: true, trackRecordChecked: true, reportShownToUser: true };
const cleanDraft = "Research proposal summary, no personal details.";
check("official+verified+clean allowed", O.outreachGuard({ email: "s@icmr.gov.in", draft: cleanDraft, verification: VERIFIED }).allowed);
check("foreign blocked", !O.outreachGuard({ email: "s@nih.gov", draft: cleanDraft, verification: VERIFIED }).allowed);
check("gmail blocked", !O.outreachGuard({ email: "s@gmail.com", draft: cleanDraft, verification: VERIFIED }).allowed);
check("non-official blocked", !O.outreachGuard({ email: "s@tmc.org.in", draft: cleanDraft, verification: VERIFIED }).allowed);
check("leak blocked", !O.outreachGuard({ email: "s@icmr.gov.in", draft: "mera number 9876543210", verification: VERIFIED }).allowed);
check("kids blocked", !O.outreachGuard({ email: "s@icmr.gov.in", draft: cleanDraft, audienceMode: "kids", verification: VERIFIED }).allowed);
check("no verification blocked (report first)", !O.outreachGuard({ email: "s@icmr.gov.in", draft: cleanDraft }).allowed);
check(
  "report not shown blocked",
  !O.outreachGuard({
    email: "s@icmr.gov.in",
    draft: cleanDraft,
    verification: { identityVerified: true, trackRecordChecked: true, reportShownToUser: false },
  }).allowed,
);
check("blocked reasons present", O.outreachGuard({ email: "s@nih.gov", draft: cleanDraft }).reasons.length >= 2);

/* Draft template */
const draft = O.draftOutreachProposal({
  institute: "ICMR",
  topic: "Early cancer detection",
  summary: "A proposal summary with real science.",
  citations: ["Example et al., Journal 2026 — https://example.org/paper"],
  date: new Date("2026-12-12T00:00:00Z"),
});
check("draft carries intro", draft.includes(O.OUTREACH_INTRO_HI));
check("draft carries prize line", draft.includes(O.OUTREACH_PRIZE_HI));
check("draft carries researcher credit", draft.includes("Researcher: Sanni Thakur | Assisted by Zaara AI"));
check("draft no personal detail", !O.containsPersonalDetail(draft));
check("draft passes guard with verification", O.outreachGuard({ email: "s@icmr.gov.in", draft, verification: VERIFIED }).allowed);

/* Verification report */
const cleanReport = O.formatVerificationReport({
  scientistName: "Dr Example",
  institute: "ICMR",
  email: "s@icmr.gov.in",
  identityVerified: true,
});
check("clean report honest none-found", cleanReport.includes("koi aarop nahi mila"));
check("clean report says no email sent", cleanReport.includes("koi email nahi bheja gaya"));
const citedReport = O.formatVerificationReport({
  scientistName: "Dr Example",
  institute: "ICMR",
  email: "s@icmr.gov.in",
  identityVerified: true,
  findings: [
    { claim: "Court record mentions a fraud case", citation: "Example News, 2024, link" },
    { claim: "Uncited rumour must be dropped", citation: "" },
  ],
});
check("cited finding reported with citation", citedReport.includes("fraud case") && citedReport.includes("Example News"));
check("uncited rumour dropped", !citedReport.includes("Uncited rumour"));
const foreignReport = O.formatVerificationReport({
  scientistName: "Dr Example",
  institute: "Foreign Lab",
  email: "s@nih.gov",
  identityVerified: false,
});
check("foreign report warns do not contact", foreignReport.includes("sampark mat karo"));

/* Easy-language report */
check("report helper next step", O.formatOutreachReport({ institute: "AIIMS", whatHappened: "Draft taiyaar", nextStep: "Tumhari haan" }).includes("Agla kadam"));

/* Decision engine Tier 2 */
check("scientist-outreach Tier 2", D.decisionTier("scientist-outreach") === 2);
const verdict = D.decide("scientist-outreach", true);
check("Tier2 never autonomous even when ON", verdict.actNow === false && verdict.needsConfirmation === true && verdict.refused === false);

/* Persona / kids / Live wiring */
const persona = read("lib/persona.ts");
const audience = read("lib/audience.ts");
const live = read("lib/gemini-live-core.ts");
check("persona EN+HI wired", persona.includes("${OUTREACH_GUIDANCE_EN}") && persona.includes("${OUTREACH_GUIDANCE_HI}"));
check("kids EN+HI wired", audience.includes("${OUTREACH_KIDS_EN}") && audience.includes("${OUTREACH_KIDS_HI}"));
check("live wired", live.includes("${OUTREACH_LIVE_LINE}"));
check("guidance EN India-first + verification", O.OUTREACH_GUIDANCE_EN.includes("India-first") && O.OUTREACH_GUIDANCE_EN.includes("background verification") && O.OUTREACH_GUIDANCE_EN.includes("koi aarop nahi mila"));
check("guidance HI India-first + verification", O.OUTREACH_GUIDANCE_HI.includes("India-first") && O.OUTREACH_GUIDANCE_HI.includes("background verification") && O.OUTREACH_GUIDANCE_HI.includes("koi aarop nahi mila"));
check("kids guidance no outreach", O.OUTREACH_KIDS_EN.includes("never contact") && O.OUTREACH_KIDS_HI.includes("kabhi sampark mat karo"));
check("live line report-first", O.OUTREACH_LIVE_LINE.includes("report to the user first"));

console.log(`check-outreach: ${pass}/${pass + fail} PASS`);
process.exit(fail === 0 ? 0 : 1);
