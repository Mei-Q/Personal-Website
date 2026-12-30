"use client";
import { useState, useEffect } from "react";
import {
  entries,
  download,
  cachePrefix,
  type Entry
} from "@/components/study/library";
import { readLocal, saveLocal, type Mark } from "@/components/reader/storage";
import { FastLink } from "@/components/reader/fast-link";
import { withBasePath } from "@/lib/utils";
import { stations } from "@/lib/stations";
import Papers from "./papers";
const prefix = "lab:reader:" + withBasePath("/files/");
function notes(key: string) {
  const start = "lab:reader:" + withBasePath(key) + ":";
  const result = new Map<number, Mark>();
  for (const k of Object.keys(localStorage))
    if (k.startsWith(start) && k.endsWith(":marks"))
      for (const m of readLocal<Mark[]>(k, [])) result.set(m.time, m);
  return [...result.values()];
}
function backup() {
  const files = Object.values(entries()).map((entry) => ({
    entry,
    marks: notes(entry.key),
    progress: Object.keys(localStorage)
      .filter(
        (k) =>
          k.startsWith(prefix + entry.key.slice(7) + ":") &&
          !k.endsWith(":marks") &&
          !k.includes(":ocr:")
      )
      .map((k) => ({ id: k.split(":").at(-1), value: readLocal(k, null) }))
  }));
  download(
    "Sweet-Lemon-阅读备份.json",
    JSON.stringify({ version: 1, files, papers: readLocal("lab:papers", []) })
  );
}
export default function Workbench() {
  const [size, space] = useState("");
  useEffect(() => {
    if (navigator.storage?.estimate)
      navigator.storage
        .estimate()
        .then((v) =>
          space("本站存储约 " + ((v.usage || 0) / 1048576).toFixed(1) + " MiB")
        )
        .catch(() => {});
  }, []);
  const [list, set] = useState<Entry[]>([]),
    [tab, choose] = useState("最近阅读"),
    [msg, notify] = useState(""),
    [ping, status] = useState("");
  function sync() {
    set(Object.values(entries()).sort((a, b) => b.time - a.time));
  }
  useEffect(() => {
    const id = requestAnimationFrame(sync);
    window.addEventListener("pageshow", sync);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  async function restore(file?: File) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.version !== 1 || !Array.isArray(data.files)) throw Error();
      const shelf = entries();
      const writes = new Map<string, unknown>();
      for (const { entry: v, marks, progress } of data.files) {
        if (
          typeof v.key !== "string" ||
          typeof v.path !== "string" ||
          !Number.isFinite(v.page) ||
          !Number.isFinite(v.percent) ||
          !Number.isFinite(v.time) ||
          !/^\/files\//.test(v.key) ||
          !/^\/(posts|tutorials|projects|papers)\//.test(v.path) ||
          typeof v.url !== "string" ||
          !v.url.startsWith(v.path + "?") ||
          typeof v.title !== "string" ||
          !Array.isArray(marks) ||
          !marks.every(
            (m) =>
              typeof m.note === "string" &&
              (!m.style || typeof m.style === "string") &&
              (!m.color || typeof m.color === "string") &&
              Number.isFinite(m.time) &&
              Number.isInteger(m.page) &&
              (!m.quote || typeof m.quote === "string") &&
              (!m.points ||
                (Array.isArray(m.points) &&
                  m.points.every(
                    (a: number[]) =>
                      Array.isArray(a) &&
                      a.length === 2 &&
                      a.every(Number.isFinite)
                  )))
          )
        )
          throw Error();
        const old = shelf[v.key];
        shelf[v.key] = {
          ...(old?.time > v.time ? old : v),
          fav: old?.fav || v.fav,
          offline: old?.offline
        };
        const start = "lab:reader:" + withBasePath(v.key) + ":";
        for (const p of progress || []) {
          if (
            !/^[\w.-]*$/.test(p.id) ||
            !Number.isFinite(p.value?.page) ||
            !Number.isFinite(p.value.zoom) ||
            !Number.isFinite(p.value.angle) ||
            !Number.isFinite(p.value.fraction) ||
            !["single", "continuous", "spread"].includes(p.value.mode)
          )
            throw Error();
          const key = start + p.id;
          if (readLocal(key, { time: 0 }).time < p.value.time)
            writes.set(key, p.value);
        }
        const merged = new Map(notes(v.key).map((m) => [m.time, m]));
        for (const m of marks) if (!merged.has(m.time)) merged.set(m.time, m);
        const targets = Object.keys(localStorage).filter(
          (k) => k.startsWith(start) && k.endsWith(":marks")
        );
        for (const key of [...targets, start + "backup:marks"])
          writes.set(key, [...merged.values()]);
      }
      if (
        !confirm(
          "将 " +
            data.files.length +
            " 份记录合并到当前浏览器？请先导出一份本地备份。"
        )
      )
        return;
      writes.set("lab:shelf", shelf);
      if (Array.isArray(data.papers))
        writes.set("lab:papers", [
          ...readLocal("lab:papers", []),
          ...data.papers.filter(
            (p: { title: string }) =>
              p &&
              ["title", "author", "doi", "status"].every(
                (k) => typeof (p as Record<string, unknown>)[k] === "string"
              )
          )
        ]);
      for (const [k, v] of writes) if (!saveLocal(k, v)) throw Error();
      sync();
      notify("已合并阅读记录，重新打开文档即可查看。");
    } catch {
      notify("备份格式异常或存储空间不足，请检查记录。");
    }
  }
  async function test() {
    status("正在检测…");
    status(
      (
        await Promise.all(
          stations.map(async (base, i) => {
            const t = performance.now();
            const site = i ? "镜像" : "主站";
            try {
              await fetch(base + "/icon.svg", {
                mode: "no-cors",
                cache: "no-store",
                credentials: "omit",
                signal: AbortSignal.timeout(7000)
              });
              return (
                site + " 响应 " + Math.round(performance.now() - t) + " ms"
              );
            } catch {
              return site + " 暂未响应";
            }
          })
        )
      ).join(" · ")
    );
  }
  const results = list.filter((i) =>
    tab === "收藏"
      ? i.fav
      : tab === "离线"
        ? i.offline
        : tab === "批注"
          ? notes(i.key).length
          : i.time
  );
  return (
    <div className="stack">
      <div className="row">
        {["最近阅读", "收藏", "批注", "离线", "文献库"].map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => choose(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === "离线" && (
        <small>{size} · 离线预览仅覆盖已保存版本，文档更新后请再次保存。</small>
      )}
      {tab === "文献库" ? (
        <Papers />
      ) : (
        <>
          {!results.length && (
            <div className="lab-card">
              暂无记录。在文档的「阅读设置」里收藏或保存资料，点击书签图标做笔记。{" "}
              <FastLink href="/resources">浏览资料 →</FastLink>
            </div>
          )}
          {results.map((i) => (
            <section key={i.key} className="lab-card">
              <div className="row">
                <FastLink href={i.url} className="font-semibold text-lab-teal">
                  {i.title} ↗
                </FastLink>
                <small>
                  {i.key.split("/").pop()} · {i.percent}%
                </small>
                <button
                  onClick={() => {
                    const all = entries();
                    all[i.key].fav = !i.fav;
                    saveLocal("lab:shelf", all);
                    sync();
                  }}
                >
                  {i.fav ? "取消收藏" : "收藏"}
                </button>
                {i.offline && (
                  <button
                    onClick={async () => {
                      if (!confirm("移除此文档的离线预览？笔记和收藏将保留。"))
                        return;
                      if (i.offline === cachePrefix() + i.key)
                        await caches.delete(i.offline);
                      const all = entries();
                      all[i.key].offline = undefined;
                      saveLocal("lab:shelf", all);
                      sync();
                    }}
                  >
                    移除离线预览
                  </button>
                )}
              </div>
              {tab === "批注" &&
                notes(i.key).map((m) => (
                  <FastLink
                    className="mt-2 block"
                    key={m.time}
                    href={
                      i.path +
                      "?file=" +
                      encodeURIComponent(i.key) +
                      "&page=" +
                      m.page +
                      "&pos=" +
                      m.fraction
                    }
                  >
                    第 {m.page} 页 · {m.quote} {m.note || m.style || "书签"}
                  </FastLink>
                ))}
            </section>
          ))}
        </>
      )}
      <section className="lab-card stack">
        <h2>备份与站点</h2>
        <p>
          主站和镜像的本地记录独立。备份包含进度、收藏、批注和文献，不含离线文件。请妥善保管。
        </p>
        <div className="row">
          <button onClick={backup}>导出备份</button>
          <label>
            导入备份{" "}
            <input
              type="file"
              accept=".json"
              onChange={(e) => restore(e.target.files?.[0])}
            />
          </label>
        </div>
        <p role="status">{msg}</p>
        <div className="row">
          <button onClick={test}>检测两站响应耗时</button>
          {ping}
        </div>
        <small>
          仅在点击检测时访问两站。工具栏的双箭头可切换站点。离线使用请直接打开已保存的文档，或从首页继续阅读。
        </small>
      </section>
    </div>
  );
}
