import { createCanvas } from "@napi-rs/canvas";
import { getDocument, Util } from "pdfjs-dist/legacy/build/pdf.mjs";
import { writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";

const assets = (name) =>
  resolve("public/pdfjs", name).split(sep).join("/") + "/";
const round = (n) => Math.round(n * 100) / 100;

async function destination(doc, dest) {
  if (!dest) return;
  const target =
    typeof dest === "string" ? await doc.getDestination(dest) : dest;
  if (!target?.length) return;
  const n =
    typeof target[0] === "number"
      ? target[0]
      : await doc.getPageIndex(target[0]);
  return n + 1;
}

async function pageLinks(doc, page, viewport) {
  const result = [];
  for (const a of await page.getAnnotations({ intent: "display" })) {
    if (a.subtype !== "Link" || !a.rect) continue;
    const target = /^https?:\/\//i.test(a.url ?? "")
      ? a.url
      : await destination(doc, a.dest).catch(() => undefined);
    if (!target) continue;
    const [x, y, x2, y2] = viewport.convertToViewportRectangle(a.rect);
    result.push({
      target,
      x: Math.min(x, x2),
      y: Math.min(y, y2),
      w: Math.abs(x2 - x),
      h: Math.abs(y2 - y)
    });
  }
  return result;
}

// Coordinates use PDF viewport units, independent of the image resolution.
async function textRuns(page, viewport) {
  const { items } = await page.getTextContent();
  const runs = [];
  for (const item of items) {
    if (!item.str || !item.width) continue;
    const [a, b, c, d, x, y] = Util.transform(
      viewport.transform,
      item.transform
    );
    runs.push([
      item.str,
      round(x),
      round(y),
      round(item.width),
      round(Math.hypot(c, d)),
      round((Math.atan2(b, a) * 180) / Math.PI)
    ]);
  }
  return runs;
}

export async function preparePdf(file, dir, data) {
  const task = getDocument({
    data: new Uint8Array(data),
    cMapUrl: assets("cmaps"),
    cMapPacked: true,
    standardFontDataUrl: assets("standard_fonts"),
    wasmUrl: assets("wasm"),
    iccUrl: assets("iccs"),
    useSystemFonts: false
  });
  try {
    const doc = await task.promise;
    const pages = [],
      layers = [],
      outline = [];
    async function visit(nodes, depth) {
      for (const node of nodes ?? []) {
        const page = await destination(doc, node.dest).catch(() => undefined);
        if (page) outline.push({ title: node.title, page, depth });
        await visit(node.items, depth + 1);
      }
    }
    await visit(await doc.getOutline(), 0);
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(
        1600 / Math.min(base.width, base.height),
        2600 / Math.max(base.width, base.height)
      );
      const viewport = page.getViewport({ scale });
      const sheet = createCanvas(
        Math.ceil(viewport.width),
        Math.ceil(viewport.height)
      );
      await page.render({
        canvas: sheet,
        canvasContext: sheet.getContext("2d"),
        viewport
      }).promise;
      const thumb = (width) => {
        const image = createCanvas(
          width,
          Math.round((width * sheet.height) / sheet.width)
        );
        image
          .getContext("2d")
          .drawImage(sheet, 0, 0, image.width, image.height);
        return image;
      };
      // The first page is discoverable directly in the HTML, before hydration.
      if (n === 1)
        writeFileSync(
          join(dir, "first.webp"),
          await thumb(1024).encode("webp", 82)
        );
      writeFileSync(join(dir, n + ".webp"), await sheet.encode("webp", 87));
      writeFileSync(
        join(dir, "t" + n + ".webp"),
        await thumb(160).encode("webp", 65)
      );
      pages.push([round(base.width), round(base.height)]);
      layers.push({
        runs: await textRuns(page, base),
        links: await pageLinks(doc, page, base)
      });
      page.cleanup();
      sheet.width = 1;
    }
    writeFileSync(join(dir, "layers.json"), JSON.stringify(layers));
    console.log(file, pages.length, "pages");
    return { kind: "pdf", pages, outline };
  } finally {
    await task.destroy();
  }
}
