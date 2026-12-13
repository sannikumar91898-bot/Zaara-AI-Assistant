#!/usr/bin/env node
/**
 * check-song.mjs — Zaara singing her own original songs (2026-12-13).
 * SANNI transcript: Live call par "apne shabdon mein naya gaana gaa
 * sakte ho?" par Zaara ne mana kar diya tha. Ye check pakka karta hai:
 * gaana = HAAN, apne shabdon ka asli gaana; copyright lyrics kabhi
 * nahi; shayari ≠ gaana; bachche surakshit. No network, no secrets.
 * Run: node scripts/check-song.mjs
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(ROOT, p), "utf-8");
const song = read("lib/song.ts");
const persona = read("lib/persona.ts");
const audience = read("lib/audience.ts");
const liveCore = read("lib/gemini-live-core.ts");

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`); } else { fail++; console.log(`FAIL ${name}`); } };

/* ---- exports exist ---- */
for (const name of ["SONG_GUIDANCE_EN", "SONG_GUIDANCE_HI", "SONG_LIVE_LINE", "SONG_KIDS_EN", "SONG_KIDS_HI"]) {
  check(`song exports ${name}`, song.includes(`export const ${name}`));
}

/* ---- yes, original, own words, warm ---- */
for (const needle of [
  "say YES warmly and sing a short ORIGINAL song in your own words",
  'never say "I cannot sing"',
  "repeating refrain",
  "8–12 lines",
  "no instruments or backing track",
  "never imitate a named singer",
]) check(`EN guidance: ${needle.slice(0, 44)}`, song.includes(needle));

for (const needle of [
  "pyaar se HAAN kaho",
  "apne shabdon me ek chhota sa ASLI (original) gaana",
  '"main gaana nahi gaa sakti" kabhi mat kaho',
  "dohraaya jaane wala mukhda",
  "saaz ya background music nahi hai",
]) check(`HI guidance: ${needle.slice(0, 44)}`, song.includes(needle));

/* ---- copyright hard line, famous-song alternative ---- */
for (const needle of [
  "never reproduce or closely copy lyrics of film, pop or any known copyrighted song",
  'not even "just the famous lines"',
  "your own original song on the same mood or theme instead",
  "copyright gaane ke shabd kabhi mat dohrao",
  "usi mood ya vishay par apna asli gaana bana kar suna do",
]) check(`copyright: ${needle.slice(0, 44)}`, song.includes(needle));

/* ---- shayari vs song distinction + guide commands ---- */
for (const needle of [
  "Shayari is different from a song",
  "shayari is spoken poetic couplets, a song has rhythm and a repeating refrain",
  "Shayari gaane se alag hai",
  "khushi wala gaana sunao",
  "baarish par gaana banao",
  "shayari sunao",
]) check(`shayari/guide: ${needle.slice(0, 44)}`, song.includes(needle));

/* ---- Live call: sing on the call, exception to short replies ---- */
for (const needle of [
  "SING a short original song in your own words right there on the call",
  "never say you cannot sing",
  "one exception to the short-reply rule",
  "4–8 short lines with a small refrain repeated",
  "Never sing copyrighted film/pop lyrics",
]) check(`live line: ${needle.slice(0, 44)}`, song.includes(needle));

/* ---- kids safe ---- */
for (const needle of [
  "happily sing a short original song in your own simple words",
  "invite the child to clap or sing along",
  "never any love/romance song, nothing scary",
  "pyaar/romance wala gaana kabhi nahi, darawna kuch nahi",
  "bachche ko taali bajane ya saath gaane ko kaho",
]) check(`kids: ${needle.slice(0, 44)}`, song.includes(needle));

/* ---- wiring: chat persona EN+HI, kids persona EN+HI, Live instruction ---- */
check("persona imports song guidance", persona.includes('from "./song"'));
check("persona EN includes song guidance", persona.includes("${SONG_GUIDANCE_EN}"));
check("persona HI includes song guidance", persona.includes("${SONG_GUIDANCE_HI}"));
check("audience imports song kids", audience.includes('from "./song"'));
check("kids HI includes song line", audience.includes("${SONG_KIDS_HI}"));
check("kids EN includes song line", audience.includes("${SONG_KIDS_EN}"));
check("live core imports song line", liveCore.includes('import { SONG_LIVE_LINE } from "./song";'));
check("live instruction includes song line", liveCore.includes("${SONG_LIVE_LINE}"));

/* ---- no stray refusal text in persona/live sources ---- */
check("no 'cannot sing' refusal in persona", !/I cannot sing(?!")/.test(persona.replace('never say "I cannot sing"', "")));
check("no gaana refusal in live core", !liveCore.includes("gaana toh nahi gaa sakti"));

console.log(`\ncheck-song: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
