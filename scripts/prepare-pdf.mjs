import { copyFileSync, cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// Keep the viewer and its worker on the same origin and at the same version.
const source = "node_modules/pdfjs-dist";
const target = "public/pdfjs";
mkdirSync(target, { recursive: true });
for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  copyFileSync(join(source, "legacy/build", file), join(target, file));
}
for (const name of ["LICENSE", "cmaps", "standard_fonts", "wasm", "iccs"]) {
  cpSync(join(source, name), join(target, name), { recursive: true });
}
