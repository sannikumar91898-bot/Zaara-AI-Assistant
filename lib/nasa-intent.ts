/**
 * NASA intent detection — pure word lists, no network, no key, no
 * server imports, so the chat UI (client) and the server can both
 * use it. This is the single source of truth for "the user is asking
 * for live NASA data" (APOD / NeoWs / DONKI / EONET), plus two
 * deterministic guide answers: satellite tracking (honest: not
 * available) and a general NASA menu.
 *
 * ROUTING FIX 2026-12-13: "aaj ki NASA photo dikhao" contains the
 * image noun "photo" + the imperative "dikhao", so the fal.ai
 * photo/video intent matched it and Zaara asked SANNI to upload his
 * own photo instead of fetching NASA's Astronomy Picture of the Day
 * — even though NASA_API_KEY was live (configured: true). NASA
 * intent must therefore WIN over fal/video and image generation:
 * lib/fal-intent.ts and lib/image-gen.ts consult this detector
 * first, and the chat route runs the NASA branch before the fal
 * guard. A plain own-photo request ("meri is photo se video banao")
 * has no NASA words, so it still routes to fal exactly as before.
 *
 * WIDENING FIX 2026-12-14 (SANNI: "satellite/NASA proper nahi bata
 * pa rahi, Gemini se jawab de rahi hai, API se nahi"): he was right.
 * Only 4 narrow Roman command patterns triggered NASA; satellite /
 * upgrah / ISS / general "NASA data lao" / Devanagari asks all fell
 * through to the model, and "नासा की आज की फोटो दिखाओ" was hijacked
 * by fal ("pehle apni photo bhejo"). Now Devanagari triggers work,
 * photo-before-NASA order works, satellite asks get a deterministic
 * honest answer (live tracking/camera does not exist — never let
 * the model improvise it), and general NASA data asks get a menu of
 * the four real doors instead of a model guess.
 */

export type NasaKind = "apod" | "neows" | "donki" | "eonet";
/** Deterministic guide answers — no fetch, never model-improvised. */
export type NasaGuideKind = "satellite" | "menu";

export interface NasaCommand {
  kind: NasaKind | NasaGuideKind;
}

const APOD_RE =
  /(\bapod\b)|(\bnasa\b.{0,40}\b(photo|tasveer|picture|image|pic)\b)|(\b(photo|tasveer|picture|image)\b.{0,40}\bnasa\b)|(\b(aaj|today|daily)\b.{0,30}\b(nasa|antariksh|space)\b.{0,20}\b(photo|tasveer|picture)\b)|(\bastronomy picture\b)|(नासा.{0,30}(फोटो|तस्वीर|चित्र))|((फोटो|तस्वीर|चित्र).{0,30}नासा)|(आज की.{0,20}(अंतरिक्ष|नासा).{0,20}(फोटो|तस्वीर))/i;
const NEOWS_RE =
  /(\bneows\b)|(\basteroid\b.{0,50}\b(paas|near|close|aa raha|aane|approach|today|aaj|dikhao|show|list|batao)\b)|(\b(paas|near|close)\b.{0,30}\basteroid\b)|(\bnear[- ]earth\b.{0,30}\b(object|asteroid|dikhao|show|list)\b)|(क्षुद्रग्रह.{0,40}(पास|आ रहा|दिखाओ|बताओ|आज))|((पास|नज़दीक).{0,30}क्षुद्रग्रह)/i;
const DONKI_RE =
  /(\bdonki\b)|(\bspace weather\b)|(\bantariksh mausam\b)|(\bsolar (flare|storm)\b.{0,40}\b(aaj|today|latest|taaza|dikhao|show|batao|haal)\b)|(\b(aaj|today|latest)\b.{0,30}\bsolar\b)|(अंतरिक्ष मौसम)|(सौर (तूफान|ज्वाला).{0,40}(आज|दिखाओ|बताओ|हाल|ताज़ा))/i;
const EONET_RE =
  /(\beonet\b)|(\bearth events?\b)|(\bdharti\b.{0,30}\b(ghatna|event|haal)\b)|(\b(natural|prakritik)\b.{0,20}\b(events?|ghatna)\b.{0,30}\b(aaj|today|latest|dikhao|show|list|batao)\b)|((धरती|पृथ्वी).{0,30}(घटना|हाल))|(प्राकृतिक घटना.{0,30}(आज|दिखाओ|बताओ))/i;
const SATELLITE_RE =
  /(\b(satellite|satelite|upgrah|iss|space station)\b|उपग्रह|सैटेलाइट|अंतरिक्ष स्टेशन).{0,60}(\b(kahan|kaha|where|live|position|location|status|connection|connect|camera|view|data|dikhao|show|batao|lao|abhi|track|tracking)\b|कहाँ|कहां|लाइव|कैमरा|स्थिति|दिखाओ|बताओ|अभी)|(live|abhi|लाइव|अभी).{0,30}(\b(satellite|upgrah|iss)\b|उपग्रह|सैटेलाइट)/i;
const MENU_RE =
  /(\bnasa\b.{0,40}\b(data|khabar|news|latest|taaza|jankari|info|update)\b)|(\b(latest|taaza|aaj ka|aaj ki)\b.{0,25}\bnasa\b)|(\bnasa se\b.{0,25}\b(data|lao|le aao|dikhao|batao)\b)|(नासा.{0,40}(डेटा|खबर|जानकारी|ताज़ा|लेटेस्ट))|((ताज़ा|आज की|आज का).{0,25}नासा)/i;
/** Pure explanation asks stay with the model — no deterministic hijack. */
const EXPLAIN_ONLY_RE = /\b(kya hota|kya hai|matlab|meaning|what is|explain|samjhao)\b|क्या होता|क्या है|समझाओ/i;
/** …unless the same message also asks to SEE/fetch the data. */
const ACTION_RE =
  /\b(dikhao|show|batao|lao|le aao|data|khabar|latest|taaza|photo|tasveer|haal|list)\b|दिखाओ|बताओ|डेटा|खबर|फोटो|तस्वीर|हाल/i;

export function detectNasaCommand(text: string): NasaCommand | null {
  const t = text ?? "";
  if (!t.trim()) return null;
  if (EXPLAIN_ONLY_RE.test(t) && !ACTION_RE.test(t)) return null;
  if (APOD_RE.test(t)) return { kind: "apod" };
  if (NEOWS_RE.test(t)) return { kind: "neows" };
  if (DONKI_RE.test(t)) return { kind: "donki" };
  if (EONET_RE.test(t)) return { kind: "eonet" };
  if (SATELLITE_RE.test(t)) return { kind: "satellite" };
  if (MENU_RE.test(t)) return { kind: "menu" };
  return null;
}

/**
 * Deterministic guide replies for satellite/menu asks. Honest about
 * what does not exist (live satellite position/camera/control),
 * warm about what does (the four real NASA doors). No fetch, no
 * invented data, same answer every time — the model never
 * improvises this boundary.
 */
export function formatNasaGuideReply(
  kind: NasaGuideKind,
  locale: string,
): string {
  const hi = locale === "hi";
  const credit = "Researcher: Sanni Thakur | Assisted by Zaara AI";
  if (kind === "satellite") {
    return hi
      ? `Suno, imaandaari se bata rahi hoon — kisi satellite ya ISS ki live position, live camera view, ya satellite control mere paas abhi nahi hai, aur main andaza laga kar galat jagah nahi bataungi. 🛰️\nLekin NASA ka asli data main abhi laa sakti hoon, inme se jo chaho bolo:\n• "aaj ki NASA photo dikhao" — aaj ki antariksh tasveer\n• "asteroid paas aa raha hai" — Dharti ke paas wale asteroid\n• "space weather" — Sooraj ki taaza khabar\n• "earth events" — satellite se dekhi gayi Dharti ki ghatnayein\n${credit}`
      : `Honestly: I do not have any satellite or ISS live position, live camera view, or satellite control yet, and I will not guess a wrong location. 🛰️\nBut I can fetch real NASA data right now — just say:\n• "aaj ki NASA photo dikhao" — today's space picture\n• "asteroid paas aa raha hai" — asteroids near Earth\n• "space weather" — the Sun's latest notes\n• "earth events" — Earth events seen from satellites\n${credit}`;
  }
  return hi
    ? `NASA se main 4 tarah ka asli live data laa sakti hoon — jo chahiye, wahi bolo:\n🌌 "aaj ki NASA photo dikhao" — aaj ki antariksh tasveer (APOD)\n☄️ "asteroid paas aa raha hai" — aaj Dharti ke paas wale asteroid\n🌞 "space weather" — Sooraj ki taaza khabar\n🌍 "earth events" — satellite se dekhi gayi Dharti ki ghatnayein\n${credit}`
    : `I can fetch 4 kinds of real live NASA data — just say which one:\n🌌 "aaj ki NASA photo dikhao" — today's space picture (APOD)\n☄️ "asteroid paas aa raha hai" — asteroids near Earth today\n🌞 "space weather" — the Sun's latest notes\n🌍 "earth events" — Earth events seen from satellites\n${credit}`;
}
