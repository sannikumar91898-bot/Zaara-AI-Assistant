"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getDictionary, Language } from "@/lib/i18n";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

function ChatContent() {
  const searchParams = useSearchParams();
  const initialLang: Language = searchParams.get("lang") === "en" ? "en" : "hi";

  const [lang, setLang] = useState<Language>(initialLang);
  const t = getDictionary(lang);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const toggleLanguage = () => {
    setLang((prev) => (prev === "hi" ? "en" : "hi"));
  };

  const handleClearChat = () => {
    if (isLoading) return;
    setMessages([]);
    setInput("");
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = {
      id: `${Date.now()}-user`,
      role: "user",
      content: trimmed,
    };

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setIsLoading(true);

    try {
      const apiPayload = updatedMessages.map(({ role, content }) => ({
        role,
        content,
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiPayload,
          language: lang,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.reply) {
        throw new Error(data.error || "API Error");
      }

      const assistantMsg: Message = {
        id: `${Date.now()}-assistant`,
        role: "assistant",
        content: data.reply,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      const errorMsg: Message = {
        id: `${Date.now()}-error`,
        role: "assistant",
        content: t.chat.errorMessage,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 px-4 py-3 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 transition"
            >
              &larr; {t.nav.home}
            </Link>
            <span className="text-slate-300">|</span>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
                Z
              </div>
              <div>
                <h1 className="font-bold text-base text-slate-900 leading-none">
                  {t.chat.headerTitle}
                </h1>
                <p className="text-xs text-emerald-600 font-medium mt-1">
                  {t.chat.statusOnline}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                disabled={isLoading}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition cursor-pointer"
              >
                {t.chat.clearChat}
              </button>
            )}
            <button
              type="button"
              onClick={toggleLanguage}
              className="px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-full border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              {t.nav.switchLanguage}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-5 overflow-y-auto">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-1.5">
          <p className="font-bold text-base text-indigo-600">
            {t.chat.welcomeTitle}
          </p>
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
            {t.chat.welcomeMessage}
          </p>
        </div>

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`rounded-2xl px-4 py-3 max-w-[85%] whitespace-pre-wrap text-sm sm:text-base leading-relaxed shadow-sm ${
                msg.role === "user"
                  ? "bg-indigo-600 text-white rounded-tr-none"
                  : "bg-white border border-slate-200 text-slate-800 rounded-tl-none"
              }`}
            >
              {msg.content}
            </div>

            {msg.role === "assistant" && (
              <button
                type="button"
                onClick={() => handleCopy(msg.id, msg.content)}
                className="mt-1.5 ml-1 text-xs font-medium text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                {copiedId === msg.id ? t.chat.copiedButton : t.chat.copyButton}
              </button>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 text-slate-500 text-sm rounded-2xl rounded-tl-none px-4 py-3 shadow-sm animate-pulse">
              {t.chat.thinking}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      <footer className="bg-white border-t border-slate-200 p-3 sm:p-4 sticky bottom-0">
        <form
          onSubmit={handleSend}
          className="max-w-3xl mx-auto flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.chat.inputPlaceholder}
            disabled={isLoading}
            aria-label={t.chat.inputPlaceholder}
            className="flex-1 rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:opacity-50 transition"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="px-6 py-3 rounded-xl bg-indigo-600 text-white text-sm sm:text-base font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {t.chat.sendButton}
          </button>
        </form>
      </footer>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <ChatContent />
    </Suspense>
  );
}
