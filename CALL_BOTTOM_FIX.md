# Call Button Colours Fix (SANNI 2026-12-13: "Sirf botton calore")

Scope narrowed by SANNI: ONLY call control button colours/contrast.
Scene, petals, orb, background, avatar, glow, face — untouched.

Changed (components/ChatBox.tsx only):
- Speaker/Mic/Camera inactive: white/10 -> white/20 glass, ring white/30, icon pure white (readable over green/red scene).
- Labels: white/60 -> white/90 medium + shadow.
- End call: red kept + white ring for clear separation from red scene orb.
- Back to typing: dark glass black/55, semibold white, ring white/25.
- Buttons 56px, handlers/labels/aria/camera green dot unchanged.

Verify: check-call-bottom 7/7, tsc, build, UI-English, smoke.
Phone test after push: hard-refresh, call kholo, button colours saaf dikhne chahiye.

## Push stamp (local, rides next push)
Pushed 2026-12-13 with exoplanet upgrade, commit `42b396c25026ced5907f20794398d0a0cf695947` (parent `ef4beccb`), 12 files, blob SHA 3/3 verified, sync record 97 entries.
