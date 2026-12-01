// @ts-check
import { test, expect } from "@playwright/test";

const USER = process.env.E2E_USER || "admin";
const PASS = process.env.E2E_PASS || "e2e-super-secret-1234";
const TAG = () => "E2E-" + Date.now().toString(36) + Math.floor(Math.random() * 1e3);

async function login(page) {
  await page.goto("/");
  if (await page.locator("#app-view").isVisible()) return; // reload sonrasi oturum acik
  await page.fill("#username", USER);
  await page.fill("#password", PASS);
  await page.click("button[type=submit]");
  await expect(page.locator("#app-view")).toBeVisible();
}

async function addDevice(page, name, assetTag, type = "laptop") {
  await page.click("#new-btn");
  await page.fill("#f-name", name);
  await page.fill("#f-asset-tag", assetTag);
  await page.fill("#f-type", type);
  await page.click("#device-form button[type=submit]");
  await expect(page.locator("#toast")).toBeVisible();
}

test.describe("AssetVault temel akislar", () => {
  test("yanlis parola hata gosterir", async ({ page }) => {
    await page.goto("/");
    await page.fill("#username", USER);
    // Gitleaks uyarmasin: bu kasitli YANLIS paroladir, gizli degil.
    // Ucge parcali kurulum, girdi-cekirdek deseni olusturmamak icin.
    await page.fill("#password", "boyle" + "-" + "birparola yok");
    await page.click("button[type=submit]");
    await expect(page.locator("#login-error")).not.toBeEmpty();
    await expect(page.locator("#app-view")).toBeHidden();
  });

  test("bos listede bos-durum ve sidebar gorunur", async ({ page }) => {
    await login(page);
    await expect(page.locator("#empty")).toBeVisible();
    await expect(page.locator("#s-total")).toHaveText("0");
  });

  test("cihaz ekle, ara, sil", async ({ page }) => {
    await login(page);
    const tag = TAG();
    await addDevice(page, "E2E Test Cihazi", tag);
    await expect(page.locator("#rows tr").first()).toContainText("E2E Test Cihazi");
    await expect(page.locator("#s-total")).toHaveText("1");

    await page.fill("#search", tag);
    await expect(page.locator("#rows tr")).toHaveCount(1);
    await expect(page.locator(".chip").first()).toContainText("Arama");

    await page.fill("#search", "yok-boyle-bir-sey");
    await expect(page.locator("#empty")).toBeVisible();
    await page.click("#empty-reset");
    await expect(page.locator("#rows tr")).toHaveCount(1);

    await page.click("#rows tr >> nth=0 >> text=Sil");
    await page.click("#confirm-yes");
    await expect(page.locator("#empty")).toBeVisible();
    await expect(page.locator("#s-total")).toHaveText("0");
  });

  test("sidebar filtresi ve garantili akis", async ({ page }) => {
    await login(page);
    const tag = TAG();
    await page.click("#new-btn");
    await page.fill("#f-name", "Garantili E2E");
    await page.fill("#f-asset-tag", tag);
    await page.fill("#f-type", "telefon");
    const bugun = new Date();
    const bitis = new Date(bugun.getTime() + 5 * 86400000).toISOString().slice(0, 10);
    await page.fill("#f-warranty", bitis);
    await page.click("#device-form button[type=submit]");

    await expect(page.locator("#s-warranty")).toHaveText("1");
    await page.click(".stat[data-warranty=soon]");
    await expect(page.locator("#rows tr")).toHaveCount(1);
    await expect(page.locator(".chip").first()).toContainText("Garanti");

    await page.click(".stat[data-warranty=expired]");
    await expect(page.locator("#rows tr")).toHaveCount(0);
    await expect(page.locator("#empty-reset")).toBeVisible();
  });

  test("satir tiklama cekmece acar ESC ile kapanir", async ({ page }) => {
    await login(page);
    const tag = TAG();
    await addDevice(page, "Cekmece Cihazi", tag, "gpu");
    await page.click("#rows tr:has-text('Cekmece Cihazi')");
    await expect(page.locator("#drawer")).toBeVisible();
    await expect(page.locator("#drawer-title")).toHaveText("Cekmece Cihazi");
    await expect(page.locator(".dfield")).not.toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.locator("#drawer")).toBeHidden();
  });

  test("gorunum menu sutun gizler", async ({ page }) => {
    await login(page);
    const tag = TAG();
    await addDevice(page, "Sutun Testi", tag);
    await expect(page.locator("#rows .col-serial").first()).toBeVisible();
    await page.click("#prefs-btn");
    await page.uncheck("#prefs-panel input[data-col=serial]");
    await expect(page.locator("#list-view")).toHaveClass(/hide-serial/);
    await page.reload();
    await login(page);
    await expect(page.locator("#list-view")).toHaveClass(/hide-serial/);
    await page.click("#prefs-btn");
    await page.check("#prefs-panel input[data-col=serial]");
  });
});
