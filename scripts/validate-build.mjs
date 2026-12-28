import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// A successful static export may still contain a Next.js error page with HTTP 200.
const mirror = process.env.GITHUB_PAGES === "true";
const exportStatic = mirror || process.env.STATIC_EXPORT === "true";
const prefix = mirror ? (process.env.NEXT_PUBLIC_BASE_PATH ?? "/Personal-Website") : "";
const root = exportStatic ? "out" : ".next/server/app";
const assets = exportStatic ? "out" : "public";
const robots = readFileSync(join(root, exportStatic ? "robots.txt" : "robots.txt.body"), "utf8");
const sitemapUrl = robots.match(/^Sitemap:\s*(\S+)/im)?.[1];
assert(sitemapUrl, "Missing sitemap URL in robots.txt");
assert.equal(new URL(sitemapUrl).pathname, `${prefix}/sitemap.xml`, "Invalid sitemap path in robots.txt");
const sitemap = readFileSync(join(root, exportStatic ? "sitemap.xml" : "sitemap.xml.body"), "utf8");
const paths = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), ([, url]) => {
  const path = decodeURIComponent(new URL(url).pathname);
  assert(path.startsWith(prefix + "/"), `Unexpected sitemap path: ${path}`);
  return path.slice(prefix.length + 1).replace(/\/$/, "");
});
assert(paths.includes(""), "Missing home page in sitemap");

const downloads = new Set();
let readers = 0;
for (const path of paths) {
  if (exportStatic) {
    const payload = mirror ? join(path, "index.txt") : (path || "index") + ".txt";
    assert(existsSync(join(root, payload)), `Missing navigation file: ${payload}`);
    const files = readdirSync(join(root, path));
    for (const name of ["__next._tree.txt", "__next._index.txt"]) {
      assert(files.includes(name), `Missing navigation file: /${path}/${name}`);
    }
    assert(
      files.some((name) => /^__next\..*__PAGE__\.txt$/.test(name)),
      `Missing page navigation segment: /${path}`
    );
  }
  const file = mirror ? join(root, path, "index.html") : join(root, (path || "index") + ".html");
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
  const links = [...html.matchAll(/<a\b[^>]*\bdownload=""[^>]*>/g)];
  for (const [link] of links) {
    const href = link.match(/href="([^"]+)"/)?.[1];
    if (!href?.startsWith("/") || href.startsWith("//")) continue;
    assert(href.startsWith(prefix + "/"), `Incorrect download prefix: ${href}`);
    const name = decodeURIComponent(href.split(/[?#]/)[0]).slice(prefix.length + 1);
    assert(existsSync(join(assets, name)), `Missing download: ${name}`);
    downloads.add(name);
  }
  // An inline MDX download card alone does not imply an embedded reader.
  const sidebar = html.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)?.[1] ?? "";
  if (/<a\b[^>]*href="[^"]+\.pdf(?:[?#][^"]*)?"[^>]*download=""/i.test(sidebar)) {
    assert(html.includes("<canvas"), `Missing PDF reader: ${file}`);
    readers++;
  }
}
for (const name of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  assert(existsSync(join(assets, "pdfjs", name)), `Missing PDF.js asset: ${name}`);
}
console.log(
  `Checked ${paths.length} pages, ${downloads.size} local downloads and ${readers} PDF readers.`
);
