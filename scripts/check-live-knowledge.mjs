#!/usr/bin/env node
/**
 * check-live-knowledge.mjs — Live call NASA/YouTube/Browser knowledge
 * + pasted-text fal false-trigger guard (2026-12-13).
 * No network, no secrets. Run: node scripts/check-live-knowledge.mjs
 */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = new URL("..", import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), "zaara-live-knowledge-"));
for (const name of ["nasa-intent", "fal-intent"]) {
  const source = readFileSync(join(ROOT, `lib/${name}.ts`), "utf-8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  writeFileSync(join(dir, `${name}.cjs`), outputText.replace(/require\("\.\/([a-z-]+)"\)/g, 'require("./$1.cjs")'));
}
const require = createRequire(import.meta.url);
const F = require(join(dir, "fal-intent.cjs"));

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`); } else { fail++; console.log(`FAIL ${name}`); } };

/* ---- pasted assistant/explanatory text must NEVER trigger fal ---- */
const pastedSatellite =
  "Haan bhai, ek tarah se jud jayegi — NASA key daalte hi Zaara satellite ka data padhegi: space photo, asteroid, prithvi ki ghatnayein. Par satellite ko chalana ya control karna nahi hoga, sirf uski jaankari milegi. Wahi asli power hai.";
check("pasted satellite explanation is not fal", F.detectFalIntent(pastedSatellite) === null);
check("quoted order is reported speech, not fal", F.detectFalIntent("Zaara me apni photo bhej kar 'video banao' bolo") === null);
check("long explanation with distant karna is not fal",
  F.detectFalIntent("Photo ek tasveer hoti hai jo camera se li jaati hai aur phir use gallery me rakha jaata hai, aur baad me jab samay mile to use dekh kar kuch karna hota hai, ye samajhna zaroori hai sabke liye.") === null);
check("question about existing video is not fal", F.detectFalIntent("ye video kaisa hai") === null);
check("soft question kaisa banega is not fal", F.detectFalIntent("meri photo ka video kaisa banega batao") === null);
check("content pack still not fal", F.detectFalIntent("aaj ka Reel pack banao") === null);
check("NASA photo still not fal", F.detectFalIntent("aaj ki NASA photo dikhao") === null);

/* ---- real requests still trigger ---- */
check("own photo video", F.detectFalIntent("meri is photo se video banao") === "video");
check("video chahiye soft short ask", F.detectFalIntent("mujhe video chahiye") === "video");
check("video banane soft short ask", F.detectFalIntent("is photo se video banane") === "video");
check("verb-first request", F.detectFalIntent("banao ek video meri photo se") === "video");
check("own photo image", F.detectFalIntent("meri photo se ek achhi image banao") === "image");
check("avatar still video", F.detectFalIntent("mera avatar banao") === "video");
check("bare video banao", F.detectFalIntent("video banao") === "video");
check("detailed long prompt with imperative near noun",
  F.detectFalIntent("meri photo se video banao, background me sundar pahad aur shaam ki sunehri roshni ho, main muskurata hua dikhun aur hawa me baal udte rahein, poora scene shaant aur pyaara lage") === "video");
check("mentionsPhoto ignores quoted photo", F.mentionsPhoto("'photo bhej do' bolo") === false);
check("mentionsPhoto real", F.mentionsPhoto("meri is photo se video banao") === true);

/* ---- Live persona knowledge: NASA + YouTube + Browser + extension ---- */
const liveCore = readFileSync(join(ROOT, "lib/gemini-live-core.ts"), "utf-8");
check("live line exported", liveCore.includes("export const NASA_YOUTUBE_BROWSER_LIVE_LINE"));
check("live instruction includes the line", liveCore.includes("${NASA_YOUTUBE_BROWSER_LIVE_LINE}"));
for (const needle of [
  "aaj ki NASA photo dikhao", "asteroid paas aa raha hai", "space weather", "earth events",
  "not a live satellite camera view", "never control any satellite",
  "Back to typing", "search YouTube", "pasted YouTube link",
  "never say your system does not allow YouTube links or search",
  "in-app Browser page", "/browser", "Chrome extension",
  "reads the current tab only when the user taps",
  "cannot control the user's own Chrome, their tabs or their history",
  "never claim they do not exist", "get_nasa_data",
  "on THIS call you have the get_nasa_data tool",
]) {
  check(`live line knows: ${needle.slice(0, 44)}`, liveCore.includes(needle));
}

/* ---- chat/classic persona carries the same knowledge EN + HI ---- */
const persona = readFileSync(join(ROOT, "lib/persona.ts"), "utf-8");
check("persona EN satellite data not live view", persona.includes("NASA satellite/agency DATA, not a live satellite camera view"));
check("persona EN YouTube can search/open", persona.includes("you CAN search YouTube") && persona.includes("preview/player card"));
check("persona EN extension + tabs limit", persona.includes("Chrome extension") && persona.includes("cannot control the user's own Chrome tabs or history"));
check("persona HI satellite data not live view", persona.includes("NASA satellite/agency ka DATA hai, live satellite camera view nahi"));
check("persona HI YouTube search kar sakti", persona.includes("search KAR sakti ho"));
check("persona HI extension + tabs limit", persona.includes("Chrome extension") && persona.includes("Chrome tabs ya history control nahi kar sakti"));

/* ---- wantsImage shares the pasted-text guard ---- */
const imageGen = readFileSync(join(ROOT, "lib/image-gen.ts"), "utf-8");
check("wantsImage uses mediaTokens guard", imageGen.includes("mediaTokens(text)") && imageGen.includes("Math.abs(v - n) <= 12"));
check("wantsImage still vetoes NASA", imageGen.includes("if (detectNasaCommand(text)) return false;"));

console.log(`\nlive-knowledge checks: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
