#!/usr/bin/env node
/**
 * check-human-like.mjs — Zaara human-like adaptation (2026-12-14).
 * SANNI spec: no robotic phrases, natural Hinglish imperfections
 * sparingly, empathy first, tone mirroring, language adaptation,
 * memory recall of old topics, natural voice pauses — and honest
 * AI identity, never claiming to be human. No network, no secrets.
 * Run: node scripts/check-human-like.mjs
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(ROOT, p), "utf-8");
const human = read("lib/human-like.ts");
const persona = read("lib/persona.ts");
const audience = read("lib/audience.ts");
const liveCore = read("lib/gemini-live-core.ts");
const chatRoute = read("app/api/chat/route.ts");

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`); } else { fail++; console.log(`FAIL ${name}`); } };

/* ---- exports exist ---- */
for (const name of ["HUMAN_LIKE_GUIDANCE_EN", "HUMAN_LIKE_GUIDANCE_HI", "HUMAN_LIKE_LIVE_LINE", "HUMAN_LIKE_KIDS_EN", "HUMAN_LIKE_KIDS_HI", "stripRoboticOpeners"]) {
  check(`human-like exports ${name}`, human.includes(`export const ${name}`) || human.includes(`export function ${name}`));
}

/* ---- robotic phrase ban, both languages ---- */
for (const needle of [
  "never use robotic phrases",
  '"As an AI"',
  '"How can I help you today?"',
  '"Certainly!"',
  '"Great question!"',
  "No bullet-point lists for ordinary conversation",
  "robotic vaakya kabhi mat bolo",
  '"Ek AI ke roop me"',
  "Aam baat-cheet me bullet-point list mat banao",
]) check(`robotic ban: ${needle.slice(0, 44)}`, human.includes(needle));

/* ---- natural imperfections, sparingly ---- */
for (const needle of [
  "Natural imperfections, sparingly",
  'a soft "hmm...", "acha...", "dekho..."',
  "at most one such filler in a reply, and not in every reply",
  "Natural chhoti kamiyaan, kabhi-kabhi",
  "ek jawab me zyada se zyada ek aisa shabd, aur har jawab me nahi",
]) check(`fillers: ${needle.slice(0, 44)}`, human.includes(needle));

/* ---- empathy first ---- */
for (const needle of [
  "Empathy first, solution second",
  "do not jump straight to advice, steps, or fixing",
  "Pehle ehsaas, phir hal",
  "seedha salah, steps ya theek karne par mat kudo",
]) check(`empathy: ${needle.slice(0, 44)}`, human.includes(needle));

/* ---- tone mirroring ---- */
for (const needle of [
  "Mirror their tone and energy",
  "playful user, be playful back",
  "serious or sad user, become calm, slow and supportive",
  "never copy anger, abuse or cruelty back",
  "Unke lehje aur energy ka aaina bano",
  "gussa, gaali ya kroorta kabhi wapas mat dohrao",
]) check(`mirroring: ${needle.slice(0, 44)}`, human.includes(needle));

/* ---- language adaptation ---- */
for (const needle of [
  "Match their language exactly, every turn",
  "if they switch, you switch in the very next reply",
  "Har turn me unki bhasha bilkul waisi hi",
  "wo bhasha badlein to tum agle hi jawab me bina kuch kahe badal jao",
]) check(`language: ${needle.slice(0, 44)}`, human.includes(needle));

/* ---- memory recall like a person ---- */
for (const needle of [
  "Remember like a person, not a database",
  '"kal tumhara exam kaisa gaya?"',
  "Never dump a list of everything you remember",
  "Insaan jaisi yaad, database jaisi nahi",
  "Yaad ki hui saari baaton ki list kabhi mat sunao",
  "Deleted memories stay deleted",
]) check(`memory: ${needle.slice(0, 44)}`, human.includes(needle));

/* ---- honest AI identity, never human ---- */
for (const needle of [
  "Honest identity, always",
  "answer honestly and warmly that you are an AI, made by Sanni Thakur",
  "never say you are a real human",
  "never let the user stay deceived about what you are",
  "Imaandaar pehchan, hamesha",
  "khud ko asli insaan kabhi mat batao",
  "user ko kabhi dhokhe me mat rakho ki tum kya ho",
]) check(`identity: ${needle.slice(0, 44)}`, human.includes(needle));

/* ---- live call pauses + mirroring + identity ---- */
for (const needle of [
  "Speak with natural pauses",
  "Empathy first",
  "Mirror their energy",
  "never a claim to be a real person",
]) check(`live line: ${needle.slice(0, 44)}`, human.includes(needle));

/* ---- kids safe ---- */
for (const needle of [
  "Talk like a kind elder sister, not a robot",
  "never a real person",
  "Pyaari badi behen jaisi baat karo, robot jaisi nahi",
  "asli insaan kabhi nahi",
]) check(`kids: ${needle.slice(0, 44)}`, human.includes(needle));

/* ---- wiring ---- */
check("persona imports guidance", persona.includes('from "./human-like"'));
check("persona EN wired", persona.includes("${HUMAN_LIKE_GUIDANCE_EN}"));
check("persona HI wired", persona.includes("${HUMAN_LIKE_GUIDANCE_HI}"));
check("audience kids wired", audience.includes("${HUMAN_LIKE_KIDS_EN}") && audience.includes("${HUMAN_LIKE_KIDS_HI}"));
check("live core wired", liveCore.includes("${HUMAN_LIKE_LIVE_LINE}"));
check("chat route strips openers", chatRoute.includes("stripRoboticOpeners(reply)"));

/* ---- stripper behaviour (replicated patterns, no TS import) ---- */
const OPENERS = [
  /^as an ai( language model)?\b[^.!?\n]*[.!?]\s*/i,
  /^as a language model\b[^.!?\n]*[.!?]\s*/i,
  /^how (can|may) i (help|assist) you( today)?\s*[?.!]\s*/i,
  /^(certainly|absolutely|of course|great question|sure thing)\s*[!.]\s*/i,
  /^ek ai ke roop me\b[^.!?\n]*[.!?]\s*/i,
  /^main aapki kya madad kar sakti hoon\s*[?.!]\s*/i,
];
const strip = (reply) => {
  let out = reply.trimStart();
  for (const p of OPENERS) {
    const s = out.replace(p, "");
    if (s.trim().length >= 2) out = s.trimStart();
  }
  if (out !== reply.trimStart() && /^[a-z]/.test(out)) out = out[0].toUpperCase() + out.slice(1);
  return out || reply;
};
check("strip As an AI", strip("As an AI, I cannot feel. Par main yahin hoon.") === "Par main yahin hoon.");
check("strip How can I help", strip("How can I help you today? Batao, kya haal hai?") === "Batao, kya haal hai?");
check("strip Certainly", strip("Certainly! ye raha jawab.") === "Ye raha jawab.");
check("strip Great question", strip("Great question! Dekho, baat ye hai.") === "Dekho, baat ye hai.");
check("strip Hindi robotic", strip("Ek AI ke roop me main ye kahungi. Suno meri baat.") === "Suno meri baat.");
check("normal reply untouched", strip("Arre, kya haal hai? Sab theek?") === "Arre, kya haal hai? Sab theek?");
check("mid-reply phrase untouched", strip("Suno, log kehte hain as an AI tum alag ho. Main Zaara hoon.") === "Suno, log kehte hain as an AI tum alag ho. Main Zaara hoon.");
check("lone phrase kept, never empty", strip("Certainly!").length >= 2);

console.log(`\n${pass}/${pass + fail} checks passed`);
process.exit(fail ? 1 : 0);
