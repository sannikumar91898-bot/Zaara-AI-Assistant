"use client";

import { useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/utils";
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

export default function Message({ message }: { message: ChatMessage }) {
  const { locale, t } = useLanguage();
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const onCopy = async () => {
    const ok = await copyText(message.text);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex animate-fade-up ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-3xl px-4 py-3 shadow-soft sm:max-w-[75%] ${
          isUser
            ? "rounded-br-md bg-zaara-600 text-white"
            : "rounded-bl-md border border-zaara-200 bg-white text-ink"
        }`}
      >
        <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{message.text}</p>
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <span className={`text-xs ${isUser ? "text-white/70" : "text-zaara-700/60"}`}>
            {formatTime(message.createdAt)}
          </span>
          <span className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void onCopy()}
              aria-label={copied ? t("chat.copied") : t("chat.copy")}
              title={copied ? t("chat.copied") : t("chat.copy")}
              className={`rounded-full px-2 py-0.5 text-xs font-medium transition ${
                isUser ? "text-white/80 hover:bg-white/10" : "text-zaara-600 hover:bg-zaara-50"
              }`}
            >
              <span aria-hidden>{copied ? "✓ " : "⧉ "}</span>
              {copied ? t("chat.copied") : t("chat.copy")}
            </button>
            {!isUser && <VoiceButton text={message.text} locale={locale} />}
          </span>
        </div>
      </div>
    </div>
  );
}
