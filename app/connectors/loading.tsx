/**
 * Connectors loading skeleton (smoothness, 2026-12-15) — shape of
 * the page arriving, never a blank screen. English UI chrome.
 */
export default function ConnectorsLoading() {
  return (
    <div className="min-h-[100dvh] bg-black px-4 py-8" role="status" aria-label="Connectors loading">
      <div className="mx-auto w-full max-w-2xl">
        <div className="h-8 w-48 animate-pulse rounded-full bg-white/15" />
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2" aria-hidden>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="rounded-2xl bg-white/5 px-4 py-4">
              <div className="h-10 w-10 animate-pulse rounded-xl bg-white/15" />
              <div className="mt-3 h-4 w-32 animate-pulse rounded-full bg-white/15" />
              <div className="mt-2 h-3 w-44 animate-pulse rounded-full bg-white/10" />
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-[#9a9a9a]">Opening Connectors…</p>
      </div>
    </div>
  );
}
