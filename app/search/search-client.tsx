"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Fuse from "fuse.js";
import type { SearchItem } from "@/lib/types";
import { collectionLabel, languageLabel, withBasePath } from "@/lib/utils";
import { FastLink } from "@/components/reader/fast-link";
import { readerUrl, readLocal, saveLocal } from "@/components/reader/storage";

type Item = SearchItem & {
  phonetic: string;
  documents: { key: string; id?: string }[];
};
type Segment = Item["segments"][number];
function hitLine(s: Segment, word: string) {
  return (
    s.text.split("\n").findIndex((line) => line.toLowerCase().includes(word)) +
    1
  );
}
function target(item: Item, s?: Segment, word = "") {
  if (s?.block) return item.href + "#code-" + s.block + "-L" + hitLine(s, word);
  return s?.file
    ? readerUrl(item.href, s.file, s.page) + "&find=" + encodeURIComponent(word)
    : s?.section
      ? item.href + "#" + encodeURIComponent(s.section)
      : item.href;
}
const cache = new Map<string, Promise<Item[]>>();
function part(name: string) {
  const pending = cache.get(name);
  if (pending) return pending;
  const req = fetch(
    withBasePath(
      name === "full" ? "/index-data.json" : "/search-data/" + name + ".json"
    )
  )
    .then((r) => {
      if (!r.ok) throw Error("搜索索引不可用");
      return r.json() as Promise<Item[]>;
    })
    .catch((e) => {
      cache.delete(name);
      throw e;
    });
  cache.set(name, req);
  return req;
}
async function loadParts(scope: string) {
  try {
    const catalog = await part("catalog");
    if (!scope) return catalog;
    const names = [...new Set(catalog.map((i) => i.collection))].filter(
      (v) => scope === "all" || scope === v
    );
    const rows = new Map(
      (await Promise.all(names.map(part))).flat().map((i) => [i.href, i])
    );
    return catalog.map((i) => ({ ...i, ...rows.get(i.href) }));
  } catch {
    return part("full");
  }
}
const defaults = {
  q: "",
  type: "",
  year: "",
  collection: "",
  lang: "",
  sort: ""
};
export function SearchClient({
  quick = false,
  close
}: {
  quick?: boolean;
  close?: () => void;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState(false);
  const [filters, set] = useState(defaults);
  const [history, setHistory] = useState<string[]>([]);
  const [index, select] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const { q, type, year, collection, lang, sort } = filters;
  function update(change: Partial<typeof defaults>) {
    const next = { ...filters, ...change };
    set(next);
    select(0);
    if (!quick) {
      const url = new URL(location.href);
      for (const [key, v] of Object.entries(next)) {
        if (v) url.searchParams.set(key, v);
        else url.searchParams.delete(key);
      }
      window.history.replaceState(window.history.state, "", url);
    }
  }
  const [attempt, retry] = useState(0);
  const scope = q
    .trim()
    .split(/\s+/)
    .some((w) => w && !/^(tag|type):./i.test(w))
    ? collection || "all"
    : "";
  const [loaded, ready] = useState("");
  useEffect(() => {
    let active = true;
    loadParts(scope)
      .then((v) => {
        if (!active) return;
        ready(scope);
        const corrections = Object.values(
          readLocal<
            Record<
              string,
              { key: string; id?: string; text: string; page: number }
            >
          >("lab:ocr-reviewed", {})
        );
        setItems(
          v.map((i) => ({
            ...i,
            segments: [
              ...i.segments,
              ...corrections
                .filter((c) =>
                  i.documents.some((d) => d.key === c.key && d.id === c.id)
                )
                .map((c) => ({ file: c.key, page: c.page, text: c.text }))
            ]
          }))
        );
        setError(false);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [scope, attempt]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setHistory(readLocal("lab:queries", []));
      if (!quick) {
        const params = new URLSearchParams(location.search);
        set({
          ...defaults,
          ...Object.fromEntries(
            [...params].filter(([k]) => Object.hasOwn(defaults, k))
          )
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [quick]);
  function remember() {
    if (q.trim())
      saveLocal(
        "lab:queries",
        [q.trim(), ...history.filter((h) => h !== q.trim())].slice(0, 8)
      );
    close?.();
  }
  const searchable = useMemo(
    () =>
      new Map(
        items.map((i) => [
          i,
          [
            i.title,
            i.description,
            ...i.tags,
            ...i.categories,
            i.plainText,
            i.phonetic,
            ...i.downloadTypes,
            i.language,
            ...i.segments.map((s) => s.text)
          ]
            .join(" ")
            .toLowerCase()
        ])
      ),
    [items]
  );
  const fuse = useMemo(
    () =>
      new Fuse(items, {
        keys: ["title", "tags", "description", "plainText", "segments.text"],
        threshold: 0.32,
        ignoreLocation: true
      }),
    [items]
  );
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const terms = words.filter((w) => !/^(tag|type):./.test(w));
  const eligible = items.filter(
    (i) =>
      (!type || i.downloadTypes.includes(type)) &&
      (!lang || i.language === lang) &&
      (!collection || i.collection === collection) &&
      (!year || i.date?.startsWith(year)) &&
      words.every((w) =>
        w.startsWith("tag:")
          ? i.tags.some((t) => t.toLowerCase().includes(w.slice(4)))
          : w.startsWith("type:")
            ? [i.type, ...i.downloadTypes].some(
                (t) => t.toLowerCase() === w.slice(5)
              )
            : true
      )
  );
  let matches = eligible
    .filter((i) => {
      const all = searchable.get(i)!;
      return terms.every((t) => all.includes(t));
    })
    .sort(
      (a, b) =>
        Number(b.title.toLowerCase().includes(terms[0] || "")) -
        Number(a.title.toLowerCase().includes(terms[0] || ""))
    );
  if (!matches.length && terms.length && terms.join(" ").length <= 64)
    matches = fuse
      .search(terms.join(" "))
      .map((r) => r.item)
      .filter((i) => eligible.includes(i));
  if (loaded !== scope) matches = [];
  if (sort)
    matches.sort((a, b) =>
      (b.updated || b.date || "").localeCompare(a.updated || a.date || "")
    );
  function filter(key: keyof typeof defaults, label: string, values: string[]) {
    return (
      <select
        value={filters[key]}
        aria-label={label}
        onChange={(e) => update({ [key]: e.target.value })}
      >
        <option value="">{label}</option>
        {[...new Set(values.filter(Boolean))]
          .sort()
          .reverse()
          .map((t) => (
            <option value={t} key={t}>
              {key === "lang"
                ? languageLabel(t)
                : key === "collection"
                  ? collectionLabel(t)
                  : t}
            </option>
          ))}
      </select>
    );
  }
  const active = Math.min(index, matches.length - 1);
  return (
    <div className="lab space-y-4" ref={box}>
      <div className="flex gap-2">
        <input
          type="search"
          autoFocus={quick}
          className="min-w-0 flex-1"
          value={q}
          aria-label="搜索内容"
          placeholder="关键词、拼音、type:pdf 或 tag:GIS"
          onChange={(e) => update({ q: e.target.value })}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing || !matches.length) return;
            if (e.key === "Enter") {
              e.preventDefault();
              box.current
                ?.querySelectorAll<HTMLElement>("[data-hit]")
                [active]?.click();
            }
            if (["ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              const n =
                (active + (e.key === "ArrowUp" ? -1 : 1) + matches.length) %
                matches.length;
              select(n);
              box.current
                ?.querySelectorAll("[data-hit]")
                [n]?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        {quick ? (
          <button onClick={close}>关闭</button>
        ) : (
          <button onClick={() => update(defaults)}>重置</button>
        )}
      </div>
      {!q && history.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {history.map((h) => (
            <button key={h} onClick={() => update({ q: h })}>
              {h}
            </button>
          ))}
          <button
            onClick={() => {
              saveLocal("lab:queries", []);
              setHistory([]);
            }}
          >
            清空历史
          </button>
        </div>
      )}
      {!quick && (
        <div className="flex flex-wrap gap-2">
          {filter(
            "collection",
            "全部栏目",
            items.map((i) => i.collection)
          )}
          {filter(
            "type",
            "文件格式",
            items.flatMap((i) => i.downloadTypes)
          )}
          {filter(
            "lang",
            "全部语言",
            items.map((i) => i.language || "")
          )}
          {filter(
            "year",
            "发表年份",
            items.map((i) => i.date?.slice(0, 4) || "")
          )}
          {filter("sort", "相关性", ["最近更新"])}
        </div>
      )}
      <p role="status">
        {error ? (
          <button onClick={() => retry((v) => v + 1)}>
            索引加载失败，点此重试
          </button>
        ) : !items.length || loaded !== scope ? (
          "正在读取索引…"
        ) : (
          "找到 " + matches.length + " 条结果"
        )}
      </p>
      {matches.map((i, j) => {
        const hits = i.segments.filter((s) =>
          terms.some((t) => s.text.toLowerCase().includes(t))
        );
        const word = (s?: Segment) =>
          terms.find((t) => s?.text.toLowerCase().includes(t)) ||
          terms[0] ||
          "";
        const text = hits[0]?.text || i.plainText || i.description;
        const token = word(hits[0]);
        const at = token ? text.toLowerCase().indexOf(token) : -1;
        return (
          <article
            className={
              "lab-card " +
              (quick && j === active ? "ring-2 ring-lab-teal" : "")
            }
            key={i.href}
          >
            <FastLink
              data-hit=""
              href={target(i, hits[0], token)}
              onClick={remember}
              className="block"
            >
              <small>
                {collectionLabel(i.collection)} · {i.downloadTypes.join(" / ")}{" "}
                {i.date?.slice(0, 10)}
              </small>
              <h2 className="my-1 font-semibold hover:text-lab-teal">
                {i.title}
              </h2>
              <p className="line-clamp-2 break-words text-sm">
                {at < 0 ? (
                  i.description
                ) : (
                  <>
                    {text.slice(Math.max(0, at - 35), at)}
                    <mark>{text.slice(at, at + token.length)}</mark>
                    {text.slice(at + token.length, at + token.length + 80)}
                  </>
                )}
              </p>
            </FastLink>
            {!quick && hits.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-3 text-sm text-lab-teal">
                {hits.map((s, k) => (
                  <FastLink
                    key={k}
                    href={target(i, s, word(s))}
                    onClick={remember}
                  >
                    {s.page
                      ? "第 " + s.page + " 页"
                      : s.block
                        ? "代码块 " +
                          s.block +
                          " · 第 " +
                          hitLine(s, word(s)) +
                          " 行"
                        : s.section || "文档正文"}
                  </FastLink>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
