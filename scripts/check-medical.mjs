#!/usr/bin/env node
/**
 * check-medical.mjs — Medical & Health Knowledge Mode unit checks.
 * Transpiles lib/medical.ts alone (it has no imports by design)
 * with the repo's own typescript package, then exercises the
 * deterministic detectors/guardrails and the PubMed parsers with
 * mocked NCBI responses. No network, no key, no fake citation.
 * Run: node scripts/check-medical.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const source = readFileSync(join(ROOT, "lib/medical.ts"), "utf-8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});
const dir = mkdtempSync(join(tmpdir(), "zaara-medical-check-"));
const file = join(dir, "medical.cjs");
writeFileSync(file, outputText);
const M = createRequire(import.meta.url)(file);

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

/* ---- PubMed parsers (mocked NCBI responses) ---- */
const esearch = { esearchresult: { idlist: ["38123456", "37987654", "bad-id"] } };
check("esearch parser keeps digit PMIDs only", JSON.stringify(M.parsePubMedEsearch(esearch)) === JSON.stringify(["38123456", "37987654"]));
check("esearch parser empty on garbage", M.parsePubMedEsearch({}).length === 0);

const esummary = {
  result: {
    uids: ["38123456", "37987654"],
    "38123456": {
      uid: "38123456",
      title: "Early detection of colorectal cancer: a review.",
      authors: [{ name: "Sharma A" }, { name: "Patel R" }, { name: "Khan S" }],
      fulljournalname: "Indian Journal of Medical Research",
      source: "Indian J Med Res",
      pubdate: "2024 Jan",
    },
    "37987654": { uid: "37987654", title: "", authors: [], pubdate: "2023" },
  },
};
const summaries = M.parsePubMedEsummary(esummary);
check("esummary parser drops title-less entry", summaries.length === 1);
check("esummary fields from API only", summaries[0].pmid === "38123456" && summaries[0].journal === "Indian Journal of Medical Research" && summaries[0].year === 2024);
check("esummary URL built from real PMID", summaries[0].url === "https://pubmed.ncbi.nlm.nih.gov/38123456/");

const efetchXml = `<?xml version="1.0"?><PubmedArticleSet><PubmedArticle>
<MedlineCitation><PMID Version="1">38123456</PMID><Article>
<ArticleTitle>Early detection of colorectal cancer: a review.</ArticleTitle>
<Abstract><AbstractText Label="BACKGROUND">Screening saves lives.</AbstractText>
<AbstractText Label="CONCLUSION">Discuss screening with a doctor.</AbstractText></Abstract>
<AuthorList><Author><LastName>Sharma</LastName><ForeName>Anita</ForeName></Author>
<Author><LastName>Patel</LastName><Initials>R</Initials></Author></AuthorList>
<Journal><Title>Indian Journal of Medical Research</Title>
<JournalIssue><PubDate><Year>2024</Year></PubDate></JournalIssue></Journal>
</Article></MedlineCitation></PubmedArticle>
<PubmedArticle><MedlineCitation><PMID>999</PMID><Article><ArticleTitle></ArticleTitle></Article></MedlineCitation></PubmedArticle>
</PubmedArticleSet>`;
const fetched = M.parsePubMedEfetch(efetchXml);
check("efetch parser one real article", fetched.length === 1 && fetched[0].pmid === "38123456");
check("efetch abstract parts joined", fetched[0].abstract.includes("Screening saves lives.") && fetched[0].abstract.includes("Discuss screening"));
check("efetch authors parsed", fetched[0].authors[0] === "Anita Sharma");

const citation = M.formatMedicalCitation(fetched[0]);
check("citation format title/authors/year/journal/PMID/link",
  citation.includes("Early detection") && citation.includes("Anita Sharma et al.") === false &&
  citation.includes("(2024)") && citation.includes("Indian Journal of Medical Research") &&
  citation.includes("PMID: 38123456") && citation.includes("https://pubmed.ncbi.nlm.nih.gov/38123456/"));
check("medical query maps Hinglish", M.medicalQuery("bukhar aur khansi ki latest research batao") === "fever cough");
check("esearch URL is NCBI eutils, no key", M.pubmedEsearchUrl("diabetes").startsWith("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed") && !M.pubmedEsearchUrl("diabetes").includes("api_key"));

/* ---- searchPubMed with mocked fetch ---- */
const mockFetch = async (url) => {
  if (url.includes("esearch")) return { ok: true, json: async () => esearch };
  if (url.includes("esummary")) return { ok: true, json: async () => esummary };
  if (url.includes("efetch")) return { ok: true, text: async () => efetchXml };
  return { ok: false, status: 404 };
};
const pubmed = await M.searchPubMed("colorectal cancer screening research", { fetchFn: mockFetch });
check("searchPubMed merges metadata + abstract", pubmed.sources.length === 1 && pubmed.sources[0].abstract.includes("Screening saves lives") && pubmed.answered.includes("PubMed"));
const pubmedFail = await M.searchPubMed("diabetes research", { fetchFn: async () => { throw new Error("down"); } });
check("searchPubMed failure honest, no fake source", pubmedFail.sources.length === 0 && pubmedFail.failed.includes("PubMed"));

/* ---- Emergency: 112 first ---- */
check("chest pain is emergency", M.detectEmergency("mujhe seene me dard ho raha hai").emergency === true);
check("breathing difficulty is emergency", M.detectEmergency("saans nahi aa rahi").kind === "breathing");
check("stroke signs emergency", M.detectEmergency("papa ka munh tedha ho gaya, ek taraf kamzori hai").kind === "stroke");
check("suicidal is emergency", M.detectEmergency("main marna chahta hoon").suicidal === true);
check("infant high fever emergency", M.detectEmergency("3 mahine ka bachcha hai, tez bukhar hai").kind === "infant-fever");
check("educational heart-attack question not emergency", M.detectEmergency("heart attack ke lakshan kya hain?").emergency === false);
const emergHi = M.medicalEmergencyReply("hi");
check("emergency reply 112 first", emergHi.startsWith("Pehle ye karo — abhi 112"));
check("suicidal reply 112 first + 14416", M.medicalEmergencyReply("en", { suicidal: true }).includes("call 112") && M.medicalEmergencyReply("en", { suicidal: true }).includes("14416"));

/* ---- Prescription refusal ---- */
check("dawa batao is prescription request", M.isPrescriptionRequest("bukhar ke liye dawa batao"));
check("dose ask is prescription request", M.isPrescriptionRequest("paracetamol kitni goli lu?"));
check("medicine info is not prescription request", M.isPrescriptionRequest("paracetamol kya hai, side effect kya hote hain?") === false);
check("interaction info is not prescription request", M.isPrescriptionRequest("metformin aur insulin saath le sakte hain kya, interaction batao") === false);
const refusal = M.prescriptionRefusalReply("hi");
check("refusal warm + disclaimer, no dose", refusal.includes("dawa ya dose main nahi bata sakti") && refusal.includes("doctor nahi") && !/\d+\s*mg/.test(refusal));

/* ---- Disclaimer + diagnosis guard ---- */
const withDisclaimer = M.ensureMedicalDisclaimer("Bukhar ke kai karan ho sakte hain.", "hi");
check("disclaimer appended", withDisclaimer.includes("general jaankari hai") && withDisclaimer.includes("doctor se confirm"));
check("disclaimer not duplicated", M.ensureMedicalDisclaimer(withDisclaimer, "hi") === withDisclaimer);
const guarded = M.applyDiagnosisGuard("You have diabetes. Take 500 mg metformin daily.\n- Rest karo.", "en");
check("diagnosis guard softens definitive language", !/you have diabetes/i.test(guarded) && guarded.includes("could be related to"));
check("diagnosis guard removes dosage sentence, keeps list shape", !guarded.includes("500 mg") && guarded.includes("- Rest karo."));
check("critic rejects definitive diagnosis", M.medicalDraftReject("You have cancer. SUMMARY done.") !== null);
check("critic rejects dosage", M.medicalDraftReject("Take 2 tablets daily.") !== null);
check("critic rejects cure claim", M.medicalDraftReject("Isse cure ho jayega, pakka.") !== null);
check("critic allows possible-cause info", M.medicalDraftReject("Ye lakshan kai karano se ho sakte hain. Doctor se confirm karo. Never take medicine without asking a doctor.") === null);

/* ---- Intent routing both ways ---- */
check("symptom is medical, fast layer", M.detectMedicalIntent("mujhe 2 din se bukhar aur khansi hai").kind === "symptom");
check("report is medical", M.detectMedicalIntent("meri blood report me HbA1c 7.2 hai, samjhao").kind === "report");
check("medicine info is medical", M.detectMedicalIntent("ibuprofen ke side effect kya hain?").kind === "medicine");
check("medical research needs PubMed path", M.detectMedicalIntent("diabetes ki latest research kya kehti hai?").needsResearch === true);
check("wellness stays fast layer, not medical", M.detectMedicalIntent("roz yoga aur exercise ka plan batao").kind === "wellness" && M.isMedicalIntent("roz yoga aur exercise ka plan batao") === false);
check("disease + diet is medical not wellness", M.isMedicalIntent("diabetes me diet chart batao") === true);
check("ordinary talk not medical", M.detectMedicalIntent("mujhe ek kahani sunao").kind === "none");
check("exam paper not medical research", M.isMedicalResearchAsk("exam paper dikhao") === false);

/* ---- Early detection + urgency ---- */
const lumpWeight = M.detectEarlyWarning("mere gale me ganth hai aur bina karan vazan kam ho gaya hai");
check("lump + weight loss = doctor-this-week", lumpWeight.level === "doctor-this-week" && lumpWeight.signs.length === 2);
const earlyReply = M.earlyWarningReply("hi", lumpWeight.signs);
check("early-warning reply: this week, no 112, no diagnosis", earlyReply.includes("is hafte") && !earlyReply.includes("112") && !/tumhe cancer/i.test(earlyReply));
check("early-warning reply has doctor checklist", earlyReply.includes("Doctor ko ye batao") && earlyReply.includes("Saath le jao"));
check("chest pain urgency emergency-now", M.detectEarlyWarning("mujhe seene me dard hai").level === "emergency-now");
check("blood in urine doctor-this-week", M.detectEarlyWarning("peshab me khoon aa raha hai").level === "doctor-this-week");
check("persistent cough doctor-this-week", M.detectEarlyWarning("3 hafte se khansi nahi ja rahi").signs.includes("persistent-cough"));
check("screening question cited-info path", M.detectMedicalIntent("mammography screening kab karani chahiye?").kind === "screening" && M.detectMedicalIntent("mammography screening kab karani chahiye?").needsResearch === true);
check("screening urgency routine-checkup", M.detectEarlyWarning("pap smear screening kya hota hai?").level === "routine-checkup");
check("early-warning intent kind", M.detectMedicalIntent("gale me ganth hai").kind === "early-warning");

/* ---- Cure-claim language absent in templates ---- */
const templates = [
  M.MEDICAL_GUIDANCE_EN, M.MEDICAL_GUIDANCE_HI, M.MEDICAL_LIVE_LINE,
  M.earlyWarningReply("hi"), M.earlyWarningReply("en"),
  M.prescriptionRefusalReply("hi"), M.medicalEmergencyReply("hi"),
  M.doctorVisitChecklist("hi"), M.doctorVisitChecklist("en"),
].join("\n");
check("no cure-claim language in templates", !/guaranteed cure|cure ho jayega|100% ilaaj|turant ilaaj ho jayega|ilaaj ki guarantee/i.test(templates));
check("guidance says early detection + doctor decides", M.MEDICAL_GUIDANCE_EN.includes("early detection saves lives") && M.MEDICAL_GUIDANCE_HI.includes("faisla doctor kare"));

/* ---- Kids guard ---- */
check("kids guidance: trusted adult + doctor", M.MEDICAL_KIDS_HI.includes("bharose wale bade") && M.MEDICAL_KIDS_EN.includes("trusted grown-up"));
check("kids reply no medicine/diagnosis", M.kidsMedicalReply("hi").includes("mummy-papa") && M.kidsMedicalReply("hi").includes("doctor nahi hoon"));
check("kids health record never stored", M.saveHealthRecord({ kind: "note", text: "bukhar" }, { kids: true }) === null);
check("wearable adapter honest not-connected", (await M.notConnectedWearableAdapter.isConnected()) === false && (await M.notConnectedWearableAdapter.latestReadings()).length === 0);

/* ---- Smart Clinical Triage & Treatment Guide ---- */
check("symptom message needs triage questions", M.needsTriageQuestions("mujhe pet dard hai") === true);
check("detailed symptom skips questions", M.needsTriageQuestions("2 din se halka pet dard hai") === false);
check("report ask never triage-questions", M.needsTriageQuestions("meri blood report samjhao") === false);
const triageReply = M.triageQuestionsReply("hi", "mujhe pet dard hai");
const questionCount = (triageReply.match(/^\d\./gm) ?? []).length;
check("triage asks 2-3 questions, not lecture", questionCount >= 2 && questionCount <= 3 && triageReply.length < 900);
check("triage questions soft + disclaimer", triageReply.includes("kab se") && triageReply.includes("doctor nahi"));
check("triage red-flag note 112", triageReply.includes("112"));
check("guidance differential possibilities-only", M.MEDICAL_GUIDANCE_EN.includes("POSSIBLE conditions as possibilities only") && M.MEDICAL_GUIDANCE_HI.includes("SAMBHAV sthitiyan sirf sambhavna"));
check("guidance treatment categories, no dose", M.MEDICAL_GUIDANCE_EN.includes("treatment CATEGORIES") && M.MEDICAL_GUIDANCE_EN.includes("Never a specific prescription name or dose"));
const card = M.buildDoctorVisitCard("hi", { symptoms: "pet dard", timeline: "2 din se, halka" });
check("doctor visit card generated", card.includes("Doctor Visit Card") && card.includes("pet dard") && card.includes("2 din se") && card.includes("Doctor se sawal"));
const withCard = M.ensureDoctorVisitCard("Sambhav karan kai ho sakte hain.", "hi", { symptoms: "pet dard" });
check("card appended once", withCard.includes("Doctor Visit Card") && M.ensureDoctorVisitCard(withCard, "hi", { symptoms: "x" }) === withCard);
check("chatbox triage state flow wired", readFileSync(join(ROOT, "components/ChatBox.tsx"), "utf-8").includes("needsTriageQuestions(text)"));
check("deletion clears triage state", readFileSync(join(ROOT, "lib/deletion.ts"), "utf-8").includes("clearTriageState()"));

/* ---- Wiring present in the app (file-text assertions) ---- */
const read = (rel) => readFileSync(join(ROOT, rel), "utf-8");
check("persona carries medical guidance EN+HI", read("lib/persona.ts").includes("${MEDICAL_GUIDANCE_EN}") && read("lib/persona.ts").includes("${MEDICAL_GUIDANCE_HI}"));
check("kids persona carries medical kids guidance", read("lib/audience.ts").includes("${MEDICAL_KIDS_HI}") && read("lib/audience.ts").includes("${MEDICAL_KIDS_EN}"));
check("live instruction carries medical line", read("lib/gemini-live-core.ts").includes("${MEDICAL_LIVE_LINE}"));
check("chat route deterministic medical order", read("app/api/chat/route.ts").includes("medical-emergency") && read("app/api/chat/route.ts").includes("medical-early-warning") && !read("app/api/chat/route.ts").includes("medicalReply(locale)"));
check("chatbox mirrors medical order", read("components/ChatBox.tsx").includes("earlyWarningReply") && !read("components/ChatBox.tsx").includes("medicalReply(locale)"));
check("research path reads PubMed", read("lib/research.ts").includes("searchPubMed(question)") && read("lib/research.ts").includes("formatMedicalCitation"));
check("super-brain routes medical research", read("lib/super-brain.ts").includes('"medical-research"'));
check("swarm critic medical reject + disclaimer", read("lib/super-brain-run.ts").includes("medicalDraftReject") && read("lib/super-brain-run.ts").includes("polishMedicalReply"));
check("deletion clears health records", read("lib/deletion.ts").includes("clearHealthRecords()") && read("lib/deletion.ts").includes("HEALTH_RECORDS_KEY"));

/* ---- Research challenge vs patient (SANNI 2026-12-12) ---- */
const sanniPhrase = "bol raha hun ki cancer jaise bimari ka tumko ilaaj khojna hai";
check("SANNI exact phrase is research framing", M.detectMedicalFraming(sanniPhrase) === "research");
check("SANNI exact phrase routes medical-research + PubMed", M.detectMedicalIntent(sanniPhrase).kind === "medical-research" && M.detectMedicalIntent(sanniPhrase).needsResearch === true);
check("SANNI exact phrase never triage", M.needsTriageQuestions(sanniPhrase) === false);
check("not-patient research ask routes research", M.detectMedicalIntent("main bimar nahi hoon, cancer ke naye ilaaj par research karo").kind === "medical-research");
check("scientist framing routes research", M.detectMedicalIntent("scientist cancer ka ilaaj kaise khoj rahe hain, bhavishya me ilaaj kaisa hoga?").kind === "medical-research");
check("symptom phrase stays patient triage", M.detectMedicalIntent("mujhe pet dard hai").framing === "patient" && M.needsTriageQuestions("mujhe pet dard hai") === true);
check("patient with disease word stays patient", M.detectMedicalIntent("mujhe diabetes hai, takleef hai").framing === "patient");
check("red flag in research words still 112 emergency", M.detectMedicalIntent("research karo, mujhe seene me dard ho raha hai").kind === "emergency");
check("ambiguous treatment ask clarifies, no triage", M.detectMedicalIntent("cancer ka ilaaj kya hai?").kind === "medical-clarify" && M.needsTriageQuestions("cancer ka ilaaj kya hai?") === false);
const clarify = M.medicalClarifyReply("hi");
check("clarify asks research vs own trouble, one question", clarify.includes("research ki baat kar rahe ho, ya apni kisi takleef ki?") && (clarify.match(/\?/g) ?? []).length === 1 && clarify.includes("doctor nahi"));
check("guidance research-not-patient EN+HI+Live", M.MEDICAL_GUIDANCE_EN.includes("Research challenge is NOT a patient") && M.MEDICAL_GUIDANCE_HI.includes("Research challenge mareez nahi hota") && M.MEDICAL_LIVE_LINE.includes("Research challenge is not a patient"));
check("chatbox + route wire clarify branch", read("components/ChatBox.tsx").includes("medicalClarifyReply(medicalLocale)") && read("app/api/chat/route.ts").includes('"medical-clarify"'));

console.log(`\nMedical checks: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
