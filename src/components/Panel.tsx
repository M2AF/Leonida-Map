import { createEffect, untrack } from "solid-js";
import { useApp } from "../state";
import { Brand } from "./Brand";
import { Search } from "./Search";
import { MapOptions } from "./MapOptions";
import { CategoryList } from "./CategoryList";
import { InView } from "./InView";
import { PanelFooter } from "./PanelFooter";
import { t } from "../i18n";

/** The floating side panel. It slides away when closed; the map's Filters button brings it back. */
export function Panel() {
  const app = useApp();

  createEffect(
    () => app.panelOpen(),
    (open) => {
      document.body.classList.toggle("closed", !open);
      const t = setTimeout(() => untrack(app.map)?.invalidate(), 260); // after the slide
      return () => clearTimeout(t);
    },
  );

  return (
    <>
      <aside id="side" aria-label={t("mapOptions")}>
        <header>
          <Brand />
          <Search />
        </header>
        <MapOptions />
        <div id="scroll">
          <CategoryList />
          <InView />
        </div>
        <PanelFooter />
      </aside>
      <button
        type="button"
        class="side-toggle"
        aria-label={app.panelOpen() ? "Collapse menu" : "Expand menu"}
        title={app.panelOpen() ? "Hide menu" : "Show menu"}
        onClick={() => app.setPanelOpen((v) => !v)}
      >
        <span aria-hidden="true">{app.panelOpen() ? "‹" : "›"}</span>
      </button>
    </>
  );
}
