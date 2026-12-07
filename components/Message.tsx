"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import VoiceButton from "@/components/VoiceButton";
import type { ChatMessage } from "@/lib/types";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API unavailable (older browser / no permission) — fall back.
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

async function shareText(text: string): Promise<boolean> {
  // Real share sheet where the browser has one; clipboard otherwise.
  try {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      await navigator.share({ text });
      return true;
    }
  } catch {
    // Share sheet dismissed or failed — fall through to copying.
  }
  return copyText(text);
}

/** Like/dislike per reply, saved on this device only. */
const FEEDBACK_KEY = "zaara.feedback.v1";
type Feedback = "up" | "down" | null;

function loadFeedback(id: string): Feedback {
  if (typeof window === "undefined") return null;
  try {
    const all = JSON.parse(window.localStorage.getItem(FEEDBACK_KEY) ?? "{}") as Record<string, string>;
    return all[id] === "up" || all[id] === "down" ? (all[id] as Feedback) : null;
  } catch {
    return null;
  }
}

function saveFeedback(id: string, value: Feedback): void {
  if (typeof window === "undefined") return;
  try {
    const all = JSON.parse(window.localStorage.getItem(FEEDBACK_KEY) ?? "{}") as Record<string, string>;
    if (value) all[id] = value;
    else delete all[id];
    window.localStorage.setItem(FEEDBACK_KEY, JSON.stringify(all));
  } catch {
    // Storage unavailable — the toggle still works for this view.
  }
}

interface MessageProps {
  message: ChatMessage;
  /** True for the last message in the chat — only it can be regenerated. */
  isLast?: boolean;
  onRegenerate?: () => void;
}

export default function Message({ message, isLast = false, onRegenerate }: MessageProps) {
  const { locale, t } = useLanguage();
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(() => loadFeedback(message.id));
  const [moreOpen, setMoreOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const flashCopied = () => {
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const onCopy = async () => {
    if (await copyText(message.text)) flashCopied();
  };

  const onShare = async () => {
    if (await shareText(message.text)) flashCopied();
  };

  const toggleFeedback = (next: Exclude<Feedback, null>) => {
    const value: Feedback = feedback === next ? null : next;
    setFeedback(value);
    saveFeedback(message.id, value);
  };

  // ChatGPT app look: your messages are right-aligned dark-blue pills,
  // text only — nothing else inside the bubble.
  if (isUser) {
    return (
      <div className="flex animate-fade-up scroll-mt-[240px] justify-end">
        <div className="max-w-[85%] rounded-3xl rounded-br-md bg-[#1e2a5a] px-4 py-3 text-white sm:max-w-[75%]">
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{message.text}</p>
        </div>
      </div>
    );
  }

  // Zaara's replies are plain text on the left, no avatar — with the
  // action row below, like the ChatGPT app: copy, like, dislike,
  // read aloud, share, more.
  const actionBtn =
    "flex h-9 w-9 items-center justify-center rounded-full text-lg text-[#b4b4b4] transition hover:bg-white/10 hover:text-[#ececec]";
  const actionBtnActive = "bg-white/10 text-[#ececec]";

  return (
    <div className="animate-fade-up scroll-mt-[240px] py-1">
      <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#ececec]">{message.text}</p>
      <div className="mt-2 flex items-center gap-1">
        <button
          type="button"
          onClick={() => void onCopy()}
          aria-label={copied ? t("chat.copied") : t("chat.copy")}
          title={copied ? t("chat.copied") : t("chat.copy")}
          className={actionBtn}
        >
          <span aria-hidden>{copied ? "✓" : "⧉"}</span>
        </button>
        <button
          type="button"
          onClick={() => toggleFeedback("up")}
          aria-label={t("chat.like")}
          aria-pressed={feedback === "up"}
          title={t("chat.like")}
          className={`${actionBtn} ${feedback === "up" ? actionBtnActive : ""}`}
        >
          <span aria-hidden>👍</span>
        </button>
        <button
          type="button"
          onClick={() => toggleFeedback("down")}
          aria-label={t("chat.dislike")}
          aria-pressed={feedback === "down"}
          title={t("chat.dislike")}
          className={`${actionBtn} ${feedback === "down" ? actionBtnActive : ""}`}
        >
          <span aria-hidden>👎</span>
        </button>
        <VoiceButton text={message.text} locale={locale} dark />
        <button
          type="button"
          onClick={() => void onShare()}
          aria-label={t("chat.share")}
          title={copied ? t("chat.copied") : t("chat.share")}
          className={actionBtn}
        >
          <span aria-hidden>⤴</span>
        </button>
        <div className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-label={t("chat.menu")}
            aria-expanded={moreOpen}
            className={actionBtn}
          >
            <span aria-hidden>⋮</span>
          </button>
          {moreOpen && (
            <>
              <button
                type="button"
                aria-hidden
                tabIndex={-1}
                onClick={() => setMoreOpen(false)}
                className="fixed inset-0 z-30 cursor-default"
              />
              <div className="absolute bottom-10 left-0 z-40 w-48 rounded-2xl border border-white/10 bg-[#2f2f2f] p-1.5 shadow-lift">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    void onCopy();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[#ececec] transition hover:bg-white/10"
                >
                  <span aria-hidden>⧉</span> {t("chat.copy")}
                </button>
                {isLast && onRegenerate && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onRegenerate();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[#ececec] transition hover:bg-white/10"
                  >
                    <span aria-hidden>↻</span> {t("chat.regenerate")}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        {copied && <span className="ml-1 text-xs text-[#b4b4b4]">{t("chat.copied")}</span>}
      </div>
    </div>
  );
}
