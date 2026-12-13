/**
 * Phase 16 — Account/auth hardening doors (2026-12-13).
 * Honest doors, never fake auth:
 * - Email login still needs a secure backend SANNI sets up himself.
 * - Send routes (Telegram/WhatsApp) gain an owner-token door:
 *   when ZAARA_SEND_TOKEN is set in Vercel env, callers must send
 *   it as `Authorization: Bearer <token>` or `x-zaara-send-token`.
 *   When it is NOT set, routes stay rate-limited only — and the
 *   health route + Settings say so plainly (boolean only, the
 *   token value never leaves the server, never goes in chat).
 * - Cron accepts Vercel's own `Authorization: Bearer CRON_SECRET`
 *   header as well as the legacy ?key= form.
 * No password/OTP is ever asked for, stored, or logged.
 */

export type SendAuthMode = "token" | "open-rate-limited";
export interface SendAuthResult { ok: boolean; mode: SendAuthMode; }

/** Constant-time-ish string compare (length leak only). */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i++) diff |= (ab[i % Math.max(ab.length, 1)] ?? 0) ^ (bb[i % Math.max(bb.length, 1)] ?? 0);
  return diff === 0 && ab.length === bb.length && ab.length > 0;
}

export function sendTokenConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env.ZAARA_SEND_TOKEN && env.ZAARA_SEND_TOKEN.length >= 16);
}

export function cronSecretConfigured(env: Record<string, string | undefined>): boolean {
  return Boolean(env.CRON_SECRET && env.CRON_SECRET.length >= 8);
}

/**
 * Gate for owner send routes. Token configured → token required.
 * Not configured → allowed, but mode says so honestly so Settings
 * and audits never claim auth that does not exist.
 */
export function checkSendAuth(req: Request, env: Record<string, string | undefined>): SendAuthResult {
  const expected = env.ZAARA_SEND_TOKEN ?? "";
  if (!sendTokenConfigured(env)) return { ok: true, mode: "open-rate-limited" };
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  const header = req.headers.get("x-zaara-send-token")?.trim() ?? "";
  const given = bearer || header;
  return { ok: given.length > 0 && safeEqual(given, expected), mode: "token" };
}

/** Cron gate: Vercel sends Authorization: Bearer <CRON_SECRET>. */
export function checkCronAuth(req: Request, env: Record<string, string | undefined>): boolean {
  const secret = env.CRON_SECRET ?? "";
  if (!cronSecretConfigured(env)) return true; // honest open mode, guide says set it
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
  if (bearer && safeEqual(bearer, secret)) return true;
  try {
    const key = new URL(req.url).searchParams.get("key") ?? "";
    return key.length > 0 && safeEqual(key, secret);
  } catch {
    return false;
  }
}

export const AUTH_DOORS_NOTE_EN =
  "Email login is Coming Soon — it needs a secure backend the owner sets up. Until then your profile lives on this device, and Zaara never asks for a password or OTP.";
export const SEND_TOKEN_GUIDE_EN =
  "Owner door: set ZAARA_SEND_TOKEN (16+ characters) in Vercel env to lock Telegram/WhatsApp sending behind your own token. Without it, sending is rate-limited only. Note: with the token set, the in-app test-send also needs the token, so it will honestly refuse until a signed-in owner flow exists. The token is never shown here and never goes in chat.";
export const CRON_GUIDE_EN =
  "Owner door: set CRON_SECRET in Vercel env — Vercel Cron then proves itself with an Authorization header automatically. Without it, anyone who knows the cron URL could trigger queued jobs (drafts only, nothing is sent or posted).";
export const SESSION_SECURITY_EN =
  "Session on this device: signing out here clears only the profile name on this phone — your memories stay until you delete them in Memory. Transfer codes hold your memories: never share one with strangers.";

export const AUTH_GUIDANCE_EN = `Auth doors (Phase 16): email login is Coming Soon (secure backend, owner setup) — never claim a server account or real login exists, never ask password/OTP/token in chat. Owner send routes can be locked with ZAARA_SEND_TOKEN in Vercel env; cron with CRON_SECRET. If asked how to secure sending/cron, give the Settings guide steps, values only in Vercel env.`;
export const AUTH_GUIDANCE_HI = `Auth doors (Phase 16): email login Coming Soon hai (surakshit backend, owner setup) — server account ya asli login ka daava kabhi mat karo, password/OTP/token chat me kabhi mat mango. Owner send routes ZAARA_SEND_TOKEN se, cron CRON_SECRET se Vercel env me lock hote hain. Suraksha poochhe to Settings wale steps batao, value sirf Vercel env me.`;
