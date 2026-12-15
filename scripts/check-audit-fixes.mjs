#!/usr/bin/env node
/** Audit fixes 2026-12-14: Research-vs-Clinical intent gate for the
 * Doctor Visit Card + Rolling Summary Buffer. Deterministic, no
 * network. Run: node scripts/check-audit-fixes.mjs */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const load = (rel) => {
  const src = readFileSync(join(ROOT, rel), "utf-8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const dir = mkdtempSync(join(tmpdir(), "zaara-audit-check-"));
  const file = join(dir, "mod.cjs");
  writeFileSync(file, outputText);
  return createRequire(import.meta.url)(file);
};
const M = load("lib/medical.ts");
const R = load("lib/rolling-summary.ts");
const C = load("lib/code.ts");
const route = readFileSync(join(ROOT, "app/api/chat/route.ts"), "utf-8");

let pass = 0, fail = 0;
const check = (name, cond) => {
  cond ? pass++ : fail++;
  console.log(`${cond ? "PASS" : "FAIL"} ${name}`);
};

/* --- The exact bug: feedback about the card must not trigger it --- */
const feedback =
  "खांसी की बात आने पर आपका मेडिकल सेफ्टी गार्डरेल ट्रिगर हो जाता है, Doctor Visit Card जुड़ जाता है";
check("guardrail feedback is not medical", M.detectMedicalIntent(feedback).isMedical === false);
check("guardrail feedback is not patient query", M.isPatientQuery(feedback) === false);
check("intent classifier talk not patient",
  M.isPatientQuery("is_patient_query intent classifier lagao, khaansi keyword par card append hota hai") === false);

/* --- Research / building a detection AI --- */
check("cough-sound AI build is research",
  M.detectMedicalIntent("khaansi ki awaaz se bimari pehchanne wala AI banana hai").kind === "medical-research");
check("bio-acoustics MFCC is research, not patient",
  M.isPatientQuery("bio-acoustics me MFCC aur log-mel spectrogram se cough classification kaise hota hai") === false);
check("devanagari research framing",
  M.isPatientQuery("खांसी की आवाज़ से बीमारी पहचानने वाला मॉडल बनाना है, शोध के लिए") === false);

/* --- Real patient still gets triage + card gate --- */
check("real symptom is patient query", M.isPatientQuery("mujhe 2 din se halki khaansi hai") === true);
check("real symptom kind symptom", M.detectMedicalIntent("mujhe 2 din se halki khaansi hai").kind === "symptom");
check("patient + meta mention still patient",
  M.isPatientQuery("mujhe khaansi hai aur tumhara doctor visit card bhi aata hai") === true);
check("emergency still emergency", M.detectMedicalIntent("mujhe seene me tez dard ho raha hai").kind === "emergency");
check("research cure challenge unchanged",
  M.detectMedicalIntent("cancer jaise bimari ka tumko ilaaj khojna hai").kind === "medical-research");

/* --- Re-test 2026-12-14: old history must not resurrect card --- */
const oldAwaaz = "अगर हमें किसी इंसान या जानवर की आवाज़ से बीमारी पहचाननी हो तो कैसे होगा";
check("devanagari awaaz-se-pehchan is research, not patient", M.isPatientQuery(oldAwaaz) === false);
check("history + research latest = no card", M.shouldShowDoctorVisitCard([
  { role: "user", content: oldAwaaz },
  { role: "assistant", content: "scientific jawab" },
  { role: "user", content: "respiratory bio-acoustics aur machine learning se khaansi ki awaaz kaise pehchanein" },
]) === false);
check("patient history + research latest = no card", M.shouldShowDoctorVisitCard([
  { role: "user", content: "mujhe khaansi hai" },
  { role: "assistant", content: "sawal" },
  { role: "user", content: "ab bio-acoustics MFCC samjhao" },
]) === false);
check("patient + triage answer = card", M.shouldShowDoctorVisitCard([
  { role: "user", content: "mujhe khaansi hai" },
  { role: "assistant", content: "kab se, kitni tez?" },
  { role: "user", content: "2 din se hai, halki hai" },
]) === true);
check("research + triage-like answer = no card", M.shouldShowDoctorVisitCard([
  { role: "user", content: oldAwaaz },
  { role: "assistant", content: "jawab" },
  { role: "user", content: "2 din se hai, halki hai" },
]) === false);

/* --- Route wiring: card gated, summary injected, kids excluded --- */
check("route gates card on latest-message decision", (route.match(/shouldShowDoctorVisitCard\(incoming\)/g) || []).length >= 2);
check("symptoms source is patient messages only", (route.match(/isPatientQuery\(m\.content\)/g) || []).length >= 2);
check("route injects rolling summary", route.includes("buildRollingSummary(incoming, CHAT_CONFIG.maxMessagesSent)"));
check("kids get no rolling summary", /audienceMode === "kids"\s*\?\s*""\s*:\s*buildRollingSummary/.test(route));

/* --- Rolling summary buffer --- */
const msgs = [
  { role: "user", content: "mera error code ERR-4821 hai, yaad rakho" },
  { role: "assistant", content: "theek hai, yaad rakha" },
  ...Array.from({ length: 12 }, (_, i) => ({
    role: i % 2 ? "assistant" : "user",
    content: `baat ${i}`,
  })),
];
const summary = R.buildRollingSummary(msgs, 12);
check("old error code survives window", summary.includes("ERR-4821"));
check("summary labelled as earlier words", summary.includes("Earlier in this same conversation"));
check("fits-in-window gives empty summary", R.buildRollingSummary(msgs.slice(-12), 12) === "");
check("summary capped", summary.length <= 900);
check("empty input safe", R.buildRollingSummary([], 12) === "");
const longChat = [
  { role: "user", content: "API 504 Gateway Timeout de rahi hai, kya check karu?" },
  { role: "assistant", content: "jawab" },
  { role: "user", content: "3 geele kapde 2 ghante me sookhte hain, 9 kapde kitne ghante?" },
  { role: "assistant", content: "jawab" },
  ...Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `baad ki baat ${i}` })),
];
const longSummary = R.buildRollingSummary(longChat, 12);
check("error 504 survives window", longSummary.includes("504"));
check("early topics listed in summary", longSummary.includes("kapde") && longSummary.includes("Earlier user topic"));

/* --- Coding tuning (benchmark round 2) --- */
const codeTs = readFileSync(join(ROOT, "lib/code.ts"), "utf-8");
// Galti-Free 2026-12-15: temperature ab lib/task-routing.ts se aata hai
// (coding/maths 0.2, warm chat 0.7) — niyam wahi, jagah nayi.
const taskRouting = readFileSync(join(ROOT, "lib/task-routing.ts"), "utf-8");
check("coding temperature cold 0.2, chat warm 0.7",
  route.includes("chatTemperature = taskRoute.temperature") &&
  taskRouting.includes("temperature: 0.2") && taskRouting.includes("temperature: 0.7"));
check("all provider paths take temperature", (route.match(/temperature = 0\.7/g) || []).length >= 5);
check("output tracing rule in code instruction", codeTs.includes("simulate the") && codeTs.includes("first print [10], second [10, 20]"));
check("indentation rule in code instruction", codeTs.includes("exact 4 spaces per level"));

/* --- Code intent precedence (live failure 2026-12-14) --- */
const mutablePrompt = [
  "Is Python code ka output batao aur bug theek karke 12 saal ke bacche jaise samjhao:",
  "def add_sensor_reading(value, readings=[]):",
  "    readings.append(value)",
  "    return readings",
  "print(add_sensor_reading(10))",
  "print(add_sensor_reading(20))",
].join("\n");
const mutableIntent = C.detectCodeIntent(mutablePrompt);
check("mutable-default unfenced is fix, not run", mutableIntent?.kind === "fix");
check("mutable-default code extracted unfenced", Boolean(mutableIntent?.code?.includes("def add_sensor_reading") && mutableIntent.code.includes("print(add_sensor_reading(20))")));
check("mutable-default language python", mutableIntent?.language === "python");
check("output ask with code is explain", C.detectCodeIntent("Is code ka output batao:\nprint(2 + 3)\nprint(4 + 5)")?.kind === "explain");
check("explicit run fenced still run", C.detectCodeIntent("ye code chalao:\n```python\nprint(2 + 3)\n```")?.kind === "run");
check("explicit run unfenced still run with code", (() => { const i = C.detectCodeIntent("ye code chalao:\nprint(2 + 3)\nprint(4 + 5)"); return i?.kind === "run" && Boolean(i.code); })());
check("output ask without code asks via run", C.detectCodeIntent("code ka output batao")?.kind === "run");
check("science samjhao is not code", C.detectCodeIntent("bio-acoustics MFCC samjha kar batao") === null);
check("write code still write", C.detectCodeIntent("python me fibonacci code likho")?.kind === "write");

console.log(`\n${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
