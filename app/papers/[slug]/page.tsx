import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ContentDetail } from "@/components/blog/content-detail";
import { getAdjacentItems, getCollection, getContentItem } from "@/lib/content";
import { createContentMetadata } from "@/lib/seo";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return getCollection("papers").map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const item = getContentItem("papers", slug);
  if (!item) return {};
  return createContentMetadata(item);
}

export default async function PaperDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const item = getContentItem("papers", slug);
  if (!item) notFound();
  const adjacent = getAdjacentItems("papers", slug);
  return <ContentDetail item={item} previous={adjacent.previous} next={adjacent.next} />;
}
