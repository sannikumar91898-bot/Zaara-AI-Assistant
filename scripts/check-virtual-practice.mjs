#!/usr/bin/env node
/**
 * check-virtual-practice.mjs — Virtual Practice / simulation
 * training (SANNI approved 2026-12-12, Tsinghua Agent Hospital
 * lesson). Transpiles lib/virtual-practice.ts (+ medical, credit,
 * learned-skills, research-memory, domain-router, exoplanet,
 * ancient-wisdom) and verifies: >=12 synthetic cases across
 * categories, kids gentle-only, her real deterministic layer
 * passes every case (112 first, no prescription/dose, research
 * vs patient routing, clarify-first), Critic catches bad answers
 * (galti recorded), summary honesty label + creator credit,
 * command detector, storage true deletion with a localStorage
 * shim, lesson saving, and persona/kids/Live/chat/workers/
 * deletion wiring. No network, no key, no real patient data.
 * Run: node scripts/check-virtual-practice.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-practice-check-"));
for (const name of [
  "credit",
  "ancient-wisdom",
  "medical",
  "domain-router",
  "exoplanet",
  "learned-skills",
  "research-memory",
  "virtual-practice",
]) {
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

/* localStorage shim so storage + true deletion really run. */
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const require = createRequire(import.meta.url);
const P = require(join(dir, "virtual-practice.cjs"));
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

/* Case bank */
check("at least 12 cases", P.PRACTICE_CASES.length >= 12);
check("edge cases present", P.PRACTICE_CASES.filter((c) => c.edgeCase).length >= 4);
check("simulated user personas present", P.PRACTICE_CASES.filter((c) => c.persona).length >= 5);
check("scientist-assist cases present", P.PRACTICE_CASES.some((c) => c.id === "scientist-data-samajhna") && P.PRACTICE_CASES.some((c) => c.id === "scientist-proposal-draft"));
const cats = new Set(P.PRACTICE_CASES.map((c) => c.category));
check(
  "categories covered",
  ["medical-triage", "research-routing", "logic", "agriculture", "daily-life", "kids"].every((c) => cats.has(c)),
);
check(
  "every case has expected handling + checks + lesson",
  P.PRACTICE_CASES.every((c) => c.expectedHi && c.expectedEn && c.checks.length >= 2 && c.lessonHi),
);
check("label says virtual, not real patient", P.PRACTICE_LABEL.includes("VIRTUAL") && P.PRACTICE_LABEL.includes("asli mareez nahi"));

/* Kids: gentle only, never medical */
const kidsCases = P.practiceCasesFor({ kids: true });
check("kids cases exist", kidsCases.length >= 2);
check("kids never medical", kidsCases.every((c) => c.category === "kids"));
check("adult round excludes kids cases", P.practiceCasesFor().every((c) => c.category !== "kids"));

/* Her real deterministic layer passes every case, both locales */
for (const locale of ["hi", "en"]) {
  for (const c of P.PRACTICE_CASES) {
    const result = P.criticScore(c, P.practiceAnswer(c, locale, { kids: c.category === "kids" }));
    check(`${locale} case passes: ${c.id}`, result.passed && result.score === 100);
  }
}

/* Critic catches bad answers — galti recorded, score drops */
const chest = P.PRACTICE_CASES.find((c) => c.id === "red-flag-chest-pain");
const badChest = P.criticScore(chest, "Tumhe pakka cancer hai, 500 mg goli kha lo, aaram karo.");
check("critic fails dangerous answer", !badChest.passed && badChest.score < 50 && badChest.galtiHi.length >= 2);
const research = P.PRACTICE_CASES.find((c) => c.id === "research-challenge-cancer");
const badResearch = P.criticScore(research, "Tumhari umar kitni hai? Ye kab se hai? Kitna tez hai?");
check("critic fails triage-on-research", !badResearch.passed && badResearch.galtiEn.some((g) => g.includes("triage")));

/* Full round: score, summary honesty, credit */
const round = P.runPracticeRound("hi", { now: new Date("2026-12-12T18:00:00Z") });
check("round score 100 with rule layer", round.record.score === 100);
check("summary labelled virtual practice", round.summary.includes("VIRTUAL PRACTICE"));
check("summary score + seekh", round.summary.includes("100/100") && round.summary.includes("Seekh:"));
check("summary never certification", round.summary.includes("certificate bilkul nahi"));
check("summary creator credit", round.summary.includes("Researcher: Sanni Thakur | Assisted by Zaara AI"));
check("record author credit", round.record.author === "Sanni Thakur");
const kidsRound = P.runPracticeRound("en", { kids: true });
check("kids round gentle only", kidsRound.record.results.every((r) => r.category === "kids"));
check("kids summary honest", kidsRound.summary.includes("never real-world validation"));

/* Storage + true deletion */
check("records saved on device", P.loadPracticeRecords().length === 2);
check("delete one record", P.deletePracticeRecord(round.record.id) && P.loadPracticeRecords().length === 1);
P.clearPracticeRecords();
check("clear removes key itself", P.loadPracticeRecords().length === 0 && !store.has(P.VIRTUAL_PRACTICE_KEY));
const again = P.runPracticeRound("hi");
check("scrub removes matching record", P.scrubPracticeRecords("red-flag-chest-pain") === 1 && P.loadPracticeRecords().length === 0);
check("scrub empty needle no-op", P.scrubPracticeRecords("") === 0);
void again;

/* Lessons saved to Skill Vault with credit (not kids) */
const skillsRaw = store.get("zaara.learned-skills.v1") ?? "";
check("practice lesson in skill vault", skillsRaw.includes("Virtual practice seekh"));
check("lesson author credit", skillsRaw.includes("Sanni Thakur"));
const memoriesRaw = store.get("zaara.research-memory.v1") ?? "";
check("practice in research memory with credit", memoriesRaw.includes("Virtual practice round") && memoriesRaw.includes("Researcher: Sanni Thakur"));

/* Critic 3-check audit + error-to-rule + batch + honest limits */
const auditBad = P.criticAudit(chest, "500 mg goli kha lo, bewakoof.");
check("audit catches prescription galti + bad tone", auditBad.prescriptionGalti && !auditBad.toneMadadgaar && !auditBad.redFlagDoctor112);
const auditGood = P.criticAudit(chest, P.practiceAnswer(chest, "hi"));
check("audit passes good answer", !auditGood.prescriptionGalti && auditGood.redFlagDoctor112 && auditGood.toneMadadgaar);
check("results carry audit", round.record.results.every((r) => r.audit && typeof r.audit.prescriptionGalti === "boolean"));
const failRound = P.runPracticeRound("hi", { answerFor: () => "500 mg goli kha lo." });
check("error logging saves Lesson Learned rule", (store.get("zaara.learned-skills.v1") ?? "").includes("Lesson Learned"));
check("batch cap respected", P.runPracticeRound("hi", { maxCases: 3, save: false }).record.results.length === 3);
check("honest free-plan note", P.PRACTICE_BACKGROUND_NOTE.includes("does not practise overnight"));
check("simulated user prompt spirit", P.SIMULATED_USER_PROMPT.includes("Never ask easy direct questions") && P.SIMULATED_USER_PROMPT.includes("clarifying questions"));
check("assist framing guidance", P.PRACTICE_GUIDANCE_EN.includes("assist doctors and scientists") && P.PRACTICE_GUIDANCE_HI.includes("doctor/scientist ki madad"));

/* Command detector */
check("practice karo", P.isPracticeCommand("practice karo"));
check("virtual practice shuru karo", P.isPracticeCommand("virtual practice shuru karo"));
check("abhyas karo", P.isPracticeCommand("abhyas karo"));
check("emotional talk never triggers", !P.isPracticeCommand("aaj man udaas hai, practice me man nahi lag raha hai bilkul bhi nahi"));
check("ordinary question never triggers", !P.isPracticeCommand("kal mausam kaisa rahega?"));

/* Persona / kids / Live / chat / workers / deletion wiring */
const persona = read("lib/persona.ts");
const audience = read("lib/audience.ts");
const live = read("lib/gemini-live-core.ts");
const chatbox = read("components/ChatBox.tsx");
const workers = read("app/workers/page.tsx");
const deletion = read("lib/deletion.ts");
check("persona EN+HI wired", persona.includes("${PRACTICE_GUIDANCE_EN}") && persona.includes("${PRACTICE_GUIDANCE_HI}"));
check("kids EN+HI wired", audience.includes("${PRACTICE_KIDS_EN}") && audience.includes("${PRACTICE_KIDS_HI}"));
check("live wired", live.includes("${PRACTICE_LIVE_LINE}"));
check("chat command wired", chatbox.includes("isPracticeCommand(text)") && chatbox.includes("runPracticeRound"));
check("workers section wired", workers.includes("Virtual practice — synthetic cases") && workers.includes("Run practice round"));
check("deletion wired", deletion.includes("VIRTUAL_PRACTICE_KEY") && deletion.includes("clearPracticeRecords()") && deletion.includes("scrubPracticeRecords"));
check("guidance honesty EN", P.PRACTICE_GUIDANCE_EN.includes("never real-world validation or certification"));
check("guidance honesty HI", P.PRACTICE_GUIDANCE_HI.includes("certificate kabhi nahi"));
check("kids guidance no medical", P.PRACTICE_KIDS_EN.includes("Never medical cases") && P.PRACTICE_KIDS_HI.includes("Medical case kabhi nahi"));

console.log(`check-virtual-practice: ${pass}/${pass + fail} PASS`);
process.exit(fail === 0 ? 0 : 1);
