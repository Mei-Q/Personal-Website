"use client";
import { useEffect, useState } from "react";
import { demScale, angleText, dipAngle, rad, utm } from "@/lib/geology";
import dynamic from "next/dynamic";
const DataTools = dynamic(() => import("./data-tools"));
import { download } from "@/components/study/library";
import { FastLink } from "@/components/reader/fast-link";
function field(label: string, n: number, change: (v: number) => void) {
  return (
    <label className="flex flex-wrap items-center justify-between gap-2">
      {label}
      <input
        className="w-36"
        type="number"
        step="any"
        value={Number.isFinite(n) ? n : ""}
        onChange={(e) => change(e.target.valueAsNumber)}
      />
    </label>
  );
}
function Dip() {
  const [s, strike] = useState(40),
    [d, dip] = useState(45),
    [a, section] = useState(70),
    [rev, reverse] = useState(false);
  const out = dipAngle(d, s, a, rev);
  const theta = (rev ? out : d) * rad;
  // Equal-angle projection of a lower-hemisphere great circle in strike coordinates.
  const points = Array.from({ length: 181 }, (_, i) => {
    const k = i * rad,
      t = 115 / (1 + Math.sin(k) * Math.sin(theta));
    return [Math.sin(k) * Math.cos(theta) * t, -Math.cos(k) * t].join(",");
  }).join(" ");
  return (
    <div className="lab-card cols">
      <div className="stack">
        <h2>产状与倾角</h2>
        <div className="row">
          <button aria-pressed={!rev} onClick={() => reverse(false)}>
            求视倾角
          </button>
          <button aria-pressed={rev} onClick={() => reverse(true)}>
            反求真倾角
          </button>
        </div>
        {field("右手法则走向 °", s, strike)}
        {field(rev ? "视倾角 °" : "真倾角 °", d, dip)}
        {field("剖面方位角 °", a, section)}
        <output>
          {Number.isFinite(out)
            ? (rev ? "真" : "视") +
              "倾角 " +
              out.toFixed(3) +
              "° · 倾向 " +
              ((s + 90) % 360).toFixed(2) +
              "°"
            : "请检查角度或剖面与走向平行的退化情形"}
        </output>
        <small>
          方位角从正北顺时针量取，范围 0–360°。倾角取 0–90°，只计算大小。{" "}
          <a href="https://www.public.asu.edu/~arrows/FIELDI/FieldGeologyICrossSectionsHelp.pdf">
            公式参考 ↗
          </a>
        </small>
      </div>
      <div className="text-center">
        {Number.isFinite(out) && (
          <svg
            className="mx-auto max-w-xs"
            viewBox="-145 -145 290 290"
            aria-label="下半球等角赤平投影"
          >
            {[0, 15, 30, 45, 60, 75].map((v) => (
              <circle
                key={v}
                r={115 * Math.tan(((90 - v) * rad) / 2)}
                fill="none"
                stroke="currentColor"
                opacity={v ? 0.14 : 0.5}
              />
            ))}
            {Array.from({ length: 12 }, (_, k) => (
              <path
                key={k}
                d="M0 -115V115"
                transform={"rotate(" + k * 15 + ")"}
                stroke="currentColor"
                opacity=".14"
              />
            ))}
            {["N", "E", "S", "W"].map((v, i) => (
              <text
                key={v}
                x={130 * Math.sin((i * Math.PI) / 2)}
                y={5 - 130 * Math.cos((i * Math.PI) / 2)}
                textAnchor="middle"
                fill="currentColor"
              >
                {v}
              </text>
            ))}
            <g transform={"rotate(" + s + ")"}>
              <polyline
                points={points}
                fill="none"
                stroke="#0d9488"
                strokeWidth={3}
              />
              <circle r="4" fill="#0d9488" cx={-115 * Math.tan(theta / 2)} />
            </g>
            <path
              d="M0 -115V115"
              stroke="#d97706"
              strokeWidth="2"
              strokeDasharray="5 3"
              transform={"rotate(" + a + ")"}
            />
          </svg>
        )}
        下半球等角投影 · 青色为面与极点 · 橙色为剖面
      </div>
    </div>
  );
}
function Coord() {
  const [x, X] = useState(117),
    [y, Y] = useState(28),
    [zone, Z] = useState(50),
    [south, S] = useState(false),
    [rev, R] = useState(false);
  let out: number[] = [];
  try {
    out = utm(x, y, zone, south, rev);
  } catch {}
  return (
    <div className="lab-card stack">
      <h2>WGS 84 与 UTM</h2>
      {field(rev ? "东坐标 m" : "经度 °", x, X)}
      {field(rev ? "北坐标 m" : "纬度 °", y, Y)}
      {field("UTM 分带 1–60", zone, Z)}
      <label>
        <input
          type="checkbox"
          checked={south}
          onChange={(e) => S(e.target.checked)}
        />{" "}
        南半球
      </label>
      <output>
        {out.length
          ? (rev ? "经度、纬度 ° " : "东、北坐标 m ") +
            out.map((n) => n.toFixed(rev ? 7 : 3)).join("，")
          : "请核对半球、分带和坐标范围"}
      </output>
      <button
        onClick={() => {
          if (out.length) {
            X(out[0]);
            Y(out[1]);
          }
          R(!rev);
        }}
      >
        互换输入与输出
      </button>
      <small>
        经纬度采用十进制度，纬度 −80° 至 84°，请按资料注明的带号输入。{" "}
        <a href="https://proj.org/en/stable/operations/projections/utm.html">
          PROJ ↗
        </a>
      </small>
    </div>
  );
}
function Measures() {
  const [dd, D] = useState(116.375),
    [min, M] = useState(22),
    [sec, S] = useState(30),
    [deg, G] = useState(116),
    [scale, Z] = useState(50000),
    [cm, C] = useState(2),
    [n, N] = useState(1000),
    [dim, V] = useState(1);
  return (
    <div className="stack">
      <div className="lab-card stack">
        <h2>度分秒换算</h2>
        {field("十进制度", dd, D)}
        <output>{angleText(dd)}</output>
        {field("度（可带负号）", deg, G)}
        {field("分", min, M)}
        {field("秒", sec, S)}
        <output>
          {Number.isInteger(deg) &&
          Number.isInteger(min) &&
          min >= 0 &&
          min < 60 &&
          sec >= 0 &&
          sec < 60 &&
          Math.abs(deg) + min / 60 + sec / 3600 <= 180
            ? (deg + (deg < 0 ? -1 : 1) * (min / 60 + sec / 3600)).toFixed(7) +
              "°"
            : "请检查度分秒范围"}
        </output>
      </div>
      <div className="lab-card stack">
        <h2>比例尺与单位</h2>
        {field("比例尺分母", scale, Z)}
        {field("图上距离 cm", cm, C)}
        <output>
          {scale > 0 && cm >= 0
            ? "实地距离 " + ((scale * cm) / 100).toLocaleString() + " m"
            : "请输入有效距离和比例尺"}
        </output>
        <select
          aria-label="单位"
          value={dim}
          onChange={(e) => V(+e.target.value)}
        >
          {["m → km", "m² → km²", "m³ → km³", "kg/m³ → g/cm³"].map((s, i) => (
            <option key={s} value={i + 1}>
              {s}
            </option>
          ))}
        </select>
        {field("原值", n, N)}
        <output>
          {n / 1000 ** (dim === 4 ? 1 : dim)}{" "}
          {["", "km", "km²", "km³", "g/cm³"][dim]}
        </output>
      </div>
    </div>
  );
}
function Reference() {
  const [age, A] = useState(120),
    [q, Q] = useState(""),
    [start, S] = useState("#0f766e"),
    [end, E] = useState("#fbbf24");
  const minerals = [
    "滑石 Talc",
    "石膏 Gypsum",
    "方解石 Calcite",
    "萤石 Fluorite",
    "磷灰石 Apatite",
    "正长石 Orthoclase",
    "石英 Quartz",
    "黄玉 Topaz",
    "刚玉 Corundum",
    "金刚石 Diamond"
  ];
  return (
    <div className="cols">
      <div className="lab-card stack">
        <h2>矿物与莫氏硬度</h2>
        <input
          placeholder="矿物中英文名"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
        {minerals.map(
          (m, i) =>
            m.toLowerCase().includes(q.toLowerCase()) && (
              <div key={m}>
                <strong>{i + 1}　</strong>
                {m}
              </div>
            )
        )}
        <a href="https://pubs.usgs.gov/gip/gemstones/mineral.html">
          USGS 硬度资料 ↗
        </a>
      </div>
      <div className="stack">
        <div className="lab-card stack">
          <h2>显生宙年代速查</h2>
          {field("距今百万年 Ma", age, A)}
          <output>
            {age < 0 || !Number.isFinite(age)
              ? "请输入非负年龄"
              : age < 66
                ? "新生代"
                : age < 251.902
                  ? "中生代"
                  : age < 538.8
                    ? "古生代"
                    : "前寒武纪"}
          </output>
          <a href="https://stratigraphy.org/chart">
            国际地层委员会完整年代表 ↗
          </a>
        </div>
        <div className="lab-card stack">
          <h2>GMT 连续色带</h2>
          <div className="row">
            <input
              type="color"
              aria-label="起色"
              value={start}
              onChange={(e) => S(e.target.value)}
            />
            <input
              type="color"
              aria-label="止色"
              value={end}
              onChange={(e) => E(e.target.value)}
            />
          </div>
          <div
            className="h-10 rounded"
            style={{
              background: "linear-gradient(90deg," + start + "," + end + ")"
            }}
          />
          <button
            onClick={() => {
              const rgb = (s: string) =>
                s
                  .slice(1)
                  .match(/../g)!
                  .map((h) => parseInt(h, 16))
                  .join("/");
              download(
                "terrain.cpt",
                "# COLOR_MODEL = RGB\n0 " + rgb(start) + " 1 " + rgb(end) + "\n"
              );
            }}
          >
            导出 CPT · 0–1
          </button>
        </div>
      </div>
    </div>
  );
}
const initial = [2, 4800, 10, 1, 1, 1, 1000, 0.01];
function Dem() {
  const [v, change] = useState(initial);
  const k = demScale(v[0], v[1], v[2], v[3], v[4], v[5]);
  const rows = k
    ? ([
        ["长度", k.length],
        ["质量", k.mass],
        ["时间", k.time],
        ["密度", k.density],
        ["应力与模量", k.stress],
        ["速度", k.speed],
        ["力", k.force],
        ["模型密度", v[1] * k.density],
        ["模型杨氏模量", v[6] * 1e6 * k.stress],
        ["模型加载速度", v[7] * k.speed]
      ] as const)
    : [];
  const valid = k && v[6] > 0 && rows.every(([, n]) => Number.isFinite(n));
  return (
    <div className="cols">
      <section className="lab-card stack">
        <h2>DEM 归一化</h2>
        <small>按球形参考颗粒换算。默认值来自走滑断层归一化笔记。</small>
        {[
          "物理直径 (m)",
          "物理密度 (kg/m³)",
          "物理重力 (m/s²)",
          "目标直径 (RL)",
          "目标质量 (RM)",
          "目标重力 (RL/RT²)",
          "杨氏模量 (MPa)",
          "加载速度 (m/s)"
        ].map((label, i) => (
          <div key={label}>
            {field(label, v[i], (n) =>
              change(v.map((val, j) => (j === i ? n : val)))
            )}
          </div>
        ))}
        <div className="row">
          <button onClick={() => change(initial)}>恢复笔记参数</button>
          <FastLink href="/posts/dem-normalization">查看推导 ↗</FastLink>
        </div>
      </section>
      <section className="lab-card stack">
        <h2>换算系数与模型参数</h2>
        {valid ? (
          <>
            <small>
              前七项为 SI 数值到模型数值的乘数。时间系数取 √(长度系数 × 物理重力
              / 目标重力)。
            </small>
            {rows.map(([label, n]) => (
              <div key={label} className="row justify-between">
                {label}
                <output>{Number(n.toPrecision(8))}</output>
              </div>
            ))}
            <button
              onClick={() =>
                download(
                  "DEM.csv",
                  "\uFEFF参数,数值\n" + rows.map((r) => r.join(",")).join("\n")
                )
              }
            >
              导出 CSV
            </button>
          </>
        ) : (
          <p role="alert">请输入有限数值。除速度外，所有参数必须为正。</p>
        )}
      </section>
    </div>
  );
}
function Elastic() {
  const [e, E] = useState(30),
    [nu, N] = useState(0.25),
    [p, P] = useState(10);
  return (
    <div className="cols">
      <section className="lab-card stack">
        <h2>各向同性线弹性参数</h2>
        {field("杨氏模量 (GPa)", e, E)}
        {field("泊松比", nu, N)}
        {e > 0 && Number.isFinite(e) && nu > -1 && nu < 0.5 ? (
          <>
            <output>
              剪切模量 G = {(e / (2 * (1 + nu))).toPrecision(6)} GPa
            </output>
            <output>
              体积模量 K = {(e / (3 * (1 - 2 * nu))).toPrecision(6)} GPa
            </output>
          </>
        ) : (
          <p>要求 E &gt; 0 且 −1 &lt; ν &lt; 0.5</p>
        )}
      </section>
      <section className="lab-card stack">
        <h2>应力单位</h2>
        {field("应力 (MPa)", p, P)}
        {Number.isFinite(p) && (
          <output>
            {p * 1e6} Pa = {p * 1e3} kPa = {p / 1e3} GPa
          </output>
        )}
      </section>
    </div>
  );
}
export default function Workbench() {
  const [tab, T] = useState(0);
  useEffect(() => {
    const sync = () =>
      T(
        Math.max(
          0,
          ["#dip", "#units", "#minerals", "#dem", "#elastic", "#data"].indexOf(
            location.hash
          )
        )
      );
    const id = requestAnimationFrame(sync);
    window.addEventListener("hashchange", sync);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  return (
    <div className="stack">
      <div className="row">
        {[
          "产状与投影",
          "坐标与换算",
          "矿物、年代与配色",
          "DEM 归一化",
          "岩石力学",
          "数据与代码"
        ].map((v, i) => (
          <button
            key={i}
            aria-pressed={tab === i}
            onClick={() => {
              T(i);
              history.replaceState(
                history.state,
                "",
                ["#dip", "#units", "#minerals", "#dem", "#elastic", "#data"][i]
              );
            }}
          >
            {v}
          </button>
        ))}
        <FastLink href="/models" className="lab-link">
          钻孔、XYZ 与三维模型 ↗
        </FastLink>
      </div>
      {tab === 3 && <Dem />}
      {tab === 4 && <Elastic />}
      {tab === 5 && <DataTools />}
      <div hidden={tab !== 0}>
        <Dip />
      </div>
      <div hidden={tab !== 1}>
        <div className="cols">
          <Coord />
          <Measures />
        </div>
      </div>
      <div hidden={tab !== 2}>
        <Reference />
      </div>
    </div>
  );
}
