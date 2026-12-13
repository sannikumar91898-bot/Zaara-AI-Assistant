#!/usr/bin/env node
/**
 * check-science-lab.mjs — Autonomous Science Lab Phase 3 checks.
 * Transpiles lib/science-lab.ts (+ deps) with the repo's typescript
 * package and exercises: seed queue (Phase1/2/ocean) seed-once true
 * deletion, due/pick rotation, lab round dedupe + citation honesty
 * with mocked APIs, Discovery Report 4-part decision format + credit
 * + Golden Rule, source-failure honesty, chat-command routing both
 * ways, kids guidance, digest lines, deletion scrub.
 * No network, no key. Run: node scripts/check-science-lab.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-science-lab-check-"));
for (const name of [
  "medical", "ancient-wisdom", "domain-router", "papers",
  "research-memory", "self-research", "decision-engine", "credit",
  "science-lab",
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

const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const require = createRequire(import.meta.url);
const L = require(join(dir, "science-lab.cjs"));
const D = require(join(dir, "decision-engine.cjs"));
const read = (p) => readFileSync(join(ROOT, p), "utf-8");

let pass = 0;
let fail = 0;
const check = (name, cond) => {
  if (cond) pass++;
  else {
    fail++;
    console.log(`FAIL ${name}`);
  }
};

/* ---- Seed queue: Phase 1 + Phase 2 + ocean, once ---- */
const seeded = L.loadLabTopics();
check("3 seed lab topics", seeded.length === 3);
check(
  "seed names are roadmap topics",
  ["Khatarnak bimariyan", "Drug Repurposing", "Samundar ki anjaan species"].every((n) =>
    seeded.some((t) => t.name === n),
  ),
);
check("no duplicate seeds", L.loadLabTopics().length === 3);
check("background note honest app-closed", /cannot work or notify while the app is closed/.test(L.SCIENCE_LAB_BACKGROUND_NOTE));
check("background note no all-night claim", /no literal all-night lab/.test(L.SCIENCE_LAB_BACKGROUND_NOTE));

/* ---- Add / dedupe ---- */
const added = L.addLabTopic("Antariksh");
check("add lab topic", !!added && !added.existed);
check("same topic deduped", L.addLabTopic("antariksh")?.existed === true);
check("queue reply lists topics", L.labQueueReply(L.loadLabTopics(), "hi").includes("Drug Repurposing"));

/* ---- Due / pick rotation ---- */
check("never-run topics due", L.dueLabTopics().length === 4);
const firstPick = L.pickLabTopic();
check("pick returns a due topic", !!firstPick && !firstPick.lastRunDate);

/* ---- Lab round: dedupe + citation honesty (mocked APIs) ---- */
const arxivFeed = `<?xml version="1.0"?><feed>
<entry><id>http://arxiv.org/abs/2612.00001v1</id><title>An Old Ocean Paper</title>
<summary>Already seen.</summary><published>2026-12-12T00:00:00Z</published>
<author><name>Old Author</name></author></entry>
<entry><id>http://arxiv.org/abs/2612.00003v1</id><title>New Deep Sea Species Found</title>
<summary>New.</summary><published>2026-12-13T00:00:00Z</published>
<author><name>New Author</name></author></entry>
</feed>`;
const s2Json = {
  data: [
    {
      title: "New Deep Sea Species Found",
      authors: [{ name: "New Author" }],
      year: 2026,
      url: "https://www.semanticscholar.org/paper/xyz",
      tldr: { text: "Duplicate of the arXiv paper." },
    },
  ],
};
const mockFetch = async (url) => {
  const u = String(url);
  if (u.includes("arxiv.org")) return { ok: true, text: async () => arxivFeed, json: async () => ({}) };
  if (u.includes("semanticscholar")) return { ok: true, json: async () => s2Json, text: async () => "" };
  throw new Error(`unexpected url ${u}`);
};
const ocean = L.loadLabTopics().find((t) => t.name === "Samundar ki anjaan species");
const round = await L.runLabRound(
  { ...ocean, seenPaperKeys: ["an old ocean paper"] },
  { locale: "hi", fetchFn: mockFetch },
);
check("round ok when sources answer", round.ok === true);
check("seen + cross-source duplicate deduped", round.newPapers.length === 1);
check("new paper is the fresh one", round.newPapers[0]?.title === "New Deep Sea Species Found");
check("report is Discovery Report", round.report.includes("Discovery Report"));
check("report cites real paper + link only",
  round.report.includes("New Deep Sea Species Found") &&
  round.report.includes("arxiv.org/abs/2612.00003") &&
  !round.report.includes("An Old Ocean Paper"));
check("report carries Sanni credit", round.report.includes("Researcher: Sanni Thakur | Assisted by Zaara AI"));
check("report no cure/prescription claim", /ilaaj ka daava bilkul nahi/.test(round.report) && !/dawai lo|dose lo/i.test(round.report));
check("top finding 4-part format valid", D.decisionFormatIssues(round.report).length === 0);
check("report Golden Rule verification", /Golden Rule/.test(round.report) && /doctor\/scientist/.test(round.report));

/* ---- Record round: stamps, findings, saved report ---- */
const saved = L.recordLabRound(round);
check("report saved with author credit", !!saved && saved.author === "Sanni Thakur" && saved.newFindings === 1);
check("latest report is this round", L.latestDiscoveryReport()?.id === saved.id);
check("topic findings counted", L.loadLabTopics().find((t) => t.id === ocean.id)?.findingsCount === 1);
check("recorded topic no longer due today", !L.dueLabTopics().some((t) => t.id === ocean.id));
check("findings total", L.labFindingsTotal() === 1);
check("show-report reply from saved report", L.discoveryReportReply(L.latestDiscoveryReport(), "hi").includes("Discovery Report"));
check("digest lines fresh report", L.recentDiscoveryDigestLines(L.latestDiscoveryReport(), "hi").join(" ").includes("Science Lab Discovery Report"));
check("digest empty when stale", L.recentDiscoveryDigestLines(L.latestDiscoveryReport(), "hi", Date.now() + 72 * 3600_000).length === 0);

/* ---- Nothing new + source failure honesty ---- */
const noneNew = await L.runLabRound(
  { ...ocean, seenPaperKeys: ["an old ocean paper", "new deep sea species found"] },
  { locale: "en", fetchFn: mockFetch },
);
check("nothing new said plainly", noneNew.ok && noneNew.newPapers.length === 0 && /Nothing genuinely new/.test(noneNew.report));
const failRound = await L.runLabRound(ocean, {
  locale: "hi",
  fetchFn: async () => { throw new Error("network down"); },
});
check("all sources fail -> ok false", failRound.ok === false);
check("failure invents no finding", /andaze se koi khoj nahi/.test(failRound.report));
check("failed round records nothing", L.recordLabRound(failRound) === null);
check("no report honest when none", L.discoveryReportReply(null, "hi").includes("koi Discovery Report save nahi"));

/* ---- Chat command routing, both ways ---- */
check("run command HI", L.detectScienceLabCommand("science lab chalao")?.kind === "run-lab");
check("run command EN", L.detectScienceLabCommand("run the science lab")?.kind === "run-lab");
check("report command", L.detectScienceLabCommand("discovery report dikhao")?.kind === "show-report");
check("queue command", L.detectScienceLabCommand("lab queue dikhao")?.kind === "list-queue");
check("add command", L.detectScienceLabCommand("science lab me antariksh jodo")?.topic === "antariksh");
check("emotional talk never spawns", L.detectScienceLabCommand("aaj man udaas hai") === null);
check("simple talk never spawns", L.detectScienceLabCommand("kya haal hai") === null);
check("bare science question not command", L.detectScienceLabCommand("samundar me kya hota hai") === null);

/* ---- Guidance: honest limits, Golden Rule, kids ---- */
for (const [label, g] of [["EN", L.SCIENCE_LAB_GUIDANCE_EN], ["HI", L.SCIENCE_LAB_GUIDANCE_HI]]) {
  check(`${label} guidance honest closed-app`, /closed|band/.test(g));
  check(`${label} guidance Golden Rule`, /Golden Rule/.test(g));
  check(`${label} guidance no cure/prescription`, /no cure|ilaaj ka daava/.test(g));
  check(`${label} guidance 4-part top finding`, /4-part|4-hisse/.test(g));
}
check("kids no lab save EN", /do not save lab/.test(L.SCIENCE_LAB_KIDS_EN));
check("kids no lab save HI", /save nahi karti/.test(L.SCIENCE_LAB_KIDS_HI));
check("live line honest + verify first", /never claim you worked all night/.test(L.SCIENCE_LAB_LIVE_LINE));

/* ---- Wiring: chat, workers page, worker type, deletion ---- */
const chatbox = read("components/ChatBox.tsx");
check("chat handles lab commands", chatbox.includes("detectScienceLabCommand"));
check("chat app-open lab due one topic", chatbox.includes("dueLabTopics().slice(0, 1)"));
check("chat kids gate lab", chatbox.includes("lab report save nahi karti"));
const workersPage = read("app/workers/page.tsx");
check("workers Science Lab section", workersPage.includes("Science Lab — discovery queue"));
check("workers Run lab round 44px", workersPage.includes("Run lab round") && workersPage.includes("min-h-[44px]"));
check("workers honest note shown", workersPage.includes("SCIENCE_LAB_BACKGROUND_NOTE"));
check("worker type science-lab", read("lib/workers.ts").includes('"science-lab"'));
check("api accepts science-lab", read("app/api/workers/route.ts").includes('"science-lab"'));
const deletion = read("lib/deletion.ts");
check("deletion scrubs lab", deletion.includes("scrubScienceLab") && deletion.includes("clearScienceLab"));
check("persona guidance wired", read("lib/persona.ts").includes("SCIENCE_LAB_GUIDANCE_EN"));
check("audience kids wired", read("lib/audience.ts").includes("SCIENCE_LAB_KIDS_EN"));
check("live line wired", read("lib/gemini-live-core.ts").includes("SCIENCE_LAB_LIVE_LINE"));

/* ---- True deletion ---- */
check("scrub removes report", L.scrubScienceLab("New Deep Sea Species") >= 1 && L.loadDiscoveryReports().length === 0);
const drug = L.loadLabTopics().find((t) => t.name === "Drug Repurposing");
check("delete seed topic", L.deleteLabTopic(drug.id) === true);
check("deleted seed never re-seeds", !L.loadLabTopics().some((t) => t.name === "Drug Repurposing"));
L.clearScienceLab();
check("clear removes topics+reports+keys",
  L.loadLabTopics().length === 0 &&
  store.get(L.SCIENCE_LAB_TOPICS_KEY) === undefined &&
  store.get(L.SCIENCE_LAB_REPORTS_KEY) === undefined);

console.log(`\nscience-lab checks: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
