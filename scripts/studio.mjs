import { archive, library, issues } from "./studio-library.mjs";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { marked } from "marked";
import sanitize from "sanitize-html";
import matter from "gray-matter";
const port = Number(process.env.STUDIO_PORT || 4390),
  host = "127.0.0.1:" + port;
const token = randomUUID();
const root = fs.realpathSync(".");
const hash = (v) => createHash("sha256").update(v).digest("hex");
const groups = ["posts", "papers", "projects", "tutorials"];
function local(file) {
  if (
    typeof file !== "string" ||
    !(
      /^(content|public\/files)\/(posts|papers|projects|tutorials)\/[\p{L}\p{N} _《》（）()+.-]+\.(mdx?|json|pdf|docx|xlsx|csv|txt|png|jpg|webp)$/iu.test(
        file
      ) || file === "profile.json"
    ) ||
    file.includes("..") ||
    /\/(CON|PRN|AUX|NUL|COM\d|LPT\d)\./i.test(file)
  )
    throw Error("文件名无效");
  const p = path.resolve(root, file);
  if (fs.realpathSync(path.dirname(p)) !== path.dirname(p))
    throw Error("目录不可用");
  if (
    fs.existsSync(p) &&
    (fs.lstatSync(p).isSymbolicLink() || fs.statSync(p).nlink > 1)
  )
    throw Error("不能修改链接文件");
  return p;
}
function list() {
  return [
    "profile.json",
    ...groups.flatMap((group) =>
      ["content", "public/files"].flatMap((base) => {
        const dir = base + "/" + group;
        if (!fs.existsSync(dir)) return [];
        return fs
          .readdirSync(dir)
          .filter((n) =>
            base === "content" ? /\.mdx?$/i.test(n) : /\.json$/i.test(n)
          )
          .map((n) => dir + "/" + n);
      })
    )
  ];
}
function inspect(file, raw) {
  if (/^---/.test(raw) && !/^---\r?\n/.test(raw))
    throw Error("请使用默认 YAML 元数据");
  const json = file.endsWith(".json");
  const metadata = json ? JSON.parse(raw) : matter(raw).data;
  if (file === "profile.json") {
    for (const k of ["name", "description", "author", "bio"])
      if (typeof metadata[k] !== "string" || !metadata[k].trim())
        throw Error("请完整填写个人资料");
  } else if (!metadata.title) throw Error("缺少标题 title");
  const html = json
    ? ""
    : sanitize(marked.parse(matter(raw).content), {
        allowedTags: sanitize.defaults.allowedTags.filter((t) => t !== "a"),
        allowedAttributes: {}
      });
  return {
    html,
    title: metadata.title || metadata.name,
    warnings: issues(raw)
  };
}
const manage = library(local, groups, list);
async function action(req) {
  let length = 0;
  const buffers = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 70 * 1024 * 1024) throw Error("请求过大");
    buffers.push(chunk);
  }
  const params = JSON.parse(Buffer.concat(buffers));
  const { op, file, raw, version } = params;
  if (
    [
      "plan",
      "import",
      "recycle",
      "recover",
      "trash",
      "history",
      "revision",
      "changes"
    ].includes(op)
  )
    return manage(params);
  if (op === "list") return list();
  if (op === "check" || op === "verify") {
    try {
      return (
        await promisify(execFile)(
          process.execPath,
          [
            op === "verify"
              ? "scripts/verify-release.mjs"
              : "scripts/validate-content.mjs"
          ],
          { timeout: 30000 }
        )
      ).stdout;
    } catch (e) {
      return e.stderr || e.stdout || "检查失败";
    }
  }
  if (op === "upload" || op === "save") {
    const folder = groups.find((g) =>
      file?.startsWith("public/files/" + g + "/")
    );
    if (folder && !fs.existsSync("public/files/" + folder))
      fs.mkdirSync("public/files/" + folder);
  }
  const p = local(file);
  if (op === "upload") {
    if (
      !/^public\/files\/.+\.(pdf|docx|xlsx|csv|txt|png|jpg|webp)$/i.test(file)
    )
      throw Error("请选择支持的附件格式");
    const data = Buffer.from(raw, "base64");
    if (!data.length || data.length > 50 * 1024 * 1024)
      throw Error("单文件限制为 50 MiB");
    const meta = local(file.slice(0, file.lastIndexOf(".")) + ".json");
    fs.writeFileSync(p, data, { flag: "wx" });
    if (!fs.existsSync(meta)) {
      const title = path.parse(p).name;
      fs.writeFileSync(
        meta,
        JSON.stringify(
          {
            title,
            date: new Date().toISOString().slice(0, 10),
            description: title,
            tags: [],
            categories: []
          },
          null,
          2
        ) + "\n",
        { flag: "wx" }
      );
    }
    return file.slice(0, file.lastIndexOf(".")) + ".json";
  }
  if (
    (file.startsWith("public/") && !file.endsWith(".json")) ||
    !/\.(mdx?|json)$/i.test(file)
  )
    throw Error("只能编辑文本资料");
  if (op === "load") {
    const raw = fs.readFileSync(p, "utf8");
    return { raw, version: hash(raw) };
  }
  if (typeof raw !== "string" || raw.length > 2000000) throw Error("文稿无效");
  const info = inspect(file, raw);
  if (op === "preview") return info;
  if (op !== "save") throw Error("操作无效");
  if (version) {
    const old = fs.readFileSync(p);
    if (hash(old) !== version) throw Error("原文件已变化，请重新打开核对");
    archive(file, old);
  }
  fs.writeFileSync(p, raw, { flag: version ? "w" : "wx" });
  return { version: hash(raw) };
}
http
  .createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'nonce-" +
        token +
        "'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"
    );
    if (req.headers.host !== host) {
      res.writeHead(403).end();
      return;
    }
    if (req.method === "GET" && req.url === "/") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(
        fs
          .readFileSync(new URL("./studio.html", import.meta.url), "utf8")
          .replaceAll("__TOKEN__", token)
      );
      return;
    }
    if (
      req.method !== "POST" ||
      req.url !== "/api" ||
      req.headers.origin !== "http://" + host ||
      req.headers["x-studio"] !== token
    ) {
      res.writeHead(403).end();
      return;
    }
    res.setHeader("Content-Type", "application/json");
    try {
      res.end(JSON.stringify(await action(req)));
    } catch (e) {
      res.writeHead(400);
      res.end(
        JSON.stringify(
          e.code === "EEXIST"
            ? "同名文件已存在，请改名或打开已有文件"
            : e.message
        )
      );
    }
  })
  .listen(port, "127.0.0.1", () => console.log("本地工作台 http://" + host));
