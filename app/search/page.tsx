import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { SearchClient } from "@/app/search/search-client";
import { getSearchIndex } from "@/lib/content";
import { createMetadata } from "@/lib/seo";

export const metadata: Metadata = createMetadata({
  title: "搜索",
  description: "使用本地静态索引搜索标题、摘要、标签和正文。",
  path: "/search"
});

export default function SearchPage() {
  const items = getSearchIndex();

  return (
    <Container className="py-10">
      <SectionHeading
        as="h1"
        eyebrow="Search"
        title="全站搜索"
        description="搜索文章、章节和文档正文，点击匹配结果可直达相应章节或 PDF 页面。"
      />
      <SearchClient items={items} />
    </Container>
  );
}
