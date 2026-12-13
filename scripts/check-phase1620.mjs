import { readFileSync, existsSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log("FAIL", name)); };
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");

// Phase 16 auth doors
const auth = read("lib/auth-doors.ts");
ok("auth send token door", auth.includes("checkSendAuth") && auth.includes("ZAARA_SEND_TOKEN"));
ok("auth cron bearer", auth.includes("checkCronAuth") && auth.includes("CRON_SECRET"));
ok("auth safe equal", auth.includes("export function safeEqual"));
ok("auth no fake login", auth.includes("Coming Soon") && auth.includes("never ask"));
for (const p of ["app/api/telegram/send/route.ts", "app/api/whatsapp/send/route.ts"]) {
  const s = read(p);
  ok(p + " token gate", s.includes("checkSendAuth(req, process.env)"));
  ok(p + " 401 honest", s.includes("401"));
  ok(p + " rate limit kept", s.includes("rateLimited"));
}
ok("cron auth wired", read("app/api/cron/route.ts").includes("checkCronAuth(req, process.env)"));
const health = read("app/api/health/route.ts");
ok("health doors booleans", health.includes("falConfigured") && health.includes("sendTokenConfigured") && health.includes("cronSecretConfigured"));
ok("health no secret values", !health.includes("process.env.ZAARA_SEND_TOKEN") && !health.includes("process.env.CRON_SECRET") && health.includes("Boolean(process.env.FAL_KEY"));

// Phase 17 fal test pack
const fal = read("lib/fal-test-pack.ts");
ok("fal checklist", fal.includes("FAL_TEST_CHECKLIST_EN") && fal.includes("YOUR OWN"));
ok("fal sample prompts", fal.includes("video banao") && fal.includes("image banao"));
ok("fal recovery codes real", ["no-key", "credits", "bad-key", "content-refused", "image-too-large", "network"].every((c) => fal.includes(`code: "${c}"`)));
ok("fal no spend claim", fal.includes("never spends credits by itself"));

// Phase 18 clip preview
const clips = read("lib/avatar-clips.ts");
ok("clip validate", clips.includes("validateClipFile") && clips.includes("25 * 1024 * 1024"));
ok("clip preview not upload", clips.includes("preview is not upload") || clips.includes("Preview a clip file here"));
const settings = read("app/settings/page.tsx");
ok("settings doors ui", settings.includes("Security doors") && settings.includes("Rate-limited only"));
ok("settings sign out", settings.includes("Sign out on this device") && settings.includes("clearAccount()"));
ok("settings fal test ui", settings.includes("Photo to video test") && settings.includes("FAL_TEST_CHECKLIST_EN"));
ok("settings clip preview ui", settings.includes("Preview clip file") && settings.includes("URL.createObjectURL") && settings.includes("Remove preview"));
ok("settings preview honest", settings.includes("not uploaded, not live"));
ok("settings search raf", settings.includes("requestAnimationFrame") && settings.includes("cancelAnimationFrame(raf)"));

// Phase 19 a11y/perf
ok("about back 44", read("app/about/page.tsx").includes("min-h-[44px] min-w-[44px]"));
ok("help back 44", read("app/help/page.tsx").includes("min-h-[44px] min-w-[44px]"));
ok("header 44", (read("components/Header.tsx").match(/min-h-\[44px\]/g) ?? []).length >= 3);
ok("menu 44", (read("components/Menu.tsx").match(/min-h-\[44px\]/g) ?? []).length >= 2);
ok("browser 44+lazy", read("app/browser/page.tsx").includes('loading="lazy"'));
ok("chat composer 44", read("components/ChatBox.tsx").includes("min-h-[44px] min-w-0 flex-1 resize-none"));
ok("chat thumb lazy", read("components/ChatBox.tsx").includes('loading="lazy"'));
ok("sidebar search 44", read("components/ChatSidebar.tsx").includes("min-h-[44px] w-full rounded-full"));
ok("next compress", read("next.config.mjs").includes("compress: true") && read("next.config.mjs").includes("poweredByHeader: false"));
ok("global focus visible", read("app/globals.css").includes(":focus-visible"));

// Persona wiring
const persona = read("lib/persona.ts");
ok("persona auth en+hi", persona.includes("AUTH_GUIDANCE_EN") && persona.includes("AUTH_GUIDANCE_HI"));
ok("persona fal en+hi", persona.includes("FAL_TEST_GUIDANCE_EN") && persona.includes("FAL_TEST_GUIDANCE_HI"));
ok("persona clip preview en+hi", persona.includes("AVATAR_CLIP_PREVIEW_GUIDANCE_EN") && persona.includes("AVATAR_CLIP_PREVIEW_GUIDANCE_HI"));

ok("build note", read("PHASE1620_BUILD.md").includes("Phase 16"));
console.log(`phase1620 checks: ${pass}/${pass + fail}`);
if (fail) process.exit(1);
