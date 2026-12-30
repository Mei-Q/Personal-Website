"use client";
import { useState, useEffect } from "react";
import { Download, LayoutGrid, List } from "lucide-react";
import { FastLink } from "@/components/reader/fast-link";
import {
  asset,
  storageKey,
  readerUrl,
  readLocal,
  type Position
} from "@/components/reader/storage";
import type { ReaderFile } from "@/lib/types";
import { withBasePath, uniq } from "@/lib/utils";

type Entry = {
  file: ReaderFile;
  title: string;
  path: string;
  date: string;
  categories: string[];
  tags: string[];
};
const field =
  "max-w-full rounded-md border border-[rgb(var(--border))] bg-[rgb(var(--panel))] px-3 py-2 text-sm";
export function Resources({ items }: { items: Entry[] }) {
  const [picked, pick] = useState<string[]>([]);
  const [zipMsg, notice] = useState("");
  async function zip() {
    try {
      notice("正在打包…");
      const { default: Zip } = await import("jszip");
      const zip = new Zip();
      for (const { file } of items.filter((i) => picked.includes(i.file.key))) {
        const r = await fetch(withBasePath(file.href));
        if (!r.ok) throw Error(file.label);
        zip.file(file.key.slice(7), await r.arrayBuffer());
      }
      const { download } = await import("@/components/study/library");
      download("资料.zip", await zip.generateAsync({ type: "blob" }));
      notice("打包完成");
    } catch {
      notice("打包失败，请检查网络或减少选择的资料");
    }
  }
  const [query, setQuery] = useState("");
  const [format, setFormat] = useState("");
  const [category, setCategory] = useState("");
  const [year, setYear] = useState("");
  const [sort, setSort] = useState("更新日期");
  const [grid, setGrid] = useState(true);
  const [recent, setRecent] = useState<Record<string, Position | null>>({});
  useEffect(() => {
    function refresh() {
      setRecent(
        Object.fromEntries(
          items.map(({ file }) => [
            file.key,
            readLocal<Position | null>(storageKey(file), null)
          ])
        )
      );
    }
    const id = requestAnimationFrame(refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("pageshow", refresh);
    };
  }, [items]);
  async function clear() {
    if (
      !confirm("清除本浏览器中这些资料的阅读进度和缩放设置？书签及笔记将保留。")
    )
      return;
    try {
      for (const { file } of items) localStorage.removeItem(storageKey(file));
      const { entries } = await import("@/components/study/library");
      const shelf = entries();
      for (const { file } of items) {
        const v = shelf[file.key];
        if (v) {
          v.time = 0;
          v.page = 1;
          v.percent = 0;
          v.url = readerUrl(v.path, file.key);
        }
      }
      localStorage.setItem("lab:shelf", JSON.stringify(shelf));
      setRecent({});
      setSort("更新日期");
    } catch {
      alert("浏览器未允许更改本地记录。");
    }
  }
  const results = items
    .filter(
      ({ file, title, tags, categories, date }) =>
        (!format || file.type === format) &&
        (!category || categories.includes(category)) &&
        date.startsWith(year) &&
        (sort !== "最近阅读" || recent[file.key]) &&
        [title, file.label, ...tags, ...categories]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase())
    )
    .sort((a, b) =>
      sort === "最近阅读"
        ? (recent[b.file.key]?.time ?? 0) - (recent[a.file.key]?.time ?? 0)
        : sort === "文件大小"
          ? (b.file.preview?.bytes ?? 0) - (a.file.preview?.bytes ?? 0)
          : b.date.localeCompare(a.date)
    );
  function filter(
    label: string,
    options: string[],
    value: string,
    change: (x: string) => void
  ) {
    return (
      <select
        className={field}
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        <option value="">{label}</option>
        {uniq(options.filter(Boolean)).map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    );
  }
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <input
          className={field + " min-w-40 flex-1"}
          aria-label="搜索资料"
          placeholder="按标题、文件名或标签查找"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {filter(
          "全部格式",
          items.map((i) => i.file.type ?? ""),
          format,
          setFormat
        )}
        {filter(
          "全部分类",
          items.flatMap((i) => i.categories),
          category,
          setCategory
        )}
        {filter(
          "全部年份",
          items
            .map((i) => i.date.slice(0, 4))
            .sort()
            .reverse(),
          year,
          setYear
        )}
        <select
          aria-label="资料排序"
          className={field}
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option>更新日期</option>
          <option>文件大小</option>
          <option>最近阅读</option>
        </select>
        <button
          aria-label={grid ? "切换列表" : "切换网格"}
          className={field}
          onClick={() => setGrid(!grid)}
        >
          {grid ? <List size={17} /> : <LayoutGrid size={17} />}
        </button>
      </div>
      <div className="my-5 flex flex-wrap gap-2 justify-between text-sm text-[rgb(var(--muted-foreground))]">
        <span role="status">{results.length} 份资料</span>
        <button
          className="text-lab-teal"
          disabled={!picked.length || zipMsg === "正在打包…"}
          onClick={zip}
        >
          打包下载 ({picked.length})
        </button>
        {picked.length > 0 && (
          <button
            onClick={() => {
              pick([]);
              notice("");
            }}
          >
            取消选择
          </button>
        )}
        <span role="status">{zipMsg}</span>
        {Object.values(recent).some(Boolean) && (
          <button onClick={clear}>清除本地阅读记录</button>
        )}
      </div>
      {!results.length && (
        <p>
          {sort === "最近阅读"
            ? "暂无符合条件的本地阅读记录。"
            : "没有匹配的资料，请调整筛选条件。"}
        </p>
      )}
      <div
        className={
          grid ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "space-y-3"
        }
      >
        {results.map(({ file, title, path, date }) => {
          const p = recent[file.key];
          const pdf = file.preview?.kind === "pdf";
          const url =
            readerUrl(path, file.key, p && pdf ? p.page : undefined) +
            (p && !pdf ? "&pos=" + p.fraction.toFixed(4) : "");
          return (
            <article
              key={file.key}
              className="flex gap-4 rounded-lg border border-[rgb(var(--border))] bg-[rgb(var(--panel))] p-4 hover:border-lab-teal"
            >
              <FastLink
                href={url}
                tabIndex={-1}
                aria-hidden
                className="flex h-24 w-16 shrink-0 items-center justify-center overflow-hidden rounded bg-lab-teal/10 text-xs font-semibold text-lab-teal"
              >
                {pdf ? (
                  // eslint-disable-next-line @next/next/no-img-element -- pre-sized local thumbnail
                  <img
                    src={asset(file, "t1.webp")}
                    alt=""
                    loading="lazy"
                    style={{
                      transform: "rotate(" + (file.rotation ?? 0) + "deg)"
                    }}
                  />
                ) : (
                  file.type
                )}
              </FastLink>
              <div className="flex min-w-0 flex-1 flex-col gap-2 text-xs">
                <p className="text-[rgb(var(--muted-foreground))]">
                  {[
                    file.type,
                    file.size,
                    file.version,
                    pdf && file.preview?.pages?.length + " 页",
                    date.slice(0, 10)
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <FastLink
                  className="break-words text-base font-semibold hover:text-lab-teal"
                  href={url}
                >
                  {title}
                </FastLink>
                <p className="truncate" title={file.label}>
                  {file.label}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-3 text-lab-teal">
                  {(file.preview || file.article) && (
                    <FastLink href={url}>
                      {p
                        ? "继续阅读 · " +
                          (pdf
                            ? "第 " + p.page + " 页"
                            : Math.round(p.fraction * 100) + "%")
                        : "阅读"}
                    </FastLink>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      aria-label={"选择" + file.label}
                      checked={picked.includes(file.key)}
                      onChange={(e) =>
                        pick(
                          e.target.checked
                            ? [...picked, file.key]
                            : picked.filter((k) => k !== file.key)
                        )
                      }
                    />{" "}
                    选择
                  </label>
                  <FastLink href={path}>来源</FastLink>
                  <a
                    className="inline-flex gap-1"
                    href={withBasePath(file.href)}
                    download
                  >
                    <Download size={14} />
                    下载
                  </a>
                </div>
                {file.preview?.checksum && (
                  <details>
                    <summary>校验与说明</summary>
                    <p className="break-all">SHA-256 {file.preview.checksum}</p>
                    <p>{file.description} 转载前请核对原资料的使用许可。</p>
                  </details>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
