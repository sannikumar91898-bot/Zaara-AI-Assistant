"use client";

import type { CSSProperties } from "react";
import type { AvatarState } from "@/lib/types";
import type { SceneMood } from "@/lib/mood";

/**
 * Zaara's mood scenes — real backgrounds, CSS only (no images, no
 * external assets, nothing to download). The scene fills the whole
 * screen, including the empty side space on wide screens where the
 * chat column is only max-w-3xl — so the page feels alive, not black.
 *
 * Mood follows Zaara, never the user: warm = soft golden sunset glow,
 * playful = lively violet/pink aurora, calm = a peaceful starry
 * universe with a soft moon glow, angry = stormy embers. The active
 * scene crossfades over ~2s; the motion tempo follows her call state
 * (idle = slow breath, listening = gentle, thinking = drift, speaking
 * = warm rhythmic pulse) via --scene-speed (see globals.css).
 * There is NO toggle or setting for this — it changes by itself.
 */

const MOODS: SceneMood[] = ["warm", "playful", "calm", "angry"];

const SPEED: Record<AvatarState, number> = {
  idle: 1.5,
  listening: 1,
  thinking: 1.2,
  speaking: 0.65,
};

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

export default function MoodScene({
  mood,
  state,
  fixed = false,
}: {
  mood: SceneMood;
  state: AvatarState;
  /** Fixed = cover the viewport (chat screen); absolute = cover the parent (call overlay). */
  fixed?: boolean;
}) {
  return (
    <div
      aria-hidden
      data-state={state}
      className={`scene pointer-events-none overflow-hidden ${fixed ? "fixed inset-0 z-0" : "absolute inset-0"}`}
      style={{ "--scene-speed": SPEED[state] } as CSSProperties}
    >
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
