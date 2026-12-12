# Zaara

**Zaara — Your smart personal AI assistant**

Created & Architected by Sanni Thakur. © 2026

Zaara is a calm, helpful AI companion with a face and a voice. Chat with her,
ask her to research a topic, or talk to her by voice — in Hindi or English.
Like a smart assistant, but with an avatar in front of you.

## What V1 does

- **Chat** — type a question, Zaara answers in your language (Hindi or English)
- **Avatar** — one face, used everywhere (long black hair, pink shirt).
  The face never changes; only clothes and expressions change later.
- **Voice** — speak with the microphone, hear replies read aloud
  (browser voice, free — no cloned voice of any real person)
- **Memory** — your name and past chats are remembered on your own device
  (local-first; the server stores nothing in V1)
- **Languages** — Hindi and English from day one; every UI string lives in
  `locales/hi.json` and `locales/en.json`, never hardcoded in components
- **Safety** — sensitive, medical and self-harm topics get a calm, honest
  reply: no diagnosis, no prescription, no fear, no pressure. Serious
  cases are pointed to a real professional or, for self-harm, to India's
  free 24x7 Tele MANAS helpline (14416).

## Quick start

Requirements: Node.js 18 or newer.

```bash
npm install
cp .env.example .env.local   # then put your own Groq key in .env.local
npm run dev                  # http://localhost:3000
npm run build                # production build check
```

Environment variables (see `.env.example` — never commit a real key):

| Variable | What it is |
| --- | --- |
| `GROQ_API_KEY` | Your free Groq API key (groq.com → API Keys → Create). Without it, chat answers with a calm offline reply and says the AI service is not connected yet. Nothing is faked. |
| `GROQ_MODEL` | Defaults to `openai/gpt-oss-120b` (free tier; `llama-3.1-8b-instant` was retired for Free accounts on 2026-08-16). |
| `GROQ_API_URL` | Defaults to `https://api.groq.com/openai/v1/chat/completions`. |
| `NEXT_PUBLIC_SITE_URL` | Public site URL for SEO metadata, canonical links, robots and sitemap. Defaults to `http://localhost:3000` until deployment. |

## Project layout

| Folder | What lives there |
| --- | --- |
| `app/` | Pages (home, chat, login, profile, settings, about, help) + API routes + `robots.ts` / `sitemap.ts` |
| `components/` | Chat, avatar, voice, header, footer and other UI pieces |
| `lib/` | Persona, chat logic, voice, memory, safety, i18n, avatar config |
| `lib/db/` | Local-first data schema (user, chat, memory) |
| `locales/` | `hi.json` and `en.json` — all UI text |
| `public/avatar/` | Zaara's face (`zaara-face.webp`) — the same image everywhere |

## Rules V1 follows

- **Free only.** No paid plan, no payment, no forced payment, no fear,
  no per-minute meter.
- No pricing in the product. No fake links, no fake reviews,
  no fake testimonials.
- No cloned voice of any real person, and no real person's voice
  without written permission.
- Calm, hopeful tone — like a good, patient friend would speak.
- No secrets in code: API keys live only in `.env.local` (server-side)
  or the hosting dashboard, never in a committed file.

## Status — honest, as of V1

- ✅ Code complete for V1: TypeScript 0 errors, production build passes.
- ✅ Runs locally (`npm run dev`) with live Groq chat once a free
  `GROQ_API_KEY` is set; without a key it replies offline, honestly.
- ⏳ **Not live yet.** No Vercel deploy, no public URL — deploy from this
  repository when ready, after setting `GROQ_API_KEY` (and
  `NEXT_PUBLIC_SITE_URL`) in the hosting dashboard.
- ⏳ **Not on GitHub yet** (except a README-only repo). Push the code
  first, then deploy.
- ❌ **Not in V1:** no Live2D / video avatar (that comes later, after the
  website is running), no Play Store app, no payment of any kind.
- Guest login only in V1 — login asks for a display name, no password.

## Full plan

The complete roadmap (9 phases, file-by-file build order, and what comes
after V1) lives outside this repo in the project notes:
`zaara-pura-roadmap.md`. V1 here is phases 0–6; Groq key, GitHub push
and Vercel deploy are phases 7–9.
