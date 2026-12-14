#!/usr/bin/env node
/** check-ai-conversation.mjs — AI-to-AI conversation mode guards. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
const ROOT = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(ROOT, p), "utf-8");
const lib = read("lib/ai-conversation.ts");
const route = read("app/api/ai-conversation/route.ts");
const page = read("app/ai-conversation/page.tsx");
const chat = read("components/ChatBox.tsx");
let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`); } else { fail++; console.log(`FAIL ${name}`); } };

check("partner own name Noor", lib.includes('AI_CONVERSATION_PARTNER_NAME = "Noor"'));
check("no ChatGPT name anywhere", !/chatgpt/i.test(lib + route + page));
check("batch turns capped 12", lib.includes("AI_CONVERSATION_MAX_TURNS = 12") && lib.includes("AI_CONVERSATION_MAX_BATCH_TURNS"));
check("default turns 6", lib.includes("AI_CONVERSATION_DEFAULT_TURNS = 6"));
check("Chinese language option", lib.includes('id: "zh"') && lib.includes('ttsLang: "zh-CN"'));
check("Hindi language option", lib.includes('id: "hi"') && lib.includes('ttsLang: "hi-IN"'));
check("alternating speakers", lib.includes('turnIndex % 2 === 0 ? "zaara" : "noor"'));
check("continue batches no total cap in UI", lib.includes("Continue adds another batch") && page.includes("Keep going until I press Stop"));
check("history bounded recent context", lib.includes("AI_CONVERSATION_CONTEXT_TURNS = 12") && lib.includes("expectedHistory"));
check("kids unsafe topic filter", lib.includes("KIDS_UNSAFE_TOPIC") && lib.includes("not for kids mode"));
check("kids prompt safe", lib.includes("Kids mode: simple words") && lib.includes("No romance"));
check("honest AI identity", lib.includes("never a real human"));
check("short turns", lib.includes("1 to 3 short, natural sentences"));
check("final turn goodbye", lib.includes("final turn: wrap up warmly"));
check("reply capped", lib.includes("AI_CONVERSATION_MAX_TURN_CHARS = 600"));
check("transcript credit", lib.includes("Created & Architected by Sanni Thakur"));
check("route one turn only", route.includes("exactly ONE turn"));
check("route rate limited", route.includes("AI_CONVERSATION_RATE_LIMIT_TURNS") && route.includes("Rate limit reached"));
check("route Zaara Gemini engine", route.includes("callGemini") && route.includes("GEMINI_CONFIG"));
check("route Noor Groq/OpenRouter engine", route.includes('callOpenAiCompatible') && route.includes("GROQ_API_KEY") && route.includes("OPENROUTER_API_KEY"));
check("route engine plan + labels", route.includes("planAiConversationEngines") && route.includes("engineLabel"));
check("route GET engine status no keys", route.includes("export async function GET") && route.includes("booleans + labels only"));
check("route script purity retry", route.includes("aiConversationScriptPure") && route.includes("wrong script") && route.includes("stripForeignScript"));
check("lib Hindi Devanagari only rule", lib.includes("Devanagari script ONLY") && lib.includes("never Urdu/Arabic script"));
check("lib Chinese Han only rule", lib.includes("Simplified Han characters ONLY"));
check("page engine labels UI", page.includes("Engines: Zaara runs on") && page.includes("Engine:"));
check("page honest same-engine label", page.includes("both share the same engine"));
check("page fetches engine status", page.includes('fetch("/api/ai-conversation")'));
check("route honest no-engine failure", route.includes("No AI engine is connected"));
check("page defaults Chinese/Hindi", page.includes('useState("zh")') && page.includes('useState("hi")'));
check("page stop button", page.includes(">\\n            Stop") || page.includes("Stop\n          </button>"));
check("stop cancels speech", page.includes("speechSynthesis.cancel()"));
check("stop aborts fetch", page.includes("abortRef.current?.abort()"));
check("voices alternating pitch", page.includes('turn.speaker === "zaara" ? 1.15 : 0.92'));
check("voice language per speaker", page.includes("utterance.lang = language.ttsLang"));
check("live speaker stage", page.includes('aria-label="Live speakers"'));
check("avatar glow speaking", page.includes("shadow-[0_0_42px_rgba(244,114,182,0.95)]") && page.includes("shadow-[0_0_42px_rgba(56,189,248,0.95)]"));
check("speaking label", page.includes("Speaking now"));
check("thinking label", page.includes("Thinking…"));
check("watch and listen live line", page.includes("Watch and listen"));
check("latest turn auto-scroll", page.includes("latestTurnRef.current?.scrollIntoView"));
check("clear speaker labels", page.includes("{turn.name} · {aiConversationLanguage(turn.languageId).label}"));
check("optional save toggle", page.includes("Save transcript on this device"));
check("delete saved transcript", page.includes("localStorage.removeItem(AI_CONVERSATION_STORAGE_KEY)"));
check("copy and download transcript", page.includes("Copy transcript") && page.includes("Download transcript"));
check("kids from profile", page.includes('normalizeAudienceMode(loadProfile().audienceMode) === "kids"'));
check("chat menu entry", chat.includes('href="/ai-conversation"') && chat.includes('title="AI-to-AI Conversation"'));
check("english UI start", page.includes("Start conversation") && page.includes("AI-to-AI Conversation"));
check("44px targets", page.includes("min-h-[44px]") && page.includes("min-h-[48px]"));

// Behavioural: engine plan + script purity against the live Urdu leak.
const m = await import("../lib/ai-conversation.ts");
const onlyGemini = m.planAiConversationEngines({ gemini: true, groq: false, openrouter: false });
check("only Gemini = honest same engine", onlyGemini.zaara === "gemini" && onlyGemini.noor === "gemini" && onlyGemini.sameEngine === true);
const withGroq = m.planAiConversationEngines({ gemini: true, groq: true, openrouter: false });
check("Groq key = Noor different engine", withGroq.zaara === "gemini" && withGroq.noor === "groq" && withGroq.sameEngine === false);
const withOr = m.planAiConversationEngines({ gemini: true, groq: false, openrouter: true });
check("OpenRouter key = Noor different engine", withOr.noor === "openrouter" && withOr.sameEngine === false);
const none = m.planAiConversationEngines({ gemini: false, groq: false, openrouter: false });
check("no keys = no engine", none.zaara === null && none.noor === null);
check("Hindi Devanagari pure", m.aiConversationScriptPure("बारिश की आवाज़ दिल को सुकून देती है।", "hi") === true);
check("Urdu leak in Hindi rejected", m.aiConversationScriptPure("بارش کی آواز واقعی دل کو سکون دیتی ہے۔", "hi") === false);
check("Chinese word leak in Hindi rejected", m.aiConversationScriptPure("गरम चाय और मीठे点心 का मेल", "hi") === false);
check("Chinese Han pure", m.aiConversationScriptPure("听着窗外的雨声，世界安静了下来。", "zh") === true);
check("Devanagari leak in Chinese rejected", m.aiConversationScriptPure("听着雨声 बारिश", "zh") === false);
check("strip removes Chinese leak from Hindi", m.stripForeignScript("गरम चाय और मीठे点心 का मेल", "hi") === "गरम चाय और मीठे का मेल");
check("strip whole Urdu reply becomes empty", m.stripForeignScript("بارش کی آواز", "hi") === "");
check("debate sides Zaara for Noor against", m.aiConversationDebateSide("zaara") === "for" && m.aiConversationDebateSide("noor") === "against");
const debateReq = m.normalizeAiConversationRequest({ mode: "debate", topic: "mobile phones in school", zaaraLanguageId: "hi", partnerLanguageId: "hi", turnIndex: 1, maxTurns: 6, kids: false, history: [{ speaker: "zaara", languageId: "hi", text: "मोबाइल से पढ़ाई आसान होती है।" }] });
check("debate request normalized", debateReq?.mode === "debate");
const debatePrompt = m.buildAiConversationPrompt(debateReq);
check("debate prompt against + respectful behas", debatePrompt.system.includes("AGAINST") && debatePrompt.system.includes("Respectful behas") && debatePrompt.system.includes("user is the judge"));
check("debate prompt rebuttal", debatePrompt.system.includes("rebuttal"));
const convReq = m.normalizeAiConversationRequest({ topic: "baarish", turnIndex: 0, maxTurns: 6, history: [] });
check("default mode conversation", convReq?.mode === "conversation");
const debateTranscript = m.formatAiConversationTranscript("mobile", [{ speaker: "zaara", name: "Zaara", languageId: "hi", text: "पक्ष।", engineLabel: "Gemini" }], { mode: "debate", judgeVote: "zaara" });
check("debate transcript sides + judge vote", debateTranscript.includes("Zaara FOR") && debateTranscript.includes("Judge vote: Zaara wins"));
check("page debate toggle + sides", page.includes("Start debate") && page.includes("Zaara argues FOR"));
check("page judge vote UI", page.includes("You are the judge") && page.includes("Judge decision"));
check("page own characters honest", page.includes("own AI characters"));

// Continue batches: global turn index passes one batch, context bounded.
const mkHistory = (from, count) => Array.from({ length: count }, (_, i) => ({
  speaker: (from + i) % 2 === 0 ? "zaara" : "noor",
  languageId: (from + i) % 2 === 0 ? "zh" : "hi",
  text: `turn ${from + i}`,
}));
const batch2 = m.normalizeAiConversationRequest({ topic: "baarish", turnIndex: 12, batchTurns: 12, history: mkHistory(0, 12) });
check("continue batch turn 12 accepted", batch2?.turnIndex === 12 && batch2?.batchTurns === 12);
const batch2Prompt = m.buildAiConversationPrompt(batch2);
check("new batch continues no restart", batch2Prompt.system.includes("continuing after a pause") && batch2Prompt.system.includes("Do not restart"));
check("batch end is not goodbye", !batch2Prompt.system.includes("gentle goodbye"));
const longRun = m.normalizeAiConversationRequest({ topic: "baarish", turnIndex: 25, batchTurns: 12, history: mkHistory(13, 12) });
check("long run bounded context accepted", longRun?.turnIndex === 25 && longRun.history.length === 12 && longRun.history[0].speaker === "noor");
check("wrong speaker parity rejected", m.normalizeAiConversationRequest({ topic: "baarish", turnIndex: 25, batchTurns: 12, history: mkHistory(12, 12) }) === null);
check("oversized history rejected", m.normalizeAiConversationRequest({ topic: "baarish", turnIndex: 25, batchTurns: 12, history: mkHistory(0, 25) }) === null);
const finalReq = m.normalizeAiConversationRequest({ mode: "debate", topic: "mobile", turnIndex: 11, batchTurns: 12, finalTurn: true, history: mkHistory(0, 11) });
check("final turn closing only when marked", m.buildAiConversationPrompt(finalReq).system.includes("closing argument"));
check("context history helper bounds", m.aiConversationContextHistory(mkHistory(0, 30)).length === 12);
check("batch number helper", m.aiConversationBatchNumber(12, 12) === 1 && m.aiConversationBatchNumber(13, 12) === 2 && m.aiConversationBatchNumber(36, 12) === 3);
check("page continue + keep going + finish", page.includes("Continue +{batchTurns} turns") && page.includes("Keep going until I press Stop") && page.includes(">\n              Finish"));
check("page quota honest warning", page.includes("Quota, honestly") && page.includes("AI_CONVERSATION_RATE_LIMIT_TURNS"));
check("page judge vote after stop/finish", page.includes('phase === "finished"') && page.includes("judge vote opens"));
check("page transcript continues across batches", page.includes("turnsRef.current = [...history]") && page.includes("aiConversationContextHistory(history)"));
check("route batch response fields", route.includes("batchDone") && route.includes("totalTurns"));


// Roast Battle + Soft/Tez personality switch.
check("roast mode normalized", m.normalizeAiConversationMode("roast") === "roast" && m.normalizeAiConversationMode("gaali") === "conversation");
check("roast default tez, debate default soft", m.aiConversationDefaultIntensity("roast") === "tez" && m.aiConversationDefaultIntensity("debate") === "soft" && m.aiConversationDefaultIntensity("conversation") === "soft");
const roastReq = m.normalizeAiConversationRequest({ mode: "roast", topic: "chai vs coffee", zaaraLanguageId: "hinglish", partnerLanguageId: "hinglish", turnIndex: 1, batchTurns: 6, kids: false, history: [{ speaker: "zaara", languageId: "hinglish", text: "Chai bina subah adhuri hai." }] });
check("roast request defaults tez server-side", roastReq?.mode === "roast" && roastReq?.intensity === "tez");
const roastPrompt = m.buildAiConversationPrompt(roastReq);
check("roast prompt kadak taana point-by-point", roastPrompt.system.includes("Roast Battle") && roastPrompt.system.includes("kadak taana") && roastPrompt.system.includes("point-by-point"));
check("roast prompt aag hogi gaali nahi", roastPrompt.system.includes("aag hogi, gaali nahi hogi") && roastPrompt.system.includes("NO gaali or profanity"));
check("roast prompt no hate/personal/protected", roastPrompt.system.includes("no protected-class attacks") && roastPrompt.system.includes("never about a real person"));
check("roast prompt judge fire point + vote", roastPrompt.system.includes("user is the judge") && roastPrompt.system.includes("fire point"));
check("roast prompt 2-4 sentences + script rule", roastPrompt.system.includes("2 to 4 short") && roastPrompt.system.includes("Roman (Latin) letters ONLY"));
check("roast prompt honest AI identity", roastPrompt.system.includes("never a real human"));
const softRoastReq = m.normalizeAiConversationRequest({ mode: "roast", intensity: "soft", topic: "chai vs coffee", turnIndex: 0, batchTurns: 6, history: [] });
const softRoastPrompt = m.buildAiConversationPrompt(softRoastReq);
check("soft roast gentle, never kadak", softRoastReq?.intensity === "soft" && softRoastPrompt.system.includes("friendly teasing") && softRoastPrompt.system.includes("never kadak") && !softRoastPrompt.system.includes("Tez Roast Battle"));
check("tez vs soft roast prompts differ", roastPrompt.system !== softRoastPrompt.system);
const tezDebateReq = m.normalizeAiConversationRequest({ mode: "debate", intensity: "tez", topic: "mobile", turnIndex: 1, batchTurns: 6, history: [{ speaker: "zaara", languageId: "hi", text: "पक्ष।" }] });
const tezDebatePrompt = m.buildAiConversationPrompt(tezDebateReq);
check("tez debate sharper than soft debate", tezDebateReq?.intensity === "tez" && tezDebatePrompt.system.includes("Tez behas") && tezDebatePrompt.system !== debatePrompt.system && debatePrompt.system.includes("win with logic and kindness"));
check("invalid intensity falls back to mode default", m.normalizeAiConversationIntensity("full-fight", "roast", false) === "tez" && m.normalizeAiConversationIntensity(undefined, "debate", false) === "soft");
const kidsRoastReq = m.normalizeAiConversationRequest({ mode: "roast", intensity: "tez", topic: "animals", turnIndex: 1, batchTurns: 6, kids: true, history: [{ speaker: "zaara", languageId: "hi", text: "बिल्ली प्यारी है।" }] });
check("kids roast tez forced soft server-side", kidsRoastReq?.intensity === "soft");
const kidsRoastPrompt = m.buildAiConversationPrompt(kidsRoastReq);
check("kids roast kind teasing only, never kadak", kidsRoastPrompt.system.includes("kind friendly teasing only") && kidsRoastPrompt.system.includes("never kadak") && !kidsRoastPrompt.system.includes("Tez Roast Battle"));
check("kids debate tez forced soft", m.normalizeAiConversationIntensity("tez", "debate", true) === "soft");
const fireTurns = [
  { speaker: "zaara", name: "Zaara", languageId: "hinglish", text: "Kadak jawab.", engineLabel: "Gemini", fire: true },
  { speaker: "noor", name: "Noor", languageId: "hinglish", text: "Usse kadak.", fire: true },
  { speaker: "zaara", name: "Zaara", languageId: "hinglish", text: "Aakhri taana.", fire: true },
  { speaker: "noor", name: "Noor", languageId: "hinglish", text: "Halka jawab." },
];
const fireScore = m.aiConversationFireScore(fireTurns);
check("fire score counts user points only", fireScore.zaara === 2 && fireScore.noor === 1);
const roastTranscript = m.formatAiConversationTranscript("chai vs coffee", fireTurns, { mode: "roast", intensity: "tez", judgeVote: "zaara" });
check("roast transcript mode+intensity+score+vote+credit", roastTranscript.includes("Roast Battle") && roastTranscript.includes("Personality: Tez") && roastTranscript.includes("Score: Zaara 🔥 2 · Noor 🔥 1") && roastTranscript.includes("Judge vote: Zaara wins") && roastTranscript.includes("Created & Architected by Sanni Thakur"));
check("roast transcript fire marker per turn", roastTranscript.includes("🔥: Kadak jawab."));
const roastFinalReq = m.normalizeAiConversationRequest({ mode: "roast", topic: "chai", turnIndex: 5, batchTurns: 6, finalTurn: true, history: mkHistory(0, 5) });
check("roast final turn closing roast to judge", m.buildAiConversationPrompt(roastFinalReq).system.includes("closing roast"));
check("page roast battle mode + start", page.includes("Roast Battle") && page.includes("Start Roast Battle"));
check("page soft/tez switch labels", page.includes("Soft — warm and gentle") && page.includes("Tez — sharp, kadak taana") && page.includes('aria-label="Personality"'));
check("page roast defaults tez via mode switch", page.includes("aiConversationDefaultIntensity(m.id)"));
check("page kids tez disabled + soft note", page.includes('kids && it.id === "tez"') && page.includes("Kids mode: Soft only"));
check("page fire point toggle button 44px", page.includes("Give fire point") && page.includes("toggleFire(i)") && page.includes("min-h-[44px] min-w-[44px]"));
check("page live scoreboard", page.includes('aria-label="Scoreboard"') && page.includes("aiConversationFireScore(turns)"));
check("page judge vote for roast too", page.includes("competitive && phase === \"finished\"") || page.includes('competitive && phase === "finished"'));
check("page sends intensity, transcript has score", page.includes("intensity: sess.intensity") && page.includes("score: fireScore"));
check("route echoes server-normalized intensity", route.includes("intensity: request.intensity") && route.includes("mode: request.mode"));
check("no gaali mode anywhere", !/mode:\s*"gaali"|"gaali"\s*as const/.test(lib + page));

console.log(`\n${pass}/${pass + fail} PASS`);
if (fail) process.exit(1);
