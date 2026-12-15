import { For, Show } from "solid-js";
import type { Style } from "../url";
import { useApp } from "../state";
import { copy } from "../copy";
import { t } from "../i18n";

const STYLES: { value: Style; label: () => string }[] = [
  { value: "night", label: () => t("night") },
  { value: "day", label: () => t("day") },
];

/** Base map switch plus the district and found toggles. */
export function MapOptions() {
  const app = useApp();
  const progress = (name: string) => {
    const p = app.districtProgress(name);
    return t("districtProgress", { got: p.got, total: p.total });
  };
  return (
    <div class="bar">
      <div class="seg" role="radiogroup" aria-label={t("baseMap")}>
        <For each={STYLES}>
          {(s) => (
            <label>
              <input
                type="radio"
                name="style"
                value={s.value}
                checked={app.style() === s.value}
                onChange={() => app.setStyle(s.value)}
              />{" "}
              {s.label()}
            </label>
          )}
        </For>
      </div>
      <Show when={app.district()}>
        {(name) => (
          <button
            class="chip chip-on"
            type="button"
            aria-label={t("onlyDistrictLabel", { name: name(), progress: progress(name()) })}
            onClick={app.allDistricts}
          >
            {t("onlyDistrict", { name: name(), progress: progress(name()) })} <span aria-hidden="true">×</span>
          </button>
        )}
      </Show>
      <Chip label={t("districts")} name="labels" checked={app.labels()} onChange={app.setLabels} />
      <Chip label={t("hideFound")} name="hidefound" checked={app.hideFound()} onChange={app.setHideFound} />
      <Chip label={t("standardEdition")} name="edition" checked={app.hideUltimate()} onChange={app.setHideUltimate} />
      <button
        class="chip share-progress"
        type="button"
        title={t("shareProgressTitle")}
        onClick={(e) => void copy(app.progressLink(), e.currentTarget)}
      >
        {t("shareProgress")}
      </button>
    </div>
  );
}

function Chip(props: { label: string; name: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label class="chip">
      <input
        type="checkbox"
        name={props.name}
        checked={props.checked}
        onChange={(e) => props.onChange(e.currentTarget.checked)}
      />{" "}
      {props.label}
    </label>
  );
}
