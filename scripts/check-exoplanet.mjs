#!/usr/bin/env node
/**
 * check-exoplanet.mjs — Exoplanet Candidate Vetting lesson checks.
 * Transpiles lib/exoplanet.ts + lib/domain-router.ts +
 * lib/learned-skills.ts with the repo's typescript package and
 * exercises the seed-once Skill Vault behaviour against a mocked
 * localStorage. No network, no key.
 * Run: node scripts/check-exoplanet.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-exoplanet-check-"));
for (const name of ["exoplanet", "medical", "ancient-wisdom", "domain-router", "learned-skills", "credit"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(join(dir, `${name}.cjs`), outputText.replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")'));
}

/* Mock browser storage before loading learned-skills. */
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const require = createRequire(import.meta.url);
const E = require(join(dir, "exoplanet.cjs"));
const L = require(join(dir, "learned-skills.cjs"));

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

/* ---- Seed skill content ---- */
const seed = E.EXOPLANET_SEED_SKILL;
check("seed name", seed.name === "Exoplanet Candidate Vetting");
check("seed domain science", seed.domain === "science");
check("seed steps cover multi-sector + starspots + catalogues + confirmation",
  seed.steps.length >= 6 &&
  seed.steps.join(" ").includes("every sector") &&
  seed.steps.join(" ").includes("starspots") &&
  seed.steps.join(" ").includes("TOI") &&
  seed.steps.join(" ").includes("radial velocity"));
check("seed carries the real numbers", seed.steps.join(" ").includes("304 ppm") && seed.steps.join(" ").includes("8.81-9.39"));

/* ---- Guidance strings ---- */
check("EN guidance: candidate not discovery", E.EXOPLANET_GUIDANCE_EN.includes("CANDIDATE, never a discovery"));
check("HI guidance: ummeedvaar not khoj", E.EXOPLANET_GUIDANCE_HI.includes("UMMEEDVAAR") && E.EXOPLANET_GUIDANCE_HI.includes("starspots"));
check("kids EN wonder + checking", E.EXOPLANET_KIDS_EN.includes("blink") && E.EXOPLANET_KIDS_EN.includes("real scientist"));
check("kids HI wonder + checking", E.EXOPLANET_KIDS_HI.includes("jhapakta") && E.EXOPLANET_KIDS_HI.includes("asli scientist"));
check("live line candidate honesty", E.EXOPLANET_LIVE_LINE.includes("only a candidate"));

/* ---- Seed-once vault behaviour ---- */
const first = L.loadLearnedSkills();
check("seed present on first load", first.some((s) => s.name === "Exoplanet Candidate Vetting"));
const seeded = first.find((s) => s.name === "Exoplanet Candidate Vetting");
check("seeded skill domain science", L.skillDomain(seeded) === "science");
check("seeded skill in science vault", L.learnedSkillsByDomain("science").some((s) => s.id === seeded.id));
check("matcher finds seed for exoplanet task",
  L.matchLearnedSkill("naya grah khoj — exoplanet transit signal check karo", first)?.id === seeded.id);
check("no duplicate on second load",
  L.loadLearnedSkills().filter((s) => s.name === "Exoplanet Candidate Vetting").length === 1);

/* ---- True deletion: deleted seed never re-seeds ---- */
check("delete seeded skill", L.deleteLearnedSkill(seeded.id) === true);
check("deleted seed stays gone", !L.loadLearnedSkills().some((s) => s.name === "Exoplanet Candidate Vetting"));
L.clearLearnedSkills();
check("clear-all does not resurrect seed", L.loadLearnedSkills().length === 0);

/* ---- Wiring ---- */
const persona = readFileSync(join(ROOT, "lib/persona.ts"), "utf-8");
const audience = readFileSync(join(ROOT, "lib/audience.ts"), "utf-8");
const live = readFileSync(join(ROOT, "lib/gemini-live-core.ts"), "utf-8");
check("persona EN+HI wired", persona.includes("${EXOPLANET_GUIDANCE_EN}") && persona.includes("${EXOPLANET_GUIDANCE_HI}"));
check("kids EN+HI wired", audience.includes("${EXOPLANET_KIDS_EN}") && audience.includes("${EXOPLANET_KIDS_HI}"));
check("live line wired", live.includes("${EXOPLANET_LIVE_LINE}"));

console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
