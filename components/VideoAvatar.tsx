"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AvatarBox from "@/components/AvatarBox";
import type { AvatarState } from "@/lib/types";

/**
 * Video avatar — Zaara as a real moving video instead of a still photo.
 *
 * SANNI generates the clips (free AI image-to-video tools, e.g. Kling /
 * Hailuo / Vidu) from Zaara's own photo and uploads them to the repo at
 * public/avatar/videos/ with EXACTLY these clean names (no spaces):
 *   idle.mp4       — shant saans lena, palkein jhapkana (loop)
 *   hair.mp4       — baal kaan ke peeche karna (ek baar, har ~12s idle me)
 *   listening.mp4  — dhyaan se sunna, halka sar hilana (loop)
 *   thinking.mp4   — sochte hue sar jhukana, muskurahat (loop)
 *   talking.mp4    — bolte hue hoth + haath ke ishaare (loop)
 * Prompts me har baar: "Seamless loop, start and end pose identical,
 * consistent lighting and background, static camera" — taaki switch karte
 * waqt jhatka na lage aur background/roshni har clip me ek jaisi rahe.
 *
 * The photo (AvatarBox) is ALWAYS underneath as the base layer, so the
 * screen is never black: a clip that has not been uploaded yet, or fails
 * to load, simply leaves the photo visible for that state. Any subset of
 * the 5 clips works — upload one, and only that state becomes video.
 * Motion off (profile.avatarMotion) = photo only, no videos at all.
 *
 * P0 FIX 2026-12-11 (QA audit): the URLs below used to carry a space
 * ("idle%20.mp4") because the files were downloaded from chat with a
 * space in the name — spaces in filenames break on CDNs. The canonical
 * URLs are now the clean names. LEGACY_SRC is a one-step safety net:
 * if a clip 404s under its clean name, it is retried once under the
 * old spaced name, so already-uploaded clips keep playing until SANNI
 * re-uploads them with clean names. No clip file exists in this repo
 * yet (public/avatar/videos/ holds only .gitkeep) — the fallback costs
 * nothing until the clips land.
 */
const VIDEO_SRC = {
  idle: "/avatar/videos/idle.mp4",
  hair: "/avatar/videos/hair.mp4",
  listening: "/avatar/videos/listening.mp4",
  thinking: "/avatar/videos/thinking.mp4",
  talking: "/avatar/videos/talking.mp4",
} as const;

/** Old spaced names, tried once per clip if the clean name 404s. */
const LEGACY_SRC = {
  idle: "/avatar/videos/idle%20.mp4",
  hair: "/avatar/videos/hair%20.mp4",
  listening: "/avatar/videos/listening%20.mp4",
  thinking: "/avatar/videos/thinking%20.mp4",
  talking: "/avatar/videos/talking%20.mp4",
} as const;

type VideoKey = keyof typeof VIDEO_SRC;

function stateToVideo(state: AvatarState): VideoKey {
  if (state === "speaking") return "talking";
  if (state === "listening") return "listening";
  if (state === "thinking") return "thinking";
  return "idle";
}

export default function VideoAvatar({
  state,
  motionEnabled = true,
  fluid = false,
  kids = false,
}: {
  state: AvatarState;
  motionEnabled?: boolean;
  fluid?: boolean;
  /** Kids mode: mood glow stays gentle (happy/calm only, never red). */
  kids?: boolean;
}) {
  // Clips that failed to load (usually: not uploaded yet) — fall back to
  // the photo for that state, silently.
  const [failed, setFailed] = useState<Partial<Record<VideoKey, boolean>>>({});
  // Clips that have decoded their first frame. REALTIME FIX 2026-12-11:
  // the layered 800ms crossfade below was already there, but a clip
  // faded in the moment it became active — even while still
  // buffering — so a slow mobile connection showed a black circle
  // until the first frame arrived. Now a clip fades in ONLY after
  // onLoadedData, and the photo underneath covers the gap. No clips
  // exist in the repo yet (only .gitkeep), so this costs nothing
  // until SANNI uploads them — and it can never break the photo.
  const [loaded, setLoaded] = useState<Partial<Record<VideoKey, boolean>>>({});
  // Clips already retried under their old spaced name (see LEGACY_SRC).
  const [legacy, setLegacy] = useState<Partial<Record<VideoKey, boolean>>>({});
  const srcFor = useCallback(
    (key: VideoKey) => (legacy[key] ? LEGACY_SRC[key] : VIDEO_SRC[key]),
    [legacy],
  );
  const [active, setActive] = useState<VideoKey>("idle");
  const videoRefs = useRef<Partial<Record<VideoKey, HTMLVideoElement | null>>>({});
  // Mirror of `active` for the gesture timer (timeouts must not read
  // stale state, and setState updaters must stay side-effect free).
  const activeRef = useRef<VideoKey>("idle");
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const markFailed = useCallback((key: VideoKey) => {
    setFailed((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  // Play a clip, retrying briefly if the browser blocks autoplay until
  // interaction/data arrives. Silent when the clip is not the active one.
  const playVideo = useCallback(
    (key: VideoKey, attempt = 0) => {
      const v = videoRefs.current[key];
      if (!v || failed[key] || activeRef.current !== key) return;
      void v.play().catch(() => {
        if (attempt < 3 && activeRef.current === key) {
          setTimeout(() => playVideo(key, attempt + 1), 1200);
        }
      });
    },
    [failed],
  );

  // Slow/flaky networks (mobile data): one failed load must not kill a
  // clip for the whole call. Retry the load up to 3 times, 3s apart,
  // and only then fall back to the photo for that state.
  const retryCounts = useRef<Partial<Record<VideoKey, number>>>({});
  const retryTimers = useRef<Partial<Record<VideoKey, ReturnType<typeof setTimeout>>>>({});
  const scheduleRetry = useCallback(
    (key: VideoKey) => {
      // ROUND-4: retry only a clip that HAS loaded before (mid-call
      // network blip). A never-loaded clip is simply not uploaded
      // yet (today: none of the 5 exist) — retrying its 404 three
      // times per clip churned ~20 junk requests through SANNI's
      // 3KB/s call connection, competing with the voice download.
      if (!loaded[key]) {
        markFailed(key);
        return;
      }
      const count = (retryCounts.current[key] ?? 0) + 1;
      retryCounts.current[key] = count;
      if (count > 3) {
        markFailed(key);
        return;
      }
      retryTimers.current[key] = setTimeout(() => {
        const v = videoRefs.current[key];
        if (!v) return;
        v.load();
        playVideo(key);
      }, 3000);
    },
    [loaded, markFailed, playVideo],
  );
  useEffect(
    () => () => {
      Object.values(retryTimers.current).forEach((timer) => {
        if (timer) clearTimeout(timer);
      });
    },
    [],
  );

  // A load error first retries once under the clip's OLD spaced name
  // (LEGACY_SRC) — the clip may still live on the CDN as "idle .mp4".
  // Only if that fails too does the normal retry/backoff run, so a
  // spaced-name clip keeps playing until it is re-uploaded clean.
  const handleVideoError = useCallback(
    (key: VideoKey) => {
      if (!legacy[key]) {
        setLegacy((prev) => ({ ...prev, [key]: true }));
        const v = videoRefs.current[key];
        if (v) {
          v.load();
          playVideo(key);
        }
        return;
      }
      scheduleRetry(key);
    },
    [legacy, playVideo, scheduleRetry],
  );

  // Switch clip when her state changes (bolna / sunna / sochna / shant).
  // If the clip for that state is missing, stay on idle (photo shows).
  useEffect(() => {
    const target = stateToVideo(state);
    setActive((current) => {
      if (current === "hair" && state === "idle") return current; // let the hair gesture finish
      return failed[target] ? "idle" : target;
    });
  }, [state, failed]);

  // Mirror of the `state` prop, so timers always see the current phase
  // (listening / thinking / speaking / idle) without re-subscribing.
  const stateRef = useRef<AvatarState>("idle");
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Hair-tuck gesture: ONLY during a real idle gap. The timer starts
  // fresh whenever she becomes idle and is cancelled the moment she
  // starts listening, thinking, or speaking — so the gesture can never
  // start mid-sentence, interrupt a reply, or fire on a one-frame idle
  // flicker between phases. A random 8–22s gap feels human; a fixed
  // timer would feel like a clock.
  useEffect(() => {
    if (!motionEnabled || failed.hair) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (cancelled) return;
      if (stateRef.current !== "idle") return;
      const delay = 8000 + Math.random() * 14000; // 8–22s, random
      timer = setTimeout(() => {
        if (cancelled) return;
        if (stateRef.current !== "idle" || activeRef.current !== "idle") {
          schedule();
          return;
        }
        const hair = videoRefs.current.hair;
        if (hair) {
          hair.currentTime = 0;
          activeRef.current = "hair";
          setActive("hair");
          playVideo("hair");
        }
        schedule();
      }, delay);
    };
    schedule();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [motionEnabled, failed.hair, playVideo, state]);

  // Hair clip finished → back to idle.
  const onHairEnded = useCallback(() => {
    setActive((current) => (current === "hair" ? "idle" : current));
  }, []);

  // Only the active clip plays; the rest stay paused (saves data/battery
  // on mobile). The photo underneath covers any loading gap. A fresh state
  // always starts its clip from the opening (neutral) pose — resuming a
  // paused clip mid-pose is what made the switch feel like a jerk.
  const prevActiveRef = useRef<VideoKey>("idle");
  useEffect(() => {
    (Object.keys(VIDEO_SRC) as VideoKey[]).forEach((key) => {
      const v = videoRefs.current[key];
      if (!v || failed[key]) return;
      if (key === active) {
        if (prevActiveRef.current !== key) {
          try {
            v.currentTime = 0;
          } catch {
            // Seeking can throw before data loads — play() retries below.
          }
        }
        playVideo(key);
      } else v.pause();
    });
    prevActiveRef.current = active;
  }, [active, failed, playVideo]);

  // Autoplay unlock: if the browser blocked play() until the user
  // interacts, the next tap/touch anywhere retries the active clip.
  useEffect(() => {
    const unlock = () => playVideo(activeRef.current);
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("touchstart", unlock);
    };
  }, [playVideo]);

  if (!motionEnabled) {
    return <AvatarBox state={state} motionEnabled={false} fluid showState={false} kids={kids} />;
  }

  return (
    <div className={`relative ${fluid ? "h-full w-full" : ""}`}>
      {/* Photo base — always rendered, so the avatar is never a black box. */}
      <AvatarBox state={state} motionEnabled={motionEnabled} fluid showState={false} kids={kids} />
      {/* Clips stacked on top of the photo; only the active one is visible,
          cross-fading with a slow 0.8s opacity dissolve (no black flash,
          no hard cut — the eye sees one continuous person, not a switch).
          A clip fades in only after its first frame decoded (see
          `loaded`) — while it buffers, the photo underneath shows.
          Explicit z-10: no photo, glow or overlay can ever cover a video. */}
      {(Object.keys(VIDEO_SRC) as VideoKey[]).map((key) => (
        <video
          key={key}
          ref={(el) => {
            videoRefs.current[key] = el;
          }}
          src={srcFor(key)}
          className={`absolute inset-0 z-10 h-full w-full rounded-full object-cover transition-opacity duration-[800ms] ${
            !failed[key] && loaded[key] && active === key ? "opacity-100" : "opacity-0"
          }`}
          muted
          loop={key !== "hair"}
          playsInline
          // ROUND-4: preload="none" + no autoPlay — only the ACTIVE
          // clip ever fetches (playVideo drives it). Five clips
          // preloading at call open churned the weak call connection
          // before Zaara even greeted; inactive clips now cost zero
          // bytes until their state is first needed, and the photo
          // underneath covers the load.
          preload="none"
          onError={() => handleVideoError(key)}
          onLoadedData={() => {
            retryCounts.current[key] = 0;
            setLoaded((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
          }}
          onEnded={key === "hair" ? onHairEnded : undefined}
          aria-hidden
        />
      ))}
    </div>
  );
}
