// PERF guard 2026-12-12: INP fixes must not silently regress.
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const chat = read("components/ChatBox.tsx");
const msg = read("components/Message.tsx");
const stage = read("components/AvatarStage.tsx");
const css = read("app/globals.css");
const scene = read("components/MoodScene.tsx");
const glow = read("lib/mood-glow.ts");
const memory = read("lib/memory.ts");
const vision = read("lib/vision-frame.ts");
import { existsSync } from "node:fs";
const checks = [
  ["Message row memoised", msg.includes("export default memo(Message)")],
  ["Message text parse memoised", msg.includes("useMemo(() => renderMessageText(message.text)")],
  ["AvatarStage memoised", stage.includes("export default memo(AvatarStage)")],
  ["Preview cards memoised", chat.includes("const PagePreviewCard = memo(") && chat.includes("const MessagePagePreview = memo(")],
  ["History render cap", chat.includes("slice(-visibleCount)") && chat.includes("Show earlier messages")],
  ["Scene mood memoised", chat.includes("const scene = useMemo(")],
  ["fal photo scan memoised", chat.includes("const falPhotoPresent = useMemo(")],
  ["ShareModal lazy + mount-on-open", chat.includes('dynamic(() => import("@/components/ShareModal")') && chat.includes("{shareOpen && (")],
  ["Voice diagnostics lazy", chat.includes('dynamic(() => import("@/components/VoiceDiagnosticsPanel")')],
  ["Stream persist throttled 2s", chat.includes("streamPersistedAtRef.current > 2000")],
  ["Offscreen rows skip paint", css.includes("content-visibility: auto")],
  // Round 2 (2026-12-12): 525ms input delay, 0.1ms render — long tasks.
  ["Caption/interim paints coalesced", chat.includes("paintCallCaption") && chat.includes("paintCallInterim")],
  ["Call timer isolated", chat.includes("const CallTimer = memo(") && !chat.includes("setCallSeconds")],
  ["Mood sentiment idle-scheduled", chat.includes("scheduleIdle(") && chat.includes("feedMoodSentiment(callCaption")],
  ["World cue throttled + stable cueAt", chat.includes("worldCueAtRef") && !chat.includes("const worldCueAt = inCall ? Date.now()")],
  ["Vision encode async toBlob", chat.includes("canvasToJpegDataUrl") && vision.includes("pickVisionFrameAsync") && !chat.includes(".toDataURL(")],
  ["MoodScene memoised, no cue setNow", scene.includes("export default memo(MoodScene)") && !scene.includes("setNow(Date.now());\n    setHour")],
  ["Lip-sync var throttled", glow.includes("frameAt - lastTickAt < 33") && glow.includes("analyserBuffers")],
  ["Sessions cached + idle write", memory.includes("sessionsCacheRaw") && memory.includes("scheduleIdle")],
  ["Deletion writes immediately", memory.includes("const shrank") && memory.includes("flushSessionsWrite();")],
  // Smoothness (2026-12-15): optimistic + prefetch + skeleton.
  ["Optimistic user message persisted before fetch", chat.includes("persist(withUser)")],
  ["Typing dots while thinking", chat.includes("typing-dot")],
  ["Route prefetch settings/connectors idle", chat.includes('router.prefetch("/settings")') && chat.includes('router.prefetch("/connectors")')],
  ["Menu links prefetch + tap feedback", chat.includes("prefetch") && chat.includes("active:scale-95")],
  ["Skeleton loading settings/connectors/chat", existsSync(new URL("../app/settings/loading.tsx", import.meta.url)) && existsSync(new URL("../app/connectors/loading.tsx", import.meta.url)) && existsSync(new URL("../app/chat/loading.tsx", import.meta.url))],
  ["Error rollback: message kept + Retry affordance", chat.includes('setNotice("sendFailed")') && chat.includes("Retry") && chat.includes("const regenerate")],
  ["Thinking shimmer text lines, no layout shift", chat.includes("min-h-[64px]") && chat.includes("animate-pulse rounded-full bg-white/12")],
  ["Passive resize listener", chat.includes('addEventListener("resize", update, { passive: true })')],
];
let fail = 0;
for (const [name, ok] of checks) { console.log(`${ok ? "PASS" : "FAIL"} ${name}`); if (!ok) fail++; }
console.log(`${checks.length - fail}/${checks.length} perf checks passed`);
process.exit(fail ? 1 : 0);
