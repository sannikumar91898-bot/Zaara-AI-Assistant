# Screenshot Guide Phone Fix — 15 December 2026
Created & Architected by Sanni Thakur · Local only, NOT pushed

## Sach (verified)
`getDisplayMedia` kisi bhi mobile browser me nahi chalta — Chrome
Android, Firefox Android, iOS Safari sab "No" (MDN). Desktop
Chrome/Edge/Firefox/Safari me chalta hai. Isliye phone par Screen
share dabane se sirf "not supported" dead-end milta tha — toota
hua lagta tha. Galti Zaara ki nahi thi, par anubhav humara tha.

## Fix
Route tap se PEHLE tay hota hai (`decideScreenGuideRoute`):
- **Kids mode** → blocked (dono raaste band, pehle jaisa sakht).
- **Supported (desktop)** → live path bilkul waisa hi:
  warning → browser permission → LIVE bar → bada Stop.
- **Unsupported (har phone browser)** → **Screenshot Guide** panel,
  chat me bhi aur call me bhi (call controls ke upar, LIVE bar
  wali jagah). Garam Hinglish me sach:
  > Phone browser live screen nahi de sakta — ye browser ki seema
  > hai, main jhooth nahi bolungi. Par main screenshot se guide
  > karungi: us screen ka screenshot lo, neeche Photos button se
  > bhejo, main bataungi kya dabana hai. Phir agla screenshot
  > bhejna, hum step-by-step aage badhenge. Password, OTP ya bank
  > wali screen kabhi mat bhejna.
- Bada **Photos — send screenshot** button (48px) wahi purana photo
  upload kholta hai. Screenshot milte hi `/api/vision`
  mode `screenshot-guide`: ek saaf agla step ("ye wala button
  dabao") + agle screenshot ka bulawa. Panel khula rehta hai,
  button **Send next screenshot** ban jata hai, **Done** se band.
- Chat me step Zaara ke message ke roop me aata hai; call me
  screenshot call ke baad ke liye attach hota hai aur step guide
  bar me dikhta hai. Call khatm = panel band.
- Typed "screen share karo" phone par: wahi garam jawab + panel
  khul jata hai, Photos button saamne.
- Plus menu ke "Share screen" / "Live screen guide" bhi phone par
  isi panel par aate hain. ChatBox me "not supported" dead-end
  string ab ek bhi nahi bachi.
- Persona/help imaandaar: phone par live screen ka dawa kabhi
  nahi; screenshot guide hi kaha jata hai. Secrets kabhi dohraaye
  nahi jate. English UI chrome, baat Hinglish.

## Files
- `lib/live-screen.ts` — Screenshot Guide text (HI/EN),
  `decideScreenGuideRoute`, `screenshotGuidePrompt`, persona
  guidance me phone-sach.
- `lib/screen-share.ts` — live-call line + typed guide jawab
  Screenshot Guide ke hisaab se.
- `components/ChatBox.tsx` — `onScreenShareTap`, panel (chat +
  call), armed photo flow, `runScreenshotGuide`.
- `app/api/vision/route.ts` — `screenshot-guide` mode.
- `scripts/check-live-screen.mjs` — naye checks.

## Tests — sab PASS
- check-live-screen **21/21** (unsupported→screenshot,
  supported→live, kids→blocked, prompt imaandaar, Photos button,
  vision step + next invite).
- check-kids-mode 15/15, check-call-bottom 8/8,
  check-galti-free 35/35, check-credit 27/27,
  check-feel-batch2 20/20.
- TypeScript saaf, production build PASS (`/chat` 55.8 kB).

## Phone test push ke baad (SANNI)
1. Call → Screen share → Screenshot Guide panel aaya, "not
   supported" NAHI?
2. Photos — send screenshot → kisi screen ka screenshot chuno →
   ek saaf step + agla screenshot bulawa aaya?
3. Send next screenshot → doosra step aaya? Done se band?
4. Chat + menu → Live screen guide → wahi panel?
5. Desktop par Screen share → warning → LIVE → Stop (purana
   raasta).

Score imaandaar 89/100 jab tak phone proof na mile.
Push sirf SANNI ki haan par.
