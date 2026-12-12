import type { Locale } from "@/lib/types";
/**
 * Zaara content engine — Full Advanced build.
 *
 * Daily YouTube Shorts + Instagram Reels packs, built deterministically
 * (no provider key needed): ideas, scripts, titles, descriptions,
 * captions, hashtags, posting calendar. One script works for both
 * platforms — YouTube Shorts and Instagram Reels are the same video.
 *
 * Honest limits: Zaara writes the pack, she does NOT shoot/edit the
 * video, and she does NOT post it herself until SANNI connects the
 * account once (see lib/publish.ts) and approves the pack. No fake
 * views/subs are ever claimed here.
 *
 * No "@/..." imports — type-checkable and smoke-testable alone.
 */

export interface ContentPackItem {
  /** "YouTube Short" or "Instagram Reel" */
  kind: "short" | "reel";
  /** e.g. "Kundli Matching" */
  topic: string;
  /** Hook — first 2 seconds, on screen + spoken. */
  hook: string;
  /** 15–30 second script, Hinglish. */
  script: string;
  /** Video title (YouTube) / cover text (Reel). */
  title: string;
  /** Description (YouTube) or caption (Instagram). */
  description: string;
  hashtags: string[];
  /** First comment to pin. */
  pinnedComment: string;
  /** Thumbnail / cover text (max 5 words). */
  thumbnailText: string;
  /** Suggested posting slot, IST. */
  bestTime: string;
}

export interface ContentPack {
  date: string;
  items: ContentPackItem[];
  /** What to do with the pack, in one line. */
  note: string;
}

interface TopicIdea {
  topic: string;
  hook: string;
  script: string;
  title: string;
  thumbnailText: string;
}

/** SANNI's winning angle: shaadi / kundli matching / rashifal. */
const TOPIC_IDEAS: TopicIdea[] = [
  {
    topic: "Kundli Matching — Shaadi",
    hook: "Shaadi se pehle kundli milan — ek galti, poori zindagi?",
    script:
      "Shaadi se pehle kundli milan karwana sirf rasm nahi hai. Guna milan batata hai — soch, paisa, sehat aur khushi kitni milegi. 36 me se 18 se zyada guna ho to rishta mazboot mana jata hai. Apni aur apne partner ki kundli free me milao — link bio me hai, GitaTalk par.",
    title: "Shaadi Se Pehle Kundli Milan Kyun Zaroori Hai? | Free Matching",
    thumbnailText: "Kundli Milan = Happy Shaadi?",
  },
  {
    topic: "Manglik Dosh",
    hook: "Manglik ho? Ghabrao mat — pehle ye suno!",
    script:
      "Manglik dosh ka matlab shaadi nahi hogi, ye bilkul nahi hai. Manglik dosh ke upay hain — hanuman ji ki puja, daan, aur sahi samay par shaadi. Manglik log mehnati aur himmat wale hote hain. Apna manglik dosh free me check karo — GitaTalk par.",
    title: "Manglik Dosh Kya Hai? Upay + Sach | Free Check",
    thumbnailText: "Manglik? Ghabrao Mat!",
  },
  {
    topic: "Aaj Ka Rashifal",
    hook: "Aaj tumhari rashi kya kehti hai? 30 second me suno!",
    script:
      "Aaj ka din tumhare liye khaas hai. Kaam me aage badhne ka samay hai, par jaldbazi mat karo. Paisa aane ke yog hain, par kharcha bhi sambhal kar karo. Apni rashi ka poora rashifal free me padho — GitaTalk par, roz subah.",
    title: "Aaj Ka Rashifal | Free Daily Horoscope",
    thumbnailText: "Aaj Ka Rashifal",
  },
  {
    topic: "Love Matching",
    hook: "Tum dono ki jodi kitni perfect hai?",
    script:
      "Pyaar me sirf dil nahi, kundli bhi bolti hai. Love matching batata hai — tum dono ki soch kitni milti hai, jhagda kitna hoga, aur saath kitna lamba chalega. Apna love matching free me karo — GitaTalk par, abhi.",
    title: "Love Matching FREE | Tum Dono Ki Jodi Kaisi Hai?",
    thumbnailText: "Love Match Kitna %?",
  },
  {
    topic: "Shani Sade Sati",
    hook: "Shani ki Sade Sati chal rahi hai? Ye 3 upay karo!",
    script:
      "Shani ki Sade Sati se darne ki zaroorat nahi hai. Shani mehnat ka phal deta hai — jo mehnat karega, use aage badhayega. Har Shanivar tel daan karo, bado ka samman karo, aur sach bolo. Apni Sade Sati free me check karo — GitaTalk par.",
    title: "Shani Sade Sati Ke Upay | Darne Ki Zaroorat Nahi",
    thumbnailText: "Sade Sati? 3 Upay",
  },
  {
    topic: "Kundli Me Kaal Sarp Dosh",
    hook: "Kaal Sarp Dosh hai? Pehle sach jaano!",
    script:
      "Kaal Sarp Dosh ka naam sunte hi log ghabra jate hain, par ye har kundli me khatra nahi hota. Iska asar tab hota hai jab grah ek taraf bandh jayein. Upay hain — Shiv puja aur daan. Apni kundli free me banao aur check karo — GitaTalk par.",
    title: "Kaal Sarp Dosh — Sach + Upay | Free Kundli",
    thumbnailText: "Kaal Sarp: Sach Kya?",
  },
];

const BEST_TIMES = ["subah 8 baje", "dopahar 1 baje", "shaam 7 baje"];
const HASHTAGS = ["#kundli", "#rashifal", "#astrology", "#shaadi", "#gitatalk", "#hindu", "#jyotish", "#free"];

/** Day-of-year rotation so every day's pack is a different topic. */
function dayIndex(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / 86400000);
}

function toPackItem(idea: TopicIdea, kind: "short" | "reel", time: string): ContentPackItem {
  const base = kind === "short" ? "YouTube Short" : "Instagram Reel";
  return {
    kind,
    topic: idea.topic,
    hook: idea.hook,
    script: idea.script,
    title: idea.title,
    description:
      kind === "short"
        ? `${idea.script}\n\nFree kundli, matching aur rashifal — GitaTalk par: gitatalk.in\n${HASHTAGS.join(" ")}`
        : `${idea.script}\n\nFree kundli + matching — link in bio, GitaTalk ✨\n${HASHTAGS.join(" ")}`,
    hashtags: HASHTAGS,
    pinnedComment:
      "Apni rashi ya kundli free me check karo — gitatalk.in par. Comment me apni rashi likho, main bataungi aaj kya khaas hai! ❤️",
    thumbnailText: idea.thumbnailText,
    bestTime: time,
  };
}

/** Today's pack: 2 Shorts + 1 Reel (same scripts, two platforms). */
export function buildContentPack(date = new Date()): ContentPack {
  const idx = dayIndex(date);
  const first = TOPIC_IDEAS[idx % TOPIC_IDEAS.length];
  const second = TOPIC_IDEAS[(idx + 2) % TOPIC_IDEAS.length];
  const third = TOPIC_IDEAS[(idx + 4) % TOPIC_IDEAS.length];
  const dateStr = date.toISOString().slice(0, 10);
  return {
    date: dateStr,
    items: [
      toPackItem(first, "short", BEST_TIMES[0]),
      toPackItem(second, "short", BEST_TIMES[2]),
      toPackItem(third, "reel", BEST_TIMES[1]),
    ],
    note: "Ek script, do platform — Shorts aur Reels me wahi video chalega. Pehle SANNI approve kare, phir post kare.",
  };
}

/** Format one pack as a chat reply (Hindi default, English when asked). */
export function formatContentPack(pack: ContentPack, locale: Locale): string {
  const lines: string[] = [];
  lines.push(
    locale === "hi"
      ? `🎬 Aaj ka Content Pack — ${pack.date}`
      : `🎬 Today's Content Pack — ${pack.date}`,
  );
  pack.items.forEach((item, i) => {
    lines.push("");
    lines.push(`${i + 1}. ${item.kind === "short" ? "YouTube Short" : "Instagram Reel"} — ${item.topic} (${item.bestTime})`);
    lines.push(`Hook: ${item.hook}`);
    lines.push(`Script: ${item.script}`);
    lines.push(`Title: ${item.title}`);
    lines.push(`Thumbnail: ${item.thumbnailText}`);
    lines.push(`Hashtags: ${item.hashtags.join(" ")}`);
  });
  lines.push("");
  lines.push(pack.note);
  lines.push(
    locale === "hi"
      ? "Post karne se pehle bata do — kaunsa video pehle banau? Video shoot/edit tumhe karna hai, script aur caption maine de diya hai."
      : "Before posting, tell me — which video first? You shoot/edit the video; I've given the script and caption.",
  );
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Intent detection                                                    */
/* ------------------------------------------------------------------ */

const CONTENT_WORDS = [
  "content pack", "youtube pack", "reel pack", "aaj ka pack",
  "shorts pack", "video ideas", "video idea", "reel idea", "reels banao",
  "shorts banao", "aaj ka youtube", "aaj ka reel", "content banao",
  "content ideas", "video script", "script banao", "title banao",
];
const ANALYTICS_WORDS = [
  "channel ka haal", "channel ka haal batao", "mere channel", "channel stats",
  "kitne subscriber", "kitne views", "analytics", "growth batao",
  "channel kaisa chal", "channel ki growth",
];

export type ContentIntent = "youtube-pack" | "reel-pack" | "content-pack" | null;

export function detectContentIntent(text: string): ContentIntent {
  const lower = (text ?? "").toLowerCase();
  if (!lower.trim() || lower.length > 300) return null;
  if (lower.includes("youtube pack") || lower.includes("aaj ka youtube") || lower.includes("shorts pack") || lower.includes("shorts banao")) return "youtube-pack";
  if (lower.includes("reel pack") || lower.includes("aaj ka reel") || lower.includes("reels banao")) return "reel-pack";
  if (CONTENT_WORDS.some((w) => lower.includes(w))) return "content-pack";
  return null;
}

export function detectAnalyticsIntent(text: string): boolean {
  const raw = (text ?? "").trim();
  const lower = raw.toLowerCase();
  // FIX (2026-12-12): the bare word "analytics" inside a long
  // Benford forensic prompt hijacked it into channel analytics.
  // Channel analytics is a short ask about HIS channel.
  if (raw.length > 200) return false;
  if (/(benford|forensic|framework|simulation|dataset|audit|python|algorithm)/.test(lower)) return false;
  if (lower.includes("analytics") && !/(channel|youtube|instagram|subscriber|views)/.test(lower)) {
    return false;
  }
  return ANALYTICS_WORDS.some((w) => lower.includes(w));
}

/* ------------------------------------------------------------------ */
/* Channel analytics — honest, from what is actually known             */
/* ------------------------------------------------------------------ */

export interface ChannelSummaryInput {
  locale: Locale;
  /** Facts the user told Zaara (channel stats, if any). */
  memories?: { key: string; value: string }[];
}

/**
 * Channel summary. It NEVER invents subscriber/view numbers: if no
 * stats are in the memories and no account is connected, it says so
 * plainly and lists the YPP thresholds to aim for instead.
 */
export function buildChannelSummary(input: ChannelSummaryInput): string {
  const hi = input.locale === "hi";
  const memories = input.memories ?? [];
  const statFacts = memories.filter((m) => /subscriber|subs|views|watch|channel/i.test(m.key + " " + m.value));
  const lines: string[] = [];
  lines.push(hi ? "📊 Channel ka haal" : "📊 Channel summary");
  if (statFacts.length > 0) {
    lines.push(hi ? "Tumne jo bataya tha, uske hisab se:" : "From what you told me:");
    for (const f of statFacts.slice(0, 5)) lines.push(`- ${f.value}`);
  } else {
    lines.push(
      hi
        ? "Live subscriber/views abhi nahi pata — YouTube/Instagram account connect nahi hai. Tum mujhe aaj ke numbers bata do (jaise 'mere 15 subscriber ho gaye'), main yaad rakh lungi aur kal se track karungi."
        : "I don't know the live subscriber/view numbers yet — no YouTube/Instagram account is connected. Tell me today's numbers (e.g. 'I have 15 subscribers now') and I'll remember and track them from tomorrow.",
    );
  }
  lines.push("");
  lines.push(
    hi
      ? "YouTube Partner Program tak ka rasta:\n• Fan funding: 500 subscribers + 3,000 watch hours / 3M Shorts views (90 din)\n• Ads: 1,000 subscribers + 4,000 watch hours / 10M Shorts views (90 din) — 1 Feb 2027 se 8,000 hours / 20M views\n• Roz 2-3 Shorts/Reels, wahi shaadi-kundli angle — consistency hi growth hai."
      : "Road to YouTube Partner Program:\n• Fan funding: 500 subscribers + 3,000 watch hours / 3M Shorts views (90 days)\n• Ads: 1,000 subscribers + 4,000 watch hours / 10M Shorts views (90 days) — from 1 Feb 2027: 8,000 hours / 20M views\n• 2-3 Shorts/Reels a day, same shaadi-kundli angle — consistency is growth.",
  );
  return lines.join("\n");
}
