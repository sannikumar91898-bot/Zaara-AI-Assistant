# NASA SW cache fix
Live evidence: /api/nasa configured:true after 4b096aa3, yet browser chat still fal photo-upload after hard refresh x3.
Root cause: service worker update fetched via HTTP cache, no explicit update/controller reload; old client bundle kept serving. Server code correct.
Fix: CACHE zaara-shell-v3, register updateViaCache none + reg.update(), one guarded controllerchange reload, ChatBox explicit detectNasaCommand veto before fal.

Pushed: commit 3e64da50 (parent 4b096aa3), 2026-12-13. Stamp rides next push.
