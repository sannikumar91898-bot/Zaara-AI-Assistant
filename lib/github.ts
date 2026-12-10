/**
 * GitHub connect — the user connects their OWN GitHub account.
 * Same privacy model as Gmail: the OAuth token lives only on the
 * USER's device, in localStorage — the server never stores it.
 * Scopes requested: `public_repo` (read/write on public repos — SANNI's
 * Zaara + GitaTalk repos are public) and `read:user` (login + avatar).
 * Private repos are NOT reachable with these scopes — that is deliberate,
 * least-privilege by design.
 */

/** localStorage key for the GitHub connection. */
export const GITHUB_STORAGE_KEY = "zaara.github.v1";

export interface GithubConnection {
  accessToken: string;
  /** GitHub login, e.g. sannikumar91898-bot. */
  login: string;
  avatarUrl?: string;
}

export function loadGithubConnection(): GithubConnection | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GITHUB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GithubConnection>;
    if (!parsed.accessToken || !parsed.login) return null;
    return parsed as GithubConnection;
  } catch {
    return null;
  }
}

export function saveGithubConnection(conn: GithubConnection): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GITHUB_STORAGE_KEY, JSON.stringify(conn));
  } catch {
    // Storage full or blocked — the connect simply does not stick.
  }
}

export function clearGithubConnection(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GITHUB_STORAGE_KEY);
  } catch {
    // Already gone — nothing to clear.
  }
}
