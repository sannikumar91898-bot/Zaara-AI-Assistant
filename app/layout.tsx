import type { Metadata, Viewport } from "next";
import LanguageProvider from "@/components/LanguageProvider";
import ThemeProvider from "@/components/ThemeProvider";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ServiceWorkerRegistrar } from "@/components/PwaInstall";
import { APP_NAME, APP_TAGLINE, SITE_URL } from "@/lib/config";
import "./globals.css";

const TITLE = `${APP_NAME} — ${APP_TAGLINE}`;
const DESCRIPTION =
  "Zaara is a smart personal AI assistant with a face and a voice. Chat, research, and talk — in Hindi or English. Free in V1.";

export const viewport: Viewport = {
  // One theme colour per colour mode, so the browser chrome matches
  // the app instead of staying cream in dark mode.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdf9f3" },
    { media: "(prefers-color-scheme: dark)", color: "#17131f" },
  ],
  width: "device-width",
  initialScale: 1,
  // Fill the whole screen (notch / home indicator included); the
  // chat input bar pads itself with env(safe-area-inset-bottom).
  viewportFit: "cover",
  // The mobile keyboard resizes the layout instead of covering it,
  // so the chat input stays visible while typing.
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: `%s | ${APP_NAME}`,
  },
  description: DESCRIPTION,
  keywords: [
    "Zaara",
    "AI assistant",
    "personal AI assistant",
    "Hindi AI assistant",
    "chat with AI",
    "voice assistant",
  ],
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Zaara" },
  icons: { icon: "/icons/192", apple: "/icons/180" },
  alternates: {
    canonical: SITE_URL,
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: TITLE,
    description:
      "Chat, research, and talk with Zaara — a calm, helpful AI companion in Hindi or English.",
    url: SITE_URL,
    siteName: APP_NAME,
    type: "website",
    locale: "hi_IN",
    alternateLocale: "en_IN",
    images: [
      {
        url: "/avatar/zaara-face.webp",
        alt: "Zaara — your smart personal AI assistant",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description:
      "Chat, research, and talk with Zaara — a calm, helpful AI companion in Hindi or English.",
    images: ["/avatar/zaara-face.webp"],
  },
};

/** Honest structured data: name, description and languages only — no
 *  ratings, reviews, prices or claims Zaara cannot stand behind. */
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: APP_NAME,
  description: DESCRIPTION,
  url: SITE_URL,
  inLanguage: ["hi", "en"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // 2026-12-11 — English-only UI rule: the app chrome is English, so the
  // document language is English too. Zaara's replies still follow the
  // user's spoken language; that is content, not document lang.
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {/* Colour mode + mood background before first paint — no light
            flash in dark mode, and the time-of-day / tone tint is there
            from the first frame. Mirrors lib/mood-bg.ts (same hour
            bands, same tone → tint map) so server and client agree. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=JSON.parse(localStorage.getItem("zaara.profile.v1")||"{}");var m=p.theme||"system";var d=m==="dark"||(m==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";var h=new Date().getHours();document.documentElement.dataset.time=h>=5&&h<11?"morning":h>=11&&h<17?"afternoon":h>=17&&h<21?"evening":"night";document.documentElement.dataset.mood=p.tone==="calm"?"blue":p.tone==="playful"?"violet":"pink";document.documentElement.dataset.moodBg=p.moodBackground===false?"off":"on";}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <LanguageProvider>
            <Header />
            <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
            <Footer />
          <ServiceWorkerRegistrar />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
