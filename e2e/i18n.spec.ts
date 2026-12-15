import { expect, test, type Page } from "@playwright/test";

// Interface languages and translated map data (src/i18n.ts, src/l10n.ts).

const mapReady = (page: Page) => page.locator("#map[data-ready]").waitFor();
const popup = (page: Page) => page.locator(".maplibregl-popup:not(.tip) .maplibregl-popup-content");
const openPanel = async (page: Page) => {
  if ((await page.locator("body").getAttribute("class"))?.includes("closed"))
    await page.locator(".ctl-filters").click();
};

for (const [lang, filters, name] of [
  ["fr", "Filtres", "Coffre à butin jaune (toit de la station-service)"],
  ["de", "Filter", "Gelbe Beutekiste (Tankstellendach)"],
  ["es", "Filtros", "Caja de botín amarilla (tejado de la gasolinera)"],
] as const)
  test(`?lang=${lang} shows the interface and the data in that language`, async ({ page }) => {
    await page.goto(`./?lang=${lang}&id=yellow-loot-box-9115`);
    await mapReady(page);
    await expect(page.locator(".ctl-filters")).toContainText(filters);
    await expect(popup(page).locator("h3")).toHaveText(name);
    await expect(popup(page).locator(".pop-orig")).toHaveText("Yellow Loot Box (gas station roof)");
  });

test("?lang=ru shows the interface and the data in Russian, and the choice sticks", async ({ page }) => {
  await page.goto("./?lang=ru&id=yellow-loot-box-9115");
  await mapReady(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator(".ctl-filters")).toContainText("Фильтры");
  // A descriptive name is translated, with the original under it; the description is in Russian.
  await expect(popup(page).locator("h3")).toContainText("ящик");
  await expect(popup(page).locator(".pop-orig")).toHaveText("Yellow Loot Box (gas station roof)");
  await expect(popup(page).locator(".pop-body > p:not(.pop-orig, .pop-edition)").first()).toContainText(/[а-яё]/i);

  // Reopening without ?lang keeps Russian.
  await page.goto("./");
  await mapReady(page);
  await expect(page.locator(".ctl-filters")).toContainText("Фильтры");
});

test("search works in Russian and in English on the Russian map", async ({ page }) => {
  await page.goto("./?lang=ru");
  await mapReady(page);
  await openPanel(page);
  const q = page.locator("#q");
  await q.fill("сейфы");
  await expect(page.locator("#results [role=group][aria-label=Категории] [role=option]").first()).toContainText(
    "Сейфы",
  );
  await q.fill("safes");
  await expect(page.locator("#results [role=group][aria-label=Категории] [role=option]").first()).toContainText(
    "Сейфы",
  );
  await q.fill("ritz");
  await expect(page.locator("#results [role=option]", { hasText: "Vice Regal" })).toBeVisible();
});

test("the language menu switches and reloads", async ({ page }) => {
  await page.goto("./?lang=ru");
  await mapReady(page);
  await openPanel(page);
  await page.locator("select.lang").selectOption("de");
  await mapReady(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.locator(".ctl-filters")).toContainText("Filter");
});
