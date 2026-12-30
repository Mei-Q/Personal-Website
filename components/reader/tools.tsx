"use client";
import { useState, useRef, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { ReaderFile } from "@/lib/types";
import { asset, readLocal, saveLocal, storageKey } from "./storage";

export function Share({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="reader-row">
      <QRCodeSVG size={90} value={url} marginSize={3} />
      <input
        className="min-w-0 flex-1"
        aria-label="阅读链接"
        readOnly
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "已复制" : "复制阅读链接"}
      </button>
    </div>
  );
}

export function Ocr({
  file,
  angle,
  page
}: {
  file: ReaderFile;
  angle: number;
  page: number;
}) {
  const key = storageKey(file) + ":ocr:" + page;
  const [text, setText] = useState(() => readLocal(key, ""));
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  async function run() {
    const ctl = new AbortController();
    job.current = ctl;
    setBusy("正在加载中英文识别模型…");
    setError("");
    try {
      const { recognize } = await import("./ocr");
      const value = await recognize(
        asset(file, page + ".webp"),
        angle,
        setBusy,
        ctl.signal
      );
      setSaved(false);
      setText(value);
      if (value) saveLocal(key, value);
      else setError("未识别出文字，可旋转页面后重试。");
    } catch {
      if (!ctl.signal.aborted)
        setError("识别失败，请检查网络及浏览器的 WebAssembly 支持。");
    } finally {
      setBusy("");
    }
  }
  return (
    <div>
      <div className="reader-row">
        <button disabled={!!busy} onClick={run}>
          {busy || "识别第 " + page + " 页"}
        </button>
        <span>
          仅在本机处理。首次需加载模型，手写笔记、公式的识别误差较大，请以原图为准。
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      {text && (
        <>
          <textarea
            aria-label="OCR 识别结果"
            rows={5}
            onChange={(e) => {
              setText(e.target.value);
              setSaved(false);
            }}
            value={text}
          />
          <button
            onClick={() => {
              const key = "lab:ocr-reviewed";
              const reviews = readLocal<
                Record<
                  string,
                  { key: string; page: number; text: string; id?: string }
                >
              >(key, {});
              reviews[file.key + "#" + page] = {
                key: file.key,
                page,
                text,
                id: file.preview?.id
              };
              if (saveLocal(key, reviews)) setSaved(true);
              else setError("本机存储空间不足");
            }}
          >
            {saved ? "已加入本机搜索" : "已校对，加入本机搜索"}
          </button>
        </>
      )}
    </div>
  );
}
export function Citations({
  title,
  authors,
  year,
  venue,
  doi,
  arxiv
}: {
  title: string;
  authors: string[];
  year?: number;
  venue?: string;
  doi?: string;
  arxiv?: string;
}) {
  const [format, setFormat] = useState("BibTeX");
  const [message, setMessage] = useState("");
  const ref = doi?.replace(/^https?:\/\/(dx\.)?doi.org\//i, "");
  const bib = Object.entries({
    title,
    author: authors.join(" and "),
    year,
    howpublished: venue,
    doi: ref,
    url: arxiv
  })
    .filter(([, v]) => v)
    .map(([k, v]) => "  " + k + " = {" + String(v).replace(/[{}]/g, "") + "}")
    .join(",\n");
  const id = title.replace(/[^a-z0-9]/gi, "").slice(0, 18) || "paper";
  const citation =
    format === "BibTeX"
      ? "@misc{" + id + (year ?? "") + ",\n" + bib + "\n}"
      : [
          authors.join(", "),
          title + "[Z/OL]",
          [venue, year].filter(Boolean).join(", "),
          arxiv,
          ref ? "DOI: " + ref : ""
        ]
          .filter(Boolean)
          .join(". ") + ".";
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-lab-teal">导出引用</summary>
      <div className="reader-row">
        <select
          aria-label="引用格式"
          value={format}
          onChange={(e) => {
            setFormat(e.target.value);
            setMessage("");
          }}
        >
          <option>BibTeX</option>
          <option>GB/T 7714 草稿</option>
        </select>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(citation);
              setMessage("已复制");
            } catch {
              setMessage("请手动复制");
            }
          }}
        >
          {message || "复制"}
        </button>
      </div>
      <textarea
        className="w-full bg-transparent"
        readOnly
        rows={7}
        value={citation}
        aria-label="引用内容"
      />
      <p>根据站内元数据生成，请核对原文题名、文献类型和出版信息。</p>
    </details>
  );
}
