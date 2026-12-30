import fs from "node:fs";
import path from "node:path";
import os from "node:os";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sweet-studio-"));
fs.copyFileSync("profile.json", path.join(dir, "profile.json"));
fs.mkdirSync(path.join(dir, "content", "posts"), { recursive: true });
fs.mkdirSync(path.join(dir, "public", "files", "posts"), { recursive: true });
process.chdir(dir);
await import("../scripts/studio.mjs");
