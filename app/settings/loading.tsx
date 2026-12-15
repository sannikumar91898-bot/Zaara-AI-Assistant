/**
 * Settings loading skeleton (smoothness, 2026-12-15) — shape of the
 * page arriving, never a blank screen. English UI chrome.
 */
export default function SettingsLoading() {
  return (
    <div className="min-h-[100dvh] bg-black px-4 py-8" role="status" aria-label="Settings loading">
      <div className="mx-auto w-full max-w-2xl">
        <div className="h-8 w-40 animate-pulse rounded-full bg-white/15" />
        <div className="mt-8 flex flex-col gap-3" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-4">
              <div className="h-4 w-44 animate-pulse rounded-full bg-white/15" />
              <div className="h-7 w-12 animate-pulse rounded-full bg-white/10" />
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-[#9a9a9a]">Opening Settings…</p>
      </div>
    </div>
  );
}
