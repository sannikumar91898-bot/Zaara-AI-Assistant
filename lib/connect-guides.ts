import type { Locale } from "@/lib/types";
/**
 * Connect guides — Zaara herself explains how to connect things.
 *
 * SANNI (voice call 2026-12-10 08:44 IST): "Google setup ka step guide
 * ZAARA ko dena hai" — the guide lives IN Zaara, so any user who asks
 * "YouTube connect kaise karein" gets the steps from Zaara in chat.
 *
 * Honest rules:
 * - Only placeholder NAMES appear here (GOOGLE_CLIENT_ID etc.) — never
 *   a real key, secret, password, OTP or bank detail.
 * - The guide never claims the connect already works; it says exactly
 *   what the site owner (SANNI) must do once in Google Cloud / Meta,
 *   and what the user then taps in Zaara.
 * - No "@" imports — type-checkable and smoke-testable alone.
 */

export type ConnectGuideKind =
  | "google"
  | "youtube"
  | "gmail"
  | "drive"
  | "calendar"
  | "instagram"
  | "github"
  | "telegram"
  | "whatsapp"
  | "webhooks";

const NEVER_SHARE_HI =
  "⚠️ Kabhi mat do: password, OTP, bank detail, ya Client Secret — ye sab chat me ya kisi ko mat bhejo. Google/Meta/GitHub ki apni screen par tum khud sign in karoge.";
const NEVER_SHARE_EN =
  "⚠️ Never share: password, OTP, bank details, or a Client Secret — never paste them in chat or send them to anyone. You sign in yourself on Google / Meta / GitHub's own screen.";

const GOOGLE_STEPS_HI = [
  "1. Google Cloud Console kholo — console.cloud.google.com — apne Google account se sign in karo (ye site owner khud karega, free hai, card nahi chahiye).",
  "2. Upar se naya Project banao — naam kuch bhi, jaise 'Zaara'.",
  "3. APIs & Services → Library me jao, aur ye 4 API enable karo: Gmail API, Google Calendar API, Google Drive API, YouTube Data API v3.",
  "4. APIs & Services → OAuth consent screen: User Type 'External' chuno, app ka naam 'Zaara' likho, apna email bharo, aur Test users me apna email add karo (jab tak app Testing mode me hai).",
  "5. APIs & Services → Credentials → Create Credentials → OAuth client ID → Application type: 'Web application' chuno.",
  "6. Authorized redirect URI me ye dalo: https://zaara-your-smart-personal-ai-assist.vercel.app/api/gmail/callback",
  "7. Ab tumhe Client ID aur Client Secret milenge — inhe kisi ko mat bhejo, chat me mat dalo.",
  "8. Vercel dashboard → Zaara project → Settings → Environment Variables me GOOGLE_CLIENT_ID aur GOOGLE_CLIENT_SECRET dalo, phir Redeploy karo.",
  "9. Phir Zaara app me Settings → Connectors → Gmail / YouTube / Drive → Connect dabao — Google ki apni screen par sign in karo aur Allow karo. Bas, connect ho jayega.",
  "10. YouTube par Zaara khud video post kare, iske liye refresh token bhi Vercel env me chahiye (YOUTUBE_REFRESH_TOKEN) — pehle connect ke baad milta hai.",
];

const GOOGLE_STEPS_EN = [
  "1. Open Google Cloud Console — console.cloud.google.com — and sign in with your Google account (the site owner does this; it is free, no card needed).",
  "2. Create a new Project at the top — any name, e.g. 'Zaara'.",
  "3. Go to APIs & Services → Library and enable these 4 APIs: Gmail API, Google Calendar API, Google Drive API, YouTube Data API v3.",
  "4. Go to APIs & Services → OAuth consent screen: choose User Type 'External', app name 'Zaara', add your email, and add your email under Test users (while the app is in Testing mode).",
  "5. Go to APIs & Services → Credentials → Create Credentials → OAuth client ID → Application type: 'Web application'.",
  "6. Add this Authorized redirect URI: https://zaara-your-smart-personal-ai-assist.vercel.app/api/gmail/callback",
  "7. You will get a Client ID and a Client Secret — do not send them to anyone, do not paste them in chat.",
  "8. In the Vercel dashboard → Zaara project → Settings → Environment Variables, add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, then Redeploy.",
  "9. Then in the Zaara app go to Settings → Connectors → Gmail / YouTube / Drive → tap Connect — sign in on Google's own screen and tap Allow. That is it, it connects.",
  "10. For Zaara to post videos to YouTube herself, the refresh token is also needed in Vercel env (YOUTUBE_REFRESH_TOKEN) — it comes after the first connect.",
];

const INSTAGRAM_STEPS_HI = [
  "1. Instagram app me apna account Business ya Creator banao — Settings me free me hota hai (personal account se API post nahi hota).",
  "2. Meta for Developers (developers.facebook.com) me app banao aur Instagram product jodo.",
  "3. Long-lived token banao (60 din chalta hai) — iske liye Meta ki screen par tum khud login karoge.",
  "4. INSTAGRAM_ACCESS_TOKEN aur INSTAGRAM_USER_ID ko Vercel env me dalo aur redeploy karo.",
  "5. Phir Zaara me Instagram ka status 'Connected' dikhega — tabhi Reel post hogi, usse pehle sirf draft banega.",
];

const INSTAGRAM_STEPS_EN = [
  "1. Switch your Instagram account to Business or Creator in the Instagram app — it is free (a personal account cannot post through the API).",
  "2. Create an app in Meta for Developers (developers.facebook.com) and add the Instagram product.",
  "3. Create a long-lived token (lasts 60 days) — you log in yourself on Meta's own screen.",
  "4. Put INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_USER_ID in Vercel env and redeploy.",
  "5. Then Instagram shows 'Connected' in Zaara — only then can a Reel be posted; before that, only a draft is made.",
];

const GITHUB_STEPS_HI = [
  "1. GitHub Settings → Developer settings → OAuth Apps me jao, 'New OAuth App' dabao (free hai).",
  "2. Homepage URL apni site ki dalo, aur Authorization callback URL ye dalo: https://zaara-your-smart-personal-ai-assist.vercel.app/api/github/callback",
  "3. Client ID aur Client Secret milenge — inhe Vercel env me GITHUB_CLIENT_ID aur GITHUB_CLIENT_SECRET ke naam se dalo, phir redeploy karo.",
  "4. Phir Zaara me Connectors → GitHub → Connect dabao — GitHub ki apni screen par sign in karo aur Allow karo.",
];

const GITHUB_STEPS_EN = [
  "1. Go to GitHub Settings → Developer settings → OAuth Apps and tap 'New OAuth App' (free).",
  "2. Put your site as the Homepage URL, and this Authorization callback URL: https://zaara-your-smart-personal-ai-assist.vercel.app/api/github/callback",
  "3. Put the Client ID and Client Secret in Vercel env as GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET, then redeploy.",
  "4. Then in Zaara go to Connectors → GitHub → tap Connect — sign in on GitHub's own screen and tap Allow.",
];

const TELEGRAM_STEPS_HI = [
  "1. Telegram me @BotFather ko kholo aur /newbot bhejo — bot ka naam aur username do, free me token milega.",
  "2. Token ko Vercel env me TELEGRAM_BOT_TOKEN ke naam se dalo aur redeploy karo.",
  "3. Apne bot ko Telegram me /start bhejo — tabhi Zaara us chat me alert bhej payegi (Telegram ka rule hai).",
];

const TELEGRAM_STEPS_EN = [
  "1. Open @BotFather in Telegram and send /newbot — give the bot a name and username, and you get a free token.",
  "2. Put the token in Vercel env as TELEGRAM_BOT_TOKEN and redeploy.",
  "3. Send /start to your bot in Telegram — only then can Zaara send alerts to that chat (Telegram's rule).",
];

const WHATSAPP_STEPS_HI = [
  "1. Meta Business app me WhatsApp product jodo aur Business number banao (Meta ka rule hai).",
  "2. WHATSAPP_TOKEN aur WHATSAPP_PHONE_NUMBER_ID ko Vercel env me dalo aur redeploy karo.",
  "3. Sach ye hai: test mode me message sirf registered number par jata hai — sabko bhejne ke liye Meta Business verification chahiye.",
];

const WHATSAPP_STEPS_EN = [
  "1. Add the WhatsApp product in your Meta Business app and create a Business number (Meta's rule).",
  "2. Put WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID in Vercel env and redeploy.",
  "3. Honestly: in test mode a message only goes to a registered number — sending to everyone needs Meta Business verification.",
];

const WEBHOOK_STEPS_HI = [
  "1. Iske liye koi setup nahi chahiye — Connectors → Custom Webhooks me naam aur apne tool ka URL dalo.",
  "2. Test dabao — Zaara ek test event bhej kar batayegi ki tumhara URL kaam karta hai ya nahi.",
];

const WEBHOOK_STEPS_EN = [
  "1. No setup is needed — in Connectors → Custom Webhooks, add a name and your tool's URL.",
  "2. Tap Test — Zaara sends a test event and tells you whether your URL works.",
];

function joinGuide(
  titleHi: string,
  titleEn: string,
  stepsHi: string[],
  stepsEn: string[],
  locale: Locale,
): string {
  if (locale === "hi") {
    return `${titleHi}\n\n${stepsHi.join("\n")}\n\n${NEVER_SHARE_HI}`;
  }
  return `${titleEn}\n\n${stepsEn.join("\n")}\n\n${NEVER_SHARE_EN}`;
}

/** Full guide text for one connector, in the user's language. */
export function formatConnectGuide(kind: ConnectGuideKind, locale: Locale): string {
  switch (kind) {
    case "google":
      return joinGuide(
        "🔧 Google setup — step by step (Gmail + Calendar + Drive + YouTube, ek hi OAuth client):",
        "🔧 Google setup — step by step (Gmail + Calendar + Drive + YouTube, one OAuth client):",
        GOOGLE_STEPS_HI,
        GOOGLE_STEPS_EN,
        locale,
      );
    case "youtube":
      return joinGuide(
        "▶️ YouTube connect — step by step:",
        "▶️ YouTube connect — step by step:",
        [
          ...GOOGLE_STEPS_HI.slice(0, 3),
          "4. YouTube Data API v3 enable karna sabse zaroori hai — bina iske upload nahi hoga.",
          ...GOOGLE_STEPS_HI.slice(3),
        ],
        [
          ...GOOGLE_STEPS_EN.slice(0, 3),
          "4. Enabling YouTube Data API v3 matters most — without it, no upload works.",
          ...GOOGLE_STEPS_EN.slice(3),
        ],
        locale,
      );
    case "gmail":
      return joinGuide(
        "📧 Gmail connect — step by step (Google setup hi hai):",
        "📧 Gmail connect — step by step (it is the same Google setup):",
        GOOGLE_STEPS_HI,
        GOOGLE_STEPS_EN,
        locale,
      );
    case "drive":
      return joinGuide(
        "📁 Google Drive connect — step by step (Google setup hi hai, bas Drive API bhi enable karo):",
        "📁 Google Drive connect — step by step (same Google setup, just also enable the Drive API):",
        GOOGLE_STEPS_HI,
        GOOGLE_STEPS_EN,
        locale,
      );
    case "calendar":
      return joinGuide(
        "📅 Google Calendar connect — step by step (Google setup hi hai, bas Calendar API bhi enable karo):",
        "📅 Google Calendar connect — step by step (same Google setup, just also enable the Calendar API):",
        GOOGLE_STEPS_HI,
        GOOGLE_STEPS_EN,
        locale,
      );
    case "instagram":
      return joinGuide(
        "📸 Instagram connect — step by step:",
        "📸 Instagram connect — step by step:",
        INSTAGRAM_STEPS_HI,
        INSTAGRAM_STEPS_EN,
        locale,
      );
    case "github":
      return joinGuide(
        "🐙 GitHub connect — step by step:",
        "🐙 GitHub connect — step by step:",
        GITHUB_STEPS_HI,
        GITHUB_STEPS_EN,
        locale,
      );
    case "telegram":
      return joinGuide(
        "✈️ Telegram connect — step by step:",
        "✈️ Telegram connect — step by step:",
        TELEGRAM_STEPS_HI,
        TELEGRAM_STEPS_EN,
        locale,
      );
    case "whatsapp":
      return joinGuide(
        "💬 WhatsApp connect — step by step:",
        "💬 WhatsApp connect — step by step:",
        WHATSAPP_STEPS_HI,
        WHATSAPP_STEPS_EN,
        locale,
      );
    case "webhooks":
      return joinGuide(
        "🧩 Custom Webhooks connect — step by step:",
        "🧩 Custom Webhooks connect — step by step:",
        WEBHOOK_STEPS_HI,
        WEBHOOK_STEPS_EN,
        locale,
      );
  }
}

const GUIDE_WORDS: { kind: ConnectGuideKind; words: string[] }[] = [
  {
    kind: "youtube",
    words: [
      "youtube connect", "youtube setup", "youtube kaise", "youtube jodein", "youtube jodu",
      "youtube jodna", "youtube ko connect", "youtube connect kaise", "youtube connect karna",
      "youtube connect karo", "youtube connect kar do", "youtube connect karun", "youtube ko kaise",
      "youtube login", "youtube sign in", "youtube ka connect",
    ],
  },
  {
    kind: "gmail",
    words: [
      "gmail connect", "gmail setup", "gmail kaise", "gmail jodein", "gmail jodu",
      "gmail ko connect", "mail connect", "gmail connect kaise", "gmail connect karna",
      "gmail connect karo", "gmail connect kar do", "gmail connect karun", "gmail ko kaise",
      "gmail login", "gmail sign in", "mera gmail connect", "meri gmail connect",
    ],
  },
  {
    kind: "instagram",
    words: [
      "instagram connect", "instagram setup", "instagram kaise", "instagram jodein", "instagram jodu",
      "insta connect", "meta setup", "meta app", "instagram connect kaise", "instagram connect karna",
      "instagram connect karo", "instagram ko kaise", "instagram login",
    ],
  },
  {
    kind: "github",
    words: [
      "github connect", "github setup", "github kaise", "github jodein", "github jodu",
      "github connect kaise", "github connect karna", "github connect karo", "github ko kaise",
      "github login",
    ],
  },
  {
    kind: "telegram",
    words: [
      "telegram connect", "telegram setup", "telegram kaise", "telegram bot", "botfather",
      "telegram connect kaise", "telegram connect karna", "telegram connect karo",
    ],
  },
  {
    kind: "whatsapp",
    words: [
      "whatsapp connect", "whatsapp setup", "whatsapp kaise", "whatsapp jodein", "whatsapp business",
      "whatsapp connect kaise", "whatsapp connect karna", "whatsapp connect karo",
    ],
  },
  {
    kind: "drive",
    words: [
      "drive connect", "drive setup", "drive kaise", "drive jodein", "google drive connect",
      "drive connect kaise", "drive connect karna", "drive connect karo", "drive ko kaise",
    ],
  },
  {
    kind: "calendar",
    words: [
      "calendar connect", "calendar setup", "calendar kaise", "calendar jodein", "google calendar connect",
      "calendar connect kaise", "calendar connect karna", "calendar connect karo",
    ],
  },
  {
    kind: "webhooks",
    words: ["webhook connect", "webhook setup", "webhook kaise", "zapier connect", "custom webhook"],
  },
  {
    kind: "google",
    words: [
      "google setup", "google connect", "google cloud", "oauth", "client id", "client secret",
      "vercel env", "redirect uri", "setup kaise", "connect kaise", "kaise jodein", "kaise jodu",
      "kaise connect", "connect karna hai", "setup karna hai", "गूगल सेटअप", "कनेक्ट कैसे",
      "सेटअप कैसे", "कैसे जोड़ें", "कैसे जोडूं", "कनेक्ट कैसे करें", "सेटअप कैसे करें",
      "connect kaise karein", "connect kaise karun", "connect kaise karu", "connect karne ka tarika",
      "setup kaise karein", "setup kaise karun", "setup kaise karu", "kaise setup karein",
      "kaise setup karun", "connect karo", "connect kar do", "jodna hai", "jod do", "login kaise",
      "sign in kaise", "kaise jodun", "kaise jodo",
    ],
  },
];

/**
 * Token fallback — FIX (live flakiness 2026-12-10 08:53 IST): the
 * phrase list alone is brittle against new wordings. If the message
 * names a connector AND a connect/setup verb, it is a guide question,
 * whatever the exact wording ("mera gmail connect karo", "youtube ko
 * kaise jodu", ...). Specific connectors first, generic Google last.
 * Deliberately NOT matched: upload/post/pack/analytics words — so
 * "youtube par upload karo" stays a publish request, and "mere channel
 * ka haal batao" stays analytics.
 */
const CONNECTOR_TOKENS: { kind: ConnectGuideKind; tokens: string[] }[] = [
  { kind: "youtube", tokens: ["youtube", "you tube", "yt"] },
  { kind: "gmail", tokens: ["gmail", "mail", "ईमेल", "मेल"] },
  { kind: "instagram", tokens: ["instagram", "insta"] },
  { kind: "github", tokens: ["github"] },
  { kind: "telegram", tokens: ["telegram"] },
  { kind: "whatsapp", tokens: ["whatsapp"] },
  { kind: "drive", tokens: ["drive", "google drive"] },
  { kind: "calendar", tokens: ["calendar"] },
  { kind: "webhooks", tokens: ["webhook", "zapier"] },
  { kind: "google", tokens: ["google", "oauth", "client id", "client secret", "vercel"] },
];
const CONNECT_VERBS = [
  "connect", "setup", "set up", "jod", "जोड़", "जोड", "link", "login", "sign in",
  "oauth", "कनेक्ट", "सेटअप", "जुड़",
];

/**
 * Does this message ask HOW to connect / set something up?
 * Specific connectors first (YouTube/Gmail/Instagram…), generic
 * Google/setup last — so "YouTube connect kaise karein" gives the
 * YouTube guide, not the generic one. Returns null for anything
 * else (e.g. "youtube par upload karo" is a publish request, not a
 * guide question — it has no "connect/setup/kaise" in it).
 */
/**
 * Analytical/framework words — FIX (live failure 2026-12-12): a long
 * Benford's Law forensic prompt got the YouTube connect guide instead
 * of an answer. Substring tokens ("yt" inside "analytics", "mail"
 * inside other words) plus generic phrases ("setup kaise", "jod do")
 * hijacked a prompt that never asked to connect anything. A guide is
 * only for an explicit, short connect/setup ask.
 */
const ANALYTICAL_VETO = [
  "benford", "forensic", "framework", "simulation", "analyse", "analyze",
  "analysis", "dataset", "audit", "first principles", "protein",
  "cybersecurity", "chart", "graph", "python", "algorithm", "entropy",
  "scatter", "hypothesis", "research", "विज्ञान", "विश्लेषण",
];

/** Whole-word match for Latin tokens ("yt" must not fire in "analytics"). */
function hasToken(lower: string, token: string): boolean {
  if (/^[a-z0-9 ]+$/.test(token)) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`).test(lower);
  }
  return lower.includes(token);
}

export function detectConnectGuideIntent(text: string): ConnectGuideKind | null {
  const raw = (text ?? "").trim();
  const lower = raw.toLowerCase();
  if (!lower) return null;
  // Long analytical/framework prompts are answered, never hijacked
  // into a connect guide — unless they are ALSO a short explicit ask.
  const analytical = ANALYTICAL_VETO.some((w) => lower.includes(w));
  if (raw.length > 280 || (analytical && raw.length > 120)) return null;
  for (const entry of GUIDE_WORDS) {
    // Generic Google phrases ("setup kaise", "jod do", "login kaise")
    // only count in a short message with no analytical content.
    if (entry.kind === "google" && (raw.length > 160 || analytical)) continue;
    if (entry.words.some((w) => lower.includes(w))) return entry.kind;
  }
  // Token fallback: connector name (whole word) + connect/setup verb,
  // short messages only.
  if (raw.length <= 200 && !analytical) {
    const hasVerb = CONNECT_VERBS.some((v) => hasToken(lower, v) || lower.includes(v));
    if (hasVerb) {
      for (const entry of CONNECTOR_TOKENS) {
        if (entry.tokens.some((tok) => hasToken(lower, tok))) return entry.kind;
      }
    }
  }
  return null;
}
