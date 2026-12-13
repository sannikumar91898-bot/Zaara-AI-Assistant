/**
 * Google Calendar + Drive — SERVER-ONLY helpers (route handlers only).
 * Both take the USER's own access token from the browser (same model as
 * Gmail: tokens live on the device, the server stores nothing).
 * Calendar needs the calendar.readonly scope, Drive the drive.readonly
 * scope — granted through /api/gmail/auth?for=calendar|drive.
 */

export interface CalendarEventItem {
  id: string;
  summary: string;
  start: string;
  end: string;
  location?: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  webViewLink?: string;
}

type ApiResult<T> = { ok: true; items: T[] } | { ok: false; status: number };

async function googleFetch(
  url: string,
  token: string,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  try {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: {} };
  }
}

interface CalendarList {
  items?: {
    id?: string;
    summary?: string;
    start?: { dateTime?: string; date?: string };
    end?: { dateTime?: string; date?: string };
    location?: string;
  }[];
}

/** Next upcoming events, soonest first. */
export async function listCalendarEvents(
  token: string,
  maxResults = 5,
): Promise<ApiResult<CalendarEventItem>> {
  const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  url.searchParams.set("timeMin", new Date().toISOString());
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("maxResults", String(Math.min(Math.max(maxResults, 1), 10)));
  const r = await googleFetch(url.toString(), token);
  if (!r.ok) return { ok: false, status: r.status };
  const list = r.data as CalendarList;
  return {
    ok: true,
    items: (list.items ?? []).map((e) => ({
      id: e.id ?? "",
      summary: e.summary ?? "(bina naam ki meeting)",
      start: e.start?.dateTime ?? e.start?.date ?? "",
      end: e.end?.dateTime ?? e.end?.date ?? "",
      location: e.location,
    })),
  };
}

interface DriveList {
  files?: {
    id?: string;
    name?: string;
    mimeType?: string;
    modifiedTime?: string;
    webViewLink?: string;
  }[];
}

/** Drive files, newest first; q searches file names. */
export async function listDriveFiles(
  token: string,
  query = "",
  maxResults = 10,
): Promise<ApiResult<DriveFileItem>> {
  const url = new URL("https://www.googleapis.com/drive/v3/files");
  url.searchParams.set("pageSize", String(Math.min(Math.max(maxResults, 1), 20)));
  url.searchParams.set("orderBy", "modifiedTime desc");
  url.searchParams.set("fields", "files(id,name,mimeType,modifiedTime,webViewLink)");
  const q = query.trim();
  if (q) url.searchParams.set("q", `name contains '${q.replace(/'/g, "\\'")}' and trashed = false`);
  else url.searchParams.set("q", "trashed = false");
  const r = await googleFetch(url.toString(), token);
  if (!r.ok) return { ok: false, status: r.status };
  const list = r.data as DriveList;
  return {
    ok: true,
    items: (list.files ?? []).map((f) => ({
      id: f.id ?? "",
      name: f.name ?? "(bina naam)",
      mimeType: f.mimeType ?? "",
      modifiedTime: f.modifiedTime ?? "",
      webViewLink: f.webViewLink,
    })),
  };
}

/** Extract a spreadsheet ID from a Sheets URL or a raw ID; null if invalid. */
export function parseSpreadsheetId(input: string): string | null {
  const raw = (input ?? "").trim();
  const fromUrl = /\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/.exec(raw);
  if (fromUrl) return fromUrl[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(raw)) return raw;
  return null;
}

export interface SheetReadResult {
  title: string;
  rows: string[][];
}

/**
 * Read the first rows of ONE spreadsheet the user chose (read-only,
 * spreadsheets.readonly scope via /api/gmail/auth?for=sheets).
 * Caps: 20 rows × 10 columns, cell text trimmed — enough to explain
 * or total, never a bulk export. Token is the user's own; the server
 * stores nothing.
 */
export async function readSpreadsheet(
  token: string,
  spreadsheetId: string,
): Promise<{ ok: true; sheet: SheetReadResult } | { ok: false; status: number }> {
  const meta = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title`,
    token,
  );
  if (!meta.ok) return { ok: false, status: meta.status };
  const title =
    ((meta.data.properties as { title?: string } | undefined)?.title ?? "").trim() ||
    "Spreadsheet";
  const range = encodeURIComponent("A1:J20");
  const values = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    token,
  );
  if (!values.ok) return { ok: false, status: values.status };
  const rawRows = Array.isArray(values.data.values) ? values.data.values : [];
  const rows = rawRows.slice(0, 20).map((row) =>
    (Array.isArray(row) ? row : [])
      .slice(0, 10)
      .map((cell) => String(cell ?? "").slice(0, 200)),
  );
  return { ok: true, sheet: { title, rows } };
}
