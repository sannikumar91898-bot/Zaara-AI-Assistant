"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Menu from "@/components/Menu";
import { useLanguage } from "@/lib/i18n";

const NAV_LINKS = [
  { href: "/", key: "nav.home" },
  { href: "/chat", key: "nav.chat" },
  { href: "/about", key: "nav.about" },
  { href: "/help", key: "nav.help" },
] as const;

/** The header shows only on the login screen — a function call, so the
 *  pathname type below is not narrowed by the early return. */
function isLoginPage(pathname: string | null): boolean {
  return pathname === "/login";
}

export default function Header() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // The app screens are dark edge-to-edge (chat) or have their own back
  // arrows (Settings, Profile, Connectors, About, Help) — no light site
  // header there. It shows only on the login screen.
  if (!isLoginPage(pathname)) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-zaara-200 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" aria-label={t("nav.home")} className="flex min-h-[44px] items-center gap-2.5">
          <Image
            src="/avatar/zaara-face.webp"
            alt={t("avatar.alt")}
            width={40}
            height={40}
            className="h-10 w-10 rounded-full object-cover ring-2 ring-zaara-200"
          />
          <span className="leading-tight">
            <span className="block text-lg font-bold text-zaara-800">Zaara</span>
            <span className="block text-xs text-zaara-700/70">{t("common.tagline")}</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label={t("nav.menu")}>
          {NAV_LINKS.map((link) => {
            const isActive =
              link.href === "/" ? pathname === "/" : pathname?.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-[44px] items-center rounded-full px-3 py-2 text-sm font-medium transition hover:bg-zaara-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 ${
                  isActive ? "bg-zaara-100 text-zaara-900" : "text-ink"
                }`}
              >
                {t(link.key)}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden min-h-[44px] items-center rounded-full bg-zaara-600 px-4 py-2 text-sm font-semibold text-white shadow-soft transition hover:bg-zaara-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 sm:flex"
          >
            {t("nav.login")}
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label={t("nav.openMenu")}
            aria-expanded={menuOpen}
            className="flex min-h-[44px] items-center rounded-full border border-zaara-200 bg-white px-3 py-2 text-sm font-semibold text-zaara-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 md:hidden"
          >
            <span aria-hidden>☰</span>
          </button>
        </div>
      </div>
      <Menu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </header>
  );
}
