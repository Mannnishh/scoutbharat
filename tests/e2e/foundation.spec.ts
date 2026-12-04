import { expect, test } from "./observed-test";

test("landing links to the synthetic demo with secure headers and no model requests", async ({ page }) => {
  const requested: string[] = [];
  const transfers: Promise<number>[] = [];
  page.on("request", (request) => requested.push(request.url()));
  page.on("requestfinished", (request) => transfers.push(request.sizes()
    .then(({ responseBodySize, responseHeadersSize }) => responseBodySize + responseHeadersSize)));
  await page.setViewportSize({ width: 360, height: 800 });
  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toMatch(/nonce-[^']+'.*frame-ancestors 'none'/);
  expect(response?.headers()["cache-control"]).toContain("no-store");
  expect(response?.headers()["referrer-policy"]).toBe("no-referrer");
  expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response?.headers()["permissions-policy"]).toContain("camera=()");
  await expect(page.getByRole("heading", { name: "Every ground has talent." })).toBeVisible();
  await expect(page.locator(".scene-passport .player-card")).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Initial Synthetic Calibration References" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Explore with a Guest Pass" })).toBeFocused();
  expect(await page.locator("body").evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(360);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const landingBytes = (await Promise.all(transfers)).reduce((total, bytes) => total + bytes, 0);
  console.log(`Landing transfer: ${landingBytes} bytes`);
  expect(requested.filter((url) => url.endsWith(".woff2"))).toHaveLength(2);
  expect(landingBytes).toBeLessThanOrEqual(250 * 1024);
  await page.getByRole("button", { name: "Illinois Agility" }).click();
  await expect(page.getByText("The same cone layout", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Gumla" }).click();
  await expect(page.locator(".scene-passport").getByText("Gumla, Jharkhand")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.locator(".verification-pitch .telemetry-route").evaluate((line) => getComputedStyle(line).animationName)).toBe("none");
  for (const width of [320, 360, 768]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole("link", { name: "Explore with a Guest Pass" }).click();
  await expect(page.getByRole("heading", { name: "Guest Pass" })).toBeVisible();
  const demo = await page.request.get("/demo");
  const nonce = demo.headers()["content-security-policy"].match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(response?.headers()["content-security-policy"]).not.toContain(`nonce-${nonce}'`);
  expect(await demo.text()).toContain(`nonce="${nonce}"`);
  expect(demo.headers()["cache-control"]).toContain("no-store");
  expect(requested.some((url) => /mediapipe|\.wasm|\/models\//i.test(url))).toBe(false);
});

test("desktop scroll pins the stage and advances all three football beats", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const stage = page.locator(".story-stage");
  await expect(page.locator(".scene-passport .player-card")).toBeInViewport();
  await expect(page.locator(".night-stadium")).toBeInViewport();
  await expect(page.getByRole("button", { name: "Margao" })).toBeInViewport();
  await expect(stage).toHaveCSS("position", "sticky");
  await expect(stage).toHaveAttribute("data-beat", "calibrate");
  await expect.poll(() => page.locator(".stadium-football").evaluate((canvas: HTMLCanvasElement) =>
    canvas.getContext("2d")?.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3])).toBe(255);
  const scroll = (fraction: number) => stage.evaluate((element, value) => {
    const track = element.parentElement!;
    const top = track.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(element).top);
    window.scrollTo(0, top + value * (track.offsetHeight - (element as HTMLElement).offsetHeight));
  }, fraction);
  await scroll(.54);
  await expect(stage).toHaveAttribute("data-beat", "verify");
  await expect(page.locator(".scene-pitch")).toHaveCSS("opacity", "1");
  await expect.poll(() => stage.evaluate((element) =>
    Math.abs(element.getBoundingClientRect().top - document.querySelector(".site-header")!.getBoundingClientRect().bottom))).toBeLessThan(2);
  await scroll(.9);
  await expect(stage).toHaveAttribute("data-beat", "passport");
  await expect.poll(() => page.locator(".scene-pitch").evaluate((element) => Number(getComputedStyle(element).opacity))).toBeLessThan(.85);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(stage).toHaveCSS("display", "contents");
  await expect(page.getByRole("button", { name: "Margao" })).toBeVisible();
  await expect(page.locator(".scene-passport .card-stat-bar rect:last-child").first()).toHaveCSS("animation-name", "none");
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
  await page.getByRole("link", { name: "Guest Pass", exact: true }).click();
  const builder = page.getByRole("form", { name: "Synthetic player card builder" });
  await builder.getByLabel("Fictional initials").selectOption("T.R.");
  await builder.getByLabel("Age bracket").selectOption("U-19");
  await builder.getByLabel("Position").selectOption("GK");
  await builder.getByLabel("District hub").selectOption("gumla");
  await expect(page.getByRole("heading", { name: "T.R. U-19 · GK" })).toBeVisible();
  await builder.getByRole("button", { name: "Save synthetic player" }).click();
  await builder.getByRole("link", { name: "Open new player passport" }).click();
  await expect(page.getByRole("heading", { name: "Player passport" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Matchday workspace" })).toBeVisible();
  await page.getByRole("link", { name: "Capture another drill" }).click();
  for (const width of [320, 360, 768]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole("radio", { name: "Illinois agility shuttle" }).check();
  await expect(page.getByRole("heading", { name: "Pitch telemetry" })).toBeVisible();
  await expect(page.getByText("22 cm", { exact: true })).toBeVisible();
  await page.getByText("Switch or sign out", { exact: true }).click();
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
