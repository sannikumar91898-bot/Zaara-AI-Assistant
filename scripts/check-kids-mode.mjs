// Kids-mode stale-flag regression (2026-12-15): SANNI (adult founder)
// tapped Screen share and got "Live screen guide is off in Kids mode"
// from a leftover stored kids flag. Default must be adult; explicit
// Kids still blocks screen share/camera; stale flag is clearable.
import { readFileSync } from "node:fs";
import ts from "typescript";

let pass = 0, fail = 0;
const ok = (name, cond) => {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}`); }
};
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const audience = read("lib/audience.ts");
const memory = read("lib/memory.ts");
const chat = read("components/ChatBox.tsx");
const settings = read("app/settings/page.tsx");

// Behaviour: transpile audience.ts with its imports stubbed out.
const stripped = audience.replace(/^import[\s\S]*?;$/gm, "")
  .replace(/const PHASE456_KIDS_HI[\s\S]*?;\n/, 'const PHASE456_KIDS_HI="";\n')
  .replace(/const PHASE456_KIDS_EN[\s\S]*?;\n/, 'const PHASE456_KIDS_EN="";\n');
const stubs = ["RAKSHA_KIDS_EN","RAKSHA_KIDS_HI","MEDICAL_KIDS_EN","MEDICAL_KIDS_HI","COPILOT_KIDS_EN","COPILOT_KIDS_HI","ANCIENT_KIDS_EN","ANCIENT_KIDS_HI","EXOPLANET_KIDS_EN","EXOPLANET_KIDS_HI","SELF_RESEARCH_KIDS_EN","SELF_RESEARCH_KIDS_HI","SCIENCE_LAB_KIDS_EN","SCIENCE_LAB_KIDS_HI","CREDIT_KIDS_EN","CREDIT_KIDS_HI","OUTREACH_KIDS_EN","OUTREACH_KIDS_HI","PRACTICE_KIDS_EN","PRACTICE_KIDS_HI","LANGUAGE_KIDS_EN","LANGUAGE_KIDS_HI","DECISION_KIDS_EN","DECISION_KIDS_HI","CONNECTORS_KIDS_EN","CONNECTORS_KIDS_HI","SCREEN_KIDS_EN","SCREEN_KIDS_HI","COMPANION_KIDS_EN","COMPANION_KIDS_HI","LIFE_MODES_KIDS_EN","LIFE_MODES_KIDS_HI","SONG_KIDS_EN","SONG_KIDS_HI","HUMAN_LIKE_KIDS_EN","HUMAN_LIKE_KIDS_HI"]
  .map((n) => `const ${n}="";`).join("\n");
const js = ts.transpileModule(stubs + stripped, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const mod = { exports: {} };
new Function("module", "exports", js)(mod, mod.exports);
const { resolveAudienceMode, looksLikeChildMessage } = mod.exports;

ok("adult default: no profile -> young", resolveAudienceMode(null) === "young");
ok("adult default: unset mode -> young", resolveAudienceMode({}) === "young");
ok("stale kids flag (no stamp) -> young, screen share unblocked",
  resolveAudienceMode({ audienceMode: "kids" }) === "young");
ok("explicit kids (stamped) stays kids",
  resolveAudienceMode({ audienceMode: "kids", audienceModeSetAt: 123 }) === "kids");
ok("other modes unchanged", resolveAudienceMode({ audienceMode: "senior" }) === "senior");
ok("garbage mode -> young", resolveAudienceMode({ audienceMode: "xyz" }) === "young");

ok("child self-id suggests kids", looksLikeChildMessage("main bachcha hoon") === true);
ok("child self age suggests kids", looksLikeChildMessage("meri umar 9 saal hai") === true);
ok("adult mentioning child age/school does NOT suggest kids",
  looksLikeChildMessage("mere bete ki umar 9 saal hai, school homework me madad karo") === false);
ok("founder testing words do NOT suggest kids",
  looksLikeChildMessage("class 5 ke bachcho ke liye padhai plan banao") === false);

// Wiring checks.
ok("loadProfile clears stale kids and persists",
  memory.includes('profile.audienceMode = "young"') && memory.includes("audienceModeSetAt"));
ok("explicit choices are stamped (menu, banner, Settings)",
  (chat.match(/audienceModeSetAt: Date\.now\(\)/g) ?? []).length >= 3 &&
  (settings.match(/audienceModeSetAt: Date\.now\(\)/g) ?? []).length >= 2);
ok("explicit kids still blocks screen share + camera, with switch-back help",
  chat.includes("Live screen guide is off in Kids mode") &&
  chat.includes("Camera vision is off in Kids mode") &&
  chat.includes("Who is using Zaara?"));
ok("adult screen-share path reaches warning + permission",
  chat.includes("liveScreenWarn") && chat.includes("startLiveScreenGuide"));
ok("Settings shows current mode + Turn off Kids mode",
  settings.includes("Current mode:") && settings.includes("Turn off Kids mode (grown-up)"));

console.log(`\ncheck-kids-mode: ${pass}/${pass + fail} PASS`);
process.exit(fail ? 1 : 0);
