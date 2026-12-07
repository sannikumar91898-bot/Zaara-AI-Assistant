"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AvatarBox from "@/components/AvatarBox";
import Message from "@/components/Message";
import MicButton from "@/components/MicButton";
import Loading from "@/components/Loading";
import { makeAssistantMessage, makeUserMessage, sendChat, sessionTitle } from "@/lib/chat";
import { startSession, upsertSession } from "@/lib/db/chat";
import { loadActiveSession, loadProfile, saveActiveSessionId } from "@/lib/memory";
import { checkSafetyDetail, emergencyReply, medicalReply, selfHarmReply, supportReply } from "@/lib/safety";
import { speak, stopSpeaking } from "@/lib/voice";
import { stateFromConversation } from "@/lib/avatar/voice-sync";
import { useLanguage } from "@/lib/i18n";
import { ZAARA_GREETING } from "@/lib/persona";
import type { ChatMessage, ChatSession, UserProfile } from "@/lib/types";

const EXAMPLE_KEYS = ["chat.example1", "chat.example2", "chat.example3"] as const;

type NoticeKind = "sendFailed" | "stopped" | null;

/**
 * The heart of Zaara — chat, avatar, voice and memory in one screen.
 * Messages are saved on this device as the conversation grows.
 */
export default function ChatBox() {
  const { locale, t } = useLanguage();
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<ChatSession | null>(null);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState<NoticeKind>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // The in-flight reply: Stop cancels the request for real (not just
  // hides its result) and stops any voice that is already speaking.
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setMounted(true);
    setProfile(loadProfile());
    // Resume the session the user was last in — not just the most
    // recently updated one. loadActiveSession() already falls back
    // to the newest session when no active id was saved.
    const active = loadActiveSession() ?? startSession();
    setSession(active);
    saveActiveSessionId(active.id);
    return () => {
      abortRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session?.messages.length, thinking]);

  // Grow the input box with the text, up to a calm maximum height.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const persist = useCallback((next: ChatSession) => {
    setSession(next);
    upsertSession(next);
    saveActiveSessionId(next.id);
  }, []);

  const speakReply = useCallback(
    (text: string) => {
      const current = loadProfile();
      if (!current.voiceEnabled) return;
      setSpeaking(true);
      speak(text, locale, current.voiceRate, () => setSpeaking(false));
    },
    [locale],
  );

  /** Fetch Zaara's reply for the given messages and append it. */
  const fetchReply = useCallback(
    async (baseMessages: ChatMessage[]) => {
      if (!session) return;
      // A new reply cancels any older in-flight one.
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setThinking(true);
      setNotice(null);
      try {
        const result = await sendChat({
          messages: baseMessages,
          locale,
          name: profile?.name || undefined,
          signal: controller.signal,
        });
        const assistantMessage = makeAssistantMessage(result.reply);
        const nextMessages = [...baseMessages, assistantMessage];
        persist({
          ...session,
          messages: nextMessages,
          title: sessionTitle(nextMessages),
        });
        if (!result.offline) speakReply(result.reply);
      } catch (error) {
        // Stopped by the user — that is not a failure, so no error notice.
        if ((error as { name?: string } | null)?.name !== "AbortError") {
          setNotice("sendFailed");
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setThinking(false);
      }
    },
    [locale, persist, profile?.name, session, speakReply],
  );

  const send = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || thinking || !session) return;
      setInput("");
      setNotice(null);
      stopSpeaking();
      setSpeaking(false);

      const userMessage = makeUserMessage(text);
      const withUser: ChatSession = {
        ...session,
        messages: [...session.messages, userMessage],
        title: sessionTitle([...session.messages, userMessage]),
      };
      persist(withUser);

      // Sensitive topics are answered locally, with care — never sent on.
      // Emergency first (112 / hospital), then self-harm (14416),
      // then other medical questions, then everyday distress.
      const check = checkSafetyDetail(text);
      if (check.flag === "self-harm") {
        persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(selfHarmReply(locale))] });
        return;
      }
      if (check.urgent) {
        persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(emergencyReply(locale))] });
        return;
      }
      if (check.flag === "medical") {
        persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(medicalReply(locale))] });
        return;
      }
      if (check.needsSupport) {
        persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(supportReply(locale))] });
        return;
      }

      await fetchReply(withUser.messages);
    },
    [fetchReply, locale, persist, session, thinking],
  );

  /** Ask again for the last user message, replacing the last reply. */
  const regenerate = useCallback(() => {
    if (!session || thinking) return;
    let lastUserIndex = -1;
    for (let i = session.messages.length - 1; i >= 0; i--) {
      if (session.messages[i]?.role === "user") {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex < 0) return;
    abortRef.current?.abort();
    stopSpeaking();
    setSpeaking(false);
    const base = session.messages.slice(0, lastUserIndex + 1);
    persist({ ...session, messages: base, title: sessionTitle(base) });
    void fetchReply(base);
  }, [fetchReply, persist, session, thinking]);

  const stopGenerating = useCallback(() => {
    // Cancel the request for real, stop any voice already speaking,
    // and clear the thinking indicator — Stop means stop, everywhere.
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeaking();
    setSpeaking(false);
    setThinking(false);
    setNotice("stopped");
  }, []);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeaking();
    setSpeaking(false);
    setNotice(null);
    const fresh = startSession();
    persist(fresh);
  }, [persist]);

  const clearChat = useCallback(() => {
    if (!session) return;
    stopSpeaking();
    setSpeaking(false);
    setNotice(null);
    persist({ ...session, messages: [], title: "Chat" });
  }, [persist, session]);

  if (!mounted || !session || !profile) return <Loading />;

  const avatarState = stateFromConversation({ listening, thinking, speaking });
  const greeting = ZAARA_GREETING[locale];
  const lastMessage = session.messages[session.messages.length - 1];
  const canRegenerate = !thinking && lastMessage?.role === "assistant";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex flex-col items-center gap-2 rounded-3xl border border-zaara-200 bg-white px-4 py-5 shadow-soft">
        <AvatarBox state={avatarState} motionEnabled={profile.avatarMotion} size={160} />
        <p className="text-center text-sm text-zaara-700">
          {profile.name ? `${t("common.hello")}, ${profile.name}!` : greeting}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-zaara-900 sm:text-2xl">{t("chat.title")}</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={newChat}
            aria-label={t("chat.newChat")}
            className="rounded-full border border-zaara-200 bg-white px-3 py-1.5 text-sm font-medium text-zaara-700 transition hover:bg-zaara-50"
          >
            {t("chat.newChat")}
          </button>
          <button
            type="button"
            onClick={clearChat}
            disabled={session.messages.length === 0}
            aria-label={t("chat.clear")}
            className="rounded-full border border-zaara-200 bg-white px-3 py-1.5 text-sm font-medium text-zaara-700 transition hover:bg-zaara-50 disabled:opacity-50"
          >
            {t("chat.clear")}
          </button>
        </div>
      </div>

      <div
        role="log"
        aria-live="polite"
        aria-label={t("chat.title")}
        className="chat-scroll flex min-h-[320px] max-h-[52vh] flex-col gap-3 overflow-y-auto rounded-3xl border border-zaara-200 bg-zaara-50/60 p-4"
      >
        {session.messages.length === 0 ? (
          <div className="m-auto w-full max-w-md text-center">
            <p className="text-lg font-semibold text-zaara-800">{t("chat.emptyTitle")}</p>
            <p className="mt-2 text-sm leading-relaxed text-zaara-700">{t("chat.emptyText")}</p>
            <p className="mt-5 text-sm font-medium text-zaara-800">{t("chat.exampleTitle")}</p>
            <div className="mt-2 flex flex-col gap-2">
              {EXAMPLE_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => void send(t(key))}
                  className="rounded-2xl border border-zaara-200 bg-white px-4 py-2.5 text-left text-sm text-zaara-700 shadow-soft transition hover:border-zaara-300 hover:bg-zaara-50"
                >
                  {t(key)}
                </button>
              ))}
            </div>
            <p className="mt-4 text-xs text-zaara-700/60">{t("chat.saveNameHint")}</p>
          </div>
        ) : (
          session.messages.map((message: ChatMessage) => (
            <Message key={message.id} message={message} />
          ))
        )}
        {thinking && (
          <div className="flex justify-start" role="status">
            <div className="flex items-center gap-1.5 rounded-3xl rounded-bl-md border border-zaara-200 bg-white px-4 py-3.5 shadow-soft animate-fade-up">
              <span className="sr-only">{t("chat.thinking")}</span>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  aria-hidden
                  className="typing-dot h-2 w-2 rounded-full bg-zaara-500"
                  style={{ animationDelay: `${i * 0.2}s` }}
                />
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {canRegenerate && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={regenerate}
            aria-label={t("chat.regenerate")}
            className="rounded-full border border-zaara-200 bg-white px-3 py-1.5 text-sm font-medium text-zaara-700 transition hover:bg-zaara-50"
          >
            ↻ {t("chat.regenerate")}
          </button>
        </div>
      )}

      {notice && (
        <div
          role={notice === "sendFailed" ? "alert" : "status"}
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blush-300 bg-blush-100 px-4 py-3 text-sm text-zaara-800"
        >
          <p>{notice === "sendFailed" ? t("chat.sendFailed") : t("chat.stopped")}</p>
          {notice === "sendFailed" && (
            <button
              type="button"
              onClick={regenerate}
              className="shrink-0 rounded-full bg-zaara-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-zaara-700"
            >
              {t("common.tryAgain")}
            </button>
          )}
        </div>
      )}

      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <label htmlFor="chat-input" className="sr-only">
          {t("chat.placeholder")}
        </label>
        <textarea
          id="chat-input"
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
          placeholder={t("chat.placeholder")}
          rows={1}
          disabled={thinking}
          aria-label={t("chat.placeholder")}
          className="max-h-[160px] min-h-[44px] flex-1 resize-none rounded-3xl border border-zaara-200 bg-white px-4 py-3 text-[15px] outline-none placeholder:text-zaara-700/50 focus:border-zaara-400 focus:ring-2 focus:ring-zaara-100 disabled:opacity-60"
        />
        <MicButton
          locale={locale}
          disabled={thinking}
          onListeningChange={setListening}
          onTranscript={(text) => void send(text)}
        />
        {thinking ? (
          <button
            type="button"
            onClick={stopGenerating}
            aria-label={t("chat.stopGenerating")}
            className="h-11 shrink-0 rounded-full bg-blush-500 px-5 text-sm font-semibold text-white shadow-soft transition hover:bg-blush-400"
          >
            ■ {t("chat.stopGenerating")}
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label={t("chat.send")}
            className="h-11 shrink-0 rounded-full bg-zaara-600 px-5 text-sm font-semibold text-white shadow-soft transition hover:bg-zaara-700 disabled:opacity-50"
          >
            {t("chat.send")}
          </button>
        )}
      </form>
      <p className="text-center text-xs text-zaara-700/60">{t("chat.subtitle")}</p>
    </div>
  );
}
