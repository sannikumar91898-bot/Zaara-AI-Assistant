"use client";

import { useEffect, useState } from "react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import Loading from "@/components/Loading";
import { deleteAllSessions } from "@/lib/db/chat";
import { clearAllMemory, loadProfile, saveProfile } from "@/lib/memory";
import { useLanguage } from "@/lib/i18n";
import type { UserProfile } from "@/lib/types";

export default function SettingsPage() {
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setMounted(true);
    setProfile(loadProfile());
  }, []);

  if (!mounted || !profile) return <Loading />;

  const update = (patch: Partial<UserProfile>) => {
    const next = { ...profile, ...patch };
    setProfile(next);
    saveProfile(next);
  };

  const clearChats = () => {
    deleteAllSessions();
    clearAllMemory();
    setNotice(t("settings.cleared"));
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 animate-fade-up">
      <div>
        <h1 className="text-2xl font-bold text-zaara-900">{t("settings.title")}</h1>
        <p className="mt-1 text-sm text-zaara-700">{t("settings.subtitle")}</p>
      </div>

      <section className="rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft">
        <h2 className="text-lg font-semibold text-zaara-900">{t("settings.languageTitle")}</h2>
        <p className="mt-1 text-sm text-zaara-700">{t("settings.languageText")}</p>
        <div className="mt-3">
          <LanguageSwitcher />
        </div>
      </section>

      <section className="rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft">
        <h2 className="text-lg font-semibold text-zaara-900">{t("settings.voiceTitle")}</h2>
        <p className="mt-1 text-sm text-zaara-700">{t("settings.voiceText")}</p>
        <label className="mt-4 flex items-center gap-3 text-sm font-medium text-ink">
          <input
            type="checkbox"
            checked={profile.voiceEnabled}
            onChange={(e) => update({ voiceEnabled: e.target.checked })}
            className="h-5 w-5 accent-zaara-600"
          />
          {t("settings.voiceToggle")}
        </label>
        <label className="mt-4 block text-sm font-medium text-ink">
          {t("settings.voiceRate")}: {profile.voiceRate.toFixed(1)}×
          <input
            type="range"
            min={0.6}
            max={1.4}
            step={0.1}
            value={profile.voiceRate}
            onChange={(e) => update({ voiceRate: Number(e.target.value) })}
            className="mt-2 w-full accent-zaara-600"
          />
        </label>
      </section>

      <section className="rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft">
        <h2 className="text-lg font-semibold text-zaara-900">{t("settings.avatarTitle")}</h2>
        <p className="mt-1 text-sm text-zaara-700">{t("settings.avatarText")}</p>
        <label className="mt-4 flex items-center gap-3 text-sm font-medium text-ink">
          <input
            type="checkbox"
            checked={profile.avatarMotion}
            onChange={(e) => update({ avatarMotion: e.target.checked })}
            className="h-5 w-5 accent-zaara-600"
          />
          {t("settings.avatarMotion")}
        </label>
      </section>

      <section className="rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft">
        <h2 className="text-lg font-semibold text-zaara-900">{t("settings.memoryTitle")}</h2>
        <p className="mt-1 text-sm text-zaara-700">{t("settings.memoryText")}</p>
        <button
          type="button"
          onClick={clearChats}
          className="mt-4 rounded-full border border-blush-300 bg-white px-4 py-2 text-sm font-medium text-blush-500 hover:bg-blush-100"
        >
          {t("settings.clearChat")}
        </button>
        {notice && <p className="mt-2 text-sm text-zaara-700">{notice}</p>}
      </section>
    </div>
  );
}
