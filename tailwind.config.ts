import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        zaara: {
          50: "#f6f3fb",
          100: "#ede7f7",
          200: "#ddd0f0",
          300: "#c3aee4",
          400: "#a587d3",
          500: "#8b63c2",
          600: "#7448a6",
          700: "#5f3a87",
          800: "#4c2f6c",
          900: "#3d2757",
          950: "#261639",
        },
        blush: {
          100: "#fdeef2",
          200: "#fadce4",
          300: "#f6b9c9",
          400: "#ef8fab",
          500: "#e56a8e",
        },
        cream: "#fdf9f3",
        ink: "#221a2e",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        soft: "0 8px 30px rgba(61, 39, 87, 0.10)",
        lift: "0 16px 40px rgba(61, 39, 87, 0.16)",
      },
      animation: {
        "avatar-bob": "avatar-bob 2.4s ease-in-out infinite",
        "avatar-breathe": "avatar-breathe 5.5s ease-in-out infinite",
        // Talking motion — a gentle head-tilt sway while she speaks
        // softly (tone sync, SANNI 2026-12-12): slow and calm, matching
        // her naram, dheema lehja. The old 0.35s puppet bounce fought
        // the soft voice; 1.7s alternate sways like a person talking.
        "avatar-talk": "avatar-talk 1.7s ease-in-out infinite alternate",
        // Speaking = talk bounce + teal glow TOGETHER. They must be one
        // `animation` value: two animate-* classes on one element do NOT
        // compose — the later one in the stylesheet silently drops the
        // other, which is why the bounce never showed while the glow did.
        "avatar-speaking":
          "avatar-talk 1.7s ease-in-out infinite alternate, avatar-glow 2.8s ease-in-out infinite",
        // Blinking eyelids + lip-sync mouth overlays (free, CSS only).
        "avatar-blink": "avatar-blink 4.5s infinite",
        "avatar-lipsync": "avatar-lipsync 0.34s ease-in-out infinite alternate",
        "avatar-glow": "avatar-glow 2.8s ease-in-out infinite",
        "avatar-listen": "avatar-listen 2.4s ease-in-out infinite",
        // Orb glow around the face (NOVA-style pulse): slow breath while
        // listening, faster and brighter while she speaks.
        "orb-breathe": "orb-breathe 3.5s ease-in-out infinite",
        "orb-pulse": "orb-pulse 2.2s ease-in-out infinite",
        // Ambient call background — Zaara's mood, fully automatic. Slow,
        // soft motion only: idle breathes calmly, listening pulses
        // gently, thinking drifts slowly, speaking pulses warmly in
        // rhythm. Never fast, never flashing.
        "ambient-idle": "ambient-breathe 6s ease-in-out infinite",
        "ambient-listen": "ambient-pulse 2.4s ease-in-out infinite",
        "ambient-think": "ambient-drift 5s ease-in-out infinite",
        "ambient-speak": "ambient-pulse 2.4s ease-in-out infinite",
        "fade-up": "fade-up 0.45s ease-out both",
        "pulse-ring": "pulse-ring 1.8s ease-out infinite",
        // Mic listening wave — two expanding rings behind the mic button
        // while she listens (UI Batch 3). CSS only; the button logic
        // (Web Speech / error handling) is untouched.
        "mic-wave": "mic-wave 1.6s ease-out infinite",
      },
      keyframes: {
        "avatar-bob": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        // Talking sway — gentle head tilt (-1.1deg -> 1.1deg) with a
        // small rise, at the same calm pace as her soft voice. Face
        // itself never changes; only the whole circle sways.
        "avatar-talk": {
          "0%": { transform: "translateY(0) scale(1) rotate(-1.1deg)" },
          "100%": { transform: "translateY(-4px) scale(1.015) rotate(1.1deg)" },
        },
        // Eyelid blink — lids shut for a beat every 4.5s, then open.
        "avatar-blink": {
          "0%, 94%, 100%": { transform: "scaleY(0)" },
          "97%": { transform: "scaleY(1)" },
        },
        // Lip-sync mouth — opens and closes fast while she speaks.
        "avatar-lipsync": {
          "0%": { transform: "scaleY(0.1) scaleX(0.9)" },
          "100%": { transform: "scaleY(1.2) scaleX(1.05)" },
        },
        // Slow breathing bob for the idle state — 6px over 5.5s, calm
        // and alive, matching her unhurried tone.
        "avatar-breathe": {
          "0%, 100%": { transform: "translateY(0) scale(1)" },
          "50%": { transform: "translateY(-6px) scale(1.02)" },
        },
        // Teal/blue glow while she speaks — like a face lighting up.
        // Box-shadow, so it can never hide behind the photo.
        "avatar-glow": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(45, 212, 191, 0.5), 0 0 28px 2px rgba(45, 212, 191, 0.3)" },
          "50%": { boxShadow: "0 0 0 12px rgba(45, 212, 191, 0), 0 0 44px 10px rgba(45, 212, 191, 0.55)" },
        },
        "avatar-listen": {
          "0%, 100%": { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(45, 212, 191, 0.45)" },
          "50%": { transform: "scale(1.04)", boxShadow: "0 0 0 12px rgba(45, 212, 191, 0)" },
        },
        "orb-breathe": {
          "0%, 100%": { opacity: "0.65", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.1)" },
        },
        "orb-pulse": {
          "0%, 100%": { opacity: "0.85", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.18)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-ring": {
          "0%": { boxShadow: "0 0 0 0 rgba(229, 106, 142, 0.45)" },
          "100%": { boxShadow: "0 0 0 14px rgba(229, 106, 142, 0)" },
        },
        // Mic listening wave — a ring grows out from the mic button and
        // fades, so it feels alive while listening. Two spans with a
        // staggered delay (see MicButton) make it a continuous wave.
        "mic-wave": {
          "0%": { transform: "scale(0.9)", opacity: "0.7" },
          "100%": { transform: "scale(2)", opacity: "0" },
        },
        // Ambient call background — slow, soft, low-opacity motion.
        "ambient-breathe": {
          "0%, 100%": { opacity: "0.55", transform: "scale(1)" },
          "50%": { opacity: "0.85", transform: "scale(1.06)" },
        },
        "ambient-pulse": {
          "0%, 100%": { opacity: "0.6", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.12)" },
        },
        "ambient-drift": {
          "0%, 100%": { opacity: "0.5", transform: "translate(0, 0) scale(1)" },
          "50%": { opacity: "0.8", transform: "translate(14px, -12px) scale(1.05)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
