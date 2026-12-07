import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";

/** Only pages that really exist in V1 are listed — nothing invented.
 *  The base URL comes from NEXT_PUBLIC_SITE_URL (localhost until the
 *  site is deployed and the variable is set on the host). */
const PAGES: Array<{
  path: string;
  changeFrequency: "daily" | "weekly" | "monthly";
  priority: number;
}> = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/chat", changeFrequency: "daily", priority: 0.9 },
  { path: "/about", changeFrequency: "monthly", priority: 0.7 },
  { path: "/help", changeFrequency: "monthly", priority: 0.7 },
  { path: "/login", changeFrequency: "monthly", priority: 0.5 },
  { path: "/profile", changeFrequency: "monthly", priority: 0.5 },
  { path: "/settings", changeFrequency: "monthly", priority: 0.5 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return PAGES.map(({ path, changeFrequency, priority }) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));
}
