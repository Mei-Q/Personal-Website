import type { MetadataRoute } from "next";
import { siteConfig } from "@/site.config";
import { withBasePath } from "@/lib/utils";

// An explicit route preserves the basePath-aware manifest link from lib/seo.
export const dynamic = "force-static";

export function GET() {
  const manifest: MetadataRoute.Manifest = {
    name: siteConfig.name,
    short_name: siteConfig.shortName,
    description: siteConfig.description,
    start_url: withBasePath("/"),
    display: "standalone",
    background_color: "#f7f8f6",
    theme_color: "#0f766e",
    icons: [
      {
        src: withBasePath("/icon.svg"),
        sizes: "64x64",
        type: "image/svg+xml"
      }
    ]
  };
  return Response.json(manifest, {
    headers: { "Content-Type": "application/manifest+json" }
  });
}
