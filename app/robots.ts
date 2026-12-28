import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/utils";
import { siteConfig } from "@/site.config";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/"
    },
    sitemap: absoluteUrl(siteConfig.url, "/sitemap.xml")
  };
}
