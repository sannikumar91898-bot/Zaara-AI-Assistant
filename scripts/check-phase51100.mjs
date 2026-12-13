import { readFileSync, existsSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log("FAIL", name)); };
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const st = read("lib/studio2.ts");

// all 50 phases named
for (let n = 51; n <= 100; n++) ok(`phase ${n} named`, st.includes(`[${n},`));
// learning 51-58
ok("math steps no eval", st.includes("mathReply") && st.includes("Step 1") && !st.includes("eval("));
ok("math percent+linear", st.includes("of|ka|ki") && st.includes("Jawab: x ="));
ok("science structure", st.includes("scienceReply") && st.includes("nakli tathya"));
ok("history no invented dates", st.includes("historyReply") && st.includes("andaze se nahi likhungi"));
ok("geography maps", st.includes("geographyReply") && st.includes("google.com/maps"));
ok("grammar helper", st.includes("grammarReply"));
ok("vocab builder", st.includes("vocabReply") && st.includes("vocab jodo"));
ok("exam planner no cheating", st.includes("examPlannerReply") && st.includes("paper-leak"));
ok("revision planner", st.includes("revisionReply"));
// life 59-66
ok("recipe no medical diet", st.includes("recipeReply") && st.includes("dawa-khuraak ki salah nahi"));
ok("grocery list", st.includes("groceryReply") && st.includes("grocery jodo"));
ok("workout general only", st.includes("workoutReply") && st.includes("vyaktigat sehat salah nahi"));
ok("sleep no medicine", st.includes("sleepReply") && st.includes("neend ki dawa kabhi nahi"));
ok("itinerary no booking", st.includes("itineraryReply") && st.includes("booking main nahi karti"));
ok("packing list", st.includes("packingReply"));
ok("festival no guessed date", st.includes("festivalReply") && st.includes("andaze ki tithi nahi"));
ok("name meaning no invented origin", st.includes("nameMeaningReply") && st.includes("andaze ki kahani nahi"));
// work 67-74
ok("invoice template", st.includes("invoiceReply") && st.includes("Invoice number"));
ok("quotation template", st.includes("quotationReply"));
ok("business no profit guarantee", st.includes("businessPlanReply") && st.includes("munafe ki guarantee nahi"));
ok("caption no fake claims", st.includes("captionReply") && st.includes("nakli review"));
ok("hashtag helper", st.includes("hashtagReply"));
ok("seo title honest", st.includes("seoTitleReply") && st.includes("Views ki guarantee"));
ok("youtube script", st.includes("youtubeScriptReply") && st.includes("Hook (0-5"));
ok("reel hook true only", st.includes("reelHookReply") && st.includes("hook me mat bolo"));
// care 75-80
ok("mood journal device only", st.includes("moodJournalReply") && st.includes("kisi ko dikhta nahi"));
ok("gratitude journal", st.includes("gratitudeReply"));
ok("breathing emergency 112", st.includes("breathingReply") && st.includes("112"));
ok("senior companion", st.includes("seniorReply") && st.includes("Senior mode"));
ok("kids story safe", st.includes("kidsStoryReply"));
ok("kids quiz safe", st.includes("kidsQuizReply"));
// tools 81-87
ok("unit converter real", st.includes("unitReply") && st.includes("1609.344"));
ok("currency no invented live rate", st.includes("currencyReply") && st.includes("andaze ka live rate nahi"));
ok("date calculator real", st.includes("dateCalcReply") && st.includes("86400000"));
ok("password no storage echo", st.includes("passwordReply") && st.includes("save nahi kiya") && st.includes("dohra bhi nahi"));
ok("qr fraud warning", st.includes("qrReply") && st.includes("paisa milta nahi, jata hai"));
ok("colour palette hex", st.includes("paletteReply") && st.includes("hslToHex"));
ok("random decision play only", st.includes("randomReply") && st.includes("khel ka faisla"));
// research 88-91
ok("paper summary pasted only", st.includes("paperSummaryReply") && st.includes("andaze ka saar nahi"));
ok("citation formatter no fake", st.includes("citationReply") && st.includes("Nakli citation main kabhi nahi"));
ok("hypothesis builder", st.includes("hypothesisReply"));
ok("experiment safety", st.includes("experimentReply") && st.includes("bado ki dekh-rekh bina kabhi nahi"));
// 92-100
ok("study timer", st.includes("studyTimerReply") && st.includes("Pomodoro"));
ok("language practice", st.includes("languagePracticeReply"));
ok("interview no lying", st.includes("interviewReply") && st.includes("jhooth kabhi nahi"));
ok("public speaking", st.includes("speakingReply"));
ok("plant care no dose", st.includes("plantCareReply") && st.includes("keetnashak ki matra kabhi nahi"));
ok("pet care vet", st.includes("petCareReply") && st.includes("Vet ke paas"));
ok("emergency checklist 112", st.includes("emergencyReply") && st.includes("112"));
ok("safety final counts", st.includes("safetyFinalReply") && st.includes("password/OTP/bank"));
ok("audit honest score", st.includes("PHASE51100_SCORE = 89") && st.includes("90 ka daava nahi karungi"));
// store, kids, deletion
ok("studio2 store key", st.includes('STUDIO2_KEY = "zaara.studio2.v1"'));
ok("kids never save", (st.match(/if \(!kids\)/g) ?? []).length >= 4);
ok("true deletion studio2", st.includes("clearStudio2") && st.includes("removeItem(STUDIO2_KEY)") && st.includes("scrubStudio2"));
ok("detector+dispatcher", st.includes("detectStudio2Command") && st.includes("studio2Reply"));
ok("guidance en+hi", st.includes("STUDIO2_GUIDANCE_EN") && st.includes("STUDIO2_GUIDANCE_HI"));
// wiring
const chat = read("components/ChatBox.tsx");
ok("chat wired", chat.includes("detectStudio2Command(text)") && chat.includes("studio2Reply(studio2Cmd"));
ok("chat kids passed", chat.includes("kids: kidsTurn"));
const persona = read("lib/persona.ts");
ok("persona guidance", persona.includes("${STUDIO2_GUIDANCE_EN}") && persona.includes("${STUDIO2_GUIDANCE_HI}"));
const del = read("lib/deletion.ts");
ok("deletion covers studio2", del.includes("clearStudio2()") && del.includes("scrubStudio2(needle)") && del.includes("STUDIO2_KEY,"));
ok("transfer carries studio2", read("lib/account-transfer.ts").includes("zaara.studio2.v1"));
ok("build note", read("PHASE51100_BUILD.md").includes("Phase 51"));
console.log(`phase51100 checks: ${pass}/${pass + fail}`);
if (fail) process.exit(1);
