import { createServer } from "node:http";
import fs from "node:fs";
import path from "node:path";
const prefix = process.env.GITHUB_PAGES === "true" ? "/Personal-Website" : "";
const root = path.resolve("out");
createServer((req, res) => {
  try {
    const url = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname
    );
    if (!url.startsWith(prefix + "/")) throw Error();
    let file = path.resolve(root, url.slice(prefix.length + 1));
    if (file !== root && !file.startsWith(root + path.sep)) throw Error();
    if (fs.existsSync(file + ".html")) file += ".html";
    else if (fs.statSync(file).isDirectory())
      file = path.join(file, "index.html");
    const data = fs.readFileSync(file);
    const mime = {
      html: "text/html",
      css: "text/css",
      js: "text/javascript",
      json: "application/json",
      webp: "image/webp",
      svg: "image/svg+xml",
      png: "image/png",
      pdf: "application/pdf",
      txt: "text/plain",
      webmanifest: "application/manifest+json"
    };
    res.setHeader(
      "Content-Type",
      mime[path.extname(file).slice(1)] || "application/octet-stream"
    );
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4472, "127.0.0.1");
