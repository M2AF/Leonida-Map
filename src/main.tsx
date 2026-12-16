// First: it may move progress from the old address before anything reads localStorage.
import "./moved";
import "maplibre-gl/dist/maplibre-gl.css";
import "./styles.css";
import { render } from "@solidjs/web";
import { App } from "./App";
import { loadData } from "./data";
import { dir, lang, t } from "./i18n";

document.documentElement.lang = lang;
document.documentElement.dir = dir;

// Unregister any stale service worker so local offline builds always reflect the latest code immediately.
if ("serviceWorker" in navigator) {
  void navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const r of regs) void r.unregister();
  });
}

const root = document.getElementById("app")!;
try {
  const data = await loadData();
  render(() => <App data={data} />, root);
} catch (err) {
  root.innerHTML = `<p class="load-error">${t("loadError", { error: String(err).replace(/</g, "&lt;") })}</p>`;
  throw err;
}
