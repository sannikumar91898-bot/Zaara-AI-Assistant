"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Loading from "@/components/Loading";
import { getSessions } from "@/lib/db/chat";
import { clearAllMemory, loadProfile, saveProfile } from "@/lib/memory";
import { memorySummary } from "@/lib/db/memory";
import { useLanguage } from "@/lib/i18n";
import type { ChatSession, UserProfile } from "@/lib/types";

export default function ProfilePage() {
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setMounted(true);
    setProfile(loadProfile());
    setSessions(getSessions());
  }, []);

  if (!mounted || !profile) return <Loading />;

  const facts = memorySummary();

  const updateName = (name: string) => {
    const next = { ...profile, name };
    setProfile(next);
    saveProfile(next);
  };

  const clearMemory = () => {
    clearAllMemory();
    setSessions([]);
    setNotice(t("profile.memoryCleared"));
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 animate-fade-up">
      <Link
        href="/settings"
        aria-label="Back to settings"
        className="flex h-11 w-11 items-center justify-center self-start rounded-full text-xl text-zaara-700 transition hover:bg-zaara-100"
      >
        <span aria-hidden>←</span>
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-zaara-900">{t("profile.title")}</h1>
        <p className="mt-1 text-sm text-zaara-700">{t("profile.subtitle")}</p>
      </div>

      <section className="rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft">
        <label htmlFor="profile-name" className="block text-sm font-medium text-zaara-800">
          {t("profile.nameLabel")}
        </label>
        <input
          id="profile-name"
          type="text"
          value={profile.name}
          onChange={(e) => updateName(e.target.value)}
          placeholder={t("login.namePlaceholder")}
          className="mt-1.5 w-full rounded-2xl border border-zaara-200 px-4 py-3 outline-none focus:border-zaara-400 focus:ring-2 focus:ring-zaara-100"
        />
        <p className="mt-2 text-xs text-zaara-700/70">{t("profile.saved")}</p>

        {/* App language is always English (SANNI 2026-12-11) — no picker.
            Zaara still replies in the language you speak. */}
        <div className="mt-5">
          <p className="mb-2 text-sm font-medium text-zaara-800">{t("profile.languageLabel")}</p>
          <p className="rounded-2xl bg-zaara-50 px-4 py-3 text-sm text-zaara-700">
            English — always. Zaara replies in the language you speak.
          </p>
        </div>
      </section>

      <section className="rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft">
        <h2 className="text-lg font-semibold text-zaara-900">{t("profile.memoryTitle")}</h2>
        <p className="mt-1 text-sm text-zaara-700">{t("profile.memoryText")}</p>
        {facts.length > 0 ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zaara-700">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        ) : null}
        <button
          type="button"
          onClick={clearMemory}
          className="mt-4 rounded-2xl border border-red-500/50 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-500/20"
        >
          ⚠️ {t("profile.clearMemory")}
        </button>
        {notice && <p className="mt-2 text-sm text-zaara-700">{notice}</p>}
      </section>

      <section className="rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft">
        <h2 className="text-lg font-semibold text-zaara-900">{t("profile.chatsTitle")}</h2>
        {sessions.length === 0 ? (
          <p className="mt-2 text-sm text-zaara-700">{t("profile.chatsEmpty")}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="flex items-center justify-between rounded-2xl bg-zaara-50 px-4 py-2.5 text-sm"
              >
                <span className="font-medium text-ink">{session.title}</span>
                <span className="text-xs text-zaara-700/60">
                  {session.messages.length} {t("profile.messages")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
