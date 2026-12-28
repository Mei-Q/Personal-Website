import fs from "node:fs";
import path from "node:path";
import type {
  ContentItem,
  Preview,
  ReaderFile,
  Layer,
  SearchItem
} from "./types";
import { normalizeRouteParam } from "./utils";

let cache: Record<string, Preview> | undefined;

export function getReaderFiles(item: ContentItem): ReaderFile[] {
  if (!cache && fs.existsSync(".reader-cache/index.json"))
    cache = JSON.parse(fs.readFileSync(".reader-cache/index.json", "utf8"));
  const files = item.attachments.map((a) => {
    const key = normalizeRouteParam(a.href.split(/[?#]/)[0]);
    const preview = cache?.[key];
    const article =
      !!item.body &&
      [".md", ".mdx"].some(
        (ext) => key === "/files/" + item.collection + "/" + item.slug + ext
      );
    return { ...a, key, preview, article };
  });
  return files.sort((a, b) => rank(a) - rank(b));
}
function rank(f: ReaderFile) {
  if (f.primary) return 0;
  if (f.article) return 1;
  if (f.preview?.kind === "pdf") return 2;
  return f.preview ? 3 : 4;
}

export function getSegments(item: ContentItem) {
  const segments: SearchItem["segments"] = [];
  for (const f of getReaderFiles(item)) {
    const p = f.preview;
    if (!p || f.article) continue;
    const directory = path.join("public/reader-assets", p.id);
    if (p.kind === "pdf") {
      const layers: Layer[] = JSON.parse(
        fs.readFileSync(path.join(directory, "layers.json"), "utf8")
      );
      layers.forEach(({ runs }, i) => {
        const text = runs
          .map((r) => r[0])
          .join("")
          .trim();
        if (text)
          segments.push({
            text: text.slice(0, 4000),
            file: f.key,
            page: i + 1
          });
      });
    } else if (p.kind === "code" || p.kind === "document") {
      const content = JSON.parse(
        fs.readFileSync(path.join(directory, "content.json"), "utf8")
      );
      const text =
        p.kind === "code"
          ? String(content.source).slice(0, 30000)
          : String(content.html)
              .replace(/<[^>]+>/g, " ")
              .replace(/\s+/g, " ")
              .slice(0, 30000);
      if (text) segments.push({ text, file: f.key });
    }
  }
  const sections = item.body.split(/^#{2,3}\s+.+$/gm).slice(1);
  item.headings.forEach((h, i) => {
    if (sections[i])
      segments.push({
        section: h.id,
        text: (h.text + " " + sections[i]).slice(0, 3000)
      });
  });
  return segments;
}
