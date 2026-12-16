import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { exec } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DIRS = [path.join(ROOT, "dist"), path.join(ROOT, "public")];
const HOST = "127.0.0.1";
const START_PORT = Number(process.env.PORT) || 4173;
const AUTO_OPEN = process.argv.includes("--open");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".geojson": "application/geo+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

function resolveFile(urlPath) {
  let clean = decodeURIComponent(urlPath.split("?")[0]);
  if (clean === "/" || clean === "") clean = "/index.html";
  const normalized = path.normalize(clean).replace(/^(\.\.(\/|\\|$))+/, "");
  for (const dir of DIRS) {
    const full = path.join(dir, normalized);
    if (full.startsWith(dir) && fs.existsSync(full) && fs.statSync(full).isFile()) {
      return full;
    }
  }
  return null;
}

const server = http.createServer((req, res) => {
  const file = resolveFile(req.url || "/");
  if (!file) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  const ext = path.extname(file).toLowerCase();
  const contentType = MIME[ext] || "application/octet-stream";
  const cacheControl =
    file.includes(`${path.sep}tiles${path.sep}`) || file.includes(`${path.sep}fonts${path.sep}`)
      ? "public, max-age=86400"
      : "no-cache";
  res.writeHead(200, { "Content-Type": contentType, "Cache-Control": cacheControl });
  fs.createReadStream(file).pipe(res);
});

function listen(port) {
  server.once("error", (err) => {
    if (err.code === "EADDRINUSE") {
      listen(port + 1);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
  server.listen(port, HOST, () => {
    const url = `http://${HOST}:${port}/`;
    console.log(`\n  Leonida Offline Map is running at: ${url}`);
    console.log("  Keep this window open while using the map. Press Ctrl+C to stop.\n");
    if (AUTO_OPEN) {
      exec(`start "" "${url}"`);
    }
  });
}

listen(START_PORT);
