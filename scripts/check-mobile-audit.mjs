import { readFileSync } from "fs";
const read = (p) => readFileSync(p, "utf8");
let pass = 0, fail = 0;
const t = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };

const css = read("app/globals.css");
const chat = read("components/ChatBox.tsx");
const mobile = read("lib/mobile.ts");
const sw = read("public/sw.js");
const settings = read("app/settings/page.tsx");
const layout = read("app/layout.tsx");

// 1 keyboard / safe-area
t("interactiveWidget resizes-content", layout.includes('interactiveWidget: "resizes-content"'));
t("viewportFit cover", layout.includes('viewportFit: "cover"'));
t("composer safe-area + keyboard var", css.includes("env(safe-area-inset-bottom)") && css.includes("var(--zaara-kb"));
t("visualViewport keyboard lift", chat.includes("visualViewport") && chat.includes("keyboardInsetPx"));
t("keyboard inset capped", mobile.includes("innerHeight * 0.6"));
t("coarse-pointer 16px fields (no iOS zoom)", css.includes("pointer: coarse") && css.includes("font-size: 16px !important"));
t("composer textarea 16px + min-w-0", chat.includes("min-w-0 flex-1 resize-none") && chat.includes("text-base text-[#ececec]"));

// 2 touch targets 44px
t("settings back 44px", settings.includes("h-11 w-11") && settings.includes("absolute left-4"));
t("mic button 44px", read("components/MicButton.tsx").includes("h-11 w-11"));
t("menu rows 44px", read("components/Menu.tsx").includes("min-h-[44px]"));
t("voice button 44px", read("components/VoiceButton.tsx").includes("min-h-[44px]"));
t("download links 44px", (read("components/Message.tsx").match(/min-h-\[44px\] items-center px-2/g) || []).length === 2);
t("header logo 44px", read("components/Header.tsx").includes("flex min-h-[44px] items-center gap-2.5"));

// 3 permission wording + wake lock
t("camera help how-to-allow", mobile.includes("Site settings") && chat.includes("cameraDeniedHelp"));
t("mic help in call", chat.includes('permissionHelp("mic")'));
t("busy-device wording", mobile.includes("NotReadableError"));
t("wake lock requested in call", chat.includes("requestScreenWakeLock") && chat.includes("visibilitychange"));
t("wake lock honest unsupported note", mobile.includes("WAKE_LOCK_UNSUPPORTED_NOTE") && chat.includes("wakeLockNote"));
t("wake lock released", chat.includes("handle?.release()"));

// 4 offline
t("sw shell resilient per-file", sw.includes("Promise.allSettled") && sw.includes("zaara-shell-v3"));
t("sw never caches api", sw.includes('startsWith("/api/")'));
t("offline banner honest", chat.includes("You are offline. Old chats, notes and trackers"));
t("online/offline listeners", chat.includes('addEventListener("offline"'));

// 5 360px no horizontal scroll
t("overflow-x clip", css.includes("overflow-x: clip"));
t("long words wrap", css.includes("overflow-wrap: anywhere"));
t("pre/table contained", css.includes("main pre") && css.includes("overflow-x: auto"));
t("media contained", css.includes("main img") && css.includes("max-width: 100%"));

// 6 memory clear red + confirmation
t("clear button red", settings.includes("bg-[#e5484d]") && settings.includes("Clear all memory"));
t("two-tap confirmation", settings.includes("Tap again to delete everything"));
t("confirmation expires", settings.includes("setConfirmClearAll(false), 6000"));

console.log(`mobile-audit ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
