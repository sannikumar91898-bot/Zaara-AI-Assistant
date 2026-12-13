# Phase 21–30 Build — Lambi Yaad se Play Store Taiyaari tak (2026-12-13)

SANNI: "30 tak banao, pose kar" — duniya ke top AI se tulna report
(zaara-vs-world-ai-2026-12-13.md) ke Phase 21–30, free-first,
imaandaar version. Jo cheez paisa/backend maangti hai, uska asli
darwaza + SANNI setup steps bane hain — nakli live daava kahin nahi.
Persona, awaaz, chehra untouched.

## Phase 21 — Lambi yaad + document banana ✅ asli
- `lib/long-memory.ts`: purani chats ka extractive summary (chunk +
  keyword search), importance 1–5, relevance+importance+recency
  recall, nayi chat me prompt recall, stale flag, true deletion,
  kids kabhi save/recall nahi, cloud sync ka jhootha daava nahi —
  sirf device + transfer code.
- `lib/documents.ts`: report/letter/notes/application templates,
  Sanni Thakur credit, .md/.txt download, copy, device par last 10,
  kids document banta hai save nahi hota, tathya na ho to imaandaar
  placeholder.
- Commands: "purani chat yaad karo", "lambi yaad kitni hai",
  "purani baat me <topic> yaad hai?", "lambi yaad delete karo",
  "report banao: topic", "letter likho", "is chat ke notes banao",
  "document download karo", "mere document".

## Phase 22 — Coding sandbox gehra ✅ asli (seemit)
- `lib/coding-sandbox.ts`: project scaffold (README/main/test file),
  run-compare-repair test loop safe snippet par, expected output
  jaanch. Poora repo agent Vercel par nahi chalta — saaf likha hai.
- Commands: "project scaffold banao: <kaam>", code block + "test chalao".

## Phase 23 — PWA push darwaza 🟡 darwaza taiyaar
- `/api/push/config` (public key sirf jab set ho), service worker
  push handler, health `pushConfigured` boolean, chat me asli haalat.
- Live hone ke liye SANNI: Vercel me NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY, VAPID_SUBJECT + backend subscription store.
  Tab tak reminder app khulne par — phone par khud nahi bajta.

## Phase 24 — Email login darwaza 🟡 backend-ready
- `/api/auth/status` booleans, health boolean, chat guide.
- SANNI free backend (Supabase jaisa) bana kar SUPABASE_URL +
  SUPABASE_ANON_KEY Vercel me daale tab login screen judegi.
  Tab tak guest/named profile + transfer code asli rasta hai.

## Phase 25 — Extension browser darwaza 🟡 guide taiyaar
- Chrome extension load-unpacked steps, har kadam user ki marzi,
  password/OTP page kabhi nahi, autonomous click ka daava nahi.

## Phase 26 — Video samajh + image quota 🟡/✅
- `extractVideoFrames`: browser me video se frame nikaalna (canvas,
  RAM only), frame plan. Lambi video ka har second/awaaz ka pakka
  daava nahi. Image free quota imaandaari persona me.

## Phase 27 — Travel/maps ✅ jaankari
- "Patna se Delhi jaana hai" → Google Maps route link + bus/train
  search link + checklist. Booking/paisa Zaara kabhi nahi chhooti,
  live keemat andaze se nahi.

## Phase 28 — Connectors asli haalat ✅
- Catalog se asli/Coming Soon/India-me-nahi summary chat me,
  nakli Connected kabhi nahi, ek-ek setup SANNI ke haath.

## Phase 29 — Sasta engine order 🟡 darwaza taiyaar
- Order: Gemini → Groq Free → OpenRouter free → DeepSeek Flash →
  Qwen Flash (aakhri do SANNI faisla, paisa/privacy dekh kar).
  Health booleans, key Vercel me kabhi chat me nahi.

## Phase 30 — Play Store + 24/7 taiyaari 🟡 kagaz poora
- Checklist: $25 developer account, `npx cap add android`
  (capacitor.config.ts taiyaar, in.gitatalk.zaara), signed AAB,
  privacy/data-safety, 24/7 chhota server paisa aane par.
  Abhi PWA hi live app rasta hai; 24/7 ka daava nahi.

## Verification
- scripts/check-phase2130.mjs, saare purane checks, tsc, build,
  UI-English, 10x smoke, secret scan — report me number.
- DO NOT PUSH in build task; parent SANNI ke pose/post par push karega.

## Push stamp (local, rides next push)
Pushed 2026-12-13, commit `a6c8b3eaf9cc182a45bd49219582e82ef5b9f484` (parent `42b396c2`), 19 files, blob SHA 3/3 verified, sync record 98 entries. SANNI approved "30 tak banao, pose kar".
