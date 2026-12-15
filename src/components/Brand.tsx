import { useApp } from "../state";
import { t } from "../i18n";

export function Brand() {
  const app = useApp();
  return (
    <div class="brand">
      <div>
        <h1 class="wordmark">Leonida</h1>
        <p class="tagline">{t("tagline")}</p>
      </div>
      <button class="icon-btn" type="button" aria-label={t("hidePanel")} onClick={() => app.setPanelOpen(false)}>
        ×
      </button>
    </div>
  );
}
