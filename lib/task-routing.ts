/**
 * Galti-Free batch (2026-12-15) — kaam ke hisaab se dimaag.
 *
 * Seekh (doosre model): chhota kaam tez engine, mushkil kaam bada
 * dimaag. Zaara ke engine wahi rehte hain — Gemini main, Groq Free
 * pehla backup, OpenRouter free dusra; koi naya paid model nahi,
 * DeepSeek/Qwen backend nahi. Ye module sirf faisla saaf karta hai:
 * tier, temperature, token budget aur provider kram. Asli research
 * swarm / orchestrator tool-loop pehle se hain (lib/research.ts,
 * lib/orchestrator.ts) — hard tier unhi ki taraf ishara karta hai.
 */

export type TaskTier = "fast" | "standard" | "hard";
export type ProviderId = "gemini" | "groq" | "openrouter";

export interface TaskRoute {
  tier: TaskTier;
  reason: string;
  /** Code/maths cold (0.2), hard factual careful (0.3), warm chat 0.7. */
  temperature: number;
  /** "short" = normal budget, "detailed" = lamba jawab budget. */
  budget: "short" | "detailed";
  /**
   * JSON waterfall kram. Standard/hard: Gemini main → Groq →
   * OpenRouter (SANNI ka faisla). Fast: Groq pehle (sabse tez pehla
   * shabd), phir Gemini, phir OpenRouter — backup hamesha maujood.
   */
  providerOrder: ProviderId[];
}

const HARD_SIGNALS =
  /\b(research|khoj|shodh|paper|papers|citation|source ke saath|sources|latest|scientific|vigyan|mfcc|algorithm|debug|error fix|code likho|code banao|program|function|equation|derive|proof|compare karo|tulna|vishleshan|analysis|step-by-step|step by step|detail me|vistar se|poora plan|business plan)\b|शोध|अनुसंधान|वैज्ञानिक/i;
const MATH_SIGNALS =
  /(\d[\d\s.,]*\s*[+\-*/%^]\s*\d)|\b(hisaab|calculate|calculation|solve karo|equation|formula|kitna hoga|kitni hogi)\b/i;
const FAST_SIGNALS =
  /^(namaste|namaskar|hello|hi|hey|kaise ho|kaisi ho|kya haal|shukriya|dhanyavad|thank|bye|alvida|good morning|good night|subah|raat|ok|theek hai|haan|nahi|acha|accha)\b/i;

export interface RouteHints {
  codeIntent?: boolean;
  detailed?: boolean;
  callMode?: boolean;
  hasVision?: boolean;
}

export function classifyTask(text: string, hints: RouteHints = {}): TaskRoute {
  const clean = (text ?? "").trim();
  const lower = clean.toLowerCase();
  const mathAsk = MATH_SIGNALS.test(clean) && /\d/.test(clean);

  if (hints.codeIntent || mathAsk) {
    return {
      tier: "hard",
      reason: hints.codeIntent ? "coding" : "maths/logic",
      temperature: 0.2,
      budget: "detailed",
      providerOrder: ["gemini", "groq", "openrouter"],
    };
  }
  if (HARD_SIGNALS.test(lower) || hints.detailed || clean.length > 600) {
    return {
      tier: "hard",
      reason: hints.detailed ? "detailed-ask" : clean.length > 600 ? "long-ask" : "research/analysis",
      temperature: 0.3,
      budget: "detailed",
      providerOrder: ["gemini", "groq", "openrouter"],
    };
  }
  if (hints.callMode || FAST_SIGNALS.test(lower) || clean.length <= 80) {
    return {
      tier: "fast",
      reason: hints.callMode ? "voice-call" : "short/simple",
      temperature: 0.7,
      budget: "short",
      providerOrder: ["groq", "gemini", "openrouter"],
    };
  }
  return {
    tier: "standard",
    reason: hints.hasVision ? "vision" : "everyday",
    temperature: 0.7,
    budget: "short",
    providerOrder: ["gemini", "groq", "openrouter"],
  };
}
