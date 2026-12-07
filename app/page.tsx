"use client";

import { useState } from "react";
import Link from "next/link";
import { getDictionary, Language } from "@/lib/i18n";

export default function HomePage() {
  const [lang, setLang] = useState<Language>("hi");
  const t = getDictionary(lang);

  const toggleLanguage = () => {
    setLang((prev) => (prev === "hi" ? "en" : "hi"));
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-slate-50 via-white to-indigo-50/40 text-slate-900">
      <header className="w-full border-b border-slate-200/70 bg-white/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
              Z
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              {t.appName}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleLanguage}
            className="px-4 py-1.5 text-sm font-medium rounded-full border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-400 transition cursor-pointer"
          >
            {t.nav.switchLanguage}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center max-w-5xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80">
            {t.home.badge}
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
            {t.home.heading}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            {t.home.subheading}
          </p>

          <div className="pt-2">
            <Link
              href={`/chat?lang=${lang}`}
              className="inline-flex items-center justify-center px-8 py-3.5 text-base font-semibold text-white bg-indigo-600 rounded-xl shadow-md shadow-indigo-200 hover:bg-indigo-700 active:scale-[0.99] transition"
            >
              {t.home.startButton}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-16">
          <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {t.home.features.chatTitle}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.home.features.chatDesc}
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {t.home.features.calmTitle}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.home.features.calmDesc}
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              {t.home.features.privateTitle}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.home.features.privateDesc}
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200/70 bg-white py-5 px-4 text-center text-sm text-slate-500">
        {t.appName} &mdash; {t.tagline}
      </footer>
    </div>
  );
}
