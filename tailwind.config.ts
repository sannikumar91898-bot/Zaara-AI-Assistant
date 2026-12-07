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
        "avatar-breathe": "avatar-breathe 4.5s ease-in-out infinite",
        "avatar-glow": "avatar-glow 1.8s ease-in-out infinite",
        "avatar-listen": "avatar-listen 1.6s ease-in-out infinite",
        // Orb glow around the face (NOVA-style pulse): slow breath while
        // listening, faster and brighter while she speaks.
        "orb-breathe": "orb-breathe 3.5s ease-in-out infinite",
        "orb-pulse": "orb-pulse 1.4s ease-in-out infinite",
        "fade-up": "fade-up 0.45s ease-out both",
        "pulse-ring": "pulse-ring 1.8s ease-out infinite",
      },
      keyframes: {
        "avatar-bob": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-4px)" },
        },
        // Slow breathing bob for the idle state — she is alive, not a photo.
        "avatar-breathe": {
          "0%, 100%": { transform: "translateY(0) scale(1)" },
          "50%": { transform: "translateY(-3px) scale(1.012)" },
        },
        // Warm pink glow while she speaks — like a face lighting up.
        "avatar-glow": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(239, 143, 171, 0.45), 0 0 24px 0 rgba(239, 143, 171, 0.25)" },
          "50%": { boxShadow: "0 0 0 10px rgba(239, 143, 171, 0), 0 0 34px 4px rgba(239, 143, 171, 0.38)" },
        },
        "avatar-listen": {
          "0%, 100%": { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(139, 99, 194, 0.35)" },
          "50%": { transform: "scale(1.02)", boxShadow: "0 0 0 10px rgba(139, 99, 194, 0)" },
        },
        "orb-breathe": {
          "0%, 100%": { opacity: "0.35", transform: "scale(1)" },
          "50%": { opacity: "0.7", transform: "scale(1.06)" },
        },
        "orb-pulse": {
          "0%, 100%": { opacity: "0.55", transform: "scale(1)" },
          "50%": { opacity: "1", transform: "scale(1.12)" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-ring": {
          "0%": { boxShadow: "0 0 0 0 rgba(229, 106, 142, 0.45)" },
          "100%": { boxShadow: "0 0 0 14px rgba(229, 106, 142, 0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
