/**
 * NASA intent detection — pure word lists, no network, no key, no
 * server imports, so the chat UI (client) and the server can both
 * use it. This is the single source of truth for "the user is asking
 * for live NASA data" (APOD / NeoWs / DONKI / EONET).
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
 */

export type NasaKind = "apod" | "neows" | "donki" | "eonet";

export interface NasaCommand {
  kind: NasaKind;
}

const APOD_RE =
  /(\bapod\b)|(\bnasa\b.{0,40}\b(photo|tasveer|picture|image|pic)\b)|(\b(aaj|today|daily)\b.{0,30}\b(nasa|antariksh|space)\b.{0,20}\b(photo|tasveer|picture)\b)|(\bastronomy picture\b)/i;
const NEOWS_RE =
  /(\bneows\b)|(\basteroid\b.{0,50}\b(paas|near|close|aa raha|aane|approach|today|aaj|dikhao|show|list|batao)\b)|(\b(paas|near|close)\b.{0,30}\basteroid\b)|(\bnear[- ]earth\b.{0,30}\b(object|asteroid|dikhao|show|list)\b)/i;
const DONKI_RE =
  /(\bdonki\b)|(\bspace weather\b)|(\bantariksh mausam\b)|(\bsolar (flare|storm)\b.{0,40}\b(aaj|today|latest|taaza|dikhao|show|batao|haal)\b)|(\b(aaj|today|latest)\b.{0,30}\bsolar\b)/i;
const EONET_RE =
  /(\beonet\b)|(\bearth events?\b)|(\bdharti\b.{0,30}\b(ghatna|event|haal)\b)|(\b(natural|prakritik)\b.{0,20}\b(events?|ghatna)\b.{0,30}\b(aaj|today|latest|dikhao|show|list|batao)\b)/i;
/** Pure explanation asks stay with the model — no deterministic hijack. */
const EXPLAIN_ONLY_RE = /\b(kya hota|kya hai|matlab|meaning|what is|explain|samjhao)\b/i;

export function detectNasaCommand(text: string): NasaCommand | null {
  const t = text ?? "";
  if (!t.trim() || EXPLAIN_ONLY_RE.test(t)) return null;
  if (APOD_RE.test(t)) return { kind: "apod" };
  if (NEOWS_RE.test(t)) return { kind: "neows" };
  if (DONKI_RE.test(t)) return { kind: "donki" };
  if (EONET_RE.test(t)) return { kind: "eonet" };
  return null;
}
