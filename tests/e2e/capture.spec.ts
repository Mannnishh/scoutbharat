import type { Page } from "@playwright/test";
import { expect, test } from "./observed-test";

async function startCapture(page: Page) {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Start demo workspace" }).click();
  await page.getByRole("link", { name: "Capture a drill" }).click();
  await expect(page.getByRole("heading", { name: "Capture a drill" })).toBeVisible();
  await expect(page.getByText("Offline capture ready on this device.")).toBeVisible();
}

async function expectFits(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

test("connected synthetic capture yields a review-ready result and accessible radar at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await startCapture(page);
  await page.getByRole("checkbox", { name: "Course marked and clear" }).check();
  await page.getByRole("button", { name: "Show liveness gestures" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Save synthetic attempt" }).click();
  await expect(page.getByText(/review_ready · Synthetic attempt saved/)).toBeVisible();
  await expectFits(page, 320);
  await page.getByRole("link", { name: "Open synthetic passport" }).click();
  await expect(page.getByRole("img", { name: "Three-axis benchmark radar" })).toBeVisible();
  await expect(page.getByRole("row", { name: /20 m sprint P70 review_ready/ })).toBeVisible();
  await expectFits(page, 320);
});

test("offline reload preserves confidence on reconnect and pauses later sync after consent withdrawal", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await startCapture(page);
  const passport = await page.getByRole("link", { name: "Open synthetic passport" }).getAttribute("href");
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const storage = await page.evaluate(async () => {
    const storeUrl = "/offline/store.js";
    const fixturesUrl = "/offline/fixtures.js";
    const { queueCapture, readContext } = await import(storeUrl) as typeof import("../../public/offline/store.js");
    const { fixtureQuality } = await import(fixturesUrl) as typeof import("../../public/offline/fixtures.js");
    const active = await readContext();
    if (!active) throw new Error("Missing capture context.");
    const command = { captureMode: "offline", protocolVersion: "contest-v1", consentVersion: active.consentVersion,
      rawValue: 3500, drill: "sprint20", qualitySummary: { ...fixtureQuality, email: "synthetic@example.invalid" } };
    const rejected = await queueCapture(active, command).then(() => false, () => true);
    const cacheNames = (await caches.keys()).filter((name) => name.startsWith("scoutbharat-offline-"));
    const cache = await caches.open(cacheNames[0]);
    const shell = await cache.match("/offline/index.html");
    return {
      rejected, cacheNames, paths: (await cache.keys()).map((request) => new URL(request.url).pathname).sort(),
      localEntries: localStorage.length, policy: shell?.headers.get("content-security-policy"),
      contentType: shell?.headers.get("x-content-type-options"), referrer: shell?.headers.get("referrer-policy"),
      permissions: shell?.headers.get("permissions-policy"),
    };
  });
  expect(storage.rejected).toBe(true);
  expect(storage.localEntries).toBe(0);
  expect(storage.cacheNames).toHaveLength(1);
  expect(storage.paths).toEqual(["/offline/dossier-engine.js", "/offline/fixtures.js", "/offline/index.html",
    "/offline/offline.css", "/offline/page.js", "/offline/store.js"]);
  for (const directive of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'", "form-action 'self'", "script-src 'self'"]) {
    expect(storage.policy).toContain(directive);
  }
  expect(storage.policy).not.toContain("nonce-");
  expect(storage.contentType).toBe("nosniff");
  expect(storage.referrer).toBe("no-referrer");
  expect(storage.permissions).toBe("camera=(), microphone=(), geolocation=()");
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Offline capture" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Synthetic dossier example" })).toBeVisible();
  await expect(page.getByText("20 m sprint · Typical range")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Show practice gestures" }).click();
  await page.getByRole("button", { name: "Save synthetic attempt" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved on this device · offline_queued");
  await expectFits(page, 360);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Offline capture" })).toBeVisible();
  const syncResponse = page.waitForResponse((response) => response.request().method() === "POST"
    && response.url().endsWith("/benchmarks") && response.ok());
  await context.setOffline(false);
  await page.getByRole("button", { name: "Sync now" }).click();
  expect((await syncResponse).status()).toBe(201);
  await expect(page.getByRole("status")).toContainText("Synced. Offline attempts keep their offline_queued confidence.");
  await page.goto(passport!);
  await expect(page.getByRole("row", { name: /20 m sprint P70 offline_queued/ })).toBeVisible();
  await expectFits(page, 360);

  await page.getByRole("link", { name: "Capture another drill" }).click();
  await expect(page.getByText("Offline capture ready on this device.")).toBeVisible();
  const session = await (await page.request.get("/api/auth/get-session")).json();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Offline capture" })).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Show practice gestures" }).click();
  await page.getByRole("button", { name: "Save synthetic attempt" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved on this device · offline_queued");
  // The API client shares the guardian cookie but is outside the page's offline emulation.
  const apiPath = passport!.replace("/passports/", "/api/v1/players/");
  const revoked = await page.request.post(`${apiPath}/consent`, {
    headers: { origin: baseURL!, "x-csrf-token": session.data.csrfToken },
    data: { action: "withdraw", expectedVersion: 1 },
  });
  expect(revoked.status()).toBe(200);
  const denied = page.waitForResponse((response) => response.request().method() === "POST"
    && response.url().endsWith("/benchmarks") && response.status() === 403);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Sync now" }).click();
  await denied;
  await expect(page.getByRole("status")).toHaveText("Sync paused. Capture consent changed.");
  await page.goto("/capture");
  await expect(page.getByText("Capture consent was withdrawn.")).toBeVisible();
});
