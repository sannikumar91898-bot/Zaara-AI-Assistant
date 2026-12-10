import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Zaara — Capacitor config (live-URL method).
 *
 * The app loads the deployed site (https://zaara-your-smart-personal-ai-assist.vercel.app/chat)
 * inside a native WebView instead of bundling a static export — /api/chat
 * and the other server routes only work on the live server, so a static
 * export would break chat. The native shell adds haptics, status bar,
 * splash screen and (later) the microphone permission flow; the web app
 * itself stays unchanged.
 *
 * SANNI runs `npx cap add android` on his own computer (see
 * CAPACITOR_SETUP.md) — no android/ folder is committed from here.
 */
const config: CapacitorConfig = {
  appId: "in.gitatalk.zaara",
  appName: "Zaara",
  webDir: "out",
  backgroundColor: "#17131f",
  server: {
    url: "https://zaara-your-smart-personal-ai-assist.vercel.app/chat",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: "#17131f",
      showSpinner: false,
    },
    StatusBar: {
      style: "dark",
      backgroundColor: "#17131f",
    },
  },
};

export default config;
