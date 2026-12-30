"use client";
import { useEffect, useState } from "react";
import { entries, record, offline } from "./library";
import { otherSite } from "@/lib/stations";
import type { ReaderFile } from "@/lib/types";
export function Actions({ file, url }: { file: ReaderFile; url: string }) {
  const [fav, toggle] = useState(false);
  const [status, set] = useState("");
  useEffect(() => {
    const id = requestAnimationFrame(() => toggle(!!entries()[file.key]?.fav));
    return () => cancelAnimationFrame(id);
  }, [file]);
  return (
    <div className="reader-row">
      <button
        onClick={() => {
          if (record(file, undefined, { fav: !fav })) toggle(!fav);
          else set("浏览器未允许保存");
        }}
      >
        {fav ? "已收藏 ✓" : "收藏"}
      </button>
      <button
        disabled={status.startsWith("保存中")}
        onClick={async () => {
          set("保存中…");
          try {
            await offline(file, set);
            set("已保存到书房，可离线阅读");
          } catch {
            set("保存未完成，请在 HTTPS 或本机生产版本检查网络和存储空间");
          }
        }}
      >
        保存离线预览
      </button>
      <button
        onClick={() => location.assign(otherSite(url.slice(url.indexOf("?"))))}
      >
        切换至{process.env.NEXT_PUBLIC_BASE_PATH ? "主站" : "镜像"}并续读
      </button>
      <span role="status">{status}</span>
    </div>
  );
}
