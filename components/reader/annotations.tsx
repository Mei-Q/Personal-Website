"use client";
import { useRef, useState, useEffect, type RefObject } from "react";
import { asset, type Mark } from "./storage";
import { download } from "@/components/study/library";
import type { ReaderFile } from "@/lib/types";
function paint(ctx: CanvasRenderingContext2D, marks: Mark[]) {
  ctx.save();
  ctx.scale(ctx.canvas.width / 1000, ctx.canvas.height / 1000);
  for (const m of marks) {
    if (!m.points?.length) continue;
    const pts = m.points;
    const [x, y] = pts[0],
      [a, b] = pts.at(-1)!;
    ctx.strokeStyle = ctx.fillStyle = m.color || "#facc15";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (m.style === "笔") {
      for (const p of pts) ctx.lineTo(p[0], p[1]);
      ctx.stroke();
    } else if (m.style === "下划线" || m.style === "删除线") {
      const v = m.style === "下划线" ? b : (y + b) / 2;
      ctx.moveTo(x, v);
      ctx.lineTo(a, v);
      ctx.stroke();
    } else {
      ctx.globalAlpha = 0.38;
      ctx.fillRect(x, y, a - x, b - y);
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}
export function Ink({
  marks,
  mode,
  add,
  color
}: {
  marks: Mark[];
  mode: string;
  add: (points: number[][]) => void;
  color: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [path, set] = useState<number[][]>([]);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, 1200, 1200);
    paint(ctx, [
      ...marks,
      {
        page: 1,
        fraction: 0,
        time: 0,
        points: path,
        style: mode,
        color,
        note: ""
      }
    ]);
  }, [marks, path, color, mode]);
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const t = e.currentTarget;
    return [
      (1000 * e.nativeEvent.offsetX) / t.clientWidth,
      (1000 * e.nativeEvent.offsetY) / t.clientHeight
    ];
  }
  return (
    <canvas
      ref={ref}
      width={1200}
      height={1200}
      className="absolute inset-0 h-full w-full"
      style={{
        pointerEvents: mode ? "auto" : "none",
        touchAction: "none",
        cursor: "crosshair"
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        set([point(e)]);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          set([...path, point(e)]);
      }}
      onPointerCancel={() => set([])}
      onPointerUp={(e) => {
        if (path.length && e.isPrimary) add([...path, point(e)]);
        set([]);
      }}
    />
  );
}
export function useHighlights(
  box: RefObject<HTMLDivElement | null>,
  marks: Mark[],
  plain: boolean
) {
  useEffect(() => {
    if (!plain || !box.current || typeof Highlight === "undefined") return;
    const root = box.current;
    function draw() {
      const groups: Record<string, Range[]> = {};
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes: Node[] = [];
      let text = "";
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        nodes.push(n);
        text += n.textContent;
      }
      for (const m of marks) {
        if (!m.quote) continue;
        const start = text.indexOf(m.quote);
        if (start < 0) continue;
        let offset = 0;
        const range = new Range();
        for (const n of nodes) {
          const end = offset + (n.textContent?.length || 0);
          if (start >= offset && start < end) range.setStart(n, start - offset);
          if (start + m.quote.length <= end) {
            range.setEnd(n, start + m.quote.length - offset);
            break;
          }
          offset = end;
        }
        const k =
          m.style === "下划线"
            ? "under"
            : m.style === "删除线"
              ? "strike"
              : m.color === "#38bdf8"
                ? "blue"
                : m.color === "#f472b6"
                  ? "pink"
                  : "yellow";
        (groups[k] ??= []).push(range);
      }
      for (const k of ["yellow", "pink", "blue", "under", "strike"])
        CSS.highlights.set("note-" + k, new Highlight(...(groups[k] || [])));
    }
    draw();
    const o = new MutationObserver(draw);
    o.observe(root, { subtree: true, childList: true });
    return () => {
      o.disconnect();
      for (const k of ["yellow", "pink", "blue", "under", "strike"])
        CSS.highlights.delete("note-" + k);
    };
  }, [box, marks, plain]);
}
export function AnnotationPanel({
  file,
  marks,
  mode,
  setMode,
  color,
  setColor,
  highlight
}: {
  file: ReaderFile;
  marks: Mark[];
  mode: string;
  setMode: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
  highlight: (style: string) => void;
}) {
  const [status, set] = useState("");
  const busy = useRef(false);
  async function exportPdf() {
    if (busy.current) return;
    busy.current = true;
    try {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.create();
      for (const [i, [w, h]] of (file.preview?.pages || []).entries()) {
        set("合成第 " + (i + 1) + " 页…");
        const img = new Image();
        img.src = asset(file, i + 1 + ".webp");
        await img.decode();
        const cv = document.createElement("canvas");
        cv.width = img.width;
        cv.height = img.height;
        const ctx = cv.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        paint(
          ctx,
          marks.filter((m) => m.page === i + 1)
        );
        const page = pdf.addPage([w, h]);
        page.drawImage(await pdf.embedJpg(cv.toDataURL("image/jpeg", 0.88)), {
          x: 0,
          y: 0,
          width: w,
          height: h
        });
      }
      download(
        "批注-" + file.label,
        new Blob([new Uint8Array(await pdf.save())], {
          type: "application/pdf"
        })
      );
      set("已生成图像版 PDF，文字笔记可另存为 Markdown");
    } catch {
      set("导出失败，请检查分页资源和可用内存");
    } finally {
      busy.current = false;
    }
  }
  return (
    <div className="reader-row">
      {["#facc15", "#38bdf8", "#f472b6"].map((c, i) => (
        <button
          key={c}
          aria-label={["黄色", "蓝色", "粉色"][i]}
          style={{ background: c, color: "#111" }}
          onClick={() => setColor(c)}
        >
          {color === c ? "✓" : "　"}
        </button>
      ))}
      {["高亮", "下划线", "删除线"].map((k) => (
        <button
          key={k}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => highlight(k)}
        >
          {k}
        </button>
      ))}
      {file.preview?.kind === "pdf" && (
        <>
          {["框选", "笔"].map((k) => (
            <button
              key={k}
              aria-pressed={mode === k}
              onClick={() => setMode(mode === k ? "" : k)}
            >
              {k}
            </button>
          ))}
          <button onClick={exportPdf}>导出批注 PDF</button>
        </>
      )}
      <button
        onClick={() =>
          download(
            "笔记.md",
            "# " +
              file.label +
              "\n\n" +
              marks
                .map(
                  (m) =>
                    "第 " +
                    m.page +
                    " 页 · " +
                    [m.style, m.quote, m.note].filter(Boolean).join(" ")
                )
                .join("\n\n")
          )
        }
      >
        导出笔记
      </button>
      <span>
        {status ||
          (mode ? "拖动绘制，再次点击工具可退出" : "选中文字后点击标记样式")}
      </span>
    </div>
  );
}
