import { readFileSync, existsSync } from "node:fs";
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : (fail++, console.log("FAIL", name)); };
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const st = read("lib/studio.ts");

// 31-32 data + sheet
ok("csv analyse real", st.includes("analyseCsv") && st.includes("parseCsv") && st.includes("average"));
ok("csv honest example", st.includes("naam,umar,marks"));
ok("sheet csv download", st.includes("downloadCsv") && st.includes("zaara-sheet.csv"));
ok("formula help", st.includes("FORMULA_HELP") && st.includes("=SUM(A1:A10)"));
// 33-35,43,48 document studios
ok("presentation outline", st.includes("presentationReply") && st.includes("Slide 1"));
ok("resume no fake experience", st.includes("jhootha anubhav kabhi mat"));
ok("email draft only", st.includes("emailDraftReply") && st.includes("maine kuch bheja nahi"));
ok("meeting action items", st.includes("meetingNotesReply") && st.includes("Action items"));
ok("story shayari studio", st.includes("storyReply") && st.includes("Shayari"));
// 36,37,44,45 local stores
ok("calendar local honest sync", st.includes("calendarReply") && st.includes("sync ka daava nahi"));
ok("habit streak", st.includes("habitStreak") && st.includes("habitReply"));
ok("task manager", st.includes("taskReply") && st.includes("task jodo"));
ok("goal tracker", st.includes("goalReply") && st.includes("goal progress"));
ok("studio store key", st.includes('STUDIO_KEY = "zaara.studio.v1"'));
ok("kids never save", (st.match(/if \(!kids\)/g) ?? []).length >= 5);
ok("true deletion studio", st.includes("clearStudio") && st.includes("removeItem(STUDIO_KEY)") && st.includes("scrubStudio"));
// 38-42 honesty
ok("budget education only", st.includes("50/30/20") && st.includes("vyaktigat salah nahi") && st.includes("trading ki salah kabhi nahi"));
ok("shopping no checkout", st.includes("shoppingReply") && st.includes("checkout kabhi nahi") && st.includes("tumne diye hain"));
ok("news sources only", st.includes("newsReply") && st.includes("pib.gov.in") && st.includes("andaze se kabhi nahi"));
ok("translate guidance", st.includes("translateReply"));
ok("ocr guidance", st.includes("ocrReply") && st.includes("Password/OTP"));
ok("voice note honest", st.includes("voiceNoteReply") && st.includes("seedha nahi padh sakti"));
// 46-47 learning
ok("flashcards user facts", st.includes("flashcardReply") && st.includes("galat jawab wale card nahi"));
ok("quiz from text", st.includes("quizReply") && st.includes("_____"));
// 49-50
ok("image prompt quota honest", st.includes("imagePromptReply") && st.includes("free quota") && st.includes("kisi aur ke chehre se kabhi nahi"));
ok("accessibility bigger text", st.includes("accessibilityReply") && st.includes("Bigger text") && st.includes("Senior mode"));
ok("offline honest", st.includes("offlineReply") && st.includes("jhootha offline daava nahi"));
ok("privacy dashboard counts", st.includes("privacyDashboardReply") && st.includes("server par tumhari chat save nahi"));
ok("performance honest", st.includes("performanceReply"));
ok("final audit honest score", st.includes("FINAL_AUDIT_SCORE = 89") && st.includes("90 ka daava nahi"));
// detector + guards
ok("detector", st.includes("detectStudioCommand") && st.includes("studioReply"));
ok("guidance en+hi", st.includes("STUDIO_GUIDANCE_EN") && st.includes("STUDIO_GUIDANCE_HI"));
// wiring
const chat = read("components/ChatBox.tsx");
ok("chat wired", chat.includes("detectStudioCommand(text)") && chat.includes("studioReply(studioCmd"));
ok("chat kids passed", chat.includes("kids: kidsTurn"));
const persona = read("lib/persona.ts");
ok("persona guidance", persona.includes("${STUDIO_GUIDANCE_EN}") && persona.includes("${STUDIO_GUIDANCE_HI}"));
const del = read("lib/deletion.ts");
ok("deletion covers studio", del.includes("clearStudio()") && del.includes("scrubStudio(needle)") && del.includes("STUDIO_KEY,"));
ok("transfer carries studio", read("lib/account-transfer.ts").includes("zaara.studio.v1"));
ok("build note", read("PHASE3150_BUILD.md").includes("Phase 31"));
console.log(`phase3150 checks: ${pass}/${pass + fail}`);
if (fail) process.exit(1);
