/**
 * Phase 6 — Backup engine order (2026-12-13), SANNI jaanch faisla:
 * Gemini main → Groq Free pehla backup → OpenRouter :free dusra.
 * Kimi/NVIDIA live backup NAHI (paid / prototype-only + privacy).
 * Keys are env vars SANNI adds himself in Vercel — never in chat,
 * never in code. Status is honest: a provider without its key is
 * "not connected", never faked. Quota (429) falls to next engine.
 */
export type EngineId = "gemini" | "groq" | "openrouter";
export const ENGINE_ORDER: EngineId[] = ["gemini", "groq", "openrouter"];
export const ENGINE_INFO: Record<EngineId, { label: string; envVar: string; role: string }> = {
  gemini: { label: "Gemini", envVar: "GEMINI_API_KEY", role: "Main engine" },
  groq: { label: "Groq Free", envVar: "GROQ_API_KEY", role: "First backup" },
  openrouter: { label: "OpenRouter free", envVar: "OPENROUTER_API_KEY", role: "Second backup" },
};
export interface EngineStatus { id: EngineId; label: string; role: string; connected: boolean; envVar: string; }
export function engineStatuses(env: Record<string, string | undefined>): EngineStatus[] {
  return ENGINE_ORDER.map((id) => ({
    id, label: ENGINE_INFO[id].label, role: ENGINE_INFO[id].role,
    envVar: ENGINE_INFO[id].envVar, connected: Boolean(env[ENGINE_INFO[id].envVar]),
  }));
}
/** Next engine to try after a failure; 429/quota always falls through. */
export function nextEngine(current: EngineId, connected: EngineId[]): EngineId | null {
  const idx = ENGINE_ORDER.indexOf(current);
  for (let i = idx + 1; i < ENGINE_ORDER.length; i++) {
    if (connected.includes(ENGINE_ORDER[i])) return ENGINE_ORDER[i];
  }
  return null;
}
export function isQuotaFailure(status: number): boolean { return status === 429; }
export function engineOrderReply(statuses: EngineStatus[], locale: "hi" | "en"): string {
  const lines = statuses.map((s, i) => `${i + 1}. ${s.label} (${s.role}) — ${s.connected ? "connected" : "not connected"}`).join("\n");
  return (locale === "hi" ? "Engine ka kram:\n" : "Engine order:\n") + lines
    + (locale === "hi"
      ? "\nJo connected nahi hai, uski free key tum khud Vercel settings me dalna — chat me kabhi nahi. Ek engine ka quota khatm ho to Zaara khud dusre par chali jati hai."
      : "\nFor a not-connected engine, add its free key yourself in Vercel settings — never in chat. If one engine hits quota, Zaara moves to the next herself.");
}
export const BACKUP_ENGINE_GUIDANCE_EN = `Engines: Gemini main, Groq Free first backup, OpenRouter free second. Never claim a not-connected engine works; keys are added by the owner in Vercel settings, never in chat. Kimi/NVIDIA are not live backups (paid/prototype-only, privacy).`;
export const BACKUP_ENGINE_GUIDANCE_HI = `Engine: Gemini main, Groq Free pehla backup, OpenRouter free dusra. Jo connected nahi, uske chalne ka daava kabhi mat karo; key malik khud Vercel settings me dalta hai, chat me kabhi nahi. Kimi/NVIDIA live backup nahi hain (paid/prototype-only, privacy).`;
