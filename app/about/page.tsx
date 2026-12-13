"use client";

import Link from "next/link";
import AvatarBox from "@/components/AvatarBox";
import { useLanguage } from "@/lib/i18n";
import { ZAARA_ABOUT_LINE, ZAARA_COPYRIGHT_YEAR } from "@/lib/credit";

const VALUES = [
  { titleKey: "about.value1Title", textKey: "about.value1Text" },
  { titleKey: "about.value2Title", textKey: "about.value2Text" },
  { titleKey: "about.value3Title", textKey: "about.value3Text" },
] as const;

export default function AboutPage() {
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
      <div className="flex flex-col items-center gap-4 text-center">
        <AvatarBox state="idle" size={180} />
        <h1 className="text-3xl font-bold text-zaara-900">{t("about.title")}</h1>
        <p className="text-sm font-medium text-zaara-700">
          {ZAARA_ABOUT_LINE} {`© ${ZAARA_COPYRIGHT_YEAR}`}
        </p>
      </div>

      <div className="space-y-4 rounded-3xl border border-zaara-200 bg-white p-6 text-[15px] leading-relaxed text-zaara-700 shadow-soft sm:p-8">
        <p>{t("about.text1")}</p>
        <p>{t("about.text2")}</p>
        <p>{t("about.text3")}</p>
      </div>

      <section>
        <h2 className="mb-4 text-xl font-bold text-zaara-900">{t("about.valuesTitle")}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {VALUES.map((value) => (
            <article
              key={value.titleKey}
              className="rounded-3xl border border-zaara-200 bg-white p-5 shadow-soft"
            >
              <h3 className="font-semibold text-zaara-900">{t(value.titleKey)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zaara-700">{t(value.textKey)}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
