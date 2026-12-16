import { createContext, createEffect, createMemo, createSignal, untrack, useContext } from "solid-js";
import type { Data } from "./data";
import type { MapController } from "./map";
import { readUrl, writeUrl, type Filters, type Style, type View } from "./url";
import { decodeProgress, encodeProgress, trackableIds, type Decoded } from "./progress";

const SESSION_KEY = "leonida_session_v1";

type SavedSession = {
  style?: Style;
  kinds?: string[];
  labels?: boolean;
  hideFound?: boolean;
  hideUltimate?: boolean;
  district?: string;
  panelOpen?: boolean;
  activeTab?: string;
  openGroups?: string[];
  view?: View;
};

export const BASE = location.origin + location.pathname;

const store = {
  get<T>(key: string, fallback: T): T {
    try {
      return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* private mode: keep it in memory only */
    }
  },
};

/** Everything the UI shares: the URL-backed filters, "found" progress, panel and map handles. */
export function createAppState(data: Data) {
  const validKinds = new Set(Object.keys(data.counts));
  const hasUrlQuery = location.search.length > 1;
  const saved = store.get<SavedSession | null>(SESSION_KEY, null);
  // Clean first-launch default: all categories OFF so the map starts uncluttered.
  const init = readUrl(location.search, validKinds, []);
  const itemById = new Map(data.items.map((it) => [it.id, it]));

  const known = (d?: string) => (data.districts.some((x) => x.name === d) ? d : undefined);

  // If opened without explicit URL query params, restore the user's exact last session.
  const initStyle: Style = !hasUrlQuery && (saved?.style === "day" || saved?.style === "night")
    ? saved.style
    : init.filters.style;
  const initKinds = !hasUrlQuery && Array.isArray(saved?.kinds)
    ? new Set(saved.kinds.filter((k) => validKinds.has(k)))
    : init.filters.kinds;
  const initLabels = !hasUrlQuery && typeof saved?.labels === "boolean" ? saved.labels : init.filters.labels;
  const initHideFound = !hasUrlQuery && typeof saved?.hideFound === "boolean" ? saved.hideFound : init.filters.hideFound;
  const initHideUltimate = !hasUrlQuery && typeof saved?.hideUltimate === "boolean" ? saved.hideUltimate : !!init.filters.hideUltimate;
  const initDistrict = !hasUrlQuery && saved ? known(saved.district) : known(init.filters.district);
  const initPanelOpen = !init.embed && (typeof saved?.panelOpen === "boolean" ? saved.panelOpen : innerWidth >= 800);
  const initTab = typeof saved?.activeTab === "string" ? saved.activeTab : "__all__";
  // Default: all category groups start collapsed so the menu is clean and scannable.
  const initOpenGroups = Array.isArray(saved?.openGroups) ? new Set(saved.openGroups) : new Set<string>();
  if (!hasUrlQuery && saved?.view && !init.view) {
    init.view = saved.view;
  }

  const [style, setStyle] = createSignal<Style>(initStyle);
  const [kinds, setKinds] = createSignal(initKinds);
  const [labels, setLabels] = createSignal(initLabels);
  const [hideFound, setHideFound] = createSignal(initHideFound);
  const [hideUltimate, setHideUltimate] = createSignal(initHideUltimate);
  const [district, setDistrict] = createSignal(initDistrict);
  const [found, setFound] = createSignal(new Set(store.get<string[]>("found", [])));
  const [panelOpen, setPanelOpen] = createSignal(initPanelOpen);
  const [activeTab, setActiveTab] = createSignal(initTab);
  const [openGroups, setOpenGroups] = createSignal(initOpenGroups);
  const [embedOpen, setEmbedOpen] = createSignal(false);
  const [map, setMap] = createSignal<MapController>();
  const [moves, setMoves] = createSignal(0); // bumps on every pan and zoom, so view-dependent things follow

  const saveSession = () => {
    if (init.embed) return;
    const currentView = untrack(map)?.view() ?? init.view;
    const payload: SavedSession = {
      style: style(),
      kinds: [...kinds()],
      labels: labels(),
      hideFound: hideFound(),
      hideUltimate: hideUltimate(),
      district: district(),
      panelOpen: panelOpen(),
      activeTab: activeTab(),
      openGroups: [...openGroups()],
      view: currentView,
    };
    store.set(SESSION_KEY, payload);
  };

  // Automatically persist every filter, menu, and view change so the app reopens in the exact same state.
  createEffect(
    () => ({
      style: style(),
      kinds: [...kinds()],
      labels: labels(),
      hideFound: hideFound(),
      hideUltimate: hideUltimate(),
      district: district(),
      panelOpen: panelOpen(),
      activeTab: activeTab(),
      openGroups: [...openGroups()],
      moves: moves(),
    }),
    () => saveSession(),
  );
  // Progress links: the trackable ids in the order the link's bits follow, and any link we were opened with.
  const progressIds = trackableIds(data.items, (kind) => !!data.catBy[kind]?.pinnable);
  const [progressOffer, setProgressOffer] = createSignal<Decoded | undefined>(
    init.progress ? decodeProgress(init.progress, progressIds) : undefined,
  );
  const saveFound = (next: Set<string>) => {
    setFound(next);
    store.set("found", [...next]);
  };
  let pendingFocus: string | undefined = init.id; // a search pick, or ?id=, made before the map is ready

  const filters = (): Filters => ({
    style: style(),
    kinds: kinds(),
    labels: labels(),
    hideFound: hideFound(),
    hideUltimate: hideUltimate(),
    district: district(),
  });
  const editKinds = (edit: (next: Set<string>) => void) =>
    setKinds((prev) => {
      const next = new Set(prev);
      edit(next);
      return next;
    });

  const foundByKind = createMemo(() => {
    const tally: Record<string, number> = {};
    for (const id of found()) {
      const k = itemById.get(id)?.kind;
      if (k) tally[k] = (tally[k] ?? 0) + 1;
    }
    return tally;
  });

  return {
    data,
    init,
    itemById,
    style,
    setStyle,
    kinds,
    labels,
    setLabels,
    hideFound,
    setHideFound,
    hideUltimate,
    setHideUltimate,
    district,
    /** Collectibles and activities in a district, and how many of them are marked found. */
    districtProgress(name: string) {
      let total = 0,
        got = 0;
      const done = found();
      for (const it of data.items)
        if (it.district === name && data.catBy[it.kind]?.pinnable) {
          total++;
          if (done.has(it.id)) got++;
        }
      return { got, total };
    },
    /** Shows every location again, not only one district's. */
    allDistricts: () => setDistrict(undefined),
    found,
    foundByKind,
    panelOpen,
    setPanelOpen,
    activeTab,
    setActiveTab,
    openGroups,
    setGroupOpen: (group: string, open: boolean) =>
      setOpenGroups((prev) => {
        const next = new Set(prev);
        if (open) next.add(group);
        else next.delete(group);
        return next;
      }),
    embedOpen,
    setEmbedOpen,
    map,
    setMap,
    moves,
    moved: () => setMoves((n) => n + 1),
    progressOffer,
    /** A link that carries this device's found list. */
    progressLink: () => `${BASE}?progress=${encodeProgress(untrack(found), progressIds)}`,
    /** Applies the progress from the link we were opened with, replacing or adding to this device's. */
    takeProgress(mode: "replace" | "add") {
      const offer = untrack(progressOffer);
      if (offer?.ok)
        saveFound(mode === "replace" ? new Set(offer.found) : new Set([...untrack(found), ...offer.found]));
      setProgressOffer(undefined);
    },
    dismissProgress: () => setProgressOffer(undefined),
    filters,
    isFound: (id: string) => untrack(found).has(id),
    /** Returns the new state: Solid 2 batches writes, so reading found() straight after would be stale. */
    toggleFound(id: string): boolean {
      const next = new Set(untrack(found));
      const on = !next.delete(id);
      if (on) next.add(id);
      saveFound(next);
      return on;
    },
    showKind: (key: string, on: boolean) => editKinds((next) => (on ? next.add(key) : next.delete(key))),
    showAllKinds: () => setKinds(new Set(data.shownKinds.map((k) => k.key))),
    hideAllKinds: () => setKinds(new Set<string>()),
    showGroup: (group: string, on: boolean) =>
      editKinds((next) => {
        for (const k of data.shownKinds) {
          if (k.group !== group) continue;
          if (on) next.add(k.key);
          else next.delete(k.key);
        }
      }),
    /** Zooms to a location. Before the map has loaded, it is remembered and shown once the map is ready. */
    /** Search: show only one category and fit the map to it. */
    showOnly(kind: string) {
      setKinds(new Set([kind]));
      if (innerWidth < 800) setPanelOpen(false);
      untrack(map)?.showKind(kind);
    },
    /** Shows only the locations inside one district and flies to it. */
    showDistrict(name: string) {
      setDistrict(name);
      if (innerWidth < 800) setPanelOpen(false);
      untrack(map)?.showDistrict(name);
    },
    focus(id: string, readyMap?: MapController) {
      const it = itemById.get(data.merged.get(id) ?? id);
      if (!it) return;
      editKinds((next) => next.add(it.kind));
      if (untrack(district) && it.district !== untrack(district)) setDistrict(undefined);
      if (it.edition === "ultimate") setHideUltimate(false);
      if (innerWidth < 800) setPanelOpen(false);
      // readyMap: the caller just set the map; Solid 2 batches writes, so map() would still be stale.
      const ready = readyMap ?? untrack(map);
      if (ready) ready.focus(it.id);
      else pendingFocus = it.id;
    },
    /** Called once by MapView when the map is ready: shows the location picked while it loaded. */
    takePendingFocus() {
      const id = pendingFocus;
      pendingFocus = undefined;
      return id;
    },
    /** Query string for the current filters, plus the current view unless withView is false. */
    link: (withView = true) => writeUrl(filters(), data.defaultKinds, withView ? map()?.view() : undefined),
  };
}

export type AppState = ReturnType<typeof createAppState>;
export const AppContext = createContext<AppState>();
// Solid 2 throws when this runs outside an <AppContext>, so a missing provider fails loudly.
export const useApp = () => useContext(AppContext);
