"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Loading from "@/components/Loading";
import { deleteAllSessions } from "@/lib/db/chat";
import { loadProfile, saveProfile } from "@/lib/memory";
import { clearAllMemoryEverywhere } from "@/lib/deletion";
import { clearGmailConnection, GMAIL_SCOPES, hasGoogleScope, loadGmailConnection, type GmailConnection } from "@/lib/gmail";
import { loadGithubConnection } from "@/lib/github";
import { loadWebhooks } from "@/lib/webhooks";
import { translate, useLanguage } from "@/lib/i18n";
import { zaaraVoiceName } from "@/lib/voice";
import { setVoiceDiagnosticsEnabled, voiceDiagnosticsEnabled } from "@/lib/voice-diagnostics";
import { liveCallEnabled, setLiveCallEnabled } from "@/lib/gemini-live-core";
import { moodGlowEnabled, setMoodGlowEnabled } from "@/lib/mood-glow";
import { setWorldScenesEnabled, worldScenesEnabled } from "@/lib/world-scenes";
import { AUDIENCE_MODE_INFO, normalizeAudienceMode, type AudienceMode } from "@/lib/audience";
import { applyTheme } from "@/lib/theme";
import { applyMoodBackground } from "@/lib/mood-bg";
import type { AssistantTone, ThemeMode, UserProfile } from "@/lib/types";
import { ZAARA_ABOUT_LINE, ZAARA_COPYRIGHT_YEAR } from "@/lib/credit";
import { ACCOUNT_NOTE, clearAccount, exportTransferBundle, importTransferBundle, loadAccount, setGuestProfile, setNamedProfile, type LocalAccount } from "@/lib/account-transfer";
import { CRON_GUIDE_EN, SEND_TOKEN_GUIDE_EN, SESSION_SECURITY_EN } from "@/lib/auth-doors";
import { FAL_TEST_CHECKLIST_EN, FAL_TEST_NOTE_EN, FAL_TEST_RECOVERY_EN, FAL_TEST_SAMPLE_PROMPT_IMAGE, FAL_TEST_SAMPLE_PROMPT_VIDEO } from "@/lib/fal-test-pack";
import { SCREEN_SHARE_NOTE_EN } from "@/lib/screen-share";
import { COMPANION_NOTE_EN, loadReminders, deleteReminder, type Reminder } from "@/lib/daily-companion";
import { AVATAR_CLIP_SLOTS, AVATAR_CLIPS_NOTE, AVATAR_CLIP_UPLOAD_STEPS, AVATAR_CLIP_MISSING_NOTE, AVATAR_CLIP_PREVIEW_NOTE_EN, validateClipFile, type AvatarClipId } from "@/lib/avatar-clips";
import PwaInstall from "@/components/PwaInstall";

/** iOS-style switch, like the toggles in the reference settings screen. */
function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-8 w-[52px] shrink-0 rounded-full transition after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] ${
        checked ? "bg-[#8b63c2] shadow-[0_2px_10px_rgba(139,99,194,0.5)]" : "bg-white/20"
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 h-7 w-7 rounded-full bg-white shadow transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="px-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#8a8a8e]">
      {children}
    </p>
  );
}

function Row({
  icon,
  title,
  subtitle,
  href,
  children,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  href?: string;
  children?: ReactNode;
}) {
  const inner = (
    <>
      <span
        aria-hidden
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8b63c2]/15 text-xl"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-medium text-[#ececec]">{title}</span>
        {subtitle && <span className="mt-0.5 block text-sm leading-snug text-[#9a9a9a]">{subtitle}</span>}
      </span>
      {children}
      {href && (
        <span aria-hidden className="shrink-0 text-xl text-[#8a8a8e]">
          ›
        </span>
      )}
    </>
  );
  const classes = "flex items-center gap-3.5 px-4 py-3.5";
  return href ? (
    <Link href={href} className={`${classes} transition hover:bg-white/5`}>
      {inner}
    </Link>
  ) : (
    <div className={classes}>{inner}</div>
  );
}

function Badge({ tone, children }: { tone: "green" | "gray"; children: ReactNode }) {
  return (
    <span
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        tone === "green"
          ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
          : "bg-white/[0.07] text-[#b4b4b4] ring-1 ring-white/10"
      }`}
    >
      <span
        aria-hidden
        className={`h-1.5 w-1.5 rounded-full ${tone === "green" ? "bg-emerald-400" : "bg-[#8a8a8e]"}`}
      />
      {children}
    </span>
  );
}

function ModePreview({ mode }: { mode: ThemeMode }) {
  const base = "relative h-20 w-full overflow-hidden rounded-2xl border border-white/15";
  if (mode === "light") {
    return (
      <div className={`${base} bg-white`}>
        <span aria-hidden className="absolute left-2.5 top-2.5 block h-1.5 w-12 rounded bg-black/20" />
        <span aria-hidden className="absolute left-2.5 top-5 block h-1.5 w-8 rounded bg-black/15" />
        <span aria-hidden className="absolute bottom-2 right-2 block h-3 w-3 rounded-full bg-[#d97b4f]" />
      </div>
    );
  }
  if (mode === "dark") {
    return (
      <div className={`${base} bg-black`}>
        <span aria-hidden className="absolute left-2.5 top-2.5 block h-1.5 w-12 rounded bg-white/25" />
        <span aria-hidden className="absolute left-2.5 top-5 block h-1.5 w-8 rounded bg-white/20" />
        <span aria-hidden className="absolute bottom-2 right-2 block h-3 w-3 rounded-full bg-[#e0784a]" />
      </div>
    );
  }
  return (
    <div
      className={base}
      style={{ background: "linear-gradient(135deg, #ffffff 50%, #000000 50%)" }}
    >
      <span aria-hidden className="absolute left-2.5 top-2.5 block h-1.5 w-12 rounded bg-black/20" />
      <span aria-hidden className="absolute left-2.5 top-5 block h-1.5 w-8 rounded bg-black/15" />
      <span aria-hidden className="absolute bottom-2 right-2 block h-3 w-3 rounded-full bg-[#e0784a]" />
    </div>
  );
}

type ExpandedSection = "personality" | "voice" | null;

export default function SettingsPage() {
  const { locale } = useLanguage();
  // Settings is ALWAYS in English — SANNI's rule, whatever language
  // the rest of the site uses. `st` reads the English strings directly.
  const st = (path: string) => translate("en", path);
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notice, setNotice] = useState("");
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  // Gmail: the user's own connected account (tokens live on this device
  // only — the site owner never sees them). Loaded from localStorage.
  const [gmail, setGmail] = useState<GmailConnection | null>(null);
  const [gmailNotice, setGmailNotice] = useState("");
  // Connector states mirror the REAL Connectors page — never hardcoded
  // "Coming soon": GitHub + webhooks from this device, Telegram /
  // WhatsApp from the live server status route.
  const [githubConnected, setGithubConnected] = useState(false);
  const [webhookCount, setWebhookCount] = useState(0);
  const [telegramConnected, setTelegramConnected] = useState(false);
  const [whatsappConnected, setWhatsappConnected] = useState(false);
  const [expanded, setExpanded] = useState<ExpandedSection>(null);
  // Voice diagnostics (round-3 stutter investigation): OFF by default.
  const [voiceDiag, setVoiceDiag] = useState(false);
  // Gemini Live call (speech-to-speech streaming): ON by default,
  // automatic fallback to the standard call if Live cannot start.
  const [liveCall, setLiveCall] = useState(true);
  // Mood glow (her halo colour follows the feeling in the words):
  // ON by default; OFF restores the static teal orb.
  const [moodGlow, setMoodGlow] = useState(true);
  // World scenes (sunset, stars, roses, rain, mountains, sea drift
  // behind Zaara; she chooses, the user presses nothing): ON by
  // default; OFF restores the previous abstract mood scenes.
  const [worldScenes, setWorldScenes] = useState(true);
  const [account, setAccount] = useState<LocalAccount | null>(null);
  const [accountName, setAccountName] = useState("");
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [transferCode, setTransferCode] = useState("");
  const [engines, setEngines] = useState<{ label: string; role: string; connected: boolean }[]>([]);
  // Phase 16/17 honest door booleans from /api/health (never values).
  const [doors, setDoors] = useState<{ falConfigured: boolean; sendTokenConfigured: boolean; cronSecretConfigured: boolean } | null>(null);
  const [falChecked, setFalChecked] = useState<boolean[]>([]);
  const [clipPreviews, setClipPreviews] = useState<Partial<Record<AvatarClipId, string>>>({});
  const [clipMsg, setClipMsg] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [noResults, setNoResults] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    setVoiceDiag(voiceDiagnosticsEnabled());
    setLiveCall(liveCallEnabled());
    setMoodGlow(moodGlowEnabled());
    setWorldScenes(worldScenesEnabled());
    setProfile(loadProfile());
    setAccount(loadAccount());
    setReminders(loadReminders());
    void fetch("/api/health").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.engines) setEngines(d.engines); if (d?.doors) setDoors(d.doors); }).catch(() => undefined);
    setGmail(loadGmailConnection());
    setGithubConnected(loadGithubConnection() !== null);
    setWebhookCount(loadWebhooks().length);
    // Telegram / WhatsApp live status from the server (bot token /
    // Business number actually reachable, not just configured).
    void fetch("/api/connectors/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setTelegramConnected(Boolean(d.telegram?.connected));
        setWhatsappConnected(Boolean(d.whatsapp?.connected));
      })
      .catch(() => undefined);
    // The OAuth callback lands here with ?gmail=connected or ?gmail=error;
    // show the outcome once, then clean the URL. (It now lands on
    // /connectors first; this stays for old links.)
    // SINGLE SOURCE OF TRUTH — same rule as the Connectors page: the
    // success banner shows ONLY when a stored connection really
    // exists. A ?gmail=connected with no stored connection means the
    // save failed, and says so honestly instead of lying.
    const params = new URLSearchParams(window.location.search);
    const g = params.get("gmail");
    const storedGmail = loadGmailConnection();
    if (g === "connected")
      setGmailNotice(
        storedGmail ? st("settings.gmailConnectedNote") : st("connectors.gmailSaveFailed"),
      );
    else if (g === "save-failed") setGmailNotice(st("connectors.gmailSaveFailed"));
    else if (g === "error") setGmailNotice(st("settings.gmailError"));
    if (g) window.history.replaceState(null, "", window.location.pathname);
    // Deep links from the chat menu (/settings#voice, /settings#personality)
    // open that section and land on it.
    const hash = window.location.hash;
    if (hash === "#voice" || hash === "#personality") {
      setExpanded(hash.slice(1) as ExpandedSection);
      setTimeout(() => {
        document.querySelector(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Search filters every row by its keywords; groups hide when empty.
  // While searching, the detail blocks show too, so a match is never
  // hidden inside a collapsed row.
  useEffect(() => {
    // Phase 19: coalesce search filtering to one paint per frame.
    const raf = requestAnimationFrame(() => {
    const root = listRef.current;
    if (!root) return;
    const q = query.trim().toLowerCase();
    root.querySelectorAll<HTMLElement>("[data-search]").forEach((el) => {
      el.hidden = q !== "" && !(el.dataset.search ?? "").includes(q);
    });
    let anyVisible = false;
    root.querySelectorAll<HTMLElement>("[data-search-group]").forEach((group) => {
      const visible = [...group.querySelectorAll<HTMLElement>("[data-search]")].some(
        (el) => !el.hidden,
      );
      group.hidden = q !== "" && !visible;
      if (visible) anyVisible = true;
    });
    setNoResults(q !== "" && !anyVisible);
    });
    return () => cancelAnimationFrame(raf);
  }, [query]);

  if (!mounted || !profile) return <Loading />;

  const update = (patch: Partial<UserProfile>) => {
    const next = { ...profile, ...patch };
    setProfile(next);
    saveProfile(next);
    if (patch.theme) applyTheme(patch.theme);
    if (patch.tone !== undefined || patch.moodBackground !== undefined) {
      applyMoodBackground({ tone: next.tone, moodBackground: next.moodBackground });
    }
  };

  const clearChats = () => {
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      // The armed confirmation expires: a stray second tap minutes
      // later must never wipe memory by accident.
      window.setTimeout(() => setConfirmClearAll(false), 6000);
      return;
    }
    // True deletion everywhere: chats, facts, worker copies,
    // pending background work, learned skills, decision log.
    deleteAllSessions();
    clearAllMemoryEverywhere();
    setConfirmClearAll(false);
    setNotice("Deleted — all memory is gone from this device, background work and learned skills included.");
  };

  const disconnectGmail = () => {
    clearGmailConnection();
    setGmail(null);
    setGmailNotice(st("settings.gmailDisconnected"));
  };

  const theme = profile.theme ?? "system";
  const modes: ThemeMode[] = ["light", "dark", "system"];
  const searching = query.trim() !== "";
  // Voice row shows the voice that will actually speak
  // the reply (Gemini Sulafat since 2026-12-12) — the name comes
  // from lib/voice, not from a locale branch in this UI file.
  const voiceName = zaaraVoiceName(locale);
  const toggleExpanded = (key: Exclude<ExpandedSection, null>) =>
    setExpanded((v) => (v === key ? null : key));

  const tones: { key: AssistantTone; name: string; text: string }[] = [
    { key: "warm", name: st("settings.toneWarm"), text: st("settings.toneWarmText") },
    { key: "playful", name: st("settings.tonePlayful"), text: st("settings.tonePlayfulText") },
    { key: "calm", name: st("settings.toneCalm"), text: st("settings.toneCalmText") },
  ];

  return (
    <div className="-mx-4 -my-8 min-h-[100dvh] bg-[#141416] px-4 pb-10 pt-0 text-[#ececec]">
      {/* Soft brand wash at the top — the only decoration on the page. */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(80%_100%_at_50%_0%,rgba(139,99,194,0.22),transparent_70%)]"
      />
      <div ref={listRef} className="relative mx-auto flex w-full max-w-2xl flex-col gap-6 animate-fade-up">
        {/* Sticky header with blur — title stays visible while scrolling. */}
        <div className="sticky top-0 z-20 -mx-4 flex items-center justify-center bg-[#141416]/85 px-4 pb-3 pt-4 backdrop-blur-xl">
          <Link
            href="/chat"
            aria-label="Back to chat"
            className="absolute left-4 flex h-11 w-11 items-center justify-center rounded-full text-xl text-[#ececec] transition hover:bg-white/10 active:scale-95"
          >
            <span aria-hidden>←</span>
          </Link>
          <h1 className="text-center text-xl font-bold tracking-tight">{st("settings.title")}</h1>
          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              setQuery("");
            }}
            aria-label={st("settings.searchSettings")}
            aria-expanded={searchOpen}
            className="absolute right-4 flex h-11 w-11 items-center justify-center rounded-full text-lg text-[#ececec] transition hover:bg-white/10 active:scale-95"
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
            placeholder={st("settings.searchSettings")}
            aria-label={st("settings.searchSettings")}
            className="w-full rounded-2xl border border-white/15 bg-[#262626] px-4 py-3 text-[15px] text-[#ececec] shadow-[0_10px_32px_rgba(0,0,0,0.35)] outline-none placeholder:text-[#9a9a9a] focus:border-[#8b63c2]/60"
          />
        )}

        {noResults && (
          <p className="py-10 text-center text-sm text-[#9a9a9a]">{st("settings.noSettingsFound")}</p>
        )}

        {/* Account — who is using Zaara. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <div className="divide-y divide-white/10 rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <div data-search="manage account profile name guest">
              <Row
                icon="👤"
                title={st("settings.manageAccount")}
                subtitle={profile.name ? profile.name : st("settings.guest")}
                href="/profile"
              />
            </div>
            {/* App language is always English (SANNI 2026-12-11) — no
                picker here. Zaara still replies in the language you speak. */}
            <div data-search="language english app language">
              <Row icon="🌐" title="App language" subtitle="Always English — Zaara replies in the language you speak.">
                <span className="shrink-0 rounded-full bg-[#8b63c2] px-2.5 py-1 text-xs font-semibold text-white">
                  English ✓
                </span>
              </Row>
            </div>
          </div>
        </div>

        {/* Preferences — how Zaara looks, sounds, and talks. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>{st("settings.preferences")}</SectionLabel>
          <div className="divide-y divide-white/10 rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <div data-search="avatar motion face">
              <Row icon="🖼️" title={st("settings.avatarTitle")} subtitle={st("settings.avatarText")}>
                <Switch
                  checked={profile.avatarMotion}
                  onChange={(v) => update({ avatarMotion: v })}
                  label={st("settings.avatarMotion")}
                />
              </Row>
            </div>
            <div data-search="persona manager personality tone warm playful calm" id="personality" className="scroll-mt-20">
              <button
                type="button"
                onClick={() => toggleExpanded("personality")}
                aria-expanded={expanded === "personality"}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-white/[0.04]"
              >
                <span
                  aria-hidden
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8b63c2]/15 text-xl"
                >
                  💖
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] text-[#ececec]">{st("settings.personaManager")}</span>
                  <span className="mt-0.5 block text-sm text-[#9a9a9a]">{st("settings.personalityTitle")}</span>
                </span>
                <span aria-hidden className={`shrink-0 text-lg text-[#9a9a9a] transition-transform ${expanded === "personality" ? "rotate-90" : ""}`}>
                  ›
                </span>
              </button>
              {(expanded === "personality" || searching) && (
                <div data-search="personality tone warm playful calm" className="border-t border-white/10 px-4 py-3.5">
                  <p className="text-sm text-[#9a9a9a]">{st("settings.personalityText")}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={st("settings.personalityTitle")}>
                    {tones.map((option) => {
                      const selected = (profile.tone ?? "warm") === option.key;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => update({ tone: option.key })}
                          className={`relative rounded-2xl border px-2.5 py-2.5 text-left transition ${
                            selected
                              ? "border-[#8b63c2] bg-[#8b63c2]/15"
                              : "border-white/10 hover:border-white/25"
                          }`}
                        >
                          {selected && (
                            <span
                              aria-hidden
                              className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8b63c2] text-[11px] font-bold text-white"
                            >
                              ✓
                            </span>
                          )}
                          <span className={`block text-[15px] font-semibold ${selected ? "text-[#c3aee4]" : "text-[#ececec]"}`}>
                            {option.name}
                          </span>
                          <span className="mt-0.5 block text-xs leading-snug text-[#9a9a9a]">{option.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div data-search="voice gemini sulafat elevenlabs speak speed" id="voice" className="scroll-mt-20">
              <button
                type="button"
                onClick={() => toggleExpanded("voice")}
                aria-expanded={expanded === "voice"}
                className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-white/[0.04]"
              >
                <span
                  aria-hidden
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8b63c2]/15 text-xl"
                >
                  🎙️
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] text-[#ececec]">{st("settings.voiceRow")}</span>
                  <span className="mt-0.5 block text-sm text-[#9a9a9a]">{voiceName}</span>
                </span>
                <span aria-hidden className={`shrink-0 text-lg text-[#9a9a9a] transition-transform ${expanded === "voice" ? "rotate-90" : ""}`}>
                  ›
                </span>
              </button>
              {(expanded === "voice" || searching) && (
                <div data-search="voice read aloud speed rate" className="border-t border-white/10 px-4 py-3.5">
                  <label className="block text-sm text-[#b4b4b4]">
                    {st("settings.voiceRate")}: {profile.voiceRate.toFixed(1)}×
                    <input
                      type="range"
                      min={0.6}
                      max={1.4}
                      step={0.1}
                      value={profile.voiceRate}
                      onChange={(e) => update({ voiceRate: Number(e.target.value) })}
                      className="mt-2 w-full accent-[#7448a6]"
                    />
                  </label>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3.5">
                    <span className="min-w-0">
                      <span className="block text-[15px] font-medium text-[#ececec]">
                        Live call
                      </span>
                      <span className="mt-0.5 block text-sm leading-snug text-[#9a9a9a]">
                        Real-time speech-to-speech calling with Gemini Live — smooth like a phone call, with natural interruptions. If it cannot connect, the standard call takes over automatically.
                      </span>
                    </span>
                    <Switch
                      checked={liveCall}
                      onChange={(v) => {
                        setLiveCall(v);
                        setLiveCallEnabled(v);
                      }}
                      label="Live call"
                    />
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3.5">
                    <span className="min-w-0">
                      <span className="block text-[15px] font-medium text-[#ececec]">
                        Voice diagnostics
                      </span>
                      <span className="mt-0.5 block text-sm leading-snug text-[#9a9a9a]">
                        Shows a live voice log on the call screen (engine, speed, gaps) to find why the voice stutters. Numbers only, stays on this device.
                      </span>
                    </span>
                    <Switch
                      checked={voiceDiag}
                      onChange={(v) => {
                        setVoiceDiag(v);
                        setVoiceDiagnosticsEnabled(v);
                      }}
                      label="Voice diagnostics"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Who is using Zaara — kids / student / young / professional /
            senior. One face stays the same; only tone, words, speed and
            tools change. Kids mode is safety-first (see lib/audience.ts).
            Senior mode turns on bigger text + slower voice. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>Who is using Zaara?</SectionLabel>
          <div className="divide-y divide-white/10 rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <div data-search="audience kids student young professional senior bachcha buzurg mode">
              <div className="px-4 py-3.5">
                <p className="text-sm text-[#9a9a9a]">
                  One face, different styles — pick who is chatting. Kids mode is strictly safe: simple fun words, homework and stories only, no personal questions, no ads.
                </p>
                <p className="mt-2 text-sm font-medium text-[#ececec]">
                  Current mode: {AUDIENCE_MODE_INFO.find((m) => m.mode === normalizeAudienceMode(profile.audienceMode))?.label}
                </p>
                {normalizeAudienceMode(profile.audienceMode) === "kids" && (
                  <button
                    type="button"
                    onClick={() => update({ audienceMode: "young" as AudienceMode, audienceModeSetAt: Date.now() })}
                    className="mt-2 flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                  >
                    Turn off Kids mode (grown-up)
                  </button>
                )}
                <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Who is using Zaara?">
                  {AUDIENCE_MODE_INFO.map((info) => {
                    const selected = normalizeAudienceMode(profile.audienceMode) === info.mode;
                    return (
                      <button
                        key={info.mode}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          const patch: Partial<UserProfile> =
                            info.mode === "senior"
                              ? { audienceMode: info.mode as AudienceMode, audienceModeSetAt: Date.now(), largeText: true, voiceRate: 0.8 }
                              : { audienceMode: info.mode as AudienceMode, audienceModeSetAt: Date.now() };
                          update(patch);
                        }}
                        className={`relative rounded-2xl border px-3 py-2.5 text-left transition ${
                          selected ? "border-[#8b63c2] bg-[#8b63c2]/15" : "border-white/10 hover:border-white/25"
                        }`}
                      >
                        {selected && (
                          <span
                            aria-hidden
                            className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#8b63c2] text-[11px] font-bold text-white"
                          >
                            ✓
                          </span>
                        )}
                        <span className={`block text-[15px] font-semibold ${selected ? "text-[#c3aee4]" : "text-[#ececec]"}`}>
                          {info.icon} {info.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-[#9a9a9a]">{info.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div data-search="large text bigger font senior reading">
              <Row icon="🔎" title="Bigger text" subtitle="Larger, easier-to-read chat text (Senior mode turns it on).">
                <Switch
                  checked={profile.largeText === true}
                  onChange={(v) => update({ largeText: v })}
                  label="Bigger text"
                />
              </Row>
            </div>
          </div>
        </div>

        {/* Connectors — Gmail and YouTube connect for real (Google
            OAuth, tokens on this device); the rows below mirror the
            Connectors page state instead of saying "Coming soon". */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>{st("settings.connectors")}</SectionLabel>
          <div className="divide-y divide-white/10 rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <div data-search="connectors gmail youtube google workspace github telegram whatsapp webhooks">
              <Row icon="🔌" title={st("settings.connectors")} subtitle={st("settings.connectorsRowText")} href="/connectors" />
            </div>
            <div data-search="google workspace gmail email calendar connected">
              <Row icon="📧" title={st("settings.googleWorkspaceGmail")} subtitle={st("settings.googleWorkspaceGmailText")} href="/connectors">
                {gmail ? (
                  <Badge tone="green">● {st("settings.connected")}</Badge>
                ) : (
                  <Badge tone="gray">{st("settings.notConnected")}</Badge>
                )}
              </Row>
            </div>
            <div data-search="youtube videos playlists watch history">
              <Row icon="▶️" title={st("settings.youtubeRow")} subtitle={st("settings.youtubeRowText")} href="/connectors">
                {hasGoogleScope(gmail, GMAIL_SCOPES.youtube) ? (
                  <Badge tone="green">● {st("settings.connected")}</Badge>
                ) : (
                  <Badge tone="gray">{st("settings.notConnected")}</Badge>
                )}
              </Row>
            </div>
            <div data-search="github code pull requests repos">
              <Row icon="🐙" title={st("settings.githubRow")} subtitle={st("settings.githubRowText")} href="/connectors">
                {githubConnected ? (
                  <Badge tone="green">● {st("settings.connected")}</Badge>
                ) : (
                  <Badge tone="gray">{st("settings.notConnected")}</Badge>
                )}
              </Row>
            </div>
            <div data-search="telegram whatsapp messages alerts">
              <Row icon="💬" title={st("settings.telegramWhatsapp")} subtitle={st("settings.telegramWhatsappText")} href="/connectors">
                {telegramConnected || whatsappConnected ? (
                  <Badge tone="green">
                    ● {st("settings.connected")}
                    {telegramConnected && whatsappConnected ? "" : telegramConnected ? " (Telegram)" : " (WhatsApp)"}
                  </Badge>
                ) : (
                  <Badge tone="gray">{st("settings.notConnected")}</Badge>
                )}
              </Row>
            </div>
            <div data-search="custom tools webhooks zapier api">
              <Row icon="🧩" title={st("settings.customTools")} href="/connectors">
                {webhookCount > 0 ? (
                  <Badge tone="green">
                    ● {webhookCount} webhook{webhookCount > 1 ? "s" : ""}
                  </Badge>
                ) : (
                  <Badge tone="gray">{st("settings.notConnected")}</Badge>
                )}
              </Row>
            </div>
          </div>
          {gmailNotice && (
            <p role="status" className="px-2 text-sm text-[#b4b4b4]">
              {gmailNotice}
            </p>
          )}
          {gmail && (
            <div className="px-2">
              <button
                type="button"
                onClick={disconnectGmail}
                className="text-sm font-medium text-blush-300 transition hover:text-blush-400"
              >
                {st("settings.gmailDisconnect")} ({gmail.email})
              </button>
            </div>
          )}
        </div>

        {/* Data & privacy — everything stays on this device. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>{st("settings.dataPrivacy")}</SectionLabel>
          <div className="divide-y divide-white/10 rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <div data-search="memory clear chats delete">
              <div className="m-2 flex items-center gap-3.5 rounded-2xl border border-red-500/25 bg-red-500/[0.07] px-4 py-3.5">
                <span
                  aria-hidden
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-xl"
                >
                  🗑️
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-medium">{st("settings.memoryTitle")}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-[#9a9a9a]">{st("settings.memoryText")}</span>
                  {notice && <span className="mt-1 block text-sm text-[#fca5a5]">{notice}</span>}
                </span>
                <button
                  type="button"
                  onClick={clearChats}
                  className="flex min-h-[44px] shrink-0 items-center rounded-2xl bg-[#e5484d] px-4 py-2.5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(229,72,77,0.4)] transition hover:bg-[#d93a3f] active:scale-[0.98]"
                >
                  {confirmClearAll ? "Tap again to delete everything" : "Clear all memory"}
                </button>
              </div>
            </div>
            <div data-search="chat history past chats">
              <Row icon="🕐" title={st("settings.chatHistory")} href="/chat" />
            </div>
            {/* Privacy — highlighted on its own so the "on this device
                only" promise is impossible to miss (UI Batch 3). */}
            <div
              data-search="privacy name chats device only"
              className="m-2 rounded-2xl border border-[#8b63c2]/30 bg-[#8b63c2]/10"
            >
              <Row icon="🔒" title={st("settings.privacy")} subtitle={st("settings.privacyText")} />
            </div>
          </div>
        </div>

        {/* Appearance — light, dark, or system. */}
        <div data-search-group id="appearance" className="flex flex-col gap-2.5 scroll-mt-20">
          <SectionLabel>{st("settings.appearance")}</SectionLabel>
          <div data-search="appearance theme light dark system color mode" className="rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)] px-4 py-4">
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8b63c2]/15 text-xl"
              >
                🌙
              </span>
              <span className="text-[16px] font-medium">{st("settings.colorMode")}</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {modes.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={theme === mode}
                  onClick={() => update({ theme: mode })}
                  className={`rounded-2xl p-1 transition ${
                    theme === mode ? "ring-2 ring-[#8b63c2]" : "ring-1 ring-white/10 hover:ring-white/25"
                  }`}
                >
                  <ModePreview mode={mode} />
                  <span
                    className={`mt-2 block pb-1 text-center text-sm ${
                      theme === mode ? "font-medium text-[#c3aee4]" : "text-[#b4b4b4]"
                    }`}
                  >
                    {st(`settings.${mode}`)}
                    {theme === mode ? " ✓" : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>
          {/* Mood background — subtle time-of-day + tone tint on the app
              shell. Default ON; turning it off removes the tint at once. */}
          <div data-search="appearance mood background tint color time day" className="rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <Row icon="🎨" title={st("settings.moodBackground")} subtitle={st("settings.moodBackgroundText")}>
              <Switch
                checked={profile.moodBackground !== false}
                onChange={(v) => update({ moodBackground: v })}
                label={st("settings.moodBackground")}
              />
            </Row>
          </div>
          {/* Mood glow — the light behind Zaara's avatar follows the
              feeling in the conversation (golden happy, red angry,
              soft blue sad, and every mood between). Default ON. */}
          <div data-search="appearance mood glow color avatar feeling happy angry sad" className="rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <Row
              icon="💡"
              title="Mood glow"
              subtitle="The light behind Zaara changes with the feeling in your words — golden when happy, red when angry, soft blue when sad."
            >
              <Switch
                checked={moodGlow}
                onChange={(v) => {
                  setMoodGlow(v);
                  setMoodGlowEnabled(v);
                }}
                label="Mood glow"
              />
            </Row>
          </div>
          {/* World scenes — a beloved world behind Zaara: golden
              sunset, starry sky, rose garden, gentle rain,
              mountains and sea. She chooses the scene herself from
              the conversation, her mood and the time of day — you
              press nothing. Default ON. */}
          <div data-search="appearance world scenes sunset stars roses rain mountains sea background" className="rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <Row
              icon="🌅"
              title="World scenes"
              subtitle="Sunset, stars, roses, rain, mountains and sea drift behind Zaara. She chooses the scene herself — you press nothing."
            >
              <Switch
                checked={worldScenes}
                onChange={(v) => {
                  setWorldScenes(v);
                  setWorldScenesEnabled(v);
                }}
                label="World scenes"
              />
            </Row>
          </div>
        </div>

        {/* Get support. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>{st("settings.getSupport")}</SectionLabel>
          <div className="divide-y divide-white/10 rounded-3xl border border-white/[0.07] bg-[#262626] shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <div data-search="help support">
              <Row icon="❓" title={st("nav.help")} href="/help" />
            </div>
            <div data-search="report problem issue bug feedback">
              <Row icon="⚑" title={st("settings.reportProblem")} href="/help" />
            </div>
            <div data-search="about zaara">
              <Row icon="ℹ️" title={st("nav.about")} href="/about" />
            </div>
          </div>
        </div>

        {/* Account, engines, avatar clips — Phases 5/6, honest states. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>Account & engines</SectionLabel>
          <div data-search="account profile guest transfer phone login engines gemini groq openrouter avatar clips" className="rounded-3xl border border-white/[0.07] bg-[#262626] px-4 py-4 shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <p className="text-[15px] font-medium">{account ? (account.guest ? "Guest profile (this device)" : `${account.name} (this device)`) : "Guest profile (this device)"}</p>
            <p className="mt-1 text-sm leading-relaxed text-[#9a9a9a]">{ACCOUNT_NOTE}</p>
            <p className="mt-2 inline-block rounded-full border border-white/15 px-2 py-0.5 text-xs text-[#9a9a9a]">Email login — Coming Soon</p>
            <div className="mt-3 flex gap-2">
              <input value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Your name for this profile" aria-label="Profile name" className="min-h-[44px] flex-1 rounded-full border border-white/15 bg-[#171717] px-4 py-2.5 text-[15px] outline-none placeholder:text-[#9a9a9a]" />
              <button type="button" onClick={() => { const a = setNamedProfile(accountName); if (a) { setAccount(a); setNotice("Named profile saved on this device."); } }} className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#3a83f7] px-4 text-sm font-medium text-white">Save name</button>
              <button type="button" onClick={() => { setAccount(setGuestProfile()); setNotice("Guest profile on this device."); }} className="flex min-h-[44px] shrink-0 items-center rounded-full border border-white/20 px-4 text-sm">Guest</button>
            </div>
            <p className="mt-4 text-sm font-medium">Transfer to another phone</p>
            <p className="mt-1 text-xs leading-relaxed text-[#8a8a8a]">Make a transfer code here, paste it on the new phone. Never share it with strangers — it holds your memories.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={() => setTransferCode(exportTransferBundle())} className="flex min-h-[44px] items-center rounded-full border border-white/20 px-4 text-sm">Make transfer code</button>
              <button type="button" onClick={() => { const r = importTransferBundle(transferCode); setAccount(loadAccount()); setNotice(r.ok ? `Transfer imported — ${r.imported} parts restored on this device.` : "That transfer code did not work — check and paste again."); }} className="flex min-h-[44px] items-center rounded-full border border-white/20 px-4 text-sm">Import code</button>
            </div>
            <textarea value={transferCode} onChange={(e) => setTransferCode(e.target.value)} placeholder="Transfer code appears here / paste code from old phone" aria-label="Transfer code" rows={3} className="mt-2 w-full rounded-2xl border border-white/15 bg-[#171717] px-4 py-3 text-xs outline-none placeholder:text-[#9a9a9a]" />
            <p className="mt-4 text-sm font-medium">Engines — Gemini main, Groq Free backup, OpenRouter free backup</p>
            <ul className="mt-1 divide-y divide-white/10">
              {(engines.length ? engines : [{ label: "Gemini", role: "Main engine", connected: false }, { label: "Groq Free", role: "First backup", connected: false }, { label: "OpenRouter free", role: "Second backup", connected: false }]).map((e) => (
                <li key={e.label} className="flex min-h-[44px] items-center justify-between py-2 text-sm"><span>{e.label} <span className="text-[#9a9a9a]">· {e.role}</span></span><span className={e.connected ? "text-green-400" : "text-[#9a9a9a]"}>{e.connected ? "Connected" : "Not connected"}</span></li>
              ))}
            </ul>
            <p className="text-xs leading-relaxed text-[#8a8a8a]">Free keys are added by the owner in Vercel settings — never in chat. If one engine hits quota, Zaara moves to the next herself.</p>
            
            <p className="mt-4 text-sm font-medium">Security doors</p>
            <ul className="mt-1 divide-y divide-white/10">
              <li className="flex min-h-[44px] items-center justify-between py-2 text-sm"><span>Send token lock <span className="text-[#9a9a9a]">· Telegram / WhatsApp sending</span></span><span className={doors?.sendTokenConfigured ? "text-green-400" : "text-[#9a9a9a]"}>{doors ? (doors.sendTokenConfigured ? "Locked" : "Rate-limited only") : "Checking…"}</span></li>
              <li className="flex min-h-[44px] items-center justify-between py-2 text-sm"><span>Cron secret <span className="text-[#9a9a9a]">· daily jobs trigger</span></span><span className={doors?.cronSecretConfigured ? "text-green-400" : "text-[#9a9a9a]"}>{doors ? (doors.cronSecretConfigured ? "Set" : "Not set") : "Checking…"}</span></li>
              <li className="flex min-h-[44px] items-center justify-between py-2 text-sm"><span>fal.ai key <span className="text-[#9a9a9a]">· photo to video</span></span><span className={doors?.falConfigured ? "text-green-400" : "text-[#9a9a9a]"}>{doors ? (doors.falConfigured ? "Connected" : "Not connected") : "Checking…"}</span></li>
            </ul>
            <p className="mt-2 text-xs leading-relaxed text-[#8a8a8a]">{SEND_TOKEN_GUIDE_EN}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#8a8a8a]">{CRON_GUIDE_EN}</p>
            <p className="mt-3 text-xs leading-relaxed text-[#8a8a8a]">{SESSION_SECURITY_EN}</p>
            <button type="button" onClick={() => { clearAccount(); setAccount(null); setNotice("Signed out on this device. Your memories are untouched."); }} className="mt-2 flex min-h-[44px] items-center rounded-full border border-white/20 px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70">Sign out on this device</button>
            <p className="mt-4 text-sm font-medium">Avatar video clips</p>
            <p className="mt-1 text-xs leading-relaxed text-[#8a8a8a]">{AVATAR_CLIPS_NOTE}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#8a8a8a]">{AVATAR_CLIP_PREVIEW_NOTE_EN}</p>
            {clipMsg ? <p role="status" className="mt-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-[#ffe9b0]">{clipMsg}</p> : null}
            <ul className="mt-1 divide-y divide-white/10">
              {AVATAR_CLIP_SLOTS.map((c) => (
                <li key={c.id} className="py-3 text-sm">
                  <div className="flex min-h-[44px] items-center justify-between gap-3">
                    <span>{c.label}<span className="block text-xs text-[#8a8a8a]">{c.promptHint}</span></span>
                    <span className="shrink-0 text-[#9a9a9a]">{c.file}</span>
                  </div>
                  {clipPreviews[c.id] ? (
                    <div className="mt-2">
                      <video src={clipPreviews[c.id]} controls muted loop playsInline className="max-h-64 w-full rounded-2xl border border-white/10 bg-black object-contain" aria-label={`${c.label} preview`} />
                      <p className="mt-1 text-xs text-[#8a8a8a]">Preview on this device only — not uploaded, not live.</p>
                      <button type="button" onClick={() => { const url = clipPreviews[c.id]; if (url) URL.revokeObjectURL(url); setClipPreviews((prev) => { const next = { ...prev }; delete next[c.id]; return next; }); }} className="mt-1 flex min-h-[44px] items-center rounded-full border border-red-500/40 bg-red-500/10 px-4 text-sm font-semibold text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70">Remove preview</button>
                    </div>
                  ) : (
                    <label className="mt-1 flex min-h-[44px] cursor-pointer items-center rounded-full border border-white/20 px-4 text-sm focus-within:ring-2 focus-within:ring-pink-400/70">
                      Preview clip file
                      <input type="file" accept="video/mp4,.mp4" className="sr-only" aria-label={`Preview ${c.file}`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const v = validateClipFile(f); if (!v.ok) { setClipMsg(v.reason ?? "That clip cannot preview."); return; } setClipMsg(""); setClipPreviews((prev) => ({ ...prev, [c.id]: URL.createObjectURL(f) })); }} />
                    </label>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs leading-relaxed text-[#8a8a8a]">{AVATAR_CLIP_MISSING_NOTE}</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-[#9a9a9a]">
              {AVATAR_CLIP_UPLOAD_STEPS.map((step) => (<li key={step}>{step}</li>))}
            </ol>
          </div>
        </div>


        {/* Photo to video test pack — Phase 17, honest states. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>Photo to video test</SectionLabel>
          <div data-search="photo video fal test checklist sample prompt credits error recovery" className="rounded-3xl border border-white/[0.07] bg-[#262626] px-4 py-4 shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <p className="text-[15px] font-medium">fal.ai status: {doors ? (doors.falConfigured ? "Connected" : "Not connected") : "Checking…"}</p>
            <p className="mt-1 text-sm leading-relaxed text-[#9a9a9a]">{FAL_TEST_NOTE_EN}</p>
            <ol className="mt-3 space-y-1">
              {FAL_TEST_CHECKLIST_EN.map((step, i) => (
                <li key={step}>
                  <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl px-2 py-2 text-sm leading-relaxed hover:bg-white/5">
                    <input type="checkbox" checked={Boolean(falChecked[i])} onChange={(e) => setFalChecked((prev) => { const next = [...prev]; next[i] = e.target.checked; return next; })} className="mt-1 h-5 w-5 shrink-0 accent-[#8b63c2]" />
                    <span>{step}</span>
                  </label>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-sm font-medium">Sample prompts</p>
            {[FAL_TEST_SAMPLE_PROMPT_VIDEO, FAL_TEST_SAMPLE_PROMPT_IMAGE].map((prompt) => (
              <div key={prompt} className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 rounded-xl bg-[#171717] px-3 py-2 text-xs leading-relaxed text-[#ececec]">{prompt}</code>
                <button type="button" onClick={() => { void navigator.clipboard?.writeText(prompt).then(() => setNotice("Sample prompt copied — paste it in chat with your own photo.")).catch(() => setNotice("Copy failed — long-press the prompt to copy it.")); }} className="flex min-h-[44px] shrink-0 items-center rounded-full border border-white/20 px-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70">Copy</button>
              </div>
            ))}
            <p className="mt-4 text-sm font-medium">If it fails — real reason, real fix</p>
            <ul className="mt-1 divide-y divide-white/10">
              {FAL_TEST_RECOVERY_EN.map((r) => (
                <li key={r.code} className="py-2 text-sm leading-relaxed"><span className="font-medium">{r.code}</span> <span className="text-[#9a9a9a]">— {r.meaning}</span><span className="block text-xs text-[#8a8a8a]">{r.action}</span></li>
              ))}
            </ul>
          </div>
        </div>

        {/* Screen, companion, life modes — Phases 11/12/13, honest states. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>Screen & daily companion</SectionLabel>
          <div data-search="screen share screenshot reminder digest mood kheti padhai kaam farming study work" className="rounded-3xl border border-white/[0.07] bg-[#262626] px-4 py-4 shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <p className="text-[15px] font-medium">Share screen</p>
            <p className="mt-1 text-sm leading-relaxed text-[#9a9a9a]">{SCREEN_SHARE_NOTE_EN} Use the + menu in chat. If your browser cannot share a screen, send a screenshot photo instead.</p>
            <p className="mt-4 text-[15px] font-medium">Reminders & morning digest</p>
            <p className="mt-1 text-sm leading-relaxed text-[#9a9a9a]">{COMPANION_NOTE_EN} Say in chat: &quot;remind me tomorrow to…&quot;</p>
            {reminders.filter((r) => !r.done).length ? (
              <ul className="mt-2 divide-y divide-white/10">
                {reminders.filter((r) => !r.done).map((r) => (
                  <li key={r.id} className="flex min-h-[44px] items-center justify-between gap-3 py-2 text-sm">
                    <span>{r.date} — {r.text}</span>
                    <button type="button" onClick={() => { deleteReminder(r.id); setReminders(loadReminders()); }} className="flex min-h-[44px] shrink-0 items-center rounded-full border border-red-500/40 bg-red-500/10 px-4 text-sm font-semibold text-red-300">Delete</button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-[#9a9a9a]">No open reminders on this device.</p>
            )}
            <p className="mt-4 text-[15px] font-medium">Kheti · Padhai · Kaam</p>
            <p className="mt-1 text-sm leading-relaxed text-[#9a9a9a]">Say in chat: &quot;kheti mode&quot;, &quot;padhai mode&quot; or &quot;kaam mode&quot;. Crop photos give signs with honest uncertainty — never a certain diagnosis or a pesticide dose. Weather only from real search, never invented.</p>
          </div>
        </div>

        {/* Install app — Phase 8 PWA, honest states. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>Install app</SectionLabel>
          <div data-search="install app pwa home screen notification offline phone" className="rounded-3xl border border-white/[0.07] bg-[#262626] px-4 py-4 shadow-[0_10px_32px_rgba(0,0,0,0.35)]">
            <PwaInstall />
          </div>
        </div>

        {/* About — creator credit, always present. */}
        <div data-search-group className="flex flex-col gap-2.5">
          <SectionLabel>About</SectionLabel>
          <div
            data-search="about zaara creator created by sanni thakur"
            className="rounded-3xl border border-white/[0.07] bg-[#262626] px-4 py-4 shadow-[0_10px_32px_rgba(0,0,0,0.35)]"
          >
            <p className="text-[15px] font-medium">{ZAARA_ABOUT_LINE}</p>
            <p className="mt-1 text-sm text-[#9a9a9a]">{`© ${ZAARA_COPYRIGHT_YEAR} Zaara`}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
