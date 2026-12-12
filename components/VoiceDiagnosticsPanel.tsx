"use client";

import { useEffect, useState } from "react";
import {
  onVoiceDiagLog,
  onVoiceDiagnosticsToggle,
  voiceDiagLines,
  voiceDiagText,
  voiceDiagnosticsEnabled,
} from "@/lib/voice-diagnostics";

/**
 * Voice diagnostics panel — ROUND-3 STUTTER INVESTIGATION 2026-12-12.
 * Shown only when the Settings toggle is ON. Live log of the last
 * reply (engine per chunk, download speed, buffer waits, gaps,
 * barge-in trips, fallbacks) so SANNI can screenshot it after one
 * call and we stop guessing. English UI chrome, numbers only —
 * the log itself never leaves this device unless he copies it.
 */
export default function VoiceDiagnosticsPanel() {
  const [enabled, setEnabled] = useState(false);
  const [, setTick] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setEnabled(voiceDiagnosticsEnabled());
    const offToggle = onVoiceDiagnosticsToggle(setEnabled);
    const offLog = onVoiceDiagLog(() => setTick((t) => t + 1));
    return () => {
      offToggle();
      offLog();
    };
  }, []);

  if (!enabled) return null;
  const lines = voiceDiagLines();

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-amber-400/30 bg-black/70 px-3 py-2 text-left">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">
          Voice diagnostics
        </p>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard
              ?.writeText(voiceDiagText())
              .then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              })
              .catch(() => undefined);
          }}
          className="min-h-[36px] rounded-full bg-white/10 px-3 text-xs font-medium text-white transition hover:bg-white/20"
        >
          {copied ? "Copied ✓" : "Copy log"}
        </button>
      </div>
      {lines.length === 0 ? (
        <p className="py-1 font-mono text-[11px] leading-relaxed text-white/60">
          No reply yet — make a call or tap read-aloud.
        </p>
      ) : (
        <pre className="chat-scroll max-h-56 overflow-y-auto whitespace-pre-wrap break-words py-1 font-mono text-[11px] leading-relaxed text-white/85">
          {voiceDiagText()}
        </pre>
      )}
    </div>
  );
}
