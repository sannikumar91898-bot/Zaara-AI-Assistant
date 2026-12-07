import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";

/** Allow all crawling; the sitemap URL comes from the same
 *  NEXT_PUBLIC_SITE_URL env value as the rest of the site's SEO,
 *  so no fake domain is ever hardcoded here. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
