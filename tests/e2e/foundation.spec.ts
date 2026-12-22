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
  await expect(page.locator(".stadium-line span").first()).toHaveCSS("animation-name", "none");
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const landingBytes = (await Promise.all(transfers)).reduce((total, bytes) => total + bytes, 0);
  console.log(`Landing transfer with reduced motion: ${landingBytes} bytes`);
  expect(requested.filter((url) => url.endsWith(".woff2"))).toHaveLength(2);
  expect(requested).toContain("/images/stadium-poster.webp");
  expect(requested).not.toContain("/models/stadium.glb");
  await expect(page.locator(".stadium-webgl-canvas")).toHaveCount(0);
  expect(requested).not.toContain("/textures/turf.jpg");
  expect(landingBytes).toBeLessThanOrEqual(250 * 1024);

  const radar = page.locator("#radar");
  await expect(radar.locator(".stadium-score")).toHaveText("76");
  await radar.getByRole("button", { name: "Gumla" }).click();
  await expect(radar.locator(".stadium-passport-card").getByText("Gumla, Jharkhand")).toBeVisible();
  for (const width of [320, 360, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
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

test("the five chapters and sticky district track work when WebGL is unavailable", async ({ page }) => {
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
  await page.locator("#drills").scrollIntoViewIfNeeded();
  await expect(story).toHaveAttribute("data-chapter", "drills");
  const towns = page.locator(".stadium-towns");
  await expect(towns).toHaveCSS("position", "sticky");
  await towns.evaluate((element) => {
    const section = element.parentElement!;
    const top = section.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(element).top);
    window.scrollTo(0, top + .8 * (section.offsetHeight - (element as HTMLElement).offsetHeight));
  });
  await expect(towns).toHaveAttribute("data-town", "3");
  await expect(story).toHaveAttribute("data-chapter", "trials");
  await expect.poll(() => page.locator(".stadium-town-track").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41)).toBeLessThan(-300);
  await page.locator("#radar").scrollIntoViewIfNeeded();
  await expect(story).toHaveAttribute("data-chapter", "radar");
  await expect(page.locator(".stadium-score")).toHaveText("76");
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
  await page.getByRole("navigation", { name: "Account access" }).getByRole("link", { name: "Guest Pass", exact: true }).click();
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
