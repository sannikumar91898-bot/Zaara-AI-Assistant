#!/usr/bin/env node
/**
 * check-ui-english.mjs — build-time guard for SANNI's rule 2 (2026-12-11).
 *
 * LOCK: the app UI chrome is ALWAYS English. The saved conversation
 * language / localStorage locale drives ONLY Zaara's AI replies and
 * voice output — never a label, toast, hint, banner or placeholder.
 *
 * What it checks (run with `npm run check:ui-english`):
 *  1. locales/en.json holds no Devanagari string except language
 *     names (language.hindi etc. — proper nouns, shown in their own
 *     script on purpose).
 *  2. The chat placeholder is exactly "Ask Zaara anything...".
 *  3. No UI file (components/**, app/** except app/api/**, which is
 *     server reply code) calls translate()/getStrings() with anything
 *     but the literal "en", and no UI file passes the stored `locale`
 *     to voiceMessage() (mic/call error toasts are UI chrome).
 *  4. Pure-chrome files contain no `locale ===` conditional at all —
 *     they must not branch on the reply language for any string.
 *     ChatBox is deliberately NOT in this list: it keeps
 *     locale-based ASSISTANT REPLY text (progress/caption/fal
 *     replies), which rule 2 explicitly allows — only its UI strings
 *     (notices, hints, banners) were locked to English by hand.
 *
 * Exit code 1 + a list of violations on failure; 0 when clean.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const failures = [];
const fail = (msg) => failures.push(msg);

/* ------------------------------------------------------------------ */
/* 1 + 2. en.json: no Devanagari (except language names), placeholder */
/* ------------------------------------------------------------------ */
const en = JSON.parse(readFileSync(join(ROOT, "locales/en.json"), "utf-8"));
const devanagari = /[\u0900-\u097F]/;
const walkEn = (obj, path) => {
  if (typeof obj === "string") {
    if (devanagari.test(obj) && !path.startsWith("language.")) {
      fail(`locales/en.json: Devanagari in English UI string ${path} => "${obj.slice(0, 60)}"`);
    }
    return;
  }
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) walkEn(v, path ? `${path}.${k}` : k);
  }
};
walkEn(en, "");
if (en.chat?.placeholder !== "Ask Zaara anything...") {
  fail(`locales/en.json: chat.placeholder must be "Ask Zaara anything...", got ${JSON.stringify(en.chat?.placeholder)}`);
}

/* ------------------------------------------------------------------ */
/* Helpers to walk source files                                        */
/* ------------------------------------------------------------------ */
function listFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === "node_modules" || name === ".next") continue;
      listFiles(p, out);
    } else if (/\.(ts|tsx)$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}
const uiFiles = [
  ...listFiles(join(ROOT, "components")),
  ...listFiles(join(ROOT, "app")).filter((p) => !p.includes("/app/api/")),
];

/* ------------------------------------------------------------------ */
/* 3. translate()/getStrings()/voiceMessage() must be English-locked   */
/* ------------------------------------------------------------------ */
for (const file of uiFiles) {
  const text = readFileSync(file, "utf-8");
  const rel = relative(ROOT, file);
  for (const m of text.matchAll(/translate\(\s*([^,)]+)/g)) {
    if (m[1].trim() !== '"en"' && m[1].trim() !== "'en'") {
      fail(`${rel}: translate() with non-"en" locale (${m[1].trim()}) — UI chrome must be English-locked`);
    }
  }
  for (const m of text.matchAll(/getStrings\(\s*([^,)]+)/g)) {
    if (m[1].trim() !== '"en"' && m[1].trim() !== "'en'") {
      fail(`${rel}: getStrings() with non-"en" locale (${m[1].trim()}) — UI chrome must be English-locked`);
    }
  }
  for (const m of text.matchAll(/voiceMessage\(\s*[^,]+,\s*([^)]+)\)/g)) {
    if (m[1].trim() !== '"en"' && m[1].trim() !== "'en'") {
      fail(`${rel}: voiceMessage() with stored locale (${m[1].trim()}) — error toasts are UI chrome, English only`);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 4. Pure-chrome files: no `locale ===` at all                        */
/* ------------------------------------------------------------------ */
const pureChrome = [
  "components/MicButton.tsx",
  "components/Message.tsx",
  "components/VoiceButton.tsx",
  "components/ChatSidebar.tsx",
  // components/LanguageSwitcher.tsx was deleted 2026-12-11: dead code,
  // nothing imported it, and the app has no UI language picker any
  // more (UI is always English; locale only drives replies).
  "app/chat/loading.tsx",
  "app/connectors/page.tsx",
  "app/settings/page.tsx",
];
for (const rel of pureChrome) {
  let text;
  try {
    text = readFileSync(join(ROOT, rel), "utf-8");
  } catch {
    fail(`${rel}: pure-chrome file missing from the guard list — update scripts/check-ui-english.mjs`);
    continue;
  }
  if (/locale\s*===/.test(text)) {
    fail(`${rel}: contains a \`locale ===\` branch — pure-chrome files must not branch on the reply language`);
  }
}

if (failures.length) {
  console.error(`\nUI-ENGLISH GUARD FAILED (${failures.length}):\n- ${failures.join("\n- ")}\n`);
  process.exit(1);
}
console.log("UI-English guard: PASS — UI chrome is English-locked, replies keep the user's language.");
