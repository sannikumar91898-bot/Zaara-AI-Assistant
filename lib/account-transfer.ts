/**
 * Phase 5 — Account identity, honest free version (2026-12-13).
 * No fake server login: identity today is a named profile ON
 * THIS DEVICE, plus an export/import transfer code (JSON file
 * content the user carries) so memory/research/skills/readings
 * move phone to phone. Real email login needs a backend +
 * secrets SANNI sets up himself — door shown as Coming Soon,
 * never faked as connected. True deletion covers the profile.
 */
export const ACCOUNT_KEY = "zaara.account.v1";
export const ACCOUNT_NOTE =
  "Your profile lives on this device. Email login is Coming Soon — it needs a secure backend setup. Until then, use a transfer code to move your memory to another phone. Zaara never asks for your password or OTP.";
export interface LocalAccount { name: string; createdAt: number; guest: boolean; }
function read(): LocalAccount | null {
  if (typeof window === "undefined") return null;
  try { const r = JSON.parse(window.localStorage.getItem(ACCOUNT_KEY) ?? "null"); return r && typeof r.name === "string" ? r : null; } catch { return null; }
}
export function loadAccount(): LocalAccount | null { return read(); }
export function setNamedProfile(name: string): LocalAccount | null {
  const clean = name.trim().slice(0, 60); if (!clean) return null;
  const acc: LocalAccount = { name: clean, createdAt: read()?.createdAt ?? Date.now(), guest: false };
  try { window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(acc)); } catch { return null; }
  return acc;
}
export function setGuestProfile(): LocalAccount {
  const acc: LocalAccount = { name: "Guest", createdAt: Date.now(), guest: true };
  try { window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(acc)); } catch { /* */ }
  return acc;
}
export function clearAccount(): void { try { window.localStorage.removeItem(ACCOUNT_KEY); } catch { /* */ } }
export function scrubAccount(needle: string): number {
  const acc = read(); if (!acc) return 0;
  if (acc.name.toLowerCase().includes(needle.trim().toLowerCase())) { clearAccount(); return 1; }
  return 0;
}
/** Content keys carried by a transfer code — never tokens/secrets. */
export const TRANSFER_KEYS = [
  "zaara.profile.v1", "zaara.memory.v1", "zaara.research-memory.v1",
  "zaara.learned-skills.v1", "zaara.science-lab.topics.v1",
  "zaara.science-lab.reports.v1", "zaara.sensor-readings.v1",
  ACCOUNT_KEY, "zaara.long-memory.v1", "zaara.documents.v1", "zaara.studio.v1", "zaara.studio2.v1",
] as const;
export interface TransferBundle { app: "zaara"; version: 1; exportedAt: number; author: string; data: Record<string, string>; }
export function exportTransferBundle(): string {
  const data: Record<string, string> = {};
  if (typeof window !== "undefined") {
    for (const k of TRANSFER_KEYS) { const v = window.localStorage.getItem(k); if (v) data[k] = v; }
  }
  const bundle: TransferBundle = { app: "zaara", version: 1, exportedAt: Date.now(), author: "Sanni Thakur", data };
  return JSON.stringify(bundle);
}
export function importTransferBundle(raw: string): { ok: boolean; imported: number; reason?: string } {
  let parsed: TransferBundle;
  try { parsed = JSON.parse(raw) as TransferBundle; } catch { return { ok: false, imported: 0, reason: "invalid-code" }; }
  if (parsed.app !== "zaara" || parsed.version !== 1 || !parsed.data) return { ok: false, imported: 0, reason: "not-zaara" };
  let imported = 0;
  for (const k of TRANSFER_KEYS) {
    const v = parsed.data[k];
    if (typeof v === "string" && v.length < 2_000_000) {
      try { window.localStorage.setItem(k, v); imported++; } catch { /* quota */ }
    }
  }
  return { ok: imported > 0, imported, reason: imported ? undefined : "empty" };
}
export type AccountCommand = { kind: "status" } | { kind: "export" } | { kind: "login-door" };
export function detectAccountCommand(text: string): AccountCommand | null {
  const t = text.toLowerCase();
  if (/(transfer code|dusre phone|doosre phone|phone badal|move my memory|export.*memory)/.test(t)) return { kind: "export" };
  if (/(login|sign in|account).*(kaise|karna|karo|hai|status)|mera account/.test(t)) return { kind: "login-door" };
  if (/profile status|account status/.test(t)) return { kind: "status" };
  return null;
}
export function accountReply(cmd: AccountCommand, locale: "hi" | "en"): string {
  const acc = read();
  if (cmd.kind === "export") return locale === "hi"
    ? "Settings me \"Transfer to another phone\" se apna transfer code banao, naye phone par wahi code daal do — yaad, research aur skills saath chalenge. Code kisi ajnabi ko mat dena, usme tumhari yaadein hain."
    : "In Settings, use \"Transfer to another phone\" to make your transfer code, then paste it on the new phone — memory, research and skills move with you. Never share the code with strangers; it holds your memories.";
  if (cmd.kind === "login-door") return locale === "hi"
    ? "Imaandari se: email login abhi Coming Soon hai — uske liye surakshit backend setup chahiye. Abhi tumhara profile isi device par hai" + (acc && !acc.guest ? `, naam "${acc.name}" ke saath` : " (guest)") + ". Main kabhi password ya OTP nahi mangungi. Dusre phone ke liye transfer code hai."
    : "Honestly: email login is Coming Soon — it needs a secure backend setup. Right now your profile lives on this device" + (acc && !acc.guest ? `, named "${acc.name}"` : " (guest)") + ". I never ask for password or OTP. For another phone, use the transfer code.";
  return locale === "hi"
    ? `Profile: ${acc ? (acc.guest ? "Guest (isi device par)" : `"${acc.name}" (isi device par)`) : "abhi koi profile nahi — guest ki tarah chal raha hai"}. Email login Coming Soon.`
    : `Profile: ${acc ? (acc.guest ? "Guest (on this device)" : `"${acc.name}" (on this device)`) : "no profile yet — running as guest"}. Email login Coming Soon.`;
}
export const ACCOUNT_GUIDANCE_EN = `Account (Phase 5): profile is on-device; email login is Coming Soon (needs secure backend) — never claim a server account exists, never ask password/OTP. Transfer code moves memory phone-to-phone; warn never to share it. Guest and named profiles both work.`;
export const ACCOUNT_GUIDANCE_HI = `Account (Phase 5): profile isi device par hai; email login Coming Soon hai (surakshit backend chahiye) — server account ka daava kabhi mat karo, password/OTP kabhi mat mango. Transfer code se yaad dusre phone jati hai; code kisi ko dene se roko. Guest aur naam wala profile dono chalte hain.`;
