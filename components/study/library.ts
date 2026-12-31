import { withBasePath } from "@/lib/utils";
import {
  readLocal,
  saveLocal,
  asset,
  readerUrl,
  type Position
} from "@/components/reader/storage";
import type { ReaderFile } from "@/lib/types";
export type Entry = {
  key: string;
  title: string;
  path: string;
  url: string;
  time: number;
  page: number;
  percent: number;
  visits?: number;
  fav?: boolean;
  offline?: string;
};
export function entries() {
  return readLocal<Record<string, Entry>>("lab:shelf", {});
}
export function record(file: ReaderFile, p?: Position, extra?: Partial<Entry>) {
  const list = entries(),
    old = list[file.key];
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const path = location.pathname.slice(base.length).replace(/\/$/, "");
  const pages = file.preview?.pages?.length;
  list[file.key] = {
    key: file.key,
    title: document.querySelector("h1")?.textContent || file.label,
    path,
    url: readerUrl(path, file.key),
    time: 0,
    page: 1,
    percent: 0,
    visits:
      (old?.visits || 0) +
      (p && (!old?.time || p.time - old.time > 30 * 60 * 1000) ? 1 : 0),
    ...(old
      ? {
          fav: old.fav,
          offline: old.offline,
          time: old.time,
          page: old.page,
          percent: old.percent,
          url: old.url
        }
      : {}),
    ...(p
      ? {
          time: p.time,
          page: p.page,
          percent: Math.round(100 * (pages ? p.page / pages : p.fraction)),
          url:
            readerUrl(path, file.key, pages ? p.page : undefined) +
            (!pages ? "&pos=" + p.fraction : "")
        }
      : {}),
    ...extra
  };
  return saveLocal("lab:shelf", list);
}
export function download(name: string, data: string | Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    typeof data === "string"
      ? new Blob([data], { type: "text/plain;charset=utf-8" })
      : data
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
export function cachePrefix() {
  return "sweet-reader:" + withBasePath("/") + ":";
}
export async function offline(file: ReaderFile, report: (s: string) => void) {
  if (!navigator.serviceWorker || !("caches" in window)) throw Error();
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) throw Error();
  await navigator.serviceWorker.ready;
  const name = cachePrefix() + file.key;
  const store = await caches.open(name);
  const urls = new Set<string>();
  for (const path of [
    ...new Set([
      location.pathname,
      location.pathname.replace(/\/$/, "") +
        (process.env.NEXT_PUBLIC_BASE_PATH ? "/" : ""),
      withBasePath("/"),
      withBasePath("/study" + (process.env.NEXT_PUBLIC_BASE_PATH ? "/" : ""))
    ])
  ]) {
    const response = await fetch(path);
    if (!response.ok) throw Error();
    await store.put(path, response.clone());
    const doc = new DOMParser().parseFromString(
      await response.text(),
      "text/html"
    );
    for (const el of doc.querySelectorAll(
      "script[src],link[rel=stylesheet],img[src]"
    )) {
      const src = el.getAttribute("src") || el.getAttribute("href");
      if (!src) continue;
      const u = new URL(src, location.origin + path);
      if (u.origin === location.origin) urls.add(u.href);
    }
  }
  if (file.preview?.kind === "pdf") {
    urls.add(asset(file, "layers.json"));
    urls.add(asset(file, "first.webp"));
    file.preview.pages?.forEach((_, i) => {
      for (const suffix of [
        i + 1 + ".webp",
        "mobile-" + (i + 1) + ".webp",
        "t" + (i + 1) + ".webp",
        "layer-" + (i + 1) + ".json"
      ])
        urls.add(asset(file, suffix));
    });
  } else if (file.preview?.kind === "image") urls.add(withBasePath(file.href));
  else if (file.preview) urls.add(asset(file, "content.json"));
  const queue = [...urls];
  let count = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const url = queue.shift()!;
        let r = await fetch(url).catch(() => null);
        if (!r?.ok) r = await fetch(url, { cache: "reload" });
        if (!r.ok) throw Error();
        await store.put(url, r);
        report("保存中 " + ++count + "/" + urls.size);
      }
    })
  );
  if (!record(file, undefined, { offline: name })) throw Error();
}
export function collectNotes(file: ReaderFile) {
  const prefix = "lab:reader:" + withBasePath(file.key) + ":";
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix) && k.endsWith(":marks"))
      .flatMap((k) =>
        readLocal<import("@/components/reader/storage").Mark[]>(k, [])
      );
  } catch {
    return [];
  }
}
