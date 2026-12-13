"use client";

import { useEffect, useRef, useState } from "react";
import { isSpeaking, speak, speechSynthesisSupported, stopSpeaking, warmUpVoices } from "@/lib/voice";
import { useLanguage } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

interface VoiceButtonProps {
  text: string;
  locale: Locale;
  /** Dark (ChatGPT-style) look for the chat screen. Logic is unchanged. */
  dark?: boolean;
  /** Icon-only round button, matching the message action row. */
  iconOnly?: boolean;
}

/**
 * Reads a message aloud with the browser's free voice.
 * Stops when tapped again, and also notices when speech ends elsewhere
 * (e.g. a new user message stops it) so the button never stays stuck.
 */
export default function VoiceButton({ text, locale, dark, iconOnly }: VoiceButtonProps) {
  const { t } = useLanguage();
  const [speaking, setSpeaking] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const supported = speechSynthesisSupported();
  const canSpeak = supported && text.trim().length > 0;

  // Keep the button honest: speech can end outside this button
  // (new user input calls stopSpeaking), so poll the real state.
  useEffect(() => {
    if (!speaking) return;
    pollRef.current = setInterval(() => {
      if (!isSpeaking()) setSpeaking(false);
    }, 400);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = null;
    };
  }, [speaking]);

  useEffect(() => {
    warmUpVoices();
    return () => stopSpeaking();
  }, []);

  if (!supported) return null;

  const toggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (!canSpeak) return;
    const started = speak(text, locale, 1, () => setSpeaking(false), undefined, "read-aloud");
    if (started) setSpeaking(true);
  };

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={!canSpeak && !speaking}
        aria-label={speaking ? t("chat.speaking") : t("chat.speakReply")}
        aria-pressed={speaking}
        title={speaking ? t("chat.speaking") : t("chat.speakReply")}
        className={`flex h-11 w-11 items-center justify-center rounded-full text-lg transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 ${
          speaking ? "bg-white/10 text-[#ececec]" : "text-[#b4b4b4] hover:text-[#ececec]"
        } disabled:opacity-50`}
      >
        <span aria-hidden>{speaking ? "🔊" : "🔈"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={!canSpeak && !speaking}
      aria-label={speaking ? t("chat.speaking") : t("chat.speakReply")}
      aria-pressed={speaking}
      title={speaking ? t("chat.speaking") : t("chat.speakReply")}
      className={`flex min-h-[44px] items-center rounded-full px-3 py-2 text-xs font-medium transition ${
        speaking
          ? dark
            ? "bg-blush-500/20 text-blush-400"
            : "bg-blush-100 text-blush-500"
          : dark
            ? "text-[#b4b4b4] hover:bg-white/10"
            : "text-zaara-600 hover:bg-zaara-50"
      } disabled:opacity-50`}
    >
      {speaking ? `🔊 ${t("chat.speaking")}` : `🔈 ${t("chat.speakReply")}`}
    </button>
  );
}
