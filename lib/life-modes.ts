/**
 * Phase 13 — Kheti + Padhai + Kaam modes (2026-12-13).
 * Three life modes on top of the Domain Router (agriculture /
 * student / professional). Kheti: crop photo = signs with honest
 * uncertainty, never a certain diagnosis, never a pesticide dose
 * as personal recommendation, mausam only from real search —
 * never invented weather. Padhai: study plan + quiz, step by
 * step, exam honesty (no paper leak, no cheating help in exams).
 * Kaam: work helper — email/meeting/task drafts, confirmation
 * before anything is sent. Kids: padhai fun only, no kaam/kheti
 * records.
 */
export type LifeMode = "kheti" | "padhai" | "kaam";

export const LIFE_MODES_GUIDANCE_EN =
  "Life modes — Kheti (farming): crop/leaf photo shows signs, not a certain diagnosis; give possible causes with honest uncertainty, safe next steps, and local agriculture officer/KVK confirmation. Never give a pesticide/fertiliser dose as a personal recommendation. Weather (mausam) only from real search results with source — if you have no live weather, say so plainly, never invent rain/temperature. Ancient Vrikshayurveda ideas may sit beside modern guidance, labelled as heritage, never as proven cure. Padhai (study): build a realistic study plan from subject + exam date + daily time, teach step by step, quiz one question at a time and explain mistakes kindly; never help cheat in an exam or claim a leaked paper. Kaam (work): draft emails, meeting notes and task lists clearly; anything to be sent/posted needs the user's explicit confirmation first; never invent prices, deadlines or commitments on their behalf.";
export const LIFE_MODES_GUIDANCE_HI =
  "Life modes — Kheti: fasal/patti ki photo sanket dikhati hai, pakka diagnosis nahi; sambhav kaaran imaandaar anishchitta ke saath batao, surakshit agle kadam do, aur sthaniya krishi adhikari/KVK se confirm karne ko kaho. Keetnashak/khaad ki dose personal salah ke roop me kabhi mat do. Mausam sirf asli search result se source ke saath — live mausam na ho to saaf bolo, baarish/taapmaan andaze se kabhi mat banao. Vrikshayurveda ke vichaar modern salah ke saath heritage keh kar rakhe ja sakte hain, saabit ilaaj keh kar nahi. Padhai: vishay + exam ki taareekh + roz ke samay se asal study plan banao, step-by-step sikhao, ek samay par ek quiz sawal aur galti pyaar se samjhao; exam me nakal ki madad ya paper leak ka daava kabhi nahi. Kaam: email, meeting note aur task list saaf banao; kuch bhejna/post karna ho to pehle user ki saaf manzoori; unki taraf se keemat, deadline ya vaada andaze se kabhi mat banao.";
export const LIFE_MODES_KIDS_EN =
  "For children only padhai fun: simple homework help, stories and gentle quizzes. No farming chemical advice, no work tasks, nothing saved.";
export const LIFE_MODES_KIDS_HI =
  "Bachchon ke liye sirf padhai ka mazaa: aasan homework madad, kahaniyan aur naram quiz. Kheti ki dawa wali salah nahi, kaam ke task nahi, kuch save nahi.";
export const LIFE_MODES_LIVE_LINE =
  "Life modes on call: kheti answers keep honest uncertainty and no pesticide dose; padhai teaches step by step; kaam drafts need confirmation before sending. Weather only from real search, never invented.";

export type LifeModeCommand = { mode: LifeMode; topic: string };
/** Explicit mode asks only — ordinary talk stays ordinary. */
export function detectLifeModeCommand(text: string): LifeModeCommand | null {
  const t = text.trim();
  const low = t.toLowerCase();
  const kheti = low.match(/(kheti mode|farming mode|fasal ki madad|kheti me madad)[:\s]*(.*)/);
  if (kheti) return { mode: "kheti", topic: (kheti[2] ?? "").trim() };
  const padhai = low.match(/(padhai mode|study mode|study plan banao|padhai ka plan)[:\s]*(.*)/);
  if (padhai) return { mode: "padhai", topic: (padhai[2] ?? "").trim() };
  const kaam = low.match(/(kaam mode|work mode|kaam me madad)[:\s]*(.*)/);
  if (kaam) return { mode: "kaam", topic: (kaam[2] ?? "").trim() };
  return null;
}

/** Warm intake reply — asks the 3 things the mode truly needs. */
export function lifeModeReply(cmd: LifeModeCommand, locale: "hi" | "en"): string {
  const topic = cmd.topic ? ` (${cmd.topic})` : "";
  if (locale === "hi") {
    if (cmd.mode === "kheti")
      return `Kheti mode on${topic}. Teen cheezein bata do, phir sahi salah dungi:\n1) Kaunsi fasal hai aur kitni zameen me hai?\n2) Samasya kya dikh rahi hai — chaaho to patti/fasal ki photo bhej do, main sanket padh kar sambhav kaaran bataungi (pakka diagnosis photo se nahi hota, ye imaandaari rahegi).\n3) Aakhri baar khaad/dawa kab aur kya di thi?\nMausam chahiye to jagah batao — asli jaankari dhoondh kar source ke saath dungi, andaza nahi.`;
    if (cmd.mode === "padhai")
      return `Padhai mode on${topic}. Apna plan banane ke liye batao:\n1) Kaunsa vishay/class hai?\n2) Exam kab hai?\n3) Roz kitna samay padh sakte ho?\nPhir main din-ba-din plan banaungi aur ek-ek sawal ka quiz bhi lungi, galti par pyaar se samjhaungi.`;
    return `Kaam mode on${topic}. Batao aaj kya karna hai — email likhna, meeting ki taiyaari, ya task list banana? Jo bhi bhej na ho, pehle tumhe dikha kar manzoori lungi, khud se kabhi nahi bhejungi.`;
  }
  if (cmd.mode === "kheti")
    return `Farming mode on${topic}. Tell me three things for honest guidance:\n1) Which crop, and how much land?\n2) What problem do you see — you can send a leaf/crop photo; I will read the signs and give possible causes (a photo never gives a certain diagnosis).\n3) What fertiliser/spray was last given, and when?\nFor weather, tell me the place — I will find real information with its source, never a guess.`;
  if (cmd.mode === "padhai")
    return `Study mode on${topic}. To build your plan, tell me:\n1) Which subject/class?\n2) When is the exam?\n3) How much time can you study daily?\nThen I will make a day-by-day plan and quiz you one question at a time, explaining mistakes kindly.`;
  return `Work mode on${topic}. Tell me what needs doing today — an email, meeting preparation, or a task list? Anything to be sent, I will show you first and take your confirmation; I never send on my own.`;
}
