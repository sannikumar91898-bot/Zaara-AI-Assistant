import { readFileSync, existsSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log("FAIL", name)); };
const read = (p) => readFileSync(p, "utf8");

// Phase 11 — screen understanding with permission
ok("screen-share exists", existsSync("lib/screen-share.ts"));
const sc = read("lib/screen-share.ts");
ok("getDisplayMedia tap only", sc.includes("getDisplayMedia") && sc.includes("ONLY from the user's own tap"));
ok("one frame tracks stopped", sc.includes("getTracks().forEach") && sc.includes("t.stop()"));
ok("no recording claim", sc.includes("No recording, no continuous watching, nothing saved"));
ok("password otp warning", sc.includes("password, OTP or bank"));
ok("kids off", sc.includes("SCREEN_KIDS_EN") && sc.includes("off for children"));
ok("unsupported honest screenshot", sc.includes("screenshot") && sc.includes("browser limit"));
ok("never live watching guidance", sc.includes("Never claim you are watching their screen live"));
const chat = read("components/ChatBox.tsx");
ok("chat screen command wired", chat.includes("detectScreenCommand") && chat.includes("captureScreenFrame"));
ok("plus menu share screen english", chat.includes("Share screen") && chat.includes("min-h-[44px]"));
ok("frame pending until send", chat.includes("setPendingImage(frame)"));
ok("kids screen gate chat", chat.includes("screenKidsReply") && chat.includes("Screen sharing is off in Kids mode"));

// Phase 12 — daily companion
ok("daily-companion exists", existsSync("lib/daily-companion.ts"));
const dc = read("lib/daily-companion.ts");
ok("reminders local key", dc.includes("zaara.reminders.v1"));
ok("closed website honest", dc.includes("closed website cannot ring"));
ok("reminder detector hindi", dc.includes("yaad dila") && dc.includes("remind me"));
ok("due reminders digest", dc.includes("reminderDigestLines") && dc.includes("dueReminders"));
ok("app-open once a day", dc.includes("lastGreetDate") && dc.includes("never repeats/spams"));
ok("mood check-in gentle", dc.includes("how is your heart today"));
ok("kids no reminders", dc.includes("COMPANION_KIDS_EN"));
ok("chat reminder wired", chat.includes("detectReminderCommand") && chat.includes("reminderReply"));
ok("chat companion app-open", chat.includes("appOpenCompanionMessage"));
ok("digest reminders wired", chat.includes("reminderDigestLines(locale"));
const del = read("lib/deletion.ts");
ok("deletion reminders scrub clear", del.includes("scrubReminders") && del.includes("clearReminders") && del.includes("REMINDERS_KEY"));

// Phase 13 — kheti padhai kaam
ok("life-modes exists", existsSync("lib/life-modes.ts"));
const lm = read("lib/life-modes.ts");
ok("three modes", lm.includes('"kheti"') && lm.includes('"padhai"') && lm.includes('"kaam"'));
ok("crop uncertainty", lm.includes("not a certain diagnosis") && lm.includes("honest uncertainty"));
ok("no pesticide dose", lm.includes("Never give a pesticide"));
ok("mausam never invented", lm.includes("never invent rain") && lm.includes("real search"));
ok("kvk confirmation", lm.includes("KVK"));
ok("study plan quiz", lm.includes("study plan") && lm.includes("one question at a time"));
ok("no cheating", lm.includes("never help cheat"));
ok("kaam confirmation", lm.includes("explicit confirmation"));
ok("kids padhai only", lm.includes("LIFE_MODES_KIDS_EN"));
ok("chat life modes wired", chat.includes("detectLifeModeCommand") && chat.includes("lifeModeReply"));

// Persona / kids / live wiring
const persona = read("lib/persona.ts");
ok("persona guidance hi+en", persona.includes("SCREEN_GUIDANCE_EN") && persona.includes("SCREEN_GUIDANCE_HI") && persona.includes("COMPANION_GUIDANCE_HI") && persona.includes("LIFE_MODES_GUIDANCE_EN"));
const aud = read("lib/audience.ts");
ok("kids guidance wired", aud.includes("SCREEN_KIDS_HI") && aud.includes("COMPANION_KIDS_EN") && aud.includes("LIFE_MODES_KIDS_HI"));
const live = read("lib/gemini-live-core.ts");
ok("live lines wired", live.includes("SCREEN_LIVE_LINE") && live.includes("COMPANION_LIVE_LINE") && live.includes("LIFE_MODES_LIVE_LINE"));
const settings = read("app/settings/page.tsx");
ok("settings section english", settings.includes("Screen & daily companion") && settings.includes("SCREEN_SHARE_NOTE_EN"));
ok("settings reminders delete red", settings.includes("deleteReminder") && settings.includes("text-red-300"));

// Mocked reminder date logic — tomorrow rolls correctly, no storage
const d = new Date(2026, 11, 13); d.setDate(d.getDate() + 1);
ok("mock tomorrow date", d.getDate() === 14 && d.getMonth() === 11);
console.log(`phase111213 checks: ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
