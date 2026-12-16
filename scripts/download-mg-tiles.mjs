import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, "..", "public", "tiles-mg");
const agent = new https.Agent({ keepAlive: true, maxSockets: 48 });

const STYLES = [
  { name: "day", remote: "day-v2" },
  { name: "night", remote: "night-v3" },
];

// Island bounding box in 1024-unit MapGenie space (with generous water halo margin):
// Land is [331..703, 241..784]; halo extends to ~[240..780, 140..880].
function buildTileList() {
  const list = [];
  for (let z = 8; z <= 15; z++) {
    const n = 2 ** (z - 8);
    const base = 127 * n;
    let x0 = 0, x1 = n - 1, y0 = 0, y1 = n - 1;
    if (z >= 14) {
      x0 = Math.max(0, Math.floor((235 / 1024) * n));
      x1 = Math.min(n - 1, Math.ceil((790 / 1024) * n));
      y0 = Math.max(0, Math.floor((135 / 1024) * n));
      y1 = Math.min(n - 1, Math.ceil((885 / 1024) * n));
    }
    for (let ly = y0; ly <= y1; ly++) {
      for (let lx = x0; lx <= x1; lx++) {
        list.push({ z, x: base + lx, y: base + ly });
      }
    }
  }
  return list;
}

function downloadOne(url, dest, attempt = 0) {
  return new Promise((resolve) => {
    const req = https.get(url, { agent, timeout: 15000 }, (res) => {
      if (res.statusCode === 200) {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => {
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.writeFileSync(dest, Buffer.concat(chunks));
          resolve("ok");
        });
        res.on("error", () => {
          if (attempt < 3) resolve(downloadOne(url, dest, attempt + 1));
          else resolve("err");
        });
      } else {
        res.resume();
        if (res.statusCode === 404) resolve("404");
        else if (attempt < 3) setTimeout(() => resolve(downloadOne(url, dest, attempt + 1)), 500 * (attempt + 1));
        else resolve("err");
      }
    });
    req.on("timeout", () => {
      req.destroy();
    });
    req.on("error", () => {
      if (attempt < 3) setTimeout(() => resolve(downloadOne(url, dest, attempt + 1)), 500 * (attempt + 1));
      else resolve("err");
    });
  });
}

async function run() {
  const tiles = buildTileList();
  console.log(`Planned ${tiles.length} tiles per style (${tiles.length * STYLES.length} total across Day & Night).`);

  for (const style of STYLES) {
    const t0 = Date.now();
    let idx = 0, ok = 0, skipped = 0, missing = 0, err = 0;
    const total = tiles.length;

    const workers = Array.from({ length: 40 }, async () => {
      while (true) {
        const i = idx++;
        if (i >= total) break;
        const { z, x, y } = tiles[i];
        const dest = path.join(OUT, style.name, String(z), String(y), `${x}.jpg`);
        if (fs.existsSync(dest) && fs.statSync(dest).size > 0) {
          skipped++;
        } else {
          const url = `https://tiles.mapgenie.io/games/grand-theft-auto-6/leonida/${style.remote}/${z}/${y}/${x}.jpg`;
          const r = await downloadOne(url, dest);
          if (r === "ok") ok++;
          else if (r === "404") missing++;
          else err++;
        }
        const done = ok + skipped + missing + err;
        if (done % 1000 === 0 || done === total) {
          const sec = ((Date.now() - t0) / 1000).toFixed(1);
          console.log(`[${style.name}] ${done}/${total} (ok:${ok} skip:${skipped} 404:${missing} err:${err}) ${sec}s`);
        }
      }
    });
    await Promise.all(workers);
  }
  console.log("All MapGenie Day & Night tiles downloaded!");
}

run();
