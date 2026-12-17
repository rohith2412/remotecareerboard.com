import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // /internal/ holds the firewall's bot trap (src/lib/firewall): only crawlers that ignore this line open it.
        disallow: ["/admin", "/login", "/signup", "/saved", "/api/", "/internal/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
