#!/usr/bin/env node
/**
 * check-copilot.mjs — Augmented Super-Intelligence Co-Pilot checks.
 * Transpiles lib/ancient-wisdom.ts + lib/medical.ts + lib/domain-router.ts +
 * lib/learned-skills.ts (import-free chain by design) with the
 * repo's typescript package. No network, no key.
 * Run: node scripts/check-copilot.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-copilot-check-"));
for (const name of ["ancient-wisdom", "medical", "domain-router", "exoplanet", "learned-skills", "visual-knowledge", "credit"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(join(dir, `${name}.cjs`), outputText.replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")'));
}
const require = createRequire(import.meta.url);
const D = require(join(dir, "domain-router.cjs"));
const S = require(join(dir, "learned-skills.cjs"));
const V = require(join(dir, "visual-knowledge.cjs"));

let pass = 0;
let fail = 0;
const check = (name, cond) => {
  if (cond) {
    pass++;
    console.log(`PASS ${name}`);
  } else {
    fail++;
    console.log(`FAIL ${name}`);
  }
};

/* ---- Engine 1: domain router per field ---- */
check("medical field", D.detectDomain("mujhe bukhar hai, report samjhao").primary === "medical");
check("legal field", D.detectDomain("consumer court me complaint aur vakil ki salah chahiye").primary === "legal");
check("coding field", D.detectDomain("python code me bug hai, function debug karo").primary === "coding");
check("finance field", D.detectDomain("mutual fund SIP aur loan EMI ka hisaab samjhao").primary === "finance");
check("science field", D.detectDomain("black hole aur quantum physics samjhao").primary === "science");
check("engineering field", D.detectDomain("building foundation load calculation aur beam design").primary === "engineering");
check("daily-life field", D.detectDomain("aaj khana kya banau, recipe batao").primary === "daily-life");
check("ordinary talk daily-life, not high-stakes", D.detectDomain("mujhe kahani sunao").primary === "daily-life" && D.detectDomain("mujhe kahani sunao").highStakes === false);
check("legal high-stakes flag", D.detectDomain("court case ki jaankari").highStakes === true);

/* ---- Engine 3: cross-domain synthesis routing ---- */
const bioData = D.detectDomain("biology aur data science jod kar research plan banao");
check("biology+data cross-domain", bioData.crossDomain === true && bioData.domains.includes("science") && bioData.domains.includes("coding"));
check("cross-domain synthesis ask routes", D.isCrossDomainSynthesisAsk("law aur finance jod kar business plan samjhao") === true);
check("single field not synthesis", D.isCrossDomainSynthesisAsk("python code samjhao") === false);
const synthesis = D.buildCrossDomainSynthesisPrompt(["legal", "finance"]);
check("synthesis prompt joins + hidden risks + action plan", synthesis.includes("hidden risks") && synthesis.includes("action plan") && synthesis.includes("legal + finance"));

/* ---- Engine 2: citation requirement per domain ---- */
check("medical citation = PubMed PMID", D.DOMAIN_CITATION_REQUIREMENTS.medical.includes("PubMed") && D.DOMAIN_CITATION_REQUIREMENTS.medical.includes("PMID"));
check("science citation = arXiv/Semantic Scholar", D.DOMAIN_CITATION_REQUIREMENTS.science.includes("arXiv"));
check("legal citation no invented section", D.DOMAIN_CITATION_REQUIREMENTS.legal.includes("never invented"));
check("finance citation no invented price", D.DOMAIN_CITATION_REQUIREMENTS.finance.includes("No invented price"));
check("engineering citation code-verified + safety factors", D.DOMAIN_CITATION_REQUIREMENTS.engineering.includes("code-verified") && D.DOMAIN_CITATION_REQUIREMENTS.engineering.includes("safety factors"));
check("coding citation sandbox-verified", D.DOMAIN_CITATION_REQUIREMENTS.coding.includes("sandbox"));
check("guidance zero hallucination EN+HI", D.COPILOT_GUIDANCE_EN.includes("Zero hallucination") && D.COPILOT_GUIDANCE_HI.includes("Zero hallucination"));

/* ---- Engine 4: high-stakes guardrails ---- */
check("legal verdict request detected", D.isLegalVerdictRequest("pakka batao mera case jeetega kya, court kya faisla dega?") === true);
check("legal info not verdict request", D.isLegalVerdictRequest("consumer court me complaint kaise karein?") === false);
check("financial decision detected", D.isFinancialDecisionRequest("kaun sa share kharidu, pakka batao") === true);
check("financial info not decision request", D.isFinancialDecisionRequest("mutual fund SIP kya hota hai, fayde nuksan batao") === false);
const legalRefusal = D.legalVerdictRefusalReply("hi");
check("legal refusal: no verdict, analysis offered, disclaimer", legalRefusal.includes("guarantee main nahi de sakti") && legalRefusal.includes("fayde-nuksan") && legalRefusal.includes("vakil nahi"));
const finRefusal = D.financialDecisionRefusalReply("hi");
check("finance refusal: no decision, analysis offered, disclaimer", finRefusal.includes("final faisla main nahi de sakti") && finRefusal.includes("analysis") && finRefusal.includes("financial advisor nahi"));
check("engineering disclaimer sign-off", D.ensureDomainDisclaimer("Load calculation ye hai.", ["engineering"], "en").includes("licensed engineer"));
check("domain disclaimer not duplicated", D.ensureDomainDisclaimer(legalRefusal, ["legal"], "hi") === legalRefusal);

/* ---- Engine 5: skill vault domain tags ---- */
check("old skill domain inferred (backward compatible)", S.skillDomain({ name: "Monthly budget plan", description: "loan EMI aur savings plan", keywords: ["budget", "emi"] }) === "finance");
check("stored domain tag respected", S.skillDomain({ name: "Budget", description: "plan", keywords: [], domain: "coding" }) === "coding");
const matched = S.matchLearnedSkill("python code debug karo", [
  { id: "a", name: "Budget plan", description: "finance", steps: ["x"], keywords: ["code"], domain: "finance" },
  { id: "b", name: "Debug plan", description: "coding", steps: ["x"], keywords: ["code"], domain: "coding" },
]);
check("same-domain skill wins match", matched?.id === "b");
check("invalid domain id rejected", D.isDomainId("astrology") === false && D.isDomainId("medical") === true);

/* ---- Deep Visual Knowledge ---- */
const reportPhoto = V.classifyVisualContent("Blood report: HbA1c 7.2, reference range 4.0-5.6, hemoglobin 11.5", "ye report samjhao");
check("report photo -> medical route expert", reportPhoto.kind === "medical-report" && reportPhoto.domain === "medical" && reportPhoto.expert === true);
check("report visual instruction disclaimer guardrail", V.visualExpertInstruction(reportPhoto).includes("medical disclaimer") && V.visualExpertInstruction(reportPhoto).includes("never a definitive diagnosis"));
const diagram = V.classifyVisualContent("Science diagram of a cell with labels and arrows", "ye diagram samjhao");
check("diagram -> science route", diagram.kind === "science-diagram" && diagram.domain === "science");
const leaf = V.classifyVisualContent("Crop leaf with yellow spots, patti peele pad rahe hain", "fasal me kya hua");
check("leaf -> agriculture guidance shape", leaf.kind === "agriculture" && leaf.domain === "agriculture" && V.visualExpertInstruction(leaf).includes("uncertainty"));
check("agriculture domain router", D.detectDomain("fasal ki patti peele pad rahe hain, keeda laga hai").primary === "agriculture");
const selfie = V.classifyVisualContent("Person smiling, happy mood, at home", "ye meri photo hai");
check("selfie -> personal, no expert lecture", selfie.kind === "personal" && selfie.expert === false && V.visualExpertInstruction(selfie) === "");
const machine = V.classifyVisualContent("Electrical wiring panel with switches and motor", "ye machine dekho");
check("machine -> engineering safety", machine.kind === "machine-electrical" && V.visualExpertInstruction(machine).includes("Safety guardrail"));
check("visual guidance EN+HI present", V.VISUAL_GUIDANCE_EN.includes("Deep Visual Knowledge") && V.VISUAL_GUIDANCE_HI.includes("Deep Visual Knowledge"));

/* ---- Wiring present in the app ---- */
const read = (rel) => readFileSync(join(ROOT, rel), "utf-8");
check("persona co-pilot EN+HI", read("lib/persona.ts").includes("${COPILOT_GUIDANCE_EN}") && read("lib/persona.ts").includes("${COPILOT_GUIDANCE_HI}"));
check("kids co-pilot guidance", read("lib/audience.ts").includes("${COPILOT_KIDS_HI}"));
check("live co-pilot line", read("lib/gemini-live-core.ts").includes("${COPILOT_LIVE_LINE}"));
check("super-brain cross-domain task", read("lib/super-brain.ts").includes('"cross-domain-synthesis"'));
check("swarm synthesis + domain notes", read("lib/super-brain-run.ts").includes("buildCrossDomainSynthesisPrompt") && read("lib/super-brain-run.ts").includes("domainNotesFor"));
check("swarm skill domain tag saved", read("lib/super-brain-run.ts").includes("domain: domainDetection.primary"));
check("chat route legal/financial refusal", read("app/api/chat/route.ts").includes("legal-verdict-refusal") && read("app/api/chat/route.ts").includes("financial-decision-refusal"));
check("learned-skills domain field", read("lib/learned-skills.ts").includes("domain?: DomainId"));
check("vision route deep inspection prompt", read("app/api/vision/route.ts").includes("Inspect this image deeply"));
check("chat route visual classification wired", read("app/api/chat/route.ts").includes("classifyVisualContent"));

console.log(`\nCo-pilot checks: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
