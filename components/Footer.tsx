"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/lib/i18n";
import { ZAARA_ARCHITECT_LINE, ZAARA_COPYRIGHT_YEAR } from "@/lib/credit";

export default function Footer() {
  const { t } = useLanguage();
  const pathname = usePathname();

  // No white footer strip on the app screens — they end cleanly.
  // It shows only on the login screen.
  if (pathname !== "/login") return null;

  return (
    <footer className="border-t border-zaara-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 text-sm text-zaara-700">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p>
            <span className="font-bold text-zaara-800">Zaara</span> — {t("footer.tagline")}
          </p>
          <nav className="flex items-center gap-4" aria-label={t("nav.menu")}>
            <Link href="/" className="rounded hover:text-zaara-900">
              {t("footer.home")}
            </Link>
            <Link href="/chat" className="rounded hover:text-zaara-900">
              {t("footer.chat")}
            </Link>
            <Link href="/about" className="rounded hover:text-zaara-900">
              {t("footer.about")}
            </Link>
            <Link href="/help" className="rounded hover:text-zaara-900">
              {t("footer.help")}
            </Link>
          </nav>
          <p className="text-xs text-zaara-700">
            © {ZAARA_COPYRIGHT_YEAR} Zaara. {ZAARA_ARCHITECT_LINE}. {t("footer.rights")}
          </p>
        </div>
        <p className="text-center text-xs text-zaara-700">{t("home.freeLine")}</p>
      </div>
    </footer>
  );
}
