import { expect, test } from "./observed-test";

test("filters Radar, denies foreign access, prints A4, and completes the visible invite and appeal flow", async ({
  page, browser, baseURL, watchNetwork,
}) => {
  test.slow();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/demo");
  const workspace = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/v1/demo/session"
    && response.request().method() === "POST");
  await page.getByRole("button", { name: "Guest Scout" }).click();
  expect((await workspace).status()).toBe(201);
  await expect(page.getByRole("heading", { name: "Playing as Academy scout" })).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Scout Radar" }).click();
  await expect(page.getByRole("heading", { name: "Scout Radar" })).toBeVisible();
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const undersized = await page.locator("main").evaluate((main) => Array.from(main.querySelectorAll<HTMLElement>("a[href],button,input,select,textarea,summary"))
      .filter((control) => control.getClientRects().length && getComputedStyle(control).visibility === "visible"
        && !(control.matches("a") && control.closest("p")) && control.getBoundingClientRect().height < 44)
      .map((control) => control.textContent?.trim() || control.getAttribute("name") || control.tagName));
    expect(undersized).toEqual([]);
    const underlined = await page.locator(".button:visible, .nav-entry:visible, .nav-link:visible").evaluateAll((controls) => controls.filter((control) => getComputedStyle(control).textDecorationLine !== "none").map((control) => control.textContent));
    expect(underlined).toEqual([]);
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("combobox", { name: "State", exact: true }).selectOption("MN");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/state=MN/);
  await expect(page.getByRole("heading", { name: "L.T.", exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: "M.P.", exact: false })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 768, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);

  const dossierLink = await page.getByRole("link", { name: "Open dossier" }).getAttribute("href");
  const outsider = await browser.newContext({ baseURL });
  watchNetwork(outsider);
  try {
    const stranger = await outsider.newPage();
    await stranger.goto("/demo");
    await stranger.getByRole("button", { name: "Guest Player" }).click();
    await expect(stranger.getByRole("heading", { name: "Playing as Guardian" })).toBeVisible();
    expect((await stranger.goto(dossierLink!))?.status()).toBe(404);
    await expect(stranger.getByRole("heading", { name: "Page unavailable" })).toBeVisible();
    await expect(stranger.getByRole("heading", { name: "Tactical scout dossier" })).toHaveCount(0);
    expect((await stranger.goto(dossierLink!.replace("/dossiers/", "/passports/").replace("/print", "")))?.status()).toBe(404);
  } finally {
    await outsider.close();
  }
  const output = await page.goto(dossierLink!);
  await expect(page.getByRole("heading", { name: "Tactical scout dossier" })).toBeVisible();
  await expect(page.getByText("Sample Profile", { exact: true })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Print dossier" })).toBeHidden();
  await expect(page.getByRole("img", { name: "Three-axis benchmark radar" })).toBeVisible();
  await expect(page.getByText("L.T.", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Limitations" })).toBeVisible();
  expect(output?.headers()["cache-control"]).toContain("no-store");
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf).toMatch(/\/Count 1\b/);
  const mediaBox = pdf.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);
  expect(Number(mediaBox?.[1])).toBeCloseTo(595, -1);
  expect(Number(mediaBox?.[2])).toBeCloseTo(842, -1);
  const printBounds = await page.getByRole("article").evaluate((article) => {
    const { width, height } = article.getBoundingClientRect();
    return { width, height, scrollWidth: article.scrollWidth };
  });
  expect(printBounds.scrollWidth).toBeLessThanOrEqual(Math.ceil(printBounds.width));
  expect(printBounds.height).toBeLessThan((297 - 28) * 96 / 25.4);
  await page.emulateMedia({ media: "screen" });
  await page.goto("/scout?state=MN");
  await page.getByText("Send trial invite", { exact: true }).click();
  const slot = await page.evaluate(() => {
    const tomorrow = new Date(Date.now() + 86_400_000);
    return new Date(+tomorrow - tomorrow.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  });
  await page.getByLabel("Trial date and time").fill(slot);
  await page.getByRole("button", { name: "Send invite", exact: true }).click();
  await expect(page.getByText("Trial invite sent.", { exact: true })).toBeVisible();

  await page.goto("/demo");
  await page.getByRole("button", { name: "Guardian", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Playing as Guardian" })).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator(".matchday-switch summary").click();
  await page.getByRole("link", { name: "Trial invites" }).click();
  await expect(page.getByRole("button", { name: "Withdraw invite" })).toHaveCount(0);
  await page.getByRole("button", { name: "Accept invite" }).click();
  await expect(page.getByText("accepted", { exact: true })).toBeVisible();
  await page.goto("/appeals");
  await page.getByRole("button", { name: "Open 20 m sprint appeal" }).click();
  await page.getByRole("button", { name: "Withdraw appeal" }).click();
  await expect(page.getByText("withdrawn", { exact: true })).toBeVisible();
});
