import { expect, test } from "./observed-test";

test.use({ launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } });

test("the locally bundled stadium renders WebGL and stays within the enhanced transfer budget", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1024, height: 768 });
  const transfers: Promise<number>[] = [];
  page.on("requestfinished", (request) => transfers.push(request.sizes()
    .then(({ responseBodySize, responseHeadersSize }) => responseBodySize + responseHeadersSize)));
  const grass = page.waitForResponse((response) => new URL(response.url()).pathname === "/textures/turf.jpg");
  await page.goto("/");
  const turf = await grass;
  expect(turf.status()).toBe(200);
  expect(turf.headers()["content-type"]).toContain("image/jpeg");
  await turf.finished();
  const backdrop = page.locator(".stadium-backdrop");
  await expect(backdrop).toHaveAttribute("data-renderer", "webgl", { timeout: 20000 });
  await expect(page.locator(".stadium-webgl-canvas")).toBeInViewport();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const bytes = (await Promise.all(transfers)).reduce((total, transfer) => total + transfer, 0);
  console.log(`Landing transfer with WebGL and prototype turf: ${bytes} bytes`);
  expect(bytes).toBeLessThanOrEqual(500 * 1024);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".stadium-webgl-canvas")).toHaveCount(0);
  await expect(backdrop).toHaveAttribute("data-renderer", "fallback");
});
