"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { CSSProperties } from "react";
import AvatarBox from "@/components/AvatarBox";
import VideoAvatar from "@/components/VideoAvatar";
import AvatarStage from "@/components/AvatarStage";
import MoodScene, { useWorldScenesEnabled } from "@/components/MoodScene";
import { sceneMoodFromGlow } from "@/lib/world-scenes";
import { sceneMood, type SceneMood } from "@/lib/mood";
import { feedMoodSentiment, resetMoodGlow } from "@/lib/mood-glow";
import { MoodHalo, moodGlowVars, useMoodGlow, useMoodGlowEnabled } from "@/components/MoodGlow";
import Message from "@/components/Message";
// PERF 2026-12-12: share sheet + voice diagnostics load only when opened.
const ShareModal = dynamic(() => import("@/components/ShareModal"), { ssr: false });
import ChatSidebar from "@/components/ChatSidebar";
import MicButton from "@/components/MicButton";
import Loading from "@/components/Loading";
import { handleNameCommand, handleRememberCommand, makeAssistantMessage, makeUserMessage, networkErrorReply, sendChat, sessionTitle, toApiTurns, type SendChatResult } from "@/lib/chat";
import { addAutonomousLog, autonomousReply, loadAutonomousSetting, parseAutonomousCommand, saveAutonomousSetting } from "@/lib/autonomous";
import { handleFactsForMessage } from "@/lib/facts";
import { recallFactsForPrompt, saveFact } from "@/lib/db/memory";
import { getSession, startSession, upsertSession } from "@/lib/db/chat";
import { loadActiveSession, loadLastPhoto, loadLastPhotoAny, loadProfile, saveActiveSessionId, saveProfile } from "@/lib/memory";
import { loadGmailConnection } from "@/lib/gmail";
import { addSchedule, dueSchedules, loadSchedules, markScheduleRun, mirrorScheduleToServer, saveSchedules, saveStoredJobs, type WorkerJob } from "@/lib/workers";
import {
  BACKGROUND_LOOP_NOTE,
  SUPER_BRAIN_PHASE_LABELS,
  SUPER_BRAIN_PHASE_SPECIALIST,
  addPendingSuperBrainTask,
  loadPendingSuperBrainTasks,
  morningSummaryText,
  removePendingSuperBrainTask,
  updatePendingSuperBrainTask,
  type PendingSuperBrainTask,
  type SuperBrainPhase,
} from "@/lib/super-brain";
import { learnedSkillAnnouncement, loadLearnedSkills, markLearnedSkillUsed, saveLearnedSkill } from "@/lib/learned-skills";
import { recallResearchMemories, saveResearchMemory } from "@/lib/research-memory";
import {
  addResearchTopic,
  addTopicReply,
  detectSelfResearchCommand,
  dueResearchTopics,
  loadResearchTopics,
  recentResearchDigestLines,
  recordTopicUpdate,
  topicListReply,
  whatsNewReply,
  type ResearchTopic,
} from "@/lib/self-research";
import {
  addLabTopic,
  addLabTopicReply,
  detectScienceLabCommand,
  discoveryReportReply,
  dueLabTopics,
  labQueueReply,
  latestDiscoveryReport,
  loadLabTopics,
  pickLabTopic,
  recentDiscoveryDigestLines,
  recordLabRound,
  type LabTopic,
} from "@/lib/science-lab";
import { deleteChatEverywhere } from "@/lib/deletion";
import { addManualReading, addedReadingReply, detectSensorCommand, readingsSummaryReply, sensorStatusReply } from "@/lib/sensors";
import { accountReply, detectAccountCommand } from "@/lib/account-transfer";
import { memoryHealthReply } from "@/lib/memory-strength";
import { captureScreenFrame, detectScreenCommand, screenGuideReply, screenKidsReply, screenShareSupported } from "@/lib/screen-share";
import { startLiveScreen, decideScreenGuideRoute, zaaraNative, LIVE_SCREEN_WARNING_EN, LIVE_SCREEN_WARNING_HI, SCREENSHOT_GUIDE_EN, SCREENSHOT_GUIDE_HI, type LiveScreenHandle } from "@/lib/live-screen";
import { appOpenCompanionMessage, detectReminderCommand, reminderDigestLines, reminderReply } from "@/lib/daily-companion";
import { detectLifeModeCommand, lifeModeReply } from "@/lib/life-modes";
import { loadMemoryEntries, loadSessions } from "@/lib/memory";
import { buildLongMemory, clearLongMemory, detectLongMemoryCommand, loadLongMemory, longMemoryBuildReply, longMemoryRecallReply, longMemoryStatusReply, recallLongMemory } from "@/lib/long-memory";
import { buildDocument, clearDocuments, detectDocumentCommand, documentFromChat, documentReply, downloadDocument, loadDocuments, saveDocument } from "@/lib/documents";
import { codingReply, detectCodingCommand } from "@/lib/coding-sandbox";
import { buildTravelPlan, cheapEngineReply, connectorStatusReply, detectFutureDoorCommand, emailLoginReply, extensionReply, playStoreReply, pushReadiness, pushReply, travelReply, videoUnderstandReply } from "@/lib/future-doors";
import { isPracticeCommand, runPracticeRound } from "@/lib/virtual-practice";
import { detectStudioCommand, studioReply } from "@/lib/studio";
import { detectStudio2Command, studio2Reply } from "@/lib/studio2";
import { keyboardInsetPx, permissionHelp, requestScreenWakeLock, WAKE_LOCK_UNSUPPORTED_NOTE, type WakeLockHandle } from "@/lib/mobile";
import {
  ancientLanguageReply,
  bioacousticsReply,
  conlangCommandReply,
  detectConlangCommand,
  isAncientLanguageQuestion,
  isBioacousticsQuestion,
} from "@/lib/conlang";
import { decide, logDecision } from "@/lib/decision-engine";
import { AUDIENCE_MODE_INFO, examplesForMode, looksLikeChildMessage, normalizeAudienceMode, type AudienceMode } from "@/lib/audience";
import type { GmailPendingSend } from "@/lib/gmail";
import { gmailCancelledReply, isGmailAffirmation, isGmailRefusal } from "@/lib/gmail-intents";
import { checkSafetyDetail, selfHarmReply, supportReply } from "@/lib/safety";
import {
  detectEarlyWarning,
  detectEmergency,
  detectMedicalIntent,
  earlyWarningReply,
  isPrescriptionRequest,
  kidsMedicalReply,
  loadTriageState,
  medicalClarifyReply,
  medicalEmergencyReply,
  needsTriageQuestions,
  prescriptionRefusalReply,
  saveTriageState,
  clearTriageState,
  triageQuestionsReply,
} from "@/lib/medical";
import {
  financialDecisionRefusalReply,
  isFinancialDecisionRequest,
  isLegalVerdictRequest,
  legalVerdictRefusalReply,
} from "@/lib/domain-router";
import { CALL_SILENCE_MS, SentenceSpeaker, browserVoiceInfo, checkMicrophone, createSilenceTrigger, isServerVoiceBusy, isServerVoiceDown, lastMeasuredDownloadBytesPerSecond, shouldBargeIn, speak, speechRecognitionSupported, startListening, stopSpeaking, unlockVoiceAudio, voiceMessage } from "@/lib/voice";
import { voiceDiagBeginReply, voiceDiagLog } from "@/lib/voice-diagnostics";
import { startGeminiLiveCall, type GeminiLiveCall } from "@/lib/gemini-live";
import { liveCallEnabled } from "@/lib/gemini-live-core";
const VoiceDiagnosticsPanel = dynamic(() => import("@/components/VoiceDiagnosticsPanel"), { ssr: false });
import type { SilenceTrigger } from "@/lib/voice";
import { hapticError, hapticSend, hapticSuccess } from "@/lib/haptics";
import type { ListeningHandle, VoiceErrorCode } from "@/lib/voice";
import { stateFromConversation } from "@/lib/avatar/voice-sync";
import { speakingVisualMs } from "@/lib/avatar/animation";
import { translate, useLanguage } from "@/lib/i18n";
import { assistantDisplayName, greetingFor, isDetailedRequest } from "@/lib/persona";
import { firstNameOf } from "@/lib/names";
import { extractUrls, extractYouTubeId, normalizePreviewUrl, type PagePreview } from "@/lib/browse";
import { detectFalIntent, mentionsPhoto, type FalKind } from "@/lib/fal-intent";
import { detectNasaCommand } from "@/lib/nasa-intent";
import { falProgressText, falRetryText, falTimeoutText } from "@/lib/fal-progress";
import { liveVisionFramePlan, pickVisionFrameAsync, visionFrameByteSize, visionFramePlan } from "@/lib/vision-frame";
import { scheduleIdle } from "@/lib/idle";
import { FAL_CONFIG, PEHCHAN_LINE } from "@/lib/config";
import type { AssistantTone, AvatarState, ChatMessage, ChatSession, Locale, UserProfile } from "@/lib/types";
import { salaamFor } from "@/lib/time-greeting";

type NoticeKind = "sendFailed" | "stopped" | "callUnavailable" | "info" | null;

/** Ambient call background — Zaara's mood, fully automatic. The glow hue
 *  follows her scene mood (warm = rose/gold, playful =
 *  violet/pink, calm = teal/blue, angry = ember red); the motion follows
 *  her call state (idle = calm breath, listening = gentle pulse,
 *  thinking = slow drift, speaking = warm rhythmic pulse). There is NO
 *  user control for this — no toggle, no Settings row — it changes by
 *  itself. The colours travel as CSS variables so the hue can crossfade
 *  over ~2s (see .ambient-tone in globals.css); the motion is a slow
 *  keyframe animation, never a flash. prefers-reduced-motion kills the
 *  pulsing (static soft glow). */
const AMBIENT_TONES: Record<SceneMood, { glow: string; core: string; side: string }> = {
  warm: { glow: "rgba(244, 114, 182, 0.55)", core: "rgba(251, 191, 36, 0.32)", side: "rgba(244, 114, 182, 0.10)" },
  playful: { glow: "rgba(167, 139, 250, 0.55)", core: "rgba(244, 114, 182, 0.32)", side: "rgba(167, 139, 250, 0.10)" },
  calm: { glow: "rgba(45, 212, 191, 0.50)", core: "rgba(96, 165, 250, 0.32)", side: "rgba(45, 212, 191, 0.10)" },
  angry: { glow: "rgba(239, 68, 68, 0.55)", core: "rgba(249, 115, 22, 0.32)", side: "rgba(239, 68, 68, 0.12)" },
};

const AMBIENT_ANIMATION: Record<AvatarState, string> = {
  idle: "animate-ambient-idle",
  listening: "animate-ambient-listen",
  thinking: "animate-ambient-think",
  speaking: "animate-ambient-speak",
};

/** One row of the chat ⋮ menu: icon, title, optional subtitle — like the ChatGPT app. */
function TopMenuItem({
  icon,
  title,
  subtitle,
  onClick,
  disabled,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition hover:bg-white/10 active:bg-white/10 disabled:opacity-50"
    >
      <span aria-hidden className="w-6 shrink-0 text-center text-xl">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-[#ececec]">{title}</span>
        {subtitle && <span className="block truncate text-xs leading-4 text-[#9a9a9a]">{subtitle}</span>}
      </span>
    </button>
  );
}

/** Same row, but a real link (Settings, Help). */
function TopMenuLink({
  icon,
  title,
  href,
  onNavigate,
}: {
  icon: string;
  title: string;
  href: string;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      prefetch
      onClick={onNavigate}
      className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition hover:bg-white/10 active:scale-[0.98] active:bg-white/10"
    >
      <span aria-hidden className="w-6 shrink-0 text-center text-xl">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-[#ececec]">{title}</span>
      </span>
    </Link>
  );
}

/**
 * The heart of Zaara — chat, avatar, voice and memory in one screen.
 * Messages are saved on this device as the conversation grows.
 *
 * Dark, ChatGPT-app look, scoped to this screen only: pure black
 * background, centred content, suggestion chips, and a pill composer
 * pinned to the bottom. The rest of the site keeps its light theme.
 */
/* ------------------------------------------------------------------ */
/* In-app browser preview card                                        */
/* ------------------------------------------------------------------ */

/**
 * What Zaara's browser power looks like in chat — a RICH preview card
 * (big-platform standard, Zaara's own pink identity, no one else's
 * branding): large thumbnail, favicon + domain, bold title, 2-line
 * description, clean borders/shadows. Tap the card to open the full
 * Zaara Browser view (/browser); "Browser me kholo" opens the URL in
 * the USER's own browser in a new tab (window.open — Zaara never
 * controls it). For a YouTube video, an embedded youtube-nocookie
 * player plays it right inside Zaara, full-screen allowed.
 * When the message only carries a pasted YouTube link (no server
 * preview yet), the card still shows the player + open button — the
 * player itself shows YouTube's own title/thumbnail.
 */
const PagePreviewCard = memo(function PagePreviewCard({
  preview,
  url,
  locale,
}: {
  preview?: PagePreview;
  url?: string;
  locale: Locale;
}) {
  const router = useRouter();
  const openUrl = preview?.url ?? url;
  // Card labels are UI chrome, always English (SANNI 2026-12-11).
  // Hooks must run before any early return (rules-of-hooks).
  const [playVideo, setPlayVideo] = useState(false);
  // Site links start as a SMALL preview card (favicon + host + title
  // + one-line summary) — tap to expand to the big card, Muse-style.
  // YouTube keeps its thumbnail-first player as the small preview.
  const [expanded, setExpanded] = useState(false);
  // A thumbnail that failed to load must never leave a black box —
  // fall back to a title placeholder instead (see below).
  const [thumbFailed, setThumbFailed] = useState(false);
  if (!openUrl) return null;
  const videoId = preview?.video?.videoId ?? extractYouTubeId(openUrl);
  const title = preview?.video?.title ?? preview?.title ?? (videoId ? "YouTube video" : openUrl);
  const summary = preview?.description ?? preview?.text?.slice(0, 220);
  // Thumbnail first: the real YouTube thumbnail (oEmbed, or the
  // standard i.ytimg.com URL for the video id) or the page's og:image
  // is always shown, so the card never looks like a black box while
  // the player loads. The iframe only mounts after the user taps play.
  const thumbnail = thumbFailed
    ? undefined
    : (preview?.video?.thumbnail ??
      preview?.image ??
      (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : undefined));
  const host = (() => {
    try {
      return new URL(openUrl).hostname.replace(/^www\./, "");
    } catch {
      return openUrl;
    }
  })();
  const favicon = host ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32` : undefined;
  const openInBrowser = () => router.push(`/browser?url=${encodeURIComponent(openUrl)}`);

  // Compact small-preview card for a site link — tap to expand to the
  // full card below. (Videos skip this: their thumbnail IS the small
  // preview, and tapping play expands to the player.)
  if (!videoId && !expanded) {
    return (
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#1e1e1e] shadow-lift">
        <button type="button" onClick={() => setExpanded(true)} aria-label={title} className="block w-full p-4 text-left">
          <span className="mb-1.5 flex items-center gap-1.5">
            {favicon && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={favicon} alt="" className="h-4 w-4 shrink-0 rounded-sm" onError={(e) => ((e.target as HTMLImageElement).style.display = "none")} />
            )}
            <span className="truncate text-xs font-medium text-[#9a9a9a]">{host}</span>
          </span>
          <span className="block truncate text-[16px] font-semibold leading-snug text-[#ececec]">{title}</span>
          {summary && <span className="mt-1 block truncate text-sm leading-relaxed text-[#b4b4b4]">{summary}</span>}
          <span className="mt-2 block text-xs font-medium text-[#c9a7e8]">
            ▼ Tap to expand
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#1e1e1e] shadow-lift">
      {videoId ? (
        playVideo ? (
          <div className="aspect-video w-full bg-black">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
              title={title}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPlayVideo(true)}
            aria-label={`Play video: ${title}`}
            className="relative block aspect-video w-full overflow-hidden bg-black"
          >
            {thumbnail ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumbnail} alt="" onError={() => setThumbFailed(true)} className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#3a0d0d] via-[#1e1e1e] to-black px-6 text-center">
                <span className="text-sm font-medium leading-snug text-[#ececec]">{title}</span>
                <span className="text-xs text-[#b4b4b4]">
                  Tap to play the video
                </span>
              </span>
            )}
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-2xl text-white shadow-lg">
                ▶
              </span>
            </span>
          </button>
        )
      ) : thumbnail ? (
        <button type="button" onClick={openInBrowser} aria-label={title} className="block w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbnail} alt="" onError={() => setThumbFailed(true)} className="aspect-[16/9] w-full object-cover" />
        </button>
      ) : null}
      <div className="p-4">
        <button type="button" onClick={openInBrowser} className="block w-full text-left">
          <span className="mb-1.5 flex items-center gap-1.5">
            {favicon && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={favicon} alt="" className="h-4 w-4 shrink-0 rounded-sm" onError={(e) => ((e.target as HTMLImageElement).style.display = "none")} />
            )}
            <span className="truncate text-xs font-medium text-[#9a9a9a]">{host}</span>
          </span>
          <span className="block text-[16px] font-semibold leading-snug text-[#ececec]">{title}</span>
          {summary && <span className="mt-1.5 block line-clamp-2 text-sm leading-relaxed text-[#b4b4b4]">{summary}</span>}
        </button>
        {preview?.links?.length ? (
          <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
            {preview.links.slice(0, 3).map((l) => (
              <li key={l.href} className="truncate text-xs">
                <button
                  type="button"
                  onClick={() => router.push(`/browser?url=${encodeURIComponent(l.href)}`)}
                  className="truncate text-left text-sky-300 hover:text-sky-200"
                >
                  {l.title}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-3.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={openInBrowser}
            className="flex min-h-[44px] items-center rounded-full bg-[#7448a6] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#5f3a8c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            🌐 Open in Zaara Browser
          </button>
          <button
            type="button"
            onClick={() => window.open(openUrl, "_blank", "noopener,noreferrer")}
            className="flex min-h-[44px] items-center rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            Open in browser ↗
          </button>
          {!videoId && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="flex min-h-[44px] items-center rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
            >
              ▲ Collapse
            </button>
          )}
        </div>
      </div>
    </div>
  );
});

/** The preview card for one chat message: its open_page result, or a YouTube link inside its text. */
const MessagePagePreview = memo(function MessagePagePreview({
  message,
  locale,
  allowFallback,
}: {
  message: ChatMessage;
  locale: Locale;
  /**
   * True only when this message is the designated fallback owner for
   * its video (computed in ChatBox: exactly ONE embed per video per
   * chat). A message whose video the server already previewed — or
   * that an earlier message already covers with a fallback — never
   * renders a second, identical card.
   */
  allowFallback?: boolean;
}) {
  if (message.pagePreview) {
    return <PagePreviewCard preview={message.pagePreview} locale={locale} />;
  }
  if (!allowFallback) return null;
  // FIX3 (live failure 2026-12-10): the round-2 dedupe keyed ONLY on
  // pagePreview.video.videoId, so any preview that ever arrived
  // without a video id (or any stale client chunk without the dedupe
  // at all) let this fallback fire a second, generic embed next to
  // the server's titled one. The owner set in ChatBox now keys on
  // video id AND normalised URL, and allows only the first message
  // carrying a video to own its fallback — so this branch can never
  // duplicate a card, whatever shape the preview arrives in.
  const urls = extractUrls(message.text ?? "");
  const ytUrl = urls.find((u) => extractYouTubeId(u) !== null);
  if (!ytUrl) return null;
  return <PagePreviewCard url={ytUrl} locale={locale} />;
});

/**
 * Newest photo the user attached in this chat (data URL), if any.
 * LIVE FIX 2026-12-10: the fal trigger used to need the photo and the
 * words in the SAME message — but people upload the photo, hit send,
 * and only then type "video banao". That follow-up message has no
 * attachment, so the trigger missed and the LLM answered that she
 * cannot make videos. The session's last photo is now the fallback
 * source, so "photo bhejo, phir video banao" works across turns.
 *
 * LIVE FIX 2026-12-11 (round 3): that fallback still died on every
 * reload — upsertSession strips `image` from messages before writing
 * them to localStorage (quota), so after a reopen / tab discard on a
 * phone the photo was gone from the session entirely and "video banao"
 * could never find it again. The last photo is now also saved
 * separately (lib/memory: saveLastPhoto, one downscaled JPEG, own
 * device only), so this falls back to storage when the in-memory
 * messages have no photo left.
 */
function lastPhotoInSession(messages: ChatMessage[], sessionId?: string): string | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m?.role === "user" && m.image) return m.image;
  }
  if (sessionId) {
    const stored = loadLastPhoto(sessionId);
    if (stored) return stored.image;
  }
  return undefined;
}

/**
 * The photo a fal request should use, or undefined when there is none.
 * Order: this message's attachment (handled by the caller) → the last
 * photo in this chat (in memory, else the saved copy that survives a
 * reload) → the last photo from ANY chat, but ONLY when the user is
 * pointing at a photo they sent before ("meri is photo se video
 * banao" in a fresh chat). A bare "video banao" with no photo named
 * never reaches the cross-chat fallback — it asks for the photo.
 */
function resolveFalPhoto(
  messages: ChatMessage[],
  sessionId: string | undefined,
  text: string,
): string | undefined {
  const inChat = lastPhotoInSession(messages, sessionId);
  if (inChat) return inChat;
  if (mentionsPhoto(text)) {
    const any = loadLastPhotoAny();
    if (any) return any.image;
  }
  return undefined;
}

/**
 * Poll one fal.ai job until it finishes. Shared by runFalGeneration
 * (client submits, then polls) and pollFalJob (the server already
 * submitted it via the /api/chat guard, the client only polls).
 * Returns the outcome — the caller turns it into the chat reply.
 * A slow video never hits the 60s serverless limit: each poll is a
 * quick GET, and the loop gives up honestly after ~5 minutes.
 */
async function pollFalUntilDone(
  kind: FalKind,
  requestId: string,
  signal: AbortSignal,
  onProgress?: (elapsedSec: number) => void,
): Promise<
  | { outcome: "done"; url: string }
  | { outcome: "failed"; error?: string }
  | { outcome: "timeout" }
  | { outcome: "stopped" }
> {
  const startedAt = Date.now();
  for (let i = 0; i < FAL_CONFIG.pollMaxAttempts; i++) {
    if (signal.aborted) return { outcome: "stopped" };
    onProgress?.(Math.round((Date.now() - startedAt) / 1000));
    await new Promise((r) => setTimeout(r, FAL_CONFIG.pollIntervalMs));
    if (signal.aborted) return { outcome: "stopped" };
    let poll: Response;
    try {
      poll = await fetch(
        `/api/fal?request_id=${encodeURIComponent(requestId)}&kind=${kind}`,
        { signal },
      );
    } catch {
      if (signal.aborted) return { outcome: "stopped" };
      continue;
    }
    if (!poll.ok) continue;
    const data = (await poll.json()) as {
      status?: string;
      imageUrl?: string;
      videoUrl?: string;
      error?: string;
    };
    if (data.status === "done") {
      const url = kind === "video" ? data.videoUrl : data.imageUrl;
      if (!url) return { outcome: "failed" };
      return { outcome: "done", url };
    }
    if (data.status === "failed") return { outcome: "failed", error: data.error };
    // Still processing — keep polling.
  }
  return { outcome: "timeout" };
}


/**
 * PERF round 2 (2026-12-12): the call clock owns its own 1s tick.
 * It used to live in ChatBox state, so every second re-rendered
 * the whole chat + call tree — steady main-thread work competing
 * with taps (SANNI's 525ms input delay on the call caption).
 */
const CallTimer = memo(function CallTimer({
  liveActive,
  durationLabel,
}: {
  liveActive: boolean;
  durationLabel: string;
}) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    setSeconds(0);
    const timer = setInterval(() => setSeconds((v) => v + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const duration = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <p className="mt-1 flex h-4 shrink-0 items-center text-xs leading-none tabular-nums text-[#8a8a8a]" aria-label={durationLabel}>
      {duration}
      {liveActive && <span className="ml-2 text-emerald-300">● Live call</span>}
    </p>
  );
});

/** Async JPEG encode: toBlob + FileReader, never blocks input. */
function canvasToJpegDataUrl(canvas: HTMLCanvasElement, quality: number): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(null);
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(blob);
        },
        "image/jpeg",
        quality,
      );
    } catch {
      resolve(null);
    }
  });
}

/**
 * Subah ka pal (Batch 2 feel) — a warm time-of-day line for the empty
 * state. Pure and simple: morning / afternoon / evening / night, in
 * Hinglish for the Hindi locale and English otherwise. The first name
 * is used sparingly — only here, only when the user has shared it.
 */
function timeGreeting(hour: number, locale: string, firstName: string): string {
  const name = firstName ? `, ${firstName}` : "";
  if (locale === "hi") {
    if (hour >= 5 && hour < 12) return `Subah ki namaste${name} — chai ho gayi?`;
    if (hour >= 12 && hour < 17) return `Dopahar ki namaste${name} — din kaisa ja raha hai?`;
    if (hour >= 17 && hour < 21) return `Shaam ki namaste${name} — din bhar ki thakan utaarein?`;
    return `Raat ki namaste${name} — sukoon se baat karte hain.`;
  }
  if (hour >= 5 && hour < 12) return `Good morning${name} — chai done?`;
  if (hour >= 12 && hour < 17) return `Good afternoon${name} — how is the day going?`;
  if (hour >= 17 && hour < 21) return `Good evening${name} — shall we shake off the day?`;
  return `Good night${name} — let's talk in peace.`;
}

export default function ChatBox() {
  const { locale, t } = useLanguage();
  const router = useRouter();
  // Smoothness (2026-12-15): warm Settings/Connectors routes while
  // idle so taps open instantly (Next.js prefetch, no reload).
  useEffect(() => {
    const t = setTimeout(() => {
      router.prefetch("/settings");
      router.prefetch("/connectors");
    }, 1500);
    return () => clearTimeout(t);
  }, [router]);
  // Call-screen chrome is ALWAYS in English — SANNI's rule.
  // Her spoken words/subtitles stay in the user's language;
  // only the controls, statuses and labels read English.
  const ce = (path: string) => translate("en", path);
  const [mounted, setMounted] = useState(false);
  // Local hour for the subah-ka-pal greeting — set after mount only,
  // so server and first client render always match (no hydration jump).
  const [localHour, setLocalHour] = useState<number | null>(null);
  useEffect(() => {
    setLocalHour(new Date().getHours());
  }, []);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  // The name this user gave her in chat ("tumhara naam Naina hai") —
  // her real name stays "Zaara"; the nickname is per-user, on-device.
  const assistantName = assistantDisplayName(profile?.assistantName);
  /** Swap her name into a fixed UI string ("Message Zaara…", "Zaara is thinking…"). */
  const zaaraText = (text: string) =>
    assistantName === "Zaara" ? text : text.replace("Zaara", assistantName);
  const [session, setSession] = useState<ChatSession | null>(null);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState<NoticeKind>(null);
  const [noticeText, setNoticeText] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  // A photo/file picked from the "+" menu, waiting to be sent with the
  // next message — shown as a preview chip above the composer.
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<{ name: string; size: number } | null>(null);
  // Live Screen Guide (2026-12-15): explicit tap + warning first,
  // LIVE bar with big Stop, frames RAM-only, kids off.
  const [liveScreenWarn, setLiveScreenWarn] = useState(false);
  const [liveScreenOn, setLiveScreenOn] = useState(false);
  const [liveGuideText, setLiveGuideText] = useState("");
  const liveScreenRef = useRef<LiveScreenHandle | null>(null);
  const liveGuideBusyRef = useRef(false);
  // Screenshot Guide (2026-12-15 phone fix): phone browsers cannot
  // getDisplayMedia at all, so Screen share there opens this warm
  // flow instead of a dead-end "not supported". Armed = the next
  // picked photo is a guide screenshot, answered with one step.
  const [screenshotGuideOpen, setScreenshotGuideOpen] = useState(false);
  const [screenshotGuideText, setScreenshotGuideText] = useState("");
  const [screenshotGuideBusy, setScreenshotGuideBusy] = useState(false);
  const screenshotGuideArmedRef = useRef(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  // Share sheet open state — the ⋮ menu "Share Chat" entry opens it.
  // It stays openable on an empty chat: Copy Chat is disabled inside
  // the sheet instead, so the empty state is visible, not a dead menu.
  const [shareOpen, setShareOpen] = useState(false);
  // Which assistant message is still streaming in (its live cursor).
  const [streamingId, setStreamingId] = useState<string | null>(null);
  // PERF 2026-12-12: render only the latest slice of a long chat;
  // older rows mount on demand ("Show earlier messages").
  const [visibleCount, setVisibleCount] = useState(60);
  useEffect(() => { setVisibleCount(60); }, [session?.id]);
  // Which picker is open inside the ⋮ menu: language or audience mode.
  const [menuSection, setMenuSection] = useState<"mode" | null>(null);
  // A Gmail send draft awaiting the user's explicit confirmation
  // ("Bhej dun?") — nothing is sent until they say yes (voice) or tap
  // "Bhej do". Reading the inbox needs no confirmation.
  const [pendingGmailSend, setPendingGmailSend] = useState<GmailPendingSend | null>(null);
  // Kids-mode suggestion — shown once when a message looks like it
  // comes from a child. It only SUGGESTS; it never switches the mode
  // by itself.
  const [kidsSuggestion, setKidsSuggestion] = useState(false);
  // Dual-Brain: Super-Brain background tasks in flight — calm
  // status cards under the messages while the swarm works behind
  // the conversation. The fast layer never blocks on these.
  const [superBrainCards, setSuperBrainCards] = useState<
    { jobId: string; title: string; phase: SuperBrainPhase; steps: string[]; status: string }[]
  >([]);
  const superBrainPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Two-step confirm for deleting this chat (destructive = red).
  const [confirmDeleteChat, setConfirmDeleteChat] = useState(false);
  // Due-schedules check runs once per mount (StrictMode double-mount
  // safe: the ref + markScheduleRun-before-trigger guard it).
  const schedulesCheckedRef = useRef(false);
  // Self-Research daily due check — once per mount, same guard.
  const researchCheckedRef = useRef(false);
  // Call mode: a continuous voice conversation — listen, send the
  // transcript through the same send() path, speak the reply aloud,
  // then listen again until the user ends the call.
  const [inCall, setInCall] = useState(false);
  const [callListening, setCallListening] = useState(false);
  // Live interim text in a call — what the mic hears RIGHT NOW, shown
  // under the status line while she listens (fix #4: clear listening
  // feedback). The user's own words, not UI chrome — no locale key.
  const [callInterim, setCallInterim] = useState("");
  // P0 FIX 2026-12-11 (QA audit): when a text message is sent, the
  // composer swaps Send <-> Call in the SAME slot — send clears the
  // input, the Send button unmounts, the Call button mounts in its
  // place. On mobile the tap's click can land on the newly mounted
  // Call button (tap retargeting / double-tap), opening the full-screen
  // call right after a text send. startCall ignores opens within
  // 800ms of a send; a real call tap never follows a send that fast.
  const lastSendAtRef = useRef(0);
  // Call controls: speaker on/off (Zaara's voice) and mic muted or live.
  const [speakerOn, setSpeakerOn] = useState(true);
  // Call duration (MM:SS) lives in <CallTimer> — PERF round 2:
  // its 1s tick must not re-render the whole chat/call tree.
  const [micMuted, setMicMuted] = useState(false);
  // Mic unavailable: the call still opens (video + greeting + replies)
  // even when the mic is missing, denied or unsupported — only listening
  // is off. The mic button retries it. Never a reason to close the call.
  const [micUnavailable, setMicUnavailable] = useState(false);
  // Second camera (user-facing): the user NEVER sees themself on a
  // call — no self-view PiP anywhere; the full screen shows only
  // Zaara (SANNI's rule, 2026-12-11). The camera feed runs hidden
  // (1px, opacity-0) so Zaara can still read mood/expressions live.
  // OFF by default — only on when the user taps the camera button
  // and allows the camera. The stream stays on this device; nothing
  // is recorded. One small frame per voice turn goes to the vision
  // model (ephemeral — never stored anywhere), so Zaara can see the
  // user and react naturally.
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraDenied, setCameraDenied] = useState(false);
  const [cameraDeniedHelp, setCameraDeniedHelp] = useState<string | null>(null);
  const [wakeLockNote, setWakeLockNote] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  // Live subtitle in a call: the text of what Zaara just said, like the
  // white subtitles in a video — readable even with the speaker off.
  const [callCaption, setCallCaption] = useState("");
  // PERF round 2 (2026-12-12): Live transcript chunks can arrive
  // many times a second; each setState re-rendered the whole
  // ChatBox tree (chat + call overlay + two MoodScenes). Caption
  // and interim paints are coalesced to ~8fps with a trailing
  // flush — subtitles still feel live, taps stop queueing behind
  // transcript renders. Clears/new turns flush at once.
  const captionPaintRef = useRef<{ timer: ReturnType<typeof setTimeout> | null; pending: string | null; lastAt: number }>({
    timer: null,
    pending: null,
    lastAt: 0,
  });
  const interimPaintRef = useRef<{ timer: ReturnType<typeof setTimeout> | null; pending: string | null; lastAt: number }>({
    timer: null,
    pending: null,
    lastAt: 0,
  });
  const paintCallText = useCallback(
    (
      slot: typeof captionPaintRef,
      apply: (text: string) => void,
      text: string,
    ) => {
      const state = slot.current;
      const now = Date.now();
      if (!text || now - state.lastAt >= 120) {
        if (state.timer) clearTimeout(state.timer);
        state.timer = null;
        state.pending = null;
        state.lastAt = now;
        apply(text);
        return;
      }
      state.pending = text;
      if (!state.timer) {
        state.timer = setTimeout(() => {
          state.timer = null;
          state.lastAt = Date.now();
          if (state.pending !== null) apply(state.pending);
          state.pending = null;
        }, 120 - (now - state.lastAt));
      }
    },
    [],
  );
  const paintCallCaption = useCallback(
    (text: string) => paintCallText(captionPaintRef, setCallCaption, text),
    [paintCallText],
  );
  const paintCallInterim = useCallback(
    (text: string) => paintCallText(interimPaintRef, setCallInterim, text),
    [paintCallText],
  );
  // ROUND-5: honest note when the server voice (Sulafat) is down and
  // the whole call stays on the browser voice — never silent switching.
  const [callVoiceNote, setCallVoiceNote] = useState(false);
  // GEMINI LIVE CALL MODE 2026-12-12: speech-to-speech streaming
  // call (the Stonic-style architecture) with automatic fallback to
  // the classic chunked-voice call. liveActive = Live session is
  // running; liveFallbackNote = honest on-screen note when Live
  // could not start/drop and classic took over. LIVE VISION
  // (2026-12-12, SANNI asked her to SEE him — face, mood, like a
  // human): camera frames ride the Live session behind the
  // bandwidth plan; cameraNote = honest amber note (kids mode).
  const liveCallRef = useRef<GeminiLiveCall | null>(null);
  const liveActiveRef = useRef(false);
  const [liveActive, setLiveActive] = useState(false);
  const [liveFallbackNote, setLiveFallbackNote] = useState(false);
  const [cameraNote, setCameraNote] = useState<string | null>(null);
  // VISION FIX 2026-12-12: true only after a frame has actually
  // been sent into the Live session — the "Zaara can see you"
  // badge must never claim sight before frames flow (SANNI's
  // screenshots showed the badge while she said she could not
  // see him).
  const [liveVisionFlowing, setLiveVisionFlowing] = useState(false);
  // MOOD GLOW 2026-12-12 (SANNI: "gussa karta hun wo pura laal ho
  // jaati", "har mood ke liye ready rahe wo"): her halo colour
  // follows the feeling in the words — his and hers. Live/classic
  // call captions + interim speech feed it during a call; chat
  // messages feed it outside one. On-device keyword sentiment
  // (lib/mood-glow.ts), no API call, no quota. Neutral words change
  // nothing; the mood melts back to calm on its own.
  const moodGlow = useMoodGlow();
  const moodGlowOn = useMoodGlowEnabled();
  const worldScenesOn = useWorldScenesEnabled();
  // PERF round 2: sentiment classify scans the whole growing
  // caption — run it in idle time, latest text only, never on
  // the tap path.
  useEffect(() => {
    if (!callCaption) return;
    return scheduleIdle(
      () => feedMoodSentiment(callCaption, liveActive ? "live-caption" : "call-caption"),
      600,
    );
  }, [callCaption, liveActive]);
  useEffect(() => {
    if (!callInterim) return;
    return scheduleIdle(
      () => feedMoodSentiment(callInterim, liveActive ? "live-user" : "call-user"),
      600,
    );
  }, [callInterim, liveActive]);
  const liveVisionLastSentRef = useRef(0);
  const liveVisionSkipLogRef = useRef<{ reason: string; at: number }>({
    reason: "",
    at: 0,
  });
  // Avatar full screen in a call — the avatar stays at the top, like a
  // video-call screen, and expands to fill the whole screen on tap.
  const [avatarFullscreen, setAvatarFullscreen] = useState(false);
  const callCardRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // The in-flight reply: Stop cancels the request for real (not just
  // hides its result) and stops any voice that is already speaking.
  const abortRef = useRef<AbortController | null>(null);
  // Streaming: the in-progress reply's text buffer + throttled flush,
  // and whether the user is near the bottom — auto-scroll only then,
  // so reading older messages never yanks the screen.
  const nearBottomRef = useRef(true);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streamTextRef = useRef("");
  const streamFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const streamPersistedAtRef = useRef(0);

  /** Smooth auto-scroll, throttled and only when the user is already near the bottom. */
  const maybeScrollToBottom = useCallback(() => {
    if (!nearBottomRef.current) return;
    if (scrollTimerRef.current) return;
    scrollTimerRef.current = setTimeout(() => {
      scrollTimerRef.current = null;
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, 150);
  }, []);

  /**
   * Flush the streaming buffer into the in-progress message. State
   * updates are cheap; the localStorage persist is throttled (~2s,
   * PERF 2026-12-12 — whole-session JSON.stringify blocked input)
   * plus a final write, so a long streamed reply doesn't hammer disk.
   * The thinking dots go away as soon as the first chunk lands.
   */
  const flushStreamText = useCallback(
    (id: string, final = false) => {
      const text = streamTextRef.current;
      setSession((prev) => {
        if (!prev) return prev;
        const next: ChatSession = {
          ...prev,
          messages: prev.messages.map((m) => (m.id === id ? { ...m, text } : m)),
        };
        if (final || Date.now() - streamPersistedAtRef.current > 2000) {
          streamPersistedAtRef.current = Date.now();
          upsertSession(next);
        }
        return next;
      });
      if (text) setThinking(false);
      maybeScrollToBottom();
    },
    [maybeScrollToBottom],
  );

  /** Coalesce rapid chunk arrivals into one render every ~120ms — no jitter. */
  const scheduleStreamFlush = useCallback(
    (id: string) => {
      if (streamFlushTimerRef.current) return;
      streamFlushTimerRef.current = setTimeout(() => {
        streamFlushTimerRef.current = null;
        flushStreamText(id);
      }, 120);
    },
    [flushStreamText],
  );

  // Track whether the user is near the bottom, so streamed chunks
  // auto-scroll only when they were already reading the latest reply.
  useEffect(() => {
    const update = () => {
      nearBottomRef.current =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  // Visual "bol rahi hai" window after a reply arrives — a timer, not
  // TTS, owns it (see showSpeakingFor below).
  const speakVisualTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakVisualStartedRef = useRef(0);
  // Call loop refs — read inside recognition/speech callbacks so they
  // never see a stale render.
  const callActiveRef = useRef(false);
  const callPhaseRef = useRef<"idle" | "listening" | "waiting" | "speaking">("idle");
  const callListenRef = useRef<ListeningHandle | null>(null);
  const callRetryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // REALTIME FIX 2026-12-11 — fast silence trigger (fix #2): one
  // continuous recognition session per listening turn; every interim
  // or final result restarts a 1.2s countdown, and when it fires the
  // transcript is locked and sent. latestTranscriptRef always holds
  // the fullest text so far (final + interim tail); the settled flag
  // is the second lock against double-sends (timer + onEnd racing).
  const silenceTriggerRef = useRef<SilenceTrigger | null>(null);
  const latestTranscriptRef = useRef("");
  const callTurnSettledRef = useRef(false);
  // Words the user already said while interrupting Zaara (barge-in):
  // they seed the next listening turn, so "ruk, suno…" is not lost
  // when the watch session ends and a fresh one starts.
  const transcriptPrefixRef = useRef("");
  // Barge-in watch (fix #4 + interrupt support): while Zaara speaks,
  // recognition keeps running in WATCH mode — transcripts are never
  // sent to chat, they only decide whether the user is interrupting
  // (shouldBargeIn: her own words are echo, the user's are fresh).
  // A full mic pause would make barge-in impossible, so watch mode —
  // not silence — is the echo protection while she speaks.
  const bargeListenRef = useRef<ListeningHandle | null>(null);
  // Sentence-streaming voice (fix #3): the speaker that reads the
  // streamed reply sentence by sentence. One at a time; stopSpeaking()
  // cancels it, endCall cancels it, barge-in cancels it.
  const streamSpeakerRef = useRef<SentenceSpeaker | null>(null);
  // Text Zaara has spoken so far this turn — the echo reference for
  // barge-in detection. Greeting + streamed sentences + full replies.
  const spokenSoFarRef = useRef("");
  // The message id whose reply the sentence speaker already read
  // aloud — the in-call effect must NOT re-speak it with speak().
  const streamSpokenRef = useRef<string | null>(null);
  // TTS start time — barge-in results in the first 500ms are startup
  // transients, never an interrupt.
  const speakStartedAtRef = useRef(0);
  // Only replies that arrive after the call's first spoken message are
  // read aloud — a resumed session's old last reply must not be.
  const callArmedRef = useRef(false);
  // ROUND-4: last successful camera mood description. When the
  // bandwidth plan skips a frame (slow link / TTS in flight), the
  // reply reuses this for up to a minute instead of uploading
  // another frame — mood does not change every turn, and the
  // upload must never starve the voice. Cleared on camera off /
  // call end. Memory only, never stored.
  const lastVisionRef = useRef<{ text: string; at: number } | null>(null);
  const spokenIdRef = useRef<string | null>(null);
  const speakerOnRef = useRef(true);
  const micMutedRef = useRef(false);
  const micUnavailableRef = useRef(false);
  const sendRef = useRef<((rawText: string) => Promise<void>) | null>(null);

  useEffect(() => {
    setMounted(true);
    setProfile(loadProfile());
    // Resume the session the user was last in — not just the most
    // recently updated one. loadActiveSession() already falls back
    // to the newest session when no active id was saved.
    const active = loadActiveSession() ?? startSession();
    setSession(active);
    saveActiveSessionId(active.id);
    return () => {
      callActiveRef.current = false;
      if (callRetryRef.current) clearTimeout(callRetryRef.current);
      callListenRef.current?.stop();
      bargeListenRef.current?.stop();
      silenceTriggerRef.current?.cancel();
      abortRef.current?.abort();
      if (speakVisualTimerRef.current) clearTimeout(speakVisualTimerRef.current);
      stopSpeaking();
      liveScreenRef.current?.stop();
      liveScreenRef.current = null;
      setLiveScreenOn(false);
      setLiveScreenWarn(false);
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    };
  }, []);

  // Mobile audit: lift the composer above the iOS keyboard.
  // visualViewport shrinks when the keyboard overlays the page;
  // --zaara-kb feeds the sticky bar's padding (globals.css). Where
  // the layout already resized (Chrome Android) the inset is 0.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const px = keyboardInsetPx(window.innerHeight, vv.height, vv.offsetTop);
      document.documentElement.style.setProperty("--zaara-kb", `${px}px`);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      document.documentElement.style.removeProperty("--zaara-kb");
    };
  }, []);

  // Mobile audit: honest offline banner. Old chats, notes and
  // trackers live on this device and keep working offline; only
  // new replies need the internet — say exactly that.
  useEffect(() => {
    const sync = () => setIsOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  // Mobile audit: keep the screen awake during a call where the
  // browser supports Wake Lock; re-ask when the tab returns to the
  // front (the browser drops the lock when hidden). Unsupported or
  // denied shows an honest note — never a fake promise.
  useEffect(() => {
    if (!inCall) {
      setWakeLockNote(null);
      return;
    }
    let handle: WakeLockHandle | null = null;
    let cancelled = false;
    const ask = async () => {
      handle = await requestScreenWakeLock();
      if (cancelled) {
        void handle?.release().catch(() => {});
        return;
      }
      setWakeLockNote(handle ? null : WAKE_LOCK_UNSUPPORTED_NOTE);
    };
    void ask();
    const onVisible = () => {
      if (document.visibilityState === "visible" && !handle) void ask();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void handle?.release().catch(() => {});
      handle = null;
    };
  }, [inCall]);

  // Due schedules — "roz subah 8 baje mujhe X ki khabar do". Runs when
  // the app opens after the scheduled time (no server cron in V1, so
  // the app opening IS the trigger). Each due schedule is marked as
  // run BEFORE triggering, so a reload/double-mount never runs it
  // twice. The worker runs on the server; its result arrives as a
  // chat message and is saved to local memory as a fact.
  useEffect(() => {
    if (schedulesCheckedRef.current) return;
    schedulesCheckedRef.current = true;
    const due = dueSchedules();
    if (due.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    void (async () => {
      for (const sch of due) {
        markScheduleRun(sch.id, today);
        try {
          const type = sch.action === "research" ? "research" : sch.action === "monitor" ? "monitor" : sch.action === "content" ? "content" : "digest";
          const res = await fetch("/api/workers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type, input: sch.topic, locale }),
          });
          if (!res.ok) continue;
          const data = (await res.json()) as { job?: { id: string } };
          const jobId = data.job?.id;
          if (!jobId) continue;
          // Poll until the worker finishes (max ~60s).
          let job: WorkerJob | null = null;
          for (let i = 0; i < 30; i++) {
            await new Promise((r) => setTimeout(r, 2000));
            const poll = await fetch(`/api/workers?id=${encodeURIComponent(jobId)}`);
            if (!poll.ok) break;
            const pj = (await poll.json()) as { job?: WorkerJob };
            if (!pj.job) break;
            job = pj.job;
            if (job.status === "done" || job.status === "failed" || job.status === "cancelled") break;
          }
          if (!job) continue;
          saveStoredJobs([job]);
          const text =
            job.status === "done" && job.result
              ? `⏰ Schedule (${sch.time}): "${sch.topic}"\n${job.result}`
              : `⏰ Schedule (${sch.time}): "${sch.topic}" — abhi nahi ho paya (${job.error ?? job.status}). Agli baar phir koshish karungi.`;
          setSession((prev) => {
            if (!prev) return prev;
            const next = { ...prev, messages: [...prev.messages, makeAssistantMessage(text)] };
            upsertSession(next);
            return next;
          });
          if (job.status === "done" && job.result) {
            saveFact(`schedule: ${sch.topic.slice(0, 60)}`, job.result.slice(0, 300));
          }
        } catch {
          // A failed schedule run must never break the chat opening.
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- Self-Research: topics she keeps updated herself ---- */

  /** Append her own message (research update results arrive async). */
  const appendAssistantMessage = useCallback((text: string) => {
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, messages: [...prev.messages, makeAssistantMessage(text)] };
      upsertSession(next);
      return next;
    });
  }, []);

  /**
   * Run one topic's update through the server worker (real APIs,
   * deduped), then record it on this device: topic stamps, dedupe
   * memory, and research memory when genuinely new papers came.
   * Kids mode never saves research — callers gate before this.
   * Returns the summary text, or null when the worker could not run.
   */
  const runResearchTopicUpdate = useCallback(
    async (topic: ResearchTopic): Promise<string | null> => {
      try {
        const res = await fetch("/api/workers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "self-research",
            input: JSON.stringify({
              id: topic.id,
              name: topic.name,
              query: topic.query,
              domain: topic.domain,
              seenPaperKeys: topic.seenPaperKeys.slice(-80),
            }),
            locale,
          }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { job?: { id: string } };
        const jobId = data.job?.id;
        if (!jobId) return null;
        let job: WorkerJob | null = null;
        for (let i = 0; i < 30; i++) {
          await new Promise((r) => setTimeout(r, 2000));
          const poll = await fetch(`/api/workers?id=${encodeURIComponent(jobId)}`);
          if (!poll.ok) break;
          const pj = (await poll.json()) as { job?: WorkerJob };
          if (!pj.job) break;
          job = pj.job;
          if (job.status === "done" || job.status === "failed" || job.status === "cancelled") break;
        }
        if (!job || job.status !== "done" || !job.researchUpdate) return null;
        saveStoredJobs([job]);
        const update = job.researchUpdate;
        if (update.ok) {
          recordTopicUpdate(topic.id, {
            newPapers: update.newPapers,
            summary: update.summary,
            checkedAt: update.checkedAt,
          });
          if (update.newPapers.length > 0) {
            saveResearchMemory({
              question: `Research update: ${topic.name}`,
              summary: update.summary.slice(0, 600),
              papers: update.newPapers,
            });
          }
          logDecision({
            action: "background-research",
            what: `Research update: ${topic.name} (${update.newPapers.length} new)`,
            why: "Daily self-research check with real citations; saved on this device.",
            outcome: "acted",
          });
        }
        return update.summary;
      } catch {
        return null;
      }
    },
    [locale],
  );

  // Self-Research daily due check — Tier 1: with Autonomous mode ON
  // she updates due topics herself when the app opens (max 3 per
  // open, quota-safe); with it OFF she only updates when asked.
  // Honest limit: nothing runs while the app is closed (free plan).
  // Kids mode never saves research topics or findings.
  useEffect(() => {
    if (researchCheckedRef.current) return;
    researchCheckedRef.current = true;
    if (normalizeAudienceMode(loadProfile().audienceMode) === "kids") return;
    const verdict = decide("background-research", loadAutonomousSetting());
    if (!verdict.actNow) return;
    const due = dueResearchTopics().slice(0, 3);
    if (due.length === 0) return;
    void (async () => {
      const summaries: string[] = [];
      for (const topic of due) {
        const summary = await runResearchTopicUpdate(topic);
        if (summary) summaries.push(summary);
      }
      if (summaries.length) {
        const head =
          locale === "hi"
            ? `${salaamFor("hi")}... tumhari research topics ki roz ki jaanch ho gayi.`
            : `${salaamFor("en")}... the daily check on your research topics is done.`;
        appendAssistantMessage(`${head}\n\n${summaries.join("\n\n")}`);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- Autonomous Science Lab (Phase 3) ---- */

  /**
   * Run one lab round through the server worker (real APIs only,
   * deduped), then record it on this device: topic stamps, dedupe
   * memory, saved Discovery Report, research memory when genuinely
   * new papers came. Kids mode never saves lab work — callers gate.
   * Returns the report text, or null when the worker could not run.
   */
  const runLabRoundClient = useCallback(
    async (topic: LabTopic): Promise<string | null> => {
      try {
        const res = await fetch("/api/workers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "science-lab",
            input: JSON.stringify({
              id: topic.id,
              name: topic.name,
              query: topic.query,
              domain: topic.domain,
              seenPaperKeys: topic.seenPaperKeys.slice(-80),
            }),
            locale,
          }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { job?: { id: string } };
        const jobId = data.job?.id;
        if (!jobId) return null;
        let job: WorkerJob | null = null;
        for (let i = 0; i < 30; i++) {
          await new Promise((r) => setTimeout(r, 2000));
          const poll = await fetch(`/api/workers?id=${encodeURIComponent(jobId)}`);
          if (!poll.ok) break;
          const pj = (await poll.json()) as { job?: WorkerJob };
          if (!pj.job) break;
          job = pj.job;
          if (job.status === "done" || job.status === "failed" || job.status === "cancelled") break;
        }
        if (!job || job.status !== "done" || !job.labReport) return null;
        saveStoredJobs([job]);
        const round = job.labReport;
        if (round.ok) {
          recordLabRound(round);
          if (round.newPapers.length > 0) {
            saveResearchMemory({
              question: `Science Lab: ${topic.name}`,
              summary: round.report.slice(0, 600),
              papers: round.newPapers,
            });
          }
          logDecision({
            action: "background-research",
            what: `Science Lab round: ${topic.name} (${round.newPapers.length} new)`,
            why: "Lab queue round with real citations; Discovery Report saved on this device. Golden Rule: doctor/scientist verifies first.",
            outcome: "acted",
          });
        }
        return round.report;
      } catch {
        return null;
      }
    },
    [locale],
  );

  // Science Lab app-open due check — Tier 1: Autonomous mode ON runs
  // ONE due lab topic when the app opens (quota-safe) and the
  // morning Discovery Report arrives as her message. Honest limit:
  // nothing runs while the app is closed (free plan). Kids: never.
  const labCheckedRef = useRef(false);
  useEffect(() => {
    if (labCheckedRef.current) return;
    labCheckedRef.current = true;
    if (normalizeAudienceMode(loadProfile().audienceMode) === "kids") return;
    const verdict = decide("background-research", loadAutonomousSetting());
    if (!verdict.actNow) return;
    const due = dueLabTopics().slice(0, 1);
    if (due.length === 0) return;
    void (async () => {
      const report = await runLabRoundClient(due[0]);
      if (report) {
        const head =
          locale === "hi"
            ? `${salaamFor("hi")}... Science Lab ka round ho gaya, Discovery Report taiyaar hai.`
            : `${salaamFor("en")}... the Science Lab round is done, your Discovery Report is ready.`;
        appendAssistantMessage(`${head}\n\n${report}`);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Daily companion app-open initiation (Phase 12) — once a day,
  // gentle: due reminders first, else a soft mood check-in.
  // Honest limit: nothing speaks while the app is closed. Kids: no.
  const companionCheckedRef = useRef(false);
  useEffect(() => {
    if (companionCheckedRef.current) return;
    companionCheckedRef.current = true;
    if (normalizeAudienceMode(loadProfile().audienceMode) === "kids") return;
    const msg = appOpenCompanionMessage(locale === "hi" ? "hi" : "en");
    if (msg) appendAssistantMessage(msg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [session?.messages.length, thinking]);

  // Keep the full-screen button honest: Esc or the system gesture exits
  // full screen too, so sync the state from the browser event itself.
  useEffect(() => {
    const onChange = () => setAvatarFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Grow the input box with the text, up to a calm maximum height.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const persist = useCallback((next: ChatSession) => {
    setSession(next);
    upsertSession(next);
    saveActiveSessionId(next.id);
  }, []);

  /* ---- Dual-Brain: Super-Brain status cards + result delivery ---- */

  /** Append a finished Super-Brain result as her own warm message. */
  const deliverSuperBrainResult = useCallback(
    (pending: PendingSuperBrainTask, job: WorkerJob, onOpen: boolean) => {
      removePendingSuperBrainTask(pending.jobId);
      setSuperBrainCards((cards) => cards.filter((c) => c.jobId !== pending.jobId));
      saveStoredJobs([job]);
      const hi = locale !== "en";
      logDecision({
        action: "background-planning",
        what: `Deep think finished: ${pending.task.slice(0, 80)}`,
        why: "Hard task handed to the Super-Brain swarm; result delivered in her voice.",
        outcome: "acted",
      });
      // Shared memory write-back: both brains, one memory.
      for (const fact of job.facts ?? []) saveFact(fact.key, fact.value);
      // Research memory write-back: scientific finding + real
      // papers saved on this device for recall (RAG-lite).
      if (job.researchMemory) saveResearchMemory(job.researchMemory);
      if (job.reusedSkillId) markLearnedSkillUsed(job.reusedSkillId);
      let text = job.result ?? "";
      // Self-writing skill: she announces it honestly when learned.
      if (job.learnedSkill) {
        const saved = saveLearnedSkill(job.learnedSkill);
        if (saved) {
          text += `\n\n${learnedSkillAnnouncement(saved.name, hi ? "hi" : "en")}`;
          logDecision({
            action: "skill-save",
            what: `Learned a new skill: ${saved.name}`,
            why: "New kind of task solved by the swarm; saved for reuse, deletable in Workers.",
            outcome: "acted",
          });
        }
      }
      // Honest background loop: work that finished while the app
      // was closed greets as a morning summary on next open.
      if (onOpen && job.summary) {
        text = `${morningSummaryText([job.summary], hi ? "hi" : "en")}\n\n${text}`;
      }
      setSession((prev) => {
        if (!prev) return prev;
        const target =
          prev.id === pending.sessionId ? prev : (getSession(pending.sessionId) ?? prev);
        const next = { ...target, messages: [...target.messages, makeAssistantMessage(text)] };
        upsertSession(next);
        return prev.id === pending.sessionId ? next : prev;
      });
      // On a Live call she mentions it at the next natural pause —
      // hidden context, never an interruption. Audio always wins.
      if (liveActiveRef.current && job.summary) {
        liveCallRef.current?.notifySuperBrainDone(job.summary);
      }
    },
    [locale],
  );

  /** Poll one pending Super-Brain job; resume once if server lost it. */
  const pollSuperBrainTask = useCallback(
    async (pending: PendingSuperBrainTask, onOpen: boolean): Promise<boolean> => {
      try {
        const res = await fetch(`/api/workers?id=${encodeURIComponent(pending.jobId)}`);
        if (res.status === 404) {
          // Server registry is per-session (redeploy/restart). The
          // task itself survived on the device — re-send it ONCE so
          // queued night work still runs on next open.
          if (pending.resumed) {
            removePendingSuperBrainTask(pending.jobId);
            setSuperBrainCards((cards) => cards.filter((c) => c.jobId !== pending.jobId));
            return false;
          }
          const retry = await fetch("/api/workers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              type: "superbrain",
              input: pending.task,
              locale,
              memories: recallFactsForPrompt(),
              learnedSkills: loadLearnedSkills(),
              researchMemories: recallResearchMemories(pending.task),
              audienceMode: normalizeAudienceMode(profile?.audienceMode),
              name: profile?.name || undefined,
            }),
          });
          if (!retry.ok) return true;
          const data = (await retry.json()) as { job?: { id: string } };
          if (!data.job?.id) return true;
          updatePendingSuperBrainTask(pending.jobId, { jobId: data.job.id, resumed: true });
          setSuperBrainCards((cards) =>
            cards.map((c) => (c.jobId === pending.jobId ? { ...c, jobId: data.job!.id } : c)),
          );
          return true;
        }
        if (!res.ok) return true;
        const data = (await res.json()) as { job?: WorkerJob };
        const job = data.job;
        if (!job) return true;
        setSuperBrainCards((cards) =>
          cards.map((c) =>
            c.jobId === pending.jobId
              ? {
                  ...c,
                  phase: (job.phase as SuperBrainPhase) ?? c.phase,
                  steps: job.steps?.length ? job.steps : c.steps,
                  status: job.status,
                }
              : c,
          ),
        );
        if (job.status === "done" && job.result) {
          deliverSuperBrainResult(pending, job, onOpen);
          return false;
        }
        if (job.status === "failed" || job.status === "cancelled") {
          removePendingSuperBrainTask(pending.jobId);
          setSuperBrainCards((cards) => cards.filter((c) => c.jobId !== pending.jobId));
          if (job.status === "failed" && job.error) {
            setSession((prev) => {
              if (!prev || prev.id !== pending.sessionId) return prev;
              const next = { ...prev, messages: [...prev.messages, makeAssistantMessage(job.error!)] };
              upsertSession(next);
              return next;
            });
          }
          return false;
        }
        return true;
      } catch {
        return true; // Slow network — keep waiting, audio first.
      }
    },
    [deliverSuperBrainResult, locale, profile?.audienceMode, profile?.name],
  );

  /** Register a just-handed-off Super-Brain task + start its card. */
  const registerSuperBrain = useCallback(
    (info: { jobId: string; title: string; steps: string[] }, taskText: string, sessionId: string) => {
      addPendingSuperBrainTask({ jobId: info.jobId, task: taskText, sessionId, createdAt: Date.now() });
      setSuperBrainCards((cards) => [
        ...cards.filter((c) => c.jobId !== info.jobId),
        { jobId: info.jobId, title: info.title, phase: "queued" as SuperBrainPhase, steps: info.steps, status: "queued" },
      ]);
    },
    [],
  );

  /** Cancel a Super-Brain task from its status card (44px target). */
  const cancelSuperBrain = useCallback(async (jobId: string) => {
    try {
      await fetch(`/api/workers?id=${encodeURIComponent(jobId)}`, { method: "DELETE" });
    } catch {
      // The poll below still reflects the honest server state.
    }
    removePendingSuperBrainTask(jobId);
    setSuperBrainCards((cards) => cards.filter((c) => c.jobId !== jobId));
  }, []);

  // Poll pending Super-Brain tasks (incl. ones queued before the
  // app closed — honest background loop: they run/resume on open).
  // 4s cadence, skipped while the tab is hidden so voice and slow
  // data are never starved.
  useEffect(() => {
    if (!mounted) return;
    const pending = loadPendingSuperBrainTasks();
    if (pending.length && session) {
      setSuperBrainCards((cards) => {
        const known = new Set(cards.map((c) => c.jobId));
        const restored = pending
          .filter((p) => !known.has(p.jobId))
          .map((p) => ({
            jobId: p.jobId,
            title: p.task.slice(0, 60),
            phase: "queued" as SuperBrainPhase,
            steps: [] as string[],
            status: "queued",
          }));
        return [...cards, ...restored];
      });
      for (const p of pending) void pollSuperBrainTask(p, Date.now() - p.createdAt > 60_000);
    }
    if (superBrainPollRef.current) clearInterval(superBrainPollRef.current);
    superBrainPollRef.current = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      for (const p of loadPendingSuperBrainTasks()) void pollSuperBrainTask(p, false);
    }, 4000);
    return () => {
      if (superBrainPollRef.current) clearInterval(superBrainPollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  /** Clear the visual speaking window (new message, Stop, new chat…). */
  const clearSpeakVisual = useCallback(() => {
    if (speakVisualTimerRef.current) {
      clearTimeout(speakVisualTimerRef.current);
      speakVisualTimerRef.current = null;
    }
    setSpeaking(false);
  }, []);

  /**
   * Show "Bol rahi hai" + glow + waveform for roughly the time the
   * reply takes to read aloud — even when the device has no TTS voice.
   * In a call the call loop owns the speaking state, so this stays out.
   */
  const showSpeakingFor = useCallback((text: string) => {
    if (callActiveRef.current) return;
    const ms = speakingVisualMs(text);
    speakVisualStartedRef.current = Date.now();
    setSpeaking(true);
    if (speakVisualTimerRef.current) clearTimeout(speakVisualTimerRef.current);
    speakVisualTimerRef.current = setTimeout(() => {
      speakVisualTimerRef.current = null;
      setSpeaking(false);
    }, ms);
  }, []);

  const stopLiveScreenGuide = useCallback(() => {
    liveScreenRef.current?.stop();
    liveScreenRef.current = null;
    zaaraNative()?.stopScreenShare();
    setLiveScreenOn(false);
  }, []);

  // Zaara Android app: native live-screen guide text + ended events
  // arrive through these window callbacks (MediaProjection path).
  useEffect(() => {
    const w = window as unknown as {
      __zaaraNativeGuide?: (text: string) => void;
      __zaaraNativeEnded?: () => void;
    };
    w.__zaaraNativeGuide = (text: string) => {
      if (text) {
        setLiveGuideText(text);
        setLiveScreenOn(true);
      }
    };
    w.__zaaraNativeEnded = () => {
      setLiveScreenOn(false);
    };
    return () => {
      delete w.__zaaraNativeGuide;
      delete w.__zaaraNativeEnded;
    };
  }, []);

  /**
   * One screenshot in, one clear step out (phone Screenshot Guide).
   * Chat: the step lands as her message. In-call: the screenshot is
   * attached for after the call and the step shows in the guide bar
   * above the call controls. Panel stays open for the next shot.
   */
  const runScreenshotGuide = useCallback(
    async (image: string) => {
      const hi = locale === "hi";
      setScreenshotGuideBusy(true);
      setScreenshotGuideText(hi ? "Screenshot dekh rahi hoon — ek pal ruko…" : "Looking at your screenshot — one moment…");
      try {
        const res = await fetch("/api/vision", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image, mode: "screenshot-guide", locale: hi ? "hi" : "en" }),
        });
        const data = res.ok ? ((await res.json()) as { description?: string }) : null;
        const text = data?.description?.trim();
        if (!text) throw new Error("vision-failed");
        setScreenshotGuideText(text);
        if (callActiveRef.current) {
          // Attach for after the call; guide text lives in the bar.
          setPendingImage(image);
          setPendingFile(null);
        } else {
          appendAssistantMessage(text);
          showSpeakingFor(text);
        }
      } catch {
        const retry = hi
          ? "Screenshot saaf nahi padh payi — koi baat nahi, ek aur screenshot Photos se bhej do, main phir guide karungi."
          : "I could not read that screenshot clearly — no worry, send another one with Photos and I will guide you again.";
        setScreenshotGuideText(retry);
        if (!callActiveRef.current) appendAssistantMessage(retry);
      } finally {
        setScreenshotGuideBusy(false);
      }
    },
    [appendAssistantMessage, locale, showSpeakingFor],
  );

  const openScreenshotGuide = useCallback(() => {
    setLiveScreenWarn(false);
    setScreenshotGuideText("");
    setScreenshotGuideOpen(true);
  }, []);

  /**
   * Screen share tap, decided BEFORE the flow: kids blocked,
   * supported desktop → live warning, phone/unsupported →
   * Screenshot Guide. Never a dead end.
   */
  const onScreenShareTap = useCallback(() => {
    if (liveScreenOn) { stopLiveScreenGuide(); return; }
    const route = decideScreenGuideRoute({
      supported: screenShareSupported(),
      kids: normalizeAudienceMode(profile?.audienceMode) === "kids",
      native: zaaraNative() !== null,
    });
    if (route === "kids-blocked") {
      const msg = "Live screen guide is off in Kids mode. If you are a grown-up, switch back: Settings \u2192 Who is using Zaara? \u2192 Young / Personal.";
      if (callActiveRef.current) setCameraNote(msg); else setNoticeText(msg);
      return;
    }
    if (route === "screenshot") { openScreenshotGuide(); return; }
    if (route === "native") {
      // Android app: native warning + system consent + LIVE bubble
      // are handled by the app; guide text returns via callback.
      setLiveGuideText(locale === "hi" ? "Live screen shuru ho raha hai — phone ki ijazat wale box me Start now dabana." : "Live screen is starting — tap Start now on the phone permission box.");
      setLiveScreenOn(true);
      zaaraNative()?.startScreenShare();
      return;
    }
    setLiveScreenWarn(true);
  }, [liveScreenOn, locale, openScreenshotGuide, profile?.audienceMode, stopLiveScreenGuide]);

  const startLiveScreenGuide = useCallback(async () => {
    setLiveScreenWarn(false);
    if (normalizeAudienceMode(profile?.audienceMode) === "kids") {
      setNoticeText("Live screen guide is off in Kids mode. If you are a grown-up, switch back: Settings \u2192 Who is using Zaara? \u2192 Young / Personal.");
      return;
    }
    if (!screenShareSupported()) {
      // Phone browser: no live screen exists here — Screenshot Guide.
      openScreenshotGuide();
      return;
    }
    const handle = await startLiveScreen({
      onFrame: (frame) => {
        // Skip while a guidance reply is in flight — no queue, no lag.
        if (liveGuideBusyRef.current) return;
        liveGuideBusyRef.current = true;
        void (async () => {
          try {
            const res = await fetch("/api/vision", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ image: frame, mode: "screen-guide", locale: locale === "hi" ? "hi" : "en" }),
            });
            if (res.ok) {
              const data = (await res.json()) as { description?: string };
              const text = data.description?.trim();
              if (text) {
                setLiveGuideText(text);
                showSpeakingFor(text);
              }
            }
          } catch {
            // Frame dropped; next frame tries again. Nothing saved.
          } finally {
            liveGuideBusyRef.current = false;
          }
        })();
      },
      onEnded: () => {
        liveScreenRef.current = null;
        setLiveScreenOn(false);
        setNoticeText(locale === "hi" ? "Live screen band ho gaya — ab main tumhari screen nahi dekh sakti. Kuch save nahi hua." : "Live screen stopped — I can no longer see your screen. Nothing was saved.");
      },
    });
    if (!handle) {
      setNoticeText(locale === "hi" ? "Live screen shuru nahi ho paya — manzoori nahi mili ya browser ne roka. Koi baat nahi, screenshot photo bhej do, main waisa hi guide kar dungi." : "Live screen could not start — permission was not given or the browser blocked it. No worry: send a screenshot photo and I will guide you the same way.");
      return;
    }
    liveScreenRef.current = handle;
    setLiveGuideText(locale === "hi" ? "Main tumhari screen dekh rahi hoon — ek pal ruko, pehla step batati hoon." : "I can see your screen — one moment, I will tell you the first step.");
    setLiveScreenOn(true);
  }, [locale, openScreenshotGuide, profile?.audienceMode, showSpeakingFor]);

  /** Fetch Zaara's reply for the given messages and append it. */
  /** One small JPEG frame from the call camera, or null. Call-only: the camera stream exists only during a call.
   * EPHEMERAL BY CONSTRUCTION — the frame lives only in this local
   * variable: it is never put in state, never added to a message or
   * session, never written to localStorage/disk, and never saved by
   * the last-photo persistence (that only ever sees chat messages
   * with attached photos, and a live frame is never one). The caller
   * sends it straight to /api/vision and drops it. Size: max 480px
   * AND under 40KB — see lib/vision-frame.ts (pickVisionFrame steps
   * the quality down; nothing fits -> null, reply goes without
   * vision, never with an oversized frame). */
  // PERF round 2: JPEG encode via canvas.toBlob (async, off the
  // critical path) instead of synchronous toDataURL — up to five
  // sync encodes every ~3s was a long-task source on call.
  const captureVisionFrame = useCallback(
    async (steps?: ReadonlyArray<readonly [number, number]>): Promise<string | null> => {
      if (!callActiveRef.current) return null;
      const video = cameraVideoRef.current;
      const stream = cameraStreamRef.current;
      if (!video || !stream || !video.videoWidth) return null;
      try {
        return await pickVisionFrameAsync(async (maxWidth, quality) => {
          const scale = Math.min(1, maxWidth / video.videoWidth);
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
          canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) return null;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          return canvasToJpegDataUrl(canvas, quality);
        }, steps);
      } catch {
        return null;
      }
    },
    [],
  );

  /** Ask the server what Zaara can see in this frame. Silent failure — the reply just goes without vision. */
  const describeVisionFrame = useCallback(
    async (image: string, signal: AbortSignal): Promise<string | undefined> => {
      try {
        const res = await fetch("/api/vision", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image }),
          signal,
          // ROUND-4: vision is the LOWEST priority traffic in a
          // call — TTS chunk downloads (priority high) always win
          // the weak connection. Audio first, mood second.
          priority: "low",
        } as RequestInit);
        if (!res.ok) return undefined;
        const data = (await res.json()) as { description?: string };
        const description = data.description?.trim();
        return description ? description : undefined;
      } catch {
        return undefined;
      }
    },
    [],
  );

  /** Shrink an image file to a small JPEG the vision route accepts (<=700k chars). */
  const downscaleToJpeg = useCallback(async (file: File, maxSide = 1024): Promise<string | null> => {
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      // PERF round 2: async encode — a 1024px sync toDataURL on a
      // slow phone blocks taps for hundreds of ms.
      let url = await canvasToJpegDataUrl(canvas, 0.75);
      if (url && url.length > 650_000) url = await canvasToJpegDataUrl(canvas, 0.5);
      return !url || url.length > 690_000 ? null : url;
    } catch {
      return null;
    }
  }, []);

  /**
   * A picked photo: downscaled JPEG for Zaara to see, else refused
   * honestly. 10 MB cap — bigger photos are refused instead of
   * hanging the upload or blowing up the request body.
   * LIVE FIX 2026-12-11: the old code fell back to the RAW file as a
   * data URL when downscaling failed — a phone photo is easily
   * several MB, so the server's 1M-char cap rejected it and the
   * generation failed with a generic "ban nahi paya". Now a smaller
   * retry (768px) runs first, and if that still fails the photo is
   * refused with a clear message instead of a doomed upload.
   */
  const handlePhotoFile = useCallback(
    async (file: File) => {
      if (file.size > 10 * 1024 * 1024) {
        // UI notice — English only (SANNI's rule 2). The reply
        // language never changes UI chrome.
        setNoticeText("That photo is over 10 MB — please send a smaller one.");
        setNotice("info");
        return;
      }
      const small =
        (await downscaleToJpeg(file, 1024)) ?? (await downscaleToJpeg(file, 768));
      if (!small) {
        setNoticeText("That photo is too large or detailed — please send a smaller one.");
        setNotice("info");
        return;
      }
      if (screenshotGuideArmedRef.current) {
        screenshotGuideArmedRef.current = false;
        void runScreenshotGuide(small);
        return;
      }
      setPendingImage(small);
      setPendingFile(null);
    },
    [downscaleToJpeg, runScreenshotGuide],
  );

  /** A picked file: images go through the photo path, the rest attach by name. */
  const handleGenericFile = useCallback(
    async (file: File) => {
      if (file.type.startsWith("image/")) {
        await handlePhotoFile(file);
        return;
      }
      setPendingFile({ name: file.name, size: file.size });
      setPendingImage(null);
    },
    [handlePhotoFile],
  );

  /**
   * Try Zaara's reply as a stream. The request body mirrors sendChat
   * exactly (same turns, memories, Gmail token, tone, audience mode),
   * so the server sees one identical request either way.
   *
   * - Server streams (SSE `data:` lines with a text/delta/content
   *   field, or plain-text chunks): chunks append to the in-progress
   *   message, throttled, with a live cursor — no fake typing delay.
   * - Server answers plain JSON (today's /api/chat): the whole reply
   *   is returned at once and renders normally, exactly as before.
   * - Transport failure before any text: null, so the caller falls
   *   back to the plain sendChat path (which returns the honest
   *   offline reply). A stop mid-stream keeps the partial text.
   */
  const attemptStreamReply = useCallback(
    async (
      baseMessages: ChatMessage[],
      signal: AbortSignal,
      placeholderId: string,
      vision: string | undefined,
      opts?: {
        confirmedSend?: GmailPendingSend;
        attachedImage?: string;
        /** Call mode: feed each streamed chunk to the sentence speaker. */
        onDelta?: (delta: string) => void;
        /** Call mode: the stream ended — flush the speaker's tail. */
        onStreamEnd?: () => void;
      },
    ): Promise<(SendChatResult & { streamed: boolean }) | null> => {
      type StreamJson = {
        reply?: string;
        offline?: boolean;
        image?: string;
        fal?: { kind?: string; requestId?: string };
        pendingAction?: GmailPendingSend;
        mode?: SendChatResult["mode"];
        pagePreview?: PagePreview;
        turns?: number;
        toolsUsed?: string[];
        language?: string;
        sources?: { title: string; url: string }[];
        hops?: number;
        truncated?: boolean;
        canContinue?: boolean;
        continued?: boolean;
        schedule?: SendChatResult["schedule"];
        jobs?: SendChatResult["jobs"];
        superBrain?: SendChatResult["superBrain"];
        delta?: string;
        text?: string;
        content?: string;
      };
      const toResult = (data: StreamJson): SendChatResult => ({
        reply: data.reply ?? networkErrorReply(locale),
        offline: Boolean(data.offline),
        ...(data.image ? { image: data.image } : {}),
        ...(data.fal?.kind === "image" || data.fal?.kind === "video"
          ? data.fal.requestId
            ? { fal: { kind: data.fal.kind, requestId: data.fal.requestId } }
            : {}
          : {}),
        ...(data.pendingAction ? { pendingAction: data.pendingAction } : {}),
        ...(data.mode ? { mode: data.mode } : {}),
        ...(data.pagePreview ? { pagePreview: data.pagePreview } : {}),
        ...(typeof data.turns === "number" ? { turns: data.turns } : {}),
        ...(data.toolsUsed ? { toolsUsed: data.toolsUsed } : {}),
        ...(data.language ? { language: data.language } : {}),
        ...(data.sources ? { sources: data.sources } : {}),
        ...(typeof data.hops === "number" ? { hops: data.hops } : {}),
        ...(data.truncated ? { truncated: true } : {}),
        ...(data.canContinue ? { canContinue: true } : {}),
        ...(data.continued ? { continued: true } : {}),
        ...(data.schedule ? { schedule: data.schedule } : {}),
        ...(data.jobs ? { jobs: data.jobs } : {}),
        ...(data.superBrain ? { superBrain: data.superBrain } : {}),
      });
      const lastUser = [...baseMessages].reverse().find((m) => m.role === "user");
      const detailed = lastUser ? isDetailedRequest(lastUser.text) : false;
      const memories = recallFactsForPrompt();
      const gmail = loadGmailConnection();
      let res: Response;
      try {
        res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: toApiTurns(baseMessages),
            locale,
            name: profile?.name || undefined,
            ...(profile?.assistantName ? { assistantName: profile.assistantName } : {}),
            ...(memories.length ? { memories } : {}),
            detailed,
            ...(profile?.tone ? { tone: profile.tone } : {}),
            ...(vision ? { vision } : {}),
            ...(gmail?.accessToken ? { gmailToken: gmail.accessToken } : {}),
            ...(gmail?.scopes ? { gmailScopes: gmail.scopes } : {}),
            ...(opts?.confirmedSend ? { gmailConfirmedSend: opts.confirmedSend } : {}),
            ...(opts?.attachedImage ? { attachedImage: opts.attachedImage } : {}),
            ...(loadAutonomousSetting() ? { autonomous: true } : {}),
            ...(profile?.audienceMode ? { audienceMode: normalizeAudienceMode(profile.audienceMode) } : {}),
            ...(loadLearnedSkills().length ? { learnedSkills: loadLearnedSkills() } : {}),
            ...(() => {
              const recalled = lastUser ? recallResearchMemories(lastUser.text) : [];
              return recalled.length ? { researchMemories: recalled } : {};
            })(),
            // Self-Research fresh findings ride along so the
            // Morning Digest can show them (kids: never).
            ...(normalizeAudienceMode(profile?.audienceMode) !== "kids"
              ? (() => {
                  const lines = [
                    ...recentResearchDigestLines(
                      loadResearchTopics(),
                      locale === "hi" ? "hi" : "en",
                    ),
                    ...reminderDigestLines(locale === "hi" ? "hi" : "en"),
                    ...recentDiscoveryDigestLines(
                      latestDiscoveryReport(),
                      locale === "hi" ? "hi" : "en",
                    ),
                  ];
                  return lines.length ? { researchUpdates: lines } : {};
                })()
              : {}),
            // CALL MODE (2026-12-11): the server answers in 1–2 short
            // conversational sentences for this turn only — text chat
            // never sends this flag, so full replies stay full.
            ...(callActiveRef.current ? { callMode: true } : {}),
            // REALTIME FIX 2026-12-11: this function was BUILT to
            // stream (SSE deltas, live cursor) but never asked the
            // server to — the route streams only when body.stream is
            // true, so every reply arrived as one JSON body and the
            // "streaming" UI never actually streamed. Asking now:
            // typed chat gets the faster first token it was designed
            // for, and call mode gets the deltas sentence TTS needs.
            // Non-simple branches still answer JSON; that path below
            // is unchanged.
            stream: true,
          }),
          signal,
        });
      } catch (error) {
        if ((error as { name?: string } | null)?.name === "AbortError") throw error;
        return null;
      }
      if (!res.ok) return null;
      const contentType = res.headers.get("content-type") ?? "";
      const isStream = contentType.includes("text/event-stream") || contentType.includes("text/plain");
      if (!isStream || !res.body) {
        let data: StreamJson;
        try {
          data = (await res.json()) as StreamJson;
        } catch {
          return null;
        }
        return { ...toResult(data), streamed: false };
      }
      // Streaming body — append chunks to the in-progress message.
      streamTextRef.current = "";
      const meta: { final?: StreamJson } = {};
      const processSsePayload = (payload: string) => {
        if (!payload || payload === "[DONE]") return;
        try {
          const obj = JSON.parse(payload) as StreamJson;
          const delta = obj.delta ?? obj.text ?? obj.content;
          if (typeof delta === "string" && delta) {
            streamTextRef.current += delta;
            opts?.onDelta?.(delta);
            scheduleStreamFlush(placeholderId);
          } else if (typeof obj.reply === "string") {
            meta.final = obj;
          }
        } catch {
          streamTextRef.current += payload;
          opts?.onDelta?.(payload);
          scheduleStreamFlush(placeholderId);
        }
      };
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const isSse = contentType.includes("text/event-stream");
      let lineBuffer = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          if (!isSse) {
            if (text) {
              streamTextRef.current += text;
              opts?.onDelta?.(text);
              scheduleStreamFlush(placeholderId);
            }
            continue;
          }
          lineBuffer += text;
          const lines = lineBuffer.split("\n");
          lineBuffer = lines.pop() ?? "";
          for (const raw of lines) {
            const line = raw.trim();
            if (line.startsWith("data:")) processSsePayload(line.slice(5).trim());
          }
        }
        const tail = decoder.decode();
        if (tail) {
          if (!isSse) {
            streamTextRef.current += tail;
            opts?.onDelta?.(tail);
          } else {
            lineBuffer += tail;
            for (const raw of lineBuffer.split("\n")) {
              const line = raw.trim();
              if (line.startsWith("data:")) processSsePayload(line.slice(5).trim());
            }
          }
        }
      } catch (error) {
        if ((error as { name?: string } | null)?.name === "AbortError") {
          // Stopped mid-stream — keep whatever arrived so far.
          if (streamFlushTimerRef.current) {
            clearTimeout(streamFlushTimerRef.current);
            streamFlushTimerRef.current = null;
          }
          flushStreamText(placeholderId, true);
          // The sentence speaker (call mode) must stop with the
          // stream — its onEnd never fires on cancel, so the call
          // loop is not left waiting for a voice that will not come.
          opts?.onStreamEnd?.();
          throw error;
        }
        // Transport failed mid-stream with nothing arrived — caller falls back.
        if (!streamTextRef.current.trim()) return null;
        // …with text arrived — keep the partial reply below.
      }
      if (streamFlushTimerRef.current) {
        clearTimeout(streamFlushTimerRef.current);
        streamFlushTimerRef.current = null;
      }
      const accumulated = streamTextRef.current;
      // A plain-text stream that turned out to be one JSON object —
      // the server sent the whole reply at once, not chunks.
      const trimmed = accumulated.trim();
      if (trimmed.startsWith("{")) {
        try {
          const obj = JSON.parse(trimmed) as StreamJson;
          if (typeof obj.reply === "string") {
            streamTextRef.current = obj.reply;
            flushStreamText(placeholderId, true);
            return { ...toResult(obj), streamed: false };
          }
        } catch {
          // Not JSON — keep the raw text as the reply.
        }
      }
      if (!accumulated.trim() && meta.final && typeof meta.final.reply === "string") {
        streamTextRef.current = meta.final.reply;
        flushStreamText(placeholderId, true);
        return { ...toResult(meta.final), streamed: false };
      }
      if (!accumulated.trim()) return null;
      flushStreamText(placeholderId, true);
      // The stream is done — the sentence speaker (call mode) flushes
      // its tail now; its onEnd resumes listening when the last
      // sentence has been spoken.
      opts?.onStreamEnd?.();
      return {
        reply: accumulated,
        offline: false,
        streamed: true,
        ...(meta.final?.truncated ? { truncated: true } : {}),
        ...(meta.final?.pagePreview ? { pagePreview: meta.final.pagePreview } : {}),
        ...(meta.final?.image ? { image: meta.final.image } : {}),
      };
    },
    [flushStreamText, locale, profile?.assistantName, profile?.audienceMode, profile?.name, profile?.tone, scheduleStreamFlush],
  );

  const fetchReply = useCallback(
    async (baseMessages: ChatMessage[], opts?: { confirmedSend?: GmailPendingSend }) => {
      if (!session) return;
      // A new reply cancels any older in-flight one.
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setThinking(true);
      setNotice(null);
      // The in-progress message's id, so the catch below can drop it
      // when it stayed empty (stopped before the first chunk).
      let streamPlaceholderId: string | null = null;
      try {
        // Vision (call-only): one frame from the camera, described by the
        // server, so Zaara's reply can talk about what she sees. Capped at
        // 4s — a slow description never delays the reply; it just goes
        // without vision. The frame is described and dropped, never stored.
        // KIDS MODE: live camera vision is OFF for a child — no frame is
        // captured, no mood is read. The server strips vision for kids
        // too; this client check is the first lock.
        let vision: string | undefined;
        let visionMs = 0;
        const isKidsTurn = normalizeAudienceMode(profile?.audienceMode) === "kids";
        if (!isKidsTurn && callActiveRef.current && cameraStreamRef.current) {
          // ROUND-4: bandwidth-aware frame plan. The old path
          // awaited a ≤40KB frame upload (53KB base64, ~18s of
          // uplink at 2.98KB/s, 4s abort) BEFORE the chat request
          // even started — saturating the same connection the
          // reply and voice need. Now: skip the frame when TTS is
          // in flight or the measured link is under ~12KB/s,
          // shrink it on slow links, cap the wait at 1.5–2.5s,
          // and reuse the last mood description (≤60s old) when
          // a frame is skipped or times out. Audio always wins.
          const plan = visionFramePlan(
            lastMeasuredDownloadBytesPerSecond(),
            isServerVoiceBusy(),
          );
          const frame = plan.skip ? null : await captureVisionFrame(plan.steps);
          if (plan.skip) {
            voiceDiagLog(`vision skipped (${plan.reason}) — audio priority`);
          }
          if (frame) {
            const visionStartedAt = Date.now();
            const visionController = new AbortController();
            const visionTimer = setTimeout(
              () => visionController.abort(),
              plan.awaitMs,
            );
            try {
              vision = await describeVisionFrame(frame, visionController.signal);
            } finally {
              clearTimeout(visionTimer);
            }
            visionMs = Date.now() - visionStartedAt;
            voiceDiagLog(
              `vision frame ${Math.round(visionFrameByteSize(frame) / 1024)}KB plan=${plan.reason} await=${plan.awaitMs}ms took=${visionMs}ms ${vision ? "described" : "vision timeout/none"}`,
            );
            if (vision) {
              lastVisionRef.current = { text: vision, at: Date.now() };
            }
            // Camera turned OFF while vision ran — drop the description.
            // A frame the user no longer wants sent must not reach Zaara.
            if (!cameraStreamRef.current) vision = undefined;
            // Stopped while vision ran — bail out, no reply.
            if (controller.signal.aborted) return;
          }
          if (!vision && cameraStreamRef.current && lastVisionRef.current) {
            const ageMs = Date.now() - lastVisionRef.current.at;
            if (ageMs < 60_000) {
              vision = lastVisionRef.current.text;
              voiceDiagLog(`vision reused cached mood (${Math.round(ageMs / 1000)}s old)`);
            }
          }
        } else if (!isKidsTurn) {
          // Uploaded photo: describe it so Zaara can talk about what she
          // sees. Same 4s cap and silent fallback as call vision.
          const lastUserWithImage = [...baseMessages]
            .reverse()
            .find((m) => m.role === "user" && m.image);
          if (lastUserWithImage?.image) {
            const visionController = new AbortController();
            const visionTimer = setTimeout(() => visionController.abort(), 4000);
            try {
              vision = await describeVisionFrame(lastUserWithImage.image, visionController.signal);
            } finally {
              clearTimeout(visionTimer);
            }
            if (controller.signal.aborted) return;
          }
        }
        // Streaming first: the in-progress message exists from the
        // start, so chunks have somewhere to land and the cursor
        // shows while the reply arrives.
        const placeholder = makeAssistantMessage("");
        streamPlaceholderId = placeholder.id;
        setStreamingId(placeholder.id);
        persist({
          ...session,
          messages: [...baseMessages, placeholder],
          title: sessionTitle([...baseMessages, placeholder]),
        });
        // fal.ai server guard — the last user message may ask for a
        // video from a photo sent in an earlier turn (regenerate, or
        // a client trigger that missed). The photo travels with the
        // request ONLY then, so the server can route it to fal.ai;
        // ordinary chat never sends the photo up. resolveFalPhoto
        // also finds a photo that only survives in storage (the chat
        // was reloaded after the photo was sent).
        const falLastUser = [...baseMessages].reverse().find((m) => m.role === "user");
        const falIntent = falLastUser ? detectFalIntent(falLastUser.text) : null;
        const falPhoto = falIntent
          ? resolveFalPhoto(baseMessages, session?.id, falLastUser?.text ?? "")
          : undefined;
        const attachedImage = falIntent && falPhoto ? falPhoto : undefined;
        let streamed: (SendChatResult & { streamed: boolean }) | null = null;
        const attemptStartedAt = Date.now();
        try {
          // Sentence-streaming voice (call mode, fix #3): while the
          // reply streams in, each chunk is fed to a SentenceSpeaker
          // that reads complete sentences aloud the moment they end —
          // no waiting for the full reply. The speaker is created
          // lazily on the first real delta; its onEnd resumes
          // listening when the last sentence finishes. A delta that
          // looks like a JSON object (a whole-reply body arriving as
          // plain text) is never fed to the speaker.
          // ROUND-3 FIX (SANNI: "calling pe sirf" problem, chat
          // read-aloud fine): streamed call replies were spoken by
          // the BROWSER voice sentence-by-sentence. On a phone with
          // no local Hindi voice that is Chrome's NETWORK voice —
          // per-utterance network synthesis on slow data = ruk-ruk,
          // while read-aloud speaks the finished reply via Gemini
          // MP3 and stays smooth. Stream through the browser voice
          // ONLY when it is local (instant/offline); otherwise let
          // the finished reply speak via speak() (Gemini Sulafat,
          // pre-buffered) like read-aloud does.
          const streamVoiceInfo =
            callActiveRef.current && speakerOnRef.current
              ? browserVoiceInfo(locale)
              : null;
          const streamVoice = Boolean(streamVoiceInfo?.local);
          if (callActiveRef.current && speakerOnRef.current) {
            voiceDiagBeginReply(
              streamVoice ? "call-stream (local browser voice)" : "call (finished reply via speak)",
            );
            voiceDiagLog(
              `browser voice=${streamVoiceInfo ? `${streamVoiceInfo.name} (${streamVoiceInfo.local ? "local" : "REMOTE/network"})` : "none"} streamVoice=${streamVoice} camera=${cameraOn ? "on" : "off"}${visionMs ? ` vision=${visionMs}ms` : ""}`,
            );
          }
          let streamSpoken = false;
          streamed = await attemptStreamReply(baseMessages, controller.signal, placeholder.id, vision, {
            ...(opts?.confirmedSend ? { confirmedSend: opts.confirmedSend } : {}),
            ...(attachedImage ? { attachedImage } : {}),
            ...(streamVoice
              ? {
                  onDelta: (delta) => {
                    if (!delta.trim() || delta.trimStart().startsWith("{")) return;
                    if (!streamSpoken) {
                      streamSpoken = true;
                      streamSpokenRef.current = placeholder.id;
                      callPhaseRef.current = "speaking";
                      setSpeaking(true);
                      speakStartedAtRef.current = Date.now();
                      // Fresh echo reference for THIS reply — the
                      // previous reply's words must not count as echo.
                      spokenSoFarRef.current = "";
                      // ROUND-4: barge watch starts at REAL audio
                      // start (ensureStreamSpeaker onStart), not at
                      // first delta — recognition streams mic audio
                      // to Google continuously, and running it while
                      // the reply/voice is still downloading starves
                      // the same weak connection.
                    }
                    spokenSoFarRef.current += delta;
                    const speaker = ensureStreamSpeaker();
                    speaker.push(delta);
                  },
                  onStreamEnd: () => {
                    // Stopped mid-stream: cancel the voice with the
                    // request, never speak the tail of a stopped reply.
                    if (controller.signal.aborted) {
                      streamSpeakerRef.current?.cancel();
                      streamSpeakerRef.current = null;
                      return;
                    }
                    streamSpeakerRef.current?.finish();
                  },
                }
              : {}),
          });
        } catch (error) {
          if ((error as { name?: string } | null)?.name === "AbortError") throw error;
          streamed = null;
        }
        if (streamed) {
          if (streamed.fal) {
            // The server routed this to fal.ai — drop the empty
            // placeholder and poll the job instead of showing the
            // progress text as a plain reply.
            setSession((prev) =>
              prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== placeholder.id) } : prev,
            );
            setStreamingId(null);
            await pollFalJob(
              { ...session, messages: baseMessages, title: sessionTitle(baseMessages) },
              streamed.fal.kind,
              streamed.fal.requestId,
            );
            return;
          }
          const finalMessage: ChatMessage = {
            ...placeholder,
            text: streamed.reply,
            ...(streamed.image ? { image: streamed.image } : {}),
            ...(streamed.truncated ? { truncated: true } : {}),
            ...(streamed.pagePreview ? { pagePreview: streamed.pagePreview } : {}),
          };
          if (streamed.schedule) {
            const existing = loadSchedules();
            if (!existing.some((s) => s.id === streamed.schedule!.id)) {
              saveSchedules([...existing, streamed.schedule]);
            }
          }
          if (streamed.jobs?.length) {
            saveStoredJobs(streamed.jobs as WorkerJob[]);
          }
          if (streamed.superBrain) {
            const taskText = [...baseMessages].reverse().find((m) => m.role === "user")?.text ?? "";
            registerSuperBrain(streamed.superBrain, taskText, session.id);
          }
          if (streamed.pagePreview) {
            // Remember the page she read — follow-up questions
            // answer from it (research memory, on-device, deletable).
            try {
              saveResearchMemory({
                question: `Page: ${streamed.pagePreview.title ?? streamed.pagePreview.url}`,
                summary: (streamed.pagePreview.description ?? streamed.pagePreview.text ?? "").slice(0, 600),
                papers: [],
              });
            } catch { /* memory is best-effort, never blocks the reply */ }
          }
          const nextMessages = [...baseMessages, finalMessage];
          persist({ ...session, messages: nextMessages, title: sessionTitle(nextMessages) });
          setPendingGmailSend(streamed.pendingAction ?? null);
          showSpeakingFor(streamed.reply);
          return;
        }
        // No stream (or the attempt failed before any text) — drop
        // the empty placeholder and use the plain JSON reply path.
        // FIX (2026-12-12): if the first attempt already burned
        // >20s (server working / slow network / provider quota),
        // repeating the SAME heavy request only dies again and
        // doubles quota burn. Answer honestly in the user's
        // language instead; message preserved, Try again works.
        if (Date.now() - attemptStartedAt > 20000) {
          const lastUserText = [...baseMessages].reverse().find((m) => m.role === "user")?.text;
          const failMessage: ChatMessage = {
            ...placeholder,
            text: networkErrorReply(locale, lastUserText),
          };
          const nextMessages = [...baseMessages, failMessage];
          persist({ ...session, messages: nextMessages, title: sessionTitle(nextMessages) });
          setStreamingId(null);
          setNoticeText(networkErrorReply(locale, lastUserText));
          setNotice("sendFailed");
          return;
        }
        setSession((prev) =>
          prev ? { ...prev, messages: prev.messages.filter((m) => m.id !== placeholder.id) } : prev,
        );
        setStreamingId(null);
        const result = await sendChat({
          messages: baseMessages,
          locale,
          name: profile?.name || undefined,
          assistantName: profile?.assistantName || undefined,
          // Long-term memory travels with every turn — a new chat still
          // knows what the user told her before.
          memories: recallFactsForPrompt(),
          tone: profile?.tone ?? "warm",
          vision,
          signal: controller.signal,
          // The user's own Gmail token travels with the chat request, so
          // a spoken "mere naye email dikhao" can actually read the inbox.
          gmailToken: loadGmailConnection()?.accessToken,
          gmailScopes: loadGmailConnection()?.scopes,
          gmailConfirmedSend: opts?.confirmedSend,
          // Autonomous mode, enabled once by SANNI on this device
          // (default OFF). Travels with the request so the server
          // can gate autonomous posting by it.
          autonomous: loadAutonomousSetting(),
          // Who is using Zaara — kids / student / young / professional /
          // senior. Kids mode swaps the whole server persona to the
          // kids-safe one and drops memories from the prompt.
          audienceMode: normalizeAudienceMode(profile?.audienceMode),
          learnedSkills: loadLearnedSkills(),
          researchMemories: recallResearchMemories(
            [...baseMessages].reverse().find((m) => m.role === "user")?.text ?? "",
          ),
          researchUpdates:
            normalizeAudienceMode(profile?.audienceMode) !== "kids"
              ? [
                  ...recentResearchDigestLines(loadResearchTopics(), locale === "hi" ? "hi" : "en"),
                  ...reminderDigestLines(locale === "hi" ? "hi" : "en"),
                  ...recentDiscoveryDigestLines(latestDiscoveryReport(), locale === "hi" ? "hi" : "en"),
                ]
              : [],
          // fal.ai server guard — the photo travels ONLY when the last
          // user message asks to make an image/video from it.
          ...(attachedImage ? { attachedImage } : {}),
          // CALL MODE (2026-12-11): short phone-call replies for this
          // turn only (same flag as the stream path above).
          ...(callActiveRef.current ? { callMode: true } : {}),
        });
        // The server routed this to fal.ai (its guard caught a missed
        // trigger) — poll the job instead of showing the progress text.
        if (result.fal) {
          await pollFalJob(
            { ...session, messages: baseMessages, title: sessionTitle(baseMessages) },
            result.fal.kind,
            result.fal.requestId,
          );
          return;
        }
        // A daily schedule the server detected ("roz subah 8 baje...") —
        // save it on THIS device (localStorage), and mirror it to the
        // server queue too, so the daily Vercel cron can run it even
        // when the app is closed. The mirror is best-effort — if it
        // fails, the device schedule still runs when the app opens.
        if (result.schedule) {
          const existing = loadSchedules();
          if (!existing.some((s) => s.id === result.schedule!.id)) {
            saveSchedules([...existing, result.schedule]);
            void mirrorScheduleToServer(result.schedule);
          }
        }
        // Worker jobs from a fan-out reply — keep their last-known
        // status on this device so the Workers page shows them.
        if (result.jobs?.length) {
          saveStoredJobs(result.jobs as WorkerJob[]);
        }
        if (result.superBrain) {
          const taskText = [...baseMessages].reverse().find((m) => m.role === "user")?.text ?? "";
          registerSuperBrain(result.superBrain, taskText, session.id);
        }
        const assistantMessage = makeAssistantMessage(result.reply, result.image, result.truncated === true, result.pagePreview);
        const nextMessages = [...baseMessages, assistantMessage];
        persist({
          ...session,
          messages: nextMessages,
          title: sessionTitle(nextMessages),
        });
        // A send draft is now awaiting confirmation — the "Bhej dun?"
        // bar shows above the composer until the user says yes or no.
        setPendingGmailSend(result.pendingAction ?? null);
        // Typed chat stays silent — the speaker turns on only when the
        // user taps the speaker icon on a reply, or during a call.
        // The avatar presents the reply — "bol rahi hai" with glow and
        // waveform — even when the device has no voice for it.
        showSpeakingFor(result.reply);
        // Haptics (native shell only, no-op on web): the reply landed.
        void hapticSuccess();
      } catch (error) {
        // Stopped by the user — that is not a failure, so no error notice.
        clearSpeakVisual();
        // An empty in-progress message never lingers; a partial
        // streamed reply stays, so the user keeps what arrived.
        if (streamPlaceholderId) {
          const id = streamPlaceholderId;
          setSession((prev) =>
            prev ? { ...prev, messages: prev.messages.filter((m) => !(m.id === id && m.text.trim() === "")) } : prev,
          );
        }
        if ((error as { name?: string } | null)?.name !== "AbortError") {
          // Error in the USER's language, not English chrome
          // (2026-12-12 screenshot: Hindi prompt, English banner).
          const lastUserText = [...baseMessages].reverse().find((m) => m.role === "user")?.text;
          setNoticeText(networkErrorReply(locale, lastUserText));
          setNotice("sendFailed");
          // Haptics (native shell only, no-op on web): the send failed.
          void hapticError();
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setStreamingId(null);
        setThinking(false);
      }
    },
    [attemptStreamReply, captureVisionFrame, clearSpeakVisual, describeVisionFrame, locale, persist, pollFalJob, profile?.assistantName, profile?.audienceMode, profile?.name, profile?.tone, registerSuperBrain, session, showSpeakingFor],
  );

  /**
   * fal.ai generation from the user's OWN attached photo — image
   * (PuLID, same face, new scene) or video (Wan 2.2, ~5s). The photo
   * is the user's own selfie; the key lives in Vercel env (FAL_KEY),
   * never in the browser. Flow: POST /api/fal submits to the fal
   * queue and returns a request_id at once, then this polls GET
   * /api/fal every 5s (max ~5 min) — a slow video never hits the
   * 60s serverless limit, and the progress message stays honest
   * ("ban raha hai…") instead of a fake image. Stop cancels the
   * polling for real via abortRef, like every other reply.
   */
  const runFalGeneration = useCallback(
    async (base: ChatSession, imageDataUrl: string, prompt: string, kind: FalKind) => {
      const hi = locale === "hi" || locale === "mr";
      const controller = new AbortController();
      abortRef.current?.abort();
      abortRef.current = controller;
      setThinking(true);
      setNotice(null);
      const progressText = falProgressText(kind, 0, hi);
      const progressMsg = makeAssistantMessage(progressText);
      persist({
        ...base,
        messages: [...base.messages, progressMsg],
        title: sessionTitle([...base.messages, progressMsg]),
      });
      /** Replace the progress message with the finished reply. */
      const finish = (final: ChatMessage) => {
        persist({
          ...base,
          messages: [...base.messages, final],
          title: sessionTitle([...base.messages, final]),
        });
        showSpeakingFor(final.text);
        setThinking(false);
      };
      const stoppedText = hi ? "Rok diya — generation band kar di." : "Stopped — generation cancelled.";
      const failedText = hi
        ? "Maaf karo, ye abhi ban nahi paya — dobara koshish karo."
        : "Sorry, that couldn't be made right now — please try again.";
      try {
        const submitRes = await fetch("/api/fal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, prompt, image: imageDataUrl, locale }),
          signal: controller.signal,
        });
        if (!submitRes.ok) {
          // LIVE FIX 2026-12-11: the old code showed the server's
          // reason ONLY for 503 (no key) and hid every other real
          // cause (credits, bad key, photo too large) behind the
          // generic line. The server sanitises the reason, so it is
          // safe to show whenever one came back.
          let detail = "";
          try {
            const data = (await submitRes.json()) as { error?: string };
            detail = data?.error ?? "";
          } catch {
            // Keep the generic honest message below.
          }
          finish(makeAssistantMessage(detail ? detail : failedText));
          return;
        }
        const submitted = (await submitRes.json()) as { requestId?: string };
        if (!submitted.requestId) {
          finish(makeAssistantMessage(failedText));
          return;
        }
        const outcome = await pollFalUntilDone(kind, submitted.requestId, controller.signal, (elapsed) => {
          persist({ ...base, messages: [...base.messages, { ...progressMsg, text: falProgressText(kind, elapsed, hi) }], title: sessionTitle([...base.messages, progressMsg]) });
        });
        if (outcome.outcome === "stopped") {
          finish(makeAssistantMessage(stoppedText));
          return;
        }
        if (outcome.outcome === "failed") {
          finish(makeAssistantMessage(`${outcome.error ?? failedText} ${falRetryText(kind, hi)}`));
          return;
        }
        if (outcome.outcome === "timeout") {
          finish(
            makeAssistantMessage(
falTimeoutText(kind, hi),
            ),
          );
          return;
        }
        const caption =
          kind === "video"
            ? hi
              ? "Ye lo, tumhari photo se video ban gaya ❤️ Kaisa laga?"
              : "Here you go, your video from your photo is ready ❤️ How is it?"
            : hi
              ? "Ye lo, tumhari photo se image ban gayi ❤️ Kaisi lagi?"
              : "Here you go, your image from your photo is ready ❤️ How is it?";
        finish({
          ...progressMsg,
          text: caption,
          ...(kind === "video" ? { video: outcome.url } : { image: outcome.url }),
        });
      } catch (error) {
        if ((error as { name?: string } | null)?.name === "AbortError") {
          finish(makeAssistantMessage(stoppedText));
          return;
        }
        finish(makeAssistantMessage(failedText));
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setThinking(false);
      }
    },
    [locale, persist, showSpeakingFor],
  );

  /**
   * Poll a fal.ai job the SERVER already submitted (the /api/chat
   * guard routed a missed video/image request to fal.ai and returned
   * the requestId). Same progress message and finish as
   * runFalGeneration — the user sees "ban raha hai…" either way.
   * Used by fetchReply when the reply carries `fal: { kind, requestId }`.
   * A plain function (not useCallback) so fetchReply, defined earlier
   * in this file, can call it — function declarations hoist.
   */
  async function pollFalJob(base: ChatSession, kind: FalKind, requestId: string) {
      const hi = locale === "hi" || locale === "mr";
      const controller = new AbortController();
      abortRef.current?.abort();
      abortRef.current = controller;
      setThinking(true);
      setNotice(null);
      const progressText = falProgressText(kind, 0, hi);
      const progressMsg = makeAssistantMessage(progressText);
      persist({
        ...base,
        messages: [...base.messages, progressMsg],
        title: sessionTitle([...base.messages, progressMsg]),
      });
      /** Replace the progress message with the finished reply. */
      const finish = (final: ChatMessage) => {
        persist({
          ...base,
          messages: [...base.messages, final],
          title: sessionTitle([...base.messages, final]),
        });
        showSpeakingFor(final.text);
        setThinking(false);
      };
      const stoppedText = hi ? "Rok diya — generation band kar di." : "Stopped — generation cancelled.";
      const failedText = hi
        ? "Maaf karo, ye abhi ban nahi paya — dobara koshish karo."
        : "Sorry, that couldn't be made right now — please try again.";
      try {
        const outcome = await pollFalUntilDone(kind, requestId, controller.signal, (elapsed) => {
          persist({ ...base, messages: [...base.messages, { ...progressMsg, text: falProgressText(kind, elapsed, hi) }], title: sessionTitle([...base.messages, progressMsg]) });
        });
        if (outcome.outcome === "stopped") {
          finish(makeAssistantMessage(stoppedText));
          return;
        }
        if (outcome.outcome === "failed") {
          finish(makeAssistantMessage(`${outcome.error ?? failedText} ${falRetryText(kind, hi)}`));
          return;
        }
        if (outcome.outcome === "timeout") {
          finish(
            makeAssistantMessage(
falTimeoutText(kind, hi),
            ),
          );
          return;
        }
        const caption =
          kind === "video"
            ? hi
              ? "Ye lo, tumhari photo se video ban gaya ❤️ Kaisa laga?"
              : "Here you go, your video from your photo is ready ❤️ How is it?"
            : hi
              ? "Ye lo, tumhari photo se image ban gayi ❤️ Kaisi lagi?"
              : "Here you go, your image from your photo is ready ❤️ How is it?";
        finish({
          ...progressMsg,
          text: caption,
          ...(kind === "video" ? { video: outcome.url } : { image: outcome.url }),
        });
      } catch (error) {
        if ((error as { name?: string } | null)?.name === "AbortError") {
          finish(makeAssistantMessage(stoppedText));
          return;
        }
        finish(makeAssistantMessage(failedText));
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setThinking(false);
      }
  }

  const send = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      const attachment = pendingImage
        ? { image: pendingImage }
        : pendingFile
          ? { fileName: pendingFile.name, fileSize: pendingFile.size }
          : undefined;
      if ((!text && !attachment) || thinking || !session) return;
      // Timestamp for the send->call guard (see lastSendAtRef).
      lastSendAtRef.current = Date.now();
      // A photo/file sent without words still needs a caption — for the
      // chat history and for Zaara to reply to.
      const caption =
        text ||
        (attachment && "image" in attachment
          ? locale === "hi"
            ? "Ye photo dekho"
            : "Look at this photo"
          : locale === "hi"
            ? "Ye file dekho"
            : "Look at this file");
      setPendingImage(null);
      setPendingFile(null);
      setInput("");
      setNotice(null);
      stopSpeaking();
      clearSpeakVisual();

      const userMessage = makeUserMessage(caption, attachment);
      const withUser: ChatSession = {
        ...session,
        messages: [...session.messages, userMessage],
        title: sessionTitle([...session.messages, userMessage]),
      };
      persist(withUser);
      // Haptics (native shell only, no-op on web): the send buzz.
      void hapticSend();

      // Sensitive topics are answered locally, with care — Medical
      // Mode order, same as the server: emergency FIRST (112 +
      // nearest hospital), self-harm (14416), prescription refusal,
      // kids health (trusted adult + doctor), early-warning pattern
      // (doctor this week), ambiguous treatment ask (one gentle
      // clarifying question — research vs own trouble, never
      // assume patient). Research-framed asks fall through to
      // the PubMed research path, never triage. Other medical questions fall through to
      // the server (persona safety rules + PubMed research +
      // disclaimer) — they are no longer blanket-refused.
      const medicalLocale = locale === "hi" ? "hi" : "en";
      const kidsTurn = normalizeAudienceMode(profile?.audienceMode) === "kids";
      const medicalIntent = detectMedicalIntent(text);
      const emergency = detectEmergency(text);
      const check = checkSafetyDetail(text);
      const localSafetyReply = emergency.emergency
        ? medicalEmergencyReply(medicalLocale, { kids: kidsTurn, suicidal: emergency.suicidal })
        : check.flag === "self-harm"
          ? selfHarmReply(locale)
          : isPrescriptionRequest(text)
            ? prescriptionRefusalReply(medicalLocale, { kids: kidsTurn })
            : kidsTurn && medicalIntent.isMedical
              ? kidsMedicalReply(medicalLocale)
              : medicalIntent.kind === "early-warning"
                ? earlyWarningReply(medicalLocale, detectEarlyWarning(text).signs)
                : medicalIntent.kind === "medical-clarify"
                  ? medicalClarifyReply(medicalLocale)
                : isLegalVerdictRequest(text)
                  ? legalVerdictRefusalReply(medicalLocale)
                  : isFinancialDecisionRequest(text)
                    ? financialDecisionRefusalReply(medicalLocale)
                    : check.needsSupport && !medicalIntent.isMedical
                  ? supportReply(locale)
                  : null;
      if (localSafetyReply) {
        // Red flag stops triage Q&A immediately (112 first above).
        if (emergency.emergency) clearTriageState(session.id);
        persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(localSafetyReply)] });
        showSpeakingFor(localSafetyReply);
        return;
      }

      // Smart Clinical Triage: a symptom message first gets 2-3
      // short essential questions (never a lecture, never 10
      // questions). State lives on this device per chat session
      // (true deletion wired); the user's answer then falls
      // through to the server, whose persona gives differential
      // possibilities, tests to ask the doctor about, care plan
      // and a Doctor Visit Card. Kids health already returned
      // above; report/medicine/research have their own paths.
      if (!kidsTurn) {
        const triage = loadTriageState(session.id);
        if (triage?.stage === "asked" && text.trim()) {
          saveTriageState({ ...triage, stage: "answered", answers: text.trim().slice(0, 500), updatedAt: Date.now() });
        } else if (!triage && needsTriageQuestions(text)) {
          saveTriageState({
            sessionId: session.id,
            symptomText: text.trim().slice(0, 500),
            stage: "asked",
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
          const reply = triageQuestionsReply(medicalLocale, text);
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
      }

      // A Gmail send is awaiting confirmation ("Bhej dun?").
      // Voice ("haan, bhej do") and the tap buttons above the composer
      // both land here — never voice-only, never tap-only.
      if (pendingGmailSend) {
        if (isGmailAffirmation(text)) {
          const confirmed = pendingGmailSend;
          setPendingGmailSend(null);
          await fetchReply(withUser.messages, { confirmedSend: confirmed });
          return;
        }
        if (isGmailRefusal(text)) {
          setPendingGmailSend(null);
          const reply = gmailCancelledReply(locale);
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
        // A new topic — the stale draft is dropped, never sent.
        setPendingGmailSend(null);
      }

      // A name command ("mera naam Sanni hai" / "tumhara naam Naina hai") —
      // typed chat only, never in a call. She saves it herself on this
      // device and confirms warmly; no LLM call for this turn.
      if (!callActiveRef.current) {
        const handled = handleNameCommand(text);
        if (handled) {
          setProfile(loadProfile());
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(handled.reply)] });
          showSpeakingFor(handled.reply);
          return;
        }
      }

      // A "remember this" command ("yaad rakhna ki mujhe chai pasand
      // hai") — typed chat only, never in a call. She saves the fact
      // herself on this device and confirms warmly; no LLM call for
      // this turn. The fact survives into every later chat.
      if (!callActiveRef.current) {
        const remembered = handleRememberCommand(text);
        if (remembered) {
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(remembered.reply)] });
          showSpeakingFor(remembered.reply);
          return;
        }
      }

      // Autonomous mode ("autonomous on karo" / "autonomous band karo")
      // — typed chat only, never in a call. SANNI gives power ONCE;
      // when ON, Zaara does small jobs without asking again. Default
      // OFF; "band karo" turns it off instantly. Every change is
      // logged on this device so SANNI can review it. No LLM call.
      if (!callActiveRef.current) {
        const autoCmd = parseAutonomousCommand(text);
        if (autoCmd) {
          const nextOn = autoCmd === "on" ? true : autoCmd === "off" ? false : loadAutonomousSetting();
          if (autoCmd === "on" || autoCmd === "off") {
            saveAutonomousSetting(nextOn);
            addAutonomousLog(autoCmd === "on" ? "autonomous-on" : "autonomous-off", "SANNI ne chat se autonomous mode badla.");
          }
          const reply = autonomousReply(autoCmd, nextOn, locale);
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
      }

      // Virtual Practice (2026-12-12) — "practice karo" runs one
      // synthetic-case round on this device: presenter cases, her
      // real safety/routing layer answers, Critic scores, galti +
      // seekh saved with creator credit. Kids get gentle paheli/
      // study practice only, never medical cases. Practice score
      // is never certification — the summary says so every time.
      if (!callActiveRef.current && isPracticeCommand(text)) {
        const replyLocale = locale === "hi" ? "hi" : "en";
        const round = runPracticeRound(replyLocale, { kids: kidsTurn });
        persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(round.summary)] });
        showSpeakingFor(round.summary);
        return;
      }

      // Zaara-bhasha + ancient-language honesty (2026-12-12) —
      // typed chat only. "apni bhasha me bolo" / "alien language
      // mode" toggles her fun invented language; every conlang
      // reply carries its meaning below (Translate-for-Human).
      // Encode/decode/dictionary are deterministic on this device.
      // Safety/medical/outreach never ride the conlang — those
      // commands simply do not match here, and the server drops
      // conlang mode for such turns. Kids: same fun, meaning
      // always shown, no new words saved for a child.
      if (!callActiveRef.current) {
        const conlangCmd = detectConlangCommand(text);
        if (conlangCmd) {
          const replyLocale = locale === "hi" ? "hi" : "en";
          const reply = conlangCommandReply(conlangCmd, replyLocale, { kids: kidsTurn });
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
        if (isBioacousticsQuestion(text)) {
          const replyLocale = locale === "hi" ? "hi" : "en";
          const reply = bioacousticsReply(replyLocale);
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
        if (isAncientLanguageQuestion(text)) {
          const replyLocale = locale === "hi" ? "hi" : "en";
          const reply = ancientLanguageReply(replyLocale);
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
      }

      // Phases 21-30 commands (2026-12-13) — lambi yaad, document,
      // coding sandbox, honest doors. Typed chat only; kids never
      // save long memory/documents; nothing fake-live is claimed.
      if (!callActiveRef.current) {
        const replyLocale = locale === "hi" ? "hi" : "en";
        const lmCmd = detectLongMemoryCommand(text);
        const docCmd = !lmCmd ? detectDocumentCommand(text) : null;
        const codeCmd = !lmCmd && !docCmd ? detectCodingCommand(text) : null;
        const doorCmd = !lmCmd && !docCmd && !codeCmd ? detectFutureDoorCommand(text) : null;
        if (lmCmd || docCmd || codeCmd || doorCmd) {
          let reply: string;
          if (lmCmd) {
            if (kidsTurn) reply = replyLocale === "hi" ? "Main bachchon ki purani baatein save nahi karti — hum bas saath me seekhte hain. Batao, aaj kya jaanna hai?" : "I do not save children's old chats — we just learn together. Tell me, what shall we explore today?";
            else if (lmCmd.kind === "build") reply = longMemoryBuildReply(buildLongMemory(loadSessions()), replyLocale);
            else if (lmCmd.kind === "status") reply = longMemoryStatusReply(loadLongMemory(), replyLocale);
            else if (lmCmd.kind === "delete-all") { clearLongMemory(); reply = replyLocale === "hi" ? "Lambi yaad delete ho gayi — is device se poori tarah mit gayi, koi chhupi copy nahi." : "Long memory deleted — gone from this device completely, no hidden copy."; }
            else reply = longMemoryRecallReply(recallLongMemory(lmCmd.query), replyLocale);
          } else if (docCmd) {
            if (docCmd.kind === "delete-all") { clearDocuments(); reply = replyLocale === "hi" ? "Saare document is device se delete ho gaye." : "All documents deleted from this device."; }
            else if (docCmd.kind === "list") {
              const docs = loadDocuments();
              reply = docs.length ? docs.map((d) => `• ${d.title} (${d.kind})`).join("\n") : replyLocale === "hi" ? "Abhi koi document save nahi hai. Kaho \"report banao: topic\"." : "No documents saved yet. Say \"make a report: topic\".";
            } else if (docCmd.kind === "download-last") {
              const last = loadDocuments()[0];
              const file = last ? downloadDocument(last, docCmd.format) : null;
              reply = last ? documentReply(last, replyLocale, file) : replyLocale === "hi" ? "Download ke liye koi document nahi hai — pehle \"report banao\" kaho." : "No document to download — say \"make a report\" first.";
            } else {
              const doc = docCmd.kind === "from-chat" ? documentFromChat(withUser, replyLocale) : buildDocument({ kind: docCmd.docKind, title: docCmd.title, body: docCmd.body, locale: replyLocale });
              saveDocument(doc, { kids: kidsTurn });
              reply = documentReply(doc, replyLocale, downloadDocument(doc, "md"));
            }
          } else if (codeCmd) reply = codingReply(codeCmd, replyLocale);
          else if (doorCmd!.kind === "travel") reply = travelReply(buildTravelPlan(doorCmd!.from, doorCmd!.to), replyLocale);
          else if (doorCmd!.kind === "extension") reply = extensionReply(replyLocale);
          else if (doorCmd!.kind === "video") reply = videoUnderstandReply(replyLocale);
          else if (doorCmd!.kind === "connectors") reply = connectorStatusReply(replyLocale);
          else if (doorCmd!.kind === "playstore") reply = playStoreReply(replyLocale);
          else {
            // push / email-login / engines: ask the server door state.
            let doors: Record<string, boolean> | null = null;
            let engineMap: Record<string, boolean> | null = null;
            try { const r = await fetch("/api/health"); const j = await r.json(); doors = j?.doors ?? null; engineMap = Object.fromEntries((j?.engines ?? []).map((e: { id: string; connected: boolean }) => [e.id, e.connected])); } catch { doors = null; }
            if (doorCmd!.kind === "push") reply = pushReply(pushReadiness(doors ? Boolean(doors.pushConfigured) : null), replyLocale);
            else if (doorCmd!.kind === "email-login") reply = emailLoginReply(doors ? Boolean(doors.emailLoginBackendConfigured) : null, replyLocale);
            else reply = cheapEngineReply(doors ? { gemini: Boolean(engineMap?.gemini), groq: Boolean(engineMap?.groq), openrouter: Boolean(engineMap?.openrouter), deepseek: Boolean(doors.deepseekConfigured), qwen: Boolean(doors.qwenConfigured) } : null, replyLocale);
          }
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
      }

      // Phases 31-50 studio commands (2026-12-13) — CSV, sheet,
      // presentation/resume/email draft, calendar/habit/task/goal,
      // budget/shopping/news honesty, flashcards/quiz, privacy.
      // Typed chat only; kids get replies, nothing is saved.
      if (!callActiveRef.current) {
        const studioCmd = detectStudioCommand(text);
        if (studioCmd) {
          const reply = studioReply(studioCmd, locale === "hi" ? "hi" : "en", { kids: kidsTurn });
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
      }

      // Phases 51-100 studio-2 commands (2026-12-13) — math,
      // learning/life/work/care/tools/research helpers. Typed
      // chat only; kids get replies, nothing is saved.
      if (!callActiveRef.current) {
        const studio2Cmd = detectStudio2Command(text);
        if (studio2Cmd) {
          const reply = studio2Reply(studio2Cmd, locale === "hi" ? "hi" : "en", { kids: kidsTurn });
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
      }

      // Phase 4/5 commands (2026-12-13) — sensors manual readings,
      // account/transfer honesty, memory health. Kids never save.
      if (!callActiveRef.current) {
        const replyLocale = locale === "hi" ? "hi" : "en";
        const sensorCmd = detectSensorCommand(text);
        const accountCmd = !sensorCmd ? detectAccountCommand(text) : null;
        const memoryAsk = !sensorCmd && !accountCmd && /(yaad ki haalat|memory health|kitna yaad hai|meri yaad)/i.test(text);
        if (sensorCmd || accountCmd || memoryAsk) {
          let reply: string;
          if (kidsTurn && sensorCmd?.kind === "add") {
            reply = replyLocale === "hi" ? "Sehat ki reading main bachchon ke liye save nahi karti — kisi bade ko batao, woh doctor se poochhenge." : "I do not save health readings for children — tell a grown-up, they will ask a doctor.";
          } else if (sensorCmd?.kind === "add") {
            const rec = addManualReading(sensorCmd.metric, sensorCmd.value, sensorCmd.value2);
            reply = rec ? addedReadingReply(rec, replyLocale) : replyLocale === "hi" ? "Ye value sahi nahi lag rahi — dobara check karke batao, main galat reading save nahi karungi." : "That value does not look right — check and tell me again; I will not save a wrong reading.";
          } else if (sensorCmd?.kind === "summary") reply = readingsSummaryReply(replyLocale);
          else if (sensorCmd?.kind === "status") reply = sensorStatusReply(replyLocale);
          else if (accountCmd) reply = accountReply(accountCmd, replyLocale);
          else reply = memoryHealthReply(loadMemoryEntries(), replyLocale);
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
      }

      // Phase 11/12/13 commands (2026-12-13) — screen share door,
      // local reminders, kheti/padhai/kaam modes. Typed chat only;
      // screen capture runs only on this explicit ask (browser
      // permission still decides), one frame, tracks stopped at
      // once, frame waits as pending attachment until Send.
      if (!callActiveRef.current) {
        const replyLocale = locale === "hi" ? "hi" : "en";
        const screenCmd = detectScreenCommand(text);
        const reminderCmd = !screenCmd ? detectReminderCommand(text) : null;
        const lifeCmd = !screenCmd && !reminderCmd ? detectLifeModeCommand(text) : null;
        if (screenCmd || reminderCmd || lifeCmd) {
          let reply: string;
          if (screenCmd) {
            if (kidsTurn) reply = screenKidsReply(replyLocale);
            else if (screenCmd.kind === "guide" || !screenShareSupported()) {
              reply = screenGuideReply(replyLocale, screenShareSupported());
              // Phone: open the Screenshot Guide panel with the reply
              // so the Photos button is right there — no dead end.
              if (!screenShareSupported()) openScreenshotGuide();
            } else {
              const frame = await captureScreenFrame();
              if (frame) {
                setPendingImage(frame);
                reply = replyLocale === "hi"
                  ? "Screen ka ek frame aa gaya hai, neeche attachment me dikh raha hai. Apna sawal likh kar Send dabao — main frame dekh kar samjhaungi. Recording nahi hui, kuch save nahi hua."
                  : "One frame of your screen is here as an attachment below. Write your question and tap Send — I will look at the frame and explain. No recording happened, nothing was saved.";
              } else {
                reply = replyLocale === "hi"
                  ? "Screen share nahi ho paya — manzoori nahi mili ya browser ne roka. Koi baat nahi: us screen ka screenshot photo bhej do, main waisa hi samjha dungi."
                  : "Screen sharing did not happen — permission was not given or the browser blocked it. No worry: send a screenshot photo of that screen and I will explain it the same way.";
              }
            }
          } else if (reminderCmd) {
            reply = kidsTurn
              ? replyLocale === "hi" ? "Reminder main bachchon ke liye save nahi karti — kisi bade ko bata do, woh yaad dila denge." : "I do not save reminders for children — tell a grown-up, they will remind you."
              : reminderReply(reminderCmd, replyLocale);
          } else {
            reply = kidsTurn && lifeCmd!.mode !== "padhai"
              ? replyLocale === "hi" ? "Ye mode bado ke liye hai. Hum padhai ka mazaa karte hain — batao, aaj kya seekhna hai?" : "That mode is for grown-ups. Let us enjoy studying — tell me, what shall we learn today?"
              : lifeModeReply(lifeCmd!, replyLocale);
          }
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          return;
        }
      }

      // Science Lab commands (Phase 3, 2026-12-13) — typed chat
      // only: "science lab chalao" runs one due queue topic now;
      // "discovery report dikhao" answers from the saved report;
      // "science lab me X jodo" queues a topic. Queue/reports live
      // on this device. Kids mode never saves lab work. Simple or
      // emotional talk never matches the detector.
      if (!callActiveRef.current) {
        const labCmd = detectScienceLabCommand(text);
        if (labCmd) {
          const replyLocale = locale === "hi" ? "hi" : "en";
          if (kidsTurn) {
            const reply =
              replyLocale === "hi"
                ? "Wah, vigyan ki baat! Main bachchon ke liye lab report save nahi karti — bas saath me hairan hote hain. Batao, kya jaanna hai?"
                : "Science talk, lovely! I do not save lab reports for children — we just wonder together. Tell me, what would you like to know?";
            persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
            showSpeakingFor(reply);
            return;
          }
          if (labCmd.kind === "list-queue") {
            const reply = labQueueReply(loadLabTopics(), replyLocale);
            persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
            showSpeakingFor(reply);
            return;
          }
          if (labCmd.kind === "show-report") {
            const reply = discoveryReportReply(latestDiscoveryReport(), replyLocale);
            persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
            showSpeakingFor(reply);
            return;
          }
          if (labCmd.kind === "add-topic") {
            const added = addLabTopic(labCmd.topic);
            const reply = added
              ? addLabTopicReply(added.topic, replyLocale, { existed: added.existed })
              : replyLocale === "hi"
                ? "Topic queue me nahi jud paya — lab queue bhari hui hai ya naam bahut chhota hai. Workers page par purana topic delete karke phir kaho."
                : "That topic could not be queued — the lab queue is full or the name is too short. Delete an old topic on the Workers page and ask again.";
            persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
            showSpeakingFor(reply);
            return;
          }
          // run-lab — explicit ask is the consent (Tier 1 work,
          // user-triggered), autonomous setting does not gate it.
          const topic = pickLabTopic();
          const reply = !topic
            ? replyLocale === "hi"
              ? "Science Lab queue khaali hai. Kaho \"science lab me antariksh jodo\" — main shuru kar dungi."
              : "The Science Lab queue is empty. Say \"add space to the science lab\" — I will start right away."
            : replyLocale === "hi"
              ? `Theek hai, Science Lab chal raha hai — due topic "${topic.name}" ki jaanch asli sources se ho rahi hai. Discovery Report taiyaar karke dungi.`
              : `Alright, the Science Lab is running — checking the due topic "${topic.name}" against real sources. I will bring the Discovery Report.`;
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          if (topic) {
            void runLabRoundClient(topic).then((report) => {
              appendAssistantMessage(
                report ??
                  (replyLocale === "hi"
                    ? "Science Lab round abhi nahi ho paya — server se jawab nahi aaya. Main andaze se koi khoj nahi bata rahi; thodi der me phir kaho."
                    : "The Science Lab round could not run right now — the server did not answer. I am not inventing any finding; ask again in a moment."),
              );
            });
          }
          return;
        }
      }

      // Self-Research commands (2026-12-12) — typed chat only:
      // "antariksh par research karo aur yaad rakho" saves a topic
      // and runs its first update; "meri research update karo"
      // checks every topic now; "kya naya mila?" answers from saved
      // findings. Topics live on this device, so this is handled
      // here like autonomous/remember commands. Kids mode never
      // saves research topics or findings. Simple/emotional talk
      // never matches the detector, so it never spawns work.
      if (!callActiveRef.current) {
        const researchCmd = detectSelfResearchCommand(text);
        if (researchCmd) {
          const replyLocale = locale === "hi" ? "hi" : "en";
          if (kidsTurn) {
            const reply =
              replyLocale === "hi"
                ? "Wah, kitni achhi jigyasa hai! Main bachchon ke liye research save nahi karti — bas saath me hairan hote hain. Batao, is baare me kya jaanna hai?"
                : "What lovely curiosity! I do not save research for children — we just wonder together. Tell me, what would you like to know about it?";
            persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
            showSpeakingFor(reply);
            return;
          }
          if (researchCmd.kind === "list-topics") {
            const reply = topicListReply(loadResearchTopics(), replyLocale);
            persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
            showSpeakingFor(reply);
            return;
          }
          if (researchCmd.kind === "whats-new") {
            const reply = whatsNewReply(loadResearchTopics(), replyLocale);
            persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
            showSpeakingFor(reply);
            return;
          }
          if (researchCmd.kind === "add-topic") {
            const added = addResearchTopic(researchCmd.topic);
            const reply = added
              ? addTopicReply(added.topic, replyLocale, {
                  existed: added.existed,
                  autonomousOn: loadAutonomousSetting(),
                })
              : replyLocale === "hi"
                ? "Topic save nahi ho paya — research list bhari hui hai ya naam bahut chhota hai. Workers page par purana topic delete karke phir kaho."
                : "That topic could not be saved — the research list is full or the name is too short. Delete an old topic on the Workers page and ask again.";
            persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
            showSpeakingFor(reply);
            if (added && !added.existed) {
              logDecision({
                action: "background-research",
                what: `Research topic added: ${added.topic.name}`,
                why: "User asked her to research it and remember; daily updates saved on this device.",
                outcome: "acted",
              });
              // First update right away — "research karo aur yaad rakho".
              void runResearchTopicUpdate(added.topic).then((summary) => {
                if (summary) appendAssistantMessage(summary);
              });
            }
            return;
          }
          // update-all — explicit ask is the consent (Tier 1 work,
          // user-triggered), autonomous setting does not gate it.
          const topics = loadResearchTopics();
          const reply =
            topics.length === 0
              ? replyLocale === "hi"
                ? "Abhi koi research topic save nahi hai. Kaho \"antariksh par research karo aur yaad rakho\" — main shuru kar dungi."
                : "No research topic is saved yet. Say \"research space and remember it\" — I will start right away."
              : replyLocale === "hi"
                ? `Theek hai, ${topics.length} topics ki taaza research jaanch rahi hoon — nayi khoj mili to karke yaad rakhungi aur bata dungi.`
                : `Alright, checking the latest research on ${topics.length} topics — anything genuinely new will be saved and I will tell you.`;
          persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
          showSpeakingFor(reply);
          if (topics.length) {
            void (async () => {
              const summaries: string[] = [];
              for (const topic of topics.slice(0, 5)) {
                const summary = await runResearchTopicUpdate(topic);
                if (summary) summaries.push(summary);
              }
              if (summaries.length) appendAssistantMessage(summaries.join("\n\n"));
            })();
          }
          return;
        }
      }

      // A message that looks like it comes from a child — SUGGEST Kids
      // mode once (a banner above the composer). Never switches the
      // mode by itself; the user (or parent) taps to switch.
      if (normalizeAudienceMode(loadProfile().audienceMode) !== "kids" && looksLikeChildMessage(text)) {
        setKidsSuggestion(true);
      }

      // Remember what matters: routines, plans, preferences — saved on
      // this device so a new chat still knows them. Pattern facts save
      // instantly; the LLM extraction runs in the background and never
      // delays the reply.
      handleFactsForMessage(text);

      // fal.ai photo/video — a photo is attached AND the words ask to
      // make a photo/video from it ("meri is photo se video banao").
      // Only the user's OWN photo; the key lives in Vercel env. This
      // runs instead of the normal chat reply — never both.
      // LIVE FIX 2026-12-10: the photo and the request usually arrive
      // in SEPARATE messages (photo sent alone, then "video banao"),
      // so the trigger used to miss and the LLM answered that she
      // cannot make videos. The photo now comes from this message's
      // attachment OR the last photo already in this chat. Kids mode
      // never generates photorealistic media of a child.
      const isKids = normalizeAudienceMode(loadProfile().audienceMode) === "kids";
      const attachedPhoto =
        attachment && "image" in attachment ? attachment.image : undefined;
      // LIVE FIX 2026-12-11 (round 3): resolveFalPhoto also finds a
      // photo that only survives in storage — the chat was reloaded
      // after the photo was sent, or the photo was sent in another
      // chat and this message names it ("meri is photo se video
      // banao"). Without it, "video banao" fell through to a plain
      // text reply (vision describing the photo) and fal.ai never ran.
      const falPhoto = attachedPhoto ?? resolveFalPhoto(withUser.messages, session?.id, text);
      const falKind: FalKind | null =
        !isKids && falPhoto && !detectNasaCommand(text) ? detectFalIntent(text) : null;
      if (falKind && falPhoto) {
        await runFalGeneration(withUser, falPhoto, text, falKind);
        return;
      }
      // The words ask to make a photo/video but NO photo exists in
      // this chat at all — ask for the photo instead of a normal
      // reply (which would wrongly say she cannot make videos).
      if (!isKids && !detectNasaCommand(text) && detectFalIntent(text)) {
        const reply =
          locale === "hi"
            ? "Video banane ke liye pehle apni photo bhejo — '+' se Photo upload karo, phir 'video banao' likho. Sirf apni khud ki photo se banati hun, aur video banane me thoda waqt lagta hai."
            : "To make a video, send your photo first — tap '+' then Photo upload, then write 'video banao'. I only make it from your own photo, and a video takes a little while to render.";
        persist({ ...withUser, messages: [...withUser.messages, makeAssistantMessage(reply)] });
        showSpeakingFor(reply);
        return;
      }

      await fetchReply(withUser.messages);
    },
    [appendAssistantMessage, clearSpeakVisual, fetchReply, locale, openScreenshotGuide, pendingFile, pendingGmailSend, pendingImage, persist, profile?.audienceMode, runFalGeneration, runResearchTopicUpdate, runLabRoundClient, session, showSpeakingFor, thinking],
  );

  // The call loop calls send() from recognition callbacks, which must
  // always reach the newest send — never a stale closure.
  sendRef.current = send;

  /** Ask again for the last user message, replacing the last reply. */
  const regenerate = useCallback(() => {
    if (!session || thinking) return;
    let lastUserIndex = -1;
    for (let i = session.messages.length - 1; i >= 0; i--) {
      if (session.messages[i]?.role === "user") {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex < 0) return;
    abortRef.current?.abort();
    stopSpeaking();
    clearSpeakVisual();
    const base = session.messages.slice(0, lastUserIndex + 1);
    persist({ ...session, messages: base, title: sessionTitle(base) });
    void fetchReply(base);
  }, [clearSpeakVisual, fetchReply, persist, session, thinking]);

  /**
   * "Aage likho" — continue a cut-off reply (token limit, live failure
   * 2026-12-10: the Navier-Stokes answer stopped at "kya viscosity"
   * with finished buttons). Fetches ONLY the continuation from the
   * server and appends it to the same message — never a fresh reply,
   * never a repeat from the start.
   */
  const continueLastReply = useCallback(async () => {
    if (!session || thinking) return;
    const last = session.messages[session.messages.length - 1];
    if (!last || last.role !== "assistant" || !last.truncated) return;
    setThinking(true);
    try {
      const result = await sendChat({
        messages: session.messages,
        locale,
        name: profile?.name || undefined,
        assistantName: profile?.assistantName || undefined,
        memories: recallFactsForPrompt(),
        tone: profile?.tone ?? "warm",
        continueFrom: last.text,
      });
      if (result.continued && result.reply) {
        const merged: ChatMessage = {
          ...last,
          text: `${last.text} ${result.reply}`.trim(),
          ...(result.truncated ? { truncated: true } : {}),
        };
        const nextMessages = [...session.messages.slice(0, -1), merged];
        persist({ ...session, messages: nextMessages, title: sessionTitle(nextMessages) });
        showSpeakingFor(result.reply);
      } else if (result.reply) {
        // Server could not continue — show its honest reply as a new message.
        const nextMessages = [...session.messages, makeAssistantMessage(result.reply)];
        persist({ ...session, messages: nextMessages, title: sessionTitle(nextMessages) });
      }
    } catch {
      const lastUserText = [...session.messages].reverse().find((m) => m.role === "user")?.text;
      setNoticeText(networkErrorReply(locale, lastUserText));
      setNotice("sendFailed");
    } finally {
      setThinking(false);
    }
  }, [locale, persist, profile?.assistantName, profile?.name, profile?.tone, session, showSpeakingFor, thinking]);

  const stopGenerating = useCallback(() => {
    // Cancel the request for real, stop any voice already speaking,
    // and clear the thinking indicator — Stop means stop, everywhere.
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeaking();
    clearSpeakVisual();
    setStreamingId(null);
    setThinking(false);
    setNotice("stopped");
  }, [clearSpeakVisual]);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeaking();
    clearSpeakVisual();
    setStreamingId(null);
    setNotice(null);
    const fresh = startSession();
    persist(fresh);
  }, [clearSpeakVisual, persist]);

  /**
   * Switch who is using Zaara (kids / student / young / professional /
   * senior) from the chat menu — the same save Settings does, so the
   * server picks the right persona on the next turn. Senior also turns
   * on bigger text + slower voice, exactly like Settings.
   */
  const applyAudienceMode = useCallback((mode: AudienceMode) => {
    const base = loadProfile();
    const next: UserProfile =
      mode === "senior"
        ? { ...base, audienceMode: mode, audienceModeSetAt: Date.now(), largeText: true, voiceRate: 0.8 }
        : { ...base, audienceMode: mode, audienceModeSetAt: Date.now() };
    saveProfile(next);
    setProfile(next);
    setMenuSection(null);
  }, []);

  const clearChat = useCallback(() => {
    if (!session) return;
    stopSpeaking();
    clearSpeakVisual();
    setStreamingId(null);
    // True deletion (SANNI rule): this chat is removed everywhere —
    // session, last photo, pending Super-Brain tasks, worker copies.
    deleteChatEverywhere(session.id);
    setSuperBrainCards((cards) =>
      cards.filter((c) => loadPendingSuperBrainTasks().some((p) => p.jobId === c.jobId)),
    );
    setConfirmDeleteChat(false);
    const fresh = startSession();
    persist(fresh);
    setNoticeText("Chat deleted — gone from this device, memory and background work.");
    setNotice("info");
  }, [clearSpeakVisual, persist, session]);

  /** Plain-text transcript of the current chat, for share/export. */
  const transcriptText = useCallback(() => {
    if (!session) return "";
    const date = new Date().toLocaleDateString();
    const lines = session.messages.map((m) => `${m.role === "user" ? "You" : "Zaara"}: ${m.text}`);
    return [`Zaara chat — ${date}`, "", ...lines].join("\n");
  }, [session]);

  /** Download the whole chat as a text file. */
  const exportTranscript = useCallback(() => {
    const text = transcriptText();
    if (!text) return;
    const stamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zaara-chat-${stamp}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setNoticeText(t("chat.transcriptExported"));
    setNotice("info");
  }, [t, transcriptText]);

  /** Open a saved chat from the sidebar — the real stored session, not a copy. */
  const openSession = useCallback(
    (id: string) => {
      const found = getSession(id);
      if (!found) return;
      abortRef.current?.abort();
      abortRef.current = null;
      stopSpeaking();
      clearSpeakVisual();
      setNotice(null);
      persist(found);
      setSidebarOpen(false);
    },
    [clearSpeakVisual, persist],
  );

  /** End a call: stop listening, cancel any in-flight reply, stop any voice. */
  /** Avatar full screen in a call: expand the call card to fill the screen, tap again (or Esc) to leave it. */
  const toggleAvatarFullscreen = useCallback(() => {
    const el = callCardRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void el.requestFullscreen?.();
    }
  }, []);

  const endCall = useCallback(
    (errorCode?: VoiceErrorCode) => {
      if (document.fullscreenElement) void document.exitFullscreen();
      callActiveRef.current = false;
      // GEMINI LIVE: close the Live session and clear its state so
      // no socket, mic track or caption outlives the call.
      liveCallRef.current?.close();
      liveCallRef.current = null;
      liveActiveRef.current = false;
      setLiveActive(false);
      setLiveFallbackNote(false);
      setCameraNote(null);
      screenshotGuideArmedRef.current = false;
      setScreenshotGuideOpen(false);
      resetMoodGlow();
      if (callRetryRef.current) {
        clearTimeout(callRetryRef.current);
        callRetryRef.current = null;
      }
      callListenRef.current?.stop();
      callListenRef.current = null;
      // REALTIME FIX 2026-12-11: end EVERYTHING the call started —
      // barge watch, silence countdown, sentence speaker, interim
      // text — so no timer, voice or transcript can outlive the call.
      stopBargeWatch();
      silenceTriggerRef.current?.cancel();
      silenceTriggerRef.current = null;
      streamSpeakerRef.current?.cancel();
      streamSpeakerRef.current = null;
      latestTranscriptRef.current = "";
      transcriptPrefixRef.current = "";
      streamSpokenRef.current = null;
      spokenSoFarRef.current = "";
      setCallInterim("");
      abortRef.current?.abort();
      abortRef.current = null;
      stopSpeaking();
      clearSpeakVisual();
      setCallListening(false);
      setSpeakerOn(true);
      speakerOnRef.current = true;
      setMicMuted(false);
      micMutedRef.current = false;
      setMicUnavailable(false);
      micUnavailableRef.current = false;
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
      lastVisionRef.current = null;
      setCameraStream(null);
      setCameraOn(false);
      setLiveVisionFlowing(false);
      setCameraDenied(false);
      // P0 FIX 2026-12-11 (QA audit): "Back to typing" must leave NO
      // residual call chrome. The overlay unmounts with inCall, but
      // the fullscreen toggle state survived — the next call would
      // show the wrong (exit-fullscreen) icon. Reset it here.
      setAvatarFullscreen(false);
      setThinking(false);
      setCallCaption("");
      callPhaseRef.current = "idle";
      setInCall(false);
      if (errorCode) {
        setNotice("callUnavailable");
        // Call notice is UI chrome — English only, never the reply language.
        setNoticeText(voiceMessage(errorCode, "en"));
      }
    },
    [clearSpeakVisual, locale],
  );

  /**
   * Stop the barge-in watch session, if one is running. Hoisted (plain
   * function, like pollFalJob) so the speaker's onEnd and the call
   * effect can call it from any closure.
   */
  function stopBargeWatch() {
    bargeListenRef.current?.stop();
    bargeListenRef.current = null;
  }

  /**
   * The sentence speaker for call mode (fix #3). Created lazily on the
   * first streamed delta; its onEnd is the ONLY resume path after a
   * streamed reply — it sets the phase back to listening and starts
   * the next listening turn. Hoisted like pollFalJob so fetchReply's
   * onDelta can reach it. stopSpeaking() / endCall cancel it, and a
   * cancelled speaker never fires onEnd, so the call can never stall
   * in "speaking" and never resume twice.
   */
  function ensureStreamSpeaker(): SentenceSpeaker {
    if (streamSpeakerRef.current) return streamSpeakerRef.current;
    const speaker = new SentenceSpeaker(
      locale,
      profile?.voiceRate ?? 1,
      () => {
        streamSpeakerRef.current = null;
        setSpeaking(false);
        if (!callActiveRef.current) return;
        stopBargeWatch();
        callPhaseRef.current = "listening";
        beginListening();
      },
      () => {
        // Echo guard counts from REAL audio start (round-2 fix —
        // the first streamed delta can precede sound by seconds).
        // ROUND-4: the barge watch itself also starts here, so
        // recognition upload never competes with the download.
        speakStartedAtRef.current = Date.now();
        beginBargeWatch();
      },
    );
    streamSpeakerRef.current = speaker;
    return speaker;
  }

  /**
   * Barge-in watch (interrupt support): while Zaara speaks, recognition
   * keeps running in WATCH mode. Transcripts are never sent to chat
   * here — they only decide whether the user is interrupting. Her own
   * voice coming back through the mic is recognised as echo and
   * ignored (shouldBargeIn compares against the text being spoken);
   * the user's own words interrupt at once: TTS stops immediately,
   * the speaker is cancelled, and listening resumes with the
   * interrupting words kept as the new turn's seed. Hoisted like
   * pollFalJob so the greeting/reply speech paths can start it.
   */
  function beginBargeWatch() {
    if (!callActiveRef.current || callPhaseRef.current !== "speaking") return;
    if (micMutedRef.current || !speakerOnRef.current) return;
    stopBargeWatch();
    const handle = startListening(
      locale,
      {
        onInterim: (transcript) => {
          // Stale session (superseded by a newer watch/listen) — its
          // results must never reach this turn.
          if (bargeListenRef.current !== handle) return;
          // Echo guard counts from REAL audio start (speak's onStart
          // resets speakStartedAtRef) — STUTTER FIX 2026-12-12: the
          // old 500ms from the speak() call expired during Gemini
          // synthesis+download, so her own voice tripped barge-in.
          if (Date.now() - speakStartedAtRef.current < 1000) return;
          if (!callActiveRef.current || callPhaseRef.current !== "speaking") return;
          if (shouldBargeIn(transcript, spokenSoFarRef.current)) {
            voiceDiagLog(`BARGE-IN trip, heard="${transcript.trim().slice(0, 40)}"`);
            interruptSpeech(transcript);
          }
        },
        onResult: (transcript) => {
          if (bargeListenRef.current !== handle) return;
          // Echo guard counts from REAL audio start (speak's onStart
          // resets speakStartedAtRef) — STUTTER FIX 2026-12-12: the
          // old 500ms from the speak() call expired during Gemini
          // synthesis+download, so her own voice tripped barge-in.
          if (Date.now() - speakStartedAtRef.current < 1000) return;
          if (!callActiveRef.current || callPhaseRef.current !== "speaking") return;
          if (shouldBargeIn(transcript, spokenSoFarRef.current)) {
            voiceDiagLog(`BARGE-IN trip, heard="${transcript.trim().slice(0, 40)}"`);
            interruptSpeech(transcript);
          }
        },
        onError: () => {
          if (bargeListenRef.current !== handle) return;
          // Watch hiccup (no-speech while she talks is normal) — the
          // watch restarts itself as long as she is still speaking.
          if (!callActiveRef.current || callPhaseRef.current !== "speaking") return;
          // ROUND-2 FIX: slower restart backoff. Recognition streams
          // mic audio to Google's servers; on slow 4G an error/restart
          // loop competes with the voice download for the same weak
          // connection and makes the stutter worse.
          if (callRetryRef.current) clearTimeout(callRetryRef.current);
          voiceDiagLog("barge-watch recognition error — restart in 2500ms");
          callRetryRef.current = setTimeout(() => {
            if (callActiveRef.current && callPhaseRef.current === "speaking") beginBargeWatch();
          }, 2500);
        },
        onEnd: () => {
          if (bargeListenRef.current !== handle) return;
          // The browser ended the watch session (network blip, long
          // turn) — restart it while she is still speaking, after a
          // short pause (round-2: instant restarts churn the weak
          // connection; 700ms still catches a real "ruk" in time
          // because call replies are short).
          if (!callActiveRef.current || callPhaseRef.current !== "speaking") return;
          if (callRetryRef.current) clearTimeout(callRetryRef.current);
          voiceDiagLog("barge-watch recognition ended — restart in 700ms");
          callRetryRef.current = setTimeout(() => {
            if (callActiveRef.current && callPhaseRef.current === "speaking") beginBargeWatch();
          }, 700);
        },
      },
      { continuous: true },
    );
    if (!handle) return;
    bargeListenRef.current = handle;
  }

  /**
   * Interrupt Zaara mid-sentence: stop TTS at once, cancel the
   * sentence speaker, and switch back to listening — keeping the
   * interrupting words as the seed of the next turn, so nothing the
   * user said is lost. Hoisted with beginBargeWatch.
   */
  function interruptSpeech(transcript: string) {
    stopBargeWatch();
    stopSpeaking();
    streamSpeakerRef.current = null;
    setSpeaking(false);
    const words = transcript.trim();
    transcriptPrefixRef.current = words;
    latestTranscriptRef.current = words;
    setCallInterim(words);
    callTurnSettledRef.current = false;
    callPhaseRef.current = "listening";
    beginListening();
    // The interrupting words are already in hand — start the 1.2s
    // countdown now, so a lone "ruk" is sent even if the user says
    // nothing more; further speech restarts the countdown as usual.
    silenceTriggerRef.current?.activity();
  }

  /** One listening turn of a call. REALTIME FIX 2026-12-11 (fixes #1,
      #2, #4): one CONTINUOUS recognition session per turn, in the
      user's language with interim results — every interim/final
      result updates the live interim text and restarts a 1.2s silence
      countdown; when it fires, the transcript is locked and sent
      through send(). No more waiting on the browser's own slow
      end-of-speech pause. A dead mic never ends the call — only
      listening stops, video and replies keep going. */
  const beginListening = useCallback(() => {
    if (!callActiveRef.current || callPhaseRef.current !== "listening" || micMutedRef.current || micUnavailableRef.current) return;
    callListenRef.current?.stop();
    callListenRef.current = null;
    silenceTriggerRef.current?.cancel();
    silenceTriggerRef.current = null;
    callTurnSettledRef.current = false;
    latestTranscriptRef.current = transcriptPrefixRef.current;
    if (latestTranscriptRef.current) setCallInterim(latestTranscriptRef.current);
    setCallListening(true);
    // Lock + send this turn's transcript. Settles once — the timer
    // and onEnd can race, and neither may send twice.
    const lockAndSend = () => {
      if (callTurnSettledRef.current) return;
      callTurnSettledRef.current = true;
      silenceTriggerRef.current?.cancel();
      silenceTriggerRef.current = null;
      callListenRef.current?.stop();
      callListenRef.current = null;
      setCallListening(false);
      const text = latestTranscriptRef.current.trim();
      latestTranscriptRef.current = "";
      transcriptPrefixRef.current = "";
      setCallInterim("");
      if (!callActiveRef.current) return;
      if (!text) {
        // Silence with no words — just listen again.
        if (callPhaseRef.current === "listening") beginListening();
        return;
      }
      callPhaseRef.current = "waiting";
      callArmedRef.current = true;
      void sendRef.current?.(text);
    };
    const silence = createSilenceTrigger(CALL_SILENCE_MS, lockAndSend);
    silenceTriggerRef.current = silence;
    // ROUND-4 CPU: interim results can fire many times a second;
    // each setCallInterim re-renders the whole chat screen. The
    // transcript ref + silence countdown still update on EVERY
    // result — only the visual text is throttled to ~7fps.
    let lastInterimPaintAt = 0;
    const paintInterim = () => {
      const now = Date.now();
      if (now - lastInterimPaintAt < 150) return;
      lastInterimPaintAt = now;
      setCallInterim(latestTranscriptRef.current);
    };
    const handle = startListening(
      locale,
      {
        onInterim: (transcript) => {
          // Stale session (superseded by a newer listening turn) — its
          // results must never feed this turn's transcript.
          if (callListenRef.current !== handle) return;
          if (callTurnSettledRef.current) return;
          latestTranscriptRef.current = transcriptPrefixRef.current
            ? `${transcriptPrefixRef.current} ${transcript}`.trim()
            : transcript;
          paintInterim();
          silence.activity();
        },
        onResult: (transcript) => {
          if (callListenRef.current !== handle) return;
          if (callTurnSettledRef.current) return;
          latestTranscriptRef.current = transcriptPrefixRef.current
            ? `${transcriptPrefixRef.current} ${transcript}`.trim()
            : transcript;
          paintInterim();
          silence.activity();
        },
        onError: (code) => {
          if (callListenRef.current !== handle) return;
          if (callTurnSettledRef.current) return;
          if (!callActiveRef.current) return;
          if (code === "permission-denied" || code === "not-supported" || code === "no-mic") {
            // Mic is gone — stay in the call with the video, only listening stops.
            silence.cancel();
            silenceTriggerRef.current = null;
            micUnavailableRef.current = true;
            setMicUnavailable(true);
            callPhaseRef.current = "idle";
            return;
          }
          // Silence, network or an unknown hiccup: if words are already
          // in hand the silence countdown sends them; otherwise try
          // listening again shortly.
          if (!latestTranscriptRef.current.trim()) {
            if (callRetryRef.current) clearTimeout(callRetryRef.current);
            callRetryRef.current = setTimeout(() => {
              if (callActiveRef.current && callPhaseRef.current === "listening" && !micMutedRef.current && !micUnavailableRef.current) beginListening();
            }, 1200);
          }
        },
        onEnd: () => {
          if (callListenRef.current !== handle) return;
          if (callTurnSettledRef.current) return;
          if (!callActiveRef.current) return;
          // Ended with words in hand (browser stopped the session) —
          // send them now instead of dropping them.
          if (latestTranscriptRef.current.trim()) {
            lockAndSend();
            return;
          }
          // Ended with no result (silence timeout) — listen again.
          if (callPhaseRef.current === "listening") beginListening();
        },
      },
      { continuous: true },
    );
    if (!handle) {
      setCallListening(false);
      silence.cancel();
      silenceTriggerRef.current = null;
      if (callActiveRef.current) {
        micUnavailableRef.current = true;
        setMicUnavailable(true);
        callPhaseRef.current = "idle";
      }
      return;
    }
    callListenRef.current = handle;
  }, [locale]);

  /** Start a call: the overlay opens immediately — video, greeting and
      all — and the mic is checked in the background while she greets.
      A missing, denied or unsupported mic never blocks the call: only
      listening stays off (video keeps playing), and the mic button
      retries it. */
  /** Camera (user-facing): started ONLY when the user taps the camera
      button in the call — never auto-started when the call opens.
      Browser asks permission once; denied means only a small note
      and the call carries on voice-only — the call never breaks. */
  const startCamera = useCallback(async () => {
    if (cameraStreamRef.current) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraDenied(true);
      setCameraDeniedHelp(permissionHelp("camera", "NotFoundError"));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      // Tab tak call band ho gayi ho to stream turant band kar do.
      if (!callActiveRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      cameraStreamRef.current = stream;
      setCameraStream(stream);
      setCameraOn(true);
      setCameraDenied(false);
      setCameraDeniedHelp(null);
    } catch (err) {
      setCameraDenied(true);
      setCameraDeniedHelp(permissionHelp("camera", err instanceof Error ? err.name : undefined));
    }
  }, []);

  /** Camera button: front camera on/off. Turning it OFF stops the
      tracks at once, so frame sending stops immediately; denial
      only shows a note. LIVE VISION 2026-12-12: in a Live call the
      toggle now really works — frames ride the session behind the
      bandwidth plan (effect below) and the model is told honestly
      whether she can see the user. Kids mode: vision stays OFF. */
  const toggleCamera = useCallback(async () => {
    if (normalizeAudienceMode(profile?.audienceMode) === "kids") {
      setCameraNote("Camera vision is off in Kids mode. Grown-ups can switch back in Settings \u2192 Who is using Zaara? \u2192 Young / Personal.");
      return;
    }
    setCameraNote(null);
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
      lastVisionRef.current = null;
      liveVisionLastSentRef.current = 0;
      setCameraStream(null);
      setCameraOn(false);
      setLiveVisionFlowing(false);
      setCameraDenied(false);
      // Tell her at once she can no longer see — never pretend.
      if (liveActiveRef.current) liveCallRef.current?.notifyCamera(false);
      return;
    }
    await startCamera();
    if (cameraStreamRef.current && liveActiveRef.current) {
      liveVisionLastSentRef.current = 0;
      liveCallRef.current?.notifyCamera(true);
    }
  }, [profile?.audienceMode, startCamera]);

  // LIVE VISION frame loop: while a Live call runs with the camera
  // on, tick once a second and let the bandwidth plan decide —
  // send one small ephemeral frame every ~3s (5s on slow links),
  // skip while she speaks / socket backlog / link too slow. Audio
  // always wins. The frame lives only in this tick's local
  // variable: captured, sent, dropped — never state, never
  // storage. Camera OFF / call end / fallback to classic clears
  // the interval via the effect deps, so frames stop at once.
  const liveVisionKids = normalizeAudienceMode(profile?.audienceMode) === "kids";
  useEffect(() => {
    if (!liveActive || !cameraOn || liveVisionKids) return;
    let captureInFlight = false;
    const tick = async () => {
      // PERF round 2: async encode must never overlap itself.
      if (captureInFlight) return;
      const live = liveCallRef.current;
      if (!live || !callActiveRef.current || !cameraStreamRef.current) return;
      // VISION FIX 2026-12-12: sync the engine's camera state with
      // reality. Camera tapped ON while Live was still connecting
      // never reached notifyCamera (liveActive was false then), so
      // the engine refused every frame all call. One sync here
      // heals that ordering for good.
      if (!live.cameraKnownOn) {
        liveVisionLastSentRef.current = 0;
        live.notifyCamera(true);
      }
      // Bandwidth: only a real measured TTS download counts.
      // VISION FIX 2026-12-12: navigator.connection.downlink is a
      // coarse estimate that can sit at 0.05 Mbps on a link
      // actually moving 85–90 KB/s (SANNI's screenshots) — using
      // it made the plan skip every frame forever. Unknown =
      // send the small frame; the socket-backlog guard still
      // protects audio on a truly weak link.
      const bps = lastMeasuredDownloadBytesPerSecond();
      const plan = liveVisionFramePlan({
        cameraOn: true,
        kidsMode: false,
        connected: live.isConnected,
        measuredDownloadBytesPerSecond: bps,
        audioBusy: live.isSpeaking,
        socketBufferedBytes: live.socketBufferedBytes,
        nowMs: Date.now(),
        lastSentAtMs: liveVisionLastSentRef.current,
      });
      if (!plan.send) {
        // Log skips throttled: reason change or every 10s, so the
        // 160-line diagnostics log is not flooded by 1s ticks.
        const last = liveVisionSkipLogRef.current;
        if (plan.reason !== "cadence" && (last.reason !== plan.reason || Date.now() - last.at > 10_000)) {
          liveVisionSkipLogRef.current = { reason: plan.reason, at: Date.now() };
          voiceDiagLog(`live vision frame skipped (${plan.reason}) — audio priority`);
        }
        return;
      }
      captureInFlight = true;
      const frame = await captureVisionFrame(plan.steps).finally(() => {
        captureInFlight = false;
      });
      if (!frame) {
        // Throttled + detailed: Copy log must prove WHY capture
        // fails (paused hidden video vs no track vs no size).
        const last = liveVisionSkipLogRef.current;
        if (last.reason !== "capture-failed" || Date.now() - last.at > 10_000) {
          liveVisionSkipLogRef.current = { reason: "capture-failed", at: Date.now() };
          const v = cameraVideoRef.current;
          voiceDiagLog(
            `live vision frame skipped (capture-failed video=${v ? `${v.videoWidth}x${v.videoHeight} paused=${v.paused} ready=${v.readyState}` : "none"})`,
          );
        }
        return;
      }
      const base64 = frame.slice(frame.indexOf(",") + 1);
      if (live.sendVideoFrame(base64)) {
        liveVisionLastSentRef.current = Date.now();
        setLiveVisionFlowing(true);
        voiceDiagLog(
          `live vision frame sent ${Math.round(visionFrameByteSize(frame) / 1024)}KB plan=${plan.reason} every=${plan.intervalMs / 1000}s`,
        );
      } else {
        const last = liveVisionSkipLogRef.current;
        if (last.reason !== "session-not-ready" || Date.now() - last.at > 10_000) {
          liveVisionSkipLogRef.current = { reason: "session-not-ready", at: Date.now() };
          voiceDiagLog(
            `live vision frame skipped (session-not-ready connected=${live.isConnected} cameraKnown=${live.cameraKnownOn})`,
          );
        }
      }
    };
    void tick();
    const timer = setInterval(() => void tick(), 1000);
    return () => clearInterval(timer);
  }, [liveActive, cameraOn, liveVisionKids, captureVisionFrame]);

  const startCall = useCallback(async () => {
    if (inCall) return;
    // P0 FIX 2026-12-11 (QA audit): text Send must NEVER open the
    // voice call UI. See lastSendAtRef — a tap landing within 800ms
    // of a send is the send button's tap retargeted onto the Call
    // button that mounted in the same slot, never a real call tap.
    if (Date.now() - lastSendAtRef.current < 800) return;
    // Resume the Web Audio context inside this user gesture so
    // gapless chunk playback is never autoplay-blocked (round-2).
    unlockVoiceAudio();
    stopSpeaking();
    clearSpeakVisual();
    setNotice(null);
    setNoticeText("");
    setSpeakerOn(true);
    speakerOnRef.current = true;
    setMicMuted(false);
    micMutedRef.current = false;
    setMicUnavailable(false);
    micUnavailableRef.current = false;
    setInCall(true);
    callActiveRef.current = true;
    callArmedRef.current = false;
    setLiveFallbackNote(false);
    setCameraNote(null);
    setCallCaption("");
    // GEMINI LIVE CALL MODE 2026-12-12: try the speech-to-speech
    // Live session first (Settings toggle, default ON; kids mode
    // stays on the classic call whose safety path is proven). Any
    // Live failure — no key, quota, socket, mic — falls back to the
    // classic call below with an honest note. Never a dead screen.
    const audienceMode = normalizeAudienceMode(profile?.audienceMode);
    if (liveCallEnabled() && audienceMode !== "kids") {
      setCallCaption("Connecting live call…");
      callPhaseRef.current = "waiting";
      try {
        const live = await startGeminiLiveCall({
          locale,
          name: profile?.name || undefined,
          assistantName: profile?.assistantName || undefined,
          tone: profile?.tone ?? "warm",
          audienceMode,
          callbacks: {
            onCaption: (text) => {
              if (callActiveRef.current) paintCallCaption(text);
            },
            onInterim: (text) => {
              if (callActiveRef.current) paintCallInterim(text);
            },
            onSpeakingChange: (isSpeaking) => {
              if (!callActiveRef.current) return;
              setSpeaking(isSpeaking);
              callPhaseRef.current = isSpeaking ? "speaking" : "listening";
              setCallListening(!isSpeaking && !micMutedRef.current);
            },
            onListening: () => {
              if (!callActiveRef.current) return;
              callPhaseRef.current = "listening";
              setCallListening(!micMutedRef.current);
            },
            onError: () => {
              // Live dropped mid-call and resumption failed: hand
              // over to the classic call instead of dying silently.
              if (!callActiveRef.current || !liveActiveRef.current) return;
              liveActiveRef.current = false;
              setLiveActive(false);
              liveCallRef.current?.close();
              liveCallRef.current = null;
              setLiveFallbackNote(true);
              setSpeaking(false);
              startClassicCallFlow();
            },
          },
        });
        if (!callActiveRef.current) {
          live.close();
          return;
        }
        liveCallRef.current = live;
        liveActiveRef.current = true;
        setLiveActive(true);
        // VISION FIX 2026-12-12: camera may already be on (tapped
        // while connecting) — tell the engine now, or it refuses
        // every frame for the whole call.
        if (cameraStreamRef.current) {
          liveVisionLastSentRef.current = 0;
          live.notifyCamera(true);
        }
        setCallListening(true);
        return;
      } catch {
        if (!callActiveRef.current) return;
        setLiveFallbackNote(true);
        // fall through to the classic call
      }
    }
    startClassicCallFlow();

    function startClassicCallFlow() {
    // Mic check runs in the background while the greeting speaks. If the
    // user allows the mic after listening already failed, listening
    // restarts on its own; if they deny it, the call simply stays
    // mic-off with the video playing.
    // Camera stays OFF until the user taps the camera button in the
    // call (never auto-started). Permission is asked then, in the
    // background — greeting and video carry on meanwhile.
    setCameraDenied(false);
    void (async () => {
      const result = speechRecognitionSupported() ? await checkMicrophone() : "not-supported";
      if (!callActiveRef.current) return;
      if (result === "ok") {
        if (micUnavailableRef.current) {
          micUnavailableRef.current = false;
          setMicUnavailable(false);
          if (callPhaseRef.current === "idle" && !micMutedRef.current) {
            callPhaseRef.current = "listening";
            beginListening();
          }
        }
      } else {
        micUnavailableRef.current = true;
        setMicUnavailable(true);
      }
    })();
    // Call karte hi Zaara pehle bolti hai — user ko chupchaap intezaar
    // nahi karna padta. Greeting bolkar hi sunna shuru karti hai.
    // The greeting also shows as the first subtitle. It uses the
    // user's name when known, and "welcome back" when they have
    // chatted before — like an old friend, not a stranger.
    const callGreeting = greetingFor(
      profile?.name || undefined,
      locale,
      (session?.messages.length ?? 0) > 0,
      assistantName,
    );
    setCallCaption(callGreeting);
    callPhaseRef.current = "speaking";
    setSpeaking(true);
    const rate = profile?.voiceRate ?? 1;
    const afterGreeting = () => {
      setSpeaking(false);
      if (!callActiveRef.current) return;
      stopBargeWatch();
      callPhaseRef.current = "listening";
      beginListening();
    };
    // Barge-in watch starts when the greeting's AUDIO starts
    // (ROUND-4): recognition upload must not compete with the
    // greeting voice download on a weak connection. Talking over
    // the greeting still stops it at once once sound is playing.
    spokenSoFarRef.current = callGreeting;
    speakStartedAtRef.current = Date.now();
    const started = speak(callGreeting, locale, rate, afterGreeting, () => {
      speakStartedAtRef.current = Date.now();
      setCallVoiceNote(isServerVoiceDown());
      beginBargeWatch();
    }, "greeting");
    if (!started) {
      // P0 FIX 2026-12-11 (QA audit): no voice path at all — no
      // ElevenLabs AND no browser TTS. Say so plainly in the call
      // instead of showing a greeting that never speaks; the call
      // itself still works (listening + captions), it is just silent.
      setCallCaption(ce("chat.voiceUnavailable"));
      afterGreeting();
    }
    }
  }, [assistantName, beginListening, clearSpeakVisual, inCall, locale, paintCallCaption, paintCallInterim, profile?.assistantName, profile?.audienceMode, profile?.name, profile?.tone, profile?.voiceRate, session?.messages.length, startCamera]);

  /** Speaker toggle: turning it off stops any voice at once; replies are then not read aloud. */
  const toggleSpeaker = useCallback(() => {
    const next = !speakerOnRef.current;
    speakerOnRef.current = next;
    setSpeakerOn(next);
    if (liveActiveRef.current) {
      liveCallRef.current?.setSpeakerOn(next);
      return;
    }
    if (!next) {
      // Was a streamed reply being read by the sentence speaker?
      // Its cancel() is deliberately silent (no onEnd), so resume
      // listening explicitly here — otherwise the call would sit in
      // "speaking" with no voice and no mic. For ElevenLabs/browser
      // speech, stopSpeaking() fires onEnd → afterSpeech resumes, so
      // the explicit resume below only runs for the stream speaker.
      const hadStreamSpeaker = streamSpeakerRef.current !== null;
      stopSpeaking();
      clearSpeakVisual();
      if (hadStreamSpeaker && callActiveRef.current && callPhaseRef.current === "speaking") {
        streamSpeakerRef.current = null;
        callPhaseRef.current = "listening";
        beginListening();
      }
    }
  }, [beginListening, clearSpeakVisual]);


  // Attach the camera stream to its preview video when it arrives.
  // VISION FIX 2026-12-12: call play() explicitly — a 1px
  // opacity-0 muted video does not reliably autoplay on Android
  // Chrome when srcObject is assigned after mount, and a paused
  // video yields no live frames for captureVisionFrame.
  useEffect(() => {
    const el = cameraVideoRef.current;
    if (!el) return;
    el.srcObject = cameraStream;
    if (cameraStream) {
      void el.play().catch(() => {
        voiceDiagLog("live vision hidden video play() rejected");
      });
    }
  }, [cameraStream]);

  /** Mic toggle: muting stops listening for real; unmuting resumes it.
      When the mic is unavailable, the same button retries it instead. */
  const toggleMicMuted = useCallback(() => {
    if (liveActiveRef.current) {
      const next = !micMutedRef.current;
      micMutedRef.current = next;
      setMicMuted(next);
      liveCallRef.current?.setMuted(next);
      setCallListening(!next);
      if (next) setCallInterim("");
      return;
    }
    if (micUnavailableRef.current) {
      void (async () => {
        const result = speechRecognitionSupported() ? await checkMicrophone() : "not-supported";
        if (!callActiveRef.current) return;
        if (result === "ok") {
          micUnavailableRef.current = false;
          setMicUnavailable(false);
          if (callPhaseRef.current === "idle" || callPhaseRef.current === "listening") {
            callPhaseRef.current = "listening";
            beginListening();
          }
        }
      })();
      return;
    }
    const next = !micMutedRef.current;
    micMutedRef.current = next;
    setMicMuted(next);
    if (next) {
      callListenRef.current?.stop();
      callListenRef.current = null;
      // Muting stops the barge-in watch too — a muted mic must not
      // interrupt her, and its stale callbacks must not fire later.
      stopBargeWatch();
      if (callRetryRef.current) {
        clearTimeout(callRetryRef.current);
        callRetryRef.current = null;
      }
      silenceTriggerRef.current?.cancel();
      silenceTriggerRef.current = null;
      latestTranscriptRef.current = "";
      transcriptPrefixRef.current = "";
      setCallInterim("");
      setCallListening(false);
    } else if (callActiveRef.current && callPhaseRef.current === "listening") {
      beginListening();
    } else if (callActiveRef.current && callPhaseRef.current === "speaking") {
      // Unmuted while she speaks — the barge-in watch resumes, so the
      // user can interrupt again from this point on.
      beginBargeWatch();
    }
  }, [beginListening]);

  // In a call, read every new assistant reply aloud — safety replies and
  // offline replies included, because they travel the same send() path —
  // then listen again. (Typed chat never reads replies aloud — only the
  // call loop and the per-reply speaker button speak.)
  useEffect(() => {
    if (!inCall || !session) return;
    // GEMINI LIVE: the Live session speaks for itself — the
    // classic read-aloud loop must never double-speak over it.
    if (liveActiveRef.current) return;
    const last = session.messages[session.messages.length - 1];
    if (!last || last.role !== "assistant") return;
    if (!callArmedRef.current || spokenIdRef.current === last.id) return;
    // REALTIME FIX 2026-12-11: the in-progress placeholder is an
    // assistant message with EMPTY text — speaking it (speak("") is a
    // no-op that returns false) used to fire afterSpeech() and restart
    // listening mid-stream, and it also burned spokenIdRef on the
    // placeholder id, so the finished reply was never spoken. Ignore
    // empty messages; the finished reply fires this effect once.
    if (!last.text.trim()) return;
    spokenIdRef.current = last.id;
    // Subtitle first — it shows even when the speaker is off.
    setCallCaption(last.text);
    if (!speakerOnRef.current) {
      // Speaker off: do not read the reply aloud, just listen again.
      callPhaseRef.current = "listening";
      beginListening();
      return;
    }
    // Sentence-streamed reply (fix #3): the speaker already read this
    // message aloud as it streamed in — never re-speak it whole, and
    // never resume listening here either; the speaker's onEnd owns
    // the resume, so listening restarts only after the last sentence
    // actually finishes.
    if (streamSpokenRef.current === last.id) return;
    callPhaseRef.current = "speaking";
    setSpeaking(true);
    const rate = profile?.voiceRate ?? 1;
    const afterSpeech = () => {
      setSpeaking(false);
      if (!callActiveRef.current) return;
      stopBargeWatch();
      callPhaseRef.current = "listening";
      beginListening();
    };
    // Barge-in watch starts when the reply's AUDIO starts
    // (ROUND-4): while chunks synthesise/download, recognition
    // stays OFF so its mic upload cannot starve the voice
    // download. Once sound plays, talking over her stops the
    // voice at once and hands the turn back to the user.
    spokenSoFarRef.current = last.text;
    speakStartedAtRef.current = Date.now();
    const started = speak(last.text, locale, rate, afterSpeech, () => {
      speakStartedAtRef.current = Date.now();
      setCallVoiceNote(isServerVoiceDown());
      beginBargeWatch();
    }, "call-speak");
    if (!started) {
      stopBargeWatch();
      afterSpeech();
    }
  }, [beginListening, inCall, locale, profile?.voiceRate, session]);

  // Which messages may show the URL-fallback preview card: exactly
  // ONE embed per video per chat (FIX3, live failure 2026-12-10 — one
  // bare YouTube link still rendered TWO embeds: a generic fallback
  // card next to the server's titled one). Two passes: first collect
  // every video the server already previewed (keyed on video id AND
  // normalised URL, so a preview that ever lacks a video id still
  // suppresses the fallback); then, in chat order, the FIRST message
  // carrying each remaining video owns its fallback. The fallback
  // still covers videos with NO server preview (a video link inside
  // a research answer, or a server fetch failure) — just never twice.
  // This hook MUST sit above the early return below (rules-of-hooks).
  const fallbackOwners = useMemo(() => {
    const seen = new Set<string>();
    for (const m of session?.messages ?? []) {
      const p = m.pagePreview;
      if (!p) continue;
      if (p.video?.videoId) seen.add(`yt:${p.video.videoId}`);
      const norm = normalizePreviewUrl(p.url);
      if (norm) seen.add(norm);
    }
    const owners = new Set<string>();
    for (const m of session?.messages ?? []) {
      if (m.pagePreview) continue;
      const urls = extractUrls(m.text ?? "");
      const ytUrl = urls.find((u) => {
        const id = extractYouTubeId(u);
        if (id !== null && !seen.has(`yt:${id}`)) return true;
        const norm = normalizePreviewUrl(u);
        return norm !== null && !seen.has(norm);
      });
      if (ytUrl) {
        owners.add(m.id);
        const id = extractYouTubeId(ytUrl);
        if (id) seen.add(`yt:${id}`);
        const norm = normalizePreviewUrl(ytUrl);
        if (norm) seen.add(norm);
      }
    }
    return owners;
  }, [session?.messages]);

  // Mood glow from chat words (outside a call — captions cover calls).
  const lastChatMessage = session?.messages[session.messages.length - 1];
  useEffect(() => {
    if (inCall || !lastChatMessage) return;
    feedMoodSentiment(
      lastChatMessage.text,
      lastChatMessage.role === "assistant" ? "chat-zaara" : "chat-user",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inCall, lastChatMessage?.id, lastChatMessage?.text]);

  // PERF 2026-12-12: scene mood scans messages — memoise so typing
  // (input state) never rescans the whole chat.
  const scene = useMemo(
    () => sceneMood(session?.messages ?? [], profile?.tone ?? "warm"),
    [session?.messages, profile?.tone],
  );
  // fal hint photo presence: scan once per message change, not per keystroke.
  const falPhotoPresent = useMemo(
    () => Boolean(resolveFalPhoto(session?.messages ?? [], session?.id, "")),
    [session?.messages, session?.id],
  );

  // PERF round 2: scene cue changes at most every ~1.5s and cueAt
  // is stable between changes — previously Date.now() + fresh
  // caption text every render re-ran both MoodScenes constantly.
  const rawWorldCue = inCall ? callCaption || callInterim : lastChatMessage?.text;
  const [worldCue, setWorldCue] = useState<{ text?: string; at?: number }>({});
  const worldCueAtRef = useRef(0);
  useEffect(() => {
    const now = Date.now();
    const wait = 1500 - (now - worldCueAtRef.current);
    const apply = () => {
      worldCueAtRef.current = Date.now();
      setWorldCue({
        text: rawWorldCue,
        at: inCall ? Date.now() : lastChatMessage?.createdAt,
      });
    };
    if (wait <= 0) {
      apply();
      return;
    }
    const timer = setTimeout(apply, wait);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawWorldCue, inCall]);
  if (!mounted || !session || !profile) return <Loading />;

  const avatarState = stateFromConversation({ listening: listening || callListening, thinking, speaking });
  const kidsMode = normalizeAudienceMode(profile.audienceMode) === "kids";
  // The scene mood — her tone, or "angry" while her latest reply is
  // upset. Drives the background scene AND the avatar glow hue.
  // World scenes (SANNI 2026-12-12: all the world's colours, every
  // beloved scene — sunset, stars, roses, rain, mountains, sea).
  // She chooses by conversation cue > her mood > time of day; the
  // user presses nothing. Settings "World scenes" OFF or "Mood
  // background" OFF restores the abstract mood scenes exactly.
  const worldEnabled = worldScenesOn && profile.moodBackground !== false;
  const worldMood = sceneMoodFromGlow(moodGlow, avatarState, scene === "angry", kidsMode);
  const worldCueText = worldCue.text;
  const worldCueAt = worldCue.at;
  const worldSceneProps = {
    worldEnabled,
    moodGlow: worldMood,
    tone: profile.tone ?? "warm",
    kids: kidsMode,
    cueText: worldCueText,
    cueAt: worldCueAt,
  };
  // Ambient background colours — driven by Zaara's mood, never by the user.
  const ambientTone = AMBIENT_TONES[scene];
  const ambientVars = {
    "--ambient-glow": ambientTone.glow,
    "--ambient-core": ambientTone.core,
    "--ambient-side": ambientTone.side,
    // Mood glow colours for the call halo (undefined when OFF).
    ...(moodGlowVars(moodGlow, avatarState, kidsMode, moodGlowOn) ?? {}),
  } as CSSProperties;
  const greeting = greetingFor(undefined, locale, false, assistantName);
  const callStatus = inCall
    ? micUnavailable
      ? ce("chat.micUnavailable")
      : callListening
        ? ce("chat.callListening")
        : thinking
          ? zaaraText(ce("chat.thinking"))
          : speaking
            ? ce("chat.speaking")
            : ce("chat.onCall")
    : t("common.tagline");

  return (
    <div className={`-mx-4 -my-8 flex min-h-[100dvh] w-[calc(100%+2rem)] flex-col bg-black text-[#ececec]${profile?.largeText ? " zaara-large-text" : ""}`}>
      {/* Mood scene — fills the whole screen behind the chat, including
          the empty sides on wide screens. CSS only, fully automatic. */}
      <MoodScene mood={scene} state={avatarState} fixed {...worldSceneProps} />
      {/* Top bar, ChatGPT app style: hamburger + New Chat on the left,
          the ⋮ menu on the right. No name or avatar here — the empty state
          below carries Zaara's face and greeting. */}
      <div className="sticky top-0 z-20 border-b border-white/10 bg-black/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label={t("chat.openSidebar")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-[#ececec] transition hover:bg-white/10"
            >
              <span aria-hidden>☰</span>
            </button>
            <button
              type="button"
              onClick={newChat}
              disabled={inCall}
              aria-label={t("chat.newChat")}
              title={t("chat.newChat")}
              className="flex h-11 items-center gap-2 rounded-full px-3 text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 disabled:opacity-50"
            >
              <span aria-hidden className="text-lg">
                ✎
              </span>
              <span className="text-[15px] font-medium">{t("chat.newChat")}</span>
            </button>
          </div>
          {/* Header stays clean (SANNI 2026-12-16: pill kharab lag raha tha). AI transparency lives as small text in the empty state + About. */}
          <span className="flex-1" />
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setTopMenuOpen((v) => !v);
                setMenuSection(null);
              }}
              aria-label={t("chat.menu")}
              aria-expanded={topMenuOpen}
              className="flex h-11 w-11 items-center justify-center rounded-full text-lg text-[#ececec] transition hover:bg-white/10"
            >
              <span aria-hidden>⋮</span>
            </button>
            {topMenuOpen && (
              <>
                <button
                  type="button"
                  aria-hidden
                  tabIndex={-1}
                  onClick={() => {
                    setTopMenuOpen(false);
                    setMenuSection(null);
                  }}
                  className="fixed inset-0 z-30 cursor-default"
                />
                <div role="menu" aria-label={t("chat.menu")} className="chat-scroll absolute right-0 top-12 z-40 max-h-[70dvh] w-[min(17rem,calc(100vw-2rem))] space-y-0 overflow-y-auto overscroll-contain rounded-[20px] border border-white/10 bg-[#2b2b2e]/95 p-1.5 shadow-[0_24px_64px_rgba(0,0,0,0.72)] backdrop-blur">
                  <TopMenuItem
                    icon="🎙️"
                    title={t("chat.menuVoiceLanguage")}
                    subtitle={t("chat.menuVoiceLanguageSub")}
                    onClick={() => {
                      setTopMenuOpen(false);
                      router.push("/settings#voice");
                    }}
                  />
                  <TopMenuItem
                    icon="🎛️"
                    title={t("chat.menuCustomize")}
                    subtitle={t("chat.menuCustomizeSub")}
                    onClick={() => {
                      setTopMenuOpen(false);
                      router.push("/settings#personality");
                    }}
                  />
                  <div className="my-1 border-t border-white/10" />
                  {/* Direct entries — the same pages, reachable from chat
                      instead of buried in Settings. Every row does
                      something real: a page link or an in-menu picker. */}
                  <TopMenuLink
                    icon="🧑‍💻"
                    title={t("nav.workers")}
                    href="/workers"
                    onNavigate={() => {
                      setTopMenuOpen(false);
                      setMenuSection(null);
                    }}
                  />
                  <TopMenuLink
                    icon="🧭"
                    title={t("nav.browser")}
                    href="/browser"
                    onNavigate={() => {
                      setTopMenuOpen(false);
                      setMenuSection(null);
                    }}
                  />
                  <TopMenuLink
                    icon="💬"
                    title="AI-to-AI Conversation"
                    href="/ai-conversation"
                    onNavigate={() => {
                      setTopMenuOpen(false);
                      setMenuSection(null);
                    }}
                  />
                  {/* App language is always English (SANNI 2026-12-11) —
                      no picker here. Zaara still replies in the language
                      you speak; that follows your words, not a setting. */}
                  <TopMenuItem
                    icon="👤"
                    title="Who is using Zaara?"
                    subtitle={AUDIENCE_MODE_INFO.find((m) => m.mode === normalizeAudienceMode(profile?.audienceMode))?.label}
                    onClick={() => setMenuSection((v) => (v === "mode" ? null : "mode"))}
                  />
                  {menuSection === "mode" && (
                    <div className="px-1.5 pb-1.5">
                      {AUDIENCE_MODE_INFO.map((info) => {
                        const selected = normalizeAudienceMode(profile?.audienceMode) === info.mode;
                        return (
                          <button
                            key={info.mode}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => applyAudienceMode(info.mode)}
                            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                          >
                            <span aria-hidden className="w-6 shrink-0 text-center text-xl">
                              {info.icon}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[15px] font-medium text-[#ececec]">
                                {info.label}
                                {selected ? " ✓" : ""}
                              </span>
                              <span className="mt-0.5 block text-xs text-[#9a9a9a]">{info.description}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {/* Group: search / clear / share / export — separated
                      from the mode pickers above (UI Batch 3). */}
                  <div className="my-1 border-t border-white/10" />
                  <TopMenuItem
                    icon="🔍"
                    title={t("chat.menuSearchMemory")}
                    subtitle={t("chat.menuSearchMemorySub")}
                    onClick={() => {
                      setTopMenuOpen(false);
                      setSidebarOpen(true);
                    }}
                  />
                  <TopMenuItem
                    icon="🗑️"
                    title={confirmDeleteChat ? "Tap again to delete this chat" : "Delete this chat"}
                    subtitle={confirmDeleteChat ? "Gone everywhere — chat, memory copies, background work" : undefined}
                    disabled={session.messages.length === 0 || inCall}
                    onClick={() => {
                      if (!confirmDeleteChat) {
                        setConfirmDeleteChat(true);
                        return;
                      }
                      setTopMenuOpen(false);
                      clearChat();
                    }}
                  />
                  <TopMenuItem
                    icon="🔗"
                    title={t("chat.menuShare")}
                    onClick={() => {
                      setTopMenuOpen(false);
                      setShareOpen(true);
                    }}
                  />
                  <TopMenuItem
                    icon="📄"
                    title={t("chat.menuExport")}
                    disabled={session.messages.length === 0}
                    onClick={() => {
                      setTopMenuOpen(false);
                      exportTranscript();
                    }}
                  />
                  <div className="my-1 border-t border-white/10" />
                  <TopMenuLink
                    icon="⚙️"
                    title={t("settings.title")}
                    href="/settings"
                    onNavigate={() => setTopMenuOpen(false)}
                  />
                  <TopMenuLink
                    icon="❓"
                    title={t("chat.menuHelp")}
                    href="/help"
                    onNavigate={() => setTopMenuOpen(false)}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <ChatSidebar
        open={sidebarOpen}
        currentSessionId={session.id}
        onClose={() => setSidebarOpen(false)}
        onSelectSession={openSession}
        onNewChat={() => {
          newChat();
          setSidebarOpen(false);
        }}
      />

      {/* Call mode: full-screen takeover like ChatGPT voice — big avatar at the top-centre, three controls below, back-to-typing at the bottom. */}
      {inCall && (
        <div ref={callCardRef} style={ambientVars} className={`ambient-tone fixed inset-0 z-50 flex flex-col bg-[#212121] text-[#ececec]${moodGlowOn ? " mood-glow" : ""}`}>
          {/* Mood scene — Zaara's mood, fully automatic: the whole call
              screen changes with her (starry calm, golden warm, lively
              playful, stormy angry), crossfading over ~2s. No user
              control exists. The avatar glow below still uses the
              --ambient-* hue vars, keyed to the same mood. */}
          <MoodScene mood={scene} state={avatarState} {...worldSceneProps} />
          {/* relative z-10 on every content row: MoodScene is an
              absolutely-positioned layer and would otherwise paint
              OVER static text/buttons (name, status, captions and
              control labels were hidden behind the scene veil). */}
          <div className="relative z-10 flex shrink-0 items-center justify-between px-4 py-2">
            <button
              type="button"
              onClick={() => endCall()}
              aria-label={ce("chat.endCall")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-xl text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
            >
              <span aria-hidden>✕</span>
            </button>
            <button
              type="button"
              onClick={toggleAvatarFullscreen}
              aria-label={avatarFullscreen ? ce("chat.exitFullscreen") : ce("chat.fullscreen")}
              title={avatarFullscreen ? ce("chat.exitFullscreen") : ce("chat.fullscreen")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-xl text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
            >
              <span aria-hidden>{avatarFullscreen ? "⤡" : "⤢"}</span>
            </button>
          </div>
          {/* CALL LAYOUT FIX (SANNI 2026-12-12: "Thinking karte wakt
              uper Chal jaata hai"): this column used to be
              justify-center + overflow-y-auto with variable-height
              children (interim text, notes, caption up to max-h-44,
              speaking bars). On phone heights the content was taller
              than the column, so centring pushed the avatar UP and
              its top was clipped by the screen edge — worst while
              thinking, when the previous caption/notes were still
              mounted. Now the avatar zone is anchored at a fixed
              offset from the top (justify-start, fixed-height rows,
              avatar sized with a dvh budget) and ALL variable text
              lives in the shrinkable zone below it, so her position
              is identical in listening / thinking / speaking and
              she can never be cropped. */}
          <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center overflow-hidden px-4 text-center">
            <div aria-hidden className="h-[2dvh] shrink-0" />
            <p className="flex h-5 shrink-0 items-center text-sm leading-none text-[#b4b4b4]" aria-live="polite">
              {zaaraText(ce("chat.talkingWith"))}
            </p>
            {/* Hero avatar — Zaara fills most of the call screen, like
                ChatGPT voice mode. Big round face (up to 400px, sized to
                the screen), so she is the call screen, not a small photo
                in it. VideoAvatar plays her real video clips (idle / hair
                / listening / thinking / talking) when SANNI has uploaded
                them to public/avatar/videos/; the photo underneath is the
                fallback for any clip not uploaded yet, so the screen is
                never black. A soft ambient glow breathes behind her —
                hue from her tone, motion from her state — fully
                automatic, no user control. */}
            {/* Avatar size budget: never taller than the viewport
                minus ~400px of fixed chrome/text, so the whole
                circle always fits on short phone screens (browser
                chrome included via dvh). Unchanged on tall screens. */}
            <div
              className="relative mt-2 aspect-square shrink-0"
              style={{ width: "max(160px, min(72vw, 44dvh, 400px, calc(100dvh - 400px)))" }}
            >
              <div aria-hidden className="pointer-events-none absolute -inset-[15%]">
                {moodGlowOn ? (
                  /* Multi-colour animated halo — her 4-colour mood
                     palette flowing in a slowly rotating conic
                     gradient, centre brightening with her voice.
                     She controls the palette through her mood. */
                  <MoodHalo className="inset-0" animated={profile.avatarMotion} />
                ) : (
                  <div
                    className={`h-full w-full rounded-full ${AMBIENT_ANIMATION[avatarState]}`}
                    style={{
                      background:
                        "radial-gradient(circle, var(--ambient-glow) 0%, var(--ambient-core) 45%, transparent 70%)",
                    }}
                  />
                )}
              </div>
              <VideoAvatar state={avatarState} motionEnabled={profile.avatarMotion} fluid kids={kidsMode} />
            </div>
            {/* Fixed-height identity rows — text changes, box never does. */}
            <p className="mt-2 flex h-8 shrink-0 items-center text-2xl font-semibold leading-none text-[#ececec]">{assistantName}</p>
            <p className="mt-1 flex h-5 shrink-0 items-center text-sm leading-none text-[#b4b4b4]" aria-live="polite">
              {micMuted ? ce("chat.muted") : callStatus}
            </p>
            <CallTimer liveActive={liveActive} durationLabel={ce("chat.callDuration")} />
            {/* Variable zone — notes, interim text, caption and the
                speaking bars all live HERE, below the avatar. This
                zone is the only part that grows/shrinks (flex-1
                min-h-0, caption scrolls inside it), so nothing in
                any call state can move or crop the avatar above. */}
            <div className="flex min-h-0 w-full max-w-md flex-1 flex-col items-center">
              {liveFallbackNote && (
                <p className="mt-2 shrink-0 text-center text-xs text-amber-300" aria-live="polite">
                  Live call unavailable right now — using standard voice.
                </p>
              )}
              {cameraNote && (
                <p className="mt-2 shrink-0 text-center text-xs text-amber-300" aria-live="polite">
                  {cameraNote}
                </p>
              )}
              {micUnavailable && (
                <p className="mt-2 shrink-0 px-2 text-center text-xs leading-relaxed text-amber-300" role="alert">
                  {permissionHelp("mic")}
                </p>
              )}
              {wakeLockNote && (
                <p className="mt-2 shrink-0 px-2 text-center text-xs leading-relaxed text-[#b4b4b4]" aria-live="polite">
                  {wakeLockNote}
                </p>
              )}
              {liveActive && cameraOn && (
                <p
                  className={`mt-2 shrink-0 text-center text-xs ${liveVisionFlowing ? "text-emerald-300" : "text-amber-300"}`}
                  aria-live="polite"
                >
                  {liveVisionFlowing
                    ? "● Zaara can see you"
                    : "Camera on — connecting vision…"}
                </p>
              )}
              {/* Live subtitle + interim text — what Zaara just said /
                  what the mic hears right now, styled like real movie
                  subtitles. Scrolls inside the reserved zone; its
                  length can never push the avatar. */}
              <div className="chat-scroll mt-2 min-h-0 w-full flex-1 overflow-y-auto" aria-live="polite">
                {callListening && callInterim && (
                  <p className="text-center text-base leading-relaxed text-white/85">
                    “{callInterim}…”
                  </p>
                )}
                {callCaption && (
                  <p className="text-center text-base leading-relaxed text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.9)]">
                    {callCaption}
                  </p>
                )}
                {callVoiceNote && (
                  <p className="mt-2 text-center text-xs text-amber-300">
                    Sulafat voice is temporarily unavailable — speaking in browser voice.
                  </p>
                )}
              </div>
              {/* Speaking bars — space reserved in every state so
                  appearing/disappearing cannot shift anything. */}
              <div className="flex h-6 shrink-0 items-center justify-center gap-1.5" aria-hidden>
                {speaking && (
                  <>
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-blush-300 animate-avatar-bob"
                        style={{ height: `${8 + ((i * 5) % 10)}px`, animationDelay: `${i * 0.15}s` }}
                      />
                    ))}
                    <span className="ml-1 text-xs text-[#b4b4b4]">{ce("chat.speaking")}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          {/* Voice diagnostics (round-3): live log, only when the
              Settings toggle is ON — screenshot after one call. */}
          <div className="relative z-10 max-h-[18dvh] shrink-0 overflow-y-auto px-4 pb-2">
            <VoiceDiagnosticsPanel />
          </div>
          {/* Hidden camera feed — SANNI's rule (2026-12-11): the user
              must NEVER see their own face on a call, so there is no
              self-view PiP at all; the full screen shows only Zaara.
              The <video> stays mounted at 1px / opacity-0 so the
              front camera feed keeps running and captureVisionFrame()
              keeps reading live frames for Zaara's mood/expression
              vision. Camera OFF stops the tracks (toggleCamera /
              endCall) and frame sending stops at once. */}
          <video
            ref={cameraVideoRef}
            autoPlay
            muted
            playsInline
            aria-hidden="true"
            tabIndex={-1}
            className="pointer-events-none absolute h-px w-px opacity-0"
          />
          {/* Live Screen Guide in-call (2026-12-15): warning first,
              then LIVE bar with big Stop — same guards as chat. */}
          {liveScreenWarn && (
            <div role="alertdialog" aria-label="Live screen guide warning" className="relative z-10 mx-auto mb-3 w-full max-w-md shrink-0 rounded-2xl border border-amber-300/40 bg-black/70 px-4 py-3 text-sm text-white backdrop-blur-md">
              <p className="font-medium">Live screen guide</p>
              <p className="mt-1 text-white/85">{locale === "hi" ? LIVE_SCREEN_WARNING_HI : LIVE_SCREEN_WARNING_EN}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => void startLiveScreenGuide()} className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0]">Start live guide</button>
                <button type="button" onClick={() => setLiveScreenWarn(false)} className="flex min-h-[44px] items-center rounded-full border border-white/30 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-white/10">Cancel</button>
              </div>
            </div>
          )}
          {liveScreenOn && (
            <div role="status" aria-label="Live screen guide is on" className="relative z-10 mx-auto mb-3 w-full max-w-md shrink-0 rounded-2xl border border-red-400/50 bg-black/70 px-4 py-3 text-sm text-white backdrop-blur-md">
              <div className="flex items-center gap-2">
                <span aria-hidden className="inline-block h-3 w-3 animate-pulse rounded-full bg-red-500" />
                <span className="font-semibold tracking-wide">LIVE</span>
                <span className="text-white/85">Screen guide on — nothing recorded or saved.</span>
              </div>
              {liveGuideText && <p className="mt-2 text-[15px]">{liveGuideText}</p>}
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => liveScreenRef.current?.lookNow()} className="flex min-h-[44px] items-center rounded-full border border-white/30 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-white/10">Look now</button>
                <button type="button" onClick={stopLiveScreenGuide} className="flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-red-600 px-4 py-2 text-base font-semibold text-white transition hover:bg-red-500">Stop live screen</button>
              </div>
            </div>
          )}
          {screenshotGuideOpen && (
            <div role="status" aria-label="Screenshot Guide" className="relative z-10 mx-auto mb-3 w-full max-w-md shrink-0 rounded-2xl border border-sky-300/40 bg-black/70 px-4 py-3 text-sm text-white backdrop-blur-md">
              <p className="font-medium">Screenshot Guide</p>
              <p className="mt-1 text-white/85">{locale === "hi" ? SCREENSHOT_GUIDE_HI : SCREENSHOT_GUIDE_EN}</p>
              {screenshotGuideText && <p className="mt-2 text-[15px]" aria-live="polite">{screenshotGuideText}</p>}
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={screenshotGuideBusy} onClick={() => { screenshotGuideArmedRef.current = true; photoInputRef.current?.click(); }} className="flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-[#3a83f7] px-4 py-2 text-base font-semibold text-white transition hover:bg-[#2f74e0] disabled:opacity-60">{screenshotGuideText && !screenshotGuideBusy ? "Send next screenshot" : "Photos — send screenshot"}</button>
                <button type="button" onClick={() => { screenshotGuideArmedRef.current = false; setScreenshotGuideOpen(false); }} className="flex min-h-[48px] items-center rounded-full border border-white/30 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10">Done</button>
              </div>
            </div>
          )}
          {/* Call controls — premium video-call style: an active control is
              a solid white circle, an off/muted one is dark glass with a
              red slash, End call is red. Same handlers, labels and aria
              as before; only the look changed. */}
          <div className="relative z-10 flex shrink-0 flex-wrap items-start justify-center gap-3 px-2 sm:gap-5">
            <div className="flex w-16 flex-col items-center gap-2">
              <button
                type="button"
                onClick={toggleSpeaker}
                aria-label={speakerOn ? ce("chat.speakerOff") : ce("chat.speakerOn")}
                aria-pressed={speakerOn}
                title={speakerOn ? ce("chat.speakerOff") : ce("chat.speakerOn")}
                className={`relative flex h-14 w-14 items-center justify-center rounded-full transition active:scale-95 ${
                  speakerOn
                    ? "bg-white text-neutral-900 shadow-lg shadow-black/40"
                    : "bg-white/20 text-white ring-1 ring-white/30 hover:bg-white/25"
                }`}
              >
                <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="none" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M18 6a8.5 8.5 0 0 1 0 12" />
                </svg>
                {!speakerOn && <span aria-hidden className="absolute h-0.5 w-8 rotate-45 rounded bg-red-500" />}
              </button>
              <span className="text-xs font-medium text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">{ce("chat.speaker")}</span>
            </div>
            <div className="flex w-16 flex-col items-center gap-2">
              <button
                type="button"
                onClick={toggleMicMuted}
                aria-label={micUnavailable ? ce("chat.micRetry") : micMuted ? ce("chat.micUnmute") : ce("chat.micMute")}
                aria-pressed={!micMuted}
                title={micUnavailable ? ce("chat.micRetry") : micMuted ? ce("chat.micUnmute") : ce("chat.micMute")}
                className={`relative flex h-14 w-14 items-center justify-center rounded-full transition active:scale-95 ${
                  micUnavailable || micMuted
                    ? "bg-white/20 text-white ring-1 ring-white/30 hover:bg-white/25"
                    : "bg-white text-neutral-900 shadow-lg shadow-black/40"
                }`}
              >
                {/* Pulsing mic rings (fix #4) — two expanding rings
                    while she is actually listening, the same wave the
                    composer mic uses. They render ONLY when
                    callListening is true, never as a fake state. */}
                {callListening && !micMuted && !micUnavailable && (
                  <>
                    <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full bg-white/40 animate-mic-wave" />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 rounded-full bg-white/40 animate-mic-wave"
                      style={{ animationDelay: "0.8s" }}
                    />
                  </>
                )}
                <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0" />
                  <path d="M12 18v3" />
                </svg>
                {(micMuted || micUnavailable) && <span aria-hidden className="absolute h-0.5 w-8 rotate-45 rounded bg-red-500" />}
              </button>
              <span className="text-xs font-medium text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">{micUnavailable ? ce("chat.micRetry") : micMuted ? ce("chat.muted") : ce("chat.mic")}</span>
            </div>
            <div className="flex w-16 flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleCamera()}
                aria-label={cameraOn ? ce("chat.cameraOff") : ce("chat.cameraOn")}
                aria-pressed={cameraOn}
                title={cameraOn ? ce("chat.cameraOff") : ce("chat.cameraOn")}
                className={`relative flex h-14 w-14 items-center justify-center rounded-full transition active:scale-95 ${
                  cameraOn
                    ? "bg-white text-neutral-900 shadow-lg shadow-black/40"
                    : "bg-white/20 text-white ring-1 ring-white/30 hover:bg-white/25"
                }`}
              >
                <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2.5" y="7" width="13" height="10" rx="2.5" />
                  <path d="m15.5 10.5 6-3.5v10l-6-3.5" />
                </svg>
                {!cameraOn && <span aria-hidden className="absolute h-0.5 w-8 rotate-45 rounded bg-red-500" />}
                {/* Camera-on indicator — the ONLY visible sign the
                    camera is running: a subtle green dot/glow on the
                    Camera button. There is no self-view box anywhere
                    on screen (SANNI's rule). */}
                {cameraOn && (
                  <span
                    aria-hidden
                    className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-white/70 shadow-[0_0_10px_rgba(52,211,153,0.9)]"
                  />
                )}
              </button>
              <span className="text-xs font-medium text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">{cameraOn ? ce("chat.cameraLive") : ce("chat.camera")}</span>
            </div>
            <div className="flex w-16 flex-col items-center gap-2">
              <button
                type="button"
                onClick={onScreenShareTap}
                aria-label={liveScreenOn ? "Stop live screen guide" : "Start live screen guide"}
                aria-pressed={liveScreenOn}
                title="Screen share"
                className={`relative flex h-14 w-14 items-center justify-center rounded-full transition active:scale-95 ${
                  liveScreenOn
                    ? "bg-red-500 text-white shadow-lg shadow-red-900/60"
                    : "bg-white/20 text-white ring-1 ring-white/30 hover:bg-white/25"
                }`}
              >
                <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2.5" y="4" width="19" height="13" rx="2.5" />
                  <path d="M12 17v3M8.5 20h7M12 13.5v-6M9.5 10 12 7.5 14.5 10" />
                </svg>
                {liveScreenOn && (
                  <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 animate-pulse rounded-full bg-white ring-2 ring-red-500/70" />
                )}
              </button>
              <span className="text-xs font-medium text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">Screen share</span>
            </div>
            <div className="flex w-16 flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                aria-label="Photos"
                title="Photos"
                className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white/20 text-white ring-1 ring-white/30 transition hover:bg-white/25 active:scale-95"
              >
                <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="5" width="18" height="14" rx="2.5" />
                  <circle cx="8.5" cy="10" r="1.6" />
                  <path d="m5 17 4.5-4.5 3 3L16 12l3 3" />
                </svg>
              </button>
              <span className="text-xs font-medium text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">Photos</span>
            </div>
            <div className="flex w-16 flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => endCall()}
                aria-label={ce("chat.endCall")}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500 text-white shadow-lg shadow-red-900/60 ring-2 ring-white/35 transition hover:bg-red-400 active:scale-95"
              >
                <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="rotate-[135deg]">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
              </button>
              <span className="text-xs font-medium text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]">{ce("chat.endCall")}</span>
            </div>
          </div>
          {cameraDenied && (
            <p className="relative z-10 mx-auto mt-3 max-w-md shrink-0 px-4 text-center text-xs leading-relaxed text-red-300" role="alert">
              {cameraDeniedHelp ?? ce("chat.cameraDenied")}
            </p>
          )}
          <div className="relative z-10 flex shrink-0 justify-center pb-5 pt-3">
            <button
              type="button"
              onClick={() => endCall()}
              className="flex min-h-[44px] items-center gap-2 rounded-full bg-black/55 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-black/50 ring-1 ring-white/25 backdrop-blur-md transition hover:bg-black/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 active:scale-95"
            >
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2.5" y="6" width="19" height="12" rx="2" />
                <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6" />
              </svg>
              {ce("chat.backToTyping")}
            </button>
          </div>
        </div>
      )}

      {/* Messages, or the centred empty state with suggestion chips. */}
      {session.messages.length === 0 ? (
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-10 text-center">
          <AvatarBox state={avatarState} motionEnabled={profile.avatarMotion} size={120} showState={false} kids={kidsMode} />
          <h1 className="mt-5 text-2xl font-semibold text-[#ececec]">
            {profile.name ? `${t("common.hello")}, ${firstNameOf(profile.name)}!` : greeting}
          </h1>
          {/* Pehchan line (Batch 2 feel) — her one warm line, always
              here in the empty state; the AI Assistant tag in the top
              bar stays exactly as it was. */}
          <p className="mt-2 text-[15px] font-medium text-pink-300">{PEHCHAN_LINE}</p>
          <p className="mt-1 text-[11px] tracking-wide text-[#9a8fb5]">{t("chat.aiTag")}</p>
          {localHour !== null && (
            <p className="mt-1 text-sm text-[#d8c7ea]">
              {timeGreeting(localHour, locale, profile.name ? firstNameOf(profile.name) : "")}
            </p>
          )}
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#b4b4b4]">{zaaraText(t("chat.emptyText"))}</p>
          <p className="mt-6 text-sm font-medium text-[#ececec]">{t("chat.exampleTitle")}</p>
          <div className="mt-2 flex w-full max-w-md flex-wrap items-center justify-center gap-2">
            {examplesForMode(normalizeAudienceMode(profile?.audienceMode), "en").map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => {
                  // Like ChatGPT, a suggestion only fills the composer —
                  // it is sent only when the user taps send.
                  setInput(text);
                  inputRef.current?.focus();
                }}
                className="flex min-h-[44px] items-center rounded-full border border-white/15 px-4 py-2 text-sm text-[#ececec] transition hover:bg-[#2f2f2f] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
              >
                {text}
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-[#b4b4b4]/70">{zaaraText(t("chat.saveNameHint"))}</p>
        </div>
      ) : (
        <div
          role="log"
          aria-live="polite"
          aria-label={zaaraText(t("chat.title"))}
          className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6"
        >
          <AvatarStage state={avatarState} motionEnabled={profile.avatarMotion} assistantName={assistantName} kids={kidsMode} />
          {session.messages.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((c) => c + 60)}
              className="mx-auto flex min-h-[44px] items-center rounded-full border border-white/15 px-4 py-2 text-sm text-[#ececec] transition hover:bg-[#2f2f2f]"
            >
              Show earlier messages ({session.messages.length - visibleCount} more)
            </button>
          )}
          {session.messages.slice(-visibleCount).map((message: ChatMessage, i: number, arr: ChatMessage[]) => (
            <div key={message.id} className="msg-row flex flex-col gap-2">
              <Message
                message={message}
                isLast={i === arr.length - 1}
                streaming={streamingId === message.id}
                onRegenerate={regenerate}
                onContinue={continueLastReply}
              />
              <MessagePagePreview message={message} locale={locale} allowFallback={fallbackOwners.has(message.id)} />
            </div>
          ))}
          {thinking && (
            <div className="flex min-h-[64px] items-start gap-3 py-1" role="status" aria-label="Zaara is replying">
              <span className="sr-only">{zaaraText(t("chat.thinking"))}</span>
              <Image
                src="/avatar/zaara-face.webp"
                alt=""
                width={36}
                height={36}
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-pink-400/70"
              />
              <span className="flex flex-col gap-2 pt-1" aria-hidden>
                <span className="flex items-center gap-1.5">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="typing-dot h-2 w-2 rounded-full bg-pink-400"
                      style={{ animationDelay: `${i * 0.2}s` }}
                    />
                  ))}
                </span>
                {/* Shimmer lines sized like reply text — the reply
                    lands in the same space, no layout jump. */}
                <span className="h-3.5 w-56 max-w-[60vw] animate-pulse rounded-full bg-white/12" />
                <span className="h-3.5 w-40 max-w-[45vw] animate-pulse rounded-full bg-white/10" />
              </span>
            </div>
          )}
          {superBrainCards.map((card) => (
            <div
              key={card.jobId}
              role="status"
              aria-label="Deep think in progress"
              className="rounded-3xl border border-violet-400/25 bg-violet-500/[0.07] px-4 py-3.5"
            >
              <div className="flex items-center gap-3">
                <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-xl">🧠</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-[#ececec]">Deep think — {card.title}</span>
                  <span className="mt-0.5 block text-sm text-[#b4b4b4]">
                    {SUPER_BRAIN_PHASE_SPECIALIST[card.phase] ? `${SUPER_BRAIN_PHASE_SPECIALIST[card.phase]} · ` : ""}
                    {SUPER_BRAIN_PHASE_LABELS[card.phase]}…
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void cancelSuperBrain(card.jobId)}
                  className="flex min-h-[44px] shrink-0 items-center rounded-2xl border border-red-500/40 bg-red-500/10 px-4 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                >
                  Cancel
                </button>
              </div>
              {card.steps.length > 0 && (
                <ol className="mt-2.5 list-decimal space-y-0.5 pl-6 text-[13px] text-[#9a9a9a]">
                  {card.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              )}
              <p className="mt-2 text-xs leading-snug text-[#8a8a8a]">{BACKGROUND_LOOP_NOTE}</p>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      )}

      {/* Voice diagnostics last-reply log — stays visible after the
          call ends (and for chat read-aloud) when the toggle is ON,
          so SANNI can screenshot/copy it. Renders nothing when OFF. */}
      {!inCall && (
        <div className="px-4 pb-2">
          <VoiceDiagnosticsPanel />
        </div>
      )}

      {/* Notices and the composer — pinned to the bottom. */}
      <div className="sticky bottom-0 z-20 bg-gradient-to-t from-black via-black to-transparent px-5 pb-4 pt-8">
        <div className="mx-auto w-full max-w-3xl">
          {isOffline && (
            <p className="mb-2 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-center text-xs leading-relaxed text-amber-200" role="status">
              You are offline. Old chats, notes and trackers on this device still work — new replies need the internet.
            </p>
          )}
          {/* Quick prompts above the input bar, only while the chat is
              empty — the same fill-the-composer behaviour as the
              empty-state chips (tap fills, never auto-sends), for the
              three jobs SANNI asks most: pack, channel, briefing. */}
          {session.messages.length === 0 && !inCall && (
            <div className="mb-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {["Make today's pack", "How is my channel doing?", "Morning briefing"].map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => {
                    setInput(text);
                    inputRef.current?.focus();
                  }}
                  className="flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 px-4 py-2 text-sm text-[#ececec] transition hover:bg-[#2f2f2f] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  {text}
                </button>
              ))}
            </div>
          )}
          {liveScreenWarn && (
            <div role="alertdialog" aria-label="Live screen guide warning" className="mb-2 rounded-2xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-sm text-[#ececec]">
              <p className="font-medium">Live screen guide</p>
              <p className="mt-1 text-[#d8d8d8]">{locale === "hi" ? LIVE_SCREEN_WARNING_HI : LIVE_SCREEN_WARNING_EN}</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => void startLiveScreenGuide()} className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0]">
                  Start live guide
                </button>
                <button type="button" onClick={() => setLiveScreenWarn(false)} className="flex min-h-[44px] items-center rounded-full border border-white/20 px-4 py-1.5 text-sm font-medium text-[#ececec] transition hover:bg-white/10">
                  Cancel
                </button>
              </div>
            </div>
          )}

          {liveScreenOn && (
            <div role="status" aria-label="Live screen guide is on" className="mb-2 rounded-2xl border border-red-400/50 bg-red-500/10 px-4 py-3 text-sm text-[#ececec]">
              <div className="flex items-center gap-2">
                <span aria-hidden className="inline-block h-3 w-3 animate-pulse rounded-full bg-red-500" />
                <span className="font-semibold tracking-wide">LIVE</span>
                <span className="text-[#d8d8d8]">Zaara is guiding from your screen — nothing is recorded or saved.</span>
              </div>
              {liveGuideText && <p className="mt-2 text-[15px]">{liveGuideText}</p>}
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => liveScreenRef.current?.lookNow()} className="flex min-h-[44px] items-center rounded-full border border-white/25 px-4 py-1.5 text-sm font-medium text-[#ececec] transition hover:bg-white/10">
                  Look now
                </button>
                <button type="button" onClick={stopLiveScreenGuide} className="flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-red-600 px-4 py-2 text-base font-semibold text-white transition hover:bg-red-500">
                  Stop live screen
                </button>
              </div>
            </div>
          )}

          {screenshotGuideOpen && (
            <div role="status" aria-label="Screenshot Guide" className="mb-2 rounded-2xl border border-sky-300/40 bg-sky-400/10 px-4 py-3 text-sm text-[#ececec]">
              <p className="font-medium">Screenshot Guide</p>
              <p className="mt-1 text-[#d8d8d8]">{locale === "hi" ? SCREENSHOT_GUIDE_HI : SCREENSHOT_GUIDE_EN}</p>
              {screenshotGuideText && <p className="mt-2 text-[15px]" aria-live="polite">{screenshotGuideText}</p>}
              <div className="mt-3 flex gap-2">
                <button type="button" disabled={screenshotGuideBusy} onClick={() => { screenshotGuideArmedRef.current = true; photoInputRef.current?.click(); }} className="flex min-h-[48px] flex-1 items-center justify-center rounded-full bg-[#3a83f7] px-4 py-2 text-base font-semibold text-white transition hover:bg-[#2f74e0] disabled:opacity-60">{screenshotGuideText && !screenshotGuideBusy ? "Send next screenshot" : "Photos — send screenshot"}</button>
                <button type="button" onClick={() => { screenshotGuideArmedRef.current = false; setScreenshotGuideOpen(false); }} className="flex min-h-[48px] items-center rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-[#ececec] transition hover:bg-white/10">Done</button>
              </div>
            </div>
          )}

          {notice && (
            <div
              role={notice === "stopped" || notice === "info" ? "status" : "alert"}
              className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#2f2f2f] px-4 py-3 text-sm text-[#ececec]"
            >
              <p>
                {notice === "sendFailed"
                  ? noticeText || t("chat.sendFailed")
                  : notice === "stopped"
                    ? t("chat.stopped")
                    : noticeText}
              </p>
              {notice === "sendFailed" && (
                <button
                  type="button"
                  onClick={regenerate}
                  className="flex min-h-[44px] shrink-0 items-center rounded-full bg-blush-500 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-blush-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {pendingGmailSend && (
            <div className="mb-2 rounded-2xl border border-white/10 bg-[#2f2f2f] px-4 py-3 text-sm text-[#ececec]">
              <p className="font-medium">{t("chat.gmailConfirmTitle")}</p>
              <p className="mt-1 truncate text-[#b4b4b4]">
                To: {pendingGmailSend.to} · {pendingGmailSend.subject}
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void send(locale === "hi" ? "Haan, bhej do" : "Yes, send it")}
                  className="flex min-h-[44px] items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  {t("chat.gmailSendIt")}
                </button>
                <button
                  type="button"
                  onClick={() => void send(locale === "hi" ? "Nahi, mat bhejo" : "No, don't send it")}
                  className="flex min-h-[44px] items-center rounded-full border border-white/20 px-4 py-1.5 text-sm font-medium text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
                >
                  {t("common.cancel")}
                </button>
              </div>
            </div>
          )}

          {/* Kids-mode suggestion — only a suggestion, never auto-switch. */}
          {kidsSuggestion && (
            <div className="mb-2 flex items-center gap-2 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-3 py-2">
              <span aria-hidden className="text-lg">🧒</span>
              <span className="min-w-0 flex-1 text-sm text-[#ececec]">
                This looks like a child chatting — switch to Kids mode? It gives simple, safe, fun answers.
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = { ...loadProfile(), audienceMode: "kids" as const, audienceModeSetAt: Date.now(), largeText: false };
                  saveProfile(next);
                  setProfile(next);
                  setKidsSuggestion(false);
                }}
                className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[#3a83f7] px-4 py-1.5 text-sm font-medium text-white transition hover:bg-[#2f74e0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
              >
                Turn on Kids mode
              </button>
              <button
                type="button"
                onClick={() => setKidsSuggestion(false)}
                aria-label={t("common.cancel")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#b4b4b4] transition hover:bg-white/10 hover:text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
              >
                ✕
              </button>
            </div>
          )}

          {(pendingImage || pendingFile) && (
            <div className="mb-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-[#2f2f2f] px-3 py-2">
              {pendingImage ? (
                <img src={pendingImage} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
              ) : (
                <span aria-hidden className="text-lg">
                  📄
                </span>
              )}
              <span className="min-w-0 flex-1 truncate text-sm text-[#ececec]">
                {pendingImage ? t("chat.uploadPhoto") : pendingFile?.name}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPendingImage(null);
                  setPendingFile(null);
                }}
                aria-label={t("common.cancel")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#b4b4b4] transition hover:bg-white/10 hover:text-[#ececec] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
              >
                ✕
              </button>
            </div>
          )}

          {/* fal.ai hint — when a photo is attached (this message or an
              earlier turn) AND the words ask to make something from it.
              Own photo only; fal.ai credits come from SANNI's own account. */}
          {(pendingImage || falPhotoPresent) && detectFalIntent(input) && (
            <p className="mb-2 text-xs leading-relaxed text-[#b4b4b4]">
              Made only from your own photo — fal.ai credits come from your account.
            </p>
          )}

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-hidden
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handlePhotoFile(f);
              e.target.value = "";
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            aria-hidden
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handlePhotoFile(f);
              e.target.value = "";
            }}
          />
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            aria-hidden
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleGenericFile(f);
              e.target.value = "";
            }}
          />

          <form
            className={`flex items-center gap-1 bg-[#2f2f2f] px-3 py-2.5 shadow-lift focus-within:ring-1 focus-within:ring-pink-400/60 ${
              input.includes("\n") ? "rounded-[28px]" : "rounded-full"
            }`}
            onSubmit={(e) => {
              e.preventDefault();
              setPlusMenuOpen(false);
              void send(input);
            }}
          >
            <label htmlFor="chat-input" className="sr-only">
              {zaaraText(t("chat.placeholder"))}
            </label>
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setPlusMenuOpen((v) => !v)}
                aria-label={t("chat.attach")}
                aria-expanded={plusMenuOpen}
                className="flex h-11 w-11 items-center justify-center rounded-full text-xl text-[#ececec] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
              >
                +
              </button>
              {plusMenuOpen && (
                <div className="absolute bottom-12 left-0 z-30 w-64 rounded-2xl border border-white/15 bg-[#2f2f2f] p-2 shadow-[0_20px_60px_rgba(0,0,0,0.7)]">
                  <button
                    type="button"
                    disabled={inCall}
                    onClick={() => {
                      setPlusMenuOpen(false);
                      void startCall();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] text-[#ececec] transition hover:bg-white/10 disabled:opacity-50"
                  >
                    <span aria-hidden className="text-lg">📞</span> {t("chat.startVoice")}
                  </button>
                  <button
                    type="button"
                    disabled={inCall}
                    onClick={() => {
                      setPlusMenuOpen(false);
                      cameraInputRef.current?.click();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] text-[#ececec] transition hover:bg-white/10 disabled:opacity-50"
                  >
                    <span aria-hidden className="text-lg">📷</span> {t("chat.takePhoto")}
                  </button>
                  <button
                    type="button"
                    disabled={inCall}
                    onClick={() => {
                      setPlusMenuOpen(false);
                      photoInputRef.current?.click();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] text-[#ececec] transition hover:bg-white/10 disabled:opacity-50"
                  >
                    <span aria-hidden className="text-lg">🖼️</span> {t("chat.uploadPhoto")}
                  </button>
                  <button
                    type="button"
                    disabled={inCall}
                    onClick={() => {
                      setPlusMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] text-[#ececec] transition hover:bg-white/10 disabled:opacity-50"
                  >
                    <span aria-hidden className="text-lg">📄</span> {t("chat.uploadFile")}
                  </button>
                  <button
                    type="button"
                    disabled={inCall}
                    onClick={() => {
                      setPlusMenuOpen(false);
                      void (async () => {
                        if (normalizeAudienceMode(profile?.audienceMode) === "kids") {
                          setNoticeText("Screen sharing is off in Kids mode.");
                          return;
                        }
                        if (!screenShareSupported()) {
                          openScreenshotGuide();
                          return;
                        }
                        const frame = await captureScreenFrame();
                        if (frame) {
                          setPendingImage(frame);
                          setNoticeText("Screen frame attached — write your question and tap Send. No recording, nothing saved.");
                        } else {
                          setNoticeText("Screen sharing was cancelled or blocked — send a screenshot photo instead.");
                        }
                      })();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] text-[#ececec] transition hover:bg-white/10 disabled:opacity-50"
                  >
                    <span aria-hidden className="text-lg">🖥️</span> Share screen
                  </button>
                  <button
                    type="button"
                    disabled={inCall || liveScreenOn}
                    onClick={() => {
                      setPlusMenuOpen(false);
                      onScreenShareTap();
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] text-[#ececec] transition hover:bg-white/10 disabled:opacity-50"
                  >
                    <span aria-hidden className="text-lg">🔴</span> Live screen guide
                  </button>
                </div>
              )}
            </div>
            <textarea
              id="chat-input"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              placeholder={zaaraText(t("chat.placeholder"))}
              rows={1}
              disabled={thinking || inCall}
              aria-label={zaaraText(t("chat.placeholder"))}
              className="max-h-[160px] min-h-[44px] min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base text-[#ececec] outline-none placeholder:text-[#b4b4b4] disabled:opacity-60"
            />
            <MicButton
              dark
              locale={locale}
              disabled={thinking || inCall}
              onListeningChange={setListening}
              onTranscript={(text) => void send(text)}
            />
            {thinking ? (
              <button
                type="button"
                onClick={stopGenerating}
                aria-label={t("chat.stopGenerating")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blush-500 text-sm font-semibold text-white transition hover:bg-blush-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
              >
                ■
              </button>
            ) : input.trim() ? (
              <button
                type="submit"
                disabled={inCall}
                aria-label={t("chat.send")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-base font-semibold text-black transition hover:bg-white/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 disabled:opacity-50"
              >
                ↑
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startCall()}
                disabled={inCall}
                aria-label="Call Zaara"
                title="Call"
                className="flex h-11 min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#3a83f7] to-[#7c4dff] px-4 text-sm font-semibold text-white shadow-lg shadow-blue-900/40 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 active:scale-95 disabled:opacity-50"
              >
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                Call
              </button>
            )}
          </form>
        </div>
      </div>
      {shareOpen && (
        <ShareModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          transcript={transcriptText()}
          hasMessages={session ? session.messages.length > 0 : false}
        />
      )}
    </div>
  );
}
