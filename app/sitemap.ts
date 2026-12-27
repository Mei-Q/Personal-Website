import type { MetadataRoute } from "next";
import { getAllStaticPaths } from "@/lib/content";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return getAllStaticPaths();
}
