import { expect, test } from "./observed-test";

test("the lean landing keeps its navigation and passport accessible with reduced motion", async ({ page }) => {
  const requested: string[] = [];
  const transfers: Promise<number>[] = [];
  page.on("request", (request) => requested.push(new URL(request.url()).pathname));
  page.on("requestfinished", (request) => transfers.push(request.sizes()
    .then(({ responseBodySize, responseHeadersSize }) => responseBodySize + responseHeadersSize)));
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toMatch(/nonce-[^']+'.*img-src 'self'.*frame-ancestors 'none'/);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response?.headers()["permissions-policy"]).toContain("camera=()");
  await expect(page.getByRole("heading", { name: "Every ground has talent." })).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Initial Synthetic Calibration References" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#home").getByRole("link", { name: "Explore Guest Pass" })).toBeFocused();

  const menu = page.getByRole("button", { name: "Menu" });
  const primary = page.getByRole("navigation", { name: "Main navigation" });
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(primary).toBeHidden();
  await menu.click();
  await expect(primary.getByRole("link", { name: "Open Trials" })).toBeVisible();
  for (const selector of [".stadium-cta .button", ".site-header .nav-entry", ".site-header .nav-link"]) {
    const link = page.locator(selector).first();
    await expect(link).toHaveCSS("text-decoration-line", "none");
    await link.hover();
    await expect(link).toHaveCSS("text-decoration-line", "none");
  }
  await expect(page.locator(".stadium-backdrop")).toHaveAttribute("data-renderer", "fallback");
  await expect(page.locator(".stadium-towns")).toHaveCSS("position", "static");
  expect(await page.locator("[id]").evaluateAll((elements) => elements.map((element) => element.id).filter((id, index, ids) => ids.indexOf(id) !== index))).toEqual([]);
  await expect(page.locator(".stadium-line span").first()).toHaveCSS("animation-name", "none");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const landingBytes = (await Promise.all(transfers)).reduce((total, bytes) => total + bytes, 0);
  console.log(`Landing transfer with reduced motion: ${landingBytes} bytes`);
  expect(requested.filter((url) => url.endsWith(".woff2"))).toHaveLength(2);
  expect(requested).toContain("/images/stadium-poster-mobile.webp");
  expect(requested).toContain("/images/logo-mark.webp");
  expect(requested).not.toContain("/models/stadium.glb");
  await expect(page.locator(".stadium-webgl-canvas")).toHaveCount(0);
  expect(requested).not.toContain("/textures/turf.jpg");
  expect(landingBytes).toBeLessThanOrEqual(260 * 1024);
  for (const link of await page.locator(".button, .nav-entry, .nav-link").all()) {
    await expect(link).toHaveCSS("text-decoration-line", "none");
    if (await link.isVisible()) {
      await link.hover();
      await expect(link).toHaveCSS("text-decoration-line", "none");
    }
  }

  const radar = page.locator("#radar");
  await expect(radar.locator(".card-rating strong")).toHaveText("76");
  await radar.getByRole("button", { name: "Gumla" }).click();
  await expect(radar.locator(".stadium-passport-card").getByText("Gumla, Jharkhand")).toBeVisible();
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const crest = page.locator(".wordmark-mark");
    const size = width <= 928 ? "40px" : "48px";
    await expect(crest).toHaveCSS("width", size);
    await expect(crest).toHaveCSS("height", size);
    const home = await page.locator(".wordmark").boundingBox();
    const navigation = await page.locator(width <= 928 ? ".nav-toggle" : ".nav-drawer").boundingBox();
    expect(home!.height).toBeGreaterThanOrEqual(44);
    expect(navigation!.x).toBeGreaterThanOrEqual(home!.x + home!.width);
    expect(navigation!.y).toBeLessThan(home!.y + home!.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.locator("#home").getByRole("link", { name: "Explore Guest Pass", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Guest Pass" })).toBeVisible();
  const demo = await page.request.get("/demo");
  const nonce = demo.headers()["content-security-policy"].match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(response?.headers()["content-security-policy"]).not.toContain(`nonce-${nonce}'`);
  expect(await demo.text()).toContain(`nonce="${nonce}"`);
});

test("the five chapters and compact district grid work when WebGL is unavailable", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, context: string, ...options: unknown[]) {
      if (context === "webgl2") {
        document.documentElement.dataset.webglBlocked = "true";
        return null;
      }
      return Reflect.apply(getContext, this, [context, ...options]);
    } as typeof getContext;
  });
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-webgl-blocked", "true");
  await expect(page.locator(".stadium-still")).toBeVisible();
  await expect(page.locator(".stadium-backdrop")).toHaveAttribute("data-renderer", "fallback");
  const story = page.locator(".stadium-story");
  await expect(story).toHaveAttribute("data-chapter", "home");
  await page.getByRole("navigation", { name: "Landing chapters" }).getByRole("link", { name: "Drills" }).click();
  await expect(story).toHaveAttribute("data-chapter", "drills");
  const towns = page.locator(".stadium-towns");
  await expect(towns).toHaveCSS("position", "static");
  await page.locator("#trials").scrollIntoViewIfNeeded();
  await expect(story).toHaveAttribute("data-chapter", "trials");
  for (const [index, name, code] of [[0, "Imphal", "MN"], [1, "Malappuram", "KL"], [2, "Margao", "GA"], [3, "Gumla", "JH"]] as const) {
    const link = towns.getByRole("link", { name: new RegExp(name) });
    await expect(link).toHaveAttribute("href", `/trials?state=${code}`);
    await link.focus();
    await expect(story).toHaveAttribute("data-active-hub", String(index));
    await expect(link).toHaveAttribute("data-active", "true");
    await expect(link).toHaveCSS("text-decoration-line", "none");
  }
  await towns.getByRole("link", { name: /Imphal/ }).focus();
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator("#trials").scrollIntoViewIfNeeded();
    for (const name of ["Imphal", "Malappuram", "Margao", "Gumla"]) {
      const hub = towns.getByText(name, { exact: true });
      await expect(hub).toBeInViewport();
      expect(await hub.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth && element.scrollWidth <= element.clientWidth;
      })).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.locator("#radar").scrollIntoViewIfNeeded();
  await expect(story).toHaveAttribute("data-chapter", "radar");
  await expect(page.locator("#radar .card-rating strong")).toHaveText("76");
  await page.locator("#radar").getByRole("button", { name: "Gumla" }).click();
  await expect(story).toHaveAttribute("data-active-hub", "3");
  await expect(towns.getByRole("link", { name: /Gumla/ })).toHaveAttribute("data-active", "true");
  await page.locator("#end").scrollIntoViewIfNeeded();
  await expect(story).toHaveAttribute("data-chapter", "end");
  for (const width of [320, 360, 768]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test("the launcher starts, switches and signs out of a synthetic workspace", async ({ page }) => {
  await page.goto("/demo");
  await expect(page.getByText("Guest workspaces use sample profiles.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Guest Player" }).click();
  await expect(page.getByRole("heading", { name: "Playing as Guardian" })).toBeVisible();
  await page.getByRole("link", { name: "ScoutBharat home" }).click();
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => page.getByText("Grassroots football · India", { exact: true }).evaluate((label) =>
      label.getBoundingClientRect().top - document.querySelector(".site-header")!.getBoundingClientRect().bottom)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("navigation", { name: "Account access" }).getByRole("link", { name: "Guest Pass", exact: true })).toHaveCount(0);
  await expect(page.locator("#home").getByRole("link", { name: "Enter Drill Arena" })).toHaveAttribute("href", "/capture");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator("#home").getByRole("link", { name: "Open Workspace" }).click();
  const builder = page.getByRole("form", { name: "Synthetic player card builder" });
  await builder.getByLabel("Fictional initials").selectOption("T.R.");
  await builder.getByLabel("Age bracket").selectOption("U-19");
  await builder.getByLabel("Position").selectOption("GK");
  await builder.getByLabel("District hub").selectOption("gumla");
  await expect(page.getByRole("heading", { name: "T.R. U-19 · GK" })).toBeVisible();
  await builder.getByRole("button", { name: "Save synthetic player" }).click();
  await builder.getByRole("link", { name: "Open new player passport" }).click();
  await expect(page.getByRole("heading", { name: "Player passport" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Print Tactical Dossier" })).toHaveCSS("text-decoration-line", "none");
  await page.getByRole("link", { name: "Print Tactical Dossier" }).hover();
  await expect(page.getByRole("link", { name: "Print Tactical Dossier" })).toHaveCSS("text-decoration-line", "none");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator(".matchday-switch summary").click();
  await expect(page.getByRole("navigation", { name: "Matchday workspace" })).toBeVisible();
  await page.locator(".matchday-switch summary").click();
  await page.getByRole("link", { name: "Capture another drill" }).click();
  for (const width of [320, 360, 768]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole("radio", { name: "Illinois agility shuttle" }).check();
  await expect(page.getByRole("heading", { name: "Pitch telemetry" })).toBeVisible();
  await expect(page.getByText("22 cm", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator(".matchday-switch summary").click();
  await page.getByRole("button", { name: "Switch to PT teacher" }).click();
  await expect(page.getByRole("heading", { name: "Playing as PT teacher" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Teacher endorsement desk" })).toBeVisible();
  await page.getByRole("button", { name: "Record school endorsement" }).click();
  await expect(page.getByText("School endorsement recorded.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Guardian", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Playing as Guardian" })).toBeVisible();
  const teacher = page.getByRole("button", { name: "PT teacher" });
  await expect(teacher).toBeEnabled();
  await teacher.click();
  await expect(page.getByRole("heading", { name: "Playing as PT teacher" })).toBeVisible();
  await page.getByRole("button", { name: "Academy scout" }).click();
  await expect(page.getByRole("heading", { name: "Playing as Academy scout" })).toBeVisible();
  const session = await page.request.get("/api/auth/get-session");
  expect(session.headers()["cache-control"]).toContain("no-store");
  expect(Object.keys((await session.json()).data).sort()).toEqual(["csrfToken", "expiresAt", "persona", "workspaceId"]);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Playing as Academy scout" })).toBeVisible();
  await page.getByRole("button", { name: "End guest session" }).click();
  await expect(page.getByRole("button", { name: "Guest Player" })).toBeVisible();
});

test("desktop reduced-motion landing uses the matching poster within the core budget", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests: string[] = [];
  const transfers: Promise<number>[] = [];
  page.on("request", (request) => requests.push(new URL(request.url()).pathname));
  page.on("requestfinished", (request) => transfers.push(request.sizes()
    .then(({ responseBodySize, responseHeadersSize }) => responseBodySize + responseHeadersSize)));
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(page.locator(".stadium-backdrop")).toHaveAttribute("data-renderer", "fallback");
  await expect(page.locator(".stadium-webgl-canvas")).toHaveCount(0);
  expect(requests).toContain("/images/stadium-poster.webp");
  expect(requests).not.toContain("/models/stadium.glb");
  const bytes = (await Promise.all(transfers)).reduce((sum, part) => sum + part, 0);
  console.log(`Desktop reduced-motion landing transfer: ${bytes} bytes`);
  expect(bytes).toBeLessThanOrEqual(260 * 1024);
});
