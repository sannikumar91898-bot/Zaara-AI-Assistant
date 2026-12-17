import { readFileSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS" : "FAIL") + " " + n); };
const s = readFileSync("app/settings/page.tsx", "utf8");
const screen = readFileSync("lib/screen-share.ts", "utf8");
const about = readFileSync("app/about/page.tsx", "utf8");

// Clean user-facing sections, in a sensible order.
for (const label of ["Account", "App language", "Voice &amp; persona", "Who is using Zaara?",
  "settings.connectors", "settings.dataPrivacy", "settings.appearance",
  "settings.getSupport", "Advanced", "About"]) {
  ok(`section present: ${label}`, s.includes(label));
}
ok("founder credit in About", s.includes("ZAARA_ABOUT_LINE"));
ok("connectors honest badges kept", s.includes("notConnected") && s.includes("connected"));
ok("transfer collapsed under data", s.includes("Move to another phone") && s.includes("transferOpen"));
ok("who-is-using collapsible", s.includes("whoOpen") && s.includes("Current mode:"));
ok("advanced collapsed diagnostics", s.includes("advancedOpen") && s.includes("Voice diagnostics"));
ok("44px targets kept", (s.match(/min-h-\[44px\]/g) ?? []).length >= 8);

// Owner/dev material must not reach ordinary users.
for (const banned of ["Security doors", "ZAARA_SEND_TOKEN", "CRON_SECRET", "Avatar video clips",
  "Photo to video test", "fal.ai", "Groq", "OpenRouter", "Vercel", "public/avatar",
  "Install app", "PwaInstall", "Email login — Coming Soon", "Engines —",
  "Preview clip file", "Sample prompts", "FAL_TEST", "AVATAR_CLIP", "SEND_TOKEN_GUIDE"]) {
  ok(`dev material absent: ${banned}`, !s.includes(banned));
}

// Honest, current screen-share copy.
ok("screen copy: app + computer live", screen.includes("In the Zaara app and on a computer"));
ok("screen copy: phone browser screenshot guide", screen.includes("Phone browsers cannot share a live screen"));
ok("screen copy: no stale one-frame claim", !screen.includes("Screen sharing is one frame"));
ok("settings uses updated screen note", s.includes("SCREEN_SHARE_NOTE_EN"));

// About page: professional, warm, honest — no dev material.
for (const line of ["Baat dil se, jawab dimaag se.", "Your smart personal AI assistant",
  "ZAARA_FOUNDER_LINE", "ZAARA_ARCHITECT_LINE", "ZAARA_COPYRIGHT_YEAR",
  "What Zaara does", "Zaara is an AI assistant",
  "Your name and chats stay on your own device."]) {
  ok(`about present: ${line}`, about.includes(line));
}
for (const banned of ["fal.ai", "Groq", "OpenRouter", "Vercel", "ZAARA_SEND_TOKEN",
  "CRON_SECRET", "public/avatar", "API key", "token"]) {
  ok(`about dev material absent: ${banned}`, !about.includes(banned));
}

console.log(`check-settings-clean ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
