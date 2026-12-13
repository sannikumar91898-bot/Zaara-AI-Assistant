import { readFileSync, existsSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log("FAIL", name)); };
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");

// Phase 21 long memory + documents
const lm = read("lib/long-memory.ts");
ok("lm chunk+search", lm.includes("chunkText") && lm.includes("recallLongMemory") && lm.includes("keywordsOf"));
ok("lm summarize old chats", lm.includes("summarizeSession") && lm.includes("buildLongMemory"));
ok("lm importance", lm.includes("importanceOfText"));
ok("lm kids no save", lm.includes("skippedKids") && lm.includes("opts.kids"));
ok("lm true deletion", lm.includes("clearLongMemory") && lm.includes("removeItem(LONG_MEMORY_KEY)"));
ok("lm no fake cloud", lm.includes("fake cloud sync") && lm.includes("NO cloud sync"));
ok("lm commands hi/en", lm.includes("purani chat") && lm.includes("summarize my old chats"));
const docs = read("lib/documents.ts");
ok("doc templates", ["report", "letter", "notes", "application"].every((k) => docs.includes(k)));
ok("doc credit", docs.includes("Sanni Thakur") && docs.includes("Assisted by Zaara AI"));
ok("doc download md/txt", docs.includes('"md" | "txt"') && docs.includes("downloadDocument"));
ok("doc honest placeholder", docs.includes("[yahan apni baat likho"));
ok("doc kids no save", docs.includes("opts.kids"));
ok("doc from chat", docs.includes("documentFromChat"));

// Phase 22 coding sandbox
const code = read("lib/coding-sandbox.ts");
ok("scaffold", code.includes("buildScaffold") && code.includes("test_main.py"));
ok("test loop repair", code.includes("runTestLoop") && code.includes("runSafeSnippetWithRepair"));
ok("coding honest scope", code.includes("does NOT run on Vercel") || code.includes("does not run on Vercel"));

// Phases 23-30 doors
const doors = read("lib/future-doors.ts");
ok("push door vapid", doors.includes("NEXT_PUBLIC_VAPID_PUBLIC_KEY") && doors.includes("not fully live"));
ok("email login coming soon", doors.includes("Coming Soon") && doors.includes("SUPABASE_URL"));
ok("extension door", doors.includes("EXTENSION_STEPS") && doors.includes("password/OTP"));
ok("video frames", doors.includes("extractVideoFrames") && doors.includes("videoFramePlan"));
ok("travel maps no booking", doors.includes("google.com/maps/dir") && doors.includes("paisa nahi chhooti"));
ok("connectors real summary", doors.includes("connectorStatusSummary") && doors.includes("Coming Soon"));
ok("cheap engines", doors.includes("DEEPSEEK_API_KEY") && doors.includes("QWEN_API_KEY"));
ok("playstore checklist", doors.includes("PLAY_STORE_CHECKLIST") && doors.includes("$25"));
ok("doors detector", doors.includes("detectFutureDoorCommand"));
ok("push route", read("app/api/push/config/route.ts").includes("VAPID_PRIVATE_KEY"));
ok("auth status route", read("app/api/auth/status/route.ts").includes("coming-soon"));
ok("sw push handler", read("public/sw.js").includes('addEventListener("push"'));
const health = read("app/api/health/route.ts");
ok("health doors booleans", ["pushConfigured", "emailLoginBackendConfigured", "deepseekConfigured", "qwenConfigured"].every((k) => health.includes(k)));
ok("health no secret values", !health.includes("process.env.VAPID_PRIVATE_KEY)") || health.includes("Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY"));

// Wiring
const chat = read("components/ChatBox.tsx");
ok("chat commands wired", ["detectLongMemoryCommand", "detectDocumentCommand", "detectCodingCommand", "detectFutureDoorCommand"].every((k) => chat.includes(k)));
ok("chat kids guard", chat.includes("bachchon ki purani baatein save nahi"));
const persona = read("lib/persona.ts");
ok("persona guidance en+hi", ["LONG_MEMORY_GUIDANCE_EN", "LONG_MEMORY_GUIDANCE_HI", "DOCUMENTS_GUIDANCE_EN", "FUTURE_DOORS_GUIDANCE_HI"].every((k) => persona.includes(k)));
const del = read("lib/deletion.ts");
ok("deletion covers 21", del.includes("clearLongMemory()") && del.includes("clearDocuments()") && del.includes("removeLongMemoryForSession"));
ok("transfer carries 21", read("lib/account-transfer.ts").includes("zaara.long-memory.v1"));
ok("recall prompt long memory", read("lib/db/memory.ts").includes("longMemoryForPrompt"));
ok("build note", read("PHASE2130_BUILD.md").includes("Phase 21"));
console.log(`phase2130 checks: ${pass}/${pass + fail}`);
if (fail) process.exit(1);
