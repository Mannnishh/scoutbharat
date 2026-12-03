import { expect, test } from "@playwright/test";

test("filters Scout Radar, prints a private dossier, sends and accepts an invite, and opens an appeal", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/demo");
  await page.getByRole("button", { name: "Start demo workspace" }).click();
  await page.getByRole("button", { name: "Academy scout", exact: true }).click();
  await page.getByRole("link", { name: "Scout Radar" }).click();
  await expect(page.getByRole("heading", { name: "Scout Radar" })).toBeVisible();
  await page.getByRole("combobox", { name: "State", exact: true }).selectOption("MN");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/state=MN/);
  await expect(page.getByRole("heading", { name: "L.T.", exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: "M.P.", exact: false })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

  const requests: string[] = [];
  const inspect = (request: { url(): string }) => requests.push(request.url());
  page.on("request", inspect);
  const dossierLink = await page.getByRole("link", { name: "Open dossier" }).getAttribute("href");
  const output = await page.goto(dossierLink!);
  await expect(page.getByRole("heading", { name: "Tactical scout dossier" })).toBeVisible();
  await expect(page.getByText("Synthetic demo", { exact: true })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Print dossier" })).toBeHidden();
  await expect(page.getByRole("img", { name: "Three-axis benchmark radar" })).toBeVisible();
  await expect(page.getByText("L.T.", { exact: true })).toHaveCount(0);
  expect(output?.headers()["cache-control"]).toContain("no-store");
  expect(requests.every((url) => new URL(url).origin === baseURL && !/\.mp4|\.webm|mediapipe|\/models\//i.test(url))).toBe(true);
  page.off("request", inspect);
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
  await page.getByRole("link", { name: "Trial invites" }).click();
  await expect(page.getByRole("button", { name: "Withdraw invite" })).toHaveCount(0);
  await page.getByRole("button", { name: "Accept invite" }).click();
  await expect(page.getByText("accepted", { exact: true })).toBeVisible();
  await page.goto("/appeals");
  await page.getByRole("button", { name: "Open 20 m sprint appeal" }).click();
  await expect(page.getByRole("button", { name: "Withdraw appeal" })).toBeVisible();
});
