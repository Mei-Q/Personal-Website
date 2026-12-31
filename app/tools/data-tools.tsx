import { useState, useMemo, useEffect } from "react";
import { download } from "@/components/study/library";
import Papa from "papaparse";

function Plot() {
  const [source, set] = useState("时间,位移\n0,0\n1,0.4\n2,1.2\n3,2.6\n4,2.9");
  const [x, X] = useState(0),
    [y, Y] = useState(1);
  const { data, errors } = useMemo(
    () =>
      Papa.parse<string[]>(source, { skipEmptyLines: "greedy", preview: 5002 }),
    [source]
  );
  const [headers = [], ...rows] = data;
  const pts = rows
    .map((r) => [x, y].map((i) => (r[i]?.trim() ? Number(r[i]) : NaN)))
    .filter((r) => r.every(Number.isFinite));
  const bounds = (i: number) => {
    const v = pts.map((p) => p[i]);
    return [Math.min(...v), Math.max(...v)];
  };
  const [left, right] = bounds(0),
    [low, high] = bounds(1);
  const cols = (label: string, value: number, setter: (n: number) => void) => (
    <label>
      {label}{" "}
      <select value={value} onChange={(e) => setter(Number(e.target.value))}>
        {headers.map((h, i) => (
          <option key={i} value={i}>
            {h}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="lab-card stack">
      <h2>CSV 绘图与转换</h2>
      <small>
        首行为列名，按原始行序连接数值，最多 5,000 行、2 MiB。数据只在本机处理。
      </small>
      <input
        type="file"
        aria-label="导入 CSV"
        accept=".csv,.tsv"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          if (f.size > 2097152) {
            alert("文件超过 2 MiB");
            return;
          }
          set(await f.text());
          X(0);
          Y(1);
        }}
      />
      <textarea
        aria-label="CSV 数据"
        value={source}
        rows={5}
        maxLength={2097152}
        onChange={(e) => set(e.target.value)}
      />
      {errors.length ||
      rows.length > 5000 ||
      !headers.length ||
      headers.length > 120 ||
      rows.some((r) => r.length !== headers.length) ? (
        <p>请检查列数、数据行数和分隔符。</p>
      ) : (
        <>
          <div className="row">
            {cols("横轴", x, X)}
            {cols("纵轴", y, Y)}
          </div>
          {pts.length > 1 &&
          Number.isFinite(right - left) &&
          Number.isFinite(high - low) ? (
            <>
              <svg
                viewBox="0 0 480 228"
                className="w-full"
                role="img"
                aria-label="数据折线图"
              >
                {[15, 55, 95, 135, 175].map((n, i) => (
                  <g key={n}>
                    <path
                      d={"M78 " + n + "H440"}
                      stroke="currentColor"
                      opacity=".15"
                    />
                    <text
                      x="70"
                      textAnchor="end"
                      y={n + 4}
                      fontSize="11"
                      fill="currentColor"
                    >
                      {Number((high - ((high - low) * i) / 4).toPrecision(4))}
                    </text>
                    <text
                      x={78 + 90.5 * i}
                      textAnchor="middle"
                      y="199"
                      fontSize="11"
                      fill="currentColor"
                    >
                      {Number((left + ((right - left) * i) / 4).toPrecision(4))}
                    </text>
                  </g>
                ))}
                <polyline
                  fill="none"
                  stroke="#0f9385"
                  strokeWidth="2"
                  points={pts
                    .map(([a, b]) =>
                      [
                        right === left
                          ? 259
                          : 78 + 362 * ((a - left) / (right - left)),
                        high === low
                          ? 95
                          : 175 - 160 * ((b - low) / (high - low))
                      ].join(",")
                    )
                    .join(" ")}
                />
                <text
                  x="259"
                  y="220"
                  textAnchor="middle"
                  fontSize="12"
                  fill="currentColor"
                >
                  {headers[x]} → {headers[y]}
                </text>
              </svg>
              <button
                onClick={(e) => {
                  const svg = e.currentTarget.previousElementSibling?.cloneNode(
                    true
                  ) as SVGSVGElement;
                  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
                  svg.setAttribute("color", "#143733");
                  download(
                    "plot.svg",
                    new Blob([new XMLSerializer().serializeToString(svg)], {
                      type: "image/svg+xml"
                    })
                  );
                }}
              >
                导出 SVG 图表
              </button>
              <small>
                横轴 {left} ～ {right} · 纵轴 {low} ～ {high} · {pts.length}{" "}
                点，跳过 {rows.length - pts.length} 行
              </small>
            </>
          ) : (
            <p>请选择至少含两组有效数字的列。</p>
          )}
          <div className="row">
            <button
              onClick={() =>
                download(
                  "table.md",
                  [headers, headers.map(() => "---"), ...rows]
                    .map(
                      (row) =>
                        "| " +
                        row
                          .map((v) =>
                            v.replaceAll("|", "\\|").replace(/\r?\n/g, " ")
                          )
                          .join(" | ") +
                        " |"
                    )
                    .join("\n")
                )
              }
            >
              导出 Markdown 表格
            </button>
            <button
              onClick={() => download("table.json", JSON.stringify(data))}
            >
              导出 JSON
            </button>
          </div>
        </>
      )}
    </section>
  );
}
function Formula() {
  const [src, set] = useState("\\alpha_T=\\sqrt{\\alpha_L g_1/g_2}");
  const [html, render] = useState("");
  useEffect(() => {
    let stale = false;
    import("katex")
      .then(({ default: k }) => {
        if (!stale)
          render(
            k.renderToString(src, {
              displayMode: true,
              throwOnError: false,
              trust: false,
              maxExpand: 200,
              maxSize: 10
            })
          );
      })
      .catch(() => {
        if (!stale) render("公式组件未加载");
      });
    return () => {
      stale = true;
    };
  }, [src]);
  return (
    <section className="lab-card stack">
      <h2>LaTeX 公式预览</h2>
      <textarea
        aria-label="LaTeX 公式"
        value={src}
        maxLength={2000}
        onChange={(e) => set(e.target.value)}
      />
      <div
        className="overflow-auto"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <button onClick={() => download("formula.md", "$$\n" + src + "\n$$\n")}>
        导出公式
      </button>
    </section>
  );
}
function difference(a: string[], b: string[]) {
  const dp = Array.from(
    { length: a.length + 1 },
    () => new Uint16Array(b.length + 1)
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      dp[i][j] =
        a[i] === b[j]
          ? 1 + dp[i + 1][j + 1]
          : Math.max(dp[i][j + 1], dp[i + 1][j]);
  const result = [];
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    if (a[i] === b[j]) {
      result.push("  " + a[i++]);
      j++;
    } else if (j >= b.length || (i < a.length && dp[i + 1][j] >= dp[i][j + 1]))
      result.push("- " + a[i++]);
    else result.push("+ " + b[j++]);
  }
  return result;
}
function Diff() {
  const [a, A] = useState("gravity = 10\ndensity = 4800"),
    [b, B] = useState("gravity = 1\ndensity = 1.91");
  const lines = useMemo(() => {
    const parts = [a, b].map((v) => v.split("\n"));
    return parts.some((p) => p.length > 1000)
      ? null
      : difference(parts[0], parts[1]);
  }, [a, b]);
  return (
    <section className="lab-card stack">
      <h2>代码逐行对比</h2>
      <div className="cols">
        <label>
          原始代码
          <textarea
            rows={6}
            maxLength={100000}
            value={a}
            onChange={(e) => A(e.target.value)}
          />
        </label>
        <label>
          修改后
          <textarea
            rows={6}
            maxLength={100000}
            value={b}
            onChange={(e) => B(e.target.value)}
          />
        </label>
      </div>
      {lines ? (
        <pre className="max-h-80 overflow-auto text-sm">
          {lines.map((line, i) => (
            <span
              className={
                line.startsWith("+")
                  ? "bg-teal-500/20"
                  : line.startsWith("-")
                    ? "bg-rose-500/20"
                    : ""
              }
              key={i}
            >
              {line + "\n"}
            </span>
          ))}
        </pre>
      ) : (
        <p>每侧最多对比 1,000 行。</p>
      )}
    </section>
  );
}
export default function DataTools() {
  return (
    <div className="stack">
      <div className="cols">
        <Plot />
        <Formula />
      </div>
      <Diff />
    </div>
  );
}
