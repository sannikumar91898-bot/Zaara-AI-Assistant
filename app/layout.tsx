import type { Metadata, Viewport } from "next";
import LanguageProvider from "@/components/LanguageProvider";
import ThemeProvider from "@/components/ThemeProvider";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { APP_NAME, APP_TAGLINE, SITE_URL } from "@/lib/config";
import "./globals.css";

const TITLE = `${APP_NAME} — ${APP_TAGLINE}`;
const DESCRIPTION =
  "Zaara is a smart personal AI assistant with a face and a voice. Chat, research, and talk — in Hindi or English. Free in V1.";

export const viewport: Viewport = {
  themeColor: "#fdf9f3",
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
  return (
    <html lang="hi">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {/* Colour mode before first paint — no light flash in dark mode. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=JSON.parse(localStorage.getItem("zaara.profile.v1")||"{}");var m=p.theme||"system";var d=m==="dark"||(m==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}})();`,
          }}
        />
      </head>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <LanguageProvider>
            <Header />
            <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
            <Footer />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
