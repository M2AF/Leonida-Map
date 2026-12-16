const { app, BrowserWindow, ipcMain, protocol, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

// Keep userData portable right next to the .exe when packaged (falls back to %APPDATA% if read-only).
if (app.isPackaged) {
  const portableDir = path.join(path.dirname(process.execPath), "user-data");
  try {
    fs.mkdirSync(portableDir, { recursive: true });
    app.setPath("userData", portableDir);
  } catch {
    // Read-only location (e.g., Program Files): fall back to default Electron userData.
  }
}

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const APP_ROOT = app.isPackaged ? app.getAppPath() : path.join(__dirname, "..");
const SEARCH_DIRS = [path.join(APP_ROOT, "dist"), path.join(APP_ROOT, "public")];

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

function resolveAsset(pathname) {
  let clean = decodeURIComponent(pathname || "/");
  if (clean === "/" || clean === "") clean = "/index.html";
  const normalized = path.normalize(clean).replace(/^(\.\.(\/|\\|$))+/, "");
  for (const dir of SEARCH_DIRS) {
    const full = path.join(dir, normalized);
    if (full.startsWith(dir) && fs.existsSync(full) && fs.statSync(full).isFile()) {
      return full;
    }
  }
  return null;
}

function getWindowStatePath() {
  return path.join(app.getPath("userData"), "window-state.json");
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(getWindowStatePath(), "utf8");
    const parsed = JSON.parse(raw);
    if (typeof parsed.width === "number" && typeof parsed.height === "number") {
      return parsed;
    }
  } catch {
    // First launch
  }
  return { width: 1440, height: 900, isMaximized: false };
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  const isMaximized = win.isMaximized();
  const bounds = isMaximized ? win.getNormalBounds() : win.getBounds();
  try {
    fs.writeFileSync(
      getWindowStatePath(),
      JSON.stringify({ x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, isMaximized }, null, 2),
    );
  } catch {
    // Ignore write failures
  }
}

function createWindow() {
  const state = loadWindowState();
  const win = new BrowserWindow({
    x: state.x,
    y: state.y,
    width: Math.max(800, state.width || 1440),
    height: Math.max(600, state.height || 900),
    minWidth: 720,
    minHeight: 500,
    title: "Leonida — GTA 6 Offline Map",
    backgroundColor: "#0f1d30",
    frame: false,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (state.isMaximized) win.maximize();
  win.once("ready-to-show", () => win.show());

  let saveTimer;
  const scheduleSave = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveWindowState(win), 250);
  };
  win.on("resize", scheduleSave);
  win.on("move", scheduleSave);
  win.on("close", () => saveWindowState(win));

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  win.loadURL("app://leonida/");
}

app.whenReady().then(() => {
  protocol.handle("app", async (request) => {
    const url = new URL(request.url);
    const file = resolveAsset(url.pathname);
    if (!file) {
      return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain" } });
    }
    const ext = path.extname(file).toLowerCase();
    const data = await fs.promises.readFile(file);
    return new Response(data, {
      status: 200,
      headers: {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "no-cache",
      },
    });
  });

  ipcMain.on("win:minimize", (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
  ipcMain.on("win:maximize", (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (!win) return;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });
  ipcMain.on("win:close", (e) => BrowserWindow.fromWebContents(e.sender)?.close());

  createWindow();
});

app.on("window-all-closed", () => {
  app.quit();
});
