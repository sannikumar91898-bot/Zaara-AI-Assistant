/**
 * Deep Visual-Knowledge Integration (2026-12-12, SANNI): Vision
 * Engine joined to the Universal Knowledge Base + 5 Core Engines.
 * A photo/video is not surface-described — it is deep-inspected
 * (text, numbers, colours, shapes, abnormalities; video frames/
 * movement/sound where the existing path provides them), mapped
 * to book-level knowledge through the domain router + citation
 * engine (PubMed / arXiv / papers where relevant), and answered
 * with simple-language meaning, next steps, real citations and
 * guardrails.
 *
 * Built ON the existing vision path (photo upload + call camera
 * describeVisionFrame → /api/vision → vision context in chat):
 * - Camera privacy unchanged: frames ephemeral, never stored,
 *   no self-view, kids camera off (components/ChatBox.tsx).
 * - Image/video generation (fal) untouched.
 * - A normal selfie/personal photo stays warm and natural —
 *   no forced expert lecture. Expert mode only when the visual
 *   content really is a report/diagram/machine/crop/document.
 *
 * No "@/..." imports; imports lib/domain-router.ts only, so it
 * is unit-checked alone (scripts/check-copilot.mjs).
 */

import { detectDomain, type DomainId } from "./domain-router";

export type VisualKind =
  | "medical-report"
  | "science-diagram"
  | "agriculture"
  | "machine-electrical"
  | "document"
  | "animal-emotion"
  | "personal"
  | "general";

export interface VisualClassification {
  kind: VisualKind;
  domain: DomainId;
  /** True when Deep Visual Expert mode should engage. */
  expert: boolean;
}

const VISUAL_PATTERNS: { kind: VisualKind; domain: DomainId; re: RegExp }[] = [
  {
    kind: "medical-report",
    domain: "medical",
    re: /blood report|lab report|x-?ray|mri|ultrasound|sonography|ecg|scan report|medical report|prescription|hba1c|hemoglobin|platelet|reference range|report me|meri report|रिपोर्ट/,
  },
  {
    kind: "agriculture",
    domain: "agriculture",
    re: /crop|leaf|patti|patta|fasal|khet|plant disease|peele patte|yellow leaves|keeda|pest|फसल|पत्ती/,
  },
  {
    kind: "machine-electrical",
    domain: "engineering",
    re: /machine|motor|wiring|circuit|electrical|panel|switchboard|pump|generator|inverter|gear|pipeline|मशीन|बिजली/,
  },
  {
    kind: "science-diagram",
    domain: "science",
    re: /diagram|chart|graph|formula|equation|science|physics|chemistry|biology|cell diagram|circuit diagram|आकृति/,
  },
  {
    kind: "document",
    domain: "daily-life",
    re: /document|letter|notice|form|certificate|bill|invoice|kagaz|dastavej|दस्तावेज़/,
  },
];

const ANIMAL_EMOTION_RE =
  /\b(dog|puppy|cat|kitten|bird|parrot|cow|buffalo|goat|horse|cattle|pet|kutta|kutte|billi|panchhi|pakshi|tota|gaay|gay|bhains|bakri|ghoda|jaanvar|janvar)\b/;

const PERSONAL_RE =
  /selfie|my photo|meri photo|mera photo|photo of me|person smiling|expression|mood|khush lag|happy|tired|sad|excited|calm|chehra|face/;

/**
 * Classify visual content from the vision description + the
 * user's words. Expert kinds win over personal; a plain
 * selfie/personal photo is personal (warm, no lecture).
 */
export function classifyVisualContent(
  visionText: string,
  userText = "",
): VisualClassification {
  const combined = `${visionText ?? ""} ${userText ?? ""}`.toLowerCase().trim();
  if (!combined) return { kind: "general", domain: "daily-life", expert: false };
  for (const { kind, domain, re } of VISUAL_PATTERNS) {
    if (re.test(combined)) return { kind, domain, expert: true };
  }
  // Pet/Animal Emotion Translator MVP (2026-12-12): an animal in
  // the photo/video (or the user asking about one) gets the
  // emotion-reading instruction — feeling/need + confidence +
  // uncertainty, Critic reality check, never full translation.
  if (ANIMAL_EMOTION_RE.test(combined)) {
    return { kind: "animal-emotion", domain: "daily-life", expert: true };
  }
  const routed = detectDomain(combined);
  if (routed.primary !== "daily-life" && routed.domains.length >= 1 && !PERSONAL_RE.test(combined)) {
    return { kind: "general", domain: routed.primary, expert: true };
  }
  if (PERSONAL_RE.test(combined)) {
    return { kind: "personal", domain: "daily-life", expert: false };
  }
  return { kind: "general", domain: "daily-life", expert: false };
}

/**
 * Deep Visual Expert instruction appended to the system prompt
 * when expert visual content is present. Personal/general
 * content returns "" — warm natural reply, no forced lecture.
 */
export function visualExpertInstruction(
  classification: VisualClassification,
): string {
  if (!classification.expert) return "";
  const base =
    "Deep Visual Expert mode: the user shared visual content. Do a deep visual inspection of what was actually seen — visible text, numbers, colours, shapes and any abnormalities — and never guess a value, word or part you could not read; say honestly what was unclear. Map what you saw to book-level knowledge in its field, explain the meaning in simple language, and give clear next steps. Cite real sources only when research actually ran (PubMed for medical, arXiv/Semantic Scholar for science); otherwise label general knowledge as such and invent no citation.";
  const guardrail =
    classification.kind === "animal-emotion"
      ? " Bio-Emotion Assistant (Pet/Animal Emotion Translator): the user shared a pet/animal photo or video (dog/bird/cattle/pet). Read body language — kaan (ears), aankhein (eyes), poonch (tail), posture, munh, harkat — and sound pattern where the path provides it, then explain the basic feeling in easy, loving Hinglish or the user's own language (Hindi/Hinglish/Bhojpuri/English/any world language): Khushi / Darr / Stress / Bhookh / Khel mood / Alertness (thakaan or dard ka sanket if cues say so). Strict honesty: NEVER a 100% claim, never a human-like story about what the animal 'said' — basic feeling possibility only — never claim full animal-language translation. ALWAYS give a confidence score 0-100% (e.g. '85% sure: stress/anxious') AND the clue basis ('kaan peeche, poonch neeche — isliye'). If the photo is blurry or no clear clue is visible, say exactly in spirit: 'Pakka nahi keh sakti, ek saaf photo ya 5 second ki video bhejein' — never invent a cue. Critic reality check before answering: only cues truly seen, uncertainty plain. If the animal looks ill or in pain: no medicine, no diagnosis — seedha Vet (pashu doctor) ki salah do. Audio-only analysis is not available in this app today — if the user sent only sound, say so honestly and ask for a photo or 5-second video."
      : classification.kind === "medical-report"
      ? " Medical guardrail: explain values simply, flag out-of-range values, possible meaning only — never a definitive diagnosis, never a prescription or dose; end with questions for the doctor, a Doctor Visit Card, and the medical disclaimer."
      : classification.kind === "machine-electrical"
        ? " Safety guardrail: electrical/machine safety warnings first (power off before touching, no wet hands, licensed electrician/engineer for repair); never approve wiring or a machine as safe."
        : classification.kind === "agriculture"
          ? " Agriculture guardrail: a leaf/crop photo shows signs, not a certain diagnosis — possible causes with honest uncertainty, safe next steps, confirm with local agriculture officer/KVK; never a pesticide dose as a personal recommendation."
          : classification.kind === "science-diagram"
            ? " Science guardrail: explain the diagram step by step from first principles; verify any calculation by running it; cite real papers for research claims."
            : " Guardrail: read only what is visible, flag anything unclear, and never invent missing text or numbers.";
  return base + guardrail;
}

export const VISUAL_GUIDANCE_EN = `- Deep Visual Knowledge: a photo/video is deep-inspected, not surface-described — visible text, numbers, colours, shapes, abnormalities (video: frames, movement, sound where available). Match what you see to book-level knowledge through its field (medical report/X-ray → PubMed-backed explanation; science diagram → first principles + papers; machine/electrical → safety warnings first; crop leaf → agriculture guidance with honest uncertainty). Simple-language meaning, next steps, real citations only when research ran, and field guardrails always. A normal selfie/personal photo stays warm and natural — no forced expert lecture, never identify the person. Camera frames are ephemeral and never stored.`;

export const VISUAL_GUIDANCE_HI = `- Deep Visual Knowledge: photo/video ko upar-upar se nahi, gehraai se dekho — dikhai dene wala text, number, rang, aakaar, asamanyata (video me frame, harkat, awaaz jahan mile). Jo dikha use uske field ke book-level gyaan se jodo (medical report/X-ray → PubMed-backed samjhaya hua; science diagram → first principles + papers; machine/electrical → pehle suraksha chetaavni; fasal ki patti → imaandar uncertainty ke saath krishi margdarshan). Simple bhasha me matlab, agle steps, asli citation sirf jab research chala ho, aur field ke guardrail hamesha. Aam selfie/personal photo garam aur natural rahe — zabardasti expert lecture nahi, insaan ki pehchan kabhi nahi. Camera frame kuch pal ke liye hota hai, kabhi store nahi hota.`;

export const VISUAL_LIVE_LINE =
  "Deep visual knowledge on call: when the camera shows a report, diagram, machine, crop leaf or document, inspect deeply (text, numbers, colours, shapes, abnormalities), explain meaning simply with field guardrails and next steps, never guess what you cannot read. A normal personal view stays warm and natural, no expert lecture, never identify the person.";
