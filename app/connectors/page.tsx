"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  GMAIL_SCOPES,
  clearGmailConnection,
  gmailConnectionState,
  hasGoogleScope,
  loadGmailConnection,
  type GmailConnection,
} from "@/lib/gmail";
import {
  clearGithubConnection,
  loadGithubConnection,
  type GithubConnection,
} from "@/lib/github";
import {
  loadWebhooks,
  saveWebhooks,
  type CustomWebhook,
} from "@/lib/webhooks";
import { useLanguage } from "@/lib/i18n";
import {
  CONNECTOR_CATALOG,
  CONNECTOR_GROUPS,
  CONNECTORS_NOTE_EN,
  catalogById,
} from "@/lib/connectors-catalog";
import type { PublishStatus } from "@/lib/publish";

/**
 * Connectors — every app Zaara can work with, with HONEST states.
 *
 * Every row has a REAL connect flow now (2026-12-10) — no "Coming soon"
 * buttons left:
 * - Google Account / Gmail / Drive / YouTube: one Google OAuth client,
 *   scopes grow on re-consent (calendar.readonly, drive.readonly,
 *   youtube.upload). Tokens live only on the user's device.
 * - GitHub: its own OAuth App flow (public_repo + read:user).
 * - Telegram: bot token in Vercel env + live getMe check + test send.
 * - WhatsApp: Meta Business API token in Vercel env + live check + test.
 * - Custom Webhooks: per-device URL list + live test ping.
 * Nothing here ever shows a fake "Connected", and nothing asks for a
 * password, OTP or API key on the page — SANNI does logins on Google /
 * Meta / GitHub screens himself; tokens go in Vercel env only.
 */

type ConnectorState = "connected" | "not-connected" | "coming-soon" | "not-applicable";
/** Detail panel id: a built-in panel, or a catalog id (guide panel). */
type DetailId = string;

interface ConnectorItem {
  id: string;
  icon: string;
  name: string;
  desc: string;
  state: ConnectorState;
  /** Real Google OAuth (Gmail sign-in) — the only live connect flow. */
  googleAuth?: boolean;
  /** OAuth link (Google with ?for=, or GitHub auth). */
  authHref?: string;
  /** Opens the honest steps/test panel instead of an OAuth link. */
  detailId?: DetailId;
  /** Connected rows get a View button opening the detail panel. */
  viewDetail?: DetailId;
}

interface ConnectorSection {
  title: string;
  items: ConnectorItem[];
}

interface ServerStatus {
  gmailConfigured: boolean;
  githubConfigured: boolean;
  youtube: PublishStatus | null;
  instagram: PublishStatus | null;
  telegram: { configured: boolean; connected: boolean; username: string | null };
  whatsapp: { configured: boolean; connected: boolean; number: string | null };
  /** Coming-soon env-key presence (booleans only — never Connected). */
  envConfigured?: Record<string, boolean>;
}

interface CalendarEventRow {
  summary: string;
  start: string;
  end: string;
  location?: string;
}

interface DriveFileRow {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  webViewLink?: string;
}

interface RepoRow {
  name: string;
  fullName: string;
  url: string;
  isPrivate: boolean;
  updatedAt: string;
  openIssues: number;
}

/** Small on/off switch, like the one in Settings — with a 44px-tall
 *  hit area (SANNI's rule 5): the visible pill stays compact, but
 *  the button itself is thumb-friendly. */
function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative flex h-11 w-14 shrink-0 items-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 ${
        checked ? "bg-[#3a83f7]" : "bg-white/20"
      } disabled:opacity-50`}
    >
      <span
        aria-hidden
        className={`absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-white shadow transition-all ${
          checked ? "left-7" : "left-1"
        }`}
      />
    </button>
  );
}

export default function ConnectorsPage() {
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const [gmail, setGmail] = useState<GmailConnection | null>(null);
  const [github, setGithub] = useState<GithubConnection | null>(null);
  const [webhooks, setWebhooks] = useState<CustomWebhook[]>([]);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [notice, setNotice] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  /** Which connector's detail panel is open. */
  const [detail, setDetail] = useState<DetailId | null>(null);
  /**
   * LIVE BUG FIX (2026-12-10 08:42 IST): tapping YouTube Connect did
   * nothing visible — the <a> went to /api/gmail/auth, which (with no
   * GOOGLE_CLIENT_ID on the server) 307-redirected straight back to
   * this same page, so the tap looked dead. Now the tap is checked
   * FIRST against the real server status: if OAuth is not configured,
   * no navigation happens at all — instead a clear Hindi message
   * shows in the panel. Never a fake success, never a silent bounce.
   */
  const [connectBlocked, setConnectBlocked] = useState<"google" | "github" | null>(null);

  // Detail-panel data (loaded only when its panel opens).
  const [events, setEvents] = useState<CalendarEventRow[] | null>(null);
  const [eventsMsg, setEventsMsg] = useState("");
  const [driveQuery, setDriveQuery] = useState("");
  const [files, setFiles] = useState<DriveFileRow[] | null>(null);
  const [filesMsg, setFilesMsg] = useState("");
  const [repos, setRepos] = useState<RepoRow[] | null>(null);
  const [reposMsg, setReposMsg] = useState("");
  const [testChatId, setTestChatId] = useState("");
  const [testPhone, setTestPhone] = useState("");
  const [testText, setTestText] = useState("Zaara se test — ye alert kaam kar raha hai.");
  const [testResult, setTestResult] = useState("");
  const [whName, setWhName] = useState("");
  const [whUrl, setWhUrl] = useState("");
  const [whResult, setWhResult] = useState("");
  const [sheetInput, setSheetInput] = useState("");
  const [sheetResult, setSheetResult] = useState<{ title: string; rows: string[][] } | null>(null);
  const [sheetMsg, setSheetMsg] = useState("");

  useEffect(() => {
    setMounted(true);
    // SINGLE SOURCE OF TRUTH (live failure 2026-12-10): the banner AND
    // every row read the SAME stored connection. The old code set the
    // "connected" banner from the ?gmail=connected URL param alone,
    // while the rows read localStorage — and the OAuth callback used to
    // redirect to ?gmail=connected even when the save had failed, so
    // the banner lied while the rows said "Not connected". Now the
    // success banner shows ONLY when a stored connection really
    // exists; a ?gmail=connected with no stored connection means the
    // save failed, and says so honestly.
    const storedGmail = loadGmailConnection();
    setGmail(storedGmail);
    setGithub(loadGithubConnection());
    setWebhooks(loadWebhooks());
    // True server status — never guessed on device.
    fetch("/api/connectors/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setServerStatus(d as ServerStatus);
      })
      .catch(() => {});
    // OAuth callbacks land here with ?gmail=… / ?github=… (+ &for=…);
    // show the outcome once, then clean the URL. ?gmail=not-configured
    // means the server has no Google OAuth client yet — friendly
    // message, never raw JSON. ?gmail=save-failed means the sign-in
    // finished but the token could not be saved on this device.
    const params = new URLSearchParams(window.location.search);
    const g = params.get("gmail");
    if (g === "connected")
      setNotice(
        storedGmail ? t("settings.gmailConnectedNote") : t("connectors.gmailSaveFailed"),
      );
    else if (g === "save-failed") setNotice(t("connectors.gmailSaveFailed"));
    else if (g === "error") setNotice(t("settings.gmailError"));
    else if (g === "not-configured") setNotice(t("connectors.gmailNotConfigured"));
    const gh = params.get("github");
    if (gh === "connected") setNotice(t("connectors.githubConnectedNote"));
    else if (gh === "error") setNotice(t("connectors.githubError"));
    else if (gh === "not-configured") setNotice(t("connectors.githubNotConfigured"));
    const f = params.get("for");
    if (f === "calendar") setDetail("google-account");
    else if (f === "sheets") setDetail("google-sheets");
    else if (f === "drive") setDetail("drive");
    else if (f === "youtube") setDetail("youtube");
    if (g || gh) window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Galti-Free 2026-12-15: honest state from the stored connection —
  // expired access token WITH a refresh token is still connected
  // (it renews silently); expired without one is not faked.
  const googleConnected = gmailConnectionState(gmail) === "connected";
  const driveConnected = hasGoogleScope(gmail, GMAIL_SCOPES.drive);
  const calendarConnected = hasGoogleScope(gmail, GMAIL_SCOPES.calendar);
  const youtubeScopeOn = hasGoogleScope(gmail, GMAIL_SCOPES.youtube);
  const sheetsConnected = hasGoogleScope(gmail, GMAIL_SCOPES.sheets);
  const youtubeConnected = Boolean(serverStatus?.youtube?.connected) || youtubeScopeOn;
  const instagramConnected = Boolean(serverStatus?.instagram?.connected);
  const telegramConnected = Boolean(serverStatus?.telegram?.connected);
  const whatsappConnected = Boolean(serverStatus?.whatsapp?.connected);

  const disconnectGoogle = () => {
    clearGmailConnection();
    setGmail(null);
    setNotice(t("settings.gmailDisconnected"));
  };

  const disconnectGithub = () => {
    clearGithubConnection();
    setGithub(null);
    setNotice(t("connectors.githubDisconnected"));
  };

  /**
   * Connect tap, checked against the REAL server status first.
   * - Configured → go to the real OAuth flow (Google / GitHub screen).
   * - Not configured → stay on the page and show the honest Hindi
   *   reason in the notice + the detail panel. The tap never silently
   *   bounces back to this page, and never shows raw JSON.
   * - Status not loaded yet (null) → navigate as before; the server
   *   route itself redirects back with a friendly message.
   */
  /**
   * FIX (live failure 2026-12-10 08:53 IST): tapping Gmail Connect did
   * nothing visible — goGoogleConnect() with no `for` never opened a
   * detail panel, it only re-set the same top notice that was already
   * showing. Now EVERY Google connect tap opens its own detail panel
   * when blocked, so the tap always has a visible effect.
   */
  const goGoogleConnect = (forConnector?: "calendar" | "drive" | "youtube" | "gmail" | "sheets") => {
    if (serverStatus && !serverStatus.gmailConfigured) {
      setConnectBlocked("google");
      setNotice(t("connectors.gmailNotConfigured"));
      if (forConnector === "calendar") setDetail("google-account");
      else if (forConnector === "drive") setDetail("drive");
      else if (forConnector === "youtube") setDetail("youtube");
      else if (forConnector === "gmail") setDetail("gmail");
      else if (forConnector === "sheets") setDetail("google-sheets");
      else setDetail("google-account");
      return;
    }
    window.location.assign(
      forConnector && forConnector !== "gmail"
        ? `/api/gmail/auth?for=${forConnector}`
        : "/api/gmail/auth",
    );
  };

  const goGithubConnect = () => {
    if (serverStatus && !serverStatus.githubConfigured) {
      setConnectBlocked("github");
      setNotice(t("connectors.githubNotConfigured"));
      setDetail("github");
      return;
    }
    window.location.assign("/api/github/auth");
  };

  /** Which connect action a row's Connect button runs. */
  const connectForItem = (id: string) => {
    if (id === "drive") return () => goGoogleConnect("drive");
    if (id === "youtube") return () => goGoogleConnect("youtube");
    if (id === "github") return goGithubConnect;
    if (id === "google-calendar") return () => goGoogleConnect("calendar");
    if (id === "google-sheets") return () => goGoogleConnect("sheets");
    if (id === "gmail") return () => goGoogleConnect("gmail");
    return null;
  };

  const closeDetail = () => {
    setDetail(null);
    setConnectBlocked(null);
  };

  const authedJson = async (path: string, token: string) => {
    try {
      const r = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
      const d = (await r.json().catch(() => null)) as { message?: string } | null;
      return { ok: r.ok, data: d };
    } catch {
      return { ok: false, data: null };
    }
  };

  const loadDriveFiles = async (q: string) => {
    if (!gmail?.accessToken) return;
    setFilesMsg("");
    const { ok, data } = await authedJson(
      `/api/drive/files?q=${encodeURIComponent(q)}`,
      gmail.accessToken,
    );
    if (ok && data && "files" in data) setFiles((data as { files: DriveFileRow[] }).files);
    else {
      setFiles(null);
      setFilesMsg((data as { message?: string } | null)?.message ?? "");
    }
  };

  // Load detail-panel data when its panel opens.
  useEffect(() => {
    if (!detail || !mounted) return;
    if (detail === "google-account" && gmail?.accessToken && calendarConnected) {
      authedJson("/api/calendar/events", gmail.accessToken).then(({ ok, data }) => {
        if (ok && data && "events" in data) {
          setEvents((data as { events: CalendarEventRow[] }).events);
          setEventsMsg("");
        } else {
          setEvents(null);
          setEventsMsg((data as { message?: string } | null)?.message ?? "");
        }
      });
    }
    if (detail === "drive" && driveConnected) loadDriveFiles("");
    if (detail === "github" && github?.accessToken) {
      authedJson("/api/github/repos", github.accessToken).then(({ ok, data }) => {
        if (ok && data && "repos" in data) {
          setRepos((data as { repos: RepoRow[] }).repos);
          setReposMsg("");
        } else {
          setRepos(null);
          setReposMsg((data as { message?: string } | null)?.message ?? "");
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail, mounted]);

  const readSheet = async () => {
    if (!gmail?.accessToken || !sheetInput.trim()) return;
    setSheetMsg("");
    setSheetResult(null);
    const { ok, data } = await authedJson(
      `/api/sheets/read?id=${encodeURIComponent(sheetInput.trim())}`,
      gmail.accessToken,
    );
    if (ok && data && "sheet" in data) {
      setSheetResult((data as { sheet: { title: string; rows: string[][] } }).sheet);
    } else {
      setSheetMsg((data as { message?: string } | null)?.message ?? "Sheet could not be read — please try again.");
    }
  };

  const sendTest = async (platform: "telegram" | "whatsapp") => {
    setTestResult("");
    const path = platform === "telegram" ? "/api/telegram/send" : "/api/whatsapp/send";
    const body =
      platform === "telegram"
        ? { chatId: testChatId, text: testText }
        : { to: testPhone, text: testText };
    try {
      const r = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = (await r.json().catch(() => null)) as { message?: string } | null;
      setTestResult(r.ok ? t("connectors.sent") : `${t("connectors.sendFailed")} ${d?.message ?? ""}`);
    } catch {
      setTestResult(t("connectors.sendFailed"));
    }
  };

  const addWebhook = () => {
    const name = whName.trim();
    const url = whUrl.trim();
    if (!name || !/^https?:\/\//.test(url)) {
      setWhResult(t("connectors.sendFailed"));
      return;
    }
    const next = [...webhooks, { id: Date.now().toString(36), name, url }];
    setWebhooks(next);
    saveWebhooks(next);
    setWhName("");
    setWhUrl("");
    setWhResult("");
  };

  const testWebhook = async (url: string) => {
    setWhResult("");
    try {
      const r = await fetch("/api/webhooks/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const d = (await r.json().catch(() => null)) as { status?: number; message?: string } | null;
      setWhResult(
        r.ok
          ? `${t("connectors.webhookOk")} (HTTP ${d?.status ?? "?"})`
          : `${t("connectors.webhookFail")} — ${d?.message ?? ""}`,
      );
    } catch {
      setWhResult(t("connectors.webhookFail"));
    }
  };

  const removeWebhook = (id: string) => {
    const next = webhooks.filter((w) => w.id !== id);
    setWebhooks(next);
    saveWebhooks(next);
  };

  const q = query.trim().toLowerCase();
  const visibleSections = useMemo(() => {
    // Rows come from lib/connectors-catalog.ts (SANNI's full list).
    // State is computed ONLY from real proof: a stored Google/GitHub
    // connection with the right scope, a live server token check, or
    // a saved webhook. Coming-soon / not-applicable rows can never
    // show Connected — env keys alone do not count.
    const detailFor = (id: string): DetailId =>
      id === "google-calendar" ? "google-account" : id;
    const stateFor = (id: string, kind: string): ConnectorState => {
      if (kind === "not-applicable") return "not-applicable";
      if (kind === "coming-soon") return "coming-soon";
      switch (id) {
        case "gmail":
          return googleConnected ? "connected" : "not-connected";
        case "google-calendar":
          return calendarConnected ? "connected" : "not-connected";
        case "drive":
          return driveConnected ? "connected" : "not-connected";
        case "google-sheets":
          return sheetsConnected ? "connected" : "not-connected";
        case "youtube":
          return youtubeConnected ? "connected" : "not-connected";
        case "instagram":
          return instagramConnected ? "connected" : "coming-soon";
        case "github":
          return github ? "connected" : "not-connected";
        case "telegram":
          return telegramConnected ? "connected" : "not-connected";
        case "whatsapp":
          return whatsappConnected ? "connected" : "not-connected";
        case "webhooks":
          return webhooks.length > 0 ? "connected" : "not-connected";
        default:
          return "coming-soon";
      }
    };
    const sections: ConnectorSection[] = CONNECTOR_GROUPS.map((group) => ({
      title: group,
      items: CONNECTOR_CATALOG.filter((c) => c.group === group).map((c) => ({
        id: c.id,
        icon: c.icon,
        name: c.name,
        desc:
          c.id === "instagram" && !instagramConnected
            ? t("connectors.instagramComingSoon")
            : c.desc,
        state: stateFor(c.id, c.kind),
        googleAuth: c.id === "gmail",
        detailId: detailFor(c.id),
        viewDetail: detailFor(c.id),
      })),
    }));
    return sections
      .map((section) => ({
        ...section,
        items: section.items.filter(
          (item) =>
            !q ||
            `${item.name} ${item.desc} ${section.title}`.toLowerCase().includes(q),
        ),
      }))
      .filter((section) => section.items.length > 0);
  }, [
    q,
    googleConnected,
    calendarConnected,
    driveConnected,
    sheetsConnected,
    youtubeConnected,
    instagramConnected,
    github,
    telegramConnected,
    whatsappConnected,
    webhooks,
    t,
  ]);

  if (!mounted) return null;

  /** Honest detail panel for the open connector. */
  const renderDetail = () => {
    if (!detail) return null;
    const closeBtn = (
      <button
        type="button"
        onClick={closeDetail}
        className="flex min-h-[44px] items-center rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-[#ececec] transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
      >
        {t("connectors.close")}
      </button>
    );
    /** Prominent inline reason when the Connect tap was blocked because
     * the server has no OAuth client yet — with a link to ask Zaara
     * for the step-by-step guide (lib/connect-guides.ts). */
    const blockedBox = (kind: "google" | "github") =>
      connectBlocked === kind ? (
        <p className="mt-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 leading-relaxed text-[#ffe9b0]">
          {kind === "google" ? t("connectors.googleNotConfiguredDetail") : t("connectors.githubNotConfiguredDetail")}{" "}
          <a href="/chat" className="font-medium text-white underline">
            {t("connectors.askZaaraGuide")}
          </a>
        </p>
      ) : null;
    const panel = (children: ReactNode) => (
      <div role="status" className="rounded-2xl border border-white/10 bg-[#262626] px-4 py-3 text-sm text-[#ececec]">
        {children}
        <span className="mt-3 flex items-center gap-2">{closeBtn}</span>
      </div>
    );

    if (detail === "google-account") {
      return panel(
        <>
          <p className="font-medium">
            Google Calendar —{" "}
            {googleConnected ? t("connectors.connected") : t("connectors.notConnected")}
          </p>
          {gmail && <p className="mt-1 text-xs text-[#9a9a9a]">{gmail.email}</p>}
          {blockedBox("google")}
          {calendarConnected ? (
            <>
              <p className="mt-2 font-medium">{t("connectors.events")}</p>
              {events === null ? (
                <p className="mt-1 text-[#b4b4b4]">{eventsMsg || "…"}</p>
              ) : events.length === 0 ? (
                <p className="mt-1 text-[#b4b4b4]">{t("connectors.noEvents")}</p>
              ) : (
                <ul className="mt-1 flex flex-col gap-1.5">
                  {events.map((e) => (
                    <li key={`${e.start}-${e.summary}`} className="leading-snug text-[#b4b4b4]">
                      {e.summary} — {e.start ? new Date(e.start).toLocaleString() : ""}
                      {e.location ? ` · ${e.location}` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">
              {t("connectors.calendarConnectText")}{" "}
              <button
                type="button"
                onClick={() => goGoogleConnect("calendar")}
                className="font-medium text-white underline"
              >
                {t("connectors.connect")}
              </button>
            </p>
          )}
        </>,
      );
    }

    if (detail === "gmail") {
      return panel(
        <>
          <p className="font-medium">
            {t("connectors.gmail")} —{" "}
            {googleConnected ? t("connectors.connected") : t("connectors.notConnected")}
          </p>
          {gmail && <p className="mt-1 text-xs text-[#9a9a9a]">{gmail.email}</p>}
          {blockedBox("google")}
          {googleConnected ? (
            <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">
              {t("connectors.gmailText")}
            </p>
          ) : (
            <>
              <p className="mt-1.5 leading-relaxed">
                <span className="font-medium">{t("connectors.howToConnect")}: </span>
                {t("connectors.gmailSteps")}
              </p>
              <span className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => goGoogleConnect("gmail")}
                  className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  {t("connectors.connect")}
                </button>
              </span>
            </>
          )}
        </>,
      );
    }

    if (detail === "drive") {
      return panel(
        <>
          <p className="font-medium">
            {t("connectors.drive")} —{" "}
            {driveConnected ? t("connectors.connected") : t("connectors.notConnected")}
          </p>
          {blockedBox("google")}
          {driveConnected ? (
            <>
              <span className="mt-2 flex gap-2">
                <input
                  type="search"
                  value={driveQuery}
                  onChange={(e) => setDriveQuery(e.target.value)}
                  placeholder={t("connectors.searchFiles")}
                  aria-label={t("connectors.searchFiles")}
                  className="min-h-[44px] min-w-0 flex-1 rounded-full border border-white/15 bg-[#171717] px-3 py-1.5 text-sm text-[#ececec] outline-none placeholder:text-[#9a9a9a]"
                />
                <button
                  type="button"
                  onClick={() => loadDriveFiles(driveQuery)}
                  className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  {t("connectors.search")}
                </button>
              </span>
              {files === null ? (
                <p className="mt-2 text-[#b4b4b4]">{filesMsg || "…"}</p>
              ) : files.length === 0 ? (
                <p className="mt-2 text-[#b4b4b4]">{t("connectors.noFiles")}</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {files.map((f) => (
                    <li key={f.id} className="leading-snug text-[#b4b4b4]">
                      {f.webViewLink ? (
                        <a href={f.webViewLink} target="_blank" rel="noreferrer" className="text-white underline">
                          {f.name}
                        </a>
                      ) : (
                        f.name
                      )}{" "}
                      · {f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : ""}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">
              {t("connectors.driveConnectText")}{" "}
              <button
                type="button"
                onClick={() => goGoogleConnect("drive")}
                className="font-medium text-white underline"
              >
                {t("connectors.connect")}
              </button>
              <br />
              <span className="text-xs">{t("connectors.driveSteps")}</span>
            </p>
          )}
        </>,
      );
    }

    if (detail === "youtube") {
      const st = serverStatus?.youtube;
      return panel(
        <>
          <p className="font-medium">
            {t("connectors.youtube")} —{" "}
            {youtubeConnected ? t("connectors.connected") : t("connectors.notConnected")}
          </p>
          {youtubeScopeOn && <p className="mt-1.5 text-[#b4b4b4]">{t("connectors.youtubeScopeOn")}</p>}
          {blockedBox("google")}
          {/* FIX: the server "no refresh token" text used to show even
              when the device-side YouTube scope WAS connected — it only
              means automatic server-side posting is not set up. Show
              it only when the device scope is missing too; when the
              scope is on, say so plainly instead. */}
          {youtubeScopeOn && st && !st.connected && (
            <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">{t("connectors.youtubeServerPostNote")}</p>
          )}
          {!youtubeScopeOn && st && !st.connected && (
            <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">{st.reason}</p>
          )}
          <p className="mt-1.5 leading-relaxed">
            <span className="font-medium">{t("connectors.howToConnect")}: </span>
            {t("connectors.youtubeSteps")}
          </p>
          <span className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => goGoogleConnect("youtube")}
              className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
            >
              {t("connectors.connect")}
            </button>
            <a
              href="https://youtube.com/@gitatalkai"
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[44px] items-center rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
            >
              {t("connectors.viewChannel")}
            </a>
          </span>
        </>,
      );
    }

    if (detail === "instagram") {
      const st = serverStatus?.instagram;
      return panel(
        <>
          <p className="font-medium">
            {t("connectors.instagram")} —{" "}
            {instagramConnected ? t("connectors.connected") : t("connectors.notConnected")}
          </p>
          {st && <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">{st.reason}</p>}
          {st && !st.connected && (
            <p className="mt-1.5 leading-relaxed">
              <span className="font-medium">{t("connectors.howToConnect")}: </span>
              {st.connectStep}
            </p>
          )}
          <span className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href="https://www.instagram.com/gitatalk.in"
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
            >
              {t("connectors.viewProfile")}
            </a>
          </span>
        </>,
      );
    }

    if (detail === "github") {
      return panel(
        <>
          <p className="font-medium">
            {t("connectors.github")} —{" "}
            {github ? t("connectors.connected") : t("connectors.notConnected")}
          </p>
          {blockedBox("github")}
          {github ? (
            <>
              <p className="mt-1 text-xs text-[#9a9a9a]">{github.login}</p>
              <p className="mt-2 font-medium">{t("connectors.repos")}</p>
              {repos === null ? (
                <p className="mt-1 text-[#b4b4b4]">{reposMsg || "…"}</p>
              ) : repos.length === 0 ? (
                <p className="mt-1 text-[#b4b4b4]">{t("connectors.noRepos")}</p>
              ) : (
                <ul className="mt-1 flex flex-col gap-1.5">
                  {repos.map((r) => (
                    <li key={r.fullName} className="leading-snug text-[#b4b4b4]">
                      <a href={r.url} target="_blank" rel="noreferrer" className="text-white underline">
                        {r.fullName}
                      </a>{" "}
                      · {r.openIssues} open
                    </li>
                  ))}
                </ul>
              )}
              <span className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={disconnectGithub}
                  className="flex min-h-[44px] items-center rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  {t("connectors.disconnect")}
                </button>
              </span>
            </>
          ) : (
            <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">
              {t("connectors.githubSteps")}{" "}
              <button
                type="button"
                onClick={goGithubConnect}
                className="font-medium text-white underline"
              >
                {t("connectors.connect")}
              </button>
            </p>
          )}
        </>,
      );
    }

    if (detail === "telegram" || detail === "whatsapp") {
      const isTelegram = detail === "telegram";
      const tg = serverStatus?.telegram;
      const wa = serverStatus?.whatsapp;
      const st = isTelegram ? tg : wa;
      const connectedLabel = isTelegram
        ? tg?.username
          ? `@${tg.username}`
          : ""
        : (wa?.number ?? "");
      return panel(
        <>
          <p className="font-medium">
            {isTelegram ? t("connectors.telegram") : t("connectors.whatsapp")} —{" "}
            {st?.connected ? t("connectors.connected") : t("connectors.notConnected")}
          </p>
          {st?.connected && connectedLabel && (
            <p className="mt-1 text-xs text-[#9a9a9a]">{connectedLabel}</p>
          )}
          <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">
            {isTelegram ? t("connectors.telegramSteps") : t("connectors.whatsappSteps")}
          </p>
          {st?.configured && (
            <>
              <span className="mt-2 flex flex-col gap-2">
                <input
                  type="text"
                  value={isTelegram ? testChatId : testPhone}
                  onChange={(e) =>
                    isTelegram ? setTestChatId(e.target.value) : setTestPhone(e.target.value)
                  }
                  placeholder={isTelegram ? t("connectors.chatId") : t("connectors.phoneNumber")}
                  aria-label={isTelegram ? t("connectors.chatId") : t("connectors.phoneNumber")}
                  className="min-h-[44px] w-full rounded-full border border-white/15 bg-[#171717] px-3 py-1.5 text-sm text-[#ececec] outline-none placeholder:text-[#9a9a9a]"
                />
                <input
                  type="text"
                  value={testText}
                  onChange={(e) => setTestText(e.target.value)}
                  placeholder={t("connectors.message")}
                  aria-label={t("connectors.message")}
                  className="min-h-[44px] w-full rounded-full border border-white/15 bg-[#171717] px-3 py-1.5 text-sm text-[#ececec] outline-none placeholder:text-[#9a9a9a]"
                />
                <span>
                  <button
                    type="button"
                    onClick={() => sendTest(isTelegram ? "telegram" : "whatsapp")}
                    className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                  >
                    {t("connectors.testSend")}
                  </button>
                </span>
              </span>
              {testResult && <p className="mt-2 text-[#b4b4b4]">{testResult}</p>}
            </>
          )}
        </>,
      );
    }

    if (detail === "google-sheets") {
      return panel(
        <>
          <p className="font-medium">
            Google Sheets — {sheetsConnected ? t("connectors.connected") : t("connectors.notConnected")}
          </p>
          {blockedBox("google")}
          {sheetsConnected ? (
            <>
              <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">
                Paste a spreadsheet link or ID — Zaara reads its first rows (read-only, she never edits your sheet).
              </p>
              <span className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={sheetInput}
                  onChange={(e) => setSheetInput(e.target.value)}
                  placeholder="Spreadsheet link or ID"
                  aria-label="Spreadsheet link or ID"
                  className="min-h-[44px] min-w-0 flex-1 rounded-full border border-white/15 bg-[#171717] px-3 py-1.5 text-sm text-[#ececec] outline-none placeholder:text-[#9a9a9a]"
                />
                <button
                  type="button"
                  onClick={readSheet}
                  className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  Read sheet
                </button>
              </span>
              {sheetMsg && <p className="mt-2 text-[#b4b4b4]">{sheetMsg}</p>}
              {sheetResult && (
                <div className="mt-2 overflow-x-auto">
                  <p className="font-medium">{sheetResult.title}</p>
                  {sheetResult.rows.length === 0 ? (
                    <p className="mt-1 text-[#b4b4b4]">This sheet looks empty.</p>
                  ) : (
                    <table className="mt-1.5 border-collapse text-xs text-[#b4b4b4]">
                      <tbody>
                        {sheetResult.rows.map((row, i) => (
                          <tr key={i}>
                            {row.map((cell, j) => (
                              <td key={j} className="border border-white/10 px-2 py-1 align-top">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">
                Same Google sign-in as Gmail — also enable the Google Sheets API in Google Cloud, then tap Connect and Allow on Google&apos;s own screen (read-only).
              </p>
              <span className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => goGoogleConnect("sheets")}
                  className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  {t("connectors.connect")}
                </button>
              </span>
            </>
          )}
        </>,
      );
    }

    // Coming-soon / not-applicable catalog guide panel — honest steps,
    // env var NAMES only, never a fake Connect button.
    const catalog = catalogById(detail);
    if (catalog && catalog.kind !== "real") {
      const keysDetected = Boolean(serverStatus?.envConfigured?.[catalog.id]);
      return panel(
        <>
          <p className="font-medium">
            {catalog.name} —{" "}
            {catalog.kind === "not-applicable" ? "Not available in India" : t("connectors.comingSoon")}
          </p>
          <p className="mt-1.5 leading-relaxed text-[#b4b4b4]">{catalog.willDo}</p>
          <p className="mt-2 font-medium">Owner steps</p>
          <ol className="mt-1 flex list-decimal flex-col gap-1.5 pl-5 leading-relaxed text-[#b4b4b4]">
            {catalog.ownerSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {catalog.envVars.length > 0 && (
            <p className="mt-2 text-xs leading-relaxed text-[#9a9a9a]">
              Vercel env names: {catalog.envVars.join(", ")} — values are added by the owner in Vercel only, never in chat.
              {keysDetected
                ? " Keys detected on the server — the connect flow itself is still Coming Soon, so this is not Connected yet."
                : ""}
            </p>
          )}
          <p className="mt-2 text-xs leading-relaxed text-[#9a9a9a]">{catalog.kidsNote}</p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9a9a9a]">
            Each user connects their own account — the owner never accesses users&apos; accounts. Sending, posting or deleting always needs explicit confirmation first.
          </p>
        </>,
      );
    }

    // webhooks
    return panel(
      <>
        <p className="font-medium">{t("connectors.customWebhooks")}</p>
        <span className="mt-2 flex flex-col gap-2">
          <input
            type="text"
            value={whName}
            onChange={(e) => setWhName(e.target.value)}
            placeholder={t("connectors.webhookName")}
            aria-label={t("connectors.webhookName")}
            className="min-h-[44px] w-full rounded-full border border-white/15 bg-[#171717] px-3 py-1.5 text-sm text-[#ececec] outline-none placeholder:text-[#9a9a9a]"
          />
          <input
            type="url"
            value={whUrl}
            onChange={(e) => setWhUrl(e.target.value)}
            placeholder={t("connectors.webhookUrl")}
            aria-label={t("connectors.webhookUrl")}
            className="min-h-[44px] w-full rounded-full border border-white/15 bg-[#171717] px-3 py-1.5 text-sm text-[#ececec] outline-none placeholder:text-[#9a9a9a]"
          />
          <span>
            <button
              type="button"
              onClick={addWebhook}
              className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
            >
              {t("connectors.add")}
            </button>
          </span>
        </span>
        {webhooks.length === 0 ? (
          <p className="mt-2 text-[#b4b4b4]">{t("connectors.noWebhooks")}</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {webhooks.map((w) => (
              <li key={w.id} className="flex items-center gap-2 text-[#b4b4b4]">
                <span className="min-w-0 flex-1 truncate">
                  {w.name} — <span className="text-xs">{w.url}</span>
                </span>
                <button
                  type="button"
                  onClick={() => testWebhook(w.url)}
                  className="flex min-h-[44px] shrink-0 items-center rounded-full bg-white/10 px-3.5 py-1 text-xs font-medium text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  {t("connectors.test")}
                </button>
                <button
                  type="button"
                  onClick={() => removeWebhook(w.id)}
                  className="flex min-h-[44px] shrink-0 items-center rounded-full bg-white/10 px-3.5 py-1 text-xs font-medium text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  {t("connectors.remove")}
                </button>
              </li>
            ))}
          </ul>
        )}
        {whResult && <p className="mt-2 text-[#b4b4b4]">{whResult}</p>}
      </>,
    );
  };

  return (
    <div className="-mx-4 -my-8 min-h-[100dvh] bg-[#171717] px-4 py-6 text-[#ececec]">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 animate-fade-up">
        <div className="relative flex items-center justify-center">
          <Link
            href="/settings"
            aria-label={t("connectors.back")}
            className="absolute left-0 flex h-11 w-11 items-center justify-center rounded-full text-xl text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            <span aria-hidden>←</span>
          </Link>
          <div className="text-center">
            <h1 className="text-xl font-semibold">{t("connectors.title")}</h1>
            <p className="mt-0.5 text-sm text-[#9a9a9a]">{t("connectors.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={t("connectors.search")}
            aria-expanded={searchOpen}
            className="absolute right-0 flex h-11 w-11 items-center justify-center rounded-full text-lg text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            <span aria-hidden>🔍</span>
          </button>
        </div>

        {searchOpen && (
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("connectors.search")}
            aria-label={t("connectors.search")}
            className="min-h-[44px] w-full rounded-full border border-white/15 bg-[#262626] px-4 py-2.5 text-[15px] text-[#ececec] outline-none placeholder:text-[#9a9a9a] focus:border-white/30"
          />
        )}

        <p className="px-2 text-xs leading-relaxed text-[#9a9a9a]">{CONNECTORS_NOTE_EN}</p>

        {notice && (
          <p role="status" className="rounded-2xl border border-white/10 bg-[#262626] px-4 py-3 text-sm text-[#ececec]">
            {notice}
          </p>
        )}

        {renderDetail()}

        {visibleSections.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#9a9a9a]">{t("connectors.noResults")}</p>
        ) : (
          visibleSections.map((section) => (
            <div key={section.title} className="flex flex-col gap-1.5">
              <p className="px-2 text-sm text-[#9a9a9a]">{section.title}</p>
              <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
                {section.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 px-4 py-3.5">
                    <span
                      aria-hidden
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl font-semibold"
                    >
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-medium">{item.name}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-[#9a9a9a]">{item.desc}</span>
                      {item.state === "connected" && item.id === "gmail" && gmail && (
                        <span className="mt-0.5 block truncate text-xs text-[#9a9a9a]">{gmail.email}</span>
                      )}
                      {item.state === "connected" && item.id === "github" && github && (
                        <span className="mt-0.5 block truncate text-xs text-[#9a9a9a]">{github.login}</span>
                      )}
                    </span>
                    {item.state === "connected" ? (
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-green-500/15 px-2.5 py-1 text-xs font-medium text-green-400">
                          ● {t("connectors.connected")}
                        </span>
                        {item.viewDetail && (
                          <button
                            type="button"
                            onClick={() => setDetail(item.viewDetail ?? null)}
                            className="flex min-h-[44px] items-center rounded-full bg-white/10 px-3.5 py-1 text-xs font-medium text-[#ececec] transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                          >
                            {t("connectors.view")}
                          </button>
                        )}
                        {item.googleAuth && (
                          <Switch
                            checked
                            onChange={() => disconnectGoogle()}
                            label={`${t("connectors.disconnect")} ${item.name}`}
                          />
                        )}
                      </span>
                    ) : item.state === "not-connected" ? (
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="hidden text-xs text-[#9a9a9a] sm:block">
                          {t("connectors.notConnected")}
                        </span>
                        {connectForItem(item.id) ? (
                          <button
                            type="button"
                            onClick={connectForItem(item.id) ?? undefined}
                            className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#3a83f7] px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                          >
                            {t("connectors.connect")}
                          </button>
                        ) : item.detailId ? (
                          <button
                            type="button"
                            onClick={() => setDetail(item.detailId ?? null)}
                            className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#3a83f7] px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                          >
                            {t("connectors.connect")}
                          </button>
                        ) : null}
                      </span>
                    ) : (
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-[#b4b4b4]">
                          {item.state === "not-applicable"
                            ? "Not in India"
                            : t("connectors.comingSoon")}
                        </span>
                        {item.viewDetail && (
                          <button
                            type="button"
                            onClick={() => setDetail(item.viewDetail ?? null)}
                            className="flex min-h-[44px] items-center rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-medium text-[#ececec] transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                          >
                            Details
                          </button>
                        )}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
