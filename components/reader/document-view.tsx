"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { ReaderFile } from "@/lib/types";
import { withBasePath } from "@/lib/utils";
import { asset } from "./storage";

export type FileData = {
  html?: string;
  code?: string;
  source?: string;
  sheets?: {
    name: string;
    total: number;
    rows: (string | number | boolean | null)[][];
  }[];
};
export function DocumentView({
  file,
  source,
  children,
  zoom,
  angle,
  notify
}: {
  file: ReaderFile;
  source: boolean;
  children?: ReactNode;
  zoom: number;
  angle: number;
  notify: (msg: string) => void;
}) {
  const [data, setData] = useState<FileData>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [sheet, setSheet] = useState(0);
  const [wrap, setWrap] = useState(false);
  const [paper, setPaper] = useState(true);
  const needData =
    (!file.article || source) && file.preview && file.preview.kind !== "image";
  useEffect(() => {
    if (!needData || data) return;
    const abort = new AbortController();
    fetch(asset(file, "content.json"), { signal: abort.signal })
      .then((res) => {
        if (!res.ok) throw Error();
        return res.json();
      })
      .then(setData)
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => abort.abort();
  }, [needData, data, file, attempt]);
  if (file.article && !source)
    return (
      <div
        className="reader-article prose prose-neutral max-w-none dark:prose-invert sm:prose-lg prose-headings:scroll-mt-24 prose-headings:tracking-normal prose-p:leading-8 prose-a:no-underline prose-pre:text-sm hover:prose-a:underline"
        style={{ fontSize: zoom / 100 + "em" }}
      >
        {children}
      </div>
    );
  if (file.preview?.kind === "image") {
    return (
      <div className="reader-picture" style={{ width: zoom + "%" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={withBasePath(file.href)}
          alt={file.label}
          style={{ transform: "rotate(" + angle + "deg)" }}
        />
      </div>
    );
  }
  if (failed)
    return (
      <button
        onClick={() => {
          setFailed(false);
          retry(attempt + 1);
        }}
      >
        加载失败，点击重试或下载原文件
      </button>
    );
  if (!data)
    return (
      <p data-document-pending role="status" className="p-6">
        正在打开文档…
      </p>
    );
  if (data.sheets) {
    const table = data.sheets[sheet];
    if (!table) return <p>空工作簿</p>;
    return (
      <>
        <div className="reader-row">
          <select
            aria-label="选择工作表"
            value={sheet}
            onChange={(e) => setSheet(Number(e.target.value))}
          >
            {data.sheets.map((t, i) => (
              <option key={i} value={i}>
                {t.name}
              </option>
            ))}
          </select>
          <span>共 {table.total} 行 · 最多预览 2000 行、100 列</span>
        </div>
        <table className="reader-grid" style={{ fontSize: zoom / 100 + "em" }}>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                <th>{i + 1}</th>
                {row.map((c, j) => (
                  <td key={j}>{String(c ?? "")}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  }
  if (data.html && !source)
    return (
      <>
        {file.type === "DOCX" && (
          <div className="reader-row">
            <button onClick={() => setPaper(!paper)}>
              {paper ? "切换到流式阅读" : "切换到纸张阅读"}
            </button>
            <span>简化排版，精确格式请参阅原件</span>
          </div>
        )}
        <div
          style={{ fontSize: zoom / 100 + "em" }}
          className={
            "reader-article prose dark:prose-invert " +
            (paper ? "reader-page-text" : "max-w-none")
          }
          dangerouslySetInnerHTML={{ __html: data.html }}
        />
      </>
    );
  return (
    <>
      <div className="reader-row">
        <button onClick={() => setWrap(!wrap)}>
          {wrap ? "取消换行" : "自动换行"}
        </button>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(data.source ?? "");
              notify("已复制源码");
            } catch {
              notify("无法访问剪贴板，请手动复制");
            }
          }}
        >
          复制全文
        </button>
      </div>
      <pre
        className="reader-code"
        style={{
          fontSize: zoom / 100 + "em",
          whiteSpace: wrap ? "pre-wrap" : "pre"
        }}
      >
        <span aria-hidden>
          {data.source
            ?.split("\n")
            .map((_, i) => i + 1)
            .join("\n")}
        </span>
        {data.code ? (
          <code dangerouslySetInnerHTML={{ __html: data.code }} />
        ) : (
          <code>{data.source}</code>
        )}
      </pre>
    </>
  );
}
