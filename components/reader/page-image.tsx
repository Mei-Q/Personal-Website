"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { Layer, ReaderFile } from "@/lib/types";
import { sample } from "@/components/study/timing";
import { asset } from "./storage";

type Props = {
  file: ReaderFile;
  page: number;
  angle: number;
  zoom: number;
  layer?: Layer;
  overlay?: React.ReactNode;
  current: boolean;
  query: string;
  go: (n: number) => void;
  fit: boolean;
  thumb?: boolean;
};

// Keep the page box in the layout so large documents can scroll or jump
// without decoding images and allocating text layers for offscreen pages.
export const PageImage = memo(function PageImage({
  file,
  page,
  angle,
  zoom,
  layer: provided,
  overlay,
  current,
  query,
  go,
  fit,
  thumb
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);
  const [w, h] = file.preview?.pages?.[page - 1] ?? [1, 1];
  const flip = angle % 180 !== 0;
  const ratio = flip ? h / w : w / h;
  const active = near || current || thumb;
  useEffect(() => {
    if (thumb || !ref.current) return;
    const connection = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    const slow =
      connection?.saveData || connection?.effectiveType?.includes("2g");
    const observer = new IntersectionObserver(
      ([e]) => setNear(e.isIntersecting),
      { rootMargin: slow ? "60px" : "420px 0px 900px" }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [thumb]);
  const [local, setLocal] = useState<Layer>();
  useEffect(() => {
    if (!active || provided || local || thumb) return;
    const ctrl = new AbortController();
    fetch(asset(file, "layer-" + page + ".json"), {
      signal: ctrl.signal,
      priority: "low"
    })
      .then((res) => (res.ok ? res.json() : undefined))
      .then(setLocal)
      .catch(() => {});
    return () => ctrl.abort();
  }, [active, provided, local, file, page, thumb]);
  const layer = provided ?? local;
  const first = page === 1 && zoom <= 100 && !thumb;
  const url = asset(
    file,
    thumb ? "t" + page + ".webp" : first ? "first.webp" : page + ".webp"
  );
  const match = query.trim().toLowerCase();
  const joined =
    layer?.runs
      .map((r) => r[0])
      .join("")
      .toLowerCase() ?? "";
  const marks = new Set<number>();
  if (match) {
    for (
      let i = joined.indexOf(match);
      i >= 0;
      i = joined.indexOf(match, i + match.length)
    ) {
      for (let j = i; j < i + match.length; j++) marks.add(j);
    }
  }
  const offsets: number[] = [];
  if (match && marks.size) {
    let start = 0;
    layer?.runs.forEach(([str], i) => {
      offsets[i] = Array.from({ length: str.length }, (_, k) => start + k).some(
        (k) => marks.has(k)
      )
        ? 1
        : 0;
      start += str.length;
    });
  }
  return (
    <div
      ref={ref}
      data-sheet={thumb ? undefined : page}
      className="reader-sheet"
      style={{
        aspectRatio: ratio,
        width: fit ? "min(100%, " + ratio * 100 + "cqh)" : "100%"
      }}
    >
      {active && (
        <div
          className="reader-paper"
          style={{
            width: (flip ? w / h : 1) * 100 + "%",
            height: (flip ? h / w : 1) * 100 + "%",
            ...{ "--paper-angle": angle + "deg" },
            transform: "translate(-50%,-50%) rotate(" + angle + "deg)"
          }}
        >
          <picture>
            {!thumb && zoom <= 100 && (
              <source
                media="(max-width: 600px)"
                srcSet={asset(file, "mobile-" + page + ".webp")}
              />
            )}
            {/* Native src is an already compressed build artifact, also used offline. */}
            <img
              src={url}
              alt={thumb ? "" : "PDF 第 " + page + " 页"}
              loading={thumb ? "lazy" : "eager"}
              fetchPriority={current && !thumb ? "high" : "auto"}
              onError={() => setFailed(true)}
              onLoad={(e) => {
                setFailed(false);
                if (
                  first &&
                  !location.search &&
                  e.currentTarget.closest(".reader-session") &&
                  !e.currentTarget.closest("dialog")
                ) {
                  const entry = performance.getEntriesByName(
                    e.currentTarget.currentSrc
                  )[0] as PerformanceResourceTiming | undefined;
                  if (entry && entry.startTime < 1500)
                    sample(Math.round(entry.responseEnd));
                }
              }}
              draggable={false}
            />
          </picture>
          {layer && !thumb && (
            <svg
              className="reader-layer"
              viewBox={"0 0 " + w + " " + h}
              role="group"
              aria-label={"第 " + page + " 页文本"}
            >
              {layer.runs.map(([str, x, y, len, size, angle], i) => (
                <g
                  key={i}
                  transform={
                    "translate(" + x + " " + y + ") rotate(" + angle + ")"
                  }
                >
                  {offsets[i] === 1 && (
                    <rect
                      y={-size}
                      width={len}
                      height={size * 1.2}
                      fill="#ffce27"
                      fillOpacity=".5"
                    />
                  )}
                  <text
                    fill="transparent"
                    fontSize={size}
                    textLength={len}
                    lengthAdjust="spacingAndGlyphs"
                  >
                    {str}
                  </text>
                </g>
              ))}
              {layer.links.map(({ target, x, y, w, h }, i) => (
                <a
                  key={i}
                  aria-label={
                    typeof target === "number"
                      ? "转到第 " + target + " 页"
                      : target
                  }
                  href={typeof target === "number" ? "#page-" + target : target}
                  target={typeof target === "string" ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (typeof target === "number") {
                      e.preventDefault();
                      go(target);
                    }
                  }}
                >
                  <rect x={x} y={y} width={w} height={h} fill="transparent" />
                </a>
              ))}
            </svg>
          )}
          {overlay}
        </div>
      )}
      {failed && !thumb && (
        <button
          className="reader-retry"
          onClick={() => {
            setFailed(false);
            const el = ref.current?.querySelector("img");
            el?.parentElement?.querySelector("source")?.remove();
            if (el) el.src = url + "?retry=" + Date.now();
          }}
        >
          第 {page} 页加载失败 · 重试
        </button>
      )}
    </div>
  );
});
