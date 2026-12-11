"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/lib/i18n";
import { extractYouTubeId, type PagePreview } from "@/lib/browse";

export const dynamic = "force-dynamic";

/**
 * Zaara Browser — Muse-style: a small preview card first, tap to
 * expand, full-screen overlay like a real browser.
 *
 * A website can NEVER control the user's own browser tabs (that is a
 * browser security boundary — Muse's cloud browser is a different
 * thing, a real browser running on a server). This is the closest a
 * website gets:
 * - Compact preview card first (title, favicon + host, short summary)
 *   with "Preview kholo" and "Full screen me kholo" — the live site
 *   opens in a full-screen overlay (fixed inset-0, ✕ close, ESC).
 * - Address bar + back / forward / reload, copy link, open in the
 *   user's own browser (new tab). Back/forward walk Zaara's own
 *   in-page history stack — never the iframe's history, which a
 *   website cannot read.
 * - Live view: an iframe for sites that allow embedding.
 * - Reader view: for sites that block framing (Instagram, Google,
 *   many news sites), the server-side page reader shows the real
 *   title, description, hero image, headings, text, and links as a
 *   clean readable page — never a fake live tab.
 * - YouTube links play in the in-chat nocookie player, as before,
 *   with allowFullScreen kept on the iframe.
 * The view never claims to be the user's browser and never touches
 * their tabs or history. Chat links open here (tap a preview card).
 */
function BrowserView() {
  const { locale, t } = useLanguage();
  const searchParams = useSearchParams();
  const hi = locale === "hi";
  const [address, setAddress] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [index, setIndex] = useState(-1);
  const [preview, setPreview] = useState<PagePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"live" | "reader">("live");
  /** Compact preview card first; "open" shows the full live/reader view. */
  const [view, setView] = useState<"preview" | "open">("preview");
  /** Full-screen overlay (fixed inset-0) over the live/reader view. */
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const startedRef = useRef(false);

  const currentUrl = index >= 0 ? history[index] : "";

  const normalizeUrl = (rawUrl: string): string | null => {
    let url = rawUrl.trim();
    if (!url) return null;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    try {
      new URL(url);
    } catch {
      return null;
    }
    return url;
  };

  const load = useCallback(async (rawUrl: string) => {
    const url = rawUrl.trim();
    if (!url) return;
    setAddress(url);
    setLoading(true);
    setError("");
    setPreview(null);
    try {
      const res = await fetch(`/api/browse?url=${encodeURIComponent(url)}`);
      const data = (await res.json()) as { ok: boolean; preview?: PagePreview; error?: string };
      if (!data.ok || !data.preview) {
        setError(data.error ?? (hi ? "Ye page khul nahi paya." : "This page could not be opened."));
        setLoading(false);
        return;
      }
      setPreview(data.preview);
      // YouTube always plays in the player; framed sites get the live
      // iframe; framing-blocked sites get the reader view + the reason.
      setMode(data.preview.video ? "live" : data.preview.frameable === false ? "reader" : "live");
      // Every newly loaded page starts as the small preview card —
      // tap "Preview kholo" to expand, like a real browser's card.
      setView("preview");
    } catch {
      setError(hi ? "Server se connect nahi ho paya." : "Could not reach the server.");
    } finally {
      setLoading(false);
    }
  }, [hi]);

  /** New navigation: push onto Zaara's own history stack, then load. */
  const navigate = useCallback(
    (rawUrl: string) => {
      const url = normalizeUrl(rawUrl);
      if (!url) {
        setError(hi ? "Ye valid link nahi lagta." : "That doesn't look like a valid link.");
        return;
      }
      // Same URL again = reload, not a duplicate history entry.
      if (url === currentUrl) {
        void load(url);
        return;
      }
      setHistory((h) => [...h.slice(0, index + 1), url]);
      setIndex((i) => i + 1);
      void load(url);
    },
    [index, currentUrl, load, hi],
  );

  /** Back/forward walk the in-page history stack and load that URL. */
  const goToIndex = useCallback(
    (i: number) => {
      if (i < 0 || i >= history.length) return;
      setIndex(i);
      void load(history[i]);
    },
    [history, load],
  );
  const goBack = () => goToIndex(index - 1);
  const goForward = () => goToIndex(index + 1);

  // First open: ?url=… from a chat preview card, else a start page.
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const q = searchParams.get("url")?.trim();
    if (q) navigate(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Full-screen overlay: ESC closes it, and the page behind it
  // stops scrolling while it is open.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [fullscreen]);

  const videoId = preview?.video?.videoId ?? (currentUrl ? extractYouTubeId(currentUrl) : null);
  const host = (() => {
    try {
      return new URL(currentUrl).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  const favicon = host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64` : undefined;
  const summary = preview?.description ?? preview?.text?.slice(0, 200);
  const cardThumb = preview?.video?.thumbnail ?? preview?.image;

  /** The live / reader / video view. `full` = inside the full-screen overlay. */
  const renderViewer = (full: boolean) => {
    if (!preview) return null;
    if (videoId) {
      return (
        <div className={`flex flex-col gap-3 ${full ? "h-full" : ""}`}>
          <div
            className={`w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-lift ${
              full ? "min-h-0 flex-1" : "aspect-video"
            }`}
          >
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
              title={preview.video?.title ?? preview.title ?? "YouTube video"}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          {!full && (
            <>
              <h1 className="text-lg font-semibold leading-snug">{preview.video?.title ?? preview.title}</h1>
              {preview.video?.author && <p className="text-sm text-[#9a9a9a]">{preview.video.author}</p>}
            </>
          )}
        </div>
      );
    }
    if (mode === "live" && preview.frameable !== false) {
      return (
        <iframe
          src={currentUrl}
          title={preview.title ?? currentUrl}
          className={`w-full rounded-2xl border border-white/10 bg-white ${
            full ? "min-h-0 flex-1" : "h-[75dvh]"
          }`}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      );
    }
    return (
      <article className="rounded-3xl border border-white/10 bg-[#1e1e1e] p-5 shadow-lift sm:p-8">
        {preview.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview.image} alt="" className="mb-5 max-h-72 w-full rounded-2xl object-cover" />
        )}
        <p className="text-xs font-medium uppercase tracking-wide text-[#9a9a9a]">{host}</p>
        <h1 className="mt-1 text-2xl font-bold leading-snug">{preview.title ?? currentUrl}</h1>
        {preview.description && <p className="mt-3 text-[15px] leading-relaxed text-[#b4b4b4]">{preview.description}</p>}
        {preview.headings?.length ? (
          <ul className="mt-5 space-y-1 border-l-2 border-[#7448a6] pl-4">
            {preview.headings.map((h) => (
              <li key={h} className="text-sm font-medium text-[#ececec]">
                {h}
              </li>
            ))}
          </ul>
        ) : null}
        {preview.text && (
          <p className="mt-5 whitespace-pre-wrap text-[15px] leading-relaxed text-[#d6d6d6]">{preview.text.slice(0, 3000)}</p>
        )}
        {preview.links?.length ? (
          <div className="mt-6">
            <h2 className="text-sm font-semibold text-[#9a9a9a]">{hi ? "Is page ke links" : "Links on this page"}</h2>
            <ul className="mt-2 space-y-2">
              {preview.links.map((l) => (
                <li key={l.href}>
                  <button
                    type="button"
                    onClick={() => navigate(l.href)}
                    className="text-left text-sm text-sky-300 underline hover:text-sky-200"
                  >
                    {l.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </article>
    );
  };

  return (
    <div className="-mx-4 -my-8 flex min-h-[100dvh] flex-col bg-black text-[#ececec]">
      {/* Browser chrome — address bar + controls. */}
      <div className="sticky top-0 z-20 border-b border-white/10 bg-[#171717]/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl items-center gap-2 px-3 py-2.5">
          <Link href="/chat" aria-label={t("common.back")} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg transition hover:bg-white/10">
            ←
          </Link>
          <button type="button" onClick={goBack} disabled={index <= 0} aria-label="Back" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg transition hover:bg-white/10 disabled:opacity-30">
            ‹
          </button>
          <button type="button" onClick={goForward} disabled={index >= history.length - 1} aria-label="Forward" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg transition hover:bg-white/10 disabled:opacity-30">
            ›
          </button>
          <button type="button" onClick={() => currentUrl && void load(currentUrl)} disabled={!currentUrl} aria-label="Reload" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg transition hover:bg-white/10 disabled:opacity-30">
            ↻
          </button>
          <form
            className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-white/15 bg-[#262626] px-3 py-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(address);
            }}
          >
            <span aria-hidden className="shrink-0 text-sm text-[#9a9a9a]">🔒</span>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={hi ? "Link ya website likho… (jaise: example.com)" : "Type a link or website… (e.g. example.com)"}
              aria-label="Address"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-[#ececec] outline-none placeholder:text-[#9a9a9a]"
            />
            <button type="submit" className="shrink-0 rounded-full bg-[#7448a6] px-3 py-1 text-sm font-medium text-white transition hover:bg-[#5f3a8c]">
              {hi ? "Jao" : "Go"}
            </button>
          </form>
          <button
            type="button"
            disabled={!currentUrl}
            onClick={() => {
              if (!currentUrl) return;
              void navigator.clipboard?.writeText(currentUrl).catch(() => undefined);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="hidden h-9 shrink-0 items-center rounded-full border border-white/15 px-3 text-sm transition hover:bg-white/10 disabled:opacity-30 sm:flex"
          >
            {copied ? (hi ? "Copy ho gaya ✓" : "Copied ✓") : hi ? "Copy link" : "Copy link"}
          </button>
          <button
            type="button"
            disabled={!currentUrl}
            onClick={() => currentUrl && window.open(currentUrl, "_blank", "noopener,noreferrer")}
            className="hidden h-9 shrink-0 items-center rounded-full border border-white/15 px-3 text-sm transition hover:bg-white/10 disabled:opacity-30 sm:flex"
          >
            {hi ? "Browser me kholo ↗" : "Open in browser ↗"}
          </button>
        </div>
        {preview && !videoId && (
          <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-2 px-3 pb-2">
            <button
              type="button"
              onClick={() => setMode("live")}
              disabled={preview.frameable === false}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${mode === "live" ? "bg-[#7448a6] text-white" : "bg-white/10 text-[#b4b4b4] hover:text-[#ececec]"} disabled:opacity-40`}
            >
              {hi ? "Live site" : "Live site"}
            </button>
            <button
              type="button"
              onClick={() => setMode("reader")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${mode === "reader" ? "bg-[#7448a6] text-white" : "bg-white/10 text-[#b4b4b4] hover:text-[#ececec]"}`}
            >
              {hi ? "Reader view" : "Reader view"}
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              aria-label={hi ? "Full screen me kholo" : "Open full screen"}
              className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#ececec] transition hover:bg-white/20"
            >
              ⛶ {hi ? "Full screen" : "Full screen"}
            </button>
            {preview.frameable === false && (
              <span className="text-xs text-[#9a9a9a]">
                {hi
                  ? "Ye site live dikhane se mana karti hai (framing blocked) — isliye reader view dikh raha hai."
                  : "This site blocks live embedding (framing blocked) — showing reader view instead."}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-3 py-4">
        {loading && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-center">
            <span aria-hidden className="text-4xl">🌐</span>
            <p className="text-sm text-[#b4b4b4]">{hi ? "Page khul raha hai…" : "Opening the page…"}</p>
          </div>
        )}
        {!loading && error && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-center">
            <span aria-hidden className="text-4xl">😕</span>
            <p className="max-w-md text-sm leading-relaxed text-[#b4b4b4]">{error}</p>
            <p className="max-w-md text-xs text-[#9a9a9a]">
              {hi
                ? "Main link ke baare me andaze se kuch nahi bataungi — dobara koshish karo ya doosra link bhejo."
                : "I won't guess what's on the link — try again or send another link."}
            </p>
          </div>
        )}
        {!loading && !error && !preview && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-center">
            <span aria-hidden className="text-5xl">🌐</span>
            <h1 className="text-xl font-semibold">{hi ? "Zaara Browser" : "Zaara Browser"}</h1>
            <p className="max-w-md text-sm leading-relaxed text-[#b4b4b4]">
              {hi
                ? "Upar link likho aur kholo — live site, ya reader view jab site live dikhane se mana kare. Ye tumhara browser nahi hai: tumhare tabs aur history ko Zaara kabhi nahi dekhti."
                : "Type a link above to open it — live site, or reader view when a site refuses live embedding. This is not your browser: Zaara never sees your tabs or history."}
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {["https://example.com", "https://en.wikipedia.org/wiki/India", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => navigate(u)}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm text-[#ececec] transition hover:bg-white/10"
                >
                  {u.replace("https://", "")}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Compact preview card — the Muse-style small card first. */}
        {!loading && !error && preview && view === "preview" && (
          <div className="flex flex-1 flex-col items-center justify-center py-8">
            <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-white/10 bg-[#1e1e1e] p-4 shadow-lift sm:p-5">
              <div className="flex items-start gap-3">
                {cardThumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cardThumb} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#7448a6] text-2xl font-bold text-white">
                    {(host || "?").charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#9a9a9a]">
                    {favicon && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={favicon} alt="" className="h-4 w-4 shrink-0 rounded-sm" onError={(e) => ((e.target as HTMLImageElement).style.display = "none")} />
                    )}
                    <span className="truncate">{host || currentUrl}</span>
                  </p>
                  <h1 className="mt-1 line-clamp-2 text-lg font-semibold leading-snug text-[#ececec]">
                    {preview.video?.title ?? preview.title ?? currentUrl}
                  </h1>
                  {summary && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#b4b4b4]">{summary}</p>}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setView("open")}
                  className="rounded-full bg-[#7448a6] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#5f3a8c]"
                >
                  {videoId ? (hi ? "▶ Video dekho" : "▶ Watch video") : hi ? "Preview kholo" : "Open preview"}
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreen(true)}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-[#ececec] transition hover:bg-white/10"
                >
                  ⛶ {hi ? "Full screen me kholo" : "Open full screen"}
                </button>
                <button
                  type="button"
                  onClick={() => currentUrl && window.open(currentUrl, "_blank", "noopener,noreferrer")}
                  className="rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-[#ececec] transition hover:bg-white/10"
                >
                  {hi ? "Browser me kholo ↗" : "Open in browser ↗"}
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#9a9a9a]">
                {hi
                  ? "Ye chhota preview hai — poora page dekhne ke liye Preview kholo ya Full screen dabao."
                  : "This is a small preview — tap Open preview or Full screen to see the whole page."}
              </p>
            </div>
          </div>
        )}
        {/* Expanded live / reader / video view. */}
        {!loading && !error && preview && view === "open" && (
          <div className="flex flex-1 flex-col">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setView("preview")}
                className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-[#ececec] transition hover:bg-white/20"
              >
                ← {hi ? "Chhota preview" : "Small preview"}
              </button>
              <button
                type="button"
                onClick={() => setFullscreen(true)}
                className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-[#ececec] transition hover:bg-white/20"
              >
                ⛶ {hi ? "Full screen" : "Full screen"}
              </button>
              <span className="truncate text-xs text-[#9a9a9a]">{host}</span>
            </div>
            {renderViewer(false)}
          </div>
        )}
      </div>

      {/* Full-screen overlay — the live site fills the whole screen. */}
      {fullscreen && preview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={preview.title ?? currentUrl}>
          <div className="flex items-center gap-2 border-b border-white/10 bg-[#171717] px-3 py-2.5">
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#ececec]">
              {preview.video?.title ?? preview.title ?? host ?? currentUrl}
            </span>
            <button
              type="button"
              onClick={() => window.open(currentUrl, "_blank", "noopener,noreferrer")}
              className="hidden shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-[#ececec] transition hover:bg-white/10 sm:block"
            >
              {hi ? "Browser me kholo ↗" : "Open in browser ↗"}
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              aria-label={hi ? "Band karo" : "Close"}
              className="shrink-0 rounded-full bg-[#7448a6] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#5f3a8c]"
            >
              ✕ {hi ? "Band karo" : "Close"}
            </button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-2 sm:p-3">
            {renderViewer(true)}
          </div>
        </div>
      )}
    </div>
  );
}

/** useSearchParams() needs a Suspense boundary or the build's static
 * prerender fails (Next.js missing-suspense-with-csr-bailout). */
export default function BrowserPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-sm text-[#b4b4b4]">Loading…</div>}>
      <BrowserView />
    </Suspense>
  );
}
