"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getSessions } from "@/lib/db/chat";
import { useLanguage } from "@/lib/i18n";
import type { ChatSession } from "@/lib/types";

const VISIBLE_COUNT = 8;

/** Only pages that really exist — no dead links to features V1 does not have. */
const PAGE_LINKS = [
  { href: "/settings", key: "nav.settings" },
  { href: "/profile", key: "nav.profile" },
  { href: "/help", key: "nav.help" },
  { href: "/about", key: "nav.about" },
] as const;

interface ChatSidebarProps {
  open: boolean;
  currentSessionId: string | null;
  onClose: () => void;
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
}

/**
 * ChatGPT-style dark drawer for the chat screen: Zaara at the top with
 * search, the user's real saved chats below it, and New Chat at the
 * bottom. History is read from this device's own saved sessions —
 * nothing is invented, and tapping a chat really opens it.
 */
export default function ChatSidebar({
  open,
  currentSessionId,
  onClose,
  onSelectSession,
  onNewChat,
}: ChatSidebarProps) {
  const { t } = useLanguage();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Reload the real history every time the drawer opens — sessions
  // change as chats are created, so a stale list would lie. Reset the
  // search when it closes.
  useEffect(() => {
    if (open) {
      setSessions(getSessions());
    } else {
      setQuery("");
      setShowAll(false);
      setSearchOpen(false);
    }
  }, [open ]);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = q ? sessions.filter((s) => s.title.toLowerCase().includes(q)) : sessions;
  const visible = showAll ? filtered : filtered.slice(0, VISIBLE_COUNT);

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={t("profile.chatsTitle")}>
      <button
        type="button"
        aria-label={t("chat.closeSidebar")}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/50"
      />
      <aside className="absolute bottom-0 left-0 top-0 flex w-72 max-w-[85vw] flex-col bg-[#171717] text-[#ececec]">
        <div className="flex items-center justify-between px-4 pb-1 pt-4">
          <span className="text-lg font-semibold text-[#ececec]">Zaara</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label={t("chat.searchChats")}
              aria-expanded={searchOpen}
              className="flex h-11 w-11 items-center justify-center rounded-full text-lg text-[#b4b4b4] transition hover:bg-white/10 hover:text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
            >
              <span aria-hidden>🔍</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("chat.closeSidebar")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-lg text-[#b4b4b4] transition hover:bg-white/10 hover:text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
            >
              <span aria-hidden>✕</span>
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="px-4 pb-1">
            <label htmlFor="sidebar-search" className="sr-only">
              {t("chat.searchChats")}
            </label>
            <input
              id="sidebar-search"
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("chat.searchChats")}
              className="min-h-[44px] w-full rounded-full bg-[#2f2f2f] px-4 py-2 text-sm text-[#ececec] outline-none placeholder:text-[#b4b4b4] focus:ring-1 focus:ring-white/20"
            />
          </div>
        )}

        <p className="px-4 pb-1 pt-2 text-xs font-medium uppercase tracking-wide text-[#b4b4b4]">
          {t("profile.chatsTitle")}
        </p>
        <nav className="flex-1 overflow-y-auto px-2 pb-2" aria-label={t("profile.chatsTitle")}>
          {visible.length === 0 ? (
            <p className="px-2 py-3 text-sm leading-relaxed text-[#b4b4b4]">
              {q ? t("chat.noChatsFound") : t("profile.chatsEmpty")}
            </p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {visible.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onSelectSession(s.id)}
                    aria-current={s.id === currentSessionId ? "true" : undefined}
                    title={s.title}
                    className={`flex min-h-[44px] w-full items-center truncate rounded-lg px-3 py-2 text-left text-sm transition hover:bg-white/10 ${
                      s.id === currentSessionId ? "bg-white/10 text-[#ececec]" : "text-[#ececec]/90"
                    }`}
                  >
                    {s.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {filtered.length > VISIBLE_COUNT && !showAll && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-1 flex min-h-[44px] w-full items-center rounded-lg px-3 py-2 text-left text-sm text-[#b4b4b4] transition hover:bg-white/10 hover:text-[#ececec]"
            >
              {t("chat.seeAll")}
            </button>
          )}
        </nav>

        <div className="border-t border-white/10 px-2 py-2">
          {PAGE_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={onClose}
              className="flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm text-[#ececec]/90 transition hover:bg-white/10"
            >
              {t(link.key)}
            </Link>
          ))}
        </div>

        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onNewChat}
            className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-blush-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blush-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            ＋ {t("chat.newChat")}
          </button>
        </div>
      </aside>
    </div>
  );
}
