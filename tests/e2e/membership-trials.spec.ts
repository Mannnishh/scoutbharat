import { randomUUID } from "node:crypto";
import { expect, test } from "./observed-test";

test("a guardian signs up, signs back in, applies to a trial, and can withdraw consent", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/join");
  await expect(page.getByRole("heading", { name: "1-Click Guest Pass" })).toBeVisible();
  for (const name of ["Guest Player", "Guest Coach", "Guest Scout"]) {
    await expect(page.getByRole("button", { name })).toBeVisible();
  }
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  const form = page.getByRole("form", { name: "Create an account" });
  const email = `guardian-${randomUUID()}@example.invalid`;
  const password = "synthetic playwright passphrase";
  await form.getByLabel("Adult email").fill(email);
  await form.getByLabel("Password").fill(password);
  await form.getByLabel("Fictional player name or initials").fill("T.P.");
  await form.getByLabel("I am 18 or older.").check();
  await form.getByRole("button", { name: "Create account" }).click();
  await expect(form.getByRole("checkbox", { name: /I give guardian consent/ })).toBeFocused();
  await form.getByRole("checkbox", { name: /I give guardian consent/ }).check();
  const signup = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/v1/account/sign-up"
    && response.request().method() === "POST");
  await form.getByRole("button", { name: "Create account" }).click();
  expect((await signup).status()).toBe(201);
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sample Profile" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  const login = page.getByRole("form", { name: "Sign in to your account" });
  await login.getByLabel("Adult email").fill(email);
  await login.getByLabel("Password").fill(password);
  const signin = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/v1/account/sign-in"
    && response.request().method() === "POST");
  await login.getByRole("button", { name: "Sign in to ScoutBharat" }).click();
  expect((await signin).status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Open Trials", exact: true }).click();
  const filters = page.getByRole("form", { name: "Filter district trials" });
  await filters.getByLabel("State").selectOption("MN");
  await filters.getByLabel("Age bracket").selectOption("U-15");
  await filters.getByLabel("Position").selectOption("MID");
  await filters.getByRole("button", { name: "Filter trials" }).click();
  const imphal = page.getByRole("listitem").filter({ hasText: "Imphal District selection" });
  await expect(imphal).toBeVisible();
  await expect(page.getByRole("heading", { name: /Kolkata/ })).toHaveCount(0);
  const application = page.waitForResponse((response) =>
    /\/api\/v1\/trials\/[^/]+\/apply$/.test(response.url()) && response.request().method() === "POST");
  await imphal.getByRole("button", { name: "Apply for trial" }).click();
  expect((await application).status()).toBe(201);
  await page.reload();
  await expect(imphal.getByText("Application saved.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Player / Guardian", exact: true }).click();
  await page.getByRole("button", { name: "Withdraw guardian consent" }).click();
  await expect(page.getByRole("button", { name: "Withdraw guardian consent" })).toHaveCount(0);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Open Trials", exact: true }).click();
  await expect(page.getByText("Active guardian consent is required to apply.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply for trial" })).toHaveCount(0);
});
