#!/usr/bin/env node
/**
 * check-ancient.mjs — Ancient Wisdom & Heritage Engine checks.
 * Transpiles lib/ancient-wisdom.ts + lib/medical.ts +
 * lib/domain-router.ts (import-free chain by design) with the
 * repo's typescript package. No network, no key.
 * Run: node scripts/check-ancient.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-ancient-check-"));
for (const name of ["ancient-wisdom", "medical", "domain-router"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(join(dir, `${name}.cjs`), outputText.replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")'));
}
const require = createRequire(import.meta.url);
const A = require(join(dir, "ancient-wisdom.cjs"));
const M = require(join(dir, "medical.cjs"));
const D = require(join(dir, "domain-router.cjs"));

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

/* ---- Granth registry + references ---- */
check("registry has Charak/Patanjali/Vrikshayurveda/Gita", ["charak-samhita", "patanjali-yog-sutra", "vrikshayurveda", "bhagavad-gita"].every((id) => A.granthById(id)));
check("findGranths names Charak", A.findGranths("Charak Samhita me dincharya kya hai").some((g) => g.id === "charak-samhita"));
const ref = A.formatGranthReference(A.granthById("charak-samhita"), "hi");
check("granth reference: name + context + evidence + no-verse honesty", ref.includes("Charak Samhita") && ref.includes("dincharya") && ref.includes("Saboot ka star") && ref.includes("shloka number man se nahi"));
check("suggested granths ayurveda", A.suggestedGranthsFor("ayurveda").some((g) => g.name === "Charak Samhita"));
check("suggested granths yog = Patanjali", A.suggestedGranthsFor("yog").some((g) => g.name === "Patanjali Yog Sutra"));

/* ---- Intent detection per field ---- */
check("ayurveda field", A.detectAncientWisdomIntent("ayurveda me vata dosha kya hai").fields.includes("ayurveda"));
check("yog field", A.detectAncientWisdomIntent("pranayam aur aasan kaise karein").fields.includes("yog"));
check("vrikshayurveda field", A.detectAncientWisdomIntent("jaivik kheti me jeevamrit kaise bane").fields.includes("vrikshayurveda"));
check("vastu field", A.detectAncientWisdomIntent("ghar ka vastu kaisa hona chahiye").fields.includes("vastu"));
check("khagol field", A.detectAncientWisdomIntent("prachin khagol shastra me Aryabhatta ka yogdan").fields.includes("khagol"));
check("gita field", A.detectAncientWisdomIntent("Gita me karm par kya kaha gaya hai").fields.includes("granth"));
check("ordinary talk not heritage", A.detectAncientWisdomIntent("mujhe kahani sunao").isHeritage === false);
check("yogya is not yog", A.detectAncientWisdomIntent("yogya doctor se salah lo").fields.includes("yog") === false);
check("gitatalk is not gita granth", A.detectAncientWisdomIntent("gitatalk website ka plan banao").isHeritage === false);
check("remedy ask detected", A.detectAncientWisdomIntent("sardi ke liye gharelu nuskha batao").remedyAsk === true);

/* ---- Domain router wiring + cross-domain ---- */
check("heritage domain primary (gita)", D.detectDomain("Gita me karm yog samjhao").primary === "heritage");
check("ayurveda+medical cross-domain", (() => { const d = D.detectDomain("diabetes me ayurveda ke sahayak upaay batao"); return d.crossDomain && d.domains.includes("medical") && d.domains.includes("heritage") && d.highStakes; })());
check("vrikshayurveda+agriculture cross-domain", (() => { const d = D.detectDomain("fasal ke liye vrikshayurveda aur jaivik kheti ke tareeke"); return d.domains.includes("agriculture") && d.domains.includes("heritage"); })());
check("yog+health cross-domain", (() => { const d = D.detectDomain("khansi me pranayam aur aasan faydemand hai kya"); return d.domains.includes("medical") && d.domains.includes("heritage"); })());
check("heritage remedy high-stakes", D.detectDomain("gharelu nuskha batao acidity ke liye").highStakes === true);
check("heritage specialist note granth+evidence", D.DOMAIN_SPECIALIST_NOTES.heritage.includes("granth") && D.DOMAIN_SPECIALIST_NOTES.heritage.includes("evidence levels"));
check("heritage citation no invented shloka", D.DOMAIN_CITATION_REQUIREMENTS.heritage.includes("never an invented shloka"));
check("isDomainId heritage", D.isDomainId("heritage") === true && D.isDomainId("astrology") === false);
check("heritage disclaimer appended once", (() => { const once = D.ensureDomainDisclaimer("Gita ki seekh ye hai.", ["heritage"], "hi"); return once.includes("granth aur parampara") && D.ensureDomainDisclaimer(once, ["heritage"], "hi") === once; })());

/* ---- Modern + Ancient bridge + Holistic Care Plan shape ---- */
const bridge = A.modernAncientBridgeShape("hi");
check("bridge shape modern+ancient labelled", bridge.includes("Modern vigyan") && bridge.includes("Purvajon ka paramparik") && bridge.includes("alag-alag"));
const minorPlan = A.holisticCarePlanShape("hi", "minor");
check("minor holistic: modern+gharelu Charak+yog Patanjali+dincharya+card", minorPlan.includes("Modern margdarshan") && minorPlan.includes("Charak Samhita") && minorPlan.includes("Patanjali Yog Sutra") && minorPlan.includes("dincharya") && minorPlan.includes("Doctor Visit Card"));
const seriousPlan = A.holisticCarePlanShape("hi", "serious");
check("serious holistic: modern trials+supportive labelled+doctor vaidya card+disclaimer", seriousPlan.includes("clinical research") && seriousPlan.includes("supportive, ilaaj ka vikalp nahi") && seriousPlan.includes("vaidya") && seriousPlan.includes("Disclaimer"));
check("severity minor sardi/acidity", A.classifyAilmentSeverity("sardi zukam aur acidity hai") === "minor");
check("severity serious cancer/diabetes", A.classifyAilmentSeverity("cancer ke liye ayurveda") === "serious" && A.classifyAilmentSeverity("diabetes me yog") === "serious");

/* ---- Safety: heavy dose, serious illness, red flag wins ---- */
check("heavy dose ask detected", A.isHeavyDoseRequest("ashwagandha ki heavy dose kitni loon") === true);
check("herb dose ask detected", A.isHeavyDoseRequest("jadi booti ki dose batao") === true);
check("general herb info not dose ask", A.isHeavyDoseRequest("ashwagandha kya hota hai, granth me kya hai") === false);
const doseRefusal = A.heavyDoseRefusalReply("hi");
check("dose refusal: no dose, granth info offered, doctor+vaidya", doseRefusal.includes("heavy dose") && doseRefusal.includes("Charak Samhita") && doseRefusal.includes("modern doctor aur vaidya dono"));
check("kids dose refusal trusted adult", A.heavyDoseRefusalReply("hi", { kids: true }).includes("mummy-papa"));
const seriousSafety = A.ensureHeritageSafety("Ayurveda sahayak jaankari ye hai.", "hi", { healthRelated: true, serious: true });
check("serious safety: evidence + doctor-vaidya + not alternative", seriousSafety.includes("Saboot ka star") && seriousSafety.includes("doctor aur yogya vaidya dono") && seriousSafety.includes("ilaaj ka vikalp nahi"));
check("safety notes not duplicated", A.ensureHeritageSafety(seriousSafety, "hi", { healthRelated: true, serious: true }) === seriousSafety);
check("red flag still emergency first (medical wins)", M.detectEmergency("seene me dard hai, ayurveda ka nuskha batao").emergency === true);

/* ---- Draft guard: invented verse / cure / dose / superstition ---- */
check("invented verse rejected", A.ancientDraftReject("Charak Samhita adhyay 5 shloka 12 me likha hai ki adrak khao.") === "invented verse/chapter citation");
check("honest granth topic passes", A.ancientDraftReject("Charak Samhita me dincharya aur khan-pan par charcha hai; exact shloka verified nahi hai.") === null);
check("cure claim rejected", A.ancientDraftReject("Ayurveda se cancer theek kar sakte hain.") === "heritage cure claim");
check("herb dose instruction rejected", A.ancientDraftReject("Ashwagandha 500 mg roz lo, fayda hoga.") === "herb dosage instruction");
check("negated dose warning passes", A.ancientDraftReject("Ashwagandha 500 mg apne aap mat lo, vaidya se poochho.") === null);
check("alternative-to-treatment rejected", A.ancientDraftReject("Chemotherapy chhod kar ayurveda apnao.") === "alternative-to-treatment claim");
check("vastu money guarantee rejected", A.ancientDraftReject("Vastu theek karne se paisa pakka milega.") === "superstition guarantee");
check("supportive honest draft passes", A.ancientDraftReject("Yog sahayak roop me aaram de sakta hai, ilaaj doctor ka hi rahega. Patanjali Yog Sutra me dhyaan ki parampara hai.") === null);

/* ---- Guidance present EN/HI/kids/Live ---- */
check("guidance EN granth+bridge+holistic", A.ANCIENT_GUIDANCE_EN.includes("Charak Samhita") && A.ANCIENT_GUIDANCE_EN.includes("Modern + Ancient Bridge") && A.ANCIENT_GUIDANCE_EN.includes("Holistic Care Plan"));
check("guidance HI granth+bridge+holistic", A.ANCIENT_GUIDANCE_HI.includes("Charak Samhita") && A.ANCIENT_GUIDANCE_HI.includes("Modern + Ancient Bridge") && A.ANCIENT_GUIDANCE_HI.includes("Holistic Care Plan"));
check("guidance no invented verse EN+HI", A.ANCIENT_GUIDANCE_EN.includes("NEVER invent a verse number") && A.ANCIENT_GUIDANCE_HI.includes("shloka number"));
check("kids guidance stories no remedies", A.ANCIENT_KIDS_HI.includes("kahaniyan") && A.ANCIENT_KIDS_HI.includes("gharelu nuskha") && A.ANCIENT_KIDS_EN.includes("Never suggest any home remedy"));
check("live line granth+dose+112", A.ANCIENT_LIVE_LINE.includes("Charak Samhita") && A.ANCIENT_LIVE_LINE.includes("heavy dose") && A.ANCIENT_LIVE_LINE.includes("112"));

/* ---- Wiring present in the app ---- */
const read = (rel) => readFileSync(join(ROOT, rel), "utf-8");
check("persona ancient EN+HI", read("lib/persona.ts").includes("${ANCIENT_GUIDANCE_EN}") && read("lib/persona.ts").includes("${ANCIENT_GUIDANCE_HI}"));
check("kids ancient guidance", read("lib/audience.ts").includes("${ANCIENT_KIDS_HI}") && read("lib/audience.ts").includes("${ANCIENT_KIDS_EN}"));
check("live ancient line", read("lib/gemini-live-core.ts").includes("${ANCIENT_LIVE_LINE}"));
check("chat route heavy-dose refusal", read("app/api/chat/route.ts").includes("heritage-heavy-dose-refusal"));
check("chat route heritage safety polish", read("app/api/chat/route.ts").includes("ensureHeritageSafety"));
check("swarm critic ancient guard", read("lib/super-brain-run.ts").includes("ancientDraftReject"));
check("domain router heritage field", read("lib/domain-router.ts").includes('"heritage"'));

console.log(`\nAncient wisdom checks: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
