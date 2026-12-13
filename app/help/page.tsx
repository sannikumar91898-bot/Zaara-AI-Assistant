"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";

const FAQS = [
  { qKey: "help.q1", aKey: "help.a1" },
  { qKey: "help.q2", aKey: "help.a2" },
  { qKey: "help.q3", aKey: "help.a3" },
  { qKey: "help.q4", aKey: "help.a4" },
] as const;

export default function HelpPage() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 animate-fade-up">
      <Link
        href="/chat"
        aria-label="Back to chat"
        className="flex min-h-[44px] min-w-[44px] items-center justify-center self-start rounded-full text-xl text-zaara-700 transition hover:bg-zaara-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
      >
        <span aria-hidden>←</span>
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-zaara-900">{t("help.title")}</h1>
        <p className="mt-1 text-sm text-zaara-700">{t("help.subtitle")}</p>
      </div>

      <div className="space-y-3">
        {FAQS.map((faq) => (
          <details
            key={faq.qKey}
            className="rounded-3xl border border-zaara-200 bg-white p-5 shadow-soft"
          >
            <summary className="cursor-pointer font-semibold text-zaara-900">
              {t(faq.qKey)}
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-zaara-700">{t(faq.aKey)}</p>
          </details>
        ))}
      </div>

      <section className="rounded-3xl border border-zaara-200 bg-zaara-50 p-6">
        <h2 className="text-lg font-semibold text-zaara-900">{t("help.contactTitle")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-zaara-700">{t("help.contactText")}</p>
      </section>

      <section className="rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft">
        <h2 className="text-lg font-semibold text-zaara-900">{t("safety.crisisTitle")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-zaara-700">{t("safety.crisisText")}</p>
        <p className="mt-3 text-sm leading-relaxed text-zaara-700">{t("safety.medicalText")}</p>
      </section>
    </div>
  );
}
