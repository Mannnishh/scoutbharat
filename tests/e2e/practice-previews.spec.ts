import { expect, test } from "./observed-test";
import { percentile } from "../../src/domain/benchmarks";

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });

test("signed-out practice measures real elapsed time and counts without benchmark uploads", async ({ page, context }) => {
  const errors: string[] = [];
  const writes: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => { if (request.method() === "POST") writes.push(new URL(request.url()).pathname); });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/capture");
  const storageBefore = await page.evaluate(() => [localStorage.length, sessionStorage.length]);
  await expect(page.getByRole("heading", { name: "On-Device Drill Timer + Practice Lab" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Start Guest Player" })).toHaveAttribute("href", "/demo");
  await page.clock.install();
  await page.getByLabel("Comparison age bracket").selectOption("U-17");
  await page.getByRole("button", { name: "Start drill timer" }).click();
  await page.clock.fastForward(1200);
  await page.getByRole("button", { name: "Lap" }).click();
  await page.clock.fastForward(2300);
  await page.getByRole("button", { name: "Stop drill timer" }).click();
  const log = page.getByRole("region", { name: "Session Log" });
  const sprint = log.getByRole("listitem").first();
  await expect(sprint).toContainText("Self-timed (device only · not scout-verified)");
  const raw = Number((await sprint.innerText()).match(/(\d+) ms/)?.[1]);
  expect(raw).toBeGreaterThanOrEqual(3500);
  await expect(sprint).toContainText(`P${Math.round(percentile("U-17", "sprint20", raw)!)}`);
  await expect(sprint).toContainText("Splits:");
  await page.getByRole("combobox", { name: "Drill", exact: true }).selectOption("wall_pass");
  await page.getByRole("button", { name: "Start drill timer" }).click();
  await page.getByRole("button", { name: "+1 Count pass" }).click();
  await page.getByRole("button", { name: "+1 Count pass" }).click();
  await page.getByRole("button", { name: "−1 Undo" }).click();
  await page.getByRole("heading", { name: "On-Device Drill Timer + Practice Lab" }).click();
  await page.keyboard.press("Space");
  await page.keyboard.press("Enter");
  await page.clock.fastForward(30_000);
  await expect(log.getByRole("listitem")).toHaveCount(2);
  await expect(log.getByRole("listitem").last()).toContainText("3 passes / 30 s");
  await expect(log.getByRole("listitem").last()).toContainText(`P${Math.round(percentile("U-17", "wall_pass", 3)!)}`);
  await page.getByRole("button", { name: "Copy summary" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("3 passes / 30 s");
  await page.getByRole("button", { name: "Clear log" }).click();
  await expect(log.getByText("No completed practice attempts yet.")).toBeVisible();
  for (const width of [320, 360, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.getByRole("link", { name: "Start Guest Player" })).toHaveCSS("text-decoration-line", "none");
  }
  const startButton = page.getByRole("button", { name: "Start drill timer" });
  await expect(startButton).toHaveCSS("text-decoration-line", "none");
  await startButton.hover();
  await expect(startButton).toHaveCSS("text-decoration-line", "none");
  await page.getByRole("link", { name: "Start Guest Player" }).hover();
  await expect(page.getByRole("link", { name: "Start Guest Player" })).toHaveCSS("text-decoration-line", "none");
  await page.getByRole("button", { name: "Live Camera Mode" }).click();
  await expect(page.getByRole("button", { name: "Enable camera" })).toBeDisabled();
  await expect(page.getByLabel("Motion-Gate Auto-Trigger")).not.toBeChecked();
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual(storageBefore);
  expect(writes).toEqual([]);
  expect(errors).toEqual([]);
});

test("signed-out Scout Radar filters the four established sample profiles without private requests", async ({ page }) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("request", (request) => { if (new URL(request.url()).pathname.startsWith("/api/")) requests.push(request.url()); });
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/scout");
  const results = page.getByRole("region", { name: "Sample scout results" });
  await expect(results.getByRole("article")).toHaveCount(4);
  for (const hub of ["Imphal, Manipur", "Malappuram, Kerala", "Margao, Goa", "Gumla, Jharkhand"]) await expect(results.getByText(hub)).toBeVisible();
  await page.getByLabel("Age bracket").selectOption("U-15");
  await expect(results.getByRole("article")).toHaveCount(1);
  await expect(results.getByText("Malappuram, Kerala")).toBeVisible();
  await page.getByLabel("Position").selectOption("GK");
  await expect(results.getByText("No sample profiles match.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  const reset = page.getByRole("button", { name: "Reset filters" });
  await expect(reset).toHaveCSS("text-decoration-line", "none");
  await reset.hover();
  await expect(reset).toHaveCSS("text-decoration-line", "none");
  await page.getByLabel("District").selectOption("Gumla");
  await expect(results.getByRole("article")).toHaveCount(1);
  await expect(results.getByText("Gumla, Jharkhand")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  for (const width of [320, 360, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const guest = page.locator(".practice-callout").getByRole("link", { name: "Guest Pass" });
    await guest.hover();
    await expect(guest).toHaveCSS("text-decoration-line", "none");
  }
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test("adult camera motion gate starts and stops a local attempt on two luminance crossings", async ({ page, context }) => {
  await context.grantPermissions(["camera"]);
  await page.addInitScript(() => {
    const read = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function (x, y, width, height, settings?) {
      if (width !== 48 || height !== 27) return read.call(this, x, y, width, height, settings);
      const data = new Uint8ClampedArray(width * height * 4).fill(Number(document.documentElement.dataset.testMotionLight ?? 0));
      return new ImageData(data, width, height);
    };
  });
  const writes: string[] = [];
  page.on("request", (request) => { if (request.method() === "POST") writes.push(request.url()); });
  await page.goto("/capture");
  await page.getByRole("button", { name: "Live Camera Mode" }).click();
  await page.getByLabel(/I am 18 or older/).check();
  await page.getByRole("button", { name: "Enable camera" }).click();
  const toggle = page.getByLabel("Motion-Gate Auto-Trigger");
  await expect(toggle).toBeEnabled();
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await page.getByRole("button", { name: "Arm motion gate" }).click();
  await expect(page.getByText("Armed. Wait for low activity, then cross the gate.")).toBeVisible({ timeout: 7000 });
  await page.evaluate(() => { document.documentElement.dataset.testMotionLight = "255"; });
  await expect(page.getByRole("button", { name: "Stop drill timer" })).toBeVisible();
  await page.waitForTimeout(1100);
  await page.evaluate(() => { document.documentElement.dataset.testMotionLight = "0"; });
  await expect(page.getByRole("region", { name: "Session Log" }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("region", { name: "Session Log" })).toContainText("Self-timed (device only · not scout-verified)");
  await page.getByRole("button", { name: "Stop camera" }).click();
  await expect(toggle).toBeDisabled();
  expect(writes).toEqual([]);
});
