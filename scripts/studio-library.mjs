import fs from "node:fs";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import matter from "gray-matter";
import { execFileSync } from "node:child_process";

const hash = (b) => createHash("sha256").update(b).digest("hex");
const dir = ".studio-backups";
function folder(sub) {
  const target = path.resolve(dir, sub);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir);
  if (fs.realpathSync(dir) !== path.resolve(dir)) throw Error("备份目录不可用");
  if (!fs.existsSync(target)) fs.mkdirSync(target);
  if (fs.realpathSync(target) !== target) throw Error("备份目录不可用");
  return target;
}
function safeRead(p) {
  const st = fs.lstatSync(p);
  if (!st.isFile() || st.nlink > 1 || st.isSymbolicLink())
    throw Error("文件不可用");
  return fs.readFileSync(p);
}
export function archive(file, old, kind = "history") {
  const id = Date.now() + "-" + randomUUID() + ".json";
  const item = { file, time: Date.now(), raw: old.toString("utf8") };
  fs.writeFileSync(path.join(folder(kind), id), JSON.stringify(item), {
    flag: "wx"
  });
  return id;
}
function entry(kind, id) {
  if (!/^\d+-[a-f0-9-]+\.json$/.test(id)) throw Error("无效记录");
  return JSON.parse(safeRead(path.join(folder(kind), id)).toString("utf8"));
}
export function issues(raw) {
  const flags = [];
  if (
    /(?:[a-z]:[\\/](?:users|[^\\/\r\n]+[\\/]desktop)[\\/]|\/(?:home|Users)\/[\w.-]+\/|file:\/\/)/i.test(
      raw
    )
  )
    flags.push("本机路径");
  if (
    /-----BEGIN (?:[A-Z ]+)?PRIVATE KEY|(?:ghp_|github_pat_|sk-|AKIA)[a-zA-Z0-9_]{15}|(?:password|token|api[_-]?key|secret)\s*[:=]\s*["']?[^\s"']{8}/i.test(
      raw
    )
  )
    flags.push("疑似凭据");
  if (/\]\(\s*(?:\.\.?\/|[^/#:\s)]+\/(?!\/))[^)]*\)/.test(raw))
    flags.push("请核对相对链接");
  return flags;
}
function parseMd(raw) {
  if (/^---/.test(raw) && !/^---\r?\n/.test(raw))
    throw Error("仅支持 YAML 文件头");
  return matter(raw);
}
const bodyHash = (raw) =>
  hash(parseMd(raw).content.replace(/\r\n/g, "\n").trim());
export function library(local, groups, list) {
  function prepare(group, name, data) {
    if (
      !groups.includes(group) ||
      typeof name !== "string" ||
      /[\\/]/.test(name) ||
      !/\.(md|pdf)$/i.test(name)
    )
      throw Error("批量导入仅支持 Markdown 和 PDF");
    const pdf = /\.pdf$/i.test(name);
    const bytes = Buffer.from(data, "base64");
    if (!bytes.length || bytes.length > (pdf ? 50 * 1024 * 1024 : 2000000))
      throw Error("文件为空或超过限制");
    const stem = name.slice(0, name.lastIndexOf(".")).trim();
    const slug = stem
      .toLowerCase()
      .replace(/[^a-z0-9\u3400-\u9fff]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!slug) throw Error("请使用含中英文或数字的文件名");
    const base =
      (pdf ? "public/files/" : "content/") +
      group +
      "/" +
      slug +
      (pdf ? "-pdf" : "");
    const file = base + (pdf ? ".pdf" : ".md");
    const p = local(file);
    if (
      fs.existsSync(p) ||
      fs.existsSync(local(base + (pdf ? ".json" : ".mdx")))
    )
      throw Error("同名文件已存在");
    if (
      !pdf &&
      fs.existsSync(local("public/files/" + group + "/" + slug + ".md"))
    )
      throw Error("公开目录存在同名文稿");
    let raw = "",
      title = stem,
      description = "",
      tags = [],
      warnings = [];
    if (pdf) {
      if (!bytes.subarray(0, 5).equals(Buffer.from("%PDF-")))
        throw Error("无效 PDF 文件头");
      warnings.push("请人工检查 PDF 正文及属性");
    } else {
      raw = new TextDecoder("utf-8", { fatal: true })
        .decode(bytes)
        .replace(/\r\n/g, "\n");
      warnings = issues(raw);
      if (warnings.includes("疑似凭据"))
        throw Error("疑似凭据，请在源文件核对并清理");
      const { content, data } = parseMd(raw);
      const missing = [...raw.matchAll(/\]\((\/(?!\/)[^\s)#?]+)/g)].some(
        ([, url]) => {
          if (!/^\/(files|images)\//.test(url)) return false;
          try {
            const target = path.resolve(
              "public",
              "." + decodeURIComponent(url)
            );
            return (
              !target.startsWith(path.resolve("public") + path.sep) ||
              !fs.existsSync(target)
            );
          } catch {
            return true;
          }
        }
      );
      if (missing) warnings.push("存在找不到的站内图片或附件");
      if (!content.trim()) throw Error("正文为空");
      title = String(data.title || content.match(/^#\s+(.+)$/m)?.[1] || stem);
      description = String(
        data.description ||
          content.split("\n").find((l) => /^[\p{L}\p{N}]/u.test(l)) ||
          title
      ).slice(0, 110);
      tags = Array.isArray(data.tags)
        ? data.tags
        : [
            ...new Set(
              (title + " " + content.slice(0, 600)).match(
                /YADE|Abaqus|Python|SSH|Linux|地质|断层|离散元|遥感|地图|科研|MPI/gi
              ) || []
            )
          ].slice(0, 6);
      raw = matter.stringify(content, {
        ...data,
        title,
        description,
        tags,
        date: data.date || new Date().toISOString().slice(0, 10),
        draft: true
      });
    }
    const digest = pdf ? hash(bytes) : bodyHash(raw);
    const fingerprint = hash(bytes);
    const existing = [
      ...list().filter((f) => f.endsWith(".md") || f.endsWith(".mdx"))
    ];
    if (pdf) {
      for (const rel of fs.readdirSync("public/files", { recursive: true })) {
        if (!rel.toLowerCase().endsWith(".pdf")) continue;
        const other = path.resolve("public/files", rel);
        if (
          fs.realpathSync(other) !== other ||
          fs.statSync(other).size !== bytes.length
        )
          continue;
        if (hash(safeRead(other)) === digest)
          throw Error("重复 PDF：" + path.basename(other));
      }
    } else
      for (const f of existing) {
        const src = safeRead(local(f)).toString("utf8");
        if (bodyHash(src) === digest) throw Error("正文重复：" + f);
        if (parseMd(src).data.title === title) warnings.push("标题相同：" + f);
      }
    return {
      pdf,
      file,
      slug,
      digest,
      fingerprint,
      title,
      description,
      tags,
      warnings,
      p,
      bytes,
      raw
    };
  }
  return function handle({
    op,
    file,
    version,
    id,
    group,
    name,
    data,
    confirmDigest,
    attachTo
  }) {
    if (op === "plan" || op === "import") {
      const { pdf, p, bytes, raw, ...info } = prepare(group, name, data);
      if (op === "plan") return { ...info, pdf };
      if (confirmDigest !== info.fingerprint) throw Error("导入内容已改变");
      if (pdf) {
        if (attachTo) {
          if (
            !/^[a-z0-9\u3400-\u9fff-]+$/.test(attachTo) ||
            ![".md", ".mdx"].some((ext) =>
              fs.existsSync(local("content/" + group + "/" + attachTo + ext))
            )
          )
            throw Error("请先导入关联文章");
          info.slug = attachTo;
        }
        const meta = local(info.file.slice(0, -4) + ".json");
        fs.writeFileSync(
          meta,
          JSON.stringify(
            {
              title: info.title,
              slug: info.slug,
              date: new Date().toISOString().slice(0, 10),
              description: info.title + " PDF 文档",
              draft: true,
              downloadLabel: info.title + ".pdf"
            },
            null,
            2
          ) + "\n",
          { flag: "wx" }
        );
      }
      fs.writeFileSync(p, pdf ? bytes : raw, { flag: "wx" });
      return info.file;
    }
    if (op === "history" || op === "trash") {
      return fs
        .readdirSync(folder(op))
        .filter((f) => f.endsWith(".json"))
        .sort()
        .reverse()
        .flatMap((key) => {
          const v = entry(op, key);
          return op === "history" && v.file !== file
            ? []
            : [{ file: v.file, time: v.time, id: key }];
        });
    }
    if (op === "revision") {
      const v = entry("history", id);
      if (file !== v.file) throw Error("文稿不一致");
      return v.raw;
    }
    if (op === "recycle") {
      if (!/^content\/.+\.mdx?$/i.test(file)) throw Error("只可回收文章源文件");
      const p = local(file),
        raw = safeRead(p);
      if (!version || hash(raw) !== version) throw Error("文稿已变化");
      const copy = local(file.replace(/^content/, "public/files"));
      if (fs.existsSync(copy) && hash(safeRead(copy)) !== version)
        throw Error("下载副本与源稿不一致，请先核对或重新构建");
      const key = archive(file, raw, "trash");
      if (fs.existsSync(copy))
        fs.renameSync(copy, path.join(folder("exports"), key));
      fs.renameSync(p, path.join(folder("sources"), key));
      return file;
    }
    if (op === "recover") {
      const v = entry("trash", id);
      if (!/^content\/.+\.mdx?$/i.test(v.file)) throw Error("记录无效");
      const p = local(v.file);
      fs.writeFileSync(p, v.raw, { flag: "wx" });
      fs.renameSync(
        path.join(folder("trash"), id),
        path.join(folder("history"), id)
      );
      return v.file;
    }
    if (op === "changes") {
      const git = (...args) =>
        execFileSync(
          "git",
          ["--no-optional-locks", "-c", "core.quotepath=false", ...args],
          { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "pipe"] }
        ).trimEnd();
      return [
        git("log", "-1", "--oneline"),
        git("status", "--short", "--branch"),
        "已暂存",
        git("diff", "--cached", "--stat") || "无"
      ].join("\n");
    }
    throw Error("无效请求");
  };
}
