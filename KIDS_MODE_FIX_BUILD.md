# Kids Mode Stale-Flag Fix — 15 December 2026
Created & Architected by Sanni Thakur · Local only, NOT pushed

## Bug (SANNI phone screenshot 22:02 IST)
Live call bottom row Camera | Screen share | Photos dikha (good),
par Screen share tap par: "Live screen guide is off in Kids mode."
SANNI adult founder hai — Kids mode on nahi hona chahiye tha.

## Root cause
- Default sahi tha: unset audienceMode = "young" (adult).
- Par profile me ek baar `audienceMode: "kids"` store ho jaye
  (Settings/menu/banner tap, testing ke dauran) to wo hamesha ke
  liye chipak jata tha — na expiry, na "ye jaan-bujh kar chuna tha"
  ka saboot, na call/chat screen par mode dikhta tha.
- Upar se `looksLikeChildMessage` zyada dheela tha: kisi bachche
  ki umar + school/homework shabd aate hi Kids banner aa jata tha,
  chahe bolne wala bada hi kyun na ho. Ek galat tap = hamesha Kids.

## Fix
1. **Explicit stamp:** mode chunne par (Settings, chat menu, Kids
   banner) `audienceModeSetAt` stamp lagta hai.
2. **Stale flag clear:** `loadProfile()` me bina stamp wala stored
   "kids" purana/testing leftover mana jata hai — "young" (adult
   default) par wapas, aur persist bhi ho jata hai taaki chat,
   call, camera, screen share sab ek raay rahen. SANNI ke phone
   par push ke baad pehle load par hi purana flag saaf ho jayega,
   kuch tap nahi karna padega.
3. **Explicit Kids surakshit:** stamp wala Kids mode pehle jaisa
   hi sakht — screen share aur camera band, kids persona, sab
   niyam waise ke waise.
4. **Banner sakht:** Kids suggestion ab sirf khud ko bachcha
   batane par ("main bachcha hoon", "meri umar 9 saal hai").
   Bete ki umar ya class/homework ka zikr ab banner nahi layega.
5. **Wapas aane ka raasta saaf:** Settings me "Current mode:"
   line + Kids on ho to bada "Turn off Kids mode (grown-up)"
   button (English UI, 44px). Screen share/camera band hone par
   message me bhi raasta likha hai: Settings → Who is using
   Zaara? → Young / Personal.
6. Adult ke liye Screen share tap ab warning → browser permission
   tak jayega. Imaandaar seema wahi: kai phone browser
   getDisplayMedia support nahi karte — wahan saaf message +
   screenshot wala raasta milega, Kids wala jhootha rok nahi.

## Files
- `lib/types.ts` — `audienceModeSetAt` field
- `lib/audience.ts` — `resolveAudienceMode`, sakht
  `looksLikeChildMessage`
- `lib/memory.ts` — `loadProfile` stale-kids clear + persist
- `components/ChatBox.tsx` — stamp on menu/banner choice,
  switch-back help in blocked notices
- `app/settings/page.tsx` — stamp, Current mode, Turn off button
- `scripts/check-kids-mode.mjs` — naya regression check

## Tests
- check-kids-mode 15/15 (adult default, stale clear, explicit
  kids stays, banner false-positive band, wiring)
- check-live-screen 15/15, check-credit 27/27,
  check-galti-free 35/35, check-feel-batch2 20/20,
  check-call-bottom 8/8
- TypeScript saaf, production build PASS

## Phone test after push (SANNI)
1. Zaara kholo, call karo, Screen share dabao — Kids wala
   message NAHI aana chahiye; warning aaye, phir permission ya
   browser-support wala saaf message.
2. Settings → Who is using Zaara? — "Current mode: Young /
   Personal" dikhe.
Score imaandaar 89/100 jab tak phone proof na mile.
Push only on SANNI approval.
