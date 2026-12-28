"use client";

import { readerUrl } from "@/components/reader/storage";
import Fuse from "fuse.js";
import { FastLink as Link } from "@/components/reader/fast-link";
import {
  Download,
  FileText,
  FolderSearch,
  Languages,
  Search,
  Tags
} from "lucide-react";
import { useMemo, useState } from "react";
import type { Collection, SearchItem } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import {
  collectionLabel,
  formatDate,
  languageLabel,
  typeLabel,
  uniq
} from "@/lib/utils";

type SearchClientProps = {
  items: SearchItem[];
};

type SearchFilter = Collection | "all";
type LanguageFilter = string | "all";

const filters: { label: string; value: SearchFilter }[] = [
  { label: "全部", value: "all" },
  { label: "文章", value: "posts" },
  { label: "论文", value: "papers" },
  { label: "项目", value: "projects" },
  { label: "教程", value: "tutorials" }
];

function findHit(item: SearchItem, query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  for (const term of terms) {
    const segment = item.segments.find((s) =>
      s.text.toLowerCase().includes(term)
    );
    const text = segment?.text ?? item.plainText;
    const at = text.toLowerCase().indexOf(term);
    if (at < 0) continue;
    const href = segment?.file
      ? readerUrl(item.href, segment.file, segment.page) +
        "&find=" +
        encodeURIComponent(term)
      : segment?.section
        ? item.href + "#" + encodeURIComponent(segment.section)
        : item.href;
    const label = segment?.page
      ? "第 " + segment.page + " 页"
      : segment?.section
        ? "匹配章节"
        : segment?.file
          ? "文档正文"
          : "";
    return {
      href,
      label,
      snippet: (
        <>
          {at > 30 ? "…" : ""}
          {text.slice(Math.max(0, at - 30), at)}
          <mark>{text.slice(at, at + term.length)}</mark>
          {text.slice(at + term.length, at + term.length + 75)}
          {text.length > at + term.length + 75 ? "…" : ""}
        </>
      )
    };
  }
  return { href: item.href, label: "", snippet: null };
}

export function SearchClient({ items }: SearchClientProps) {
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState<SearchFilter>("all");
  const [language, setLanguage] = useState<LanguageFilter>("all");
  const [format, setFormat] = useState("");
  const [year, setYear] = useState("");
  const languages = useMemo(
    () =>
      uniq(items.map((item) => item.language).filter(Boolean) as string[]).sort(
        (a, b) => a.localeCompare(b)
      ),
    [items]
  );

  const fuse = useMemo(
    () =>
      new Fuse(items, {
        keys: [
          { name: "title", weight: 0.32 },
          { name: "description", weight: 0.2 },
          { name: "tags", weight: 0.16 },
          { name: "categories", weight: 0.1 },
          { name: "downloadTypes", weight: 0.06 },
          { name: "language", weight: 0.04 },
          { name: "plainText", weight: 0.12 },
          { name: "segments.text", weight: 0.1 }
        ],
        threshold: 0.34,
        ignoreLocation: true,
        minMatchCharLength: 1
      }),
    [items]
  );

  const results = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const eligible = items
      .filter((item) => collection === "all" || item.collection === collection)
      .filter(
        (item) =>
          (!format || item.downloadTypes.includes(format)) &&
          (!year || item.date?.startsWith(year))
      )
      .filter((item) => language === "all" || item.language === language);
    if (!terms.length) return eligible;

    // Prefer literal matches, including queries spanning a title and a PDF keyword.
    const exact = eligible.filter((item) => {
      const fields = [
        item.title,
        item.description,
        ...item.tags,
        ...item.categories,
        ...item.downloadTypes,
        item.language,
        item.plainText,
        ...item.segments.map((s) => s.text)
      ]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => fields.includes(term));
    });
    if (exact.length) {
      return exact.sort(
        (a, b) =>
          Number(b.title.toLowerCase().includes(terms[0])) -
          Number(a.title.toLowerCase().includes(terms[0]))
      );
    }
    const allowed = new Set(eligible);
    return fuse
      .search(query.trim())
      .map(({ item }) => item)
      .filter((item) => allowed.has(item));
  }, [collection, fuse, items, language, query, format, year]);

  return (
    <div>
      <div className="rounded-lg border border-[rgb(var(--border))] bg-[rgb(var(--panel))] p-4">
        <label className="flex items-center gap-3 rounded-md border border-[rgb(var(--border))] bg-[rgb(var(--background))] px-3 py-2">
          <Search className="h-4 w-4 text-[rgb(var(--muted-foreground))]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="搜索内容"
            placeholder="搜索标题、标签、正文或文档关键词，可用空格组合"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          {filters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setCollection(filter.value)}
              className={`rounded-md border px-3 py-1.5 text-sm transition ${
                collection === filter.value
                  ? "border-lab-teal bg-lab-teal text-white"
                  : "border-[rgb(var(--border))] text-[rgb(var(--muted-foreground))] hover:text-[rgb(var(--foreground))]"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-3 text-sm">
          <select
            className="rounded border border-[rgb(var(--border))] bg-[rgb(var(--panel))] p-2"
            aria-label="文件格式"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
          >
            <option value="">全部格式</option>
            {uniq(items.flatMap((i) => i.downloadTypes)).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            className="rounded border border-[rgb(var(--border))] bg-[rgb(var(--panel))] p-2"
            aria-label="发表年份"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            <option value="">全部年份</option>
            {uniq(items.map((i) => i.date?.slice(0, 4) ?? "").filter(Boolean))
              .sort()
              .reverse()
              .map((t) => (
                <option key={t}>{t}</option>
              ))}
          </select>
        </div>
        {languages.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setLanguage("all")}
              className={`rounded-md border px-3 py-1.5 text-sm transition ${
                language === "all"
                  ? "border-lab-teal bg-lab-teal text-white"
                  : "border-[rgb(var(--border))] text-[rgb(var(--muted-foreground))] hover:text-[rgb(var(--foreground))]"
              }`}
            >
              全部语言
            </button>
            {languages.map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() => setLanguage(entry)}
                className={`rounded-md border px-3 py-1.5 text-sm transition ${
                  language === entry
                    ? "border-lab-teal bg-lab-teal text-white"
                    : "border-[rgb(var(--border))] text-[rgb(var(--muted-foreground))] hover:text-[rgb(var(--foreground))]"
                }`}
              >
                {languageLabel(entry)}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-8 space-y-4">
        <p
          role="status"
          className="text-sm text-[rgb(var(--muted-foreground))]"
        >
          找到 {results.length} 条结果
        </p>
        {results.length ? (
          results.map((item) => {
            const hit = findHit(item, query);
            return (
              <Link
                key={`${item.collection}-${item.slug}`}
                href={hit.href}
                className="block rounded-lg border border-[rgb(var(--border))] bg-[rgb(var(--panel))] p-5 transition hover:border-lab-teal"
              >
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <Badge>{typeLabel(item.type)}</Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-[rgb(var(--muted-foreground))]">
                    <FileText className="h-3.5 w-3.5" />
                    {collectionLabel(item.collection)}
                  </span>
                  {item.language ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[rgb(var(--border))] px-2 py-1 text-xs text-[rgb(var(--muted-foreground))]">
                      <Languages className="h-3.5 w-3.5" />
                      {languageLabel(item.language)}
                    </span>
                  ) : null}
                  {item.hasAttachments ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[rgb(var(--border))] px-2 py-1 text-xs text-[rgb(var(--muted-foreground))]">
                      <Download className="h-3.5 w-3.5" />
                      {item.downloadTypes.length
                        ? item.downloadTypes.join(" / ")
                        : "下载资料"}
                    </span>
                  ) : null}
                  {item.date ? (
                    <span className="text-xs text-[rgb(var(--muted-foreground))]">
                      {formatDate(item.date)}
                    </span>
                  ) : null}
                </div>
                <h2 className="text-lg font-semibold">{item.title}</h2>
                <p className="mt-2 line-clamp-2 text-sm leading-6 text-[rgb(var(--muted-foreground))]">
                  {hit.label && (
                    <span className="text-lab-teal">{hit.label} · </span>
                  )}
                  {hit.snippet || item.description || item.plainText}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs text-[rgb(var(--muted-foreground))]">
                  {item.categories.length ? (
                    <span className="inline-flex items-center gap-1">
                      <FolderSearch className="h-3.5 w-3.5" />
                      {item.categories.join(", ")}
                    </span>
                  ) : null}
                  {item.tags.length ? (
                    <span className="inline-flex items-center gap-1">
                      <Tags className="h-3.5 w-3.5" />
                      {item.tags.join(", ")}
                    </span>
                  ) : null}
                </div>
              </Link>
            );
          })
        ) : (
          <div className="rounded-lg border border-dashed border-[rgb(var(--border))] p-8 text-center text-sm text-[rgb(var(--muted-foreground))]">
            没有找到匹配内容。可以尝试减少关键词，或改用标签 / 分类 / 语言筛选。
          </div>
        )}
      </div>
    </div>
  );
}
