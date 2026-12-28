import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { getAllContent } from "@/lib/content";
import { getReaderFiles } from "@/lib/reader";
import { getCollectionHref } from "@/lib/utils";
import { createMetadata } from "@/lib/seo";
import { Resources } from "./resources-client";

export const metadata = createMetadata({
  title: "资料中心",
  description: "按格式、分类和年份检索、阅读及下载资料。",
  path: "/resources"
});

export default function ResourcesPage() {
  const seen = new Set<string>();
  const items = getAllContent().flatMap((item) =>
    getReaderFiles(item)
      .filter((f) => {
        if (!f.key.startsWith("/files/") || seen.has(f.key)) return false;
        seen.add(f.key);
        return true;
      })
      .map((file) => ({
        file,
        title: item.title,
        path: getCollectionHref(item.collection, item.slug),
        date: item.updated || item.date || "",
        categories: item.categories,
        tags: item.tags
      }))
  );
  return (
    <Container className="py-10">
      <SectionHeading
        as="h1"
        eyebrow="Library"
        title="资料中心"
        description="在线阅读、继续上次进度，或下载原文件。"
      />
      <Resources items={items} />
    </Container>
  );
}
