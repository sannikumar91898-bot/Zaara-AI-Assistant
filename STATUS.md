# Zaara — status, 2026-12-07 ~14:35 IST

Name: **Zaara** (Z-A-A-R-A, double A — not Zara). Tagline: "Your smart personal AI assistant".

## LIVE NOW — Gemini chat working (verified 2026-12-07 ~14:19 IST)
- SANNI got a free Gemini key from Google AI Studio (Default Gemini Project) and put it in Vercel as `GEMINI_API_KEY`. Gemini backup code pushed (commit 2ac2a2fb, 3 files: lib/config.ts, app/api/chat/route.ts, .env.example). Live test: POST /api/chat "Namaste, tum kaun ho?" → real reply, `offline:false, model:gemini-3.5-flash-lite`. Groq still best free option (gpt-oss-120b, 1,000 req/day) but his signup was blocked (signup_blocked, Ref 63f8b4bcd4c847d5bac4cf058c64322e) — retry later with another sign-in method. Modal (Kimi/GLM/Inkling) is PAID after $1 credit — ruled out, do not use.

## LIVE NOW — "Sitara reel feel" design (pushed 2026-12-07 ~14:33 IST, commit 2ade72a5, 8 files)
- SANNI: "Kaam karne laga lekin feel nahi aa raha" + 2 reels. Reel 1 (shivam_journey_20, Sitara anime girl, soft teasing Hindi voice, lip-sync, blinking, eye contact, memory continuity "aadat ho gayi"). Reel 2 (codeninjavik, "Myra AI Assistant" / NOVA AI — NO face, glowing teal particle orb pulsing, MEMORY/CHAT/SOUL/SETTINGS pills, dark futuristic).
- Built: sticky avatar stage at top of chat (72px face, breathing bob, state line); orb glow halo (teal→blue) pulsing while speaking; live Hindi subtitles in call overlay (callCaption); persona warmer companion-like (lib/persona.ts — warm female FRIEND, never romantic/girlfriend); voice softer (Hindi female voice hints, rate 0.95). Face unchanged (zaara-face.webp). Verified: tsc 0, build pass, /chat 200, live chat reply warmer ("Main ekdum badhiya hoon, aur tum batao, kaise ho?").
- SANNI still to test on his phone: stage breathing/glow, call subtitles, softer voice, warmer replies. Real talking-video/Live2D avatar is still later work (Phase 10) — photo + CSS motion only for now.
- Motion saga 2026-12-07 ~14:42-15:16 IST (browser-verified live each time): first check showed NO bob/glow (bob was 3px, glow hidden behind photo) + reply clipping + stage vanishing. Fix: bob 7-8px, bright teal glow, speaking state via timer (not TTS), clipping fix, stage 88px. Second check: glow YES, speaking YES, clipping YES, stage YES — bob still unclear. Then: bob 10px, call avatar hero-size min(72vw,44dvh,400px). Third check: bob YES (9.1px), talking bounce NO. Cause found: TWO animate-* classes on one element do NOT compose — glow silently dropped the bounce. Fix: single combined `animate-avatar-speaking` (talk+glow in one animation value). Plus overlays on the photo (measured positions: eyes 39.8%/59.1% x, ~40% y; mouth 49.5% x, 56.1% y): blinking eyelids every 4.5s + lip-sync mouth overlay while speaking; voice pitch 1.15. Commits: 2ade72a5 (feel), ac096469 (motion fix), 5314dc53 (bob 10px), 08d8a857 (talk 0.55s), bf8e6436 (talk 8px+tilt), 85f2f52d (talk -12px 0.35s alternate), 19ceb8be (combined speaking + blink + mouth overlays). Sync record: 16 entries. Last browser check (15:14 IST) showed blink/bounce/mouth all NO — but the deploy may have been mid-flight; live CSS now confirmed to contain avatar-speaking/avatar-blink/avatar-lipsync, re-check running. Call hero avatar + subtitles still unverified (cloud browser mic blocked) — SANNI must check on his phone.
- UPDATE 2026-12-07 ~15:20 IST: re-check again showed NO blink/bounce/mouth, BUT direct verification of the LIVE JS bundle proves the code IS deployed (chunk page-4993398438c6a261.js contains animate-avatar-blink, animate-avatar-speaking, 45.8%, a8424b) and the live CSS contains all keyframes. The cloud browser's measurements were unreliable (it tracked the fixed stage bar top = always 122px, hence "0px range"; its tree view could not see the overlay spans). Code + CSS + JS all confirmed correct and live. Final verdict needs SANNI's own eyes on his phone: watch 10s for a blink, send "Hi" for mouth + bounce. If eyelid/mouth position looks off, adjust from his screenshot.
- VIDEO AVATAR (commit 448fc766, pushed 2026-12-07 ~15:46 IST): new components/VideoAvatar.tsx — 5-state video switcher for CALL mode only (hero avatar): idle.mp4 (loop), hair.mp4 (once every 12s while idle), listening.mp4, thinking.mp4, talking.mp4. Photo (AvatarBox) always underneath as base — any clip not uploaded yet just shows the photo for that state, never a black screen. Crossfade 0.3s, muted+playsInline, only the active clip plays. Chat stage stays photo (data/speed). SANNI to upload the 5 mp4s to public/avatar/videos/ via GitHub web UI (folder created with .gitkeep), exact names above, each under 25MB. Videos are the real "feel" fix — photo CSS motion stays as fallback.
- VIDEOS COMPRESSED 2026-12-07 ~15:57 IST: SANNI sent 5 clips (each 1080x1920, 10.1s, ~10.3MB, HEVC/H.265 + AAC). Identified by frame sheets: 09…=idle (blink/breathe), ef…=hair (hand to ear), e0…=listening (gentle nods), 9b…=thinking (head tilt + upward glance + smile), 19…=talking (mouth open, smiling). Transcoded to H.264 720x1280, no audio, faststart: idle 1.36MB, hair 1.58MB, listening 1.50MB, thinking 1.59MB, talking 1.67MB — total ~7.5MB (was ~51.6MB). HEVC→H.264 was REQUIRED: many Android Chrome browsers cannot play HEVC. Files at ~/workspace/zaara-videos-compressed/ with exact names, attached to SANNI for GitHub upload. NOTE: talking.mp4 background is a cafe interior, other 4 are plain beige — background will jump when she starts talking; regenerate talking on beige if it bothers him.
- SPACE-IN-NAME BUG found + fixed 2026-12-07 ~16:09 IST: SANNI uploaded all 5 to public/avatar/videos/ but with a SPACE before .mp4 ("idle .mp4" etc. — sizes byte-identical to my compressed files). Live /avatar/videos/idle.mp4 was 404, idle%20.mp4 was 200. Fix: VideoAvatar VIDEO_SRC now uses %20 URLs (commit da305c3b, pushed ~16:09 IST); verified live — new chat chunk page-0a348032a06448c9.js contains all 5 %20 URLs and all 5 return 200 with exact sizes. If files are ever re-uploaded with clean names, change the URLs back. Browser check of the call video playing is RUNNING (task a68d129f) — result pending, do not claim video plays until it reports.
- BROWSER CHECK 2026-12-07 ~16:11–16:12 IST (task a68d129f): video STILL UNVERIFIED playing. Call overlay NEVER opened in the cloud browser — "Call karein" button demands mic permission, mic blocked, toast "Mic ki permission nahi mili" — so the video avatar (call-only) was unreachable. REAL FINDING: call flow is mic-gated — any user who denies mic can never see the video avatar at all. Proposed fix (needs SANNI's yes): open the call overlay without mic, show the video, start listening only when mic is allowed. Chat screen avatar is a still photo by design (video is call-only) — face pixel-identical while speaking, only status text + equalizer bars move. Chat works: "Hi" got a reply + auto speech. Minor: "Bolkar sunayein" click did not re-trigger speaking within 8s (single observation, not confirmed a bug). SANNI must verify the video on his phone (mic allowed).
- MIC-GATE FIX (commit 9c0c77bf, pushed 2026-12-07 ~16:15 IST, SANNI: "Theek karo jaldi"): call overlay now opens WITHOUT mic. startCall no longer gates on speechRecognitionSupported/checkMicrophone — overlay + greeting + video open immediately; mic checked in background; if mic missing/denied/unsupported, micUnavailable state (video keeps playing idle, status "Mic nahi mila — mic on karein", mic button retries via checkMicrophone). beginListening no longer endCalls on mic errors — sets mic-off state instead; endCall resets the flag. New locale keys chat.micUnavailable + chat.micRetry (hi/en, 1:1). Verified live: chunk page-0114e3b0c094c916.js contains "Mic nahi mila" + "idle%20.mp4". Browser re-check RUNNING (task 49c4ecca) — call should now open with mic blocked and the video should be observable; result pending.
- BROWSER RE-CHECK 2026-12-07 ~16:17–16:18 IST (task 49c4ecca): MIC-GATE FIX VERIFIED ✅ — call overlay opens immediately with mic blocked, shows "Mic nahi mila — mic on karein" in red, timer runs, call stays open. BUT VIDEO STILL NOT MOVING ❌ — big avatar watched 45s, face pixel-identical in every screenshot, no blink/breath/hair gesture. No black box or broken icon — clean still photo. Greeting audio also not heard (speaker control looked off; headless-browser audio is unreliable evidence — NOT confirmed a bug). Chat works ("Hi" replied instantly). Leading hypothesis: the cloud browser (headless Chromium) may lack the H.264 codec, so the <video> errors and the photo fallback shows — code + URLs verified live, so this needs a DOM-level check. Diagnostic RUNNING (task b6d8024c): (1) open the mp4 URL directly — does this browser play it? (2) inspect the <video> element in the call overlay (src, readyState, networkState, paused, currentTime twice, error, visibility). Result pending — do not claim the video works or is broken until that reports. SANNI's phone re-check (fully close + reopen tab, then call) still needed.
- DIAGNOSTIC 2026-12-07 ~16:19–16:20 IST (task b6d8024c): CONTRADICTS the previous check. Call opens fine, mic-off state as designed. The browser could NOT inspect any <video> element (no DOM/JS access) and its direct-mp4 test never ran (no second tab / URL not passed through — it guessed wrong URLs, 404). BUT its pixel sampling showed the avatar MOVING: 58–80% of face pixels changing across intervals, screenshots with the hand raised to the forehead in one frame and not in others — consistent with the hair video playing. The 16:17 check saw it frozen for 45s; this one saw movement. UNRESOLVED: whether the video plays — the two browser sessions disagree, and neither could read the <video> element's state. Decisive test is SANNI's phone (real Chrome + H.264). Do NOT claim the video works until his phone confirms it.
- HUMAN-MOTION POLISH (commit 16d81929, pushed 2026-12-07 ~16:22 IST): from Gemini's 4 tricks — (1) hair gesture now at RANDOM 8–22s gaps, not a fixed 12s clock; (2) crossfade 0.3s → 0.4s; (3) videos now explicit z-10 so no photo/glow can cover them. NOT done: ping-pong/reverse loop — browsers cannot play video backwards (playbackRate < 0 unsupported); a seamless loop needs the clip itself to start/end in the same pose (generation-time fix). Sentence-by-sentence lip pauses — needs rework of the speak() flow (one utterance per sentence + idle gaps) — later, after base video playback is confirmed. Mouse/touch parallax tilt — small polish, later.
- DEPLOY LIVE 2026-12-07 ~20:57 IST: Vercel deployment of commit 64557186 COMPLETED after ~15 min (status API: success; earlier checks showed "pending" for ~10 min — unusually slow, possibly a queued build). New live chunk page-43f31682a1cf6def.js (idle%20.mp4, facingMode) + new shared chunk 853-f748ad9284ec7f6a.js ("Call ki avadhi" timer string). Browser verification of the autoplay fix (task a6a9dc57, started 20:57 IST) never returned a handoff — result unknown; the decisive background signal (cafe vs beige during greeting) is still unverified.
- SETTINGS ALWAYS ENGLISH (2026-12-08 ~12:30 IST): SANNI: "Setting ka language humesha english rahna chahiye". Fix: app/settings/page.tsx now reads English strings directly via translate("en", …) — 26 call sites, tsc + build pass. My push 94d7e883 (12:30 IST) had its Vercel deploy CANCELED — superseded by the voice-call agent's commits d9d167b2 (same Settings change, 07:01:45Z) and ed9a5543 (07:03:59Z, call-screen chrome always in English: controls/statuses/timer/labels in English, her spoken words stay in the user's language). Latest deploy ed9a5543: Vercel SUCCESS, live; chat chunk is new (page-a9fe72d686e87171.js). **VERIFIED LIVE 2026-12-08 ~12:37–12:38 IST (task 35c222bc):** site switched to Hindi (HI pressed, chat in Roman Hinglish), yet /settings title is exactly "Settings" and every section is English — Account (Guest/Free/Profile), Language, Privacy, App/Capabilities, Voice and dictation, Avatar, Memory, Appearance (Light/Dark/System). Only Devanagari on the page is the "हिन्दी" language-option label itself (correct — it is the language's own name). DO NOT duplicate the voice-call agent's work: camera auto-on with the call was built + pushed by the call agent (SANNI confirmed "theek hai" 12:38 IST); its deploy/verification is the call's work. SANNI also said he will send a voice file to put on GitHub — NOT received yet; waiting for it.
- STALE SCHEDULED JOB (zaara-video-upload-check, ran 16:54 IST): worker verified all 5 videos live on Vercel (already known) and claimed it sent SANNI a Hindi reply — the side-chat transcript shows NO such message was delivered. The job's canned message ("Zaara hilti hui dikhni chahiye") was NOT posted: it would have been misleading, since the call still shows a still photo and the autoplay fix is not pushed yet. Nothing re-sent; SANNI already knows the videos are live and is waiting on the push approval.
- SECOND CAMERA (commit 0ebd1cbf, pushed 2026-12-07 ~16:27 IST): front-camera toggle in the call overlay (📷 button next to Mic). OFF by default; tap → permission prompt → small self-view preview bottom-right; tap again or end call → tracks stop. Stream stays on the device, nothing recorded/uploaded. HONEST BOUNDARY: this shows the USER to themself (video-call style) — Zaara does NOT actually see/understand the feed yet; that needs vision AI (sending frames to a vision model), which is the next step, not this preview. New locale keys chat.camera/cameraOn/cameraOff/cameraLive/cameraDenied (hi/en 1:1).
- FULL SELF-CHECK 2026-12-07 ~16:31–16:32 IST (task 8081c7ef, SANNI: "Khud check karo sab proper work kar raha hai"): PASS — page load ✅, call opens without mic ✅ ("Mic nahi mila — mic on karein"), Camera button + denial note ✅ ("Camera ki permission nahi mili", call stable, no crash), text chat ✅ ("Hi" → context-aware reply in ~10s, thinking + speaking statuses), chips/input/avatar ✅. FAIL — video avatar STILL ❌ (30s, pose/eyes/smile/hand/hair identical). MINOR — (a) no call timer in the overlay (code has no timer element; the 16:17 report's "timer" was a misread — timer is a missing feature, offer to add); (b) transient white-rectangle glitch over the face for the first ~15s after opening the call (resolved on its own; cause unknown — possibly photo/video buffering placeholder). Code re-read 16:32: VideoAvatar logic is correct (videos render unconditionally, z-10 above photo, %20 URLs live, play() called) — leading hypothesis remains: the cloud browser (headless Chromium) cannot decode H.264, so every <video> errors → photo fallback. Decisive test RUNNING (task 92f66338): open the mp4 URL directly — if it does not play, codec confirmed and the fix is a WebM (VP9) fallback source; if it plays, the bug is in the page/code and needs deeper digging. SANNI's phone has NOT tested the current deploy (0ebd1cbf) yet — his last check was 16:24, before the retry push.
- VIDEO UPLOAD SAGA 2026-12-07 ~15:35–15:51 IST (verified from GitHub commits, NOT from chat): SANNI's single video is a 10.1s 1080x1920 (9:16) close-up of Zaara — same face, pink shirt, gentle idle movement (head tilt/smile, no talking) — i.e. the IDLE clip. He first uploaded it to the repo ROOT as "Untitled 2026-12-07 15.22.28.mp4" (10.8 MB, cb526c63), then created an empty videos/idle.mp4 (9ec16528) and uploaded the same file into root-level videos/ (61b06049). After Muse's message he DELETED that whole videos/ folder (d04a8f12, 15:51 IST) — right cleanup, but now NO mp4 is in the repo at all; public/avatar/videos/ has only .gitkeep. TWO problems with his original file: (1) wrong folder + wrong name (code looks only for public/avatar/videos/idle.mp4); (2) codec HEVC/H.265 — Chrome on Android usually cannot play HEVC in <video>, so it would silently fall back to the photo and he would think the upload failed. FIX PREPARED: same clip transcoded to H.264 (libx264, 1080x1920, 10s, 5.5 MB, frame-verified identical) saved as ~/workspace/your_files/zaara-idle.mp4 — ready for him to download and upload to public/avatar/videos/ as idle.mp4. Circle-crop checked: in the square call frame the face (eyes ~30%, mouth ~50% of height) sits fully inside the visible 22–78% band — no re-generation needed. Live check 15:56 IST: /chat 200, chat JS bundle already contains all 5 avatar/videos/*.mp4 paths (VideoAvatar code LIVE), /avatar/videos/idle.mp4 404 (expected — file not uploaded yet). Next: he uploads zaara-idle.mp4 → Vercel redeploys (~1–2 min) → verify live in call mode on his phone.
Rejected names: Arena, Varina/Vadhina, Sitara, Aira, Simran, Meera, Zara.
Started 2026-12-07 morning in side chat "Build a website app" after SANNI shared the Sitara anime reel — despite the earlier deferral (build after GitaTalk earns).

## Repo
GitHub: sannikumar91898-bot/Zaara-Your-smart-personal-AI-assistant-for-daily-tasks-automation-and-productivity.- — only README pushed so far. Rename to just `Zaara` suggested (SANNI-side, in GitHub Settings).

## Local V1 — ~/workspace/zaara/
- 62 files, Next.js + TypeScript, tsc 0 errors, production build passes.
- Home, Chat, Login, Profile, Settings, About, Help; 11 components; 6 APIs (chat, voice, memory, login, user, health); hi + en locales, no hardcoded language; photo avatar public/avatar/zaara-face.webp (one face everywhere).
- Chat: Groq with retry (openai/gpt-oss-120b default since 2026-12-07 — llama-3.1-8b-instant was retired for Free accounts on 2026-08-16), honest offline reply without a key, no fake answers.
- Voice: browser mic + speech, free, no cloned voice of any real person.
- Memory: local-first, on the user's device.
- Free-only V1: no price, no payment, no Live2D/video avatar yet.

## Pro upgrade + 3 gaps fixed 2026-12-07 ~12:15 IST, re-verified
1. Emergency reply now wired (was only in lib/safety.ts, unused): emergency → 112 + nearest hospital, in Hindi and English, in both route.ts and ChatBox.tsx.
2. Everyday distress now gets the gentle support reply instead of going to Groq/offline generic.
3. Stop button now really cancels: AbortController in lib/chat.ts sendChat, abort + stopSpeaking() in ChatBox, AbortError is not shown as a failure.
4. Resume now uses loadActiveSession() + saveActiveSessionId() — the session the user was last in, not just the most recently updated one. newChat() now persists the active id too.
Verified: tsc 0 errors, `npm run build` pass, local server tests on port 3107 — emergency hi/en → 112, support hi → gentle reply, self-harm → Tele MANAS 14416, normal hi → honest offline reply, / /chat /api/health → 200.

## GitHub push DONE 2026-12-07 ~12:20 IST
- 62 files pushed to main, commit 72448110, verified live on GitHub (components/ + robots.ts read back).
- 3 buggy files deleted after push: " .env.example", " .eslintrc.json", "app/.env.example" (commits 7a8d7f0d, 882b8116, 0a51cf7d). Root now clean, 16 items, correct .env.example + .eslintrc.json.
- Avatar photo public/avatar/zaara-face.webp UPLOADED by SANNI 2026-12-07 ~12:35 IST, verified byte-by-byte — full 310 KB real photo on GitHub, same as local. GitHub part now complete.

## Groq signup BLOCKED 2026-12-07 ~12:42 IST
- SANNI tried Groq signup: `signup_blocked`, Ref 63f8b4bcd4c847d5bac4cf058c64322e. No Groq key exists — Muse has no key to give; each key is made in the user's own Groq account.
- Fix paths: try another signup method (Google ↔ GitHub ↔ email), VPN off / mobile data, or mail support@groq.com with that Ref number.

## Gemini backup PREPARED locally 2026-12-07 ~12:47 IST (NOT pushed yet)
- Code ready in ~/workspace/zaara/ only: lib/config.ts adds GEMINI_CONFIG (gemini-3.5-flash-lite — the model Google auto-routes retired gemini-2.5-flash to since 2026-12-01), app/api/chat/route.ts tries Groq first, then Gemini, then honest offline/busy reply; .env.example adds GEMINI_API_KEY / GEMINI_MODEL.
- Verified: tsc 0 errors, `npm run build` pass, smoke test port 3109 with a dummy Gemini key returns calm Hindi busy reply (no crash), / and /api/health 200.
- Gemini key steps (free, no card): aistudio.google.com → Get API key → Create API key → copy `AIza…` key at once. Key goes in Vercel env as GEMINI_API_KEY, NEVER in chat. Needs SANNI's yes to push these 3 changed files to GitHub.

## Still NOT live
- No Groq free key yet (SANNI will take it later — his call, 2026-12-07 ~12:20 IST: complete everything first, key later).
- No Vercel deploy: create_git_project tried 2026-12-07 ~12:25 IST, failed 403 — Vercel connector has no permission to create a project. create_deployment with gitSource tried ~12:48 IST, same 403. CLI fallback also not available (no real Vercel CLI, no ~/.vercel, no VERCEL_TOKEN, npx download timed out). SANNI must import the repo himself in the Vercel dashboard (Add New > Project > Import from GitHub), or grant permission. Key is NOT needed for deploy — site runs with honest offline chat until the key is added.
- Final local verification 2026-12-07 ~12:49 IST: tsc 0 errors, `npm run build` pass (7 pages + 6 API routes). Extra viewing PNGs removed from public/avatar — only zaara-face.webp remains.
- Next steps: (1) correct GitHub login in the card → avatar uploads; (2) SANNI imports repo in Vercel → live site; (3) Groq free key later → live AI chat.

## LIVE 2026-12-07 ~13:03 IST — SANNI deployed it himself from Vercel dashboard
- Live URL: https://zaara-your-smart-personal-ai-assist.vercel.app (long auto-filled project name — NOT "zaara-ai"; zaara.vercel.app itself belongs to someone else's "Zaara Gold" food site, verified live).
- Verified live 13:03 IST: /chat loads ("Chat with Zaara"), avatar image serves via Next optimizer; /api/health returns {"ok":true,"app":"Zaara","version":"1.0.0","chatServiceConnected":false} — false because no GROQ_API_KEY env is set yet.
- Live build is GitHub main at deploy time (includes gpt-oss-120b model fix); Gemini backup code is still local-only, NOT in the live deploy.
- Remaining: SANNI pastes his saved Groq key in Vercel Settings > Environment Variables as GROQ_API_KEY, then Redeploy → live AI chat. Optional: Gemini backup push (needs his yes).

## ChatGPT-style redesign LIVE-push 2026-12-07 ~13:14 IST (commit 09ced2e1)
- Dark chat screen exactly like ChatGPT app: #212121 background, top bar (hamburger + avatar/name + phone button), centered avatar + greeting + suggestion chips on empty state, user bubbles right / assistant plain text left, sticky bottom pill composer with disabled + (honest "coming soon"), working mic, pink send/stop.
- Call mode: top phone button starts continuous voice loop (listen → send → speak → listen); call card with 3 working controls — Speaker (Zaara's voice on/off), Mic (mute/unmute), red End Call. Safety replies still apply in calls.
- Sidebar: dark drawer with real saved-chat history (tap to resume), live search, See all, New Chat, links to real pages only (Settings/Profile/Help/About). No fake Images/Library/Projects items.
- Verified by me before push: tsc 0 errors, build pass, local /chat 200, / 200, /api/health ok, locales 183/183 synced. Vercel auto-deploys from GitHub main — SANNI to test the call on his phone; if the call has any problem, I will check ChatGPT's voice UI in the browser and fix it (his instruction).
- Gemini backup code still local-only, NOT pushed.
- SANNI's workflow for Zaara (same as GitaTalk): he gets code from Google/Gemini, Muse audits it, then he pushes. He was told to ask Gemini only for the live-chat Groq fix — but that part was already built, and the Gemini reply he pasted had no code at all, only git commands that cannot run (no git repo in ~/workspace/zaara/) and a wrong model in the commit message.

## After the redesign — 3 more pushes, all verified on GitHub main 2026-12-07 ~13:30 IST
Head is now **223cb7e** (verified live on github.com/commits/main — all three pushes really landed):
1. **b35b3e9** "Call starts with Zaara speaking the greeting first, then listening" (~13:16 IST) — call button now makes Zaara speak "Namaste! Main Zaara hoon..." first, then listen. SANNI's words: "Call karte hee avatar se baat hone lage".
2. **7ab3b63** "Avatar full-screen option in call mode, avatar stays on top" (~13:18 IST) — fullscreen button on the call card, avatar stays at the top like SANNI's screenshot.
3. **223cb7e** "ChatGPT-style voice: full-screen call overlay, chip row fills composer, plus menu with Start Voice" (~13:23 IST) — built AFTER checking ChatGPT in the browser (SANNI's instruction: "Pahle tum chat gpt ko achha se browser me dekho"): call now opens as a full-screen overlay (big avatar, "Talking with Zaara"-style header, ✕ to close, keyboard button back to typing), suggestion chips are small round buttons that fill the composer instead of sending, "+" menu works with "Voice se baat karein" (photo/file honestly "coming soon"). Honest note given to SANNI: logged-out browser ChatGPT voice shows no Speaker/Mic/End Call buttons (only "Tap to talk") — those 3 stay because they are in his phone-app screenshot.
- **Memory/persona untouched — SANNI's explicit order** (~13:23 IST: "Sirf dimaag memory hum ne jaysa bola tha wesa rahega"): only design files changed; lib/chat.ts, lib/safety.ts, lib/persona.ts, lib/memory, lib/voice.ts NOT touched. Zaara stays warm, replies in the user's language, remembers name/past chats, never fakes answers. Design ChatGPT-like, brain still SANNI's Zaara.
- Live check 2026-12-07 ~13:24 IST (last message to SANNI): home + chat load, full-screen call + greeting-first + 3 controls + chips + "+" menu all live, latest code on GitHub. **Still pending, all SANNI-side: (1) he tests a real call on his phone; (2) he pastes his saved key in Vercel as GROQ_API_KEY + Redeploy — /api/health still chatServiceConnected:false, so live chat gives only the honest offline reply until then; (3) Gemini backup decision — options widget (widget-06ca6a49) still unanswered.**

## 2026-12-08 ~12:31-12:34 IST — Settings + call controls ALWAYS English (SANNI, voice call)

- **Settings page** (`app/settings/page.tsx`): all 25+1 strings now read English
  directly via `translate("en", ...)` — Hindi site locale par bhi Settings
  English dikhega. Commit `d9d167b2`. tsc 0 errors, build pass.
- **Call-screen chrome** (`components/ChatBox.tsx`): 34 control/status strings
  + `callStatus` (Listening/Thinking/Speaking/Mic unavailable) now always
  English via local `ce()` helper. Speaker, Mic, Camera, End Call, timer,
  "Talking with Zaara", Back to typing — sab English. Her spoken words /
  subtitles user ki language mein hi rehte hain. Commit `ed9a5543`.
  tsc 0 errors, build pass.
- **Deploy**: Vercel dono commits deploy kar raha hai (pending ~12:34 IST).
  Live check pending — deploy complete hote hi Settings (Hindi locale) +
  call controls English verify karna hai.
- **Audit findings (SANNI ki list se)**:
  - "Get Plus" / "Temporary Chat" Zaara ke code mein hain hi nahi (ye
    ChatGPT ke options hain) — hatane ko kuch nahi.
  - Three-dot (⋮) menu pehle se hai: Clear chat, Call, Settings, Help.
    Image / Image Library / Customize / Project / Remote / Explore Zaara
    mein features hi nahi hain — fake button nahi banaye (no-fake-buttons rule).
  - Mic call khulte hi auto-connect hota hai; camera ek tap par (📷).
    Camera ko call ke saath auto-on karna hai ya nahi — SANNI se poochna hai
    (privacy: browser phir bhi permission poochhega).
- **Video avatar autoplay fix** (commit `64557186`, live 2026-12-07 20:57 IST):
  video movement + timer ka live verification ABHI BHI pending hai.

## 2026-12-08 ~12:36 IST — Camera auto-on (SANNI, voice call)

- Call khulte hi front camera apne aap chalu ho jata hai (`startCamera()`
  in `startCall`, background me, greeting ke saath). Permission ek baar
  browser poochhega; nahi mili to sirf note, call chalti rahegi. 📷 button
  se ab bhi band/chalu kar sakte hain. Commit `e76fbfc6`. tsc 0 errors,
  build pass, pushed. Vercel deploy pending.
- HONEST BOUNDARY (SANNI ko bataya): camera on hone se user ka video
  Zaara ki screen par dikhega (self-view), lekin Zaara ko abhi bhi SAMAJH
  nahi aayega ki user kya kar raha hai / kaisa hai. Uske liye vision AI
  chahiye (camera frame ko model ko bhejna) — woh abhi bana nahi hai.
  Agla step SANNI bataye to banega.
- SANNI ek voice bhej rahe hain ("ruko, voice de raha hoon") — aane par
  GitHub par daalna hai. NOTE: audio file binary hai, snapshot push se
  binary nahi jata — GitHub web se upload karna hoga (jaise videos kiye
  the), steps SANNI ko batane hain.

## 2026-12-08 ~13:00 IST — Gmail connect (SANNI, voice call)

- **APPROVED: Gmail pehle.** User apna Google account khud connect karega;
  SANNI (site owner) ko users ke email ka access NAHI milega — tokens
  sirf user ke device (localStorage) par rehte hain, server kabhi store
  nahi karta, kabhi log nahi karta. Tradeoff lib/gmail.ts me likha hai.
- **OAuth:** `app/api/gmail/auth` (GET → Google consent, scopes
  gmail.readonly + gmail.send, access_type=offline, prompt=consent,
  state cookie CSRF check) + `app/api/gmail/callback` (GET → code
  exchange server-side, phir ek chhota HTML page tokens ko browser ke
  localStorage me daalta hai aur URL ko /settings par saaf kar deta hai).
  Bina env vars ke auth 503 JSON error deta hai (crash nahi).
- **API proxy:** `app/api/gmail/messages` (GET inbox list, POST send;
  token Authorization header se aata hai) + `app/api/gmail/refresh`
  (refresh token se naya access token). Gmail calls ek jagah hain
  (lib/gmail-server.ts) — proxy aur chat route dono wahi use karte hain.
- **Voice-first + dual control:** user bolkar bhi ("mere naye email
  dikhao" / "rahul@gmail.com ko mail bhejo kal meeting hai") aur button
  se bhi Gmail chala sakta hai — kabhi voice-only nahi. Chat route
  (lib/gmail-actions.ts + lib/gmail-intents.ts) token ke saath aane par
  inbox padhta hai ya draft banata hai; bina token ke imaandari se
  "connected nahi hai" batata hai, kabhi fake inbox/sent nahi.
- **CONFIRMATION RULE (SANNI):** padhna/listing bina confirmation ke;
  bhejna/delete/archive/post HAMESHA confirmation ke baad. Send flow:
  pehle draft + "Bhej dun?" (reply + composer ke upar Bhej do/Cancel
  bar), user ke "haan" (voice) ya tap par hi bhejta hai; "nahi" par
  cancel; naya topic aane par purana draft drop ho jata hai.
- **Settings:** "Connected accounts" section (hamesha English) — Gmail
  row: Connect (→ /api/gmail/auth), connected hone par email + Disconnect
  (tokens clear). Koi fake button nahi.
- **Env (sirf placeholders):** GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
  (.env.example). Redirect URI:
  https://zaara-your-smart-personal-ai-assist.vercel.app/api/gmail/callback
  (NEXT_PUBLIC_SITE_URL se derive hota hai, nahi to request origin se).
- **Roadmap (SANNI):** Google pehle (Gmail, Drive, Sheets, Docs,
  Calendar, Slides — ek login), phir Microsoft 365, Canva, Slack, Notion,
  Asana, Figma, GitHub; WhatsApp + Instagram baad me REAL connect ke
  roop me — kabhi fake/disabled button nahi. YouTube usi Google login se
  baad me; Spotify/Telegram possible.
- **SANNI-side pending:** Google Cloud Console me free OAuth client
  banana (Gmail API enable + redirect URI add) aur GOOGLE_CLIENT_ID +
  GOOGLE_CLIENT_SECRET Vercel env me daalna + redeploy. Tab tak Connect
  button 503 dikhayega (by design — crash nahi).
