import { expect, test } from "./observed-test";

test("signed-out workspace surfaces and trial badges stay consistent at every supported width", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const route of ["/join", "/demo", "/trials", "/capture", "/scout"]) {
    await page.goto(route);
    for (const width of [320, 360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const controls = page.locator(".button:visible, .nav-entry:visible, .nav-link:visible");
      expect(await controls.evaluateAll((elements) => elements.filter((element) => getComputedStyle(element).textDecorationLine !== "none").map((element) => element.textContent))).toEqual([]);
      if (route === "/trials") {
        const badges = page.locator(".sample-listing");
        expect(await badges.count()).toBeGreaterThan(0);
        for (const badge of await badges.all()) {
          await expect(badge).toHaveCSS("white-space", "nowrap");
          expect(await badge.evaluate((element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.getClientRects().length;
          })).toBe(1);
        }
      }
    }
    const action = page.locator("main .button:visible").first();
    await action.hover();
    await expect(action).toHaveCSS("text-decoration-line", "none");
  }
});
