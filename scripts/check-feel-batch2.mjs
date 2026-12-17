// Batch 2 feel checks — pehchan line, warm chips, share footer,
// subah-ka-pal greeting. Source-level assertions (no server needed).
import { readFileSync } from "node:fs";

let pass = 0;
let fail = 0;
const ok = (name, cond) => {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}`); }
};
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const config = read("lib/config.ts");
const audience = read("lib/audience.ts");
const chatbox = read("components/ChatBox.tsx");
const message = read("components/Message.tsx");
const shareModal = read("components/ShareModal.tsx");

// 1. Pehchan line + credit footer defined once, in config.
ok("pehchan line defined", config.includes('PEHCHAN_LINE = "Baat dil se, jawab dimaag se."'));
ok("credit footer has creator line", config.includes("Zaara — Created & Architected by Sanni Thakur"));
ok("credit footer uses real app URL", config.includes("${APP_CHAT_URL}"));
ok("footer appended once only", config.includes("endsWith(SHARE_CREDIT_FOOTER)"));

// 2. Empty state shows pehchan + time greeting; AI tag untouched.
ok("empty state shows pehchan", chatbox.includes("{PEHCHAN_LINE}"));
ok("time greeting helper present", chatbox.includes("function timeGreeting"));
ok("morning/afternoon/evening/night covered",
  ["Subah ki namaste", "Dopahar ki namaste", "Shaam ki namaste", "Raat ki namaste"]
    .every((s) => chatbox.includes(s)));
ok("hour set after mount (hydration safe)", chatbox.includes("setLocalHour(new Date().getHours())"));
ok("AI transparency small text, no header pill", chatbox.includes('t("chat.aiTag")') && !chatbox.includes("rounded-full border border-white/15 bg-white/5 px-2.5"));

// 3. Warm chips: dil, padhai/kaam, ghar, NASA — and fill-only behaviour.
for (const chip of [
  "Aaj dil kaisa hai, baat karein?",
  "Aaj mann udaas hai, himmat do",
  "Ghar ke liye kuch naya khana batao",
  "Aaj ki NASA photo dikhao",
  "Show me today's NASA photo",
]) ok(`chip present: ${chip}`, audience.includes(chip));
ok("chips fill composer, never auto-send",
  chatbox.includes("a suggestion only fills the composer") && chatbox.includes("setInput(text)"));

// 4. Share paths carry the footer; plain Copy stays exact.
ok("message Share uses footer", message.includes("shareText(withShareFooter(message.text))"));
ok("message Copy stays exact", message.includes("copyText(message.text)"));
ok("share sheet copy-chat uses footer", shareModal.includes("copyText(withShareFooter(transcript))"));
ok("share sheet share-via uses footer", shareModal.includes("const text = withShareFooter(transcript)"));
ok("copy link stays clean URL only", shareModal.includes("copyText(APP_CHAT_URL)"));

console.log(`\nfeel-batch2: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
