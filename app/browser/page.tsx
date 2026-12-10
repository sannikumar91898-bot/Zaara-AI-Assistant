"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/lib/i18n";
import { extractYouTubeId, type PagePreview } from "@/lib/browse";

export const dynamic = "force-dynamic";

/**
 * Zaara Browser — the strongest browser power a website can have.
 *
 * A website can NEVER control the user's own browser tabs (that is a
 * browser security boundary — Muse's cloud browser is a different
 * thing, a real browser running on a server). This is the closest a
 * website gets:
 * - Address bar + back / forward / reload, copy link, open in the
 *   user's own browser (new tab).
 * - Live view: an iframe for sites that allow embedding.
 * - Reader view: for sites that block framing (Instagram, Google,
 *   many news sites), the server-side page reader shows the real
 *   title, description, hero image, headings, text, and links as a
 *   clean readable page — never a fake live tab.
 * - YouTube links play in the in-chat nocookie player, as before.
 * The view never claims to be the user's browser and never touches
 * their tabs or history. Chat links open here (tap a preview card).
 */
function BrowserView() {
  const { locale, t } = useLanguage();
  const searchParams = useSearchParams();
  const [address, setAddress] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [index, setIndex] = useState(-1);
  const [preview, setPreview] = useState<PagePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"live" | "reader">("live");
  const [copied, setCopied] = useState(false);
  const startedRef = useRef(false);

  const currentUrl = index >= 0 ? history[index] : "";

  const load = useCallback(async (rawUrl: string) => {
    let url = rawUrl.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    try {
      new URL(url);
    } catch {
      setError(locale === "hi" ? "Ye valid link nahi lagta." : "That doesn't look like a valid link.");
      return;
    }
    setAddress(url);
    setLoading(true);
    setError("");
    setPreview(null);
    try {
      const res = await fetch(`/api/browse?url=${encodeURIComponent(url)}`);
      const data = (await res.json()) as { ok: boolean; preview?: PagePreview; error?: string };
      if (!data.ok || !data.preview) {
        setError(data.error ?? (locale === "hi" ? "Ye page khul nahi paya." : "This page could not be opened."));
        setLoading(false);
        return;
      }
      setPreview(data.preview);
      // YouTube always plays in the player; framed sites get the live
      // iframe; framing-blocked sites get the reader view + the reason.
      setMode(data.preview.video ? "live" : data.preview.frameable === false ? "reader" : "live");
    } catch {
      setError(locale === "hi" ? "Server se connect nahi ho paya." : "Could not reach the server.");
    } finally {
      setLoading(false);
    }
  }, [locale]);

  const navigate = useCallback(
    (rawUrl: string) => {
      let url = rawUrl.trim();
      if (!url) return;
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      setHistory((h) => {
        const next = [...h.slice(0, index + 1), url];
        return next;
      });
      setIndex((i) => i + 1);
      void load(url);
    },
    [index, load],
  );

  // First open: ?url=… from a chat preview card, else a start page.
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const q = searchParams.get("url")?.trim();
    if (q) navigate(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back/forward through the in-app history.
  useEffect(() => {
    if (index >= 0 && history[index] && history[index] !== address) {
      void load(history[index]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const goBack = () => {
    if (index > 0) setIndex(index - 1);
  };
  const goForward = () => {
    if (index < history.length - 1) setIndex(index + 1);
  };

  const videoId = preview?.video?.videoId ?? (currentUrl ? extractYouTubeId(currentUrl) : null);
  const host = (() => {
    try {
      return new URL(currentUrl).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();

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
              placeholder={locale === "hi" ? "Link ya website likho… (jaise: example.com)" : "Type a link or website… (e.g. example.com)"}
              aria-label="Address"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-[#ececec] outline-none placeholder:text-[#9a9a9a]"
            />
            <button type="submit" className="shrink-0 rounded-full bg-[#7448a6] px-3 py-1 text-sm font-medium text-white transition hover:bg-[#5f3a8c]">
              {locale === "hi" ? "Jao" : "Go"}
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
            {copied ? (locale === "hi" ? "Copy ho gaya ✓" : "Copied ✓") : locale === "hi" ? "Copy link" : "Copy link"}
          </button>
          <button
            type="button"
            disabled={!currentUrl}
            onClick={() => currentUrl && window.open(currentUrl, "_blank", "noopener,noreferrer")}
            className="hidden h-9 shrink-0 items-center rounded-full border border-white/15 px-3 text-sm transition hover:bg-white/10 disabled:opacity-30 sm:flex"
          >
            {locale === "hi" ? "Browser me kholo ↗" : "Open in browser ↗"}
          </button>
        </div>
        {preview && !videoId && (
          <div className="mx-auto flex w-full max-w-4xl items-center gap-2 px-3 pb-2">
            <button
              type="button"
              onClick={() => setMode("live")}
              disabled={preview.frameable === false}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${mode === "live" ? "bg-[#7448a6] text-white" : "bg-white/10 text-[#b4b4b4] hover:text-[#ececec]"} disabled:opacity-40`}
            >
              {locale === "hi" ? "Live site" : "Live site"}
            </button>
            <button
              type="button"
              onClick={() => setMode("reader")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${mode === "reader" ? "bg-[#7448a6] text-white" : "bg-white/10 text-[#b4b4b4] hover:text-[#ececec]"}`}
            >
              {locale === "hi" ? "Reader view" : "Reader view"}
            </button>
            {preview.frameable === false && (
              <span className="text-xs text-[#9a9a9a]">
                {locale === "hi"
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
            <p className="text-sm text-[#b4b4b4]">{locale === "hi" ? "Page khul raha hai…" : "Opening the page…"}</p>
          </div>
        )}
        {!loading && error && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-center">
            <span aria-hidden className="text-4xl">😕</span>
            <p className="max-w-md text-sm leading-relaxed text-[#b4b4b4]">{error}</p>
            <p className="max-w-md text-xs text-[#9a9a9a]">
              {locale === "hi"
                ? "Main link ke baare me andaze se kuch nahi bataungi — dobara koshish karo ya doosra link bhejo."
                : "I won't guess what's on the link — try again or send another link."}
            </p>
          </div>
        )}
        {!loading && !error && !preview && (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-center">
            <span aria-hidden className="text-5xl">🌐</span>
            <h1 className="text-xl font-semibold">{locale === "hi" ? "Zaara Browser" : "Zaara Browser"}</h1>
            <p className="max-w-md text-sm leading-relaxed text-[#b4b4b4]">
              {locale === "hi"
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
        {!loading && preview && videoId && (
          <div className="flex flex-1 flex-col gap-3">
            <div className="aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-lift">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
                title={preview.video?.title ?? preview.title ?? "YouTube video"}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            <h1 className="text-lg font-semibold leading-snug">{preview.video?.title ?? preview.title}</h1>
            {preview.video?.author && <p className="text-sm text-[#9a9a9a]">{preview.video.author}</p>}
          </div>
        )}
        {!loading && preview && !videoId && mode === "live" && preview.frameable !== false && (
          <iframe
            src={currentUrl}
            title={preview.title ?? currentUrl}
            className="h-[75dvh] w-full rounded-2xl border border-white/10 bg-white"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
        {!loading && preview && !videoId && (mode === "reader" || preview.frameable === false) && (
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
                <h2 className="text-sm font-semibold text-[#9a9a9a]">{locale === "hi" ? "Is page ke links" : "Links on this page"}</h2>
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
        )}
      </div>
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
