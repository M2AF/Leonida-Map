import { createEffect, Show, untrack } from "solid-js";
import type { Data } from "./data";
import { AppContext, createAppState } from "./state";
import { MapView } from "./components/MapView";
import { Panel } from "./components/Panel";
import { EmbedDialog } from "./components/EmbedDialog";
import { ProgressDialog } from "./components/ProgressDialog";

type DesktopWindowApi = {
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
};

declare global {
  interface Window {
    leonidaWindow?: DesktopWindowApi;
  }
}

export function App(props: { data: Data }) {
  const app = createAppState(untrack(() => props.data)); // loaded once before render; never changes
  const desktop = window.leonidaWindow;

  document.body.classList.toggle("embed", app.init.embed);
  document.body.classList.toggle("desktop", !!desktop);
  // The address bar always holds the current filters and view, so any view can be shared.
  createEffect(
    () => ({ ready: !!app.map(), query: app.link(), moves: app.moves() }),
    ({ ready, query }) => {
      if (ready && !app.init.embed && !desktop) history.replaceState(null, "", `${location.pathname}?${query}`);
    },
  );

  return (
    <AppContext value={app}>
      <Show when={desktop}>
        {(win) => (
          <>
            <div class="window-drag-strip" aria-hidden="true" />
            <div class="window-controls" aria-label="Window controls">
              <button type="button" class="wc-btn" title="Minimize" onClick={() => win().minimize()}>
                &#x2013;
              </button>
              <button type="button" class="wc-btn" title="Maximize / Restore" onClick={() => win().toggleMaximize()}>
                &#x25A1;
              </button>
              <button type="button" class="wc-btn wc-close" title="Close" onClick={() => win().close()}>
                &#x2715;
              </button>
            </div>
          </>
        )}
      </Show>
      <MapView />
      <Panel />
      <EmbedDialog />
      <ProgressDialog />
    </AppContext>
  );
}
