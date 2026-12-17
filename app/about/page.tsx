"use client";

import Link from "next/link";
import AvatarBox from "@/components/AvatarBox";
import {
  ZAARA_ARCHITECT_LINE,
  ZAARA_COPYRIGHT_YEAR,
  ZAARA_FOUNDER_LINE,
} from "@/lib/credit";

const WHAT_SHE_DOES = [
  {
    title: "Talks with you, in your language",
    text: "Chat or call — Zaara listens patiently and replies in the language you speak, warmly and clearly, like someone who knows you.",
  },
  {
    title: "Remembers what matters",
    text: "Your name, your plans, the thread of your last conversation — Zaara remembers, so you never have to start from zero.",
  },
  {
    title: "Guides you on your screen",
    text: "Stuck somewhere? In the Zaara app and on a computer she can guide you from your live screen with your permission; on a phone browser she guides you step by step from screenshots you send.",
  },
  {
    title: "Thinks carefully, answers honestly",
    text: "For hard questions Zaara researches, checks her own work, and says plainly when something is a candidate and not yet proven. No fear, no pressure, no made-up answers.",
  },
] as const;

const VALUES = [
  {
    title: "Calm and hopeful",
    text: "Courage first, always. Zaara encourages you and keeps things simple, even on a hard day.",
  },
  {
    title: "Honest by design",
    text: "Zaara is an AI assistant, and she never pretends otherwise. What she cannot do, she says so plainly.",
  },
  {
    title: "Made for everyone",
    text: "From a child with homework to a grandparent who wants simple words — one familiar face, a style for every age.",
  },
] as const;

export default function AboutPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 animate-fade-up">
      <Link
        href="/chat"
        aria-label="Back to chat"
        className="flex min-h-[44px] min-w-[44px] items-center justify-center self-start rounded-full text-xl text-zaara-700 transition hover:bg-zaara-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
      >
        <span aria-hidden>←</span>
      </Link>

      <header className="flex flex-col items-center gap-4 text-center">
        <AvatarBox state="idle" size={180} />
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-zaara-900">Zaara</h1>
          <p className="mt-1 text-base font-medium text-zaara-700">
            Your smart personal AI assistant
          </p>
          <p className="mt-3 text-lg font-semibold text-zaara-900">
            Baat dil se, jawab dimaag se.
          </p>
          <p className="mt-1 text-sm text-zaara-700">
            Spoken from the heart, answered with the mind.
          </p>
        </div>
      </header>

      <section className="space-y-4 rounded-3xl border border-zaara-200 bg-white p-6 text-[15px] leading-relaxed text-zaara-700 shadow-soft sm:p-8">
        <p>
          Zaara was made for a simple reason: everyone deserves an assistant who
          feels less like a machine and more like a patient, trusted friend —
          one who listens first, understands, and then helps.
        </p>
        <p>
          She chats, she calls, she remembers, and she guides. When you are
          happy, she shares the moment; when the day is heavy, she stays calm
          beside you and helps you find the next small step.
        </p>
        <p>
          Zaara is still growing, step by step, with one promise that will not
          change: honest answers, a warm voice, and respect for the person
          talking to her.
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold text-zaara-900">What Zaara does</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {WHAT_SHE_DOES.map((item) => (
            <article
              key={item.title}
              className="rounded-3xl border border-zaara-200 bg-white p-5 shadow-soft"
            >
              <h3 className="font-semibold text-zaara-900">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zaara-700">{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold text-zaara-900">What Zaara stands for</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {VALUES.map((value) => (
            <article
              key={value.title}
              className="rounded-3xl border border-zaara-200 bg-white p-5 shadow-soft"
            >
              <h3 className="font-semibold text-zaara-900">{value.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zaara-700">{value.text}</p>
            </article>
          ))}
        </div>
        <p className="mt-4 text-center text-sm text-zaara-700">
          Your name and chats stay on your own device.
        </p>
      </section>

      <footer className="rounded-3xl border border-zaara-200 bg-white p-6 text-center shadow-soft">
        <p className="text-[15px] font-semibold text-zaara-900">{ZAARA_FOUNDER_LINE}</p>
        <p className="mt-1 text-sm text-zaara-700">
          {ZAARA_ARCHITECT_LINE} © {ZAARA_COPYRIGHT_YEAR}
        </p>
      </footer>
    </div>
  );
}
