import type { MetadataRoute } from "next";
import { PWA_BACKGROUND_COLOR, PWA_DESCRIPTION, PWA_NAME, PWA_SHORT_NAME, PWA_START_URL, PWA_THEME_COLOR } from "@/lib/pwa";

/** Phase 8 — installable PWA manifest. Icons are generated from the
 *  existing Zaara avatar by app/icons/[size]/route.tsx. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${PWA_NAME} — ${PWA_DESCRIPTION}`,
    short_name: PWA_SHORT_NAME,
    description: PWA_DESCRIPTION,
    start_url: PWA_START_URL,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: PWA_BACKGROUND_COLOR,
    theme_color: PWA_THEME_COLOR,
    lang: "en",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
