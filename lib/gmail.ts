/**
 * Gmail connect — the user connects their OWN Google account.
 *
 * Privacy rule (SANNI, 2026-12-08): the site owner must NEVER get access
 * to a user's emails. So tokens live only on the USER's device, in
 * localStorage — the server never stores them, never logs them, and the
 * messages proxy only forwards the token the browser sends it.
 *
 * Tradeoff, stated plainly: localStorage is readable by any script running
 * on this origin, so a cross-site scripting hole could steal the token.
 * V1 accepts that (same model as Zaara's local-first memory: everything
 * lives on the device, nothing on a server) because the alternative —
 * a server-side token vault — would put users' emails within the site
 * owner's reach, which SANNI forbade. A later step can move tokens to an
 * httpOnly cookie; the API surface (this file's shape) stays the same.
 */

/** localStorage key for the Gmail connection. */
export const GMAIL_STORAGE_KEY = "zaara.gmail.v1";

export interface GmailConnection {
  accessToken: string;
  refreshToken?: string;
  /** The Google account's email address, shown in Settings. */
  email: string;
  /** Epoch ms when the access token expires. */
  expiresAt: number;
  /** Space-joined OAuth scopes this token actually has (may grow on re-consent). */
  scopes?: string;
}

/** One inbox row: sender, subject, date, snippet. */
export interface GmailInboxItem {
  id: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
}

/**
 * A send-mail draft awaiting the user's explicit confirmation.
 * Nothing is ever sent from a draft alone — the user must say "haan" /
 * tap "Bhej do" first (confirmation rule, SANNI 2026-12-08).
 */
export interface GmailPendingSend {
  to: string;
  subject: string;
  body: string;
}

/**
 * OAuth scopes for Gmail. Structured as a map so later connectors
 * add their own entries here — one Google consent screen can then cover
 * Gmail + YouTube + Calendar + Drive together (SANNI's roadmap: Google
 * first, then Microsoft 365, Canva, Slack, Notion, Asana, Figma, GitHub;
 * WhatsApp/Instagram later as real connects, never fake buttons).
 */
export const GMAIL_SCOPES = {
  read: "https://www.googleapis.com/auth/gmail.readonly",
  send: "https://www.googleapis.com/auth/gmail.send",
  /** Read-only calendar — Google Account row (upcoming events). */
  calendar: "https://www.googleapis.com/auth/calendar.readonly",
  /** Read-only Drive — Drive row (search + list files). */
  drive: "https://www.googleapis.com/auth/drive.readonly",
  /** Upload to the user's own YouTube channel. */
  youtube: "https://www.googleapis.com/auth/youtube.upload",
  /** Read-only Sheets — Google Sheets row (read a chosen spreadsheet). */
  sheets: "https://www.googleapis.com/auth/spreadsheets.readonly",
} as const;

/** Which extra Google scope a connector needs beyond Gmail. */
export type GoogleConnectorKind = "calendar" | "drive" | "youtube" | "sheets";

/** Space-joined scopes sent to Google at connect time. */
export const GMAIL_AUTH_SCOPES = [GMAIL_SCOPES.read, GMAIL_SCOPES.send].join(" ");

/**
 * Scopes for one connect flow: always the Gmail base (so the token
 * keeps working for mail) plus the extra scope the connector asked for.
 * Re-consent ADDS scopes — the new token covers everything so far.
 */
export function googleAuthScopes(forConnector?: GoogleConnectorKind | null): string {
  const scopes: string[] = [GMAIL_SCOPES.read, GMAIL_SCOPES.send];
  if (forConnector === "calendar") scopes.push(GMAIL_SCOPES.calendar);
  if (forConnector === "drive") scopes.push(GMAIL_SCOPES.drive);
  if (forConnector === "youtube") scopes.push(GMAIL_SCOPES.youtube);
  if (forConnector === "sheets") scopes.push(GMAIL_SCOPES.sheets);
  return scopes.join(" ");
}

/** True when the stored connection's token carries this scope. */
export function hasGoogleScope(conn: GmailConnection | null, scope: string): boolean {
  if (!conn?.scopes) return false;
  const granted = conn.scopes.split(/\s+/).filter(Boolean);
  if (granted.includes(scope)) return true;
  // Google sometimes echoes the short form ("youtube.upload") instead
  // of the full URL — that used to read as "Not connected".
  const short = scope.replace("https://www.googleapis.com/auth/", "");
  return granted.includes(short);
}

/**
 * GALTI-FREE FIX (2026-12-15) — false "Not connected" root cause:
 * every re-consent REPLACED the stored connection with only the
 * scopes requested that time. Connect YouTube, later reconnect
 * Gmail-only, and the stored token lost youtube.upload (and often
 * the refresh token, which Google only returns on first consent) —
 * so Gmail/YouTube rows flipped back to "Not connected" even though
 * the user had really connected. Merging keeps the union of scopes
 * and the old refresh token for the SAME account; a different
 * account replaces cleanly (never mix two people's grants).
 */
export function mergeGmailConnection(
  existing: GmailConnection | null,
  next: GmailConnection,
): GmailConnection {
  if (!existing || existing.email.toLowerCase() !== next.email.toLowerCase()) return next;
  const scopes = Array.from(
    new Set(
      [...(existing.scopes ?? "").split(/\s+/), ...(next.scopes ?? "").split(/\s+/)].filter(
        Boolean,
      ),
    ),
  ).join(" ");
  return {
    ...next,
    refreshToken: next.refreshToken ?? existing.refreshToken,
    scopes: scopes || next.scopes,
  };
}

/** Honest display state: expired-with-refresh is still connected. */
export function gmailConnectionState(
  conn: GmailConnection | null,
  now: number = Date.now(),
): "connected" | "expired" | "not-connected" {
  if (!conn) return "not-connected";
  if (conn.expiresAt - now > 60_000) return "connected";
  return conn.refreshToken ? "connected" : "expired";
}

export function loadGmailConnection(): GmailConnection | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GMAIL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GmailConnection>;
    if (!parsed.accessToken || !parsed.email || !parsed.expiresAt) return null;
    return parsed as GmailConnection;
  } catch {
    return null;
  }
}

export function saveGmailConnection(conn: GmailConnection): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GMAIL_STORAGE_KEY, JSON.stringify(conn));
  } catch {
    // Storage full or blocked — the connect simply does not stick.
  }
}

export function clearGmailConnection(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GMAIL_STORAGE_KEY);
  } catch {
    // Already gone — nothing to clear.
  }
}

/** True while the access token still has at least a minute of life. */
export function gmailAccessTokenValid(conn: GmailConnection): boolean {
  return conn.expiresAt - Date.now() > 60_000;
}
