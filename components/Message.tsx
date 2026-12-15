"use client";

import Image from "next/image";
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLanguage } from "@/lib/i18n";
import VoiceButton from "@/components/VoiceButton";
import type { ChatMessage } from "@/lib/types";
import { withShareFooter } from "@/lib/config";
import { parseInline, parseMarkdownBlocks } from "@/lib/markdown-clean";

/** Copy text, with a textarea fallback for older browsers. Shared with ChatBox (share chat). */
export async function copyText(text: string): Promise<boolean> {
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

async function shareText(text: string): Promise<boolean> {
  // Real share sheet where the browser has one; clipboard otherwise.
  try {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      await navigator.share({ text });
      return true;
    }
  } catch {
    // Share sheet dismissed or failed — fall through to copying.
  }
  return copyText(text);
}

/** Like/dislike per reply, saved on this device only. */
const FEEDBACK_KEY = "zaara.feedback.v1";
type Feedback = "up" | "down" | null;

function loadFeedback(id: string): Feedback {
  if (typeof window === "undefined") return null;
  try {
    const all = JSON.parse(window.localStorage.getItem(FEEDBACK_KEY) ?? "{}") as Record<string, string>;
    return all[id] === "up" || all[id] === "down" ? (all[id] as Feedback) : null;
  } catch {
    return null;
  }
}

function saveFeedback(id: string, value: Feedback): void {
  if (typeof window === "undefined") return;
  try {
    const all = JSON.parse(window.localStorage.getItem(FEEDBACK_KEY) ?? "{}") as Record<string, string>;
    if (value) all[id] = value;
    else delete all[id];
    window.localStorage.setItem(FEEDBACK_KEY, JSON.stringify(all));
  } catch {
    // Storage unavailable — the toggle still works for this view.
  }
}

/** File size for the attachment chip, e.g. 240 KB / 2.1 MB. */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface MessageProps {
  message: ChatMessage;
  /** True for the last message in the chat — only it can be regenerated. */
  isLast?: boolean;
  onRegenerate?: () => void;
  /** Fetch the rest of a cut-off reply ("Aage likho") — only for a truncated last reply. */
  onContinue?: () => void;
  /** True while this reply is still streaming in — shows a live cursor. */
  streaming?: boolean;
}

/* ------------------------------------------------------------------ */
/* Code blocks in replies: fenced ``` blocks get a header with the     */
/* language + a "Copy code" button, and light syntax highlighting     */
/* (comments / strings / keywords / numbers). No dependency, no       */
/* dangerouslySetInnerHTML — every token is a React text node.        */
/* ------------------------------------------------------------------ */

/** comments | strings | keywords | numbers — in that order, so a keyword inside a string stays a string. */
const TOKEN_RE =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|class|extends|import|from|export|default|new|try|catch|finally|throw|typeof|await|async|def|print|True|False|None)\b|(\b\d+(?:\.\d+)?\b)/g;

function highlightTokens(code: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let key = 0;
  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(code)) !== null) {
    if (match.index > last) nodes.push(code.slice(last, match.index));
    const [full, comment, str, keyword, number] = match;
    const className = comment
      ? "italic text-[#7a7a7a]"
      : str
        ? "text-amber-300"
        : keyword
          ? "text-pink-300"
          : number
            ? "text-sky-300"
            : undefined;
    nodes.push(
      <span key={key++} className={className}>
        {full}
      </span>,
    );
    last = match.index + full.length;
  }
  if (last < code.length) nodes.push(code.slice(last));
  return nodes;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const { locale } = useLanguage();
  const [copiedCode, setCopiedCode] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const onCopyCode = async () => {
    if (!(await copyText(code))) return;
    setCopiedCode(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="my-2 overflow-hidden rounded-2xl border border-white/10 bg-[#171717]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
        <span className="text-xs font-medium text-[#9a9a9a]">{lang || "code"}</span>
        <button
          type="button"
          onClick={() => void onCopyCode()}
          aria-label="Copy code"
          className="flex min-h-[44px] items-center rounded-full px-3 py-1 text-xs font-medium text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
        >
          {copiedCode ? "✓ Copied" : "⧉ Copy code"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-[13px] leading-relaxed">
        <code className="whitespace-pre font-mono">{highlightTokens(code)}</code>
      </pre>
    </div>
  );
}

/** Inline tokens (bold/italic/code/link) — Galti-Free 2026-12-15:
 *  raw ** # | markers never reach the screen; see lib/markdown-clean. */
function renderInline(text: string): ReactNode[] {
  return parseInline(text).map((tok, i) => {
    switch (tok.kind) {
      case "bold":
        return <strong key={i} className="font-semibold text-white">{tok.text}</strong>;
      case "italic":
        return <em key={i}>{tok.text}</em>;
      case "bold-italic":
        return (
          <strong key={i} className="font-semibold text-white">
            <em>{tok.text}</em>
          </strong>
        );
      case "strike":
        return <s key={i}>{tok.text}</s>;
      case "code":
        return (
          <code key={i} className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[13px] text-[#ececec]">
            {tok.text}
          </code>
        );
      case "link":
        return (
          <a key={i} href={tok.href} target="_blank" rel="noreferrer" className="text-pink-300 underline">
            {tok.text}
          </a>
        );
      default:
        return <span key={i}>{tok.text}</span>;
    }
  });
}

/**
 * Render a reply with clean formatting: headings, bold/italic,
 * lists, real tables, quotes and code blocks. Plain prose stays a
 * pre-wrapped paragraph exactly as before.
 */
function renderMessageText(text: string): ReactNode[] {
  return parseMarkdownBlocks(text).map((block, i) => {
    switch (block.kind) {
      case "code":
        return <CodeBlock key={i} lang={block.lang} code={block.code} />;
      case "heading": {
        const cls =
          block.level <= 2
            ? "mt-3 text-[17px] font-semibold text-white first:mt-0"
            : "mt-2.5 text-[15px] font-semibold text-white first:mt-0";
        return (
          <p key={i} className={cls}>
            {renderInline(block.text)}
          </p>
        );
      }
      case "list": {
        const Tag = block.ordered ? "ol" : "ul";
        return (
          <Tag
            key={i}
            className={`my-1.5 space-y-1 pl-5 ${block.ordered ? "list-decimal" : "list-disc"}`}
          >
            {block.items.map((item, j) => (
              <li key={j}>{renderInline(item)}</li>
            ))}
          </Tag>
        );
      }
      case "table":
        return (
          <div key={i} className="my-2 overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="bg-white/5">
                  {block.headers.map((h, j) => (
                    <th key={j} className="border-b border-white/10 px-3 py-2 font-semibold text-white">
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, r) => (
                  <tr key={r} className="odd:bg-white/[0.02]">
                    {row.map((cell, c) => (
                      <td key={c} className="border-b border-white/5 px-3 py-2 align-top">
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case "quote":
        return (
          <blockquote key={i} className="my-2 border-l-2 border-pink-400/60 pl-3 text-[#d8d8d8]">
            {renderInline(block.text)}
          </blockquote>
        );
      case "rule":
        return <hr key={i} className="my-3 border-white/10" />;
      default:
        return (
          <p key={i} className="whitespace-pre-wrap">
            {renderInline(block.text)}
          </p>
        );
    }
  });
}

function Message({ message, isLast = false, onRegenerate, onContinue, streaming = false }: MessageProps) {
  const { locale, t } = useLanguage();
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(() => loadFeedback(message.id));
  const [moreOpen, setMoreOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // PERF 2026-12-12: parse/highlight once per text, not per parent render.
  const renderedText = useMemo(() => renderMessageText(message.text), [message.text]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const flashCopied = () => {
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const onCopy = async () => {
    if (await copyText(message.text)) flashCopied();
  };

  const onShare = async () => {
    // Shared text carries the pehchan line + creator credit + app URL.
    // Plain Copy stays exact — only Share gets the footer.
    if (await shareText(withShareFooter(message.text))) flashCopied();
  };

  const toggleFeedback = (next: Exclude<Feedback, null>) => {
    const value: Feedback = feedback === next ? null : next;
    setFeedback(value);
    saveFeedback(message.id, value);
  };

  // ChatGPT app look: your messages are right-aligned dark-gray pills,
  // text only — nothing else inside the bubble. An uploaded photo or file
  // sits above the text, right-aligned like the bubble.
  if (isUser) {
    return (
      <div className="flex animate-fade-up scroll-mt-[120px] flex-col items-end gap-2">
        {message.image && (
          <img
            src={message.image}
            alt=""
            className="max-w-[85%] rounded-2xl sm:max-w-[60%]"
          />
        )}
        {message.fileName && (
          <div className="flex max-w-[85%] items-center gap-2 rounded-2xl bg-[#2f2f2f] px-4 py-3 text-sm text-[#ececec]">
            <span aria-hidden>📄</span>
            <span className="min-w-0 truncate">{message.fileName}</span>
            {typeof message.fileSize === "number" && (
              <span className="shrink-0 text-[#b4b4b4]">{formatFileSize(message.fileSize)}</span>
            )}
          </div>
        )}
        {message.text && (
          <div className="max-w-[85%] rounded-3xl rounded-br-lg bg-[#4a2b3d] px-4 py-3 text-white ring-1 ring-pink-300/20 sm:max-w-[75%]">
            <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">{message.text}</p>
          </div>
        )}
      </div>
    );
  }

  // Zaara's replies are plain text with her face beside them, like the
  // ChatGPT app: small round avatar on the left, action row below —
  // read aloud, copy, regenerate, more. Like/dislike/share live in the
  // more menu, so nothing is lost, only tidied.
  const actionBtn =
    "flex h-11 w-11 items-center justify-center rounded-full text-lg text-[#b4b4b4] transition hover:bg-white/10 hover:text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70";
  const actionBtnActive = "bg-white/10 text-[#ececec]";

  return (
    <div className="flex animate-fade-up scroll-mt-[120px] gap-3 py-1">
      <Image
        src="/avatar/zaara-face.webp"
        alt=""
        width={36}
        height={36}
        sizes="36px"
        className="mt-0.5 h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-pink-400/70"
      />
      <div className="min-w-0 flex-1">
        <div className="text-[15px] leading-relaxed text-[#ececec]">
          {renderedText}
          {streaming && (
            <span aria-hidden className="ml-0.5 inline-block h-4 w-[2px] animate-pulse bg-pink-400 align-middle" />
          )}
        </div>
        {message.image && (
          <div className="mt-2">
            <img
              src={message.image}
              alt="Image made by Zaara"
              className="max-w-full rounded-2xl sm:max-w-[420px]"
            />
            <a
              href={message.image}
              download="zaara-image.png"
              className="mt-1 inline-flex min-h-[44px] items-center px-2 text-xs text-[#9a9a9a] underline hover:text-[#ececec]"
            >
              Download
            </a>
          </div>
        )}
        {message.video && (
          <div className="mt-2">
            <video
              src={message.video}
              controls
              playsInline
              preload="metadata"
              className="max-w-full rounded-2xl sm:max-w-[420px]"
            />
            <a
              href={message.video}
              download="zaara-video.mp4"
              className="mt-1 inline-flex min-h-[44px] items-center px-2 text-xs text-[#9a9a9a] underline hover:text-[#ececec]"
            >
              Download
            </a>
          </div>
        )}
        {/* Cut-off reply (token limit): never pretend it finished —
            offer "Aage likho" so the user can fetch the rest. */}
        {message.truncated && isLast && onContinue && (
          <button
            type="button"
            onClick={onContinue}
            className="mt-2 flex min-h-[44px] items-center gap-1.5 rounded-full bg-blush-500 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-blush-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            <span aria-hidden>▶</span>
            Continue — this reply was cut off
          </button>
        )}
        <div className="mt-2 flex items-center gap-1">
          <VoiceButton text={message.text} locale={locale} dark iconOnly />
          <button
            type="button"
            onClick={() => void onCopy()}
            aria-label={copied ? t("chat.copied") : t("chat.copy")}
            title={copied ? t("chat.copied") : t("chat.copy")}
            className={actionBtn}
          >
            <span aria-hidden>{copied ? "✓" : "⧉"}</span>
          </button>
          {isLast && onRegenerate && (
            <button
              type="button"
              onClick={onRegenerate}
              aria-label={t("chat.regenerate")}
              title={t("chat.regenerate")}
              className={actionBtn}
            >
              <span aria-hidden>↻</span>
            </button>
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-label={t("chat.menu")}
              aria-expanded={moreOpen}
              className={actionBtn}
            >
              <span aria-hidden>⋮</span>
            </button>
            {moreOpen && (
              <>
                <button
                  type="button"
                  aria-hidden
                  tabIndex={-1}
                  onClick={() => setMoreOpen(false)}
                  className="fixed inset-0 z-30 cursor-default"
                />
                <div className="absolute bottom-10 left-0 z-40 w-48 rounded-2xl border border-white/10 bg-[#2f2f2f] p-1.5 shadow-lift">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      toggleFeedback("up");
                    }}
                    aria-pressed={feedback === "up"}
                    className={`flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[#ececec] transition hover:bg-white/10 ${feedback === "up" ? actionBtnActive : ""}`}
                  >
                    <span aria-hidden>👍</span> {t("chat.like")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      toggleFeedback("down");
                    }}
                    aria-pressed={feedback === "down"}
                    className={`flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[#ececec] transition hover:bg-white/10 ${feedback === "down" ? actionBtnActive : ""}`}
                  >
                    <span aria-hidden>👎</span> {t("chat.dislike")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      void onShare();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[#ececec] transition hover:bg-white/10"
                  >
                    <span aria-hidden>⤴</span> {t("chat.share")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      void onCopy();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[#ececec] transition hover:bg-white/10"
                  >
                    <span aria-hidden>⧉</span> {t("chat.copy")}
                  </button>
                </div>
              </>
            )}
          </div>
          {copied && <span className="ml-1 text-xs text-[#b4b4b4]">{t("chat.copied")}</span>}
        </div>
      </div>
    </div>
  );
}

// PERF 2026-12-12: typing/streaming re-renders ChatBox often; a message
// row whose props are unchanged must not re-render (INP evidence:
// dozens of 50-120ms row renders per interaction).
export default memo(Message);
