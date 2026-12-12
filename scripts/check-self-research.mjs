#!/usr/bin/env node
/**
 * check-self-research.mjs — Self-Research & Knowledge Update checks.
 * Transpiles lib/self-research.ts (+ deps) with the repo's
 * typescript package and exercises topic registry, seed-once true
 * deletion, daily due gate, update dedupe + citation honesty with
 * mocked API responses, chat-command routing both ways, decision
 * tiers, and digest lines. No network, no key.
 * Run: node scripts/check-self-research.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-self-research-check-"));
for (const name of [
  "medical", "ancient-wisdom", "domain-router", "papers",
  "research-memory", "self-research", "decision-engine", "names", "ultron", "credit",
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

/* Mock browser storage before loading the topic registry. */
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const require = createRequire(import.meta.url);
const S = require(join(dir, "self-research.cjs"));
const D = require(join(dir, "decision-engine.cjs"));
const U = require(join(dir, "ultron.cjs"));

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

/* ---- Seed topics: today's three, once ---- */
const seeded = S.loadResearchTopics();
check("3 seed topics on first load", seeded.length === 3);
check(
  "seed names are today's topics",
  ["Khatarnak bimariyan", "Aushadhiya paudhe", "Samundar ki anjaan species"].every((n) =>
    seeded.some((t) => t.name === n),
  ),
);
check(
  "seed domains medical/heritage/science",
  seeded.find((t) => t.name === "Khatarnak bimariyan")?.domain === "medical" &&
    seeded.find((t) => t.name === "Aushadhiya paudhe")?.domain === "heritage" &&
    seeded.find((t) => t.name === "Samundar ki anjaan species")?.domain === "science",
);
check("no duplicate seeds on second load", S.loadResearchTopics().length === 3);

/* ---- Add / dedupe / domain+query mapping ---- */
const added = S.addResearchTopic("Antariksh");
check("add topic works", !!added && !added.existed && added.topic.name === "Antariksh");
check("antariksh domain science", added.topic.domain === "science");
check("antariksh query english", added.topic.query.includes("space"));
const again = S.addResearchTopic("antariksh");
check("same topic dedupes", !!again && again.existed && again.topic.id === added.topic.id);
check("query mapping bimari", S.queryForTopicName("khatarnak bimari").includes("disease"));
check("domain mapping paudhe heritage", S.domainForTopicName("aushadhiya paudhe") === "heritage");

/* ---- Daily due gate + recording ---- */
const today = S.localDateStr();
check("never-checked topics are due", S.dueResearchTopics().length === 4);
const recorded = S.recordTopicUpdate(added.topic.id, {
  newPapers: [{ title: "A Brand New Exoplanet Paper" }],
  summary: "1 nayi research mili",
});
check("record stamps today", recorded?.lastUpdateDate === today);
check("record counts findings", recorded?.findingsCount === 1);
check("recorded topic no longer due", !S.dueResearchTopics().some((t) => t.id === added.topic.id));
check("seen key saved", recorded.seenPaperKeys.includes("a brand new exoplanet paper"));

/* ---- Update runner: dedupe + citation honesty (mocked APIs) ---- */
const arxivFeed = `<?xml version="1.0"?><feed>
<entry><id>http://arxiv.org/abs/2612.00001v1</id><title>A Brand New Exoplanet Paper</title>
<summary>Already seen.</summary><published>2026-12-12T00:00:00Z</published>
<author><name>Old Author</name></author></entry>
<entry><id>http://arxiv.org/abs/2612.00002v1</id><title>Fresh Ocean Species Discovery</title>
<summary>New.</summary><published>2026-12-12T00:00:00Z</published>
<author><name>New Author</name></author></entry>
</feed>`;
const s2Json = {
  data: [
    {
      title: "Fresh Ocean Species Discovery",
      authors: [{ name: "New Author" }],
      year: 2026,
      url: "https://www.semanticscholar.org/paper/abc",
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
const oceanTopic = S.loadResearchTopics().find((t) => t.name === "Samundar ki anjaan species");
const update = await S.runTopicUpdate(
  { ...oceanTopic, seenPaperKeys: ["a brand new exoplanet paper"] },
  { locale: "hi", fetchFn: mockFetch },
);
check("update ok when sources answer", update.ok === true);
check("seen paper deduped, cross-source duplicate deduped", update.newPapers.length === 1);
check("new paper is the fresh one", update.newPapers[0]?.title === "Fresh Ocean Species Discovery");
check(
  "summary cites real paper + link only",
  update.summary.includes("Fresh Ocean Species Discovery") &&
    update.summary.includes("arxiv.org/abs/2612.00002") &&
    !update.summary.includes("A Brand New Exoplanet Paper"),
);

const failFetch = async () => {
  throw new Error("network down");
};
const failed = await S.runTopicUpdate(oceanTopic, { locale: "hi", fetchFn: failFetch });
check("all sources fail -> ok:false, nothing invented", failed.ok === false && failed.newPapers.length === 0);
check("failure summary honest", failed.summary.includes("andaze se kuch nahi"));

const noneNew = await S.runTopicUpdate(
  { ...oceanTopic, seenPaperKeys: ["a brand new exoplanet paper", "fresh ocean species discovery"] },
  { locale: "en", fetchFn: mockFetch },
);
check("nothing new said plainly", noneNew.ok && noneNew.newPapers.length === 0 && noneNew.summary.includes("Nothing new"));

/* ---- Medical topic checks PubMed too ---- */
check(
  "medical sources include PubMed",
  S.sourcesForDomain("medical").includes("PubMed") &&
    S.sourcesForDomain("heritage").includes("PubMed") &&
    !S.sourcesForDomain("science").includes("PubMed"),
);

/* ---- Chat command routing, both ways ---- */
check(
  "add-topic command",
  S.detectSelfResearchCommand("antariksh par research karo aur yaad rakho")?.kind === "add-topic" &&
    S.detectSelfResearchCommand("antariksh par research karo aur yaad rakho")?.topic === "antariksh",
);
check(
  "add-topic topic-jodo shape",
  S.detectSelfResearchCommand("research topics me samundar jodo")?.topic === "samundar",
);
check("update-all command", S.detectSelfResearchCommand("meri research update karo")?.kind === "update-all");
check("whats-new command", S.detectSelfResearchCommand("kya naya mila?")?.kind === "whats-new");
check("list-topics command", S.detectSelfResearchCommand("mere research topics batao")?.kind === "list-topics");
check("emotional talk never spawns", S.detectSelfResearchCommand("aaj man udaas hai") === null);
check("simple talk never spawns", S.detectSelfResearchCommand("kya haal hai") === null);
check(
  "bare research question is not a topic command",
  S.detectSelfResearchCommand("exoplanet par latest research kya kehti hai") === null,
);
check("greeting never spawns", S.detectSelfResearchCommand("namaste zaara") === null);

/* ---- Replies from saved data only ---- */
check("whats-new honest when nothing saved", S.whatsNewReply([], "hi").includes("update save nahi"));
check("topic list shows seeds", S.topicListReply(S.loadResearchTopics(), "hi").includes("Khatarnak bimariyan"));

/* ---- Decision tiers ---- */
check("background research Tier 1", D.decisionTier("background-research") === 1);
check("Tier 1 auto only when autonomous ON", D.decide("background-research", true).actNow === true);
check("Tier 1 asks when autonomous OFF", D.decide("background-research", false).actNow === false);
check("sharing/posting Tier 2 confirmation", D.decide("post-publish", true).needsConfirmation === true);

/* ---- Morning digest lines ---- */
const freshTopics = [
  {
    id: "t1", name: "Antariksh", query: "space", domain: "science", createdAt: Date.now(),
    lastUpdatedAt: Date.now(), lastUpdateDate: today, findingsCount: 2,
    seenPaperKeys: [], lastSummary: "2 nayi research mili:\n1. Paper",
  },
];
const lines = S.recentResearchDigestLines(freshTopics, "hi");
check("digest lines from fresh update", lines.length === 3 && lines[1].includes("Antariksh") && lines[2].startsWith("Researcher: Sanni Thakur | Assisted by Zaara AI |"));
check("digest lines empty when stale", S.recentResearchDigestLines(
  [{ ...freshTopics[0], lastUpdatedAt: Date.now() - 5 * 86400000 }], "hi",
).length === 0);
const digest = U.buildMorningDigest({ locale: "hi", memories: [], researchUpdates: lines });
check("morning digest shows research update", digest.includes("Research update") && digest.includes("Antariksh"));
const plainDigest = U.buildMorningDigest({ locale: "hi", memories: [] });
check("digest without updates invents nothing", !plainDigest.includes("Research update"));

/* ---- True deletion: topic gone, seed never resurrects ---- */
const seed = S.loadResearchTopics().find((t) => t.name === "Khatarnak bimariyan");
check("delete seed topic", S.deleteResearchTopic(seed.id) === true);
check("deleted seed stays gone", !S.loadResearchTopics().some((t) => t.name === "Khatarnak bimariyan"));
check("scrub removes matching topic", S.scrubResearchTopics("antariksh") === 1);
S.clearResearchTopics();
check("clear-all empties vault, seeds do not resurrect", S.loadResearchTopics().length === 0);
check("storage key itself gone", store.get(S.RESEARCH_TOPICS_KEY) === undefined);

/* ---- Guidance + wiring ---- */
check("EN guidance honest limits", S.SELF_RESEARCH_GUIDANCE_EN.includes("never claim you worked"));
check("HI guidance Tier 2 sharing", S.SELF_RESEARCH_GUIDANCE_HI.includes("Tier 2"));
check("kids guidance no saving", S.SELF_RESEARCH_KIDS_EN.includes("do not save research"));
check("background note honest", S.SELF_RESEARCH_BACKGROUND_NOTE.includes("cannot work or notify while the app is closed"));
const persona = readFileSync(join(ROOT, "lib/persona.ts"), "utf-8");
const audience = readFileSync(join(ROOT, "lib/audience.ts"), "utf-8");
const live = readFileSync(join(ROOT, "lib/gemini-live-core.ts"), "utf-8");
const chatbox = readFileSync(join(ROOT, "components/ChatBox.tsx"), "utf-8");
const workersPage = readFileSync(join(ROOT, "app/workers/page.tsx"), "utf-8");
const deletion = readFileSync(join(ROOT, "lib/deletion.ts"), "utf-8");
check("persona EN+HI wired", persona.includes("${SELF_RESEARCH_GUIDANCE_EN}") && persona.includes("${SELF_RESEARCH_GUIDANCE_HI}"));
check("kids EN+HI wired", audience.includes("${SELF_RESEARCH_KIDS_EN}") && audience.includes("${SELF_RESEARCH_KIDS_HI}"));
check("live line wired", live.includes("${SELF_RESEARCH_LIVE_LINE}"));
check("chat commands wired", chatbox.includes("detectSelfResearchCommand") && chatbox.includes("dueResearchTopics"));
check("knowledge vault wired", workersPage.includes("Knowledge vault") && workersPage.includes("Update now"));
check("deletion wired", deletion.includes("clearResearchTopics") && deletion.includes("RESEARCH_TOPICS_KEY"));

console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
