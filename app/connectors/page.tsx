"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { clearGmailConnection, loadGmailConnection, type GmailConnection } from "@/lib/gmail";
import { useLanguage } from "@/lib/i18n";

/**
 * Connectors — every app Zaara can work with, with HONEST states.
 * Only Gmail has a real connect flow today (Google OAuth, built 2026-12-08);
 * everything else is "Coming soon" — listed so the user can see the plan,
 * never with a fake Connect button. A connected row's toggle disconnects
 * for real (the Google sign-in is shared by Google Account + Gmail).
 */

type ConnectorState = "connected" | "not-connected" | "coming-soon";

interface ConnectorItem {
  id: string;
  icon: string;
  name: string;
  desc: string;
  state: ConnectorState;
  /** Real Google OAuth (Gmail sign-in) — the only live connect flow. */
  googleAuth?: boolean;
}

interface ConnectorSection {
  title: string;
  items: ConnectorItem[];
}

/** Small on/off switch, like the one in Settings. */
function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${
        checked ? "bg-[#3a83f7]" : "bg-white/20"
      } disabled:opacity-50`}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

export default function ConnectorsPage() {
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const [gmail, setGmail] = useState<GmailConnection | null>(null);
  const [notice, setNotice] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setMounted(true);
    setGmail(loadGmailConnection());
    // The OAuth callback lands here with ?gmail=connected or ?gmail=error;
    // show the outcome once, then clean the URL.
    const params = new URLSearchParams(window.location.search);
    const g = params.get("gmail");
    if (g === "connected") setNotice(t("settings.gmailConnectedNote"));
    else if (g === "error") setNotice(t("settings.gmailError"));
    if (g) window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const googleConnected = gmail !== null;

  const disconnectGoogle = () => {
    clearGmailConnection();
    setGmail(null);
    setNotice(t("settings.gmailDisconnected"));
  };

  const q = query.trim().toLowerCase();
  const visibleSections = useMemo(() => {
    const sections: ConnectorSection[] = [
      {
        title: t("connectors.googleServices"),
        items: [
          {
            id: "google-account",
            icon: "G",
            name: t("connectors.googleAccount"),
            desc: t("connectors.googleAccountText"),
            state: googleConnected ? "connected" : "not-connected",
            googleAuth: true,
          },
          {
            id: "gmail",
            icon: "📧",
            name: t("connectors.gmail"),
            desc: t("connectors.gmailText"),
            state: googleConnected ? "connected" : "not-connected",
            googleAuth: true,
          },
          {
            id: "drive",
            icon: "📁",
            name: t("connectors.drive"),
            desc: t("connectors.driveText"),
            state: "coming-soon",
          },
        ],
      },
      {
        title: t("connectors.mediaContent"),
        items: [
          {
            id: "youtube",
            icon: "▶️",
            name: t("connectors.youtube"),
            desc: t("connectors.youtubeText"),
            state: "coming-soon",
          },
        ],
      },
      {
        title: t("connectors.developerWork"),
        items: [
          {
            id: "github",
            icon: "🐙",
            name: t("connectors.github"),
            desc: t("connectors.githubText"),
            state: "coming-soon",
          },
        ],
      },
      {
        title: t("connectors.messaging"),
        items: [
          {
            id: "telegram",
            icon: "✈️",
            name: t("connectors.telegram"),
            desc: t("connectors.telegramText"),
            state: "coming-soon",
          },
          {
            id: "whatsapp",
            icon: "💬",
            name: t("connectors.whatsapp"),
            desc: t("connectors.whatsappText"),
            state: "coming-soon",
          },
        ],
      },
      {
        title: t("connectors.customIntegrations"),
        items: [
          {
            id: "webhooks",
            icon: "🧩",
            name: t("connectors.customWebhooks"),
            desc: t("connectors.customWebhooksText"),
            state: "coming-soon",
          },
        ],
      },
    ];
    return sections
      .map((section) => ({
        ...section,
        items: section.items.filter(
          (item) => !q || `${item.name} ${item.desc}`.toLowerCase().includes(q),
        ),
      }))
      .filter((section) => section.items.length > 0);
  }, [q, googleConnected, t]);

  if (!mounted) return null;

  return (
    <div className="-mx-4 -my-8 min-h-[calc(100dvh-65px)] bg-[#171717] px-4 py-6 text-[#ececec]">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 animate-fade-up">
        <div className="relative flex items-center justify-center">
          <Link
            href="/settings"
            aria-label={t("connectors.back")}
            className="absolute left-0 flex h-9 w-9 items-center justify-center rounded-full text-xl text-[#ececec] transition hover:bg-white/10"
          >
            <span aria-hidden>←</span>
          </Link>
          <div className="text-center">
            <h1 className="text-xl font-semibold">{t("connectors.title")}</h1>
            <p className="mt-0.5 text-sm text-[#9a9a9a]">{t("connectors.subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={t("connectors.search")}
            aria-expanded={searchOpen}
            className="absolute right-0 flex h-9 w-9 items-center justify-center rounded-full text-lg text-[#ececec] transition hover:bg-white/10"
          >
            <span aria-hidden>🔍</span>
          </button>
        </div>

        {searchOpen && (
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("connectors.search")}
            aria-label={t("connectors.search")}
            className="w-full rounded-full border border-white/15 bg-[#262626] px-4 py-2.5 text-[15px] text-[#ececec] outline-none placeholder:text-[#9a9a9a] focus:border-white/30"
          />
        )}

        {notice && (
          <p role="status" className="rounded-2xl border border-white/10 bg-[#262626] px-4 py-3 text-sm text-[#ececec]">
            {notice}
          </p>
        )}

        {visibleSections.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#9a9a9a]">{t("connectors.noResults")}</p>
        ) : (
          visibleSections.map((section) => (
            <div key={section.title} className="flex flex-col gap-1.5">
              <p className="px-2 text-sm text-[#9a9a9a]">{section.title}</p>
              <div className="divide-y divide-white/10 rounded-3xl bg-[#262626]">
                {section.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 px-4 py-3.5">
                    <span
                      aria-hidden
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl font-semibold"
                    >
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-medium">{item.name}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-[#9a9a9a]">{item.desc}</span>
                      {item.state === "connected" && gmail && (
                        <span className="mt-0.5 block truncate text-xs text-[#9a9a9a]">{gmail.email}</span>
                      )}
                    </span>
                    {item.state === "connected" ? (
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-green-500/15 px-2.5 py-1 text-xs font-medium text-green-400">
                          ● {t("connectors.connected")}
                        </span>
                        {item.googleAuth && (
                          <Switch
                            checked
                            onChange={() => disconnectGoogle()}
                            label={`${t("connectors.disconnect")} ${item.name}`}
                          />
                        )}
                      </span>
                    ) : item.state === "not-connected" ? (
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="hidden text-xs text-[#9a9a9a] sm:block">
                          {t("connectors.notConnected")}
                        </span>
                        {item.googleAuth ? (
                          <a
                            href="/api/gmail/auth"
                            className="shrink-0 rounded-full bg-[#3a83f7] px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0]"
                          >
                            {t("connectors.connect")}
                          </a>
                        ) : (
                          <Switch checked={false} onChange={() => {}} label={item.name} disabled />
                        )}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-[#b4b4b4]">
                        {t("connectors.comingSoon")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
