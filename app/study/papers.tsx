"use client";
import { useState, useEffect } from "react";
import { readLocal, saveLocal } from "@/components/reader/storage";
import { download } from "@/components/study/library";
type Paper = { title: string; doi: string; author: string; status: string };
type Author = { given?: string; family?: string };
const authors = (a?: Author[]) =>
  a?.map((v) => [v.given, v.family].filter(Boolean).join(" ")).join("; ") || "";
export default function Papers() {
  const [list, set] = useState<Paper[]>([]),
    [doi, input] = useState(""),
    [msg, notify] = useState("");
  useEffect(() => {
    const id = requestAnimationFrame(() => set(readLocal("lab:papers", [])));
    return () => cancelAnimationFrame(id);
  }, []);
  function save(items: Paper[]) {
    if (saveLocal("lab:papers", items)) set(items);
    else notify("无法写入本地记录");
  }
  function add(items: Paper[]) {
    const next = new Map(list.map((v) => [v.doi || v.title, v]));
    for (const p of items)
      if (p.title && !next.has(p.doi || p.title)) next.set(p.doi || p.title, p);
    save([...next.values()]);
    notify("新增 " + (next.size - list.length) + " 条");
  }
  async function lookup() {
    try {
      const id = doi.trim().replace(/^https?:\/\/doi.org\//i, "");
      if (!/^10\.\d+\/.+/.test(id)) throw Error();
      notify("正在查询…");
      const r = await fetch(
        "https://api.crossref.org/works/" + encodeURIComponent(id),
        { credentials: "omit", referrerPolicy: "no-referrer" }
      );
      if (!r.ok) throw Error();
      const { message: m } = await r.json();
      add([
        {
          title: m.title[0],
          doi: id,
          author: authors(m.author),
          status: "待读"
        }
      ]);
    } catch {
      notify("请检查 DOI 或网络连接");
    }
  }
  async function bib(file?: File) {
    if (!file) return;
    try {
      const { Cite } = await import("@citation-js/core");
      await import("@citation-js/plugin-bibtex");
      add(
        new Cite(await file.text()).data.map((p) => ({
          title: p.title,
          doi: p.DOI || "",
          author: authors(p.author),
          status: "待读"
        }))
      );
    } catch {
      notify("无法解析 BibTeX 文件");
    }
  }
  return (
    <div className="stack">
      <div className="lab-card stack">
        <h2>个人文献库</h2>
        <label>
          本地导入 BibTeX{" "}
          <input
            type="file"
            accept=".bib"
            onChange={(e) => bib(e.target.files?.[0])}
          />
        </label>
        <div className="row">
          <input
            aria-label="DOI"
            placeholder="10.xxxx/..."
            value={doi}
            onChange={(e) => input(e.target.value)}
          />
          <button onClick={lookup}>通过 Crossref 查询并添加</button>
        </div>
        <small>仅点击查询时将 DOI 发往 Crossref。请核对作者与题名。</small>
        <p role="status">{msg}</p>
        <button
          disabled={!list.length}
          onClick={() =>
            download(
              "library.ris",
              list
                .map((p) =>
                  [
                    "TY  - GEN",
                    "TI  - " + p.title,
                    ...p.author
                      .split("; ")
                      .filter(Boolean)
                      .map((a) => "AU  - " + a),
                    "DO  - " + p.doi,
                    "ER  - "
                  ].join("\r\n")
                )
                .join("\r\n")
            )
          }
        >
          导出 RIS
        </button>
      </div>
      {list.map((p, i) => (
        <div className="lab-card" key={i}>
          <strong>{p.title}</strong>
          <p>
            {p.author} · {p.doi}
          </p>
          <select
            aria-label="阅读状态"
            value={p.status}
            onChange={(e) =>
              save(
                list.map((v, j) =>
                  j === i ? { ...v, status: e.target.value } : v
                )
              )
            }
          >
            {["待读", "在读", "已读"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}
