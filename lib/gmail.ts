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
} as const;

/** Space-joined scopes sent to Google at connect time. */
export const GMAIL_AUTH_SCOPES = [GMAIL_SCOPES.read, GMAIL_SCOPES.send].join(" ");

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
