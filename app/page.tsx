"use client";

import Image from "next/image";
import Link from "next/link";
import AvatarBox from "@/components/AvatarBox";
import { useLanguage } from "@/lib/i18n";

const FEATURES = [
  { titleKey: "home.featureChatTitle", textKey: "home.featureChatText", icon: "💬" },
  { titleKey: "home.featureVoiceTitle", textKey: "home.featureVoiceText", icon: "🎙️" },
  { titleKey: "home.featureMemoryTitle", textKey: "home.featureMemoryText", icon: "🧠" },
] as const;

const STEPS = [
  { titleKey: "home.howStep1Title", textKey: "home.howStep1Text" },
  { titleKey: "home.howStep2Title", textKey: "home.howStep2Text" },
  { titleKey: "home.howStep3Title", textKey: "home.howStep3Text" },
] as const;

export default function HomePage() {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col gap-10 sm:gap-12 animate-fade-up">
      <section
        aria-labelledby="hero-title"
        className="grid items-center gap-8 rounded-3xl border border-zaara-200 bg-white p-6 shadow-soft sm:p-10 md:grid-cols-2"
      >
        <div className="flex flex-col items-start gap-4">
          <p className="rounded-full border border-zaara-200 bg-zaara-50 px-3 py-1.5 text-xs font-semibold text-zaara-700">
            {t("home.freeLine")}
          </p>
          <h1
            id="hero-title"
            className="text-3xl font-bold leading-tight text-zaara-900 sm:text-5xl"
          >
            {t("home.heroTitle")}
          </h1>
          <p className="text-base leading-relaxed text-zaara-700 sm:text-lg">
            {t("home.heroSubtitle")}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/chat"
              className="rounded-full bg-zaara-600 px-6 py-3 font-semibold text-white shadow-soft transition hover:bg-zaara-700 focus-visible:outline-2"
            >
              {t("home.heroCtaChat")}
            </Link>
            <Link
              href="/about"
              className="rounded-full border border-zaara-300 bg-white px-6 py-3 font-semibold text-zaara-700 transition hover:bg-zaara-50"
            >
              {t("home.heroCtaAbout")}
            </Link>
          </div>
        </div>
        <div className="flex justify-center">
          <AvatarBox state="idle" size={220} />
        </div>
      </section>

      <section aria-labelledby="features-title">
        <h2 id="features-title" className="mb-5 text-2xl font-bold text-zaara-900">
          {t("home.featuresTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map((feature) => (
            <article
              key={feature.titleKey}
              className="rounded-3xl border border-zaara-200 bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift"
            >
              <p className="text-3xl" aria-hidden>
                {feature.icon}
              </p>
              <h3 className="mt-3 text-lg font-semibold text-zaara-900">{t(feature.titleKey)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zaara-700">{t(feature.textKey)}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="how-title"
        className="rounded-3xl border border-zaara-200 bg-zaara-50 p-6 sm:p-8"
      >
        <h2 id="how-title" className="mb-5 text-2xl font-bold text-zaara-900">
          {t("home.howTitle")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <div key={step.titleKey} className="rounded-2xl bg-white p-5 shadow-soft">
              <p
                aria-hidden
                className="flex h-8 w-8 items-center justify-center rounded-full bg-zaara-100 text-sm font-bold text-zaara-700"
              >
                {index + 1}
              </p>
              <h3 className="mt-3 font-semibold text-zaara-900">{t(step.titleKey)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zaara-700">{t(step.textKey)}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm text-zaara-700">{t("home.note")}</p>
      </section>

      <section
        aria-labelledby="cta-title"
        className="flex flex-col items-center gap-3 rounded-3xl border border-zaara-200 bg-white px-6 py-8 text-center shadow-soft"
      >
        <Image
          src="/avatar/zaara-face.webp"
          alt={t("avatar.alt")}
          width={72}
          height={72}
          className="h-[72px] w-[72px] rounded-full object-cover ring-2 ring-zaara-200"
        />
        <h2 id="cta-title" className="text-xl font-bold text-zaara-900">
          {t("home.heroTitle")}
        </h2>
        <p className="max-w-md text-sm leading-relaxed text-zaara-700">{t("home.freeLine")}</p>
        <Link
          href="/chat"
          className="mt-1 rounded-full bg-zaara-600 px-6 py-3 font-semibold text-white shadow-soft transition hover:bg-zaara-700"
        >
          {t("home.heroCtaChat")}
        </Link>
      </section>
    </div>
  );
}
