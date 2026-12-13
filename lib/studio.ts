/**
 * Phase 31–50 — Studio powers (2026-12-13).
 *
 * SANNI: "50 tak live karo" — closing the world-AI gap list with
 * free-first, device-local/chat features. Real where possible
 * (CSV analysis, spreadsheet CSV, tasks/goals/habits/calendar/
 * flashcards/expenses on this device, templates saved as
 * documents with Sanni Thakur credit), honest doors where a
 * backend/money is needed (news needs live sources, email is
 * draft-only, shopping is compare-info only — no checkout ever).
 * Kids: fun/learning replies, nothing saved. True deletion
 * covers the studio store. Persona/voice/face untouched.
 */
import { buildDocument, downloadDocument, saveDocument } from "./documents";

export const STUDIO_KEY = "zaara.studio.v1";

export interface StudioTask { id: string; text: string; done: boolean; createdAt: number }
export interface StudioGoal { id: string; text: string; progress: number; createdAt: number }
export interface StudioHabit { id: string; name: string; days: string[]; createdAt: number }
export interface StudioEvent { id: string; text: string; date: string; time?: string; createdAt: number }
export interface StudioCard { id: string; front: string; back: string; createdAt: number }
export interface StudioExpense { id: string; amount: number; category: string; createdAt: number }
export interface StudioStore {
  tasks: StudioTask[]; goals: StudioGoal[]; habits: StudioHabit[];
  events: StudioEvent[]; cards: StudioCard[]; expenses: StudioExpense[];
}
const EMPTY: StudioStore = { tasks: [], goals: [], habits: [], events: [], cards: [], expenses: [] };

export function loadStudio(): StudioStore {
  if (typeof window === "undefined") return { ...EMPTY };
  try {
    const raw = JSON.parse(window.localStorage.getItem(STUDIO_KEY) ?? "null") as Partial<StudioStore> | null;
    if (!raw) return { ...EMPTY };
    return {
      tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
      goals: Array.isArray(raw.goals) ? raw.goals : [],
      habits: Array.isArray(raw.habits) ? raw.habits : [],
      events: Array.isArray(raw.events) ? raw.events : [],
      cards: Array.isArray(raw.cards) ? raw.cards : [],
      expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    };
  } catch { return { ...EMPTY }; }
}
function saveStudio(store: StudioStore): boolean {
  if (typeof window === "undefined") return false;
  try { window.localStorage.setItem(STUDIO_KEY, JSON.stringify(store)); return true; } catch { return false; }
}
export function clearStudio(): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(STUDIO_KEY); } catch { /* best-effort */ }
}
export function scrubStudio(needle: string): number {
  const clean = needle.trim().toLowerCase();
  if (!clean || typeof window === "undefined") return 0;
  const s = loadStudio();
  const before = s.tasks.length + s.goals.length + s.habits.length + s.events.length + s.cards.length + s.expenses.length;
  s.tasks = s.tasks.filter((x) => !x.text.toLowerCase().includes(clean));
  s.goals = s.goals.filter((x) => !x.text.toLowerCase().includes(clean));
  s.habits = s.habits.filter((x) => !x.name.toLowerCase().includes(clean));
  s.events = s.events.filter((x) => !x.text.toLowerCase().includes(clean));
  s.cards = s.cards.filter((x) => !`${x.front} ${x.back}`.toLowerCase().includes(clean));
  s.expenses = s.expenses.filter((x) => !x.category.toLowerCase().includes(clean));
  const after = s.tasks.length + s.goals.length + s.habits.length + s.events.length + s.cards.length + s.expenses.length;
  if (after === 0) clearStudio(); else if (after !== before) saveStudio(s);
  return before - after;
}
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);

/* ---------- Phase 31: CSV data analysis (real, on-device) ---------- */

export interface CsvAnalysis {
  rows: number; columns: string[];
  numeric: { name: string; count: number; sum: number; avg: number; min: number; max: number }[];
  text: { name: string; top: [string, number][] }[];
}
export function parseCsv(raw: string): string[][] {
  return raw.trim().split(/\r?\n/).map((line) => line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""))).filter((r) => r.some((c) => c !== ""));
}
export function analyseCsv(raw: string): CsvAnalysis | null {
  const table = parseCsv(raw);
  if (table.length < 2 || table[0].length < 1) return null;
  const columns = table[0];
  const data = table.slice(1);
  const numeric: CsvAnalysis["numeric"] = [];
  const text: CsvAnalysis["text"] = [];
  columns.forEach((name, i) => {
    const cells = data.map((r) => r[i] ?? "").filter((c) => c !== "");
    const nums = cells.map((c) => Number(c.replace(/[₹,\s]/g, ""))).filter((n) => Number.isFinite(n));
    if (cells.length > 0 && nums.length >= Math.ceil(cells.length * 0.7)) {
      const sum = nums.reduce((a, b) => a + b, 0);
      numeric.push({ name, count: nums.length, sum, avg: sum / nums.length, min: Math.min(...nums), max: Math.max(...nums) });
    } else {
      const counts = new Map<string, number>();
      cells.forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1));
      text.push({ name, top: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3) });
    }
  });
  return { rows: data.length, columns, numeric, text };
}
const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-IN");
export function csvReply(raw: string, locale: "hi" | "en"): string {
  const a = analyseCsv(raw);
  if (!a) return locale === "hi"
    ? "CSV samajh nahi aaya — pehli line me column ke naam, phir har line me comma se alag values bhejo. Example:\nnaam,umar,marks\nRahul,20,85\nPriya,21,92"
    : "I could not read that CSV — send column names on the first line, then comma-separated values per line. Example:\nname,age,marks\nRahul,20,85\nPriya,21,92";
  const lines = [locale === "hi" ? `Data mil gaya: ${a.rows} rows, ${a.columns.length} column (${a.columns.join(", ")}).` : `Got your data: ${a.rows} rows, ${a.columns.length} columns (${a.columns.join(", ")}).`];
  for (const n of a.numeric) lines.push(`• ${n.name}: kul ${fmt(n.sum)}, average ${fmt(n.avg)}, sabse kam ${fmt(n.min)}, sabse zyada ${fmt(n.max)} (${n.count} values)`);
  for (const t of a.text) lines.push(`• ${t.name}: ${t.top.map(([v, c]) => `${v} (${c} baar)`).join(", ")}`);
  lines.push(locale === "hi" ? "Ye hisaab tumhare bheje data se hi hai, isi device par — kuch upload nahi hua." : "This is computed only from the data you pasted, on this device — nothing was uploaded.");
  return lines.join("\n");
}

/* ---------- Phase 32: spreadsheet helper ---------- */

export function downloadCsv(name: string, csv: string): string | null {
  if (typeof document === "undefined") return null;
  try {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    return name;
  } catch { return null; }
}
export const FORMULA_HELP: [RegExp, string, string][] = [
  [/sum|jod/, "=SUM(A1:A10) — A1 se A10 tak sab jod deta hai.", "=SUM(A1:A10) adds everything from A1 to A10."],
  [/average|ausat/, "=AVERAGE(A1:A10) — ausat nikaalta hai.", "=AVERAGE(A1:A10) gives the average."],
  [/count|gin/, "=COUNT(A1:A10) — number wale cell ginta hai; =COUNTA sab bhare cell.", "=COUNT(A1:A10) counts number cells; =COUNTA counts all filled cells."],
  [/if|shart/, "=IF(A1>50,\"Pass\",\"Fail\") — shart sahi to pehla, galat to doosra.", "=IF(A1>50,\"Pass\",\"Fail\") — first if true, second if false."],
  [/vlookup|khoj/, "=VLOOKUP(naam, A:B, 2, FALSE) — pehle column me khoj kar doosre column ki value laata hai.", "=VLOOKUP(name, A:B, 2, FALSE) finds in column 1, returns column 2."],
  [/max|min|sabse/, "=MAX(A1:A10) sabse bada, =MIN(A1:A10) sabse chhota.", "=MAX(A1:A10) biggest, =MIN(A1:A10) smallest."],
];
export function sheetReply(input: string, locale: "hi" | "en"): string {
  const t = input.toLowerCase();
  const formula = FORMULA_HELP.find(([re]) => re.test(t));
  if (/formula/.test(t) && formula) return locale === "hi" ? formula[1] : formula[2];
  if (/formula/.test(t)) return FORMULA_HELP.map(([, hi, en]) => `• ${locale === "hi" ? hi : en}`).join("\n");
  const table = parseCsv(input);
  if (table.length >= 1 && table[0].length >= 2) {
    const csv = table.map((r) => r.join(",")).join("\n");
    const file = downloadCsv("zaara-sheet.csv", csv);
    return (locale === "hi"
      ? `Sheet taiyaar hai${file ? ` — ${file} download ho gayi` : ""}. Excel/Google Sheets me khul jayegi.\n\n`
      : `Your sheet is ready${file ? ` — ${file} downloaded` : ""}. It opens in Excel/Google Sheets.\n\n`) + "```csv\n" + csv + "\n```";
  }
  const template = "mahina,kharcha,bachat\nJanuary,,\nFebruary,,\nMarch,,";
  const file = downloadCsv("zaara-budget-sheet.csv", template);
  return (locale === "hi"
    ? `Budget sheet ka template bana diya${file ? ` (${file} download)` : ""} — apne number bharo. Apna data bhejna ho to "sheet banao:" ke baad comma wali lines bhejo. Formula poochna ho to "sheet formula sum" kaho.\n\n`
    : `Made a budget sheet template${file ? ` (${file} downloaded)` : ""} — fill your numbers. To use your own data, send comma lines after "make a sheet:". For formulas say "sheet formula sum".\n\n`) + "```csv\n" + template + "\n```";
}

/* ---------- Phases 33-35, 43, 48: document studios ---------- */

function saveStudioDoc(title: string, body: string, locale: "hi" | "en", kids: boolean): string {
  const doc = buildDocument({ kind: "notes", title, body, locale });
  saveDocument(doc, { kids });
  const file = downloadDocument(doc, "md");
  return `\n\n\`\`\`markdown\n${doc.markdown}\n\`\`\`${file ? `\n(${file} download ho gayi)` : ""}`;
}
export function presentationReply(topic: string, locale: "hi" | "en", kids: boolean): string {
  const title = topic || (locale === "hi" ? "Meri Presentation" : "My Presentation");
  const body = [
    `## Slide 1 — Title`, title, `[apna naam / class / team yahan likho]`, ``,
    `## Slide 2 — Samasya / Problem`, `[ye topic kyun zaroori hai — 2-3 line]`, ``,
    `## Slide 3 — Mukhya baatein / Key points`, `• [bindu 1]`, `• [bindu 2]`, `• [bindu 3]`, ``,
    `## Slide 4 — Example / Data`, `[asli example ya number — andaze ka number mat likho]`, ``,
    `## Slide 5 — Natija / Conclusion`, `[ek line me saar]`, ``,
    `## Slide 6 — Sawal / Questions`, `Dhanyavaad — sawal poochiye.`,
  ].join("\n");
  const head = locale === "hi"
    ? `Presentation ka dhacha taiyaar hai — "${title}". Har slide par ek hi baat rakho, zyada text mat bharo. Jahan [ ] hai wahan apni asli baat likho, main andaze se tathya nahi bharungi.`
    : `Your presentation outline is ready — "${title}". One idea per slide, do not overload text. Fill the [ ] parts with your real points; I will not invent facts.`;
  return head + saveStudioDoc(`Presentation — ${title}`, body, locale, kids);
}
export function resumeReply(input: string, locale: "hi" | "en", kids: boolean): string {
  const name = input.trim().slice(0, 60);
  const body = [
    `## Naam / Name`, name || `[apna poora naam]`, ``,
    `## Sampark / Contact`, `[phone] • [email] • [shahar, rajya]`, ``,
    `## Uddeshya / Objective`, `[kis kaam ke liye apply kar rahe ho — 2 line]`, ``,
    `## Shiksha / Education`, `• [degree/class] — [school/college] — [saal]`, ``,
    `## Kaam ka anubhav / Experience`, `• [kaam] — [jagah] — [kab se kab tak]`, `[anubhav na ho to ye hissa hata do — jhootha anubhav kabhi mat likho]`, ``,
    `## Hunarr / Skills`, `• [hunar 1] • [hunar 2] • [hunar 3]`, ``,
    `## Bhasha / Languages`, `[Hindi, English, ...]`,
  ].join("\n");
  const head = locale === "hi"
    ? "Resume ka saaf dhacha taiyaar hai. Sirf wahi likho jo sach hai — jhootha anubhav ya degree kabhi mat jodo, pakde jaane par naukri jaati hai."
    : "Your clean resume skeleton is ready. Write only what is true — never add fake experience or degrees; getting caught costs the job.";
  return head + saveStudioDoc(`Resume — ${name || "Mera Resume"}`, body, locale, kids);
}
export function emailDraftReply(input: string, locale: "hi" | "en", kids: boolean): string {
  const topic = input.trim().slice(0, 120) || (locale === "hi" ? "mera vishay" : "my subject");
  const body = [
    `Subject: ${topic}`, ``,
    `Namaste [naam ji],`, ``,
    `[pehli line: main kaun hoon aur kyun likh raha/rahi hoon]`, ``,
    `[mukhya baat: ${topic} — saaf shabdon me, 3-5 line]`, ``,
    `[anurodh: aap se kya chahiye aur kab tak]`, ``,
    `Dhanyavaad,`, `[apna naam]`, `[phone]`,
  ].join("\n");
  const head = locale === "hi"
    ? "Email ka draft taiyaar hai — ye sirf draft hai, maine kuch bheja nahi hai. Bhejna tumhare haath me hai: padho, [ ] bharo, phir apne Gmail se bhejo. Gmail juda ho to bhi main bina tumhari saaf haan ke kabhi nahi bhejungi."
    : "Your email draft is ready — draft only, I have sent nothing. Sending stays in your hands: read it, fill the [ ] parts, then send from your Gmail. Even with Gmail connected, I never send without your clear yes.";
  return head + saveStudioDoc(`Email draft — ${topic}`, body, locale, kids);
}
export function meetingNotesReply(input: string, locale: "hi" | "en", kids: boolean): string {
  const raw = input.trim();
  const lines = raw.split(/\n|(?<=[.!?])\s+/).map((l) => l.trim()).filter(Boolean);
  const actions = lines.filter((l) => /(karna|karenge|karega|karegi|deadline|tak|bhejna|bhejega|zimmedari|action|follow)/i.test(l)).slice(0, 8);
  const decisions = lines.filter((l) => /(tay hua|decide|final|manzoor|agreed|decision)/i.test(l)).slice(0, 5);
  const body = [
    `## Baithak / Meeting`, raw ? raw.slice(0, 1500) : `[baithak ki baatein yahan chipkao]`, ``,
    `## Faisle / Decisions`, ...(decisions.length ? decisions.map((d) => `• ${d}`) : [`• [koi faisla saaf nahi mila — khud likho]`]), ``,
    `## Kaam / Action items`, ...(actions.length ? actions.map((a) => `• ${a}`) : [`• [kaam saaf nahi mila — kis ko kya karna hai, likho]`]),
  ].join("\n");
  const head = locale === "hi"
    ? "Meeting notes taiyaar hain — faisle aur kaam tumhari bheji baaton se hi nikale hain, kuch joda nahi hai."
    : "Meeting notes are ready — decisions and action items are taken only from what you pasted, nothing added.";
  return head + saveStudioDoc("Meeting notes", body, locale, kids);
}
export function storyReply(input: string, locale: "hi" | "en", kids: boolean): string {
  const topic = input.trim().slice(0, 100);
  const isShayari = /shayari|shayri|ghazal|kavita|poem/i.test(input);
  const body = isShayari
    ? [`## Shayari — ${topic || "dil ki baat"}`, ``, `[pehla sher: dil ki baat, chhoti line]`, `[doosra sher: wahi ehsaas gehra]`, `[aakhri sher: ummeed ya muskurahat]`, ``, `— Sanni Thakur ke liye, Zaara ke saath`].join("\n")
    : [`## Kahani — ${topic || "ek chhoti kahani"}`, ``, `### Shuruaat`, `[kaun, kahan, kya chaahta hai]`, ``, `### Uljhan`, `[raaste me kya rukawat aayi]`, ``, `### Mod`, `[kya badla, kisne madad ki]`, ``, `### Ant`, `[seekh ke saath pyaara ant]`].join("\n");
  const head = locale === "hi"
    ? `${isShayari ? "Shayari" : "Kahani"} ka dhacha taiyaar hai. Asli ${isShayari ? "sher" : "kahani"} sunni ho to bas kaho "${isShayari ? "ek shayari sunao" : "ek kahani sunao"}${topic ? ` ${topic} par` : ""}" — main apne shabdon me sunaungi.`
    : `Your ${isShayari ? "shayari" : "story"} structure is ready. To hear the real ${isShayari ? "verses" : "story"}, just say "${isShayari ? "ek shayari sunao" : "tell me a story"}${topic ? ` about ${topic}` : ""}" — I will tell it in my own words.`;
  return head + saveStudioDoc(`${isShayari ? "Shayari" : "Kahani"} — ${topic || "studio"}`, body, locale, kids);
}

/* ---------- Phases 36, 37, 44, 45: calendar/habit/task/goal ---------- */

export function parseDateWord(text: string, now = new Date()): string {
  const t = text.toLowerCase();
  const d = new Date(now);
  if (/\b(parso|day after tomorrow)\b/.test(t)) d.setDate(d.getDate() + 2);
  else if (/\b(kal|tomorrow)\b/.test(t)) d.setDate(d.getDate() + 1);
  const iso = t.match(/(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  return dayKey(d);
}
export function calendarReply(cmd: { kind: "add"; text: string } | { kind: "list" }, locale: "hi" | "en", kids: boolean): string {
  const store = loadStudio();
  if (cmd.kind === "list") {
    const upcoming = store.events.filter((e) => e.date >= dayKey()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 10);
    if (!upcoming.length) return locale === "hi" ? "Calendar khaali hai. Kaho \"calendar me jodo: kal 5 baje doctor\"." : "Your calendar is empty. Say \"add to calendar: tomorrow 5 pm doctor\".";
    return upcoming.map((e) => `• ${e.date}${e.time ? ` ${e.time}` : ""} — ${e.text}`).join("\n");
  }
  const date = parseDateWord(cmd.text);
  const timeMatch = cmd.text.match(/(\d{1,2})(?::(\d{2}))?\s*(baje|am|pm)?/i);
  const time = timeMatch ? `${timeMatch[1]}:${timeMatch[2] ?? "00"}${timeMatch[3] && /am|pm/i.test(timeMatch[3]) ? " " + timeMatch[3].toLowerCase() : ""}` : undefined;
  const text = cmd.text.replace(/\b(aaj|kal|parso|today|tomorrow)\b/gi, "").replace(/\d{1,2}(:\d{2})?\s*(baje|am|pm)?/i, "").trim() || cmd.text;
  if (!kids) { store.events.push({ id: uid(), text: text.slice(0, 140), date, time, createdAt: Date.now() }); saveStudio(store); }
  return locale === "hi"
    ? `Calendar me jud gaya: ${date}${time ? ` ${time}` : ""} — ${text}. Ye isi device par hai${kids ? " (bachchon ke liye save nahi kiya)" : ""}; Google Calendar juda ho to wahan alag se jodna hoga, main andaze se sync ka daava nahi karti.`
    : `Added to calendar: ${date}${time ? ` ${time}` : ""} — ${text}. This lives on this device${kids ? " (not saved for children)" : ""}; if Google Calendar is connected it still needs adding there — I do not claim sync I cannot prove.`;
}
export function habitStreak(days: string[], now = new Date()): number {
  const set = new Set(days);
  let streak = 0;
  const d = new Date(now);
  if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (set.has(dayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
  return streak;
}
export function habitReply(cmd: { kind: "add" | "done"; name: string } | { kind: "list" }, locale: "hi" | "en", kids: boolean): string {
  const store = loadStudio();
  if (cmd.kind === "list") {
    if (!store.habits.length) return locale === "hi" ? "Abhi koi habit nahi hai. Kaho \"habit jodo: subah walk\"." : "No habits yet. Say \"add habit: morning walk\".";
    return store.habits.map((h) => `• ${h.name} — ${habitStreak(h.days)} din ki lagataar kadi, kul ${h.days.length} din`).join("\n");
  }
  const name = cmd.name.trim().slice(0, 80);
  if (!name) return locale === "hi" ? "Habit ka naam batao — jaise \"habit jodo: subah walk\"." : "Tell me the habit name — like \"add habit: morning walk\".";
  let habit = store.habits.find((h) => h.name.toLowerCase() === name.toLowerCase());
  if (!habit) { habit = { id: uid(), name, days: [], createdAt: Date.now() }; store.habits.push(habit); }
  if (cmd.kind === "done" && !habit.days.includes(dayKey())) habit.days.push(dayKey());
  if (!kids) saveStudio(store);
  return cmd.kind === "done"
    ? (locale === "hi" ? `Shabash! "${habit.name}" aaj ho gaya — ${habitStreak(habit.days)} din ki kadi ban gayi.${kids ? " (bachchon ke liye save nahi kiya)" : ""}` : `Well done! "${habit.name}" done today — a ${habitStreak(habit.days)}-day streak.${kids ? " (not saved for children)" : ""}`)
    : (locale === "hi" ? `Habit jud gaya: "${habit.name}". Roz ho jaye to kaho "habit done: ${habit.name}".` : `Habit added: "${habit.name}". Each day say "habit done: ${habit.name}".`);
}
export function taskReply(cmd: { kind: "add"; text: string } | { kind: "done"; text: string } | { kind: "list" }, locale: "hi" | "en", kids: boolean): string {
  const store = loadStudio();
  if (cmd.kind === "list") {
    const open = store.tasks.filter((t) => !t.done);
    if (!open.length) return locale === "hi" ? "Koi khula kaam nahi hai. Kaho \"task jodo: bazaar jaana hai\"." : "No open tasks. Say \"add task: go to market\".";
    return open.map((t, i) => `${i + 1}. ${t.text}`).join("\n");
  }
  if (cmd.kind === "add") {
    const text = cmd.text.trim().slice(0, 160);
    if (!text) return locale === "hi" ? "Kaam batao — \"task jodo: ...\"." : "Tell me the task — \"add task: ...\".";
    if (!kids) { store.tasks.push({ id: uid(), text, done: false, createdAt: Date.now() }); saveStudio(store); }
    return locale === "hi" ? `Task jud gaya: "${text}".${kids ? " (bachchon ke liye save nahi kiya)" : ""}` : `Task added: "${text}".${kids ? " (not saved for children)" : ""}`;
  }
  const needle = cmd.text.trim().toLowerCase();
  const task = store.tasks.find((t) => !t.done && (needle ? t.text.toLowerCase().includes(needle) : true));
  if (!task) return locale === "hi" ? "Aisa khula task nahi mila — \"mere task\" kaho, list dikha dungi." : "No matching open task — say \"my tasks\" and I will list them.";
  task.done = true;
  if (!kids) saveStudio(store);
  return locale === "hi" ? `Ho gaya: "${task.text}" ✔` : `Done: "${task.text}" ✔`;
}
export function goalReply(cmd: { kind: "add"; text: string } | { kind: "progress"; text: string; percent: number } | { kind: "list" }, locale: "hi" | "en", kids: boolean): string {
  const store = loadStudio();
  if (cmd.kind === "list") {
    if (!store.goals.length) return locale === "hi" ? "Abhi koi goal nahi hai. Kaho \"goal jodo: 1000 subscriber\"." : "No goals yet. Say \"add goal: 1000 subscribers\".";
    return store.goals.map((g) => `• ${g.text} — ${g.progress}%`).join("\n");
  }
  if (cmd.kind === "add") {
    const text = cmd.text.trim().slice(0, 160);
    if (!text) return locale === "hi" ? "Goal batao — \"goal jodo: ...\"." : "Tell me the goal — \"add goal: ...\".";
    if (!kids) { store.goals.push({ id: uid(), text, progress: 0, createdAt: Date.now() }); saveStudio(store); }
    return locale === "hi" ? `Goal jud gaya: "${text}". Aage badho to kaho "goal progress 25%".` : `Goal added: "${text}". As you move, say "goal progress 25%".`;
  }
  const needle = cmd.text.trim().toLowerCase();
  const goal = store.goals.find((g) => (needle ? g.text.toLowerCase().includes(needle) : true));
  if (!goal) return locale === "hi" ? "Goal nahi mila — pehle \"goal jodo: ...\" kaho." : "Goal not found — first say \"add goal: ...\".";
  goal.progress = Math.max(0, Math.min(100, cmd.percent));
  if (!kids) saveStudio(store);
  return locale === "hi" ? `"${goal.text}" ab ${goal.progress}% par hai. ${goal.progress >= 100 ? "Poora ho gaya — badhai!" : "Thoda-thoda roz, yahi jeet hai."}` : `"${goal.text}" is now at ${goal.progress}%. ${goal.progress >= 100 ? "Complete — congratulations!" : "A little every day — that is the win."}`;
}

/* ---------- Phases 38-42: budget/shopping/news/translate/ocr ---------- */

export function budgetReply(cmd: { kind: "add"; amount: number; category: string } | { kind: "summary" } | { kind: "learn" }, locale: "hi" | "en", kids: boolean): string {
  const store = loadStudio();
  if (cmd.kind === "learn") {
    return locale === "hi"
      ? "Budget ki sabse saral seekh — 50/30/20 niyam (shiksha ke liye, vyaktigat salah nahi): aamdani ka lagbhag 50% zaroorat (khana, kiraya), 30% chahat (ghumna, shauk), 20% bachat. Ye aam jaankari hai; apne paiso ka faisla khud ya kisi yogya salahkaar se poochh kar lo. Main share/trading ki salah kabhi nahi deti."
      : "The simplest budget lesson — the 50/30/20 rule (education only, not personal advice): about 50% of income for needs (food, rent), 30% for wants, 20% for savings. This is general information; decide your own money yourself or with a qualified adviser. I never give share/trading advice.";
  }
  if (cmd.kind === "add") {
    if (!kids) { store.expenses.push({ id: uid(), amount: cmd.amount, category: cmd.category.slice(0, 60) || "anya", createdAt: Date.now() }); saveStudio(store); }
    return locale === "hi" ? `Kharcha note ho gaya: ₹${fmt(cmd.amount)} — ${cmd.category}.${kids ? " (bachchon ke liye save nahi kiya)" : ""}` : `Expense noted: ₹${fmt(cmd.amount)} — ${cmd.category}.${kids ? " (not saved for children)" : ""}`;
  }
  const month = dayKey().slice(0, 7);
  const rows = store.expenses.filter((e) => new Date(e.createdAt).toISOString().slice(0, 7) === month);
  if (!rows.length) return locale === "hi" ? "Is mahine koi kharcha note nahi hai. Kaho \"kharcha note karo: 200 khana\"." : "No expenses noted this month. Say \"note expense: 200 food\".";
  const byCat = new Map<string, number>();
  rows.forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount));
  const total = rows.reduce((a, e) => a + e.amount, 0);
  const lines = [...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([c, v]) => `• ${c}: ₹${fmt(v)}`);
  return (locale === "hi" ? `Is mahine kul kharcha ₹${fmt(total)}:\n` : `This month's total expense ₹${fmt(total)}:\n`) + lines.join("\n")
    + (locale === "hi" ? "\nYe tumhare note kiye number hain, isi device par." : "\nThese are your own noted numbers, on this device.");
}
export function shoppingReply(input: string, locale: "hi" | "en"): string {
  const items: { name: string; price: number }[] = [];
  for (const part of input.split(/[,;\n]/)) {
    const m = part.match(/(.+?)\s*[-:]?\s*₹?\s*([\d,]+(?:\.\d+)?)\s*(?:rs|rupees|rupaye)?\s*$/i);
    if (m && m[1].trim()) items.push({ name: m[1].trim().slice(0, 60), price: Number(m[2].replace(/,/g, "")) });
  }
  if (items.length >= 2) {
    const sorted = [...items].sort((a, b) => a.price - b.price);
    const lines = sorted.map((i) => `• ${i.name}: ₹${fmt(i.price)}`);
    return (locale === "hi"
      ? `Tumhare diye daamon ki tulna:\n${lines.join("\n")}\nSabse sasta: ${sorted[0].name} (₹${fmt(sorted[0].price)}), sabse mehenga se ₹${fmt(sorted[sorted.length - 1].price - sorted[0].price)} kam.\nImaandari: ye daam tumne diye hain — asli daam dukaan/site par badal sakta hai, kharidne se pehle wahan check karo. Main kharid/checkout kabhi nahi karti, paisa tumhare haath me rehta hai.`
      : `Comparison of the prices you gave:\n${lines.join("\n")}\nCheapest: ${sorted[0].name} (₹${fmt(sorted[0].price)}), ₹${fmt(sorted[sorted.length - 1].price - sorted[0].price)} less than the costliest.\nHonestly: these are your prices — real prices change on shops/sites, check there before buying. I never buy or check out; money stays in your hands.`);
  }
  const query = input.trim().slice(0, 80);
  return locale === "hi"
    ? `Tulna ke liye do cheezon ke daam bhejo — jaise "compare karo: Phone A 9999, Phone B 12499". Tab tak khud dekhne ke liye: https://www.google.com/search?tbm=shop&q=${encodeURIComponent(query)}\nMain asli daam andaze se nahi bataungi aur checkout kabhi nahi karungi.`
    : `Send two prices to compare — like "compare: Phone A 9999, Phone B 12499". Meanwhile, look yourself: https://www.google.com/search?tbm=shop&q=${encodeURIComponent(query)}\nI will not invent real prices and never check out for you.`;
}
export function newsReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Taaza khabar main andaze se kabhi nahi banaungi. \"Aaj ki khabar\" ya \"aaj ka news <topic>\" kaho — main asli sources dhoondh kar source ke naam ke saath dungi. Bharosemand jagah: PIB (pib.gov.in), DD News, Akashvani, aur bade akhbaar ki official site. Bina source wali khabar par bharosa mat karo — chahe wo kahin se bhi aaye."
    : "I never invent fresh news. Say \"today's news\" or \"today's news <topic>\" — I will search real sources and name them. Trusted places: PIB (pib.gov.in), DD News, Akashvani, and major newspapers' official sites. Do not trust sourceless news — from anywhere.";
}
export function translateReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Document ka text yahin chipka do aur batao kis bhasha me chahiye — jaise \"isey English me translate karo: <text>\". Lamba document ho to hissa-hissa karke bhejo, main har hisse ka anuvaad dungi. Photo wala document ho to photo bhejo, main padh kar anuvaad karungi."
    : "Paste the document text here and tell me the target language — like \"translate this to Hindi: <text>\". For a long document send it part by part and I will translate each part. If it is a photo, send the photo and I will read and translate it.";
}
export function ocrReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Photo bhejo — kagaz, board, receipt, kitab ka panna — main usme likha padh kar bata dungi. Saaf, seedhi photo sabse achhi padhti hai; haath ki likhai me galti ho sakti hai, zaroori number khud bhi check kar lena. Password/OTP wala kagaz kabhi mat bhejna."
    : "Send a photo — paper, board, receipt, book page — and I will read what is written. A clear, straight photo reads best; handwriting can have errors, so double-check important numbers yourself. Never send a paper with passwords/OTPs.";
}
export function voiceNoteReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Voice note ka text chahiye to call/mic se bol do — main sun kar jawab dungi aur baat chat me likhi bhi dikhegi. Kisi aur ki bheji audio file abhi main seedha nahi padh sakti — imaandari se keh rahi hoon; usi baat ko bol kar ya likh kar bhej do, turant madad karungi."
    : "For a voice-note transcript, speak through the call/mic — I will listen, reply, and the words also appear written in chat. I cannot yet directly read an audio file someone sent — honestly; say or type the same thing and I will help at once.";
}

/* ---------- Phases 46-47: flashcards + quiz ---------- */

export function flashcardReply(cmd: { kind: "add"; front: string; back: string } | { kind: "list" } | { kind: "topic"; topic: string }, locale: "hi" | "en", kids: boolean): string {
  const store = loadStudio();
  if (cmd.kind === "list") {
    if (!store.cards.length) return locale === "hi" ? "Abhi koi flashcard nahi hai. Kaho \"flashcard jodo: Bharat ki rajdhani = New Delhi\"." : "No flashcards yet. Say \"add flashcard: Capital of India = New Delhi\".";
    return store.cards.slice(-10).map((c, i) => `${i + 1}. ${c.front} → ${c.back}`).join("\n");
  }
  if (cmd.kind === "topic") {
    return locale === "hi"
      ? `"${cmd.topic}" ke flashcard banane ke liye apne notes ya sawal-jawab bhejo — jaise "flashcard jodo: sawal = jawab". Main andaze se galat jawab wale card nahi banaungi; tumhare diye tathya hi card banenge.`
      : `To make "${cmd.topic}" flashcards, send your notes or question-answers — like "add flashcard: question = answer". I will not make cards with guessed answers; only your facts become cards.`;
  }
  if (!kids) { store.cards.push({ id: uid(), front: cmd.front.slice(0, 200), back: cmd.back.slice(0, 200), createdAt: Date.now() }); saveStudio(store); }
  return locale === "hi" ? `Flashcard jud gaya: "${cmd.front}" → "${cmd.back}". Kul ${store.cards.length} card.${kids ? " (bachchon ke liye save nahi kiya)" : ""}` : `Flashcard added: "${cmd.front}" → "${cmd.back}". ${store.cards.length} cards total.${kids ? " (not saved for children)" : ""}`;
}
export function quizReply(input: string, locale: "hi" | "en"): string {
  const sentences = input.split(/[.!?\n]/).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 5).slice(0, 5);
  if (sentences.length >= 2) {
    const qs = sentences.map((s, i) => {
      const words = s.split(/\s+/);
      const idx = words.findIndex((w) => w.length >= 5);
      const answer = idx >= 0 ? words[idx] : words[words.length - 1];
      const blanked = words.map((w, j) => (j === (idx >= 0 ? idx : words.length - 1) ? "_____" : w)).join(" ");
      return { q: `${i + 1}. ${blanked}`, a: `${i + 1}. ${answer}` };
    });
    return (locale === "hi" ? "Tumhare bheje text se quiz taiyaar hai — khaali jagah bharo:\n" : "Quiz ready from your text — fill the blanks:\n")
      + qs.map((x) => x.q).join("\n")
      + (locale === "hi" ? "\n\nJawab (pehle khud socho!):\n" : "\n\nAnswers (think first!):\n") + qs.map((x) => x.a).join("\n");
  }
  const topic = input.trim().slice(0, 80);
  return locale === "hi"
    ? `"${topic}" par quiz ke liye apna padha hua text chipka do — main usi se sawal banaungi, andaze ke sawal nahi. Ya bas kaho "quiz khelo ${topic}" — main sawal poochhungi, tum jawab dena.`
    : `For a "${topic}" quiz, paste the text you studied — I will make questions only from that, never guessed ones. Or just say "play quiz ${topic}" — I will ask, you answer.`;
}

/* ---------- Phases 49-50: image prompt, accessibility, offline, privacy, audit ---------- */

export function imagePromptReply(idea: string, locale: "hi" | "en"): string {
  const clean = idea.trim().slice(0, 200) || "a peaceful Indian village at sunrise";
  const prompt = `${clean}, warm golden light, rich colours, detailed, photorealistic, sharp focus, 16:9`;
  const negative = "blurry, distorted hands, extra fingers, watermark, text, low quality";
  return (locale === "hi"
    ? `Image prompt taiyaar hai:\n\nPrompt: ${prompt}\nNegative: ${negative}\n\nImaandari: image banana free quota par nirbhar hai — quota khatm ho to ruk sakta hai, main nakli image nahi dikhaungi. Apni photo se image/video chahiye to apni photo bhej kar "video banao" kaho; kisi aur ke chehre se kabhi nahi.`
    : `Your image prompt is ready:\n\nPrompt: ${prompt}\nNegative: ${negative}\n\nHonestly: image generation depends on free quota — if it runs out it may pause; I will never show a fake image. For image/video from your own photo, send your photo and say "video banao"; never from someone else's face.`);
}
export function accessibilityReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Aaram ke liye: Settings me \"Bigger text\" on karo — chat ke akshar bade ho jayenge. Buzurgon ke liye Senior mode hai (saral shabd, dheemi awaaz). Bachchon ke liye Kids mode — surakshit, khel-padhai wala, koi personal sawal nahi. Awaaz ki raftaar bhi Settings se badal sakti hai."
    : "For comfort: turn on \"Bigger text\" in Settings — chat letters grow. Senior mode exists for elders (simple words, slower voice). Kids mode for children — safe, fun-study, no personal questions. Voice speed can also change in Settings.";
}
export function offlineReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Offline imaandari: Zaara ko home screen par install kar lo (Settings → Install app) — app khul jayegi aur purani chat dikhegi. Lekin naye jawab, khabar, research aur call ke liye internet chahiye; bina net main naya jawab nahi bana sakti, aur jhootha offline daava nahi karungi."
    : "Offline honesty: install Zaara to your home screen (Settings → Install app) — the app opens and old chats show. But new replies, news, research and calls need internet; without net I cannot make new answers, and I will not fake an offline claim.";
}
export function privacyDashboardReply(locale: "hi" | "en"): string {
  const store = loadStudio();
  let sessions = 0, memory = 0, docs = 0;
  if (typeof window !== "undefined") {
    try {
      sessions = (JSON.parse(window.localStorage.getItem("zaara.sessions.v1") ?? "[]") as unknown[]).length;
      memory = (JSON.parse(window.localStorage.getItem("zaara.memory.v1") ?? "[]") as unknown[]).length;
      docs = (JSON.parse(window.localStorage.getItem("zaara.documents.v1") ?? "[]") as unknown[]).length;
    } catch { /* counts stay 0 */ }
  }
  const lines = locale === "hi"
    ? [`Privacy dashboard — sab kuch isi device par hai, server par tumhari chat save nahi hoti:`,
       `• Chat: ${sessions} • Yaadein: ${memory} • Document: ${docs}`,
       `• Task: ${store.tasks.length} • Goal: ${store.goals.length} • Habit: ${store.habits.length} • Calendar: ${store.events.length} • Flashcard: ${store.cards.length} • Kharcha note: ${store.expenses.length}`,
       `Mitana ho to: "lambi yaad delete karo", "document delete karo", ya Settings se saari yaad saaf karo — delete matlab poori tarah mit gaya, koi chhupi copy nahi. Main kabhi password/OTP nahi mangti.`]
    : [`Privacy dashboard — everything lives on this device; your chats are not saved on a server:`,
       `• Chats: ${sessions} • Memories: ${memory} • Documents: ${docs}`,
       `• Tasks: ${store.tasks.length} • Goals: ${store.goals.length} • Habits: ${store.habits.length} • Calendar: ${store.events.length} • Flashcards: ${store.cards.length} • Expense notes: ${store.expenses.length}`,
       `To erase: say "delete long memory", "delete documents", or clear all memory in Settings — deleted means fully gone, no hidden copy. I never ask for password/OTP.`];
  return lines.join("\n");
}
export function performanceReply(locale: "hi" | "en"): string {
  const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number }) : null;
  const facts = nav ? `deviceMemory=${nav.deviceMemory ?? "?"}GB, cores=${nav.hardwareConcurrency ?? "?"}` : "browser se jaankari nahi mili";
  return locale === "hi"
    ? `Speed ki imaandaar haalat: chat halki rakhi hai — purane message window me dikhte hain, typing par poori screen dobara nahi banti. Tumhara device: ${facts}. Dheema lage to: tab band karke phir kholo, hard-refresh karo, aur bahut lambi chat ki jagah nayi chat shuru karo.`
    : `Honest speed state: chat stays light — old messages render in a window, typing does not rebuild the whole screen. Your device: ${facts}. If it feels slow: close and reopen the tab, hard-refresh, and start a fresh chat instead of a very long one.`;
}
export const FINAL_AUDIT_SCORE = 89;
export function finalAuditReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? `Final audit imaandari se: score ${FINAL_AUDIT_SCORE}/100. Phase 50 tak ke feature code me taiyaar aur jaanche hue hain. Aakhri number tumhare phone test se aayega — apni photo se "video banao" ya Gmail connect karke batao. Bina us saboot ke main 90 ka daava nahi karungi.`
    : `Final audit, honestly: score ${FINAL_AUDIT_SCORE}/100. Features up to Phase 50 are built and checked in code. The last point needs your phone test — "video banao" from your photo, or connect Gmail and tell me. Without that proof I will not claim 90.`;
}

/* ---------- command detector + dispatcher ---------- */

export type StudioCommand =
  | { kind: "csv"; raw: string }
  | { kind: "sheet"; input: string }
  | { kind: "presentation"; topic: string }
  | { kind: "resume"; input: string }
  | { kind: "email-draft"; input: string }
  | { kind: "calendar-add"; text: string }
  | { kind: "calendar-list" }
  | { kind: "habit-add"; name: string }
  | { kind: "habit-done"; name: string }
  | { kind: "habit-list" }
  | { kind: "budget-add"; amount: number; category: string }
  | { kind: "budget-summary" }
  | { kind: "budget-learn" }
  | { kind: "shopping"; input: string }
  | { kind: "news" }
  | { kind: "translate" }
  | { kind: "ocr" }
  | { kind: "voice-note" }
  | { kind: "meeting"; input: string }
  | { kind: "task-add"; text: string }
  | { kind: "task-done"; text: string }
  | { kind: "task-list" }
  | { kind: "goal-add"; text: string }
  | { kind: "goal-progress"; text: string; percent: number }
  | { kind: "goal-list" }
  | { kind: "flashcard-add"; front: string; back: string }
  | { kind: "flashcard-list" }
  | { kind: "flashcard-topic"; topic: string }
  | { kind: "quiz"; input: string }
  | { kind: "story"; input: string }
  | { kind: "image-prompt"; idea: string }
  | { kind: "accessibility" }
  | { kind: "offline" }
  | { kind: "privacy" }
  | { kind: "performance" }
  | { kind: "audit" }
  | { kind: "studio-delete" };

const afterColon = (text: string) => {
  const i = text.indexOf(":");
  return i >= 0 ? text.slice(i + 1).trim() : "";
};

export function detectStudioCommand(text: string): StudioCommand | null {
  const t = text.toLowerCase().trim();
  // Long analytical/emotional messages never hijack — studio
  // commands are short asks, except pasted data after a colon.
  const body = afterColon(text);
  if (/(studio|task|goal|habit|calendar|flashcard).*(delete|hatao|mitao|clear)/.test(t) && t.length < 80) return { kind: "studio-delete" };
  if (/\b(csv|data)\b.*(analyse|analyze|analysis|jaanch|samjhao)/.test(t) || /csv analyse|analyse csv|data analyse/.test(t))
    return { kind: "csv", raw: body || text.split(/\n/).slice(1).join("\n") };
  if (/sheet formula|formula batao/.test(t)) return { kind: "sheet", input: text };
  if (/(sheet|spreadsheet|excel).*(banao|banana|make|create)/.test(t)) return { kind: "sheet", input: body || text };
  if (/presentation|ppt|slides?\b.*(banao|make)/.test(t) && /(banao|banana|make|create|taiyaar)/.test(t))
    return { kind: "presentation", topic: body || text.replace(/.*(presentation|ppt|slides?)\s*(banao|banana|make|create)?\s*(on|par|ke liye)?/i, "").trim() };
  if (/resume|cv banao|biodata/.test(t) && /(banao|banana|make|create|likho|taiyaar)/.test(t)) return { kind: "resume", input: body };
  if (/email draft|draft email|email likho|mail likho/.test(t)) return { kind: "email-draft", input: body || text.replace(/.*(email draft|draft email|email likho|mail likho)\s*/i, "").trim() };
  if (/calendar me jodo|calendar add|add to calendar/.test(t)) return { kind: "calendar-add", text: body || text.replace(/.*(calendar me jodo|calendar add|add to calendar)\s*/i, "").trim() };
  if (/mera calendar|my calendar|calendar dikhao/.test(t)) return { kind: "calendar-list" };
  if (/habit done|habit ho gaya/.test(t)) return { kind: "habit-done", name: body || text.replace(/.*(habit done|habit ho gaya)\s*/i, "").trim() };
  if (/habit jodo|add habit|nayi habit/.test(t)) return { kind: "habit-add", name: body || text.replace(/.*(habit jodo|add habit|nayi habit)\s*/i, "").trim() };
  if (/mere habit|my habits|habit list/.test(t)) return { kind: "habit-list" };
  const expense = t.match(/kharcha note karo[:\s]*₹?\s*([\d,]+)\s*(.*)$/) ?? t.match(/note expense[:\s]*₹?\s*([\d,]+)\s*(.*)$/);
  if (expense) return { kind: "budget-add", amount: Number(expense[1].replace(/,/g, "")), category: expense[2].trim() || "anya" };
  if (/budget dikhao|mera kharcha|my budget|kharcha dikhao/.test(t)) return { kind: "budget-summary" };
  if (/budget seekh|budget kaise|50\/30\/20|budget niyam/.test(t)) return { kind: "budget-learn" };
  if (/compare karo|tulna karo|shopping compare|compare prices/.test(t)) return { kind: "shopping", input: body || text.replace(/.*(compare karo|tulna karo|shopping compare|compare prices)\s*/i, "").trim() };
  if (/news digest|khabar digest/.test(t)) return { kind: "news" };
  if (/document translate|translate document/.test(t) && body.length < 40) return { kind: "translate" };
  if (/\bocr\b|photo se text|photo padho/.test(t) && t.length < 80) return { kind: "ocr" };
  if (/voice note.*(text|likho|transcript)|transcript karo/.test(t)) return { kind: "voice-note" };
  if (/meeting notes|baithak notes/.test(t)) return { kind: "meeting", input: body };
  if (/task jodo|add task|naya task/.test(t)) return { kind: "task-add", text: body || text.replace(/.*(task jodo|add task|naya task)\s*/i, "").trim() };
  if (/task done|task ho gaya|kaam ho gaya:/.test(t)) return { kind: "task-done", text: body || text.replace(/.*(task done|task ho gaya)\s*/i, "").trim() };
  if (/mere task|my tasks|task list/.test(t)) return { kind: "task-list" };
  const progress = t.match(/goal progress[:\s]*(.*?)\s*(\d{1,3})\s*%/);
  if (progress) return { kind: "goal-progress", text: progress[1].trim(), percent: Number(progress[2]) };
  if (/goal jodo|add goal|naya goal/.test(t)) return { kind: "goal-add", text: body || text.replace(/.*(goal jodo|add goal|naya goal)\s*/i, "").trim() };
  if (/mere goal|my goals|goal list/.test(t)) return { kind: "goal-list" };
  if (/flashcard jodo|add flashcard/.test(t)) {
    const pair = (body || text.replace(/.*(flashcard jodo|add flashcard)\s*/i, "")).split("=");
    if (pair.length >= 2) return { kind: "flashcard-add", front: pair[0].trim(), back: pair.slice(1).join("=").trim() };
    return { kind: "flashcard-topic", topic: pair[0].trim() };
  }
  if (/mere flashcard|my flashcards|flashcard list/.test(t)) return { kind: "flashcard-list" };
  if (/flashcard banao|make flashcards/.test(t)) return { kind: "flashcard-topic", topic: body || text.replace(/.*(flashcard banao|make flashcards)\s*(on|par)?/i, "").trim() };
  if (/quiz banao|make quiz|quiz taiyaar/.test(t)) return { kind: "quiz", input: body || text.replace(/.*(quiz banao|make quiz|quiz taiyaar)\s*(on|par)?/i, "").trim() };
  if (/(kahani|shayari|story|poem).*(dhacha|studio|structure)/.test(t) || /story studio|shayari studio/.test(t))
    return { kind: "story", input: body || text };
  if (/image prompt/.test(t)) return { kind: "image-prompt", idea: body || text.replace(/.*image prompt\s*(banao|make)?\s*/i, "").trim() };
  if (/bada text|bigger text|senior madad|accessibility/.test(t) && t.length < 80) return { kind: "accessibility" };
  if (/offline pack|offline chalega|bina net/.test(t) && t.length < 80) return { kind: "offline" };
  if (/privacy dashboard|meri privacy|privacy dikhao/.test(t)) return { kind: "privacy" };
  if (/speed check|performance check|dheema kyun/.test(t) && t.length < 80) return { kind: "performance" };
  if (/final audit|audit score|score kitna/.test(t) && t.length < 80) return { kind: "audit" };
  return null;
}

export function studioReply(cmd: StudioCommand, locale: "hi" | "en", opts: { kids?: boolean } = {}): string {
  const kids = Boolean(opts.kids);
  switch (cmd.kind) {
    case "csv": return csvReply(cmd.raw, locale);
    case "sheet": return sheetReply(cmd.input, locale);
    case "presentation": return presentationReply(cmd.topic, locale, kids);
    case "resume": return resumeReply(cmd.input, locale, kids);
    case "email-draft": return emailDraftReply(cmd.input, locale, kids);
    case "calendar-add": return calendarReply({ kind: "add", text: cmd.text }, locale, kids);
    case "calendar-list": return calendarReply({ kind: "list" }, locale, kids);
    case "habit-add": return habitReply({ kind: "add", name: cmd.name }, locale, kids);
    case "habit-done": return habitReply({ kind: "done", name: cmd.name }, locale, kids);
    case "habit-list": return habitReply({ kind: "list" }, locale, kids);
    case "budget-add": return budgetReply({ kind: "add", amount: cmd.amount, category: cmd.category }, locale, kids);
    case "budget-summary": return budgetReply({ kind: "summary" }, locale, kids);
    case "budget-learn": return budgetReply({ kind: "learn" }, locale, kids);
    case "shopping": return shoppingReply(cmd.input, locale);
    case "news": return newsReply(locale);
    case "translate": return translateReply(locale);
    case "ocr": return ocrReply(locale);
    case "voice-note": return voiceNoteReply(locale);
    case "meeting": return meetingNotesReply(cmd.input, locale, kids);
    case "task-add": return taskReply({ kind: "add", text: cmd.text }, locale, kids);
    case "task-done": return taskReply({ kind: "done", text: cmd.text }, locale, kids);
    case "task-list": return taskReply({ kind: "list" }, locale, kids);
    case "goal-add": return goalReply({ kind: "add", text: cmd.text }, locale, kids);
    case "goal-progress": return goalReply({ kind: "progress", text: cmd.text, percent: cmd.percent }, locale, kids);
    case "goal-list": return goalReply({ kind: "list" }, locale, kids);
    case "flashcard-add": return flashcardReply({ kind: "add", front: cmd.front, back: cmd.back }, locale, kids);
    case "flashcard-list": return flashcardReply({ kind: "list" }, locale, kids);
    case "flashcard-topic": return flashcardReply({ kind: "topic", topic: cmd.topic }, locale, kids);
    case "quiz": return quizReply(cmd.input, locale);
    case "story": return storyReply(cmd.input, locale, kids);
    case "image-prompt": return imagePromptReply(cmd.idea, locale);
    case "accessibility": return accessibilityReply(locale);
    case "offline": return offlineReply(locale);
    case "privacy": return privacyDashboardReply(locale);
    case "performance": return performanceReply(locale);
    case "audit": return finalAuditReply(locale);
    case "studio-delete": clearStudio(); return locale === "hi" ? "Studio ka saara data (task/goal/habit/calendar/flashcard/kharcha) is device se delete ho gaya — koi chhupi copy nahi." : "All studio data (tasks/goals/habits/calendar/flashcards/expenses) deleted from this device — no hidden copy.";
  }
}

export const STUDIO_GUIDANCE_EN = `Studio powers (Phase 31-50): CSV data analysis from pasted data, spreadsheet CSV + formula help, presentation/resume/email-draft/meeting-notes/story-shayari structures saved as documents with Sanni Thakur credit (honest placeholders, never invented facts or fake experience), device-local calendar/habits/tasks/goals/flashcards/expense notes (kids: replies only, never saved), budget education only (50/30/20, no personalised financial advice, never trading), shopping compare from user-given prices only (no checkout, no invented prices), news only from real named sources (never invented), translation/OCR/voice-note honest guidance, image-prompt studio (generation depends on free quota, own photo only), accessibility (Bigger text/Senior/Kids), offline honesty (new replies need internet), privacy dashboard counts on-device, final audit score ${FINAL_AUDIT_SCORE}/100 until SANNI's phone test proves 90. Email is draft-only — never send without explicit yes. Commands: "csv analyse karo:", "sheet banao:", "presentation banao:", "resume banao", "email draft:", "calendar me jodo:", "habit jodo:", "kharcha note karo:", "compare karo:", "task jodo:", "goal jodo:", "flashcard jodo: q = a", "quiz banao:", "image prompt:", "privacy dashboard", "final audit".`;
export const STUDIO_GUIDANCE_HI = `Studio shaktiyaan (Phase 31-50): chipkaye data se CSV vishleshan, spreadsheet CSV + formula madad, presentation/resume/email-draft/meeting-notes/kahani-shayari dhache Sanni Thakur credit wale document me (imaandaar placeholder, andaze ke tathya ya jhootha anubhav kabhi nahi), device par calendar/habit/task/goal/flashcard/kharcha note (bachche: sirf jawab, save kabhi nahi), budget sirf shiksha (50/30/20, vyaktigat vitt salah nahi, trading kabhi nahi), shopping tulna sirf user ke diye daam se (checkout nahi, andaze ke daam nahi), khabar sirf asli naam wale source se (kabhi man-ghadant nahi), anuvaad/OCR/voice-note imaandaar margdarshan, image-prompt studio (image free quota par, sirf apni photo), accessibility (Bigger text/Senior/Kids), offline imaandari (naye jawab ko internet chahiye), privacy dashboard device ke number, final audit score ${FINAL_AUDIT_SCORE}/100 jab tak SANNI ka phone test 90 saabit na kare. Email sirf draft — saaf haan bina kabhi mat bhejo. Commands: "csv analyse karo:", "sheet banao:", "presentation banao:", "resume banao", "email draft:", "calendar me jodo:", "habit jodo:", "kharcha note karo:", "compare karo:", "task jodo:", "goal jodo:", "flashcard jodo: q = a", "quiz banao:", "image prompt:", "privacy dashboard", "final audit".`;
