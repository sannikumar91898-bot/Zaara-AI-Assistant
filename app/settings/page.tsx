"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Loading from "@/components/Loading";
import { deleteAllSessions } from "@/lib/db/chat";
import { clearAllMemory, loadProfile, saveProfile } from "@/lib/memory";
import { clearGmailConnection, loadGmailConnection, type GmailConnection } from "@/lib/gmail";
import { translate, useLanguage } from "@/lib/i18n";
import { applyTheme } from "@/lib/theme";
import type { ThemeMode, UserProfile } from "@/lib/types";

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
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${
        checked ? "bg-[#3a83f7]" : "bg-white/20"
      }`}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="px-2 text-sm text-[#9a9a9a]">{children}</p>;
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
      <span aria-hidden className="w-6 shrink-0 text-center text-xl">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] text-[#ececec]">{title}</span>
        {subtitle && <span className="mt-0.5 block text-sm text-[#9a9a9a]">{subtitle}</span>}
      </span>
      {children}
      {href && (
        <span aria-hidden className="shrink-0 text-lg text-[#9a9a9a]">
          ›
        </span>
      )}
    </>
  );
  const classes = "flex items-center gap-3 px-4 py-3.5";
  return href ? (
    <Link href={href} className={`${classes} transition hover:bg-white/5`}>
      {inner}
    </Link>
  ) : (
    <div className={classes}>{inner}</div>
  );
}

function ModePreview({ mode }: { mode: ThemeMode }) {
  const base = "relative h-16 w-full overflow-hidden rounded-xl border border-white/15";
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

export default function SettingsPage() {
  const { locale, setLocale } = useLanguage();
  // Settings is ALWAYS in English — SANNI's rule, whatever language
  // the rest of the site uses. `st` reads the English strings directly.
  const st = (path: string) => translate("en", path);
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notice, setNotice] = useState("");
  // Gmail: the user's own connected account (tokens live on this device
  // only — the site owner never sees them). Loaded from localStorage.
  const [gmail, setGmail] = useState<GmailConnection | null>(null);
  const [gmailNotice, setGmailNotice] = useState("");

  useEffect(() => {
    setMounted(true);
    setProfile(loadProfile());
    setGmail(loadGmailConnection());
    // The OAuth callback lands here with ?gmail=connected or ?gmail=error;
    // show the outcome once, then clean the URL.
    const params = new URLSearchParams(window.location.search);
    const g = params.get("gmail");
    if (g === "connected") setGmailNotice(st("settings.gmailConnectedNote"));
    else if (g === "error") setGmailNotice(st("settings.gmailError"));
    if (g) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  // Deep links from the chat menu (/settings#voice, /settings#personality)
  // land on the right section — the page renders after mount, so scroll
  // once it exists.
  useEffect(() => {
    if (!mounted) return;
    const hash = window.location.hash;
    if (!hash) return;
    const timer = setTimeout(() => {
      document.querySelector(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
    return () => clearTimeout(timer);
  }, [mounted]);

  if (!mounted || !profile) return <Loading />;

  const update = (patch: Partial<UserProfile>) => {
    const next = { ...profile, ...patch };
    setProfile(next);
    saveProfile(next);
    if (patch.theme) applyTheme(patch.theme);
  };

  const clearChats = () => {
    deleteAllSessions();
    clearAllMemory();
    setNotice(st("settings.cleared"));
  };

  const disconnectGmail = () => {
    clearGmailConnection();
    setGmail(null);
    setGmailNotice(st("settings.gmailDisconnected"));
  };

  const theme = profile.theme ?? "system";
  const modes: ThemeMode[] = ["light", "dark", "system"];

  return (
    <div className="-mx-4 -my-8 min-h-[calc(100dvh-65px)] bg-[#171717] px-4 py-6 text-[#ececec]">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 animate-fade-up">
        <h1 className="text-center text-xl font-semibold">{st("settings.title")}</h1>

        {/* Who is using Zaara — name from the device, Free because V1 is free-only. */}
        <div className="flex items-center justify-between rounded-3xl border border-white/10 bg-[#262626] px-4 py-3.5">
          <span className="min-w-0 truncate text-[16px] font-medium">
            {profile.name ? profile.name : st("settings.guest")}
          </span>
          <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-black">
            {st("settings.free")}
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <SectionLabel>{st("settings.account")}</SectionLabel>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            <Row icon="👤" title={st("settings.profile")} href="/profile" />
            <Row icon="🌐" title={st("settings.languageTitle")} subtitle={st("settings.languageText")}>
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-white/10 p-1" role="group" aria-label={st("settings.languageTitle")}>
                {(["hi", "en"] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={locale === code}
                    onClick={() => setLocale(code)}
                    className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                      locale === code ? "bg-[#7448a6] text-white" : "text-[#b4b4b4] hover:text-[#ececec]"
                    }`}
                  >
                    {code === "hi" ? "हिन्दी" : "English"}
                  </button>
                ))}
              </span>
            </Row>
            <Row icon="🔒" title={st("settings.privacy")} subtitle={st("settings.privacyText")} />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <SectionLabel>{st("settings.connectedAccounts")}</SectionLabel>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            <div className="flex items-center gap-3 px-4 py-3.5">
              <span aria-hidden className="w-6 shrink-0 text-center text-xl">
                📧
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px]">{st("settings.gmailTitle")}</span>
                <span className="mt-0.5 block truncate text-sm text-[#9a9a9a]">
                  {gmail
                    ? `${st("settings.gmailConnectedAs")} ${gmail.email}`
                    : st("settings.gmailText")}
                </span>
                {gmailNotice && (
                  <span className="mt-1 block text-sm text-[#b4b4b4]">{gmailNotice}</span>
                )}
              </span>
              {gmail ? (
                <button
                  type="button"
                  onClick={disconnectGmail}
                  className="shrink-0 rounded-full border border-blush-300 px-3 py-1.5 text-sm font-medium text-blush-300 transition hover:bg-blush-500/10"
                >
                  {st("settings.gmailDisconnect")}
                </button>
              ) : (
                <a
                  href="/api/gmail/auth"
                  className="shrink-0 rounded-full bg-[#3a83f7] px-3 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0]"
                >
                  {st("settings.gmailConnect")}
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <SectionLabel>{st("settings.app")}</SectionLabel>
          <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
            <Row icon="✨" title={st("settings.capabilities")} href="/about" />
            <div id="voice" className="scroll-mt-20 px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span aria-hidden className="w-6 shrink-0 text-center text-xl">
                  🎙️
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px]">{st("settings.voiceAndDictation")}</span>
                  <span className="mt-0.5 block text-sm text-[#9a9a9a]">{st("settings.voiceText")}</span>
                </span>
                <Switch
                  checked={profile.voiceEnabled}
                  onChange={(v) => update({ voiceEnabled: v })}
                  label={st("settings.voiceToggle")}
                />
              </div>
              <label className="mt-4 block text-sm text-[#b4b4b4]">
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
            </div>
            <div id="personality" className="scroll-mt-20 px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span aria-hidden className="w-6 shrink-0 text-center text-xl">
                  💖
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px]">{st("settings.personalityTitle")}</span>
                  <span className="mt-0.5 block text-sm text-[#9a9a9a]">{st("settings.personalityText")}</span>
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={st("settings.personalityTitle")}>
                {(
                  [
                    { key: "warm", name: st("settings.toneWarm"), text: st("settings.toneWarmText") },
                    { key: "playful", name: st("settings.tonePlayful"), text: st("settings.tonePlayfulText") },
                    { key: "calm", name: st("settings.toneCalm"), text: st("settings.toneCalmText") },
                  ] as const
                ).map((option) => {
                  const selected = (profile.tone ?? "warm") === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => update({ tone: option.key })}
                      className={`rounded-2xl border px-2.5 py-2.5 text-left transition ${
                        selected
                          ? "border-[#3a83f7] bg-[#3a83f7]/15"
                          : "border-white/10 hover:border-white/25"
                      }`}
                    >
                      <span className={`block text-sm font-medium ${selected ? "text-[#6ea8ff]" : "text-[#ececec]"}`}>
                        {option.name}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-[#9a9a9a]">{option.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <Row icon="🖼️" title={st("settings.avatarTitle")} subtitle={st("settings.avatarText")}>
              <Switch
                checked={profile.avatarMotion}
                onChange={(v) => update({ avatarMotion: v })}
                label={st("settings.avatarMotion")}
              />
            </Row>
            <div className="flex items-center gap-3 px-4 py-3.5">
              <span aria-hidden className="w-6 shrink-0 text-center text-xl">
                🗑️
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px]">{st("settings.memoryTitle")}</span>
                <span className="mt-0.5 block text-sm text-[#9a9a9a]">{st("settings.memoryText")}</span>
                {notice && <span className="mt-1 block text-sm text-[#b4b4b4]">{notice}</span>}
              </span>
              <button
                type="button"
                onClick={clearChats}
                className="shrink-0 rounded-full border border-blush-300 px-3 py-1.5 text-sm font-medium text-blush-300 transition hover:bg-blush-500/10"
              >
                {st("settings.clearChat")}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <SectionLabel>{st("settings.appearance")}</SectionLabel>
          <div className="rounded-3xl bg-[#262626] px-4 py-4">
            <div className="flex items-center gap-3">
              <span aria-hidden className="w-6 shrink-0 text-center text-xl">
                🌙
              </span>
              <span className="text-[16px]">{st("settings.colorMode")}</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {modes.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={theme === mode}
                  onClick={() => update({ theme: mode })}
                  className={`rounded-2xl p-1 transition ${
                    theme === mode ? "ring-2 ring-[#3a83f7]" : "ring-1 ring-white/10 hover:ring-white/25"
                  }`}
                >
                  <ModePreview mode={mode} />
                  <span
                    className={`mt-2 block pb-1 text-center text-sm ${
                      theme === mode ? "font-medium text-[#6ea8ff]" : "text-[#b4b4b4]"
                    }`}
                  >
                    {st(`settings.${mode}`)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
