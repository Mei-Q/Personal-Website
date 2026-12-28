import { copyFileSync, globSync } from "node:fs";
import { join, sep } from "node:path";

// Next 16.5 on Windows emits nested directories for navigation segments.
// The browser requests the same dotted filenames that Next exports on Linux.
const exportStatic = process.env.GITHUB_PAGES === "true" || process.env.STATIC_EXPORT === "true";
if (exportStatic && process.platform === "win32") {
  const root = "out";
  const segments = globSync("**/__next.*/**/*.txt", { cwd: root });
  for (const file of segments) {
    const parts = file.split(sep);
    const start = parts.findIndex((part) => part.startsWith("__next."));
    const name = parts.slice(start).join(".");
    copyFileSync(join(root, file), join(root, ...parts.slice(0, start), name));
  }
  console.log(`Prepared ${segments.length} static navigation segments.`);
}
