import { readFileSync } from "node:fs";
let pass=0, fail=0;
const ok=(n,c)=>{ c?pass++:fail++; console.log((c?"PASS":"FAIL")+" "+n); };
const chatbox=readFileSync("components/ChatBox.tsx","utf8");
const persona=readFileSync("lib/persona.ts","utf8");
const tg=readFileSync("lib/time-greeting.ts","utf8");
ok("no AI pill in header", !chatbox.includes("bg-white/5 px-2.5"));
ok("small AI transparency text kept", chatbox.includes('t("chat.aiTag")'));
ok("evening salaam exists", tg.includes("Shaam ki salaam") && tg.includes("Good evening"));
ok("no hardcoded Subah ki salaam in proactive paths",
  !readFileSync("lib/daily-companion.ts","utf8").includes('"Subah ki salaam') &&
  !chatbox.includes('"Subah ki salaam'));
ok("gender-neutral rule in persona", persona.includes("kaisi ho") && persona.includes("kaise ho"));
ok("menu compact dropdown max-h 70dvh", chatbox.includes("max-h-[70dvh]") && chatbox.includes("w-[min(17rem,calc(100vw-2rem))]"));
ok("menu not full-screen height", !chatbox.includes("max-h-[calc(100dvh-6rem)]"));
ok("menu scrollable overscroll contain", chatbox.includes("overflow-y-auto overscroll-contain"));
ok("menu items keep 44px targets", chatbox.includes("min-h-[44px] w-full items-center gap-3 rounded-xl px-2.5 py-1.5"));
console.log(`check-header-greeting ${pass}/${pass+fail}`);
process.exit(fail?1:0);
