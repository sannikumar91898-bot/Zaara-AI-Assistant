/**
 * Chat loading state — shown while /chat is navigating in.
 * Glowing Zaara logo + skeleton chat bubbles (animate-pulse), never a
 * plain "Loading..." line. No data, no fake messages: just the shape
 * of a chat arriving.
 */
export default function ChatLoading() {
  return (
    <div
      className="flex min-h-[100dvh] flex-col items-center justify-center gap-8 bg-black px-4 py-10"
      role="status"
      aria-label="Chat loading"
    >
      {/* Glowing Zaara logo. */}
      <div className="animate-logo-glow overflow-hidden rounded-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/avatar/zaara-face.webp"
          alt="Zaara"
          width={96}
          height={96}
          className="h-24 w-24 rounded-full object-cover"
        />
      </div>

      {/* Skeleton bubbles — one from Zaara, one from the user. */}
      <div className="flex w-full max-w-md flex-col gap-3" aria-hidden>
        <div className="flex items-end gap-2">
          <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-white/15" />
          <div className="flex flex-col gap-2">
            <div className="h-4 w-56 animate-pulse rounded-full bg-white/15" />
            <div className="h-4 w-40 animate-pulse rounded-full bg-white/10" />
          </div>
        </div>
        <div className="flex items-end justify-end gap-2">
          <div className="flex flex-col items-end gap-2">
            <div className="h-4 w-48 animate-pulse rounded-full bg-white/10" />
            <div className="h-4 w-32 animate-pulse rounded-full bg-white/15" />
          </div>
          <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-white/15" />
        </div>
        <div className="flex items-end gap-2">
          <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-white/15" />
          <div className="flex gap-1.5 rounded-full bg-white/10 px-4 py-3">
            <span className="typing-dot h-2 w-2 rounded-full bg-white/70" />
            <span className="typing-dot h-2 w-2 rounded-full bg-white/70 [animation-delay:0.2s]" />
            <span className="typing-dot h-2 w-2 rounded-full bg-white/70 [animation-delay:0.4s]" />
          </div>
        </div>
      </div>

      <p className="text-sm text-[#9a9a9a]">Zaara is on her way…</p>
    </div>
  );
}
