import Link from "next/link";
import { OFFLINE_NOTE } from "@/lib/pwa";

export const metadata = { title: "Offline" };

/** Phase 8 — honest offline shell page served by the service worker. */
export default function OfflinePage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <p className="text-5xl" aria-hidden>🌙</p>
      <h1 className="text-2xl font-semibold">Zaara is offline</h1>
      <p className="text-sm leading-relaxed text-[#9a9a9a]">{OFFLINE_NOTE}</p>
      <Link href="/chat" className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-5 text-sm font-medium text-white">
        Try again
      </Link>
    </div>
  );
}
