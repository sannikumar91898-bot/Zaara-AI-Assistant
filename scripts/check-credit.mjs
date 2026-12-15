#!/usr/bin/env node
/**
 * check-credit.mjs — creator credit checks (SANNI 2026-12-12:
 * "Haan, har jagah mera naam-credit jodo").
 * Transpiles lib/credit.ts (+ self-research deps) with the repo's
 * typescript package and verifies: the credit strings, the dated
 * research footer, idempotent append, persona/kids/Live wiring,
 * seed-skill credit, and UI surfaces carrying the credit.
 * No network, no key. Run: node scripts/check-credit.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-credit-check-"));
for (const name of [
  "credit", "medical", "ancient-wisdom", "domain-router", "papers",
  "research-memory", "self-research", "exoplanet", "learned-skills",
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

const require = createRequire(import.meta.url);
const C = require(join(dir, "credit.cjs"));
const S = require(join(dir, "self-research.cjs"));
const E = require(join(dir, "exoplanet.cjs"));
/* Mock storage before loading the Skill Vault. */
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const L = require(join(dir, "learned-skills.cjs"));
const read = (p) => readFileSync(join(ROOT, p), "utf-8");

let pass = 0;
let fail = 0;
const check = (name, ok) => {
  if (ok) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}`); }
};

check("creator name", C.CREATOR_NAME === "Sanni Thakur");
check("credit line", C.ZAARA_CREDIT_LINE === "Created by Sanni Thakur");
check(
  "architect line",
  C.ZAARA_ARCHITECT_LINE === "Created & Architected by Sanni Thakur",
);
check("copyright year 2026", C.ZAARA_COPYRIGHT_YEAR === 2026);
check(
  "about line",
  C.ZAARA_ABOUT_LINE ===
    "Zaara — Your smart personal AI assistant. Founder: Sanni Thakur | Developed by: Sanni Thakur & Team. Created & Architected by Sanni Thakur." &&
    C.ZAARA_FOUNDER_LINE ===
      "Founder: Sanni Thakur | Developed by: Sanni Thakur & Team",
);
check(
  "research header/footer timestamped",
  C.researchCreditHeader(new Date("2026-12-12T10:30:00Z")) ===
    "Researcher: Sanni Thakur | Assisted by Zaara AI | 2026-12-12 10:30 UTC" &&
    C.researchCreditFooter(new Date("2026-12-12T10:30:00Z")) ===
      C.researchCreditHeader(new Date("2026-12-12T10:30:00Z")),
);
const once = C.appendResearchCredit("Khoj mili.", new Date("2026-12-12T10:30:00Z"));
check(
  "append adds header + footer",
  once.startsWith("Researcher: Sanni Thakur | Assisted by Zaara AI | 2026-12-12 10:30 UTC\n") &&
    once.endsWith("\nResearcher: Sanni Thakur | Assisted by Zaara AI | 2026-12-12 10:30 UTC"),
);
check("append idempotent", C.appendResearchCredit(once) === once);
check("append empty untouched", C.appendResearchCredit("  ") === "  ");

check(
  "guidance EN names creator, no other",
  C.CREDIT_GUIDANCE_EN.includes("jiske founder Sanni Thakur hain") && C.CREDIT_GUIDANCE_EN.includes("Sanni Thakur aur unki team ne banaya hai") &&
    C.CREDIT_GUIDANCE_EN.includes("Never name any other"),
);
check(
  "guidance HI warm line",
  C.CREDIT_GUIDANCE_HI.includes("jiske founder Sanni Thakur hain, aur ise Sanni Thakur aur unki team ne banaya hai"),
);
check("kids EN+HI", C.CREDIT_KIDS_EN.includes("Sanni Thakur and his team made me") &&
  C.CREDIT_KIDS_HI.includes("Mujhe Sanni Thakur aur unki team ne banaya hai"));
check("live line", C.CREDIT_LIVE_LINE.includes("Sanni Thakur is your founder"));

check(
  "persona carries credit EN+HI",
  read("lib/persona.ts").includes("${CREDIT_GUIDANCE_EN}") &&
    read("lib/persona.ts").includes("${CREDIT_GUIDANCE_HI}"),
);
check(
  "kids persona carries credit",
  read("lib/audience.ts").includes("${CREDIT_KIDS_HI}") &&
    read("lib/audience.ts").includes("${CREDIT_KIDS_EN}"),
);
check(
  "live instruction carries credit",
  read("lib/gemini-live-core.ts").includes("${CREDIT_LIVE_LINE}"),
);

const summary = S.formatTopicUpdateSummary("Samundar", [], [], "hi");
check("topic summary header/footer", summary.includes("Researcher: Sanni Thakur | Assisted by Zaara AI |"));
const whatsNew = S.whatsNewReply(
  [{ name: "Samundar", lastSummary: "Purani khoj." }],
  "hi",
);
check("whats-new header+footer", whatsNew.split("Researcher: Sanni Thakur").length === 3);

check(
  "seed skill credit",
  E.EXOPLANET_SEED_SKILL.description.includes("Created by Sanni Thakur."),
);
const seeded = L.loadLearnedSkills();
check(
  "seed skill author + created_at",
  seeded.length === 1 && seeded[0].author === "Sanni Thakur" &&
    typeof seeded[0].createdAt === "number" && seeded[0].createdAt > 0,
);
const saved = L.saveLearnedSkill({
  name: "Credit test skill",
  description: "Author metadata check.",
  steps: ["Step one."],
  keywords: ["credit"],
});
check(
  "new skill author + created_at stamped",
  !!saved && saved.author === "Sanni Thakur" && saved.createdAt > 0,
);

for (const [name, path] of [
  ["settings about credit", "app/settings/page.tsx"],
  ["profile credit", "app/profile/page.tsx"],
  ["about page credit", "app/about/page.tsx"],
  ["workers credit", "app/workers/page.tsx"],
  ["footer credit", "components/Footer.tsx"],
]) {
  check(name, /ZAARA_(ABOUT|CREDIT|ARCHITECT)_LINE|researchCreditFooter/.test(read(path)));
}
check("README credit", read("README.md").includes("Created & Architected by Sanni Thakur. © 2026"));

console.log(`\n${pass}/${pass + fail} credit checks passed`);
process.exit(fail ? 1 : 0);
