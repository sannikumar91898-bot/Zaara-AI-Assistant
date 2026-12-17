// Live Screen Guide guards (2026-12-15): consent, stop, kids off,
// RAM-only frames, no control claim. Source checks + pure prompt.
import { readFileSync } from "node:fs";
import ts from "typescript";

let pass = 0, fail = 0;
const ok = (name, cond) => {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}`); }
};
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const lib = read("lib/live-screen.ts");
const chat = read("components/ChatBox.tsx");
const vision = read("app/api/vision/route.ts");
const persona = read("lib/persona.ts");

ok("explicit tap only: getDisplayMedia in start, warning before",
  lib.includes("getDisplayMedia") && chat.includes("liveScreenWarn") &&
  chat.includes("Start live guide"));
ok("warning: password/OTP/bank mat dikhao",
  lib.includes("Never show a password, OTP or bank screen") &&
  lib.includes("Password, OTP ya bank wali screen kabhi mat dikhao"));
ok("LIVE indicator + big Stop button",
  chat.includes(">LIVE<") && chat.includes("Stop live screen") &&
  chat.includes("min-h-[48px]"));
ok("stop ends every track immediately",
  lib.includes('getTracks().forEach((t) => t.stop())') &&
  lib.includes('"ended"'));
ok("interval 5s + Look now on-demand",
  lib.includes("LIVE_SCREEN_INTERVAL_MS = 5000") &&
  chat.includes("Look now") && lib.includes("lookNow"));
ok("busy frame skipped, no queue",
  chat.includes("liveGuideBusyRef"));
ok("frames RAM-only: no storage in live-screen lib",
  !/(localStorage|sessionStorage|indexedDB)\.|persist\(/.test(lib));
ok("kids mode OFF",
  chat.includes("Live screen guide is off in Kids mode"));
ok("permission denial handled warmly",
  chat.includes("permission was not given or the browser blocked it"));
ok("unsupported (phone) -> Screenshot Guide, never dead-end",
  chat.includes("openScreenshotGuide") &&
  chat.includes("Screenshot Guide") &&
  !chat.includes("not supported in this browser") &&
  lib.includes("Phone browser live screen nahi de sakta") &&
  lib.includes("screenshot se guide karungi"));
ok("screenshot guide: big Photos button opens existing upload",
  chat.includes("Photos — send screenshot") &&
  chat.includes("Send next screenshot") &&
  chat.includes("screenshotGuideArmedRef.current = true") &&
  chat.includes("photoInputRef.current?.click()") &&
  chat.includes("min-h-[48px] flex-1"));
ok("screenshot sent -> vision step + next invite, chat and in-call",
  chat.includes('mode: "screenshot-guide"') &&
  vision.includes('"screenshot-guide"') &&
  lib.includes("agla screenshot bhej do") &&
  chat.includes("appendAssistantMessage(text)") &&
  chat.includes("setPendingImage(image)"));
ok("route decided before tap flow",
  chat.includes("decideScreenGuideRoute") && chat.includes("onScreenShareTap"));
ok("guide only, no control claim",
  lib.includes("cannot") && lib.includes("control") &&
  persona.includes("LIVE_SCREEN_GUIDANCE_EN") &&
  persona.includes("LIVE_SCREEN_GUIDANCE_HI"));
ok("vision route screen-guide mode, secrets never repeated",
  vision.includes('"screen-guide"') && lib.includes("NEVER repeat any password"));

// Pure prompt check via transpile (import of screen-share stubbed).
const js = ts.transpileModule(lib, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const mod = { exports: {} };
new Function("module", "exports", "require", js)(mod, mod.exports,
  () => ({ screenShareSupported: () => false }));
ok("prompt Hinglish short step",
  mod.exports.liveScreenPrompt("hi").includes("Hinglish") &&
  mod.exports.liveScreenPrompt("hi").includes("ONE short next step"));
ok("route: unsupported->screenshot, supported->live, kids->blocked",
  mod.exports.decideScreenGuideRoute({ supported: false, kids: false }) === "screenshot" &&
  mod.exports.decideScreenGuideRoute({ supported: true, kids: false }) === "live" &&
  mod.exports.decideScreenGuideRoute({ supported: true, kids: true }) === "kids-blocked" &&
  mod.exports.decideScreenGuideRoute({ supported: false, kids: true }) === "kids-blocked" &&
  mod.exports.decideScreenGuideRoute({ supported: false, kids: false, native: true }) === "native" &&
  mod.exports.decideScreenGuideRoute({ supported: false, kids: true, native: true }) === "kids-blocked");
ok("screenshot prompt honest: not live, one step, next invite, no secrets",
  mod.exports.screenshotGuidePrompt("hi").includes("NOT a live screen") &&
  mod.exports.screenshotGuidePrompt("hi").includes("ONE clear next step") &&
  mod.exports.screenshotGuidePrompt("hi").includes("agla screenshot") &&
  mod.exports.screenshotGuidePrompt("hi").includes("NEVER repeat any password"));
ok("no fake live-screen claim on phone in persona guidance",
  lib.includes("never claim live screen") &&
  lib.includes("phone par kabhi live screen ka dawa mat karo"));

ok("call bottom row: Camera | Screen share | Photos big round buttons",
  chat.includes('title="Screen share"') && chat.includes('title="Photos"') &&
  chat.includes("toggleCamera") && chat.includes("photoInputRef.current?.click()") &&
  chat.includes("h-14 w-14"));
ok("end call stops live screen too",
  chat.includes("liveScreenRef.current?.stop()"));

console.log(`\nlive-screen: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
