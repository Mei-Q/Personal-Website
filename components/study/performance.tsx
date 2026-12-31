"use client";
import { enabled, samples, type Sample } from "./timing";
import { useState, useEffect } from "react";
import { stations } from "@/lib/stations";
import { saveLocal, readLocal } from "@/components/reader/storage";
import { download } from "./library";
type Run = { time: string; results: { site: string; ms: number | null }[] };
export function StationReport() {
  const [enabledHere, toggle] = useState(false);
  const [stats, setStats] = useState<Sample[]>([]);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      toggle(readLocal(enabled, false));
      setStats(readLocal(samples, []));
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const [runs, show] = useState<Run[]>([]);
  const [busy, set] = useState(false);
  async function test() {
    set(true);
    const results = await Promise.all(
      stations.map(async (base, i) => {
        const site = i ? "镜像站" : "主站";
        const start = performance.now();
        try {
          const response = await fetch(
            base + "/reader-assets/release.json?t=" + Date.now(),
            {
              mode: "no-cors",
              cache: "no-store",
              credentials: "omit",
              signal: AbortSignal.timeout(7000)
            }
          );
          if (response.type !== "opaque" && !response.ok) throw Error();
          return { site, ms: Math.round(performance.now() - start) };
        } catch {
          return { site, ms: null };
        }
      })
    );
    const next = [
      { time: new Date().toISOString(), results },
      ...readLocal<Run[]>("lab:timings", [])
    ].slice(0, 10);
    saveLocal("lab:timings", next);
    show(next);
    set(false);
  }
  return (
    <div className="stack">
      <div className="row">
        <button onClick={test} disabled={busy}>
          {busy ? "正在检测…" : "检测两站响应耗时"}
        </button>
        <button onClick={() => show(readLocal<Run[]>("lab:timings", []))}>
          查看近期记录
        </button>
        {runs.length > 0 && (
          <button
            onClick={() =>
              download("stations.json", JSON.stringify(runs, null, 2))
            }
          >
            导出测速报告
          </button>
        )}
      </div>
      {runs.map((r) => (
        <div className="row" key={r.time}>
          <small>{new Date(r.time).toLocaleString()}</small>
          {r.results.map(({ site, ms }) => (
            <output key={site}>
              {site} {ms === null ? "超时或无法访问" : ms + " ms"}
            </output>
          ))}
        </div>
      ))}
      <small>
        点击检测才会访问两站。本地保留最近 10
        次请求的响应时间，跨域请求不验证状态码。
      </small>
      <label>
        <input
          type="checkbox"
          checked={enabledHere}
          onChange={(e) => {
            if (saveLocal(enabled, e.target.checked)) toggle(e.target.checked);
          }}
        />{" "}
        在本机记录页面性能
      </label>
      <small>
        开启后保留最近 20 次完整导航的路径、首字节和首次内容绘制耗时。默认打开
        PDF 的页面另记首图加载完成时间，不记录查询参数，不上传。
      </small>
      {stats.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th>页面</th>
                  <th>首字节</th>
                  <th>内容绘制</th>
                  <th>PDF 首图</th>
                </tr>
              </thead>
              <tbody>
                {stats.slice(0, 5).map((s) => (
                  <tr key={s.time}>
                    <td>{s.page}</td>
                    {[s.ttfb, s.paint, s.pdf].map((n, i) => (
                      <td key={i}>{n === undefined ? "—" : n + " ms"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            onClick={() =>
              download("performance.json", JSON.stringify(stats, null, 2))
            }
          >
            导出页面性能记录
          </button>
        </>
      )}
    </div>
  );
}
