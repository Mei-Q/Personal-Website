"use client";

import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { withBasePath } from "@/lib/utils";

const assets = withBasePath("/pdfjs/");
const button =
  "rounded p-2 hover:bg-[rgb(var(--muted))] focus-visible:ring-2 focus-visible:ring-lab-teal disabled:opacity-40";

export function PdfReader({
  href,
  rotation,
  initialPage = 1,
  onPage
}: {
  href: string;
  rotation: number;
  initialPage?: number;
  onPage?: (page: number) => void;
}) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(initialPage);
  useEffect(() => {
    onPage?.(page);
  }, [page, onPage]);
  const [angle, setAngle] = useState(rotation);
  const [zoom, setZoom] = useState(100);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [attempt, setAttempt] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;
    let task: PDFDocumentLoadingTask | undefined;
    async function open() {
      // Load PDF.js only for original-file mode or when no page images exist.
      const lib: typeof import("pdfjs-dist") = await import(
        /* webpackIgnore: true */ `${assets}pdf.min.js`
      );
      if (!active) return;
      lib.GlobalWorkerOptions.workerSrc = assets + "pdf.worker.min.js";
      task = lib.getDocument({
        url: href,
        cMapUrl: assets + "cmaps/",
        cMapPacked: true,
        standardFontDataUrl: assets + "standard_fonts/",
        wasmUrl: assets + "wasm/",
        iccUrl: assets + "iccs/"
      });
      const doc = await task.promise;
      if (active) setPdf(doc);
    }
    open().catch(() => {
      if (active) setStatus("error");
    });
    return () => {
      active = false;
      void task?.destroy();
    };
  }, [href, attempt]);

  useEffect(() => {
    if (!pdf) return;
    let active = true;
    let cancel: (() => void) | undefined;
    async function draw(doc: PDFDocumentProxy) {
      const sheet = await doc.getPage(page);
      const target = canvas.current;
      if (!active || !target) return;
      setStatus("loading");
      const rotation = (sheet.rotate + angle) % 360;
      const base = sheet.getViewport({ scale: 1, rotation });
      const scale = Math.min(
        (16 * zoom) / base.width,
        3200 / Math.max(base.width, base.height)
      );
      const viewport = sheet.getViewport({ scale, rotation });
      target.width = Math.ceil(viewport.width);
      target.height = Math.ceil(viewport.height);
      target.parentElement?.scrollTo(0, 0);
      const render = sheet.render({ canvas: target, viewport });
      cancel = () => render.cancel();
      await render.promise;
      if (active) {
        sheet.cleanup();
        setStatus("ready");
      }
    }
    draw(pdf).catch(() => {
      if (active) setStatus("error");
    });
    return () => {
      active = false;
      cancel?.();
    };
  }, [pdf, page, angle, zoom]);

  return (
    <div className="rounded-md border border-[rgb(var(--border))] text-sm">
      <div className="flex flex-wrap items-center justify-between gap-1 px-1 py-1.5">
        <div className="flex items-center">
          <button
            className={button}
            aria-label="上一页"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <input
            key={page}
            aria-label="跳转到页码"
            className="w-12 rounded border border-[rgb(var(--border))] bg-transparent p-1 text-center"
            disabled={!pdf}
            inputMode="numeric"
            defaultValue={page}
            onFocus={(event) => event.target.select()}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            onBlur={(event) => {
              const next = Number(event.target.value);
              if (
                pdf &&
                Number.isInteger(next) &&
                next >= 1 &&
                next <= pdf.numPages
              )
                setPage(next);
              else event.target.value = String(page);
            }}
          />
          <span className="ml-2">/ {pdf?.numPages ?? "…"}</span>
          <button
            className={button}
            aria-label="下一页"
            disabled={!pdf || page >= pdf.numPages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="flex items-center">
          <button
            className={button}
            aria-label="缩小"
            disabled={zoom <= 75}
            onClick={() => setZoom(zoom - 25)}
          >
            <ZoomOut size={16} />
          </button>
          <button
            className={button}
            aria-label="适应宽度"
            onClick={() => setZoom(100)}
          >
            {zoom}%
          </button>
          <button
            className={button}
            aria-label="放大"
            disabled={zoom >= 250}
            onClick={() => setZoom(zoom + 25)}
          >
            <ZoomIn size={16} />
          </button>
          <button
            className={button}
            aria-label="顺时针旋转"
            onClick={() => setAngle((angle + 90) % 360)}
          >
            <RotateCw size={16} />
          </button>
        </div>
      </div>
      <div role="status" className="relative text-center">
        {status === "loading" && (
          <p className="absolute inset-x-0 top-0 p-3">正在加载第 {page} 页…</p>
        )}
        {status === "error" && (
          <p className="p-4">
            预览失败，请打开原文件或下载阅读。
            <button
              className="underline"
              onClick={() => {
                setPdf(undefined);
                setStatus("loading");
                setAttempt(attempt + 1);
              }}
            >
              重新加载
            </button>
          </p>
        )}
      </div>
      <div
        hidden={status === "error"}
        className="min-h-32 max-h-[80vh] overflow-auto bg-[rgb(var(--muted))]"
      >
        <canvas
          ref={canvas}
          aria-label={`PDF 第 ${page} 页`}
          className="mx-auto h-auto max-w-none bg-white"
          style={{
            width: `${zoom}%`,
            visibility: status === "ready" ? "visible" : "hidden"
          }}
        />
      </div>
    </div>
  );
}
