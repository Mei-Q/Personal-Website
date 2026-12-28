import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import mammoth from "mammoth";
import clean from "sanitize-html";
import readXlsx from "read-excel-file/node";
import Papa from "papaparse";
import { marked } from "marked";
import hljs from "highlight.js";
import { preparePdf } from "./pdf-pages.mjs";

const root = "public/reader-assets";
const ocr = root + "/ocr";
fs.mkdirSync(ocr, { recursive: true });
for (const lang of ["eng", "chi_sim"]) {
  const file = lang + ".traineddata.gz";
  fs.copyFileSync(
    "node_modules/@tesseract.js-data/" + lang + "/4.0.0_best_int/" + file,
    ocr + "/" + file
  );
}
for (const name of ["worker.min.js", "worker.min.js.LICENSE.txt"])
  fs.copyFileSync("node_modules/tesseract.js/dist/" + name, ocr + "/" + name);
const core = "tesseract-core-lstm.wasm.js";
fs.copyFileSync("node_modules/tesseract.js-core/" + core, ocr + "/" + core);
fs.copyFileSync("node_modules/tesseract.js-core/LICENSE", ocr + "/LICENSE");

const index = {};
const codeLanguages = {
  py: "python",
  m: "matlab",
  sh: "bash",
  bash: "bash",
  gmt: "bash",
  c: "c",
  h: "cpp",
  cpp: "cpp",
  js: "javascript",
  ts: "typescript",
  tex: "latex",
  bib: "latex",
  toml: "ini",
  yaml: "yaml",
  yml: "yaml",
  json: "json"
};
const write = (p, obj) => fs.writeFileSync(p, JSON.stringify(obj));
const renderHtml = (html, file) => {
  const prefix = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return clean(html, {
    allowedTags: [...clean.defaults.allowedTags, "img", "del", "sup", "sub"],
    allowedAttributes: {
      ...clean.defaults.allowedAttributes,
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
      span: ["class"],
      code: ["class"],
      a: ["href", "title", "rel", "target"]
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["data"] },
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attrs) => ({
        tagName,
        attribs: { ...attrs, target: "_blank", rel: "noopener noreferrer" }
      }),
      img: (tagName, attrs) => {
        const src = attrs.src ?? "";
        if (/^data:image\/(png|jpeg|gif|webp);base64,/i.test(src))
          return { tagName, attribs: attrs };
        const url = new URL(
          src,
          "https://local.invalid/" +
            file.split("/").map(encodeURIComponent).join("/")
        );
        return {
          tagName,
          attribs: {
            alt: attrs.alt ?? "",
            src:
              url.origin === "https://local.invalid"
                ? prefix + url.pathname
                : ""
          }
        };
      }
    }
  });
};
async function prepare(file, ext, bytes, dir) {
  if (ext === "pdf") return preparePdf(file, dir, bytes);
  if (/^(png|jpe?g|webp|gif)$/.test(ext)) return { kind: "image" };
  if (bytes.length > 12 * 1024 * 1024)
    throw Error("File exceeds text/Office preview size limit");
  let payload;
  if (ext === "docx") {
    const doc = await mammoth.convertToHtml(
      { buffer: bytes },
      { externalFileAccess: false }
    );
    payload = { html: renderHtml(doc.value, file) };
  } else if (ext === "csv" || ext === "xlsx") {
    const sheets =
      ext === "csv"
        ? [
            {
              sheet: "CSV",
              data: Papa.parse(bytes.toString("utf8"), { skipEmptyLines: true })
                .data
            }
          ]
        : await readXlsx(bytes);
    payload = {
      sheets: sheets.map(({ sheet, data }) => ({
        name: sheet,
        total: data.length,
        rows: data.slice(0, 2000).map((row) => row.slice(0, 100))
      }))
    };
  } else {
    const source = bytes.toString("utf8");
    if (ext === "md") {
      payload = {
        source,
        html: renderHtml(
          marked.parse(source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")),
          file
        )
      };
    } else {
      const language =
        codeLanguages[ext] ?? (ext === "mdx" ? "markdown" : "plaintext");
      payload = { source, code: hljs.highlight(source, { language }).value };
    }
  }
  write(dir + "/content.json", payload);
  return {
    kind: payload.sheets ? "table" : payload.html ? "document" : "code"
  };
}
for (const rel of fs.readdirSync("public/files", { recursive: true })) {
  const file = "files/" + rel.split(path.sep).join("/");
  const src = "public/" + file;
  const ext = path.extname(file).slice(1).toLowerCase();
  if (
    !fs.lstatSync(src).isFile() ||
    (!Object.hasOwn(codeLanguages, ext) &&
      !/^(pdf|mdx?|txt|docx|xlsx|csv|png|jpe?g|webp|gif)$/.test(ext))
  )
    continue;
  if (ext === "json" && !rel.includes(path.sep + "attachments" + path.sep))
    continue;
  const bytes = fs.readFileSync(src);
  const id = createHash("sha256")
    .update(
      "reader-v1:" +
        file +
        (ext === "md" ? (process.env.NEXT_PUBLIC_BASE_PATH ?? "") : "")
    )
    .update(bytes)
    .digest("hex")
    .slice(0, 20);
  const dir = root + "/" + id;
  const manifest = dir + "/info.json";
  fs.mkdirSync(dir, { recursive: true });
  try {
    let info;
    if (fs.existsSync(manifest))
      info = JSON.parse(fs.readFileSync(manifest, "utf8"));
    else {
      info = await prepare(file, ext, bytes, dir);
      write(manifest, info);
    }
    index["/" + file] = { ...info, id, bytes: bytes.length };
  } catch (error) {
    console.warn("Preview unavailable:", file, error.message);
  }
}
fs.mkdirSync(".reader-cache", { recursive: true });
write(".reader-cache/index.json", index);
console.log("Prepared", Object.keys(index).length, "local previews.");
