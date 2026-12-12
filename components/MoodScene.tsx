"use client";

import { memo, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { AssistantTone, AvatarState } from "@/lib/types";
import type { SceneMood } from "@/lib/mood";
import type { MoodGlowState } from "@/lib/mood-glow";
import {
  WORLD_SCENE_CROSSFADE_MS,
  WORLD_SCENE_ROTATE_MS,
  onWorldScenesToggle,
  selectWorldScene,
  worldScenesEnabled,
  type WorldSceneId,
} from "@/lib/world-scenes";

/**
 * Zaara's world — SANNI 2026-12-12: "Uske pss duniya ka sabhi
 * colour ho har image jo insaan ko pasand itna pyar khubsurat ho."
 * Behind her now lives a recognisable beloved world, CSS/SVG only
 * (no images, no downloads, zero cost on slow data): golden
 * sunset, starry universe with moon, rose garden, gentle rain,
 * mountains, sea waves, rainbow aurora, dawn. She controls it
 * entirely — selection is lib/world-scenes.ts (conversation cue >
 * her 9-mood sentiment > calm rotation by time of day + tone);
 * the user presses nothing. Scenes crossfade slowly (~2.4s) and
 * sit behind all content (pointer-events none, dark veil so chat
 * text contrast is preserved; the call screen is the showcase).
 *
 * Settings "World scenes" OFF (or "Mood background" OFF, passed in
 * as worldEnabled=false) restores the previous abstract mood
 * scenes below exactly. Her face never changes. Motion is
 * transform/opacity only, at most two scene layers are mounted
 * (active + fading), rotation pauses while the tab is hidden, and
 * prefers-reduced-motion stops rotation and all scene animation.
 */

const MOODS: SceneMood[] = ["warm", "playful", "calm", "angry"];

const SPEED: Record<AvatarState, number> = {
  idle: 1.5,
  listening: 1,
  thinking: 1.2,
  // Tone sync: speaking keeps the same calm tempo (globals.css too).
  speaking: 0.9,
};

/** Settings "World scenes" toggle, live. Default ON. */
export function useWorldScenesEnabled(): boolean {
  return useSyncExternalStore(
    (listener) => onWorldScenesToggle(() => listener()),
    worldScenesEnabled,
    () => true,
  );
}

/** Build one star layer from [x%, y%, brightness] points. */
function starLayer(stars: [number, number, number][]): string {
  return stars
    .map(
      ([x, y, a]) =>
        `radial-gradient(1.5px 1.5px at ${x}% ${y}%, rgba(255,255,255,${a}), transparent)`,
    )
    .join(", ");
}

const STARS_A: [number, number, number][] = [
  [8, 18, 0.9], [22, 6, 0.7], [31, 26, 0.85], [44, 10, 0.6], [57, 20, 0.9],
  [68, 7, 0.7], [79, 24, 0.85], [90, 12, 0.6], [15, 42, 0.8], [38, 38, 0.65],
  [63, 44, 0.9], [85, 40, 0.7], [26, 58, 0.8], [50, 52, 0.6], [72, 60, 0.85],
  [94, 55, 0.7],
];

const STARS_B: [number, number, number][] = [
  [5, 32, 0.5], [18, 52, 0.6], [35, 18, 0.45], [48, 34, 0.55], [60, 62, 0.5],
  [76, 30, 0.6], [88, 48, 0.45], [12, 68, 0.55], [30, 74, 0.5], [55, 80, 0.6],
  [70, 72, 0.45], [92, 70, 0.55],
];

function WarmLayer() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #17100a 0%, #0a0503 55%, #000 100%), radial-gradient(80% 50% at 50% 0%, rgba(251,191,36,0.22), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="scene-drift absolute -left-24 top-[12%] h-96 w-96 rounded-full opacity-70 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(244,114,182,0.35), transparent 70%)" }}
      />
      <div
        aria-hidden
        className="scene-drift absolute -right-20 bottom-[8%] h-[28rem] w-[28rem] rounded-full opacity-60 blur-3xl"
        style={{
          background: "radial-gradient(circle, rgba(251,191,36,0.30), transparent 70%)",
          animationDelay: "-6s",
        }}
      />
      <div
        aria-hidden
        className="scene-twinkle absolute inset-0 opacity-40"
        style={{ backgroundImage: starLayer(STARS_B) }}
      />
    </>
  );
}

function PlayfulLayer() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #120a1e 0%, #0a0612 55%, #000 100%)",
        }}
      />
      <div
        aria-hidden
        className="scene-sway absolute -left-[10%] top-[6%] h-72 w-[130%] rounded-full opacity-50 blur-3xl"
        style={{
          background:
            "linear-gradient(90deg, rgba(167,139,250,0.45), rgba(244,114,182,0.40), rgba(45,212,191,0.30))",
        }}
      />
      <div
        aria-hidden
        className="scene-sway absolute -right-[10%] top-[38%] h-64 w-[120%] rounded-full opacity-40 blur-3xl"
        style={{
          background:
            "linear-gradient(90deg, rgba(244,114,182,0.35), rgba(167,139,250,0.40), rgba(251,191,36,0.25))",
          animationDelay: "-8s",
        }}
      />
      <div
        aria-hidden
        className="scene-drift absolute left-[8%] top-[58%] h-80 w-80 rounded-full opacity-60 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(244,114,182,0.35), transparent 70%)" }}
      />
      <div
        aria-hidden
        className="scene-drift absolute right-[6%] top-[14%] h-72 w-72 rounded-full opacity-50 blur-3xl"
        style={{
          background: "radial-gradient(circle, rgba(167,139,250,0.40), transparent 70%)",
          animationDelay: "-5s",
        }}
      />
    </>
  );
}

function CalmLayer() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #04121f 0%, #03101c 55%, #000 100%), radial-gradient(40% 30% at 78% 12%, rgba(186,230,253,0.20), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="scene-twinkle absolute inset-0"
        style={{ backgroundImage: starLayer(STARS_A) }}
      />
      <div
        aria-hidden
        className="scene-twinkle absolute inset-0"
        style={{ backgroundImage: starLayer(STARS_B), animationDelay: "-2s" }}
      />
      <div
        aria-hidden
        className="scene-sway absolute -left-[15%] top-[30%] h-64 w-[130%] rounded-full opacity-40 blur-3xl"
        style={{
          background:
            "linear-gradient(90deg, rgba(45,212,191,0.30), rgba(96,165,250,0.28), rgba(45,212,191,0.22))",
        }}
      />
      <div
        aria-hidden
        className="scene-drift absolute right-[10%] top-[8%] h-56 w-56 rounded-full opacity-50 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(186,230,253,0.28), transparent 70%)" }}
      />
    </>
  );
}

function AngryLayer() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #160505 0%, #0d0202 55%, #000 100%), radial-gradient(120% 100% at 50% 50%, transparent 55%, rgba(120,10,10,0.35) 100%)",
        }}
      />
      <div
        aria-hidden
        className="scene-ember absolute -bottom-24 left-1/2 h-96 w-[130%] -translate-x-1/2 rounded-full opacity-70 blur-3xl"
        style={{ background: "radial-gradient(ellipse, rgba(239,68,68,0.38), transparent 70%)" }}
      />
      <div
        aria-hidden
        className="scene-drift absolute left-[12%] top-[20%] h-72 w-72 rounded-full opacity-50 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(249,115,22,0.28), transparent 70%)" }}
      />
      <div
        aria-hidden
        className="scene-drift absolute right-[10%] top-[52%] h-80 w-80 rounded-full opacity-45 blur-3xl"
        style={{
          background: "radial-gradient(circle, rgba(239,68,68,0.30), transparent 70%)",
          animationDelay: "-7s",
        }}
      />
    </>
  );
}

const LAYERS: Record<SceneMood, () => JSX.Element> = {
  warm: WarmLayer,
  playful: PlayfulLayer,
  calm: CalmLayer,
  angry: AngryLayer,
};


/* ------------------------------------------------------------------ */
/* World scenes — recognisable beloved places, SVG silhouettes over  */
/* deep multi-colour skies. Dark by design so white chat text keeps  */
/* its contrast; the veil in MoodScene adds a second guard.          */
/* ------------------------------------------------------------------ */

function SceneSvg({ children }: { children: ReactNode }) {
  return (
    <svg
      aria-hidden
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 800 600"
      preserveAspectRatio="xMidYMid slice"
    >
      {children}
    </svg>
  );
}

function SunsetScene() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #1b1035 0%, #4c1d5e 34%, #9d2c5a 58%, #e85d3d 78%, #f59e0b 100%)",
        }}
      />
      <div
        aria-hidden
        className="scene-twinkle absolute inset-0 opacity-50"
        style={{ backgroundImage: starLayer(STARS_B) }}
      />
      <SceneSvg>
        <circle cx="400" cy="452" r="118" fill="rgba(251,191,36,0.20)" className="world-pulse" />
        <circle cx="400" cy="452" r="74" fill="#fbbf24" opacity="0.92" />
        <circle cx="400" cy="452" r="74" fill="rgba(249,115,22,0.35)" />
        {/* Birds coming home. */}
        <g stroke="rgba(27,16,53,0.85)" strokeWidth="3" fill="none" strokeLinecap="round">
          <path d="M150 150 q14 -12 28 0 q14 -12 28 0" />
          <path d="M560 110 q11 -10 22 0 q11 -10 22 0" />
          <path d="M640 190 q9 -8 18 0 q9 -8 18 0" />
        </g>
        <path d="M0 492 Q200 440 420 486 T800 470 V600 H0 Z" fill="#2a1245" opacity="0.92" />
        <path d="M0 536 Q260 496 520 532 T800 522 V600 H0 Z" fill="#170a2e" />
      </SceneSvg>
    </>
  );
}

function StarsScene() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #020617 0%, #0b1030 42%, #1e1b4b 72%, #0f2e3d 100%)",
        }}
      />
      <div aria-hidden className="scene-twinkle absolute inset-0" style={{ backgroundImage: starLayer(STARS_A) }} />
      <div
        aria-hidden
        className="scene-twinkle absolute inset-0"
        style={{ backgroundImage: starLayer(STARS_B), animationDelay: "-2s" }}
      />
      <div
        aria-hidden
        className="scene-sway absolute -left-[15%] top-[26%] h-56 w-[130%] rounded-full opacity-35 blur-3xl"
        style={{
          background:
            "linear-gradient(90deg, rgba(45,212,191,0.35), rgba(167,139,250,0.35), rgba(244,114,182,0.28))",
        }}
      />
      <SceneSvg>
        <circle cx="648" cy="118" r="86" fill="rgba(224,242,254,0.14)" className="world-pulse" />
        <circle cx="648" cy="118" r="46" fill="#e8f4ff" />
        <circle cx="628" cy="104" r="40" fill="#0b1030" opacity="0.92" />
        <path d="M0 540 Q240 500 480 534 T800 520 V600 H0 Z" fill="#050816" opacity="0.95" />
      </SceneSvg>
    </>
  );
}

const PETALS: [number, number, number, string][] = [
  [90, 90, 13, "#fb7185"], [210, 150, 10, "#f9a8d4"], [330, 70, 12, "#f43f5e"],
  [470, 130, 10, "#fda4af"], [590, 80, 13, "#fb7185"], [700, 160, 10, "#f9a8d4"],
  [150, 260, 9, "#fda4af"], [650, 280, 9, "#fb7185"],
];

function Rose({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#be123c" opacity="0.85" />
      <circle cx={cx} cy={cy} r={r * 0.72} fill="#e11d48" opacity="0.9" />
      <circle cx={cx} cy={cy} r={r * 0.46} fill="#fb7185" />
      <circle cx={cx} cy={cy} r={r * 0.24} fill="#fda4af" />
    </g>
  );
}

function RosesScene() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #160a1e 0%, #2b0f2e 40%, #43102e 72%, #1a2b18 100%)",
        }}
      />
      <div
        aria-hidden
        className="scene-drift absolute -left-20 top-[10%] h-80 w-80 rounded-full opacity-50 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(244,114,182,0.38), transparent 70%)" }}
      />
      <div
        aria-hidden
        className="scene-drift absolute -right-16 bottom-[16%] h-72 w-72 rounded-full opacity-45 blur-3xl"
        style={{
          background: "radial-gradient(circle, rgba(251,113,133,0.34), transparent 70%)",
          animationDelay: "-6s",
        }}
      />
      <SceneSvg>
        {/* Garden hedge + leaves along the bottom. */}
        <path d="M0 512 Q200 472 420 504 T800 492 V600 H0 Z" fill="#12240f" opacity="0.95" />
        <g fill="#1d3a17" opacity="0.9">
          <ellipse cx="120" cy="520" rx="90" ry="34" />
          <ellipse cx="400" cy="538" rx="120" ry="38" />
          <ellipse cx="680" cy="520" rx="95" ry="34" />
        </g>
        <Rose cx={96} cy={508} r={34} />
        <Rose cx={196} cy={534} r={24} />
        <Rose cx={400} cy={522} r={30} />
        <Rose cx={604} cy={536} r={24} />
        <Rose cx={704} cy={506} r={36} />
        {/* Falling petals — transform/opacity only. */}
        {PETALS.map(([x, y, r, fill], i) => (
          <ellipse
            key={i}
            cx={x}
            cy={y}
            rx={r}
            ry={r * 0.62}
            fill={fill}
            opacity="0.75"
            className="world-petal"
            style={{ animationDelay: `${-i * 1.7}s` }}
          />
        ))}
      </SceneSvg>
    </>
  );
}

const RAIN: [number, number][] = [
  [40, 30], [110, 130], [180, 60], [250, 180], [320, 40], [390, 150],
  [460, 80], [530, 190], [600, 50], [670, 140], [740, 90], [75, 300],
  [215, 330], [355, 300], [495, 340], [635, 310], [765, 330], [145, 430],
  [425, 440], [705, 430],
];

function RainScene() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #0a1626 0%, #12283f 46%, #1b3a52 76%, #0d2436 100%)",
        }}
      />
      <div
        aria-hidden
        className="scene-drift absolute left-[6%] top-[4%] h-56 w-[70%] rounded-full opacity-40 blur-3xl"
        style={{ background: "radial-gradient(ellipse, rgba(148,184,220,0.4), transparent 70%)" }}
      />
      <SceneSvg>
        <g stroke="rgba(186,220,255,0.55)" strokeWidth="2.4" strokeLinecap="round">
          {RAIN.map(([x, y], i) => (
            <line
              key={i}
              x1={x}
              y1={y}
              x2={x - 9}
              y2={y + 34}
              className="world-rain"
              style={{ animationDelay: `${-(i % 7) * 0.45}s` }}
            />
          ))}
        </g>
        {/* Puddle light at the bottom. */}
        <ellipse cx="200" cy="548" rx="150" ry="17" fill="rgba(125,211,252,0.20)" />
        <ellipse cx="580" cy="566" rx="190" ry="19" fill="rgba(147,197,253,0.16)" />
        <path d="M0 574 Q260 552 520 570 T800 562 V600 H0 Z" fill="#071524" opacity="0.92" />
      </SceneSvg>
    </>
  );
}

function MountainsScene() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #0d0a26 0%, #241547 40%, #4c2a6e 68%, #8a4a72 100%)",
        }}
      />
      <div aria-hidden className="scene-twinkle absolute inset-0 opacity-70" style={{ backgroundImage: starLayer(STARS_A) }} />
      <SceneSvg>
        <circle cx="128" cy="104" r="34" fill="#fde8f3" opacity="0.95" />
        <circle cx="128" cy="104" r="58" fill="rgba(249,168,212,0.16)" className="world-pulse" />
        {/* Far range, snow caps, near range. */}
        <path d="M0 600 L150 300 L260 430 L400 240 L540 420 L650 300 L800 470 V600 Z" fill="#31215c" opacity="0.95" />
        <g fill="#f1f5f9" opacity="0.92">
          <path d="M400 240 L438 292 L414 282 L398 300 L378 280 L362 292 Z" />
          <path d="M150 300 L180 340 L160 332 L148 346 L134 330 L120 340 Z" />
          <path d="M650 300 L678 338 L660 330 L648 344 L634 328 L622 338 Z" />
        </g>
        <path d="M0 600 L120 430 L300 540 L470 400 L640 530 L800 440 V600 Z" fill="#170f33" />
      </SceneSvg>
    </>
  );
}

function SeaScene() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #081c33 0%, #0b3350 38%, #0e5a6d 62%, #083344 100%)",
        }}
      />
      <div
        aria-hidden
        className="scene-twinkle absolute inset-0 opacity-60"
        style={{ backgroundImage: starLayer(STARS_B) }}
      />
      <SceneSvg>
        <circle cx="400" cy="330" r="92" fill="rgba(253,230,138,0.16)" className="world-pulse" />
        <circle cx="400" cy="330" r="52" fill="#fde68a" opacity="0.95" />
        {/* Sun path on the water. */}
        <g fill="rgba(253,230,138,0.35)">
          <rect x="352" y="396" width="96" height="7" rx="3.5" />
          <rect x="366" y="420" width="68" height="6" rx="3" />
          <rect x="378" y="442" width="44" height="5" rx="2.5" />
        </g>
        {/* Waves — wide paths drifting sideways, transform only. */}
        <path
          className="world-wave"
          d="M-160 448 Q-80 424 0 448 T160 448 T320 448 T480 448 T640 448 T800 448 T960 448 V600 H-160 Z"
          fill="#0a4a63"
          opacity="0.88"
        />
        <path
          className="world-wave"
          style={{ animationDelay: "-7s" }}
          d="M-160 508 Q-80 482 0 508 T160 508 T320 508 T480 508 T640 508 T800 508 T960 508 V600 H-160 Z"
          fill="#06304a"
          opacity="0.94"
        />
        <path
          className="world-wave"
          style={{ animationDelay: "-13s" }}
          d="M-160 562 Q-80 540 0 562 T160 562 T320 562 T480 562 T640 562 T800 562 T960 562 V600 H-160 Z"
          fill="#041c30"
        />
      </SceneSvg>
    </>
  );
}

function RainbowScene() {
  const arcs: [number, string][] = [
    [330, "rgba(248,113,113,0.75)"],
    [298, "rgba(251,191,36,0.75)"],
    [266, "rgba(52,211,153,0.72)"],
    [234, "rgba(56,189,248,0.72)"],
    [202, "rgba(167,139,250,0.75)"],
  ];
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #0b1026 0%, #1c2450 44%, #2e3a6e 74%, #173a3a 100%)",
        }}
      />
      <div
        aria-hidden
        className="scene-sway absolute -left-[10%] top-[4%] h-52 w-[125%] rounded-full opacity-40 blur-3xl"
        style={{
          background:
            "linear-gradient(90deg, rgba(52,211,153,0.45), rgba(56,189,248,0.38), rgba(167,139,250,0.42))",
        }}
      />
      <div aria-hidden className="scene-twinkle absolute inset-0 opacity-60" style={{ backgroundImage: starLayer(STARS_B) }} />
      <SceneSvg>
        <g fill="none" strokeWidth="26" opacity="0.85">
          {arcs.map(([r, stroke]) => (
            <path key={r} d={`M ${400 - r} 560 A ${r} ${r} 0 0 1 ${400 + r} 560`} stroke={stroke} />
          ))}
        </g>
        <path d="M0 540 Q240 504 480 534 T800 522 V600 H0 Z" fill="#0a1f22" opacity="0.95" />
      </SceneSvg>
    </>
  );
}

function DawnScene() {
  return (
    <>
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #141b3d 0%, #3b2a63 36%, #a24a78 62%, #f2a65a 86%, #fde68a 100%)",
        }}
      />
      <div
        aria-hidden
        className="scene-twinkle absolute inset-0 opacity-40"
        style={{ backgroundImage: starLayer(STARS_B) }}
      />
      <SceneSvg>
        <circle cx="400" cy="506" r="126" fill="rgba(253,230,138,0.20)" className="world-pulse" />
        <circle cx="400" cy="506" r="72" fill="#fcd34d" opacity="0.95" />
        <g stroke="rgba(20,27,61,0.85)" strokeWidth="3" fill="none" strokeLinecap="round">
          <path d="M180 170 q13 -11 26 0 q13 -11 26 0" />
          <path d="M540 130 q10 -9 20 0 q10 -9 20 0" />
        </g>
        <path d="M0 520 Q220 478 440 512 T800 500 V600 H0 Z" fill="#241543" opacity="0.94" />
        <path d="M0 562 Q280 530 540 556 T800 548 V600 H0 Z" fill="#150c2c" />
      </SceneSvg>
    </>
  );
}

const WORLD_LAYERS: Record<WorldSceneId, () => JSX.Element> = {
  sunset: SunsetScene,
  stars: StarsScene,
  roses: RosesScene,
  rain: RainScene,
  mountains: MountainsScene,
  sea: SeaScene,
  rainbow: RainbowScene,
  dawn: DawnScene,
};

function MoodScene({
  mood,
  state,
  fixed = false,
  worldEnabled = false,
  moodGlow = "calm",
  tone = "warm",
  kids = false,
  cueText,
  cueAt,
}: {
  mood: SceneMood;
  state: AvatarState;
  /** Fixed = cover the viewport (chat screen); absolute = cover the parent (call overlay). */
  fixed?: boolean;
  /** World scenes on (Settings toggle AND mood background on). Off = abstract scenes, exactly as before. */
  worldEnabled?: boolean;
  /** Resolved 9-mood sentiment state that also drives her halo. */
  moodGlow?: MoodGlowState;
  tone?: AssistantTone;
  kids?: boolean;
  /** Latest conversation text for scene cues (words only). */
  cueText?: string;
  cueAt?: number;
}) {
  const [rotation, setRotation] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [hour, setHour] = useState(() => new Date().getHours());

  // Calm-world rotation + cue expiry + hour rollover. Pauses while
  // the tab is hidden; reduced-motion users get no auto-rotation
  // at all (their scene changes only with mood/cue, instantly).
  useEffect(() => {
    if (!worldEnabled) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      setRotation((r) => r + 1);
      setNow(Date.now());
      setHour(new Date().getHours());
    }, WORLD_SCENE_ROTATE_MS);
    return () => clearInterval(timer);
  }, [worldEnabled]);

  // PERF round 2: no setNow effect on cueText — that forced an
  // extra render of both scene trees per caption chunk. A fresh
  // cue counts as fresh against its own timestamp instead.
  const selected = selectWorldScene({
    mood: moodGlow,
    tone,
    hour,
    cueText,
    cueAt,
    now: Math.max(now, cueAt ?? 0),
    rotationIndex: rotation,
    kids,
  });

  // Crossfade: keep the previous scene mounted only while it fades.
  const [shown, setShown] = useState<WorldSceneId>(selected);
  const [leaving, setLeaving] = useState<WorldSceneId | null>(null);
  const shownRef = useRef(shown);
  useEffect(() => {
    if (selected === shownRef.current) return;
    setLeaving(shownRef.current);
    shownRef.current = selected;
    setShown(selected);
    const timer = setTimeout(() => setLeaving(null), WORLD_SCENE_CROSSFADE_MS + 150);
    return () => clearTimeout(timer);
  }, [selected]);

  const containerClass = `scene pointer-events-none overflow-hidden ${
    fixed ? "fixed inset-0 z-0" : "absolute inset-0"
  }`;
  const containerStyle = { "--scene-speed": SPEED[state] } as CSSProperties;

  if (!worldEnabled) {
    // Previous abstract mood scenes — unchanged behaviour.
    return (
      <div aria-hidden data-state={state} className={containerClass} style={containerStyle}>
        {MOODS.map((m) => {
          const Layer = LAYERS[m];
          return (
            <div
              key={m}
              className={`absolute inset-0 transition-opacity duration-[2000ms] ${
                m === mood ? "opacity-100" : "opacity-0"
              }`}
            >
              <Layer />
            </div>
          );
        })}
      </div>
    );
  }

  const ShownLayer = WORLD_LAYERS[shown];
  const LeavingLayer = leaving ? WORLD_LAYERS[leaving] : null;
  return (
    <div
      aria-hidden
      data-state={state}
      data-world-scene={shown}
      className={containerClass}
      style={containerStyle}
    >
      {LeavingLayer && (
        <div key={`leaving-${leaving}`} className="world-layer-out absolute inset-0" style={{ opacity: 0 }}>
          <LeavingLayer />
        </div>
      )}
      <div key={`shown-${shown}`} className="world-layer-in absolute inset-0" style={{ opacity: 1 }}>
        <ShownLayer />
      </div>
      {/* Readability veil — stronger behind chat text, lighter on
          the call screen where the world is the showcase. */}
      <div
        className="absolute inset-0"
        style={{
          background: fixed
            ? "linear-gradient(180deg, rgba(0,0,0,0.26) 0%, rgba(0,0,0,0.38) 100%)"
            : "linear-gradient(180deg, rgba(0,0,0,0.16) 0%, rgba(0,0,0,0.30) 100%)",
        }}
      />
    </div>
  );
}

// PERF round 2: memoised — parent caption/timer renders must not
// re-render the scene SVG trees when scene props are unchanged.
export default memo(MoodScene);
