import { createEffect, For } from "solid-js";
import type { Kind } from "../data";
import { useApp } from "../state";
import { t } from "../i18n";

const ALL_TAB = "__all__";
const slug = (group: string) => group.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/**
 * MapGenie-style category filter: global Show All / Hide All controls, an "All" collapsible overview tab
 * plus per-group tabs, and a hover "Only" button on every category row.
 */
export function CategoryList() {
  const app = useApp();
  const tab = app.activeTab;
  const setTab = app.setActiveTab;
  const tabs: HTMLButtonElement[] = [];

  const totalKinds = () => app.data.shownKinds.length;
  const activeKinds = () => app.data.shownKinds.filter((k) => app.kinds().has(k.key)).length;
  const tabKeys = () => [ALL_TAB, ...app.data.groups];

  // Arrow keys, Home and End move between tabs and pick the one they land on (the ARIA tabs pattern).
  const onKeyDown = (e: KeyboardEvent) => {
    const keys = tabKeys();
    const i = keys.indexOf(tab());
    const rtl = document.dir === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? keys.length - 1
          : step
            ? (i + step + keys.length) % keys.length
            : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(keys[next]);
    tabs[next]?.focus();
  };

  return (
    <>
      <div class="quick-actions">
        <button
          type="button"
          class="qa-btn"
          disabled={activeKinds() === totalKinds()}
          onClick={() => app.showAllKinds()}
        >
          Show All
        </button>
        <button
          type="button"
          class="qa-btn"
          disabled={activeKinds() === 0}
          onClick={() => app.hideAllKinds()}
        >
          Hide All
        </button>
        <span class="qa-count" title="Visible categories">
          {activeKinds()} / {totalKinds()}
        </span>
      </div>
      <div class="tabs" role="tablist" aria-label={t("groupCategories")} onKeyDown={onKeyDown}>
        <button
          type="button"
          role="tab"
          ref={(el) => (tabs[0] = el)}
          id="tab-all"
          aria-selected={tab() === ALL_TAB ? "true" : "false"}
          aria-controls="group-all"
          tabindex={tab() === ALL_TAB ? 0 : -1}
          onClick={() => setTab(ALL_TAB)}
        >
          All
        </button>
        <For each={app.data.groups}>
          {(group, i) => (
            <GroupTab
              group={group}
              selected={tab() === group}
              ref={(el) => (tabs[i() + 1] = el)}
              onClick={setTab}
            />
          )}
        </For>
      </div>
      <div id="group-all" role="tabpanel" aria-labelledby="tab-all" hidden={tab() !== ALL_TAB}>
        <For each={app.data.groups}>{(group) => <CollapsibleGroup group={group} />}</For>
      </div>
      <For each={app.data.groups}>{(group) => <GroupPanel group={group} hidden={tab() !== group} />}</For>
    </>
  );
}

function GroupTab(props: {
  group: string;
  selected: boolean;
  ref: (el: HTMLButtonElement) => void;
  onClick: (group: string) => void;
}) {
  const app = useApp();
  // Found and total over the group's trackable categories; groups with none (Places) get no bar.
  const progress = () => {
    let got = 0,
      total = 0;
    for (const k of app.data.shownKinds)
      if (k.group === props.group && k.pinnable) {
        total += app.data.counts[k.key];
        got += app.foundByKind()[k.key] ?? 0;
      }
    return { got, total };
  };
  return (
    <button
      type="button"
      role="tab"
      ref={props.ref}
      id={`tab-${slug(props.group)}`}
      aria-selected={props.selected ? "true" : "false"}
      aria-controls={`group-${slug(props.group)}`}
      tabindex={props.selected ? 0 : -1}
      onClick={() => props.onClick(props.group)}
    >
      {app.data.groupName(props.group)}
      {progress().total > 0 && (
        <>
          <span class="sr">, {t("districtProgress", progress())}</span>
          <i class="meter" aria-hidden="true">
            <b style={{ width: `${(100 * progress().got) / progress().total}%` }} />
          </i>
        </>
      )}
    </button>
  );
}

function GroupPanel(props: { group: string; hidden: boolean }) {
  const app = useApp();
  const kinds = () => app.data.shownKinds.filter((k) => k.group === props.group);
  const on = () => kinds().filter((k) => app.kinds().has(k.key)).length;
  let all!: HTMLInputElement;
  // Some shown, some not: the switch sits halfway. There is no attribute for that, only the property.
  createEffect(
    () => on() > 0 && on() < kinds().length,
    (some) => {
      all.indeterminate = some;
    },
  );
  return (
    <section
      class="group"
      role="tabpanel"
      id={`group-${slug(props.group)}`}
      aria-labelledby={`tab-${slug(props.group)}`}
      hidden={props.hidden}
    >
      <label class="group-head">
        <span>{t("shownOf", { on: on(), total: kinds().length })}</span>
        <input
          ref={all}
          class="switch"
          type="checkbox"
          aria-label={t("showAll")}
          checked={on() === kinds().length}
          onChange={() => app.showGroup(props.group, on() < kinds().length)}
        />
      </label>
      <For each={kinds()}>{(kind) => <CategoryRow kind={kind} />}</For>
    </section>
  );
}

function CollapsibleGroup(props: { group: string }) {
  const app = useApp();
  const kinds = () => app.data.shownKinds.filter((k) => k.group === props.group);
  const on = () => kinds().filter((k) => app.kinds().has(k.key)).length;
  let all!: HTMLInputElement;
  createEffect(
    () => on() > 0 && on() < kinds().length,
    (some) => {
      all.indeterminate = some;
    },
  );
  return (
    <details
      class="group"
      open={app.openGroups().has(props.group)}
      onToggle={(e) => app.setGroupOpen(props.group, e.currentTarget.open)}
    >
      <summary class="group-head">
        <span class="chev" aria-hidden="true">▾</span>
        <h2>{app.data.groupName(props.group)}</h2>
        <span class="group-count">{on()} / {kinds().length}</span>
        <input
          ref={all}
          class="switch"
          type="checkbox"
          aria-label={`Toggle ${app.data.groupName(props.group)}`}
          checked={on() === kinds().length}
          onClick={(e) => e.stopPropagation()}
          onChange={() => app.showGroup(props.group, on() < kinds().length)}
        />
      </summary>
      <For each={kinds()}>{(kind) => <CategoryRow kind={kind} />}</For>
    </details>
  );
}

function CategoryRow(props: { kind: Kind }) {
  const app = useApp();
  const total = () => app.data.counts[props.kind.key];
  return (
    <label class="kind">
      <input
        class="sr"
        type="checkbox"
        name="kinds"
        value={props.kind.key}
        checked={app.kinds().has(props.kind.key)}
        onChange={(e) => app.showKind(props.kind.key, e.currentTarget.checked)}
      />
      <img src={app.map()?.kindIcon(props.kind.key)} alt="" />
      <span class="name">{props.kind.name}</span>
      <button
        type="button"
        class="only-btn"
        title={`Show only ${props.kind.name}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          app.showOnly(props.kind.key);
        }}
      >
        Only
      </button>
      <span class="count">
        {props.kind.pinnable ? t("countOf", { got: app.foundByKind()[props.kind.key] ?? 0, total: total() }) : total()}
      </span>
    </label>
  );
}
