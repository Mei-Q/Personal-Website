import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// A successful static export may still contain a Next.js error page with HTTP 200.
const mirror = process.env.GITHUB_PAGES === "true";
const exportStatic = mirror || process.env.STATIC_EXPORT === "true";
const prefix = mirror
  ? (process.env.NEXT_PUBLIC_BASE_PATH ?? "/Personal-Website")
  : "";
const root = exportStatic ? "out" : ".next/server/app";
const assets = exportStatic ? "out" : "public";
const robots = readFileSync(
  join(root, exportStatic ? "robots.txt" : "robots.txt.body"),
  "utf8"
);
const sitemapUrl = robots.match(/^Sitemap:\s*(\S+)/im)?.[1];
assert(sitemapUrl, "Missing sitemap URL in robots.txt");
assert.equal(
  new URL(sitemapUrl).pathname,
  `${prefix}/sitemap.xml`,
  "Invalid sitemap path in robots.txt"
);
const sitemap = readFileSync(
  join(root, exportStatic ? "sitemap.xml" : "sitemap.xml.body"),
  "utf8"
);
const paths = Array.from(
  sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
  ([, url]) => {
    const path = decodeURIComponent(new URL(url).pathname);
    assert(path.startsWith(prefix + "/"), `Unexpected sitemap path: ${path}`);
    return path.slice(prefix.length + 1).replace(/\/$/, "");
  }
);
assert(paths.includes(""), "Missing home page in sitemap");

assert(paths.includes("resources"), "Missing resources page");
const downloads = new Set();
let quickReaders = 0;
let readers = 0;
for (const path of paths) {
  if (exportStatic) {
    const payload = mirror
      ? join(path, "index.txt")
      : (path || "index") + ".txt";
    assert(
      existsSync(join(root, payload)),
      `Missing navigation file: ${payload}`
    );
    const files = readdirSync(join(root, path));
    for (const name of ["__next._tree.txt", "__next._index.txt"]) {
      assert(files.includes(name), `Missing navigation file: /${path}/${name}`);
    }
    assert(
      files.some((name) => /^__next\..*__PAGE__\.txt$/.test(name)),
      `Missing page navigation segment: /${path}`
    );
  }
  const file = mirror
    ? join(root, path, "index.html")
    : join(root, (path || "index") + ".html");
  const html = readFileSync(file, "utf8");
  assert(
    !html.includes('id="__next_error__"') && !html.includes("NEXT_NOT_FOUND"),
    `Error page: ${file}`
  );
  assert(html.includes("<h1"), `Missing page heading: ${file}`);
  assert(
    html.includes(`rel="manifest" href="${prefix}/manifest.webmanifest"`),
    `Invalid manifest: ${file}`
  );
  assert(!html.includes("示例作者 A"), "Placeholder author: " + file);
  for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="(\/[^"]*)"/g)) {
    if (href.startsWith("//")) continue;
    const target = decodeURIComponent(href.split(/[?#]/)[0]);
    assert(
      !prefix || target === prefix || target.startsWith(prefix + "/"),
      "Wrong internal path: " + target
    );
    const local = target
      .slice(prefix.length)
      .replace(/^\//, "")
      .replace(/\/$/, "");
    if (
      !local ||
      local === "rss.xml" ||
      local === "sitemap.xml" ||
      local === "robots.txt"
    )
      continue;
    assert(
      paths.includes(local) || existsSync(join(assets, local)),
      "Broken link in " + file + " -> " + target
    );
  }
  const first = html.match(/<img\b[^>]*\bsrc="([^"]+\/first\.webp)"[^>]*>/);
  if (first) {
    assert(
      first[1].startsWith(prefix + "/reader-assets/"),
      "Invalid first page URL: " + first[1]
    );
    assert(
      /fetchpriority="high"/i.test(first[0]),
      "First page missing priority: " + file
    );
    assert(
      !/src="[^"]*pdf(?:\.worker)?\.min\.m?js"/i.test(html),
      "Blocking PDF.js script: " + file
    );
    assert(
      existsSync(join(assets, first[1].slice(prefix.length))),
      "Broken page preview: " + file
    );
    quickReaders++;
  }
  const links = [...html.matchAll(/<a\b[^>]*\bdownload=""[^>]*>/g)];
  for (const [link] of links) {
    const href = link.match(/href="([^"]+)"/)?.[1];
    if (!href?.startsWith("/") || href.startsWith("//")) continue;
    assert(href.startsWith(prefix + "/"), `Incorrect download prefix: ${href}`);
    const name = decodeURIComponent(href.split(/[?#]/)[0]).slice(
      prefix.length + 1
    );
    assert(existsSync(join(assets, name)), `Missing download: ${name}`);
    downloads.add(name);
  }
  // An inline MDX download card alone does not imply an embedded reader.
  const sidebar = html.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)?.[1] ?? "";
  if (
    /<a\b[^>]*href="[^"]+\.pdf(?:[?#][^"]*)?"[^>]*download=""/i.test(sidebar)
  ) {
    assert(
      html.includes('aria-label="文档阅读窗口"'),
      `Missing document reader: ${file}`
    );
    readers++;
  }
}
for (const name of [
  "pdf.min.mjs",
  "pdf.worker.min.mjs",
  "pdf.min.js",
  "pdf.worker.min.js"
]) {
  assert(
    existsSync(join(assets, "pdfjs", name)),
    `Missing PDF.js asset: ${name}`
  );
}
const index = JSON.parse(
  readFileSync(
    join(root, exportStatic ? "index-data.json" : "index-data.json.body"),
    "utf8"
  )
);
assert(
  index.length > 0 &&
    index.every((i) => paths.includes(decodeURIComponent(i.href).slice(1))),
  "Broken search targets"
);
for (const name of [
  "sw.js",
  "reader-assets/icon-192.png",
  "reader-assets/icon-512.png"
])
  assert(existsSync(join(assets, name)), name);
const searchFile = (name) =>
  readFileSync(
    join(root, "search-data", name + (exportStatic ? ".json" : ".json.body"))
  );
const catalog = JSON.parse(searchFile("catalog"));
assert.deepEqual(
  catalog.map((i) => i.href),
  index.map((i) => i.href),
  "Search catalog mismatch"
);
for (const group of ["posts", "tutorials", "projects", "papers"]) {
  assert.deepEqual(
    JSON.parse(searchFile(group)),
    index
      .filter((i) => i.collection === group)
      .map(({ href, segments, plainText }) => ({ href, segments, plainText })),
    group + " search index is inconsistent"
  );
}
console.log(
  "Search catalog " +
    searchFile("catalog").length +
    " bytes; full index " +
    Buffer.byteLength(JSON.stringify(index)) +
    " bytes."
);
const previews = JSON.parse(readFileSync(".reader-cache/index.json", "utf8"));
for (const [href, preview] of Object.entries(previews)) {
  const directory = join(assets, "reader-assets", preview.id);
  if (preview.kind !== "pdf") {
    if (preview.kind !== "image")
      assert(
        existsSync(join(directory, "content.json")),
        "Missing preview: " + href
      );
    continue;
  }
  const layers = JSON.parse(
    readFileSync(join(directory, "layers.json"), "utf8")
  );
  assert.equal(
    layers.length,
    preview.pages.length,
    "Page/text count mismatch: " + href
  );
  for (const name of [
    "first.webp",
    "layers.json",
    ...preview.pages.flatMap((_, i) => [
      i + 1 + ".webp",
      "t" + (i + 1) + ".webp",
      "mobile-" + (i + 1) + ".webp",
      "layer-" + (i + 1) + ".json"
    ])
  ]) {
    assert(
      existsSync(join(directory, name)),
      "Missing PDF page asset: " + href + " " + name
    );
  }
}
for (const name of [
  "worker.min.js",
  "tesseract-core-lstm.wasm.js",
  "chi_sim.traineddata.gz",
  "eng.traineddata.gz"
]) {
  assert(
    existsSync(join(assets, "reader-assets", "ocr", name)),
    "Missing OCR asset: " + name
  );
}
console.log(
  `Checked ${paths.length} pages, ${downloads.size} local downloads and ${readers} PDF readers (${quickReaders} immediate first pages).`
);
