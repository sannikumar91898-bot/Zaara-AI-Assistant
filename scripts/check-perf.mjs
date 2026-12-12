// PERF guard 2026-12-12: INP fixes must not silently regress.
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const chat = read("components/ChatBox.tsx");
const msg = read("components/Message.tsx");
const stage = read("components/AvatarStage.tsx");
const css = read("app/globals.css");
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
];
let fail = 0;
for (const [name, ok] of checks) { console.log(`${ok ? "PASS" : "FAIL"} ${name}`); if (!ok) fail++; }
console.log(`${checks.length - fail}/${checks.length} perf checks passed`);
process.exit(fail ? 1 : 0);
