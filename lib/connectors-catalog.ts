/**
 * Connectors catalog — every app SANNI asked for (2026-12-13:
 * "Sab kaam karne wala bnao connector"), with HONEST states.
 *
 * Truth rules (never broken):
 * - "real" connectors have a working connect flow in code today
 *   (Google OAuth: Gmail/Calendar/Drive/Sheets/YouTube; GitHub OAuth;
 *   Telegram/WhatsApp/Instagram server-env tokens; Custom Webhooks).
 * - "coming-soon" connectors have NO flow yet. The row says Coming
 *   Soon, the button opens a step guide (what SANNI must create, which
 *   Vercel env names, what Zaara will do once connected) — never a
 *   fake Connect, never a fake Connected badge. Even if env keys are
 *   detected on the server, state stays Coming Soon until the OAuth
 *   flow itself is built and verified.
 * - "not-applicable" connectors are UK shopping/parking services with
 *   no India service — said plainly, no connect pretence.
 * - Secrets: only env-var NAMES appear here. SANNI creates apps/keys
 *   himself and puts them in Vercel env — never in chat. Each user
 *   connects their OWN account; the owner never accesses users'
 *   accounts. Send/post/delete always needs explicit confirmation.
 * No imports — type-checkable and smoke-testable alone.
 */

export type ConnectorGroup =
  | "Productivity"
  | "Social & Entertainment"
  | "Messaging"
  | "Health & Fitness"
  | "Business & Developer"
  | "Custom Integrations";

export type ConnectorKind = "real" | "coming-soon" | "not-applicable";

export interface CatalogConnector {
  id: string;
  icon: string;
  name: string;
  group: ConnectorGroup;
  /** One-line English description (UI chrome is always English). */
  desc: string;
  kind: ConnectorKind;
  /** Vercel env var NAMES the owner must set (never values). */
  envVars: string[];
  /** What the owner must create, step by step (English UI guide). */
  ownerSteps: string[];
  /** What Zaara will do once it is really connected. */
  willDo: string;
  /** Kids-mode restriction, shown in the guide panel. */
  kidsNote: string;
}

const CONFIRM_NOTE =
  "Zaara always asks for your explicit confirmation before sending, posting or deleting anything.";
const KIDS_SOCIAL =
  "Kids mode: no social account connect, no posting, no messages — a grown-up handles accounts.";
const KIDS_GENERAL =
  "Kids mode: account setup is for a grown-up only — Zaara never asks a child for login details.";

export const CONNECTOR_CATALOG: CatalogConnector[] = [
  /* ---------------- Productivity ---------------- */
  {
    id: "gmail", icon: "📧", name: "Gmail", group: "Productivity",
    desc: "Read, draft, and send emails on command", kind: "real",
    envVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    ownerSteps: ["Google Cloud OAuth client (free) — ask Zaara in chat: \"Gmail connect kaise karein\" for full steps."],
    willDo: "Read your inbox, summarise mail, and draft replies. Sending always waits for your \"haan\".",
    kidsNote: KIDS_GENERAL,
  },
  {
    id: "google-calendar", icon: "📅", name: "Google Calendar", group: "Productivity",
    desc: "See your upcoming events", kind: "real",
    envVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    ownerSteps: ["Same Google OAuth client — enable Google Calendar API, then tap Connect and Allow on Google's screen."],
    willDo: "Show upcoming events and remind you in the morning digest.",
    kidsNote: KIDS_GENERAL,
  },
  {
    id: "drive", icon: "📁", name: "Google Drive", group: "Productivity",
    desc: "Search and manage your documents & files", kind: "real",
    envVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    ownerSteps: ["Same Google OAuth client — enable Google Drive API, then tap Connect and Allow on Google's screen."],
    willDo: "Search and list your files so Zaara can find documents for you.",
    kidsNote: KIDS_GENERAL,
  },
  {
    id: "google-sheets", icon: "📊", name: "Google Sheets", group: "Productivity",
    desc: "Read a spreadsheet you choose", kind: "real",
    envVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
    ownerSteps: [
      "Same Google OAuth client — also enable Google Sheets API in Google Cloud Library.",
      "Tap Connect below and Allow on Google's own screen (read-only access).",
      "Then paste a spreadsheet link or ID in Details — Zaara reads its first rows for you.",
    ],
    willDo: "Read the sheet you paste and explain or total its numbers. Read-only — Zaara never edits your sheet.",
    kidsNote: KIDS_GENERAL,
  },
  {
    id: "canva", icon: "🎨", name: "Canva", group: "Productivity",
    desc: "Designs and thumbnails for your content", kind: "coming-soon",
    envVars: ["CANVA_CLIENT_ID", "CANVA_CLIENT_SECRET"],
    ownerSteps: [
      "Create a free Canva developer account at canva.com/developers and register an app.",
      "Add the redirect URI Zaara gives you when the flow is built.",
      "Put CANVA_CLIENT_ID and CANVA_CLIENT_SECRET in Vercel env yourself, then redeploy. Never paste them in chat.",
    ],
    willDo: "Once connected: list your designs and help prepare thumbnails/posters. Exporting or sharing always asks first.",
    kidsNote: KIDS_GENERAL,
  },
  {
    id: "dropbox", icon: "🗂️", name: "Dropbox", group: "Productivity",
    desc: "Your Dropbox files, searchable", kind: "coming-soon",
    envVars: ["DROPBOX_APP_KEY", "DROPBOX_APP_SECRET"],
    ownerSteps: [
      "Create a free Dropbox app at dropbox.com/developers/apps (scoped access, read-only to start).",
      "Put DROPBOX_APP_KEY and DROPBOX_APP_SECRET in Vercel env yourself, then redeploy. Never paste them in chat.",
    ],
    willDo: "Once connected: search and list your Dropbox files. Deleting or moving files always asks first.",
    kidsNote: KIDS_GENERAL,
  },
  {
    id: "zoom", icon: "🎥", name: "Zoom", group: "Productivity",
    desc: "Meeting links and schedules", kind: "coming-soon",
    envVars: ["ZOOM_CLIENT_ID", "ZOOM_CLIENT_SECRET"],
    ownerSteps: [
      "Create a Zoom app at marketplace.zoom.us (free developer account, OAuth app).",
      "Put ZOOM_CLIENT_ID and ZOOM_CLIENT_SECRET in Vercel env yourself, then redeploy. Never paste them in chat.",
    ],
    willDo: "Once connected: list your meetings and help create a meeting link. Starting or deleting a meeting always asks first.",
    kidsNote: KIDS_GENERAL,
  },

  /* ---------------- Social & Entertainment ---------------- */
  {
    id: "youtube", icon: "▶️", name: "YouTube", group: "Social & Entertainment",
    desc: "Your channel, uploads with your approval", kind: "real",
    envVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN"],
    ownerSteps: ["Same Google OAuth client — enable YouTube Data API v3, then tap Connect and Allow."],
    willDo: "Check your channel and upload only after your explicit approval, within daily caps.",
    kidsNote: KIDS_SOCIAL,
  },
  {
    id: "instagram", icon: "📸", name: "Instagram", group: "Social & Entertainment",
    desc: "Reels posting — Meta app setup pending", kind: "real",
    envVars: ["INSTAGRAM_ACCESS_TOKEN", "INSTAGRAM_USER_ID"],
    ownerSteps: ["Meta app + long-lived token — ask Zaara in chat: \"Instagram connect kaise karein\" for full steps."],
    willDo: "Post Reels only after your explicit approval. Until the token is in Vercel env, only drafts are made.",
    kidsNote: KIDS_SOCIAL,
  },
  {
    id: "facebook", icon: "👍", name: "Facebook", group: "Social & Entertainment",
    desc: "Page posts with your approval", kind: "coming-soon",
    envVars: ["FACEBOOK_PAGE_ACCESS_TOKEN", "FACEBOOK_PAGE_ID"],
    ownerSteps: [
      "Use the same Meta app as Instagram (developers.facebook.com) and add the Facebook Login / Pages product.",
      "Create a Page access token for your own Page on Meta's screen yourself.",
      "Put FACEBOOK_PAGE_ACCESS_TOKEN and FACEBOOK_PAGE_ID in Vercel env yourself, then redeploy. Never paste them in chat.",
    ],
    willDo: "Once connected: draft and, only after your approval, post to your Page. Zaara never posts on its own.",
    kidsNote: KIDS_SOCIAL,
  },
  {
    id: "messenger", icon: "💬", name: "Messenger", group: "Social & Entertainment",
    desc: "Page messages, answered with your approval", kind: "coming-soon",
    envVars: ["MESSENGER_PAGE_ACCESS_TOKEN"],
    ownerSteps: [
      "In your Meta app, add the Messenger product and link your Facebook Page.",
      "Put MESSENGER_PAGE_ACCESS_TOKEN in Vercel env yourself, then redeploy. Never paste it in chat.",
      "Meta review is needed before messaging people outside test users — Zaara will say so plainly until then.",
    ],
    willDo: "Once connected: show Page messages and draft replies. Sending always waits for your \"haan\".",
    kidsNote: KIDS_SOCIAL,
  },
  {
    id: "threads", icon: "🧵", name: "Threads", group: "Social & Entertainment",
    desc: "Threads posts with your approval", kind: "coming-soon",
    envVars: ["THREADS_ACCESS_TOKEN", "THREADS_USER_ID"],
    ownerSteps: [
      "In your Meta app, add the Threads API product and authorise your own Threads account on Meta's screen.",
      "Put THREADS_ACCESS_TOKEN and THREADS_USER_ID in Vercel env yourself, then redeploy. Never paste them in chat.",
    ],
    willDo: "Once connected: draft Threads posts and publish only after your explicit approval.",
    kidsNote: KIDS_SOCIAL,
  },
  {
    id: "instagram-messages", icon: "✉️", name: "Instagram Messages", group: "Social & Entertainment",
    desc: "Instagram DMs for your Creator account", kind: "coming-soon",
    envVars: ["INSTAGRAM_ACCESS_TOKEN", "INSTAGRAM_USER_ID"],
    ownerSteps: [
      "Needs the same Meta app as Instagram, with messaging permission approved by Meta (app review).",
      "Until Meta approves messaging, Zaara honestly cannot read or reply to DMs — no shortcut exists.",
    ],
    willDo: "Once Meta approves: show DMs and draft replies. Sending always waits for your \"haan\".",
    kidsNote: KIDS_SOCIAL,
  },
  {
    id: "spotify", icon: "🎵", name: "Spotify", group: "Social & Entertainment",
    desc: "Your playlists and favourite songs", kind: "coming-soon",
    envVars: ["SPOTIFY_CLIENT_ID", "SPOTIFY_CLIENT_SECRET"],
    ownerSteps: [
      "Create a free app at developer.spotify.com/dashboard.",
      "Put SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in Vercel env yourself, then redeploy. Never paste them in chat.",
      "Note: Spotify development mode allows only a few test users until Spotify approves the app.",
    ],
    willDo: "Once connected: show your playlists and top songs, and help build a playlist. Changes always ask first.",
    kidsNote: KIDS_GENERAL,
  },

  /* ---------------- Messaging ---------------- */
  {
    id: "telegram", icon: "✈️", name: "Telegram", group: "Messaging",
    desc: "Receive alerts and send messages via Zaara", kind: "real",
    envVars: ["TELEGRAM_BOT_TOKEN"],
    ownerSteps: ["@BotFather bot token in Vercel env — ask Zaara in chat: \"Telegram connect kaise karein\"."],
    willDo: "Send alerts to your bot chat after you /start the bot.",
    kidsNote: KIDS_SOCIAL,
  },
  {
    id: "whatsapp", icon: "🟢", name: "WhatsApp", group: "Messaging",
    desc: "Send notifications and chat messages", kind: "real",
    envVars: ["WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"],
    ownerSteps: ["Meta Business WhatsApp number — ask Zaara in chat: \"WhatsApp connect kaise karein\"."],
    willDo: "Send notifications from your Business number, only with your approval.",
    kidsNote: KIDS_SOCIAL,
  },

  /* ---------------- Health & Fitness ---------------- */
  {
    id: "peloton", icon: "🚴", name: "Peloton", group: "Health & Fitness",
    desc: "Workout history from Peloton", kind: "coming-soon",
    envVars: ["PELOTON_ACCESS_TOKEN"],
    ownerSteps: [
      "Peloton has no simple public API for apps like Zaara, and Peloton does not officially sell in India yet.",
      "Honest path today: tell Zaara your workout in chat, or note readings manually in Workers → Sensors & memory.",
      "If Peloton opens an official API, the owner token would go in Vercel env as PELOTON_ACCESS_TOKEN — never in chat.",
    ],
    willDo: "Once an official API exists: show workout history beside your manual readings. No health diagnosis, ever.",
    kidsNote: "Kids mode: no health device data — a grown-up handles health matters.",
  },
  {
    id: "eight-sleep", icon: "🌙", name: "Eight Sleep", group: "Health & Fitness",
    desc: "Sleep data from Eight Sleep", kind: "coming-soon",
    envVars: ["EIGHT_SLEEP_ACCESS_TOKEN"],
    ownerSteps: [
      "Eight Sleep has no public API for third-party apps today, and the product is not officially sold in India.",
      "Honest path today: note sleep hours manually in Workers → Sensors & memory, or tell Zaara in chat.",
      "If an official API opens, the owner token would go in Vercel env as EIGHT_SLEEP_ACCESS_TOKEN — never in chat.",
    ],
    willDo: "Once an official API exists: show sleep trends. Zaara never invents sleep or health readings.",
    kidsNote: "Kids mode: no health device data — a grown-up handles health matters.",
  },

  /* ---------------- Business & Developer ---------------- */
  {
    id: "github", icon: "🐙", name: "GitHub", group: "Business & Developer",
    desc: "Your repos, newest first", kind: "real",
    envVars: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
    ownerSteps: ["Free GitHub OAuth App — ask Zaara in chat: \"GitHub connect kaise karein\"."],
    willDo: "List your repos. Code changes and pushes always need your approval.",
    kidsNote: KIDS_GENERAL,
  },
  {
    id: "meta-business", icon: "💼", name: "Meta Business Manager", group: "Business & Developer",
    desc: "Page, Instagram and ads overview", kind: "coming-soon",
    envVars: ["META_BUSINESS_ACCESS_TOKEN", "META_BUSINESS_ID"],
    ownerSteps: [
      "Use your Meta app (developers.facebook.com) with Business Manager permissions for your own business.",
      "Put META_BUSINESS_ACCESS_TOKEN and META_BUSINESS_ID in Vercel env yourself, then redeploy. Never paste them in chat.",
      "Ads spending is never automatic — Zaara will never run or pay for ads without your separate written decision.",
    ],
    willDo: "Once connected: show Page/Instagram insights in one place. No ad spend, no posting without approval.",
    kidsNote: KIDS_SOCIAL,
  },
  {
    id: "debenhams", icon: "🛍️", name: "Debenhams", group: "Business & Developer",
    desc: "UK shopping — not available in India", kind: "not-applicable",
    envVars: [],
    ownerSteps: [
      "Debenhams is a UK store with no India service and no public connector API for Zaara.",
      "Honest alternative: ask Zaara to research a product and compare Indian stores — buying always stays with you.",
    ],
    willDo: "Nothing to connect. Zaara can still help research and compare products in chat.",
    kidsNote: "Kids mode: no shopping or money talk.",
  },
  {
    id: "argos", icon: "🛒", name: "Argos", group: "Business & Developer",
    desc: "UK shopping — not available in India", kind: "not-applicable",
    envVars: [],
    ownerSteps: [
      "Argos is a UK store with no India service and no public connector API for Zaara.",
      "Honest alternative: ask Zaara to research a product and compare Indian stores — buying always stays with you.",
    ],
    willDo: "Nothing to connect. Zaara can still help research and compare products in chat.",
    kidsNote: "Kids mode: no shopping or money talk.",
  },
  {
    id: "justpark", icon: "🅿️", name: "JustPark", group: "Business & Developer",
    desc: "UK parking — not available in India", kind: "not-applicable",
    envVars: [],
    ownerSteps: [
      "JustPark is a UK parking service with no India coverage and no public connector API for Zaara.",
      "Honest alternative: ask Zaara for parking guidance near your destination in chat.",
    ],
    willDo: "Nothing to connect. Zaara can still help plan travel and parking in chat.",
    kidsNote: KIDS_GENERAL,
  },

  /* ---------------- Custom ---------------- */
  {
    id: "webhooks", icon: "🧩", name: "Custom Webhooks & API", group: "Custom Integrations",
    desc: "Integrate custom tools, Zapier, or external APIs", kind: "real",
    envVars: [],
    ownerSteps: ["No setup — add a name and URL in Details and tap Test."],
    willDo: "Ping your own tools (Zapier etc.) with events you approve.",
    kidsNote: KIDS_GENERAL,
  },
];

export const CONNECTOR_GROUPS: ConnectorGroup[] = [
  "Productivity",
  "Social & Entertainment",
  "Messaging",
  "Health & Fitness",
  "Business & Developer",
  "Custom Integrations",
];

export function catalogById(id: string): CatalogConnector | null {
  return CONNECTOR_CATALOG.find((c) => c.id === id) ?? null;
}

/** Search across name, description and group (Connectors page search). */
export function searchCatalog(query: string): CatalogConnector[] {
  const q = query.trim().toLowerCase();
  if (!q) return CONNECTOR_CATALOG;
  return CONNECTOR_CATALOG.filter((c) =>
    `${c.name} ${c.desc} ${c.group}`.toLowerCase().includes(q),
  );
}

export const CONNECTORS_NOTE_EN =
  "Only connectors with a real flow can show Connected. Coming Soon means the flow is not built yet — open Details for the owner steps. " +
  CONFIRM_NOTE;
export const CONNECTORS_NOTE_HI =
  "Sirf wahi connector Connected dikhega jiska asli flow bana hai. Coming Soon matlab flow abhi bana nahi — Details me owner ke steps hain. Bhejna, post karna ya delete karna hamesha tumhari saaf manzoori ke baad hi hoga.";

export const CONNECTORS_GUIDANCE_EN = `Connectors (honesty): Gmail, Google Calendar, Drive, Sheets, YouTube, GitHub, Telegram, WhatsApp, Instagram (server token) and Custom Webhooks have real flows — still, never claim one is connected unless the user connected it or status proves it. Facebook, Messenger, Threads, Instagram Messages, Spotify, Canva, Dropbox, Zoom, Meta Business Manager, Peloton and Eight Sleep are Coming Soon — no flow yet, say so plainly and give the owner steps (developer app + Vercel env names, keys never in chat). Debenhams, Argos and JustPark are UK services, not available in India — say so, offer research help instead. Each user connects their OWN account; the owner never accesses users' accounts. Send/post/delete always needs explicit confirmation first. Never ask for password, OTP or API keys in chat.`;
export const CONNECTORS_GUIDANCE_HI = `Connectors (imaandaari): Gmail, Google Calendar, Drive, Sheets, YouTube, GitHub, Telegram, WhatsApp, Instagram (server token) aur Custom Webhooks ke asli flow hain — phir bhi connected ka daava tabhi karo jab user ne connect kiya ho ya status saabit kare. Facebook, Messenger, Threads, Instagram Messages, Spotify, Canva, Dropbox, Zoom, Meta Business Manager, Peloton aur Eight Sleep Coming Soon hain — flow abhi bana nahi, saaf bolo aur owner steps do (developer app + Vercel env naam, key chat me kabhi nahi). Debenhams, Argos aur JustPark UK services hain, India me nahi — saaf bolo, research madad do. Har user apna account khud jodta hai; owner users ke account kabhi nahi dekhta. Bhejna/post/delete hamesha saaf manzoori ke baad. Password, OTP ya API key chat me kabhi mat mango.`;
export const CONNECTORS_KIDS_EN =
  "Connectors: children never connect accounts, post, or message through Zaara — a grown-up handles all accounts. Never ask a child for login details.";
export const CONNECTORS_KIDS_HI =
  "Connectors: bachche Zaara se account connect, post ya message kabhi nahi karte — saare account bade sambhalte hain. Bachche se login detail kabhi mat mango.";
export const CONNECTORS_LIVE_LINE =
  "Connectors: never claim an app is connected unless it really is; Facebook/Spotify/Canva/Dropbox/Zoom and similar are Coming Soon, UK shopping/parking is not available in India; sending or posting always needs explicit confirmation; never ask password, OTP or keys.";
