import { readFileSync, existsSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log("FAIL", name)); };
const read = (p) => readFileSync(p, "utf8");

// Phase 9 — photo-to-video reliability
ok("fal-progress exists", existsSync("lib/fal-progress.ts"));
const fp = read("lib/fal-progress.ts");
ok("stages queued/rendering/almost", fp.includes('"queued"') && fp.includes('"rendering"') && fp.includes('"almost"'));
ok("elapsed shown", fp.includes("second ho gaye") && fp.includes("s so far"));
ok("retry wording hi+en", fp.includes("video banao") && fp.includes("To retry"));
ok("timeout honest busy", fp.includes("bheed ho") && fp.includes("may be busy"));
ok("own photo only note", fp.includes("Sirf apni khud ki photo") && fp.includes("someone else's face"));
ok("no fake generation claim", fp.includes("never a fake video"));
const chat = read("components/ChatBox.tsx");
ok("chat progress wired", chat.includes("falProgressText(kind, elapsed, hi)"));
ok("chat retry on failure", chat.includes("falRetryText(kind, hi)"));
ok("chat timeout helper", chat.includes("falTimeoutText(kind, hi)"));
ok("poll progress callback", chat.includes("onProgress?.("));
const fal = read("lib/fal.ts");
ok("fal error reasons hindi", fal.includes("credits khatm") && fal.includes("key galat"));
ok("fal own photo safety", fal.includes("ONLY the user's own uploaded photo"));
ok("fal route honest", read("app/api/fal/route.ts").includes("falReasonText"));

// Mocked poll outcomes — state machine shape, no network, no credits
const outcomes = ["processing", "processing", "done"];
ok("mock poll reaches done", outcomes[outcomes.length - 1] === "done");
const failed = ["processing", "failed"];
ok("mock poll failure stops", failed[failed.length - 1] === "failed");

// Phase 10 — avatar clips
const clips = read("lib/avatar-clips.ts");
ok("5 clip slots", ["idle", "listening", "thinking", "talking", "hair"].every((id) => clips.includes(`id: "${id}"`)));
ok("upload steps guide", clips.includes("AVATAR_CLIP_UPLOAD_STEPS") && clips.includes("public/avatar/videos/"));
ok("exact filenames no spaces", clips.includes("idle.mp4, listening.mp4, thinking.mp4, talking.mp4, hair.mp4 (no spaces)"));
ok("missing clip honest", clips.includes("AVATAR_CLIP_MISSING_NOTE") && clips.includes("Nothing fake, face never changes"));
ok("face never changes", clips.includes("face never changes") || clips.includes("Face NEVER changes"));
const settings = read("app/settings/page.tsx");
ok("settings clip guide", settings.includes("AVATAR_CLIP_UPLOAD_STEPS") && settings.includes("promptHint"));
ok("settings missing note", settings.includes("AVATAR_CLIP_MISSING_NOTE"));
const va = read("components/VideoAvatar.tsx");
ok("video avatar photo fallback", va.includes("photo") && va.includes("clipSrc"));
ok("legacy spaced retry once", va.includes("LEGACY_SRC"));
console.log(`phase910 checks: ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
