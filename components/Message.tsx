"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/utils";
import { AVATAR } from "@/lib/avatar/config";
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

  // Dark chat look: your messages are right-aligned grey bubbles;
  // Zaara's replies are plain text on the left with her small face.
  if (isUser) {
    return (
      <div className="flex animate-fade-up justify-end">
        <div className="max-w-[85%] rounded-3xl rounded-br-md bg-[#2f2f2f] px-4 py-3 text-[#ececec] sm:max-w-[75%]">
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{message.text}</p>
          <div className="mt-1.5 flex items-center justify-between gap-3">
            <span className="text-xs text-[#b4b4b4]/70">{formatTime(message.createdAt)}</span>
            <button
              type="button"
              onClick={() => void onCopy()}
              aria-label={copied ? t("chat.copied") : t("chat.copy")}
              title={copied ? t("chat.copied") : t("chat.copy")}
              className="rounded-full px-2 py-0.5 text-xs font-medium text-white/70 transition hover:bg-white/10"
            >
              <span aria-hidden>{copied ? "✓ " : "⧉ "}</span>
              {copied ? t("chat.copied") : t("chat.copy")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex animate-fade-up items-start gap-3 py-1">
      <Image
        src={AVATAR.imageSrc}
        alt={t("avatar.alt")}
        width={32}
        height={32}
        className="mt-0.5 h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-blush-500/60"
      />
      <div className="min-w-0 flex-1">
        <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#ececec]">{message.text}</p>
        <div className="mt-1.5 flex items-center gap-3">
          <span className="text-xs text-[#b4b4b4]/70">{formatTime(message.createdAt)}</span>
          <button
            type="button"
            onClick={() => void onCopy()}
            aria-label={copied ? t("chat.copied") : t("chat.copy")}
            title={copied ? t("chat.copied") : t("chat.copy")}
            className="rounded-full px-2 py-0.5 text-xs font-medium text-[#b4b4b4] transition hover:bg-white/10"
          >
            <span aria-hidden>{copied ? "✓ " : "⧉ "}</span>
            {copied ? t("chat.copied") : t("chat.copy")}
          </button>
          <VoiceButton text={message.text} locale={locale} dark />
        </div>
      </div>
    </div>
  );
}
