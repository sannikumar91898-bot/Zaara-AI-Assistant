"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";

const LINKS = [
  { href: "/", key: "nav.home" },
  { href: "/chat", key: "nav.chat" },
  { href: "/browser", key: "nav.browser" },
  { href: "/workers", key: "nav.workers" },
  { href: "/about", key: "nav.about" },
  { href: "/help", key: "nav.help" },
  { href: "/profile", key: "nav.profile" },
  { href: "/settings", key: "nav.settings" },
] as const;

export default function Menu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-zaara-950/40 md:hidden" onClick={onClose}>
      <nav
        className="absolute right-0 top-0 flex h-full w-72 flex-col gap-1 bg-white p-5 shadow-lift animate-fade-up"
        onClick={(e) => e.stopPropagation()}
        aria-label={t("nav.menu")}
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="text-lg font-bold text-zaara-800">Zaara</span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("nav.closeMenu")}
            className="flex min-h-[44px] items-center rounded-full border border-zaara-200 px-3 py-1 text-sm text-zaara-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            ✕
          </button>
        </div>
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            onClick={onClose}
            className="flex min-h-[44px] items-center rounded-xl px-3 py-2.5 font-medium text-ink hover:bg-zaara-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            {t(link.key)}
          </Link>
        ))}
      </nav>
    </div>
  );
}
