"use client";

import { useEffect, useRef, useState } from "react";
import {
  checkMicrophone,
  speechRecognitionSupported,
  startListening,
  voiceMessage,
} from "@/lib/voice";
import type { ListeningHandle, VoiceErrorCode } from "@/lib/voice";
import { useLanguage } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

interface MicButtonProps {
  locale: Locale;
  onTranscript: (text: string) => void;
  onListeningChange?: (listening: boolean) => void;
  /** Optional: let the parent surface the error too (e.g. in chat). */
  onError?: (code: VoiceErrorCode, message: string) => void;
  disabled?: boolean;
  /** Dark (ChatGPT-style) look for the chat screen. Logic is unchanged. */
  dark?: boolean;
}

/**
 * Microphone button — free browser speech recognition, no uploads.
 * Handles no-mic, permission denied and unsupported browsers with a
 * friendly message in the user's language, and can stop listening.
 */
export default function MicButton({ locale, onTranscript, onListeningChange, disabled, onError, dark }: MicButtonProps) {
  const { t } = useLanguage();
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleRef = useRef<ListeningHandle | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const supported = speechRecognitionSupported();

  const setState = (value: boolean) => {
    setListening(value);
    onListeningChange?.(value);
  };

  const showError = (code: VoiceErrorCode) => {
    // Mic error toast is UI chrome — English only (SANNI's rule 2).
    // The user's language applies to Zaara's replies, never to UI.
    const message = voiceMessage(code, "en");
    setError(message);
    onError?.(code, message);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    errorTimerRef.current = setTimeout(() => setError(null), 8000);
  };

  // Never leave the mic running if the button unmounts.
  useEffect(() => {
    return () => {
      handleRef.current?.stop();
      handleRef.current = null;
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    };
  }, []);

  const stop = () => {
    handleRef.current?.stop();
    handleRef.current = null;
    setState(false);
  };

  const toggle = () => {
    if (disabled) return;
    if (listening) {
      stop();
      return;
    }
    if (!supported) {
      showError("not-supported");
      return;
    }
    setError(null);
    // Check the mic first, so "no mic" and "permission denied" each get
    // their own friendly message instead of a generic failure.
    void checkMicrophone().then((mic) => {
      if (mic === "no-mic") {
        showError("no-mic");
        return;
      }
      if (mic === "permission-denied") {
        showError("permission-denied");
        return;
      }
      const handle = startListening(locale, {
        onResult: (transcript) => {
          if (transcript.trim()) onTranscript(transcript.trim());
        },
        onError: (code) => {
          handleRef.current = null;
          setState(false);
          // "no-speech" just means silence — a gentle note, not an alarm.
          showError(code);
        },
        onEnd: () => {
          handleRef.current = null;
          setState(false);
        },
      });
      if (!handle) {
        showError("unknown");
        return;
      }
      handleRef.current = handle;
      setState(true);
    });
  };

  return (
    <span className="relative shrink-0">
      {/* Listening wave — two expanding pink rings behind the mic while
          she listens, so it feels alive (UI Batch 3). CSS only; the
          listening logic above is untouched.
          VERIFIED (2026-12-11 audit): the rings render ONLY when
          `listening` is true, and `listening` turns true only AFTER
          startListening() returns a live handle — a permission-denied
          or no-mic tap shows the honest error toast instead and never
          shows fake rings. */}
      {listening && (
        <>
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full bg-blush-500/40 animate-mic-wave" />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full bg-blush-500/40 animate-mic-wave"
            style={{ animationDelay: "0.8s" }}
          />
        </>
      )}
      <button
        type="button"
        onClick={toggle}
        disabled={disabled}
        aria-label={listening ? t("chat.micStop") : t("chat.micStart")}
        aria-pressed={listening}
        title={listening ? t("chat.micStop") : supported ? t("chat.micStart") : voiceMessage("not-supported", "en")}
        className={`flex h-11 w-11 items-center justify-center rounded-full text-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 ${
          listening
            ? "bg-blush-500 text-white shadow-lift animate-pulse-ring"
            : supported
              ? dark
                ? "text-[#ececec] hover:bg-white/10"
                : "border border-zaara-200 bg-white text-zaara-700 hover:bg-zaara-50"
              : dark
                ? "cursor-not-allowed text-[#b4b4b4]/40"
                : "cursor-not-allowed border border-zaara-200 bg-zaara-50 text-zaara-700/40"
        } disabled:opacity-50`}
      >
        🎙️
      </button>
      {error && (
        <span
          role="status"
          aria-live="polite"
          className={`absolute right-0 top-full z-10 mt-2 w-64 rounded-2xl border p-3 text-xs leading-relaxed shadow-lift ${
            dark ? "border-white/10 bg-[#2f2f2f] text-[#ececec]" : "border-zaara-200 bg-white text-zaara-700"
          }`}
        >
          {error}
        </span>
      )}
    </span>
  );
}
