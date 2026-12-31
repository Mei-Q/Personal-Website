"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent
} from "react";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  Focus,
  List,
  Minimize,
  Minus,
  Plus,
  RotateCw,
  Search,
  Share2,
  Settings2,
  X,
  ScanText
} from "lucide-react";
import type { ReaderFile, Layer } from "@/lib/types";
import { withBasePath } from "@/lib/utils";
import { PdfReader } from "@/components/blog/pdf-reader";
import { asset, readerUrl, readLocal, saveLocal } from "./storage";
import { useReading } from "./use-reading";
import { Actions } from "@/components/study/actions";
import { Ink, useHighlights, AnnotationPanel } from "./annotations";
import { PageImage } from "./page-image";
import { DocumentView } from "./document-view";
import { Compare } from "./compare";
import { Ocr, Share } from "./tools";
import "./reader.css";

type ReaderProps = { files: ReaderFile[]; title: string; children?: ReactNode };
type Panel = "导航" | "查找" | "笔记" | "分享" | "识别" | "设置" | "";
function Tool({
  label,
  onClick,
  active,
  disabled,
  children
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      title={label}
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function DocumentReader({ files, title, children }: ReaderProps) {
  const [selected, setSelected] = useState(0);
  const root = useRef<HTMLElement>(null);
  const [view, setView] = useState<"inline" | "focus" | "full">("inline");
  const [photo, setPhoto] = useState("");
  const [photoZoom, setPhotoZoom] = useState(100);
  const [photoAngle, setPhotoAngle] = useState(0);
  const file = files[selected] ?? files[0];
  function select(index: number) {
    setSelected(index);
    const url = new URL(location.href);
    url.searchParams.set("file", files[index].key);
    for (const key of ["page", "pos", "find"]) url.searchParams.delete(key);
    url.hash = "";
    history.replaceState(history.state, "", url);
  }
  useEffect(() => {
    function init() {
      const key = new URLSearchParams(location.search).get("file");
      const i = files.findIndex((f) => f.key === key);
      if (i >= 0) {
        setSelected(i);
        root.current?.scrollIntoView({ behavior: "instant" });
      }
    }
    const id = requestAnimationFrame(init);
    function sync() {
      setView(document.fullscreenElement === root.current ? "full" : "inline");
    }
    document.addEventListener("fullscreenchange", sync);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("fullscreenchange", sync);
    };
  }, [files]);
  useEffect(() => {
    if (view === "inline" && !photo) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    root.current
      ?.querySelector<HTMLElement>(".reader-session")
      ?.focus({ preventScroll: true });
    function esc(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") {
        if (photo) setPhoto("");
        else if (document.fullscreenElement) void document.exitFullscreen();
        else setView("inline");
      }
    }
    document.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", esc);
    };
  }, [view, photo]);
  async function changeView(target: "focus" | "full") {
    if (document.fullscreenElement) await document.exitFullscreen();
    if (view === target) {
      setView("inline");
      return;
    }
    if (target === "full" && root.current?.requestFullscreen) {
      try {
        await root.current.requestFullscreen();
        setView("full");
        return;
      } catch {
        /* CSS fallback */
      }
    }
    setView(target === "full" ? "full" : "focus");
  }
  if (!file) return null;
  return (
    <section
      ref={root}
      tabIndex={-1}
      aria-label="文档阅读窗口"
      id="reader"
      className={
        "reader " +
        (view !== "inline" ? "reader-expanded " : "") +
        (file.article ? "reader-body" : "")
      }
      onClick={(e) => {
        if (
          e.target instanceof HTMLImageElement &&
          e.target.closest(".reader-article") &&
          !e.target.closest("a")
        ) {
          setPhoto(e.target.src);
          setPhotoZoom(100);
          setPhotoAngle(0);
        }
      }}
    >
      <Session
        key={file.key}
        file={file}
        expanded={view !== "inline"}
        changeView={changeView}
        header={
          <>
            <div className="reader-name">
              <span>文档阅读窗口</span>
              {files.length > 1 ? (
                <select
                  aria-label="切换文件"
                  value={selected}
                  onChange={(e) => select(Number(e.target.value))}
                >
                  {files.map((f, i) => (
                    <option key={f.key} value={i}>
                      {f.article ? "正文 · " : ""}
                      {f.label}
                    </option>
                  ))}
                </select>
              ) : !file.article ? (
                <strong title={file.label}>{file.label}</strong>
              ) : null}
            </div>
            <Compare key={file.key} files={files} active={file} />
            <Tool
              label={view === "focus" ? "退出专注阅读" : "专注阅读"}
              onClick={() => changeView("focus")}
              active={view === "focus"}
            >
              <Focus />
            </Tool>
            <Tool
              label={view === "full" ? "退出全屏" : "全屏阅读"}
              onClick={() => changeView("full")}
            >
              {view === "full" ? <Minimize /> : <Expand />}
              <span>{view === "full" ? "退出" : "全屏"}</span>
            </Tool>
          </>
        }
      >
        {children}
      </Session>
      {photo && (
        <div
          className="reader-lightbox"
          role="dialog"
          aria-label={title + " 图片预览"}
          aria-modal="true"
        >
          <div className="reader-row">
            <button onClick={() => setPhotoZoom(Math.max(50, photoZoom - 25))}>
              缩小
            </button>
            <button onClick={() => setPhotoZoom(photoZoom + 25)}>放大</button>
            <button onClick={() => setPhotoAngle(photoAngle + 90)}>旋转</button>
            <a href={photo} target="_blank" rel="noreferrer">
              原图
            </a>
            <button onClick={() => setPhoto("")}>关闭</button>
          </div>
          <div
            className="reader-photo-scroll"
            onWheel={(e) =>
              setPhotoZoom((v) =>
                Math.min(500, Math.max(50, v - Math.sign(e.deltaY) * 10))
              )
            }
            onPointerMove={(e) => {
              if (e.buttons === 1 && e.pointerType === "mouse")
                e.currentTarget.scrollBy(-e.movementX, -e.movementY);
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              draggable={false}
              src={photo}
              alt={title}
              style={{
                width: photoZoom + "%",
                transform: "rotate(" + photoAngle + "deg)"
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}

function usePreference(name: string, fallback: string) {
  const key = "lab:typography:" + name;
  const [value, set] = useState(fallback);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const stored = readLocal(key, fallback);
      if (typeof stored === "string") set(stored);
    });
    return () => cancelAnimationFrame(id);
  }, [key, fallback]);
  return [
    value,
    (next: string) => {
      set(next);
      saveLocal(key, next);
    }
  ] as const;
}

function Session({
  file,
  header,
  expanded,
  changeView,
  children
}: {
  file: ReaderFile;
  header: ReactNode;
  expanded: boolean;
  changeView: (mode: "full" | "focus") => void;
  children?: ReactNode;
}) {
  const [source, setSource] = useState(false);
  const r = useReading(file, expanded, source);
  const { page, total, go, mode, angle, zoom, scale, rotate, scroll } = r;
  const [layers, setLayers] = useState<Layer[]>([]);
  const [panel, setPanel] = useState<Panel>("");
  const [query, setQuery] = useState("");
  const [note, setNote] = useState("");
  const [fit, setFit] = useState(false);
  const [notice, setNotice] = useState("");
  const [link, setLink] = useState("");
  const [original, setOriginal] = useState(false);
  const [tone, setTone] = usePreference("tone", "");
  const [leading, setLeading] = usePreference("leading", "1.85");
  const [font, setFont] = usePreference("font", "");
  const [column, setColumn] = usePreference("column", "100%");
  const [headings, setHeadings] = useState<string[]>([]);
  const [textMatches, setTextMatches] = useState<Range[]>([]);
  const [matchIndex, setMatchIndex] = useState(-1);
  const [layerError, setLayerError] = useState(false);
  const pointer = useRef<{
    x: number;
    y: number;
    distance: number;
    zoom: number;
  }>(null);
  const href = withBasePath(file.href);
  const img = file.preview?.kind === "image";
  const pdf = file.type?.toUpperCase() === "PDF" || !!total;
  const free = file.article && !expanded && !source;
  const plain = !pdf && !img;
  const download = file.href.startsWith("/") && !file.href.startsWith("//");
  const label = file.type ?? "文件";
  const search = panel === "查找" ? query.trim().toLowerCase() : "";
  const found = search
    ? layers.flatMap((l, i) => {
        const text = l.runs.map((run) => run[0]).join("");
        const start = text.toLowerCase().indexOf(search);
        return start < 0
          ? []
          : [
              {
                p: i + 1,
                excerpt: text.slice(Math.max(0, start - 14), start + 40),
                count: text.toLowerCase().split(search).length - 1
              }
            ];
      })
    : [];
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const params = new URLSearchParams(location.search);
      if (params.get("file") === file.key && params.get("find")) {
        setQuery(params.get("find")!);
        setPanel("查找");
      }
    });
    return () => cancelAnimationFrame(id);
  }, [file]);
  const searching = panel === "查找";
  useEffect(() => {
    if (!total || !searching || layers.length) return;
    const ctl = new AbortController();
    fetch(asset(file, "layers.json"), { signal: ctl.signal, priority: "low" })
      .then((res) => {
        if (!res.ok) throw Error();
        return res.json();
      })
      .then((data: Layer[]) => {
        const checked = readLocal<Record<string, { id: string; text: string }>>(
          "lab:ocr-reviewed",
          {}
        );
        data.forEach((l, i) => {
          const c = checked[file.key + "#" + (i + 1)];
          if (c?.id === file.preview?.id && c?.text)
            l.runs.push([c.text, 0, 0, 0, 0, 0]);
        });
        setLayers(data);
      })
      .catch(() => {
        if (!ctl.signal.aborted) setLayerError(true);
      });
    return () => {
      ctl.abort();
    };
  }, [file, total, searching, layers.length]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    const box = scroll.current;
    if (!box || !plain) return;
    const update = () => {
      setHeadings(
        [...box.querySelectorAll("h1,h2,h3,h4")].map(
          (el) => el.textContent ?? ""
        )
      );
      const ranges: Range[] = [];
      if (search) {
        const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        for (
          let node = walker.nextNode();
          node && ranges.length < 500;
          node = walker.nextNode()
        ) {
          const text = node.textContent?.toLowerCase() ?? "";
          for (
            let i = text.indexOf(search);
            i >= 0 && ranges.length < 500;
            i = text.indexOf(search, i + search.length)
          ) {
            const range = new Range();
            range.setStart(node, i);
            range.setEnd(node, i + search.length);
            ranges.push(range);
          }
        }
      }
      setTextMatches(ranges);
      setMatchIndex(-1);
      if (typeof Highlight !== "undefined")
        CSS.highlights.set("reader-find", new Highlight(...ranges));
    };
    const id = requestAnimationFrame(update);
    const observer = new MutationObserver(update);
    observer.observe(box, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(id);
      observer.disconnect();
      CSS.highlights?.delete("reader-find");
    };
  }, [plain, scroll, search, source]);
  function toggle(name: Panel) {
    if (name === "分享") {
      const url = new URL(
        readerUrl(location.pathname, file.key, total ? page : undefined),
        location.origin
      );
      if (!total) url.searchParams.set("pos", r.fraction.toFixed(4));
      setLink(url.href);
    }
    setPanel((p) => (p === name ? "" : name));
  }
  function moveMatch(dir: number) {
    if (total && found.length) {
      const next =
        dir > 0
          ? (found.find((m) => m.p > page) ?? found[0])
          : ([...found].reverse().find((m) => m.p < page) ??
            found[found.length - 1]);
      go(next.p);
    } else if (textMatches.length) {
      const i =
        (Math.max(matchIndex, dir > 0 ? -1 : 0) + dir + textMatches.length) %
        textMatches.length;
      setMatchIndex(i);
      const range = textMatches[i];
      const delta =
        range.getBoundingClientRect().top -
        (free
          ? window.innerHeight / 3
          : (scroll.current?.getBoundingClientRect().top ?? 0) + 70);
      (free ? window : scroll.current)?.scrollBy({
        top: delta,
        behavior: "instant"
      });
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }
  function keyDown(e: KeyboardEvent) {
    if (e.key === "Escape" && panel) {
      e.stopPropagation();
      setPanel("");
      return;
    }
    if (
      original ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      (e.target as HTMLElement).closest(
        "input,select,textarea,[contenteditable]"
      )
    )
      return;
    const actions: Record<string, () => void> = {
      f: () => changeView("full"),
      "/": () => toggle("查找"),
      b: () => toggle("笔记"),
      "?": () => toggle("设置"),
      "+": () => scale(zoom + 25),
      "-": () => scale(zoom - 25),
      "0": () => scale(100),
      ...(img || total ? { r: rotate } : {}),
      ...(total
        ? {
            ArrowLeft: () => go(page - 1),
            ArrowRight: () => go(page + 1),
            PageDown: () => go(page + 1),
            PageUp: () => go(page - 1),
            Home: () => go(1),
            End: () => go(total)
          }
        : {})
    };
    const action = actions[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (action) {
      e.preventDefault();
      action();
    }
  }
  function saveMark() {
    const value = {
      revision: file.preview?.id,
      page,
      fraction: r.fraction,
      note: note.trim(),
      time: Date.now()
    };
    const saved = r.changeMarks([value, ...r.marks]);
    setNote("");
    setNotice(saved ? "已保存在当前浏览器" : "浏览器未允许保存");
  }
  const [color, setColor] = useState("#facc15"),
    [tool, setTool] = useState(""),
    [night, setNight] = useState(false),
    [crop, setCrop] = useState(false),
    [hidden, setHidden] = useState(false),
    [speed, setSpeed] = useState(0);
  const ink = panel === "笔记" ? tool : "";
  const [hover, setHover] = useState(0);
  const prior = useRef(1);
  const goBack = () => go(prior.current);
  useEffect(() => {
    return () => {
      prior.current = page;
    };
  }, [page]);
  useHighlights(scroll, r.marks, plain && !source);
  useEffect(() => {
    if (!speed) return;
    const timer = setInterval(() => {
      (free ? window : scroll.current)?.scrollBy({
        top: speed / 10,
        behavior: "instant"
      });
    }, 100);
    return () => clearInterval(timer);
  }, [speed, free, scroll]);
  function addMark(
    p: number,
    style: string,
    points?: number[][],
    quote?: string
  ) {
    const ok = r.changeMarks([
      {
        page: p,
        time: Date.now(),
        note,
        fraction: r.fraction,
        points,
        style,
        quote,
        color,
        revision: file.preview?.id
      },
      ...r.marks
    ]);
    setNotice(ok ? "批注已保存" : "空间不足，请先备份笔记");
    setNote("");
  }
  function highlight(style: string) {
    const sel = getSelection();
    if (
      !sel?.rangeCount ||
      !sel.toString() ||
      !scroll.current?.contains(sel.anchorNode)
    ) {
      setNotice("请在正文中选择文字");
      return;
    }
    const range = sel.getRangeAt(0);
    if (!total) addMark(page, style, undefined, sel.toString());
    else {
      const layer = sel.anchorNode?.parentElement?.closest(
        "svg.reader-layer"
      ) as SVGSVGElement | null;
      if (!layer || !layer.contains(sel.focusNode)) {
        setNotice("请在同一页内选择文字");
        return;
      }
      const p = Number(
        layer.closest<HTMLElement>("[data-sheet]")?.dataset.sheet
      );
      const rect = layer.getBoundingClientRect();
      function project(x: number, y: number) {
        const a = (x - rect.left) / rect.width,
          b = (y - rect.top) / rect.height;
        return (
          angle === 90
            ? [b, 1 - a]
            : angle === 180
              ? [1 - a, 1 - b]
              : angle === 270
                ? [1 - b, a]
                : [a, b]
        ).map((v) => 1000 * v);
      }
      const lines = Array.from(range.getClientRects())
        .filter((q) => q.width && q.height)
        .map((q, i) => ({
          page: p,
          fraction: r.fraction,
          time: Date.now() + i,
          note: i ? "" : note,
          quote: i ? "" : sel.toString(),
          style,
          color,
          points: [project(q.left, q.top), project(q.right, q.bottom)].map(
            (pt, j, arr) =>
              pt.map((_, k) =>
                j
                  ? Math.max(arr[0][k], arr[1][k])
                  : Math.min(arr[0][k], arr[1][k])
              )
          ),
          revision: file.preview?.id
        }));
      if (lines.length) r.changeMarks([...lines, ...r.marks]);
    }
    sel.removeAllRanges();
  }
  const percent = Math.round(total ? (page / total) * 100 : r.fraction * 100);
  const isFallback = pdf && (!total || original);
  const deck = file.preview?.pages ?? [];
  const visiblePage = mode === "spread" ? page - ((page - 1) % 2) : page;
  return (
    <div
      className="reader-session"
      data-reading-position={
        readerUrl("", file.key, total ? page : undefined) +
        (!total ? "&pos=" + r.fraction.toFixed(5) : "")
      }
      onKeyDown={(e) => {
        if (!(e.target as HTMLElement).closest("dialog")) keyDown(e);
      }}
      tabIndex={0}
    >
      {hidden && expanded && (
        <button
          className="absolute right-4 top-2 z-10"
          onClick={() => setHidden(false)}
        >
          显示工具栏
        </button>
      )}
      <div className="reader-controls" hidden={hidden && expanded}>
        <div className="reader-row reader-title">{header}</div>
        {!isFallback && (
          <div className="reader-row reader-actions">
            {!img && (
              <Tool
                label="目录与缩略图"
                active={panel === "导航"}
                onClick={() => toggle("导航")}
              >
                <List />
              </Tool>
            )}
            {!!total && (
              <div className="reader-row reader-pager">
                <Tool
                  label="上一页"
                  disabled={page <= 1}
                  onClick={() => go(page - 1)}
                >
                  <ChevronLeft />
                </Tool>
                <input
                  aria-label="跳转到页码"
                  inputMode="numeric"
                  key={page}
                  defaultValue={page}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  onBlur={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isInteger(n) && n > 0 && n <= total) go(n);
                    else e.target.value = String(page);
                  }}
                />
                <span>/ {total}</span>
                <Tool
                  label="下一页"
                  disabled={page >= total}
                  onClick={() => go(page + 1)}
                >
                  <ChevronRight />
                </Tool>
              </div>
            )}
            {/^(MDX?|TXT)$/.test(label) &&
              file.preview &&
              (file.article || label === "MD") && (
                <button onClick={() => setSource(!source)}>
                  {source ? "阅读视图" : "查看源码"}
                </button>
              )}
            <div className="reader-row reader-scale">
              <Tool
                label="缩小"
                disabled={zoom <= 50}
                onClick={() => {
                  setFit(false);
                  scale(zoom - 25);
                }}
              >
                <Minus />
              </Tool>
              <Tool
                label="适应宽度"
                onClick={() => {
                  setFit(false);
                  scale(100);
                }}
              >
                {fit ? "整页" : zoom + "%"}
              </Tool>
              <Tool
                label="放大"
                disabled={zoom >= 350}
                onClick={() => {
                  setFit(false);
                  scale(zoom + 25);
                }}
              >
                <Plus />
              </Tool>
            </div>
            {(total > 0 || img) && (
              <Tool label="顺时针旋转" onClick={rotate}>
                <RotateCw />
              </Tool>
            )}
            {!img && (
              <Tool
                label="文档内搜索"
                active={panel === "查找"}
                onClick={() => toggle("查找")}
              >
                <Search />
              </Tool>
            )}
            <Tool
              label="书签与笔记"
              active={panel === "笔记"}
              onClick={() => toggle("笔记")}
            >
              <Bookmark />
            </Tool>
            {total > 0 && (
              <Tool
                label="识别本页文字"
                active={panel === "识别"}
                onClick={() => toggle("识别")}
              >
                <ScanText />
              </Tool>
            )}
            <Tool label="分享阅读位置" onClick={() => toggle("分享")}>
              <Share2 />
            </Tool>
            <Tool label="阅读设置" onClick={() => toggle("设置")}>
              <Settings2 />
            </Tool>
          </div>
        )}
        {panel && panel !== "导航" && (
          <div className="reader-panel">
            <div className="reader-row">
              <strong>{panel === "笔记" ? "本地书签与笔记" : panel}</strong>
              <Tool label="关闭面板" onClick={() => setPanel("")}>
                <X />
              </Tool>
            </div>
            {panel === "设置" && (
              <>
                <Actions
                  file={file}
                  url={
                    readerUrl("", file.key, total ? page : undefined) +
                    (!total ? "&pos=" + r.fraction : "")
                  }
                />
                <div className="reader-row">
                  <select
                    aria-label="自动滚动"
                    value={speed}
                    onChange={(e) => setSpeed(+e.target.value)}
                  >
                    {[0, 15, 35, 65].map((v) => (
                      <option key={v} value={v}>
                        {v ? v + " px/s" : "停止滚动"}
                      </option>
                    ))}
                  </select>
                  {pdf && (
                    <>
                      <button onClick={() => setNight(!night)}>
                        {night ? "原色" : "PDF 夜读"}
                      </button>
                      <button onClick={() => setCrop(!crop)}>
                        {crop ? "还原页边" : "缩窄页边"}
                      </button>
                      <a href={href} target="_blank" rel="noopener">
                        打开原件打印
                      </a>
                    </>
                  )}
                  {expanded && (
                    <button
                      onClick={() => {
                        setPanel("");
                        setHidden(true);
                      }}
                    >
                      隐藏工具栏
                    </button>
                  )}
                </div>
              </>
            )}
            {panel === "设置" && (
              <>
                {!!total && (
                  <div className="reader-row">
                    <select
                      value={mode}
                      aria-label="阅读模式"
                      onChange={(e) => {
                        r.setMode(e.target.value);
                        go(page);
                      }}
                    >
                      <option value="continuous">连续滚动</option>
                      <option value="single">单页</option>
                      <option value="spread">双页</option>
                    </select>
                    <button
                      onClick={() => {
                        setFit(!fit);
                        scale(100);
                      }}
                    >
                      {fit ? "适应宽度" : "适应整页"}
                    </button>
                    <button
                      onClick={() => {
                        setOriginal(true);
                        setPanel("");
                        scroll.current?.scrollTo(0, 0);
                      }}
                    >
                      原件高清模式
                    </button>
                  </div>
                )}
                {plain && (
                  <div className="reader-row">
                    <select
                      aria-label="背景"
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                    >
                      <option value="">跟随主题</option>
                      <option value="sepia">暖纸</option>
                      <option value="green">护眼绿</option>
                      <option value="night">夜读</option>
                    </select>
                    <select
                      aria-label="阅读字体"
                      value={font}
                      onChange={(e) => setFont(e.target.value)}
                    >
                      <option value="">默认字体</option>
                      <option value="serif">衬线</option>
                      <option value="sans-serif">无衬线</option>
                      <option value="monospace">等宽</option>
                    </select>
                    <select
                      aria-label="行距"
                      value={leading}
                      onChange={(e) => setLeading(e.target.value)}
                    >
                      {["1.5", "1.85", "2.2"].map((v) => (
                        <option key={v} value={v}>
                          {v} 倍行距
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="栏宽"
                      value={column}
                      onChange={(e) => setColumn(e.target.value)}
                    >
                      <option value="100%">全宽</option>
                      <option value="42rem">窄栏</option>
                      <option value="54rem">标准栏</option>
                    </select>
                  </div>
                )}
                <p>
                  F 全屏 · Esc 退出 · / 查找 · B 书签 · + / − 缩放 · 0 复位 · ?
                  帮助
                </p>
                {!!total && (
                  <p>← → 或 Page Up / Down 翻页 · Home / End 首尾页 · R 旋转</p>
                )}
              </>
            )}
            {panel === "分享" && <Share url={link} />}
            {panel === "识别" && (
              <Ocr key={page} page={page} file={file} angle={angle} />
            )}
            {panel === "笔记" && (
              <>
                <textarea
                  rows={2}
                  aria-label="阅读笔记"
                  value={note}
                  placeholder="添加笔记，留空仅保存位置"
                  onChange={(e) => setNote(e.target.value)}
                />
                <button onClick={saveMark}>保存当前位置</button>
                <AnnotationPanel
                  file={file}
                  marks={r.marks}
                  mode={ink}
                  setMode={setTool}
                  color={color}
                  setColor={setColor}
                  highlight={highlight}
                />
                {r.marks.some(
                  (m) => m.revision && m.revision !== file.preview?.id
                ) && <p>资料已更新，请核对旧版批注位置。</p>}
                {r.marks.map((m, i) => (
                  <div className="reader-row" key={m.time}>
                    <button
                      onClick={() => {
                        go(m.page, m.fraction);
                        setPanel("");
                      }}
                    >
                      {total
                        ? "第 " + m.page + " 页"
                        : Math.round(m.fraction * 100) + "%"}{" "}
                      · {m.note || m.quote || m.style || "书签"}
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("移除此条本地书签及笔记？"))
                          r.changeMarks(r.marks.filter((_, j) => j !== i));
                      }}
                    >
                      移除
                    </button>
                  </div>
                ))}
              </>
            )}
            {panel === "查找" && (
              <>
                <div className="reader-row">
                  <input
                    autoFocus
                    placeholder="搜索文档内容"
                    aria-label="文档关键词"
                    value={query}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") moveMatch(e.shiftKey ? -1 : 1);
                    }}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <button onClick={() => moveMatch(-1)}>
                    {total ? "上一匹配页" : "上一处"}
                  </button>
                  <button onClick={() => moveMatch(1)}>
                    {total ? "下一匹配页" : "下一处"}
                  </button>
                  <span>
                    {total
                      ? found.reduce((sum, m) => sum + m.count, 0) +
                        " 处 · " +
                        found.length +
                        " 页"
                      : textMatches.length + " 处"}
                  </span>
                </div>
                {total > 0 && !layers.some((l) => l.runs.length) && (
                  <p>
                    {layerError
                      ? "文字层加载失败"
                      : layers.length
                        ? "没有文字层，请使用本页 OCR 识别。"
                        : "正在加载文字层…"}
                  </p>
                )}
                {found.map((m) => (
                  <button key={m.p} onClick={() => go(m.p)}>
                    第 {m.p} 页 · {m.excerpt}
                  </button>
                ))}
              </>
            )}
          </div>
        )}
        {r.resume && (
          <div className="reader-row reader-panel">
            <span>
              上次读到
              {total
                ? "第 " + r.resume.page + " 页"
                : Math.round(r.resume.fraction * 100) + "%"}
            </span>
            <button onClick={() => go(r.resume!.page, r.resume!.fraction)}>
              继续阅读
            </button>
            <button onClick={() => go(1)}>从头阅读</button>
          </div>
        )}
        {notice && (
          <div role="status" className="reader-panel">
            {notice}
          </div>
        )}
      </div>
      <div className={"reader-stage " + (free ? "free" : "")}>
        {panel === "导航" && (
          <nav aria-label="文档导航" className="reader-nav">
            <button onClick={() => setPanel("")}>收起目录</button>
            {file.preview?.outline?.map((item, i) => (
              <button
                key={i}
                style={{ paddingLeft: 8 + item.depth * 8 }}
                onClick={() => {
                  go(item.page);
                  if (matchMedia("(max-width:700px)").matches) setPanel("");
                }}
              >
                {item.title}
              </button>
            ))}
            {headings.map((title, i) => (
              <button
                key={i}
                onClick={() => {
                  setPanel("");
                  requestAnimationFrame(() =>
                    scroll.current
                      ?.querySelectorAll("h1,h2,h3,h4")
                      [i]?.scrollIntoView()
                  );
                }}
              >
                {title}
              </button>
            ))}
            {!headings.length && !total && <span>没有章节标题</span>}
            {deck.map((_, i) => (
              <button
                key={i}
                className="reader-thumb"
                aria-current={i + 1 === page}
                onClick={() => {
                  go(i + 1);
                  if (matchMedia("(max-width:700px)").matches) setPanel("");
                }}
              >
                <PageImage
                  file={file}
                  page={i + 1}
                  angle={angle}
                  zoom={100}
                  fit={false}
                  current={false}
                  query=""
                  go={go}
                  thumb
                />
                {i + 1}
              </button>
            ))}
          </nav>
        )}
        <div
          ref={scroll}
          onDoubleClick={() => {
            if (total && !ink && !getSelection()?.toString())
              scale(zoom === 100 ? 150 : 100);
          }}
          className={
            "reader-scroll " +
            (night ? "night-pdf " : "") +
            (crop ? "crop-pdf " : "") +
            (plain ? "reader-text " : "") +
            tone
          }
          onTouchStart={(e) => {
            const a = e.touches[0],
              b = e.touches[1];
            pointer.current = {
              x: a.clientX,
              y: a.clientY,
              zoom,
              distance: b
                ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
                : 0
            };
          }}
          onTouchEnd={(e) => {
            const start = pointer.current;
            if (!start) return;
            const end = e.changedTouches[0];
            if (start.distance && e.touches.length) {
              const a = e.touches[0];
              scale(
                Math.round(
                  (start.zoom *
                    Math.hypot(
                      a.clientX - end.clientX,
                      a.clientY - end.clientY
                    )) /
                    start.distance /
                    5
                ) * 5
              );
            } else if (
              total &&
              mode !== "continuous" &&
              zoom <= 100 &&
              Math.abs(start.x - end.clientX) > 65 &&
              Math.abs(start.y - end.clientY) < 45
            )
              go(page + Math.sign(start.x - end.clientX));
            pointer.current = null;
          }}
        >
          {isFallback ? (
            <>
              {total > 0 && (
                <button
                  onClick={() => {
                    setOriginal(false);
                    go(page);
                  }}
                >
                  返回快速阅读
                </button>
              )}
              <PdfReader
                href={href}
                rotation={angle}
                initialPage={page}
                onPage={r.setPage}
              />
            </>
          ) : total ? (
            <div
              className={"reader-deck " + mode}
              style={{ width: zoom + "%" }}
            >
              {deck.map((_, i) =>
                mode === "continuous" ||
                i + 1 === visiblePage ||
                (mode === "spread" && i === visiblePage) ? (
                  <PageImage
                    key={i}
                    file={file}
                    page={i + 1}
                    overlay={
                      ink ||
                      r.marks.some((m) => m.page === i + 1 && m.points) ? (
                        <Ink
                          marks={r.marks.filter((m) => m.page === i + 1)}
                          mode={ink}
                          color={color}
                          add={(pts) => addMark(i + 1, tool, pts)}
                        />
                      ) : null
                    }
                    current={page === i + 1}
                    angle={angle}
                    zoom={zoom}
                    layer={
                      layers[i]
                        ? {
                            ...layers[i],
                            runs: layers[i].runs.filter((v) => v[3] > 0)
                          }
                        : undefined
                    }
                    query={search}
                    go={go}
                    fit={fit}
                  />
                ) : null
              )}
            </div>
          ) : (
            <div
              style={{
                fontFamily: font,
                maxWidth: column,
                margin: "auto",
                lineHeight: leading
              }}
            >
              <DocumentView
                file={file}
                zoom={zoom}
                angle={angle}
                source={source}
                notify={setNotice}
              >
                {children}
              </DocumentView>
            </div>
          )}
        </div>
      </div>
      {total > 0 && !isFallback && !(hidden && expanded) && (
        <div className="reader-row relative px-3">
          <button onClick={goBack}>返回前页</button>
          <input
            type="range"
            aria-label="阅读进度"
            className="min-w-0 flex-1 accent-teal-700"
            min={1}
            max={total}
            value={hover || page}
            onChange={(e) => {
              setHover(+e.target.value);
              go(+e.target.value);
            }}
            onPointerUp={() => setHover(0)}
            onKeyUp={() => setHover(0)}
            onBlur={() => setHover(0)}
          />
          {hover > 0 && (
            <span
              className="absolute bottom-full left-1/2 z-10 w-24 bg-white p-1 text-center text-black"
              style={{
                backgroundImage:
                  "url(" + asset(file, "t" + hover + ".webp") + ")",
                backgroundSize: "contain",
                backgroundRepeat: "no-repeat",
                paddingTop: 132
              }}
            >
              {hover}
            </span>
          )}
        </div>
      )}
      <div className="reader-row reader-foot">
        <span>
          {label} · {file.size} {file.version} {isFallback ? "" : percent + "%"}
        </span>
        <a href={href} target="_blank" rel="noreferrer">
          打开原文件
        </a>
        {download && (
          <a href={href} download>
            <Download /> 下载 {label}
          </a>
        )}
      </div>
    </div>
  );
}
