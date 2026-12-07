"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { setUserName } from "@/lib/db/user";
import { useLanguage } from "@/lib/i18n";

/**
 * V1 login is guest-first: a display name, saved on this device.
 * No password in V1 — real accounts come later, honestly labelled.
 */
export default function LoginPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const continueWithName = () => {
    if (!name.trim()) {
      setError(t("login.nameRequired"));
      return;
    }
    setUserName(name);
    router.push("/chat");
  };

  const continueAsGuest = () => {
    router.push("/chat");
  };

  return (
    <div className="mx-auto max-w-md animate-fade-up">
      <div className="rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft sm:p-8">
        <h1 className="text-2xl font-bold text-zaara-900">{t("login.title")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-zaara-700">{t("login.subtitle")}</p>

        <label htmlFor="login-name" className="mt-6 block text-sm font-medium text-zaara-800">
          {t("login.nameLabel")}
        </label>
        <input
          id="login-name"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") continueWithName();
          }}
          placeholder={t("login.namePlaceholder")}
          autoComplete="name"
          className="mt-1.5 w-full rounded-2xl border border-zaara-200 px-4 py-3 outline-none placeholder:text-zaara-700/50 focus:border-zaara-400 focus:ring-2 focus:ring-zaara-100"
        />
        {error && (
          <p className="mt-2 text-sm text-blush-500" role="alert">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={continueWithName}
          className="mt-5 w-full rounded-full bg-zaara-600 py-3 font-semibold text-white shadow-soft transition hover:bg-zaara-700"
        >
          {t("login.continueButton")}
        </button>
        <button
          type="button"
          onClick={continueAsGuest}
          className="mt-3 w-full rounded-full border border-zaara-300 bg-white py-3 font-semibold text-zaara-700 transition hover:bg-zaara-50"
        >
          {t("login.guestButton")}
        </button>

        <p className="mt-4 text-xs leading-relaxed text-zaara-700/70">{t("login.note")}</p>
      </div>
    </div>
  );
}
