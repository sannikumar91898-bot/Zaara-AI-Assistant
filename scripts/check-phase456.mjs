#!/usr/bin/env node
/** Phase 4/5/6 checks: sensors doors/manual/no-fake, memory strength,
 * account transfer honesty, engine order/quota fallback, avatar slots. */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-phase456-"));
for (const name of ["sensors", "memory-strength", "account-transfer", "backup-engine", "avatar-clips"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  writeFileSync(join(dir, `${name}.cjs`), outputText.replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")'));
}
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const require = createRequire(import.meta.url);
const S = require(join(dir, "sensors.cjs")), M = require(join(dir, "memory-strength.cjs")),
  A = require(join(dir, "account-transfer.cjs")), B = require(join(dir, "backup-engine.cjs")),
  V = require(join(dir, "avatar-clips.cjs"));
const read = (p) => readFileSync(join(ROOT, p), "utf-8");
let pass = 0, fail = 0;
const check = (n, c) => { if (c) pass++; else { fail++; console.log(`FAIL ${n}`); } };

/* Sensors */
check("doors honest not-connected", /No health device is connected/.test(S.SENSORS_NOTE));
check("5 doors", S.SENSOR_DOORS.length === 5);
check("watch future door", S.SENSOR_DOORS[0].state === "future");
check("bp command", JSON.stringify(S.detectSensorCommand("mera BP 120/80 note karo")) === JSON.stringify({ kind: "add", metric: "bp", value: 120, value2: 80 }));
check("sugar command", S.detectSensorCommand("sugar 110 note karo")?.metric === "sugar");
check("emotional no spawn", S.detectSensorCommand("aaj man udaas hai") === null);
check("summary empty honest", /koi device connected bhi nahi/.test(S.readingsSummaryReply("hi")));
const rec = S.addManualReading("bp", 120, 80);
check("manual reading saved source manual", rec?.source === "manual" && S.loadSensorReadings().length === 1);
check("invalid bp rejected", S.addManualReading("bp", 80, 120) === null);
check("spo2 danger emergency", S.readingAlert({ metric: "spo2", value: 85 }) === "emergency");
check("danger reply 112", /112/.test(S.addedReadingReply({ metric: "spo2", value: 85, unit: "%" }, "hi")));
check("summary trend + disclaimer", /doctor nahi hoon/.test(S.readingsSummaryReply("hi")));
S.deleteSensorReading(rec.id);
check("true deletion key gone", S.loadSensorReadings().length === 0 && !store.has(S.SENSOR_READINGS_KEY));
check("status reply doors", /manual entry/.test(S.sensorStatusReply("en")));

/* Memory strength */
const now = Date.now();
const entries = [
  { key: "name", value: "Sanni", updatedAt: now },
  { key: "chai", value: "adrak wali chai pasand hai", updatedAt: now },
  { key: "chai2", value: "adrak wali chai pasand hai bahut", updatedAt: now - 1000 },
  { key: "old", value: "purani baat", updatedAt: now - 400 * 86400000 },
];
check("importance name high", M.importanceOf(entries[0]) >= 3);
check("stale flagged", M.isStale(entries[3], now) === true && M.isStale(entries[0], now) === false);
check("dedupe merges", M.dedupeEntries(entries).merged >= 1);
check("recall finds chai", M.recallEntries(entries, "chai pasand", 5, now)[0]?.entry.key.startsWith("chai"));
check("health reply no auto-delete", /khud delete nahi/.test(M.memoryHealthReply(entries, "hi", now)));

/* Account */
check("guest profile", A.setGuestProfile().guest === true);
check("named profile", A.setNamedProfile("Sanni").name === "Sanni");
store.set("zaara.memory.v1", JSON.stringify([{ key: "name", value: "Sanni", updatedAt: now }]));
const code = A.exportTransferBundle();
check("transfer bundle author credit", JSON.parse(code).author === "Sanni Thakur");
store.clear();
const imp = A.importTransferBundle(code);
check("transfer import restores", imp.ok && store.has("zaara.memory.v1") && A.loadAccount().name === "Sanni");
check("bad code rejected", A.importTransferBundle("hello").ok === false);
check("login door honest coming soon", /Coming Soon/.test(A.accountReply({ kind: "login-door" }, "hi")));
check("never password otp", /password ya OTP nahi/.test(A.accountReply({ kind: "login-door" }, "hi")));
check("account command", A.detectAccountCommand("login kaise karna hai")?.kind === "login-door");
A.clearAccount(); check("account true deletion", A.loadAccount() === null && !store.has(A.ACCOUNT_KEY));

/* Engines */
check("order gemini groq openrouter", JSON.stringify(B.ENGINE_ORDER) === JSON.stringify(["gemini", "groq", "openrouter"]));
const st = B.engineStatuses({ GEMINI_API_KEY: "x" });
check("honest not-connected", st[0].connected && !st[1].connected && !st[2].connected);
check("quota fallback next", B.nextEngine("gemini", ["gemini", "openrouter"]) === "openrouter");
check("quota 429", B.isQuotaFailure(429) === true);
check("engine reply never chat key", /chat me kabhi nahi/.test(B.engineOrderReply(st, "hi")));

/* Avatar */
check("5 clip slots", V.AVATAR_CLIP_SLOTS.length === 5);
check("clip files clean", V.AVATAR_CLIP_SLOTS.every((c) => /^[a-z]+\.mp4$/.test(c.file)));
check("face never changes note", /face never changes/.test(V.AVATAR_CLIPS_NOTE));

/* Wiring */
check("chatbox sensors wired", read("components/ChatBox.tsx").includes("detectSensorCommand"));
check("chatbox account wired", read("components/ChatBox.tsx").includes("detectAccountCommand"));
check("workers sensors section", read("app/workers/page.tsx").includes("Sensors & memory"));
check("settings account section", read("app/settings/page.tsx").includes("Move to another phone"));
check("settings no coming-soon bloat", !read("app/settings/page.tsx").includes("Email login — Coming Soon"));
check("health engines booleans", read("app/api/health/route.ts").includes("engineStatuses"));
check("deletion sensors+account", read("lib/deletion.ts").includes("clearSensorReadings") && read("lib/deletion.ts").includes("clearAccount"));
check("persona guidance", read("lib/persona.ts").includes("SENSORS_GUIDANCE_EN") && read("lib/persona.ts").includes("ACCOUNT_GUIDANCE_HI"));
check("kids guidance", read("lib/audience.ts").includes("PHASE456_KIDS_HI"));
check("live guidance", read("lib/gemini-live-core.ts").includes("PHASE456_LIVE_LINE"));
check("videoavatar registry", read("components/VideoAvatar.tsx").includes("clipSrc"));
check("workers engine order", read("lib/workers.ts").includes("Gemini main -> Groq Free"));

console.log(`\nphase456 checks: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
