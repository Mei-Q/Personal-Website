"use client";
import { useState, useRef, useEffect } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { FastLink } from "@/components/reader/fast-link";
type Settings = {
  slip?: number;
  opacity: number;
  gap: number;
  cut: number;
  off: string[];
};
function fault() {
  const g = new T.Group();
  for (const sign of [-1, 1]) {
    ["#bc8051", "#e3ba78", "#77b8ac", "#b2c98d"].forEach((color, i) => {
      const part = new T.Mesh(
        new T.BoxGeometry(4.98, 0.8, 10),
        new T.MeshStandardMaterial({ color })
      );
      part.position.set(sign * 2.5, i * 0.8 - 1.2, 0);
      part.userData.side = sign;
      part.name =
        (sign < 0 ? "西盘" : "东盘") +
        " · " +
        ["基底", "砂岩", "泥岩", "表层"][i];
      g.add(part);
    });
    const mark = new T.Mesh(
      new T.BoxGeometry(4.98, 0.025, 0.36),
      new T.MeshStandardMaterial({ color: "#18534e" })
    );
    mark.position.set(sign * 2.5, 1.61, 0);
    mark.userData.side = sign;
    mark.name = "地表标志带";
    g.add(mark);
  }
  return g;
}
function terrain() {
  const g = new T.Group();
  const colors = ["#b46545", "#d8aa62", "#73a7a0", "#96ad67"];
  for (let i = 0; i < 4; i++) {
    const geo = new T.BoxGeometry(12, 1, 8, 72, 1, 48);
    const points = geo.getAttribute("position");
    for (let k = 0; k < points.count; k++) {
      const x = points.getX(k),
        z = points.getZ(k);
      points.setY(
        k,
        points.getY(k) +
          0.62 * Math.sin(0.75 * x + 0.23 * z) +
          0.12 * x +
          0.21 * Math.cos(z)
      );
    }
    geo.computeVertexNormals();
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        color: colors[i],
        roughness: 0.9,
        side: T.DoubleSide
      })
    );
    mesh.position.y = i - 1.5;
    mesh.name = ["基底", "砂岩", "泥岩", "表层"][i];
    g.add(mesh);
  }
  return g;
}
async function parse(file: File) {
  if (file.size > 50 * 1024 * 1024) throw Error("文件上限为 50 MiB");
  const ext = file.name.split(".").at(-1)?.toLowerCase();
  if (ext === "obj") {
    const { OBJLoader } = await import("three/addons/loaders/OBJLoader.js");
    return new OBJLoader().parse(await file.text());
  }
  if (ext === "glb" || ext === "gltf") {
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const manager = new T.LoadingManager();
    manager.setURLModifier((url) => {
      if (!/^(blob:|data:)/i.test(url)) throw Error("仅支持内嵌资源");
      return url;
    });
    return (
      await new GLTFLoader(manager).parseAsync(await file.arrayBuffer(), "")
    ).scene;
  }
  let rows: unknown[][];
  if (ext === "xlsx") {
    const { default: read } = await import("read-excel-file/browser");
    rows = (await read(file))[0].data;
  } else if (ext === "csv") {
    const { default: papa } = await import("papaparse");
    rows = papa.parse<string[]>(await file.text(), {
      skipEmptyLines: true
    }).data;
  } else if (ext === "xyz")
    rows = (await file.text())
      .trim()
      .split(/\r?\n/)
      .map((s) => s.trim().split(/[\s,]+/));
  else throw Error("不支持的格式");
  const g = new T.Group(),
    groups = new Map<string, number[]>();
  if (rows.length > 200001) throw Error("请先精简至 20 万行以内");
  rows.forEach((r, i) => {
    if (!i && r.some((x) => /^x$/i.test(String(x).trim()))) return;
    const key = r.length === 4 ? String(r[0]) : "点云";
    if (
      ![3, 4].includes(r.length) ||
      r.some((x) => x == null || !String(x).trim())
    )
      throw Error("第 " + (i + 1) + " 行格式不完整");
    const [x, y, z] = r.slice(-3).map(Number);
    if (![x, y, z].every(Number.isFinite))
      throw Error("第 " + (i + 1) + " 行坐标无效");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(x, z, -y);
  });
  if (groups.size > 500) throw Error("钻孔分组过多");
  const min = [Infinity, Infinity, Infinity];
  for (const values of groups.values())
    values.forEach((v, i) => (min[i % 3] = Math.min(min[i % 3], v)));
  for (const [name, values] of groups) {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        values.map((v, i) => v - min[i % 3]),
        3
      )
    );
    const mesh =
      name === "点云" || values.length === 3
        ? new T.Points(
            geo,
            new T.PointsMaterial({
              color: 0x64e8da,
              size: 4,
              sizeAttenuation: false
            })
          )
        : new T.Line(geo, new T.LineBasicMaterial({ color: 0xffc168 }));
    mesh.name = name;
    g.add(mesh);
  }
  return g;
}
function dispose(o: T.Object3D) {
  o.traverse((n) => {
    const m = n as T.Mesh;
    m.geometry?.dispose();
    for (const mat of [m.material].flat())
      if (mat) {
        for (const v of Object.values(mat))
          if (v instanceof T.Texture) v.dispose();
        mat.dispose();
      }
  });
}
export default function Workbench() {
  const host = useRef<HTMLDivElement>(null);
  const viewer = useRef<{
    update: (s: Settings) => void;
    reset: () => void;
    save: () => void;
    install: (group: T.Group) => void;
  }>(null);
  const [settings, set] = useState<Settings>({
    opacity: 100,
    cut: 100,
    gap: 0,
    off: []
  });
  const [names, list] = useState<string[]>([]),
    [label, title] = useState("合成示例 · 褶皱地层"),
    [message, notify] = useState("");
  useEffect(() => {
    const el = host.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true
      });
    } catch {
      el.textContent = "浏览器未启用 WebGL 2，请启用硬件加速后重试。";
      return;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.localClippingEnabled = true;
    el.appendChild(renderer.domElement);
    const scene = new T.Scene();
    scene.background = new T.Color("#142933");
    const camera = new T.PerspectiveCamera(38, 1, 0.01, 500);
    camera.position.set(14, 11, 17);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.minDistance = 2;
    controls.maxDistance = 85;
    scene.add(new T.HemisphereLight(0xffffff, 0x99bbcf, 1.7));
    const sun = new T.DirectionalLight(0xfff1dd, 2.2);
    sun.position.set(-4, 7, 5);
    scene.add(sun);
    const grid = new T.GridHelper(18, 18, 0x66888a, 0x2c464c);
    grid.position.y = -4;
    scene.add(grid);
    const axes = new T.AxesHelper(3);
    axes.position.set(-7, -4, 5);
    scene.add(axes);
    const plane = new T.Plane(new T.Vector3(-1, 0, 0), 7);
    let group: T.Group,
      parts: T.Object3D[] = [];
    function draw() {
      renderer.render(scene, camera);
    }
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.fov = T.MathUtils.radToDeg(
        2 *
          Math.atan(
            Math.tan(T.MathUtils.degToRad(19)) /
              Math.min(1, Math.max(0.35, w / h))
          )
      );
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      draw();
    }
    function install(source: T.Group) {
      const bounds = new T.Box3().setFromObject(source);
      const size = bounds.getSize(new T.Vector3()),
        span = Math.max(...size.toArray());
      if (bounds.isEmpty() || !Number.isFinite(span))
        throw Error("没有可用的几何数据");
      if (group) {
        scene.remove(group);
        dispose(group);
      }
      group = new T.Group();
      group.add(source);
      scene.add(group);
      const center = bounds.getCenter(new T.Vector3());
      source.position.sub(center);
      group.scale.setScalar(12 / (span || 1));
      parts = [];
      source.traverse((o) => {
        if (
          !(o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points)
        )
          return;
        o.userData.base = o.position.y;
        parts.push(o);
        for (const m of [o.material].flat()) {
          m.clippingPlanes = [plane];
          m.side = T.DoubleSide;
          m.needsUpdate = true;
        }
      });
      list(parts.map((o, i) => i + 1 + " · " + (o.name || "模型")));
      controls.reset();
      draw();
    }
    const id = requestAnimationFrame(() => {
      if (location.hash === "#fault") {
        install(fault());
        title("走滑断层 · 教学示意");
        set((s) => ({ ...s, slip: 2 }));
      } else install(terrain());
    });
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    controls.addEventListener("change", draw);
    viewer.current = {
      install,
      reset: () => {
        controls.reset();
        draw();
      },
      save: () => {
        draw();
        const a = document.createElement("a");
        a.href = renderer.domElement.toDataURL();
        a.download = "地质模型.png";
        a.click();
      },
      update: (s) => {
        plane.constant = (s.cut - 50) * 0.14;
        parts.forEach((o, i) => {
          if (o.userData.side)
            o.position.z = (o.userData.side * (s.slip || 0)) / 2;
          o.visible = !s.off.includes(String(i));
          o.position.y =
            o.userData.base +
            (s.gap *
              0.03 *
              (s.slip !== undefined
                ? Math.min(i % 5, 3) - 1.5
                : i - (parts.length - 1) / 2)) /
              Math.max(1, parts.length / 4) /
              group.scale.x;
          for (const m of [(o as T.Mesh).material].flat()) {
            m.transparent = s.opacity < 100;
            m.opacity = s.opacity / 100;
            m.needsUpdate = true;
          }
        });
        draw();
      }
    };
    return () => {
      cancelAnimationFrame(id);
      observer.disconnect();
      controls.dispose();
      dispose(scene);
      renderer.dispose();
      renderer.domElement.remove();
      viewer.current = null;
    };
  }, []);
  useEffect(() => viewer.current?.update(settings), [settings, names]);
  async function open(file?: File) {
    notify("正在读取…");
    try {
      const g = file ? await parse(file) : terrain();
      if (!viewer.current) throw Error("三维视图不可用");
      viewer.current.install(g);
      title(file?.name || "合成示例 · 褶皱地层");
      set({ cut: 100, gap: 0, opacity: 100, off: [] });
      notify("");
    } catch (e) {
      notify(e instanceof Error ? e.message : "无法读取文件");
    }
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <section className="relative min-w-0">
        <div className="pointer-events-none absolute left-4 top-3 z-10 rounded bg-black/35 px-3 py-1 text-white">
          {label}
        </div>
        <div
          ref={host}
          className="grid h-[60vh] min-h-80 place-items-center overflow-hidden rounded-xl bg-[#142933] text-white [&_canvas]:max-w-full"
        />
        <p className="my-2 muted">
          网格为归一化展示单位。坐标轴按红 X、绿 Y、蓝 Z
          显示，点表按东、北、高程映射到 X、−Z、Y。
        </p>
        <div className="row">
          <button onClick={() => viewer.current?.reset()}>复位视角</button>
          <button onClick={() => viewer.current?.save()}>保存截图</button>
          <button onClick={() => open()}>恢复示例</button>
          <button
            onClick={() => {
              viewer.current?.install(fault());
              title("走滑断层 · 教学示意");
              set({ cut: 100, opacity: 100, gap: 0, off: [], slip: 2 });
            }}
          >
            走滑断层
          </button>
          <FastLink href="/tutorials/3dmine实验教程">3DMine 教程 ↗</FastLink>
        </div>
      </section>
      <section className="lab-card stack">
        <h2>模型与图层</h2>
        {settings.slip !== undefined && (
          <div className="stack">
            <label>
              水平错距 {settings.slip}（示意单位）
              <input
                type="range"
                className="w-full"
                min="-5"
                max="5"
                step=".1"
                value={settings.slip}
                onChange={(e) =>
                  set({ ...settings, slip: e.target.valueAsNumber })
                }
              />
            </label>
            <small>
              两盘沿断层反向移动，观察深绿色标志带。此为几何示意，非模拟结果。
            </small>
            <FastLink href="/research">查看毕业设计专题 ↗</FastLink>
          </div>
        )}
        <input
          aria-label="导入模型"
          type="file"
          accept=".obj,.glb,.gltf,.xyz,.csv,.xlsx"
          onChange={(e) => {
            if (e.target.files?.[0]) open(e.target.files[0]);
          }}
        />
        <small>
          支持 OBJ 几何、内嵌资源 GLB / glTF 和 XYZ。CSV 或 XLSX 首表用 X,Y,Z
          表头，首列可加孔号，按行序连线。请使用同一坐标系。
        </small>
        {message && <p role="status">{message}</p>}
        {(["opacity", "cut", "gap"] as const).map((k, i) => (
          <label key={k}>
            {["不透明度", "X 轴剖切", "分层间距"][i]} · {settings[k]}%
            <input
              type="range"
              className="block w-full"
              value={settings[k]}
              onChange={(e) => set({ ...settings, [k]: +e.target.value })}
            />
          </label>
        ))}
        <div className="max-h-36 overflow-auto">
          {names.map((n, i) => (
            <label key={n} className="block py-0.5">
              <input
                type="checkbox"
                className="accent-teal-700"
                checked={!settings.off.includes(String(i))}
                onChange={(e) =>
                  set({
                    ...settings,
                    off: e.target.checked
                      ? settings.off.filter((k) => k !== String(i))
                      : [...settings.off, String(i)]
                  })
                }
              />{" "}
              {n}
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
