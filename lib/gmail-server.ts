/**
 * Gmail — SERVER-ONLY helpers (route handlers only, never imported by
 * client components). The client secret is read here and never leaves
 * the server. Tokens are never logged anywhere in this file.
 */
import { GMAIL_AUTH_SCOPES, googleAuthScopes, type GoogleConnectorKind } from "@/lib/gmail";
import type { GmailInboxItem, GmailPendingSend } from "@/lib/gmail";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1";

/**
 * The redirect URI registered in Google Cloud Console.
 * Derived from NEXT_PUBLIC_SITE_URL when set; otherwise the request's
 * own origin, so it is right on Vercel even if that env var is missing.
 */
export function gmailRedirectUri(req: Request): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  return `${base.replace(/\/$/, "")}/api/gmail/callback`;
}

/** Google consent URL, or null when the OAuth client is not configured. */
export function gmailAuthUrl(
  req: Request,
  state: string,
  forConnector?: GoogleConnectorKind | null,
): string | null {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return null;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: gmailRedirectUri(req),
    response_type: "code",
    scope: forConnector ? googleAuthScopes(forConnector) : GMAIL_AUTH_SCOPES,
    access_type: "offline",
    prompt: "consent",
    // Galti-Free 2026-12-15: keep previously granted scopes on the
    // new token, so reconnecting Gmail never drops YouTube/Drive.
    include_granted_scopes: "true",
    state,
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  token_type: string;
  scope: string;
}

async function postToken(body: URLSearchParams): Promise<TokenResponse | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;
  // FIX (2026-12-10, live failure): Google's token endpoint for a
  // confidential Web client REQUIRES client_id + client_secret in the
  // token request. They were only checked for existence here and never
  // sent, so every code exchange failed with invalid_client and the
  // callback always landed on /connectors?gmail=error — even though
  // sign-in itself opened fine. The GitHub callback already sends
  // both values; Google needs the same, as form fields.
  body.set("client_id", clientId);
  body.set("client_secret", clientSecret);
  let res: Response;
  try {
    res = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  return (await res.json()) as TokenResponse;
}

/** Exchange the callback's one-time code for access + refresh tokens. */
export function exchangeCodeForTokens(code: string, redirectUri: string): Promise<TokenResponse | null> {
  const body = new URLSearchParams({
    code,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  return postToken(body);
}

/** Trade a refresh token for a fresh access token. */
export function refreshAccessToken(refreshToken: string): Promise<TokenResponse | null> {
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  return postToken(body);
}

/** The connected Google account's email address, or null on failure. */
export async function fetchGmailEmail(accessToken: string): Promise<string | null> {
  let res: Response;
  try {
    res = await fetch(`${GMAIL_API_BASE}/users/me/profile`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  const data = (await res.json()) as { emailAddress?: string };
  return data.emailAddress ?? null;
}

/**
 * Gmail API calls, shared by the /api/gmail/messages proxy AND the chat
 * route (voice-first control): one implementation, two callers. Both take
 * the USER's own access token — the server stores no tokens.
 */

export type GmailListResult =
  | { ok: true; messages: GmailInboxItem[] }
  | { ok: false; status: number };

export type GmailSendResult = { ok: true; id: string | null } | { ok: false; status: number };

interface GmailMessageList {
  messages?: { id: string }[];
}

interface GmailMessageMeta {
  id: string;
  snippet?: string;
  payload?: { headers?: { name: string; value: string }[] };
}

function headerOf(msg: GmailMessageMeta, name: string): string {
  return (
    msg.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? ""
  );
}

/** List the newest inbox messages (From / Subject / Date / snippet). */
export async function listInboxMessages(
  accessToken: string,
  maxResults = 5,
): Promise<GmailListResult> {
  const listUrl = new URL(`${GMAIL_API_BASE}/users/me/messages`);
  listUrl.searchParams.set("maxResults", String(Math.min(Math.max(maxResults, 1), 25)));
  let listRes: Response;
  try {
    listRes = await fetch(listUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
  } catch {
    return { ok: false, status: 0 };
  }
  if (!listRes.ok) return { ok: false, status: listRes.status };
  const list = (await listRes.json()) as GmailMessageList;
  const ids = (list.messages ?? []).map((m) => m.id);
  const messages = await Promise.all(
    ids.map(async (id) => {
      let r: Response;
      try {
        r = await fetch(
          `${GMAIL_API_BASE}/users/me/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
      } catch {
        return null;
      }
      if (!r.ok) return null;
      const m = (await r.json()) as GmailMessageMeta;
      return {
        id: m.id,
        from: headerOf(m, "From"),
        subject: headerOf(m, "Subject"),
        date: headerOf(m, "Date"),
        snippet: m.snippet ?? "",
      } satisfies GmailInboxItem;
    }),
  );
  return { ok: true, messages: messages.filter((m): m is GmailInboxItem => m !== null) };
}

/** Send one email. Callers must confirm with the user first. */
export async function sendGmailMessage(
  accessToken: string,
  draft: GmailPendingSend,
): Promise<GmailSendResult> {
  const raw = Buffer.from(
    `To: ${draft.to}\r\nSubject: ${draft.subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${draft.body}`,
    "utf-8",
  )
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  let res: Response;
  try {
    res = await fetch(`${GMAIL_API_BASE}/users/me/messages/send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ raw }),
    });
  } catch {
    return { ok: false, status: 0 };
  }
  if (!res.ok) return { ok: false, status: res.status };
  const data = (await res.json()) as { id?: string };
  return { ok: true, id: data.id ?? null };
}
