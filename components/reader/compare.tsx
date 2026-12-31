import { useRef, useState } from "react";
import type { ReaderFile } from "@/lib/types";
import { PageImage } from "./page-image";
import { DocumentView } from "./document-view";

export function Compare({
  files,
  active
}: {
  files: ReaderFile[];
  active: ReaderFile;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, show] = useState(false);
  const [ids, setIds] = useState([0, 1]);
  const [pages, setPages] = useState([1, 1]);
  const [lock, sync] = useState(false);
  const [zoom, scale] = useState(100);
  const [message, notify] = useState("");
  const panes = useRef<(HTMLDivElement | null)[]>([]);
  const candidates = files.filter((f) =>
    ["pdf", "document", "code"].includes(f.preview?.kind || "")
  );
  if (candidates.length < 2) return null;
  const count = (i: number) => candidates[ids[i]].preview?.pages?.length || 1;
  function reset() {
    setPages([1, 1]);
    panes.current.forEach((p) => p?.scrollTo(0, 0));
  }
  function move(i: number, n: number) {
    setPages(
      pages.map((p, j) =>
        i === j || lock ? Math.min(count(j), Math.max(1, n)) : p
      )
    );
    panes.current.forEach((p, j) => {
      if (i === j || lock) p?.scrollTo(0, 0);
    });
  }
  return (
    <>
      <button
        type="button"
        aria-label="对照阅读"
        onClick={() => {
          const pdf = candidates
            .map((f, i) => (f.preview?.kind === "pdf" ? i : -1))
            .filter((i) => i >= 0);
          const first = Math.max(0, candidates.indexOf(active));
          setIds(
            pdf.length >= 2 ? pdf.slice(0, 2) : [first, first === 0 ? 1 : 0]
          );
          reset();
          show(true);
          dialog.current?.showModal();
        }}
      >
        对照
      </button>
      <dialog
        ref={dialog}
        className="comparison"
        aria-label="文档对照"
        onClose={() => show(false)}
      >
        {open && (
          <div className="compare-layout">
            <div className="reader-row justify-between p-2">
              <strong>对照阅读</strong>
              <label>
                <input
                  type="checkbox"
                  checked={lock}
                  onChange={(e) => {
                    sync(e.target.checked);
                    if (e.target.checked)
                      setPages([pages[0], Math.min(count(1), pages[0])]);
                  }}
                />{" "}
                同步翻页
              </label>
              <select
                aria-label="对照缩放"
                value={zoom}
                onChange={(e) => scale(Number(e.target.value))}
              >
                {[75, 100, 125, 150, 200].map((n) => (
                  <option key={n} value={n}>
                    {n}%
                  </option>
                ))}
              </select>
              {message}
              <button onClick={() => dialog.current?.close()}>关闭对照</button>
            </div>
            <div className="compare-panes">
              {ids.map((id, i) => {
                const f = candidates[id],
                  num = pages[i];
                return (
                  <section key={i}>
                    <div className="reader-row p-2">
                      <select
                        aria-label={"文档 " + (i + 1)}
                        className="min-w-0 flex-1"
                        value={id}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setIds(
                            ids.map((v, j) =>
                              j === i ? next : v === next ? id : v
                            )
                          );
                          reset();
                        }}
                      >
                        {candidates.map((v, j) => (
                          <option value={j} key={v.key}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                      {f.preview?.kind === "pdf" && (
                        <>
                          <button
                            aria-label={"上一页 " + (i + 1)}
                            disabled={num === 1}
                            onClick={() => move(i, num - 1)}
                          >
                            ‹
                          </button>
                          <span>
                            {num} / {count(i)}
                          </span>
                          <button
                            aria-label={"下一页 " + (i + 1)}
                            disabled={num >= count(i)}
                            onClick={() => move(i, num + 1)}
                          >
                            ›
                          </button>
                        </>
                      )}
                    </div>
                    <div
                      className="compare-paper"
                      ref={(e) => {
                        panes.current[i] = e;
                      }}
                    >
                      {f.preview?.kind === "pdf" ? (
                        <div style={{ width: zoom + "%" }}>
                          <PageImage
                            key={f.key + num}
                            file={f}
                            page={num}
                            current
                            zoom={zoom}
                            angle={0}
                            query=""
                            fit={false}
                            go={(n) => move(i, n)}
                          />
                        </div>
                      ) : (
                        <DocumentView
                          key={f.key}
                          file={{ ...f, article: false }}
                          source={false}
                          zoom={zoom}
                          angle={0}
                          notify={notify}
                        />
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
