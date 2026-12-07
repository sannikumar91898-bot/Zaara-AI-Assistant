import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        zaara: {
          bg: "#fff7fb",
          pink: "#ec4899",
          soft: "#f9a8d4",
          dark: "#1f2937",
        },
      },
    },
  },
  plugins: [],
};

export default config;