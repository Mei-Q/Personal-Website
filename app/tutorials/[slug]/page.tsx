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
  return getCollection("tutorials").map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const item = getContentItem("tutorials", slug);
  if (!item) return {};
  return createContentMetadata(item);
}

export default async function TutorialDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const item = getContentItem("tutorials", slug);
  if (!item) notFound();
  const adjacent = getAdjacentItems("tutorials", slug);
  return <ContentDetail item={item} previous={adjacent.previous} next={adjacent.next} />;
}
