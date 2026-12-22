import { expect, test } from "./observed-test";

test.use({ launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

test("the locally bundled stadium renders WebGL and stays within the enhanced transfer budget", async ({ page }) => {
  test.slow();
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1024, height: 768 });
  const transfers: Promise<number>[] = [];
  page.on("requestfinished", (request) => transfers.push(request.sizes()
    .then(({ responseBodySize, responseHeadersSize }) => responseBodySize + responseHeadersSize)));
  const asset = page.waitForResponse((response) => new URL(response.url()).pathname === "/models/stadium.glb");
  await page.goto("/");
  const model = await asset;
  expect(model.status()).toBe(200);
  expect(model.headers()["cache-control"]).toContain("max-age=86400");
  await model.finished();
  expect((await model.body()).byteLength).toBe(2471232);
  const backdrop = page.locator(".stadium-backdrop");
  await expect(backdrop).toHaveAttribute("data-renderer", "webgl", { timeout: 20000 });
  await expect(page.locator(".stadium-webgl-canvas")).toBeInViewport();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const bytes = (await Promise.all(transfers)).reduce((total, transfer) => total + transfer, 0);
  console.log(`Landing transfer with WebGL and stadium GLB: ${bytes} bytes`);
  expect(bytes).toBeLessThanOrEqual(3 * 1024 * 1024);
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(backdrop).toHaveAttribute("data-renderer", "webgl");
  }
  const story = page.locator(".stadium-story");
  for (const id of ["trials", "radar"]) {
    const section = page.locator(`#${id}`);
    await section.scrollIntoViewIfNeeded();
    await expect(story).toHaveAttribute("data-chapter", id);
    const colors = await section.evaluate((el) => {
      const style = getComputedStyle(el);
      return { color: style.backgroundColor, image: style.backgroundImage };
    });
    expect(colors.color).toBe("rgba(0, 0, 0, 0)");
    expect(colors.image).toContain("linear-gradient");
    await expect(backdrop).toHaveAttribute("data-renderer", "webgl");
  }
  await page.locator("#trials").scrollIntoViewIfNeeded();
  const hub = page.locator("#trials .district-tile").last();
  await hub.hover();
  await expect(hub).toHaveCSS("text-decoration-line", "none");
  await expect(story).toHaveAttribute("data-active-hub", "3");
  await expect(page.getByRole("navigation", { name: "Chapter progress" }).getByRole("link", { name: "Districts" })).toHaveAttribute("aria-current", "location");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.locator(".stadium-webgl-canvas").evaluate((canvas) => canvas.getBoundingClientRect().bottom <= document.querySelector(".site-footer")!.getBoundingClientRect().top + 1)).toBe(true);
  expect(errors).toEqual([]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".stadium-webgl-canvas")).toHaveCount(0);
  await expect(backdrop).toHaveAttribute("data-renderer", "fallback");
});

test("a failed GLB download leaves the static stadium poster and entry actions usable", async ({ page }) => {
  await page.route("**/models/stadium.glb", (route) => route.fulfill({ status: 503, body: "" }));
  const model = page.waitForResponse((response) => new URL(response.url()).pathname === "/models/stadium.glb");
  await page.goto("/");
  expect((await model).status()).toBe(503);
  await expect(page.locator(".stadium-still")).toBeVisible();
  await expect(page.locator(".stadium-backdrop")).toHaveAttribute("data-renderer", "fallback");
  await page.getByRole("link", { name: "Explore Guest Pass" }).click();
  await expect(page.getByRole("heading", { name: "Guest Pass" })).toBeVisible();
});
