"use client";

import { useEffect, useRef, useState } from "react";
import {
  onVoiceDiagLog,
  onVoiceDiagnosticsToggle,
  voiceDiagHasProblem,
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
 *
 * ROUND-4: when the log recorded a problem (gap / buffer wait /
 * failed chunk / voice switch / barge-in trip …), the panel
 * highlights itself and the Copy button grows big and amber —
 * after the call ends it is the first thing he sees, one tap to
 * copy the evidence. Still OFF by default for normal users; this
 * only ever appears when he enabled diagnostics himself.
 */
export default function VoiceDiagnosticsPanel() {
  const [enabled, setEnabled] = useState(false);
  const [, setTick] = useState(0);
  const [copied, setCopied] = useState(false);
  const logRef = useRef<HTMLPreElement | null>(null);

  useEffect(() => {
    setEnabled(voiceDiagnosticsEnabled());
    const offToggle = onVoiceDiagnosticsToggle(setEnabled);
    const offLog = onVoiceDiagLog(() => setTick((t) => t + 1));
    return () => {
      offToggle();
      offLog();
    };
  }, []);

  const lines = enabled ? voiceDiagLines() : [];
  const problem = voiceDiagHasProblem(lines);

  // Keep the newest line in view — the problem line is usually last.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines.length]);

  if (!enabled) return null;

  return (
    <div
      className={`mx-auto w-full max-w-md rounded-2xl border px-3 py-2 text-left ${
        problem
          ? "border-amber-400/70 bg-amber-950/60 shadow-lg shadow-amber-500/10"
          : "border-amber-400/30 bg-black/70"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">
          {problem ? "Voice diagnostics — problem recorded" : "Voice diagnostics"}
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
          className={
            problem
              ? "min-h-[44px] rounded-full bg-amber-400 px-5 text-sm font-bold text-neutral-900 transition hover:bg-amber-300 active:scale-95"
              : "min-h-[36px] rounded-full bg-white/10 px-3 text-xs font-medium text-white transition hover:bg-white/20"
          }
        >
          {copied ? "Copied ✓" : "Copy log"}
        </button>
      </div>
      {lines.length === 0 ? (
        <p className="py-1 font-mono text-[11px] leading-relaxed text-white/60">
          No reply yet — make a call or tap read-aloud.
        </p>
      ) : (
        <pre
          ref={logRef}
          className="chat-scroll max-h-56 overflow-y-auto whitespace-pre-wrap break-words py-1 font-mono text-[11px] leading-relaxed text-white/85"
        >
          {voiceDiagText()}
        </pre>
      )}
    </div>
  );
}
