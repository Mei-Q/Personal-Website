"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Search, ArrowLeftRight } from "lucide-react";
import { sample } from "@/components/study/timing";
import { otherSite } from "@/lib/stations";
const Quick = dynamic(
  () => import("@/app/search/search-client").then((m) => m.SearchClient),
  { ssr: false }
);
export function HeaderTools() {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  function show() {
    setOpen(true);
    ref.current?.showModal();
  }
  useEffect(() => {
    const record = window.setTimeout(() => sample(), 1600);
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        show();
      }
    };
    document.addEventListener("keydown", key);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const prefix = process.env.NEXT_PUBLIC_BASE_PATH || "";
      navigator.serviceWorker
        .register(prefix + "/sw.js", { scope: prefix + "/" })
        .then((reg) => {
          reg.onupdatefound = () => {
            const worker = reg.installing;
            if (worker)
              worker.onstatechange = () => {
                if (
                  worker.state === "installed" &&
                  navigator.serviceWorker.controller
                )
                  setMessage("新版本已就绪，重新打开网站即可更新");
              };
          };
        })
        .catch(() => setMessage("离线阅读暂不可用"));
    }
    return () => {
      window.clearTimeout(record);
      document.removeEventListener("keydown", key);
    };
  }, []);
  return (
    <>
      <button title="快捷搜索 Ctrl + K" aria-label="快捷搜索" onClick={show}>
        <Search size={18} />
      </button>
      <button
        title="切换主站与镜像"
        aria-label="切换站点"
        onClick={() => {
          const position =
            document.querySelector<HTMLElement>(".reader-session")?.dataset
              .readingPosition;
          location.assign(
            otherSite(location.hash.startsWith("#code-") ? undefined : position)
          );
        }}
      >
        <ArrowLeftRight size={18} />
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        className="w-[92vw] max-w-2xl rounded-xl bg-[rgb(var(--background))] p-5 text-[rgb(var(--foreground))] backdrop:bg-black/40"
      >
        {open && <Quick quick close={() => ref.current?.close()} />}
      </dialog>
      {message && (
        <button
          role="status"
          className="fixed bottom-4 left-4 rounded-lg bg-lab-teal p-3 text-sm text-white"
          onClick={() => setMessage("")}
        >
          {message} ×
        </button>
      )}
    </>
  );
}
