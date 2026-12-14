"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AI_CONVERSATION_DEFAULT_TURNS,
  AI_CONVERSATION_LANGUAGES,
  AI_CONVERSATION_MAX_TURNS,
  AI_CONVERSATION_PARTNER_NAME,
  AI_CONVERSATION_RATE_LIMIT_TURNS,
  AI_CONVERSATION_STORAGE_KEY,
  aiConversationBatchNumber,
  aiConversationContextHistory,
  aiConversationDefaultIntensity,
  aiConversationFireScore,
  aiConversationIsCompetitive,
  aiConversationLanguage,
  aiConversationTopicProblem,
  formatAiConversationTranscript,
  type AiConversationEnginePlan,
  type AiConversationIntensity,
  type AiConversationJudgeVote,
  type AiConversationMode,
  type AiConversationSpeaker,
  type AiConversationTurn,
} from "@/lib/ai-conversation";
import { normalizeAudienceMode } from "@/lib/audience";
import { loadProfile } from "@/lib/memory";

/**
 * AI-to-AI Conversation — Zaara ⇄ Noor talk turn by turn on one
 * phone (SANNI's idea: Zaara in Chinese, partner in Hindi, without
 * the user speaking every line). Noor is Zaara's own character.
 *
 * Continue batches (SANNI: unlimited until he silences it): one
 * batch is up to 12 turns, then Continue adds another batch or
 * "Keep going until Stop" runs batch after batch until Stop.
 * Quota honesty: every turn spends free AI quota and the server
 * rate-limits per connection, so a long run can pause honestly.
 * Roast Battle + Soft/Tez switch: kadak taana, point-by-point
 * jawab, a real user-awarded fire point per turn with a live
 * scoreboard, judge vote at the end — aag hogi, gaali nahi hogi.
 * Roast defaults Tez, debate defaults Soft; kids mode forces
 * Soft (kind friendly teasing only, never kadak) on the server.
 * Stop ends fetching + speech at once; the judge vote appears
 * after Stop or Finish. Voices are the
 * free browser voices with different pitch per character; if the
 * device has no voice for a language, text still flows.
 * Transcript saving is optional and device-local; delete removes it.
 */

const TURN_CHOICES = [4, 6, 8, 12];

type Phase = "idle" | "running" | "paused" | "finished";

interface Session {
  mode: AiConversationMode;
  intensity: AiConversationIntensity;
  topic: string;
  zaaraLanguageId: string;
  partnerLanguageId: string;
  batchTurns: number;
  kids: boolean;
  voiceOn: boolean;
  saveOn: boolean;
}

function speakTurn(turn: AiConversationTurn, stopped: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (stopped() || typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve();
      return;
    }
    const language = aiConversationLanguage(turn.languageId);
    const utterance = new SpeechSynthesisUtterance(turn.text);
    utterance.lang = language.ttsLang;
    const voices = window.speechSynthesis.getVoices();
    const voice =
      voices.find((v) => v.lang === language.ttsLang) ??
      voices.find((v) => v.lang.startsWith(language.ttsLang.split("-")[0]));
    if (voice) utterance.voice = voice;
    utterance.rate = 0.92;
    utterance.pitch = turn.speaker === "zaara" ? 1.15 : 0.92;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    // Safety: never let a stuck voice stall the conversation.
    const capMs = Math.min(30_000, 4_000 + turn.text.length * 180);
    setTimeout(finish, capMs);
    window.speechSynthesis.speak(utterance);
  });
}

export default function AiConversationPage() {
  const [topic, setTopic] = useState("");
  const [zaaraLanguageId, setZaaraLanguageId] = useState("zh");
  const [partnerLanguageId, setPartnerLanguageId] = useState("hi");
  const [maxTurns, setMaxTurns] = useState(AI_CONVERSATION_DEFAULT_TURNS);
  const [voiceOn, setVoiceOn] = useState(true);
  const [saveOn, setSaveOn] = useState(false);
  const [kids, setKids] = useState(false);
  const [turns, setTurns] = useState<AiConversationTurn[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [session, setSession] = useState<Session | null>(null);
  const running = phase === "running";
  const [speakingSpeaker, setSpeakingSpeaker] = useState<AiConversationSpeaker | "">("");
  const [thinkingSpeaker, setThinkingSpeaker] = useState<AiConversationSpeaker | "">("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hasSaved, setHasSaved] = useState(false);
  const [engines, setEngines] = useState<AiConversationEnginePlan | null>(null);
  const [mode, setMode] = useState<AiConversationMode>("conversation");
  const [intensity, setIntensity] = useState<AiConversationIntensity>("soft");
  const [judgeVote, setJudgeVote] = useState<AiConversationJudgeVote | "">("");
  const stopRef = useRef(false);
  const turnsRef = useRef<AiConversationTurn[]>([]);
  const sessionRef = useRef<Session | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const latestTurnRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setKids(normalizeAudienceMode(loadProfile().audienceMode) === "kids");
    fetch("/api/ai-conversation")
      .then((r) => r.json())
      .then((d) => { if (d?.ok && d.engines) setEngines(d.engines); })
      .catch(() => {});
    try {
      setHasSaved(Boolean(localStorage.getItem(AI_CONVERSATION_STORAGE_KEY)));
    } catch {
      setHasSaved(false);
    }
    return () => {
      stopRef.current = true;
      abortRef.current?.abort();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    latestTurnRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length]);

  const saveTranscript = useCallback(
    (sess: Session, history: AiConversationTurn[], vote: AiConversationJudgeVote | "") => {
      if (!sess.saveOn || history.length === 0) return;
      try {
        localStorage.setItem(
          AI_CONVERSATION_STORAGE_KEY,
          formatAiConversationTranscript(sess.topic, history, { mode: sess.mode, intensity: sess.intensity, judgeVote: vote }),
        );
        setHasSaved(true);
      } catch {
        /* storage blocked — transcript stays on screen */
      }
    },
    [],
  );

  /**
   * Run one batch, or batch after batch when autoContinue is on —
   * until Stop, an honest quota/rate-limit pause, or an error.
   * The transcript in turnsRef simply keeps growing across batches.
   */
  const runBatches = useCallback(
    async (sess: Session, autoContinue: boolean) => {
      setError("");
      setNotice("");
      setPhase("running");
      stopRef.current = false;
      const history = [...turnsRef.current];
      try {
        for (;;) {
          for (let inBatch = 0; inBatch < sess.batchTurns; inBatch++) {
            if (stopRef.current) break;
            const turnIndex = history.length;
            setThinkingSpeaker(turnIndex % 2 === 0 ? "zaara" : "noor");
            const controller = new AbortController();
            abortRef.current = controller;
            const res = await fetch("/api/ai-conversation", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: controller.signal,
              body: JSON.stringify({
                mode: sess.mode,
                intensity: sess.intensity,
                topic: sess.topic,
                zaaraLanguageId: sess.zaaraLanguageId,
                partnerLanguageId: sess.partnerLanguageId,
                turnIndex,
                batchTurns: sess.batchTurns,
                finalTurn: false,
                kids: sess.kids,
                history: aiConversationContextHistory(history),
              }),
            });
            const data = (await res.json().catch(() => null)) as {
              ok: boolean;
              turn?: AiConversationTurn;
              engines?: AiConversationEnginePlan;
              error?: string;
              rateLimited?: boolean;
            } | null;
            if (data?.engines) setEngines(data.engines);
            setThinkingSpeaker("");
            if (stopRef.current) break;
            if (!res.ok || !data?.ok || !data.turn) {
              setError(
                data?.error ??
                  "The conversation could not continue just now. Press Continue to try again.",
              );
              saveTranscript(sess, history, "");
              setPhase(history.length > 0 ? "paused" : "idle");
              return;
            }
            history.push(data.turn);
            turnsRef.current = [...history];
            setTurns([...history]);
            if (sess.voiceOn) {
              setSpeakingSpeaker(data.turn.speaker);
              await speakTurn(data.turn, () => stopRef.current);
              setSpeakingSpeaker("");
            } else {
              await new Promise((r) => setTimeout(r, 700));
            }
          }
          if (stopRef.current) break;
          saveTranscript(sess, history, "");
          if (!autoContinue) {
            setPhase("paused");
            setNotice(
              sess.mode === "roast"
                ? `Batch complete — ${history.length} turns so far. Give fire points, Continue the roast, keep going until Stop, or Finish and vote as judge.`
                : sess.mode === "debate"
                  ? `Batch complete — ${history.length} turns so far. Continue the behas, keep going until Stop, or Finish and vote as judge.`
                  : `Batch complete — ${history.length} turns so far. Continue for another batch, keep going until Stop, or Finish.`,
            );
            return;
          }
          setNotice(
            `Batch ${aiConversationBatchNumber(history.length, sess.batchTurns)} complete — ${history.length} turns. Continuing until you press Stop…`,
          );
        }
        // Stopped by the user: transcript stays, judge vote opens.
        saveTranscript(sess, history, "");
        setPhase("finished");
        setNotice(
          aiConversationIsCompetitive(sess.mode) && history.length >= 2
            ? "Stopped. You are the judge — vote below."
            : "Stopped. You can start a new conversation any time.",
        );
      } catch {
        if (stopRef.current) {
          // Stop aborted the fetch — land in finished, judge vote opens.
          saveTranscript(sess, history, "");
          setPhase("finished");
          setNotice(
            aiConversationIsCompetitive(sess.mode) && history.length >= 2
              ? "Stopped. You are the judge — vote below."
              : "Stopped. You can start a new conversation any time.",
          );
        } else {
          setError("Could not reach the server. Press Continue to try again.");
          setPhase(history.length > 0 ? "paused" : "idle");
        }
      } finally {
        setSpeakingSpeaker("");
        setThinkingSpeaker("");
      }
    },
    [saveTranscript],
  );

  const stop = useCallback(() => {
    stopRef.current = true;
    abortRef.current?.abort();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingSpeaker("");
    setThinkingSpeaker("");
    // runBatches sees the stop flag and lands in "finished" (judge
    // vote opens for debate). If speech was the only thing running,
    // its promise resolves on cancel; the safety cap covers the rest.
    if (phase !== "running") {
      setPhase(turnsRef.current.length > 0 ? "finished" : "idle");
      setNotice("Stopped. You can start a new conversation any time.");
    }
  }, [phase]);

  const finish = useCallback(() => {
    const sess = sessionRef.current;
    if (sess) saveTranscript(sess, turnsRef.current, judgeVote);
    setPhase("finished");
    setNotice(
      sess && aiConversationIsCompetitive(sess.mode) && turnsRef.current.length >= 2
        ? "Finished. You are the judge — vote below."
        : "Finished. You can start a new conversation any time.",
    );
  }, [judgeVote, saveTranscript]);

  const start = useCallback(() => {
    const problem = aiConversationTopicProblem(topic, kids);
    if (problem) {
      setError(problem);
      return;
    }
    const sess: Session = {
      mode,
      // Kids mode is soft only — the server enforces this too.
      intensity: kids ? "soft" : intensity,
      topic: topic.trim(),
      zaaraLanguageId,
      partnerLanguageId,
      batchTurns: maxTurns,
      kids,
      voiceOn,
      saveOn,
    };
    sessionRef.current = sess;
    setSession(sess);
    setJudgeVote("");
    turnsRef.current = [];
    setTurns([]);
    void runBatches(sess, false);
  }, [mode, intensity, topic, kids, maxTurns, zaaraLanguageId, partnerLanguageId, voiceOn, saveOn, runBatches]);

  const continueBatches = useCallback(
    (autoContinue: boolean) => {
      const sess = sessionRef.current;
      if (!sess || turnsRef.current.length === 0) return;
      setJudgeVote("");
      void runBatches(sess, autoContinue);
    },
    [runBatches],
  );

  const activeMode = session?.mode ?? mode;
  const activeIntensity: AiConversationIntensity = kids
    ? "soft"
    : (session?.intensity ?? intensity);
  const competitive = aiConversationIsCompetitive(activeMode);
  const fireScore = aiConversationFireScore(turns);
  const transcript = formatAiConversationTranscript(session?.topic ?? (topic.trim() || "—"), turns, {
    mode: activeMode,
    intensity: activeIntensity,
    judgeVote,
    score: fireScore,
  });
  // Judge vote opens after Stop or Finish — however many batches ran.
  const debateFinished = competitive && phase === "finished" && turns.length >= 2;

  /** Real user-awarded fire point per turn — tap again to remove it. */
  const toggleFire = (index: number) => {
    const next = turnsRef.current.map((t, i) =>
      i === index ? { ...t, fire: !t.fire } : t,
    );
    turnsRef.current = next;
    setTurns(next);
    if (sessionRef.current && phase === "finished") {
      saveTranscript(sessionRef.current, next, judgeVote);
    }
  };
  const batchTurns = session?.batchTurns ?? maxTurns;
  const inputsLocked = running || phase === "paused";

  const copyTranscript = async () => {
    try {
      await navigator.clipboard.writeText(transcript);
      setNotice("Transcript copied.");
    } catch {
      setError("Copy did not work on this device.");
    }
  };

  const downloadTranscript = () => {
    const blob = new Blob([transcript], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zaara-ai-conversation.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteSaved = () => {
    try {
      localStorage.removeItem(AI_CONVERSATION_STORAGE_KEY);
    } catch {
      /* already gone */
    }
    setHasSaved(false);
    setNotice("Saved transcript deleted.");
  };

  const selectClass =
    "min-h-[44px] w-full rounded-xl border border-white/15 bg-[#2f2f2f] px-3 text-[16px] text-[#ececec] focus:outline-none focus:ring-2 focus:ring-pink-400/70";

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-6 text-[#ececec]">
      <Link href="/chat" className="inline-flex min-h-[44px] items-center text-sm text-pink-300">
        ← Back to chat
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">AI-to-AI Conversation</h1>
      <p className="mt-2 text-sm leading-6 text-[#bdbdbd]">
        Zaara and {AI_CONVERSATION_PARTNER_NAME} talk to each other, turn by turn,
        in the languages you choose. Pick a topic and press Start — watch the live transcript and listen to both voices.
        Both are Zaara&apos;s own AI characters.
      </p>
      <div className="mt-4 flex gap-2" role="group" aria-label="Mode">
        {(
          [
            { id: "conversation" as const, label: "Conversation" },
            { id: "debate" as const, label: "Debate" },
            { id: "roast" as const, label: "Roast Battle" },
          ]
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={inputsLocked}
            aria-pressed={mode === m.id}
            onClick={() => { setMode(m.id); setIntensity(aiConversationDefaultIntensity(m.id)); setJudgeVote(""); }}
            className={`min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-medium ${
              mode === m.id
                ? "border-pink-400 bg-pink-500/20 text-white"
                : "border-white/15 bg-[#2f2f2f] text-[#d8d8d8]"
            } disabled:opacity-50`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {mode === "debate" && (
        <p className="mt-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
          Debate: Zaara argues FOR the topic, {AI_CONVERSATION_PARTNER_NAME} argues AGAINST — respectful behas,
          point by point. You are the judge and vote at the end.
        </p>
      )}
      {mode === "roast" && (
        <p className="mt-2 rounded-xl border border-orange-400/40 bg-orange-400/10 px-3 py-2 text-sm leading-6 text-orange-100">
          Roast Battle 🔥 Zaara argues FOR, {AI_CONVERSATION_PARTNER_NAME} argues AGAINST — kadak taana,
          point-by-point jawab, har baari par score. Aag hogi, gaali nahi hogi: sharp wit only,
          no profanity, no personal attacks. Tap 🔥 on any turn to award a fire point;
          you are the judge and vote at the end.
        </p>
      )}
      {mode !== "conversation" && (
        <div className="mt-3">
          <span className="text-sm font-medium">Personality</span>
          <div className="mt-1 flex gap-2" role="group" aria-label="Personality">
            {(
              [
                { id: "soft" as const, label: "Soft — warm and gentle" },
                { id: "tez" as const, label: "Tez — sharp, kadak taana" },
              ]
            ).map((it) => (
              <button
                key={it.id}
                type="button"
                disabled={inputsLocked || (kids && it.id === "tez")}
                aria-pressed={activeIntensity === it.id}
                onClick={() => setIntensity(it.id)}
                className={`min-h-[44px] flex-1 rounded-xl border px-3 text-sm font-medium ${
                  activeIntensity === it.id
                    ? "border-orange-400 bg-orange-500/20 text-white"
                    : "border-white/15 bg-[#2f2f2f] text-[#d8d8d8]"
                } disabled:opacity-50`}
              >
                {it.label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs leading-5 text-[#a8a8a8]">
            {kids
              ? "Kids mode: Soft only — kind friendly teasing, never kadak."
              : mode === "roast"
                ? "Roast Battle starts Tez by default. Tez is sharp wit — never gaali, never personal."
                : "Debate starts Soft by default. Switch to Tez for a firmer, sharper behas — still clean words only."}
          </p>
        </div>
      )}
      <p className="mt-2 text-sm leading-6 text-[#bdbdbd]">
        Engines: Zaara runs on {engines?.zaaraLabel ?? "Gemini"} · {AI_CONVERSATION_PARTNER_NAME} runs on{" "}
        {engines?.noorLabel ?? "a different free engine"}.
        {engines?.sameEngine &&
          " Right now both share the same engine — when a free Groq or OpenRouter key is added on the server, Noor will switch to that different engine automatically."}
      </p>
      {kids && (
        <p className="mt-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">
          Kids mode is on — topics and talk stay simple, kind and safe.
        </p>
      )}

      <label className="mt-5 block text-sm font-medium" htmlFor="ai-topic">
        Topic
      </label>
      <input
        id="ai-topic"
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        disabled={inputsLocked}
        maxLength={160}
        placeholder={mode === "roast" ? "Roast topic: chai vs coffee, village vs city, online vs offline class…" : mode === "debate" ? "Debate topic: mobile phones in school, village vs city…" : kids ? "Animals, space, rain, school…" : "Monsoon, friendship, space, village life…"}
        className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#2f2f2f] px-3 text-[16px] text-[#ececec] placeholder:text-[#8a8a8a] focus:outline-none focus:ring-2 focus:ring-pink-400/70 disabled:opacity-50"
      />

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium" htmlFor="zaara-lang">
            Zaara speaks
          </label>
          <select
            id="zaara-lang"
            value={zaaraLanguageId}
            onChange={(e) => setZaaraLanguageId(e.target.value)}
            disabled={inputsLocked}
            className={`mt-1 ${selectClass}`}
          >
            {AI_CONVERSATION_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium" htmlFor="noor-lang">
            {AI_CONVERSATION_PARTNER_NAME} speaks
          </label>
          <select
            id="noor-lang"
            value={partnerLanguageId}
            onChange={(e) => setPartnerLanguageId(e.target.value)}
            disabled={inputsLocked}
            className={`mt-1 ${selectClass}`}
          >
            {AI_CONVERSATION_LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4">
        <span className="text-sm font-medium">
          Turns per batch (maximum {AI_CONVERSATION_MAX_TURNS}) — Continue adds another batch
        </span>
        <div className="mt-1 flex flex-wrap gap-2">
          {TURN_CHOICES.map((n) => (
            <button
              key={n}
              type="button"
              disabled={inputsLocked}
              aria-pressed={maxTurns === n}
              onClick={() => setMaxTurns(n)}
              className={`min-h-[44px] min-w-[52px] rounded-xl border px-3 text-sm ${
                maxTurns === n
                  ? "border-pink-400 bg-pink-500/20 text-white"
                  : "border-white/15 bg-[#2f2f2f] text-[#d8d8d8]"
              } disabled:opacity-50`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm leading-6 text-amber-100">
        Quota, honestly: every turn uses free AI quota. You can Continue batch
        after batch, or keep going until you press Stop — but the server allows{" "}
        {AI_CONVERSATION_RATE_LIMIT_TURNS} turns per 10 minutes on one connection,
        so a very long run may pause and ask you to wait a little.
      </p>
      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={voiceOn}
            onChange={(e) => setVoiceOn(e.target.checked)}
            disabled={inputsLocked}
            className="h-5 w-5 accent-pink-500"
          />
          Voices on
        </label>
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={saveOn}
            onChange={(e) => setSaveOn(e.target.checked)}
            disabled={inputsLocked}
            className="h-5 w-5 accent-pink-500"
          />
          Save transcript on this device
        </label>
      </div>

      <div className="mt-3 flex gap-3">
        {running ? (
          <button
            type="button"
            onClick={stop}
            className="min-h-[48px] flex-1 rounded-2xl bg-red-600 px-4 font-medium text-white transition hover:bg-red-500 focus:outline-none focus:ring-2 focus:ring-red-300"
          >
            Stop
          </button>
        ) : phase === "paused" ? (
          <>
            <button
              type="button"
              onClick={() => continueBatches(false)}
              className="min-h-[48px] flex-1 rounded-2xl bg-pink-600 px-4 font-medium text-white transition hover:bg-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-300"
            >
              Continue +{batchTurns} turns
            </button>
            <button
              type="button"
              onClick={finish}
              className="min-h-[48px] rounded-2xl border border-white/20 bg-[#2f2f2f] px-4 font-medium text-white focus:outline-none focus:ring-2 focus:ring-pink-300"
            >
              Finish
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={start}
            className="min-h-[48px] flex-1 rounded-2xl bg-pink-600 px-4 font-medium text-white transition hover:bg-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-300"
          >
            {phase === "finished"
              ? mode === "roast"
                ? "Start new Roast Battle"
                : mode === "debate"
                  ? "Start new debate"
                  : "Start new conversation"
              : mode === "roast"
                ? "Start Roast Battle"
                : mode === "debate"
                  ? "Start debate"
                  : "Start conversation"}
          </button>
        )}
      </div>
      {phase === "paused" && (
        <button
          type="button"
          onClick={() => continueBatches(true)}
          className="mt-3 min-h-[48px] w-full rounded-2xl border border-pink-400/50 bg-pink-500/15 px-4 font-medium text-white transition hover:bg-pink-500/25 focus:outline-none focus:ring-2 focus:ring-pink-300"
        >
          Keep going until I press Stop
        </button>
      )}

      <section
        aria-label="Live speakers"
        className="mt-5 grid grid-cols-2 gap-3 rounded-3xl border border-white/10 bg-white/5 p-4"
      >
        {(
          [
            { id: "zaara" as const, name: "Zaara", languageId: session?.zaaraLanguageId ?? zaaraLanguageId, initial: "Z" },
            { id: "noor" as const, name: AI_CONVERSATION_PARTNER_NAME, languageId: session?.partnerLanguageId ?? partnerLanguageId, initial: "N" },
          ]
        ).map((person) => {
          const speaking = speakingSpeaker === person.id;
          const thinking = thinkingSpeaker === person.id;
          const active = speaking || thinking;
          return (
            <div key={person.id} className="flex flex-col items-center text-center">
              <div
                aria-hidden
                className={`flex h-20 w-20 items-center justify-center rounded-full text-3xl font-bold text-white transition-all duration-300 ${
                  person.id === "zaara"
                    ? "bg-gradient-to-br from-pink-400 to-fuchsia-700"
                    : "bg-gradient-to-br from-sky-400 to-blue-700"
                } ${
                  speaking
                    ? person.id === "zaara"
                      ? "scale-110 shadow-[0_0_42px_rgba(244,114,182,0.95)] ring-4 ring-pink-300 motion-safe:animate-pulse"
                      : "scale-110 shadow-[0_0_42px_rgba(56,189,248,0.95)] ring-4 ring-sky-300 motion-safe:animate-pulse"
                    : thinking
                      ? "scale-105 shadow-[0_0_24px_rgba(255,255,255,0.45)] ring-2 ring-white/60"
                      : "opacity-70"
                }`}
              >
                {person.initial}
              </div>
              <p className="mt-2 font-semibold">{person.name}</p>
              {competitive && (
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-200">
                  {person.id === "zaara" ? "For" : "Against"}
                  {" · 🔥 "}
                  {person.id === "zaara" ? fireScore.zaara : fireScore.noor}
                </p>
              )}
              <p className="text-xs text-[#bdbdbd]">
                {aiConversationLanguage(person.languageId).label}
              </p>
              <p className="text-xs text-[#8a8a8a]">
                Engine: {person.id === "zaara" ? (engines?.zaaraLabel ?? "Gemini") : (engines?.noorLabel ?? "—")}
              </p>
              <p className="mt-1 min-h-[20px] text-xs font-medium text-pink-200" aria-live="polite">
                {speaking ? "Speaking now" : thinking ? "Thinking…" : active ? "" : running ? "Listening" : "Ready"}
              </p>
            </div>
          );
        })}
      </section>
      {competitive && (
        <section
          aria-label="Scoreboard"
          className="mt-3 flex items-center justify-center gap-3 rounded-2xl border border-orange-400/30 bg-orange-400/10 px-4 py-3 text-center"
        >
          <span className="font-semibold">Scoreboard</span>
          <span aria-live="polite">
            Zaara 🔥 {fireScore.zaara} · {AI_CONVERSATION_PARTNER_NAME} 🔥 {fireScore.noor}
          </span>
          <span className="text-xs text-[#bdbdbd]">
            {activeMode === "roast" ? "Roast Battle" : "Debate"} ·{" "}
            {activeIntensity === "tez" ? "Tez" : "Soft"}
          </span>
        </section>
      )}
      {running && (
        <p className="mt-3 text-center text-sm text-[#bdbdbd]" aria-live="polite">
          Live · Turn {turns.length + (thinkingSpeaker ? 1 : 0)} total · Batch{" "}
          {aiConversationBatchNumber(turns.length + 1, batchTurns)} · Watch and listen
        </p>
      )}
      {error && (
        <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-200" role="alert">
          {error}
        </p>
      )}
      {notice && !error && (
        <p className="mt-3 text-sm text-[#bdbdbd]" aria-live="polite">
          {notice}
        </p>
      )}

      <section aria-label="Conversation" className="mt-5 space-y-3">
        {turns.map((turn, i) => (
          <article
            key={i}
            ref={i === turns.length - 1 ? latestTurnRef : undefined}
            aria-current={speakingSpeaker === turn.speaker && i === turns.length - 1 ? "true" : undefined}
            className={`max-w-[88%] rounded-2xl px-4 py-3 transition-shadow ${
              speakingSpeaker === turn.speaker && i === turns.length - 1
                ? turn.speaker === "zaara"
                  ? "shadow-[0_0_28px_rgba(244,114,182,0.55)] ring-2 ring-pink-300"
                  : "shadow-[0_0_28px_rgba(56,189,248,0.55)] ring-2 ring-sky-300"
                : ""
            } ${
              turn.speaker === "zaara"
                ? "mr-auto border border-pink-400/25 bg-pink-500/10"
                : "ml-auto border border-sky-400/25 bg-sky-500/10"
            }`}
          >
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#d8d8d8]">
              <span
                aria-hidden
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white ${
                  turn.speaker === "zaara" ? "bg-pink-600" : "bg-sky-600"
                }`}
              >
                {turn.speaker === "zaara" ? "Z" : "N"}
              </span>
              {turn.name} · {aiConversationLanguage(turn.languageId).label}
              {turn.engineLabel ? ` · ${turn.engineLabel}` : ""}
              {speakingSpeaker === turn.speaker && i === turns.length - 1 && (
                <span className="normal-case text-pink-200">Speaking now</span>
              )}
            </p>
            <p className="mt-1 leading-7">{turn.text}</p>
            {competitive && (
              <button
                type="button"
                aria-pressed={Boolean(turn.fire)}
                aria-label={turn.fire ? `Remove fire point from ${turn.name}` : `Give fire point to ${turn.name}`}
                onClick={() => toggleFire(i)}
                className={`mt-2 inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-xl border px-3 text-sm font-medium ${
                  turn.fire
                    ? "border-orange-300 bg-orange-500/30 text-white"
                    : "border-white/15 bg-black/20 text-[#d8d8d8]"
                }`}
              >
                🔥 {turn.fire ? "Fire point given" : "Give fire point"}
              </button>
            )}
          </article>
        ))}
        {turns.length === 0 && !running && (
          <p className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-[#a8a8a8]">
            Example: topic “baarish”, Zaara in Chinese, {AI_CONVERSATION_PARTNER_NAME} in
            Hindi — they will talk turn by turn, batch after batch if you press Continue.
          </p>
        )}
      </section>

      {debateFinished && (
        <section aria-label="Judge vote" className="mt-5 rounded-3xl border border-amber-400/30 bg-amber-400/10 p-4">
          <h2 className="font-semibold">You are the judge — who won?</h2>
          <p className="mt-1 text-sm text-amber-100">
            Fire score: Zaara 🔥 {fireScore.zaara} · {AI_CONVERSATION_PARTNER_NAME} 🔥 {fireScore.noor}
            {" · "}{activeIntensity === "tez" ? "Tez" : "Soft"} {activeMode === "roast" ? "Roast Battle" : "debate"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                { id: "zaara" as const, label: "Zaara wins" },
                { id: "noor" as const, label: `${AI_CONVERSATION_PARTNER_NAME} wins` },
                { id: "draw" as const, label: "Draw" },
              ]
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={judgeVote === v.id}
                onClick={() => {
                  setJudgeVote(v.id);
                  if (sessionRef.current) saveTranscript(sessionRef.current, turnsRef.current, v.id);
                }}
                className={`min-h-[44px] rounded-xl border px-4 text-sm font-medium ${
                  judgeVote === v.id
                    ? "border-amber-300 bg-amber-400/25 text-white"
                    : "border-white/15 bg-[#2f2f2f] text-[#d8d8d8]"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          {judgeVote && (
            <p className="mt-3 text-sm text-amber-100" aria-live="polite">
              {judgeVote === "draw"
                ? "Judge decision: Draw — both sides argued well."
                : `Judge decision: ${judgeVote === "zaara" ? "Zaara" : AI_CONVERSATION_PARTNER_NAME} wins. Respect to both.`}
            </p>
          )}
        </section>
      )}
      {turns.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copyTranscript()}
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#2f2f2f] px-4 text-sm"
          >
            Copy transcript
          </button>
          <button
            type="button"
            onClick={downloadTranscript}
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#2f2f2f] px-4 text-sm"
          >
            Download transcript
          </button>
        </div>
      )}
      {hasSaved && (
        <button
          type="button"
          onClick={deleteSaved}
          className="mt-3 min-h-[44px] rounded-xl border border-red-400/30 px-4 text-sm text-red-200"
        >
          Delete saved transcript
        </button>
      )}
      <p className="mt-6 text-xs leading-5 text-[#8a8a8a]">
        One batch stops after the turns you chose; Continue starts another
        batch and Stop ends it any time. Nothing is saved unless you turn saving on.
      </p>
    </main>
  );
}
