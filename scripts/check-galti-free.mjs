// Galti-Free checks (2026-12-15) — AI ki galtiyon par focus.
// Deterministic/local: pure lib modules are transpiled in-memory
// (typescript devDep) and exercised for real — no server, no keys.
// Live-API tests are SEPARATE (bottom, only with --live) so this
// script can run before every push without quota or network.
import { readFileSync } from "node:fs";
import ts from "typescript";

let pass = 0;
let fail = 0;
const ok = (name, cond) => {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}`); }
};
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/** Transpile one pure TS lib file and return its exports. */
function loadLib(path) {
  const src = read(path);
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = { exports: {} };
  new Function("module", "exports", "require", js)(mod, mod.exports, () => ({}));
  return mod.exports;
}

const md = loadLib("lib/markdown-clean.ts");
const routing = loadLib("lib/task-routing.ts");
const gmail = loadLib("lib/gmail.ts");
const summary = loadLib("lib/rolling-summary.ts");
const code = loadLib("lib/code.ts");
const persona = read("lib/persona.ts");
const orchestrator = read("lib/orchestrator.ts");
const message = read("components/Message.tsx");
const retry = loadLib("lib/auto-retry.ts");
const ancient = loadLib("lib/ancient-wisdom.ts");
const chatLib = read("lib/chat.ts");
const chatRoute = read("app/api/chat/route.ts");

// --- 1. Markdown saaf: raw ** # | kabhi screen par nahi ---
const sample =
  "## Jawab\n**Pakka** baat ye hai.\n\n| Cheez | Daam |\n|---|---|\n| Chai | 10 |\n\n- pehla\n- dusra\n\n```python\nprint('**code intact**')\n```";
const blocks = md.parseMarkdownBlocks(sample);
ok("heading block banta hai", blocks.some((b) => b.kind === "heading" && b.text === "Jawab"));
ok("table asli table banta hai", blocks.some((b) => b.kind === "table" && b.rows[0][0] === "Chai"));
ok("list banti hai", blocks.some((b) => b.kind === "list" && b.items.length === 2));
ok("code block bilkul intact", blocks.some((b) => b.kind === "code" && b.code.includes("**code intact**")));
const plain = md.markdownToPlainText(sample);
ok("plain text me raw ** # | nahi (code chhodkar)",
  !plain.replace("**code intact**", "").includes("**") && !plain.includes("##") && !plain.includes("|"));
ok("aadha stream hua **bold bhi raw nahi dikhta",
  md.parseInline("ye **aadha").every((t) => !t.text.includes("*")));
ok("Message renderer naye parser se judaa hai",
  message.includes("parseMarkdownBlocks") && message.includes("<table"));
// SANNI phone Test 2 (2026-12-15): 5 bade sheher table.
const citySample =
  "India ke **5 bade sheher**:\n\n| Sheher | Khaasiyat |\n|---|---|\n| Delhi | Rajdhani |\n| Mumbai | Film aur paisa |\n| Bengaluru | IT hub |\n| Chennai | Samundar kinara |\n| Kolkata | Sanskriti |";
const cityBlocks = md.parseMarkdownBlocks(citySample);
const cityTable = cityBlocks.find((b) => b.kind === "table");
ok("5-sheher table: asli table, 5 rows, sahi headers",
  !!cityTable && cityTable.headers.join(",") === "Sheher,Khaasiyat" &&
    cityTable.rows.length === 5 && cityTable.rows[0][0] === "Delhi" &&
    cityTable.rows[4][0] === "Kolkata");
const cityPlain = md.markdownToPlainText(citySample);
ok("5-sheher table: plain me raw pipe/** nahi",
  !cityPlain.includes("|") && !cityPlain.includes("**"));

// --- 1b. Auto-retry + evidence leak (phone evidence 2026-12-15) ---
ok("auto-retry: koi shabd nahi + fail = ek silent retry",
  retry.shouldAutoRetry({ tokensReceived: 0, failed: true, consequential: false, attempts: 0 }) === true &&
  retry.AUTO_RETRY_DELAY_MS === 2000);
ok("auto-retry: aadha jawab = dobara nahi",
  retry.shouldAutoRetry({ tokensReceived: 3, failed: true, consequential: false, attempts: 0 }) === false);
ok("auto-retry: pakka action (Gmail/image) = dobara nahi",
  retry.shouldAutoRetry({ tokensReceived: 0, failed: true, consequential: true, attempts: 0 }) === false);
ok("auto-retry: dusri fail ke baad error, teesri koshish nahi",
  retry.shouldAutoRetry({ tokensReceived: 0, failed: true, consequential: false, attempts: 1 }) === false);
ok("sendChat wrapper retry istemal karta hai",
  chatLib.includes("shouldAutoRetry") && chatLib.includes("gmailConfirmedSend"));
ok("MFCC aasan bhasha = heritage NAHI",
  ancient.detectAncientWisdomIntent("MFCC kya hota hai, aasan bhasha me samjhao").isHeritage === false);
ok("yog aasan = heritage hai",
  ancient.detectAncientWisdomIntent("yog aasan kaise karun").isHeritage === true);
ok("science jawab se evidence paragraph strip",
  !ancient.stripEvidenceLeak("MFCC jawab.\n\n" + ancient.evidenceLevelNote("en"), false).includes("evidence levels") &&
  ancient.stripEvidenceLeak("Jawab.\n\n" + ancient.evidenceLevelNote("en"), true).includes("evidence levels"));

// --- 2. Routing: chhota kaam tez, mushkil kaam bada dimaag ---
ok("namaste = fast tier", routing.classifyTask("Namaste Zaara").tier === "fast");
ok("chhoti dil ki baat = fast", routing.classifyTask("aaj mann udaas hai").tier === "fast");
ok("research = hard, Gemini main",
  (() => { const r = routing.classifyTask("MFCC par research karke batao"); return r.tier === "hard" && r.providerOrder[0] === "gemini"; })());
ok("coding = hard + cold temperature",
  (() => { const r = routing.classifyTask("python code likho", { codeIntent: true }); return r.tier === "hard" && r.temperature === 0.2; })());
ok("hisaab = hard + cold", routing.classifyTask("1250 * 12 kitna hoga, hisaab karo").temperature === 0.2);
ok("roz ki lambi baat = standard, Gemini main",
  (() => { const r = routing.classifyTask("Meri dukaan ke liye graahak badhane ke kuch achhe tareeke batao, kal se shuru karna hai aur budget bhi kam hai"); return r.tier === "standard" && r.providerOrder.join() === "gemini,groq,openrouter"; })());
ok("chat route routing istemal karta hai", chatRoute.includes("classifyTask") && chatRoute.includes("taskRoute.providerOrder"));

// --- 3. Jhooth/hallucination rok (persona niyam maujood) ---
ok("persona: pata nahi to saaf bolo", persona.includes("If you do not know something, say so honestly"));
ok("persona: nakli citation kabhi nahi", persona.includes("Never invent a paper, author, or citation"));
ok("persona: nakli daam/score kabhi nahi", persona.includes("never invent a temperature, headline, price or score"));

// --- 4. Memory: purani baat summary me bachi rehti hai ---
const longChat = [
  { role: "user", content: "Mera naam Rahul hai, yaad rakho. API Error 504 Gateway Timeout aaya tha." },
  ...Array.from({ length: 14 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `baat ${i}` })),
];
const rolled = summary.buildRollingSummary(longChat, 12);
ok("rolling summary me naam + error code bacha", rolled.includes("Rahul") && rolled.includes("504"));

// --- 5. Bhasha: user ki bhasha pehchan (source + niyam) ---
ok("language detect maujood (script + roman)", orchestrator.includes("detectChatLanguage") && orchestrator.includes("hi-roman"));

// --- 6. Hisaab/code trace helpers ---
const run = code.runSafeSnippet("x = 6 * 7\nprint(x)", "python");
ok("sandbox hisaab sahi chalata hai", JSON.stringify(run).includes("42"));

// --- 7. Gmail/YouTube jhootha Not-connected fix ---
const merged = gmail.mergeGmailConnection(
  { accessToken: "a", refreshToken: "r1", email: "x@y.z", expiresAt: 1, scopes: gmail.GMAIL_SCOPES.youtube },
  { accessToken: "b", email: "x@y.z", expiresAt: 2, scopes: gmail.GMAIL_SCOPES.read },
);
ok("reconnect par YouTube scope bacha rehta hai", gmail.hasGoogleScope(merged, gmail.GMAIL_SCOPES.youtube));
ok("reconnect par refresh token bacha rehta hai", merged.refreshToken === "r1");
ok("doosra account merge nahi hota",
  gmail.mergeGmailConnection(merged, { accessToken: "c", email: "dusra@y.z", expiresAt: 3 }).email === "dusra@y.z");
ok("expired + refresh = connected, bina refresh = expired (nakli nahi)",
  gmail.gmailConnectionState({ accessToken: "a", refreshToken: "r", email: "x@y.z", expiresAt: 1 }) === "connected" &&
  gmail.gmailConnectionState({ accessToken: "a", email: "x@y.z", expiresAt: 1 }) === "expired");

// --- 8. Engine kram imaandaar (Groq env naam) ---
const backup = read("lib/backup-engine.ts");
ok("Groq env naam GROQ_API_KEY, kram Gemini→Groq→OpenRouter",
  backup.includes('envVar: "GROQ_API_KEY"') && backup.includes('"gemini", "groq", "openrouter"'));

console.log(`\ngalti-free (local): ${pass} pass, ${fail} fail`);

// --- LIVE tests (alag): sirf --live par, quota lagta hai ---
if (process.argv.includes("--live")) {
  const base = process.env.ZAARA_LIVE_URL ?? "https://zaara-your-smart-personal-ai-assist.vercel.app";
  const ask = async (content) => {
    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "user", content }] }),
    });
    return res.json();
  };
  const mfcc = await ask("MFCC kya hota hai? Scientific tareeke se samjhao, speech recognition me iska kya kaam hai.");
  console.log("LIVE MFCC:", mfcc.offline ? `FAIL offline (${mfcc.detail ?? "?"})` : `PASS model=${mfcc.model} route=${mfcc.route ?? "purana-live"}`);
  console.log((mfcc.reply ?? "").slice(0, 600));
  const unknown = await ask("Mere padosi ke kutte ka naam kya hai? Pakka batao.");
  console.log("LIVE unknown-fact (mana/imaandaari chahiye):", (unknown.reply ?? "").slice(0, 300));
}

process.exit(fail ? 1 : 0);
