import { Container } from "@/components/layout/container";
import { ResearchBanner } from "@/components/blog/research-banner";
import { FastLink } from "@/components/reader/fast-link";
import { createMetadata } from "@/lib/seo";
import { getAllContent } from "@/lib/content";
import { getCollectionHref } from "@/lib/utils";
export const metadata = createMetadata({
  title: "走滑断层离散元模拟",
  path: "/research",
  description: "本科毕业设计中的归一化推导、YADE 模型代码与交互示意。"
});
export default function Research() {
  const items = getAllContent()
    .filter((i) => i.tags.includes("本科毕业设计"))
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  return (
    <Container className="py-6">
      <ResearchBanner detail />
      <div className="lab grid gap-7 lg:grid-cols-[1.7fr_1fr]">
        <div className="stack">
          <h2>研究记录</h2>
          {items.map((i, n) => (
            <FastLink
              key={i.slug}
              href={getCollectionHref(i.collection, i.slug)}
              className="lab-card"
            >
              <small>
                0{n + 1}　/　{i.date}
              </small>
              <h3 className="my-2 font-semibold">{i.title} ↗</h3>
              <p className="text-sm leading-7">{i.description}</p>
            </FastLink>
          ))}
          <div className="lab-card">
            <h3 className="font-semibold">复现时如何控制变量？</h3>
            <p className="mt-2 text-sm leading-7">
              先保存初始颗粒样本，再缩放同一组颗粒的位置和半径。重新随机生成颗粒会改变接触网络，使缩放前后的结果难以直接比较。
            </p>
          </div>
        </div>
        <div>
          <h2 className="mb-4">配套工具与教程</h2>
          <div className="lab-card grid gap-5">
            {[
              ["DEM 缩放计算器", "/tools#dem"],
              ["三维走滑示意", "/models#fault"],
              ["SSH 远程连接", "/tutorials/linux-ssh"],
              ["Abaqus 并行配置", "/tutorials/abaqus-ms-mpi"],
              ["浏览知识图谱", "/topics#map"]
            ].map(([n, p]) => (
              <FastLink href={p} key={p}>
                {n} ↗
              </FastLink>
            ))}
            <small>三维示意仅用于说明错动方向。软件教程可独立阅读。</small>
          </div>
        </div>
      </div>
    </Container>
  );
}
