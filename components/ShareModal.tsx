"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { copyText } from "@/components/Message";
import { APP_CHAT_URL, withShareFooter } from "@/lib/config";

type Feedback = "idle" | "copied" | "failed";

/**
 * Share sheet for the current chat — a SHARE modal, not screen capture.
 * There is no getDisplayMedia / screen recording anywhere here.
 *
 * Local-first rules (SANNI):
 * - "Copy link" copies ONLY the clean public app URL. Chats live only
 *   on this device, so no per-chat cloud link exists and none is made up.
 * - "Copy chat" copies the whole conversation as plain text
 *   ("You: …" / "Zaara: …"). On an empty chat it is cleanly DISABLED —
 *   greyed out, not tappable, never a fake copy.
 * - "Share via…" opens the phone's native share sheet (navigator.share).
 *   Where the browser has no native sheet (desktop), it falls back to
 *   copying the chat and says so honestly — the button is never dead.
 * - The sheet opens instantly (no loading state), every button is
 *   44px+, and it closes at once on backdrop tap, X, or Escape.
 */
export default function ShareModal({
  open,
  onClose,
  transcript,
  hasMessages,
}: {
  open: boolean;
  onClose: () => void;
  transcript: string;
  hasMessages: boolean;
}) {
  const { t } = useLanguage();
  const [linkState, setLinkState] = useState<Feedback>("idle");
  const [chatState, setChatState] = useState<Feedback>("idle");
  const [viaState, setViaState] = useState<Feedback>("idle");
  const [nativeShare, setNativeShare] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fresh feedback every time the sheet opens — never a stale "Copied!".
  useEffect(() => {
    if (!open) return;
    setLinkState("idle");
    setChatState("idle");
    setViaState("idle");
  }, [open ]);

  // Feature-detect after mount (avoids a server/client render mismatch).
  useEffect(() => {
    setNativeShare(typeof navigator !== "undefined" && "share" in navigator);
  }, []);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  if (!open) return null;

  const flashCopied = (set: (s: Feedback) => void) => {
    set("copied");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => set("idle"), 2000);
  };

  const copyLink = async () => {
    if (await copyText(APP_CHAT_URL)) flashCopied(setLinkState);
    else setLinkState("failed");
  };

  const copyChat = async () => {
    if (!hasMessages) return; // Button is disabled too — never a fake copy.
    if (await copyText(withShareFooter(transcript))) flashCopied(setChatState);
    else setChatState("failed");
  };

  const shareVia = async () => {
    if (!hasMessages) return;
    const text = withShareFooter(transcript);
    if (nativeShare) {
      try {
        await navigator.share({ title: "Zaara chat", text });
        return;
      } catch (err) {
        // The user dismissed the sheet — that is not a failure.
        if (err instanceof DOMException && err.name === "AbortError") return;
        // A real share failure falls through to copying instead.
      }
    }
    // No native share sheet on this browser (desktop) — copy instead.
    if (await copyText(text)) flashCopied(setViaState);
    else setViaState("failed");
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t("chat.shareTitle")}
    >
      <button
        type="button"
        aria-label={t("common.close")}
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-black/70"
      />
      <div className="relative w-full max-w-sm rounded-t-3xl bg-[#2f2f2f] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.7)] sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#ececec]">
              {t("chat.shareTitle")}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#9a9a9a]">
              {t("chat.shareSubtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <ShareRow
            icon="🔗"
            title={t("chat.shareCopyLink")}
            subtitle={t("chat.shareCopyLinkSub")}
            state={linkState}
            onClick={() => void copyLink()}
          />
          <ShareRow
            icon="💬"
            title={t("chat.shareCopyChat")}
            subtitle={t("chat.shareCopyChatSub")}
            state={chatState}
            disabled={!hasMessages}
            onClick={() => void copyChat()}
          />
          <ShareRow
            icon="📤"
            title={t("chat.shareVia")}
            subtitle={
              nativeShare ? t("chat.shareViaSub") : t("chat.shareNoNative")
            }
            state={viaState}
            disabled={!hasMessages}
            onClick={() => void shareVia()}
          />
        </div>

        {!hasMessages && (
          <p className="mt-3 text-xs leading-relaxed text-[#9a9a9a]">
            {t("chat.shareEmptyHint")}
          </p>
        )}
      </div>
    </div>
  );
}

/** One big thumb-friendly row inside the share sheet. */
function ShareRow({
  icon,
  title,
  subtitle,
  state,
  disabled,
  onClick,
}: {
  icon: string;
  title: string;
  subtitle: string;
  state: Feedback;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[52px] w-full items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 text-left transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white/5"
    >
      <span aria-hidden className="w-7 shrink-0 text-center text-xl">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-[#ececec]">
          {title}
        </span>
        <span className="mt-0.5 block text-xs text-[#9a9a9a]">{subtitle}</span>
      </span>
      {state === "copied" && (
        <span className="shrink-0 text-sm font-semibold text-green-400">
          ✓ Copied!
        </span>
      )}
      {state === "failed" && (
        <span className="shrink-0 text-xs font-medium text-red-400">
          Couldn&apos;t copy
        </span>
      )}
    </button>
  );
}
