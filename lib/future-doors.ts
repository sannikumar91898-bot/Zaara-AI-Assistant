/**
 * Phases 23–30 — honest doors, free-first (2026-12-13).
 * Each phase is the real free part built now + the exact owner
 * setup for the rest. NEVER fake: no fake push, login, browser
 * control, booking, connected connector, engine or 24/7 claim.
 */
import { CONNECTOR_CATALOG } from "./connectors-catalog";

/* Phase 23 — PWA Web Push door */
export const PUSH_ENV = ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"] as const;
export interface PushReadiness { serviceWorker: boolean; pushManager: boolean; notification: string; serverConfigured: boolean | null; }
export function pushReadiness(serverConfigured: boolean | null): PushReadiness {
  const w = typeof window !== "undefined" ? window : undefined;
  return {
    serviceWorker: Boolean(w && "serviceWorker" in navigator),
    pushManager: Boolean(w && "PushManager" in window),
    notification: w && "Notification" in window ? Notification.permission : "unsupported",
    serverConfigured,
  };
}
export function pushReply(r: PushReadiness, locale: "hi" | "en"): string {
  const ready = r.serviceWorker && r.pushManager;
  if (locale === "hi")
    return ready && r.serverConfigured
      ? "Push ka darwaza taiyaar hai — browser support hai aur server key lagi hai. Settings > Install app se notification allow karo; asal server-push bhejna backend store lagne par chalega, main jhootha 'bhej diya' nahi kahungi."
      : `Push abhi poora live nahi hai — imaandaari: browser support ${ready ? "hai" : "nahi hai"}, server VAPID key ${r.serverConfigured ? "lagi hai" : "nahi lagi"}. SANNI ko Vercel me ${PUSH_ENV.join(", ")} daalna hoga (key chat me kabhi nahi). Tab tak reminder app khulne par dikhta hai, phone par khud nahi bajta.`;
  return ready && r.serverConfigured
    ? "The push door is ready — browser support and server key are present. Allow notifications in Settings > Install app; real server sending starts once the backend store is set, and I will never fake a 'sent'."
    : `Push is not fully live yet — honestly: browser support ${ready ? "yes" : "no"}, server VAPID key ${r.serverConfigured ? "set" : "not set"}. The owner adds ${PUSH_ENV.join(", ")} in Vercel (never in chat). Until then reminders show when the app opens; they do not ring the phone by themselves.`;
}

/* Phase 24 — Email login door (backend-ready, honest Coming Soon) */
export const AUTH_BACKEND_ENV = ["SUPABASE_URL", "SUPABASE_ANON_KEY"] as const;
export function emailLoginReply(serverConfigured: boolean | null, locale: "hi" | "en"): string {
  if (locale === "hi")
    return serverConfigured
      ? "Email login ka backend darwaza taiyaar hai — server setting lagi hai. Asli login screen agle kadam me judegi; tab tak guest/named profile aur transfer code se yaad dusre phone ja sakti hai. Password/OTP main kabhi chat me nahi maangti."
      : `Email login abhi Coming Soon hai — nakli account nahi banega. SANNI ko free backend (Supabase jaisa) bana kar Vercel me ${AUTH_BACKEND_ENV.join(" + ")} daalna hoga, key chat me kabhi nahi. Tab tak guest profile + transfer code hi asli rasta hai, yaad is device par rehti hai.`;
  return serverConfigured
    ? "The email-login backend door is ready — server settings are present. The real login screen is the next step; until then guest/named profile plus transfer code moves memory to another phone. I never ask for password/OTP in chat."
    : `Email login is Coming Soon — no fake account will be made. The owner creates a free backend (like Supabase) and adds ${AUTH_BACKEND_ENV.join(" + ")} in Vercel, never in chat. Until then guest profile + transfer code is the real path; memory stays on this device.`;
}

/* Phase 25 — Extension browser-control door */
export const EXTENSION_STEPS = [
  "Desktop Chrome me chrome://extensions kholo, Developer mode ON karo",
  "Load unpacked dabakar zaara/extension folder chuno",
  "Kisi page par right-click > 'Ask Zaara about this page' — page ka title/link/text Zaara ko jayega",
  "Click/form bharna abhi autonomous nahi hai: har kadam tumhari marzi aur tap se hoga, password/OTP wala page kabhi nahi",
];
export function extensionReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? `Browser control ka imaandaar darwaza — Chrome extension taiyaar hai, par main tumhare browser ko khud nahi chalati:\n${EXTENSION_STEPS.map((s, i) => `${i + 1}. ${s}`).join("\n")}\nPhone par extension nahi chalta; wahan screen-share frame ya screenshot hi rasta hai.`
    : `The honest browser-control door — the Chrome extension is ready, but I do not drive your browser myself:\n${EXTENSION_STEPS.map((s, i) => `${i + 1}. ${s}`).join("\n")}\nExtensions do not run on phones; there, a screen-share frame or screenshot is the path.`;
}

/* Phase 26 — Video understanding + image quota honesty */
export function videoFramePlan(durationSec: number, maxFrames = 6): number[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [];
  const n = Math.min(maxFrames, Math.max(1, Math.floor(durationSec / 5)));
  return Array.from({ length: n }, (_, i) => Math.round(((i + 0.5) * durationSec) / n * 10) / 10);
}
/** Extract frames from a video file in the browser (canvas). RAM only. */
export async function extractVideoFrames(file: File, maxFrames = 6): Promise<string[]> {
  if (typeof document === "undefined") return [];
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true; video.playsInline = true; video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("video-load"));
    });
    const times = videoFramePlan(video.duration, maxFrames);
    const frames: string[] = [];
    const canvas = document.createElement("canvas");
    for (const t of times) {
      await new Promise<void>((resolve) => { video.onseeked = () => resolve(); video.currentTime = t; });
      const scale = Math.min(1, 480 / (video.videoWidth || 480));
      canvas.width = Math.round((video.videoWidth || 480) * scale);
      canvas.height = Math.round((video.videoHeight || 270) * scale);
      canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL("image/jpeg", 0.7));
    }
    return frames;
  } catch {
    return [];
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function videoUnderstandReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? "Video samajhne ka rasta taiyaar hai: video bhejo to main browser me hi uske kuch frame (tasveerein) nikaal kar dekhungi — poori lambi video ka har second nahi, aur awaaz ka pakka daava nahi. Image banana free quota par hai; quota khatm ho to main saaf bata dungi, nakli image nahi dungi."
    : "The video-understanding path is ready: send a video and I extract a few frames in the browser to look at — not every second of a long video, and no firm claim about its audio. Image making runs on free quota; if quota ends I will say so plainly, never fake an image.";
}

/* Phase 27 — Travel / maps info (booking-ready, never books/pays) */
export interface TravelPlan { from: string; to: string; mapsUrl: string; searchUrl: string; checklist: string[]; }
export function buildTravelPlan(from: string, to: string): TravelPlan {
  const q = encodeURIComponent(`${from} to ${to}`);
  return {
    from, to,
    mapsUrl: `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}`,
    searchUrl: `https://www.google.com/search?q=${q}+bus+train+timing`,
    checklist: ["Route aur samay Maps par confirm karo", "Ticket ki keemat 2 jagah compare karo", "Booking ka antim button tum khud dabao — Zaara paisa nahi chhooti", "ID proof aur paani saath rakho"],
  };
}
export function detectTravelCommand(text: string): { from: string; to: string } | null {
  const m = text.match(/(.+?)\s+(?:se|from)\s+(.+?)\s+(?:jaana|jana|travel|route|kaise jaun|kaise jaoon|trip)/i)
    ?? text.match(/(?:travel|route|trip)\s+(?:from\s+)?(.+?)\s+(?:to|se)\s+(.+)/i);
  if (!m) return null;
  const from = m[1].replace(/^(mujhe|main|hum)\s+/i, "").trim();
  const to = m[2].trim().replace(/[?.!]$/, "");
  return from && to && from.length < 60 && to.length < 60 ? { from, to } : null;
}
export function travelReply(plan: TravelPlan, locale: "hi" | "en"): string {
  return locale === "hi"
    ? `${plan.from} se ${plan.to} ka plan taiyaar hai:\n🗺️ Route: ${plan.mapsUrl}\n🔎 Bus/train samay: ${plan.searchUrl}\n${plan.checklist.map((c) => `• ${c}`).join("\n")}\nLive keemat/booking main andaze se nahi bataungi — link par asli haal dekho.`
    : `Your ${plan.from} to ${plan.to} plan is ready:\n🗺️ Route: ${plan.mapsUrl}\n🔎 Bus/train timings: ${plan.searchUrl}\n${plan.checklist.map((c) => `• ${c}`).join("\n")}\nI will not guess live prices or booking — check the real status on the links.`;
}

/* Phase 28 — Connectors: real vs Coming Soon, next setup priority */
export function connectorStatusSummary(): { real: string[]; comingSoon: string[]; notIndia: string[] } {
  return {
    real: CONNECTOR_CATALOG.filter((c) => c.kind === "real").map((c) => c.name),
    comingSoon: CONNECTOR_CATALOG.filter((c) => c.kind === "coming-soon").map((c) => c.name),
    notIndia: CONNECTOR_CATALOG.filter((c) => c.kind === "not-applicable").map((c) => c.name),
  };
}
export function connectorStatusReply(locale: "hi" | "en"): string {
  const s = connectorStatusSummary();
  return locale === "hi"
    ? `Connector ki asli haalat:\n✅ Asli flow (${s.real.length}): ${s.real.join(", ")}\n🟡 Coming Soon (${s.comingSoon.length}): ${s.comingSoon.join(", ")} — inka nakli Connected kabhi nahi dikhega, SANNI developer app + Vercel env setup kare tab ek-ek asli hoga.\n❌ India me nahi: ${s.notIndia.join(", ")}.\nHar user apna account khud jodta hai.`
    : `Real connector status:\n✅ Real flows (${s.real.length}): ${s.real.join(", ")}\n🟡 Coming Soon (${s.comingSoon.length}): ${s.comingSoon.join(", ")} — never a fake Connected; each becomes real when the owner sets up its developer app + Vercel env.\n❌ Not in India: ${s.notIndia.join(", ")}.\nEach user connects their own account.`;
}

/* Phase 29 — Cheap engine order ready (door, owner decision) */
export const CHEAP_ENGINES = [
  { id: "gemini", label: "Gemini (main, free quota)", envVar: "GEMINI_API_KEY" },
  { id: "groq", label: "Groq Free (pehla backup)", envVar: "GROQ_API_KEY" },
  { id: "openrouter", label: "OpenRouter free (dusra backup)", envVar: "OPENROUTER_API_KEY" },
  { id: "deepseek", label: "DeepSeek Flash (sasta, paisa aane par SANNI faisla)", envVar: "DEEPSEEK_API_KEY" },
  { id: "qwen", label: "Qwen Flash (sasta/free quota, SANNI faisla)", envVar: "QWEN_API_KEY" },
] as const;
export function cheapEngineReply(configured: Record<string, boolean> | null, locale: "hi" | "en"): string {
  const lines = CHEAP_ENGINES.map((e) => `• ${e.label} — ${configured?.[e.id] ? "key lagi hai" : "key nahi lagi"} (${e.envVar}, Vercel me, chat me kabhi nahi)`);
  return locale === "hi"
    ? `Engine ka order taiyaar hai, dil Zaara ka hi rahega:\n${lines.join("\n")}\nSasta engine jodna SANNI ka faisla hai jab paisa aaye; privacy dekh kar hi jodega. Kimi/NVIDIA live backup nahi hain.`
    : `The engine order is ready, Zaara's heart stays the same:\n${lines.join("\n")}\nAdding a cheap engine is the owner's decision when money comes, privacy checked first. Kimi/NVIDIA are not live backups.`;
}

/* Phase 30 — Play Store + 24/7 prep (docs/config ready, not claimed) */
export const PLAY_STORE_CHECKLIST = [
  "Google Developer account — $25 one-time (SANNI khud, paisa aane par)",
  "npx cap add android (SANNI ke computer par) — capacitor.config.ts taiyaar hai, appId in.gitatalk.zaara",
  "Android Studio se signed AAB banao, Play Console par upload karo",
  "Privacy policy page + data-safety form sach se bharo",
  "24/7 server: chhota hamesha-chalne-wala server (paisa) — tab tak schedule+cron+app-open hi asli hai, 24/7 ka daava nahi",
];
export function playStoreReply(locale: "hi" | "en"): string {
  return locale === "hi"
    ? `Play Store + 24/7 ki taiyaari kagaz par poori hai, daava abhi nahi:\n${PLAY_STORE_CHECKLIST.map((c, i) => `${i + 1}. ${c}`).join("\n")}\nAbhi PWA home-screen par install ho sakti hai — wahi asli app-jaisa rasta hai bina paisa.`
    : `Play Store + 24/7 preparation is complete on paper, not claimed live:\n${PLAY_STORE_CHECKLIST.map((c, i) => `${i + 1}. ${c}`).join("\n")}\nRight now the PWA installs to the home screen — the real app-like path without money.`;
}

/* ---- one detector for phases 23-30 chat commands ---- */
export type FutureDoorCommand =
  | { kind: "push" } | { kind: "email-login" } | { kind: "extension" }
  | { kind: "video" } | { kind: "travel"; from: string; to: string }
  | { kind: "connectors" } | { kind: "engines" } | { kind: "playstore" };

export function detectFutureDoorCommand(text: string): FutureDoorCommand | null {
  const t = text.toLowerCase();
  if (/(push notification|notification baj|phone par reminder|web push)/.test(t)) return { kind: "push" };
  if (/(email login|email se login|login kab|account kab)/.test(t)) return { kind: "email-login" };
  if (/(extension|browser control|browser chalao|click karo browser)/.test(t)) return { kind: "extension" };
  if (/(video samjhao|video samajh|video dekh kar|understand.*video)/.test(t)) return { kind: "video" };
  if (/(connector status|kaun sa connector|connector asli|connectors? ki haalat)/.test(t)) return { kind: "connectors" };
  if (/(engine order|sasta engine|backup engine|kaun sa engine)/.test(t)) return { kind: "engines" };
  if (/(play store|24\/7|24x7|hamesha chale|app kab aayega)/.test(t)) return { kind: "playstore" };
  const travel = detectTravelCommand(text);
  if (travel) return { kind: "travel", ...travel };
  return null;
}

export const FUTURE_DOORS_GUIDANCE_EN = `Phases 23-30 honest doors: Web Push needs owner VAPID keys + backend store (not live until then); email login Coming Soon until owner free backend; extension guides the user's own Chrome, never autonomous clicking or password pages; video understanding extracts frames in-browser, image on free quota; travel gives Maps links + checklist, never books or pays; connectors real vs Coming Soon exactly as catalogued; cheap engines (DeepSeek/Qwen) are owner-decision doors, keys in Vercel never chat; Play Store/24-7 are prep checklists, PWA is the live app path. Never fake any of these as live.`;
export const FUTURE_DOORS_GUIDANCE_HI = `Phase 23-30 imaandaar darwaze: Web Push ke liye owner VAPID key + backend store chahiye (tab tak live nahi); email login owner free backend tak Coming Soon; extension user ke apne Chrome ka guide hai, autonomous click ya password page kabhi nahi; video samajh browser me frame nikaal kar, image free quota par; travel Maps link + checklist deta hai, booking/paisa kabhi nahi; connector asli vs Coming Soon catalog jaisa hi; saste engine (DeepSeek/Qwen) owner-faisla darwaze hain, key Vercel me chat me kabhi nahi; Play Store/24-7 taiyaari checklist hai, PWA hi live app rasta hai. Inme se kuch bhi live hone ka jhootha daava kabhi mat karo.`;
