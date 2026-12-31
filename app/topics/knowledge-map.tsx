"use client";
import { useState } from "react";
import { FastLink } from "@/components/reader/fast-link";
type Node = {
  title: string;
  href: string;
  tags: string[];
  series?: string;
  groups: string[];
};
export function KnowledgeMap({ items }: { items: Node[] }) {
  const [focus, set] = useState(
    items.findIndex((i) => i.href === "/posts/dem-normalization")
  );
  const center = items[focus] || items[0];
  if (!center) return null;
  const related = items
    .map((i, index) => {
      const common = i.tags.filter((t) => center.tags.includes(t));
      const same = i.series && i.series === center.series;
      const topic = i.groups.filter((g) => center.groups.includes(g));
      return {
        ...i,
        index,
        weight: (same ? 10 : 0) + common.length * 2 + topic.length,
        why: [
          ...(same ? ["同系列"] : []),
          ...(common.length ? common : topic)
        ].join(" · ")
      };
    })
    .filter((i) => i.weight && i.href !== center.href)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 6);
  return (
    <section id="map" className="lab lab-card mb-6 scroll-mt-24">
      <div className="row justify-between">
        <h2>知识图谱</h2>
        <select
          aria-label="图谱中心"
          className="min-w-0 sm:w-80"
          value={center.href}
          onChange={(e) =>
            set(items.findIndex((i) => i.href === e.target.value))
          }
        >
          {items.map((i) => (
            <option key={i.href} value={i.href}>
              {i.title}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-4 grid items-center gap-4 md:grid-cols-[.85fr_1fr]">
        <div>
          <svg
            viewBox="0 0 350 212"
            className="mx-auto max-h-64 w-full"
            role="group"
            aria-label="文章关联网络"
          >
            {related.map((i, n) => {
              const a = (Math.PI * 2 * n) / related.length;
              const x = 175 + 122 * Math.cos(a),
                y = 106 + 83 * Math.sin(a);
              return (
                <g
                  key={i.href}
                  onClick={() => set(i.index)}
                  role="button"
                  aria-label={"以" + i.title + "为中心"}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      set(i.index);
                    }
                  }}
                  className="cursor-pointer"
                >
                  <title>{i.title}</title>
                  <path
                    d={`M175 106L${x} ${y}`}
                    stroke="currentColor"
                    opacity=".22"
                    strokeWidth={Math.min(3, 1 + i.weight / 4)}
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r={17}
                    fill="rgb(var(--muted))"
                    stroke="rgb(var(--accent))"
                  />
                  <text
                    x={x}
                    y={y + 4}
                    textAnchor="middle"
                    fontSize="12"
                    fill="currentColor"
                  >
                    {n + 1}
                  </text>
                </g>
              );
            })}
            <circle cx="175" cy="106" r="41" fill="#0f766e" />
            <text
              x="175"
              y="110"
              fontSize="12"
              fill="white"
              textAnchor="middle"
            >
              {center.tags[0]?.slice(0, 6) || "中心文章"}
            </text>
          </svg>
          <FastLink
            className="block text-center font-semibold"
            href={center.href}
          >
            {center.title} ↗
          </FastLink>
        </div>
        <div>
          <small>
            点击节点切换中心，选择标题阅读。按系列、标签和专题关联。
          </small>
          {!related.length && <p>暂无相关内容</p>}
          {related.map((i, n) => (
            <FastLink
              key={i.href}
              className="my-2 block border-t border-[rgb(var(--border))] pt-2 text-sm"
              href={i.href}
            >
              {n + 1}　{i.title}
              <small className="block pl-6">{i.why}</small>
            </FastLink>
          ))}
        </div>
      </div>
    </section>
  );
}
