import { KnowledgeMap } from "./knowledge-map";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { createMetadata } from "@/lib/seo";
import { getAllContent } from "@/lib/content";
import { FastLink } from "@/components/reader/fast-link";
import { getCollectionHref, collectionLabel } from "@/lib/utils";
export const metadata = createMetadata({
  title: "专题学习",
  path: "/topics",
  description: "按研究主题浏览课程、资料和成果。"
});
export default function Page() {
  const items = getAllContent();
  const groups = [
    ["地质与三维建模", /地质|3DMine|矿体|断层|离散元|YADE|岩石力学/i],
    ["地图制图与遥感", /遥感|GMT|MapGis|地图/i],
    [
      "科研实践与编程",
      /实验环境|科研|研究|实验记录|MDX|复现|网站|Linux|SSH|Abaqus|MPI|Python|并行计算/i
    ],
    ["论文与知识管理", /论文|RAG|知识|Transformer/i]
  ] as const;
  return (
    <Container className="py-10">
      <SectionHeading
        as="h1"
        title="专题学习"
        description="按方向查找教程、项目和阅读笔记。系列课程会在文章中记录学习进度。"
      />
      <KnowledgeMap
        items={items.map((i) => ({
          title: i.title,
          href: getCollectionHref(i.collection, i.slug),
          tags: i.tags,
          series: i.series,
          groups: groups
            .filter(([, re]) =>
              re.test([i.title, ...i.tags, ...i.categories].join(" "))
            )
            .map(([name]) => name)
        }))}
      />
      <div className="lab grid gap-5 md:grid-cols-2">
        {groups.map(([name, re], i) => (
          <section className="lab-card" key={name}>
            <small>专题 0{i + 1}</small>
            <h2 className="mb-4">{name}</h2>
            {items
              .filter((item) =>
                re.test(
                  [item.title, ...item.tags, ...item.categories].join(" ")
                )
              )
              .sort((a, b) => (a.order || 0) - (b.order || 0))
              .map((item) => (
                <FastLink
                  className="block border-t border-[rgb(var(--border))] py-3"
                  key={item.collection + item.slug}
                  href={getCollectionHref(item.collection, item.slug)}
                >
                  <small className="mr-3">
                    {collectionLabel(item.collection)}
                  </small>
                  {item.title}
                </FastLink>
              ))}
            {i < 2 && (
              <FastLink
                className="text-lab-teal"
                href={i ? "/tools" : "/models"}
              >
                {i ? "打开科研工具箱" : "探索三维地层"} ↗
              </FastLink>
            )}
          </section>
        ))}
      </div>
    </Container>
  );
}
