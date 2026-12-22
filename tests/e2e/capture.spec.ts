import type { Page } from "@playwright/test";
import { expect, test } from "./observed-test";

test.use({ launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });

async function startCapture(page: Page) {
  await page.goto("/demo");
  await page.getByRole("button", { name: "Guest Player" }).click();
  await expect(page.getByRole("heading", { name: "Playing as Guardian" })).toBeVisible();
  const menu = page.getByRole("button", { name: "Menu" });
  if (await menu.isVisible()) await menu.click();
  await page.locator(".matchday-switch summary").click();
  await page.getByRole("link", { name: "Capture a drill" }).click();
  await expect(page.getByRole("heading", { name: "Capture a drill" })).toBeVisible();
  await expect(page.getByText("Offline capture ready on this device.")).toBeVisible();
}

async function expectFits(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

test("a stale outbox sync preserves attempts queued for a newly active workspace", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const storeUrl = "/offline/store.js";
    const fixturesUrl = "/offline/fixtures.js";
    const { setContext, contextRevision, syncOutbox } = await import(storeUrl) as typeof import("../../public/offline/store.js");
    const { fixtureQuality } = await import(fixturesUrl) as typeof import("../../public/offline/fixtures.js");
    const initial = { account: crypto.randomUUID(), profileId: crypto.randomUUID(), consentVersion: 1,
      expiresAt: new Date(Date.now() + 60_000).toISOString() };
    const next = { ...initial, account: crypto.randomUUID(), profileId: crypto.randomUUID() };
    await setContext(initial);
    const revision = await contextRevision();
    const id = crypto.randomUUID();
    const original = IDBDatabase.prototype.transaction;
    // Queue the other tab's writes ahead of the pruning transaction, after sync has read its old scope.
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...args: Parameters<typeof original>) {
      if (args[1] === "readwrite") {
        IDBDatabase.prototype.transaction = original;
        const switchTx = original.call(this, ["context", "outbox"], "readwrite");
        switchTx.objectStore("context").put(next, "active");
        switchTx.objectStore("context").put(revision + 1, "revision");
        switchTx.objectStore("outbox").clear();
        switchTx.objectStore("outbox").add({
          id, account: next.account, profileId: next.profileId, attempts: 0, createdAt: Date.now(), retryAt: Date.now(),
          command: { drill: "sprint20", rawValue: 3500, captureMode: "offline", protocolVersion: "contest-v1",
            consentVersion: 1, qualitySummary: fixtureQuality },
        });
      }
      return original.apply(this, args);
    };
    let status: string;
    try {
      status = (await syncOutbox()).status;
    } finally {
      IDBDatabase.prototype.transaction = original;
    }
    const retained = await new Promise<{ account: string } | undefined>((resolve, reject) => {
      const open = indexedDB.open("scoutbharat-offline", 1);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const get = db.transaction("outbox").objectStore("outbox").get(id);
        get.onsuccess = () => { db.close(); resolve(get.result); };
        get.onerror = () => { db.close(); reject(get.error); };
      };
    });
    return { status, retained: retained?.account === next.account };
  });
  expect(result).toEqual({ status: "account_changed", retained: true });
});

test("the offline store keeps attempts for both owned players after switching", async ({ page, context }) => {
  await page.goto("/");
  const storeUrl = "/offline/store.js";
  const fixturesUrl = "/offline/fixtures.js";
  await page.evaluate(async ([store, fixtures]) => {
    await Promise.all([import(store), import(fixtures)]);
  }, [storeUrl, fixturesUrl]);
  await context.setOffline(true);
  const result = await page.evaluate(async ([store, fixtures]) => {
    const { setContext, queueCapture, syncOutbox } = await import(store) as typeof import("../../public/offline/store.js");
    const { fixtureQuality } = await import(fixtures) as typeof import("../../public/offline/fixtures.js");
    const first = { account: crypto.randomUUID(), profileId: crypto.randomUUID(), consentVersion: 1,
      expiresAt: new Date(Date.now() + 60_000).toISOString() };
    const second = { ...first, profileId: crypto.randomUUID() };
    const command = { drill: "sprint20", rawValue: 3500, captureMode: "offline", protocolVersion: "contest-v1",
      consentVersion: 1, qualitySummary: fixtureQuality };
    await setContext(first);
    const firstId = await queueCapture(first, command);
    await setContext(second);
    const secondId = await queueCapture(second, command);
    await syncOutbox();
    const ids = await new Promise<IDBValidKey[]>((resolve, reject) => {
      const open = indexedDB.open("scoutbharat-offline", 1);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const get = db.transaction("outbox").objectStore("outbox").getAllKeys();
        get.onsuccess = () => { db.close(); resolve(get.result); };
        get.onerror = () => { db.close(); reject(get.error); };
      };
    });
    return { actual: ids.sort(), expected: [firstId, secondId].sort() };
  }, [storeUrl, fixturesUrl]);
  expect(result.actual).toEqual(result.expected);
});

test("local camera HUD releases its stream and guided capture yields an accessible radar", async ({ page, context }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 800 });
  await startCapture(page);
  const capture = await page.request.get("/capture");
  expect(capture.headers()["permissions-policy"]).toBe("camera=(self), microphone=(), geolocation=()");
  expect(capture.headers()["content-security-policy"]).toContain("media-src 'none'");
  expect(capture.headers()["cache-control"]).toContain("no-store");
  const writes: string[] = [];
  const observeWrite = (request: import("@playwright/test").Request) => {
    if (request.method() === "POST") writes.push(new URL(request.url()).pathname);
  };
  page.on("request", observeWrite);
  await expect(page.locator("video")).toHaveCount(0);
  await page.getByRole("button", { name: "Live Camera Mode" }).click();
  const enable = page.getByRole("button", { name: "Enable camera" });
  await expect(enable).toBeDisabled();
  await page.getByRole("checkbox", { name: /I am 18 or older/ }).check();
  const realGetUserMedia = await page.evaluateHandle(() => navigator.mediaDevices.getUserMedia);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Test permission denial", "NotAllowedError"));
  });
  await enable.click();
  await expect(page.getByRole("status").filter({ hasText: "Camera could not start" })).toBeVisible();
  await page.evaluate((original) => { navigator.mediaDevices.getUserMedia = original; }, realGetUserMedia);
  await realGetUserMedia.dispose();
  await context.grantPermissions(["camera"]);
  await enable.click();
  const preview = page.getByLabel("Local camera preview");
  await expect(preview).toBeVisible();
  const track = await preview.evaluateHandle((video: HTMLVideoElement) => {
    const stream = video.srcObject as MediaStream;
    if (stream.getAudioTracks().length) throw new Error("Audio track present");
    return stream.getVideoTracks()[0];
  });
  await expect.poll(() => track.evaluate((value) => value.readyState)).toBe("live");
  await expect(page.getByRole("meter", { name: "Motion activity" })).toBeVisible();
  await page.getByRole("button", { name: "Start drill timer" }).click();
  await expect(page.getByRole("timer", { name: "Drill timer" })).not.toHaveText("0:00");
  for (const width of [320, 360, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expectFits(page, width);
  }
  await page.setViewportSize({ width: 320, height: 800 });
  await page.getByRole("button", { name: "Run Guided Simulation" }).click();
  await expect(preview).toHaveCount(0);
  await expect.poll(() => track.evaluate((value) => value.readyState)).toBe("ended");
  await track.dispose();
  expect(writes).toEqual([]);
  page.off("request", observeWrite);
  await page.getByRole("checkbox", { name: "Course marked and clear" }).check();
  await page.getByRole("button", { name: "Show liveness gestures" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: "Save synthetic attempt" }).click();
  await expect(page.getByText(/review_ready · Synthetic attempt saved/)).toBeVisible();
  await expectFits(page, 320);
  const passport = page.waitForResponse((response) => response.request().resourceType() === "document" &&
    new URL(response.url()).pathname.startsWith("/passports/"));
  await page.getByRole("link", { name: "Open sample passport" }).click();
  expect((await passport).headers()["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
  await expect(page.getByRole("img", { name: "Three-axis benchmark radar" })).toBeVisible();
  await expect(page.getByRole("row", { name: /20 m sprint P70 review_ready/ })).toBeVisible();
  await expectFits(page, 320);
  await page.getByRole("link", { name: "Capture another drill" }).click();
  await page.getByRole("checkbox", { name: "Course marked and clear" }).check();
  await page.getByRole("button", { name: "Show liveness gestures" }).click();
  await page.getByRole("checkbox", { name: "Simulate a scale anomaly" }).check();
  await page.getByRole("button", { name: "Save synthetic attempt" }).click();
  await expect(page.getByRole("row", { name: /20 m sprint.*flagged_retest/ })).toBeVisible();
  await page.getByRole("radio", { name: "Illinois agility shuttle" }).check();
  await page.getByRole("button", { name: "Show liveness gestures" }).click();
  await page.getByRole("checkbox", { name: "Simulate a scale anomaly" }).uncheck();
  await page.getByRole("button", { name: "Save synthetic attempt" }).click();
  await expect(page.getByRole("row", { name: /Illinois agility shuttle.*review_ready/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /20 m sprint.*flagged_retest/ })).toBeVisible();

  await test.step("partial sync keeps the pending drill ahead of its old server score", async () => {
    await page.route("**/benchmarks", (route) => {
      if (route.request().method() === "POST" && route.request().postDataJSON().drill === "illinois") {
        return route.fulfill({ status: 503, headers: { "retry-after": "120" } });
      }
      return route.continue();
    });
    await context.setOffline(true);
    for (const drill of ["20 m sprint", "Illinois agility shuttle"]) {
      await page.getByRole("radio", { name: drill }).check();
      await page.getByRole("button", { name: "Show liveness gestures" }).click();
      await page.getByRole("button", { name: "Save synthetic attempt" }).click();
      await expect(page.getByRole("row", { name: new RegExp(drill + " — offline_queued") })).toBeVisible();
    }
    const retry = page.waitForResponse((response) => response.url().endsWith("/benchmarks") && response.status() === 503);
    await context.setOffline(false);
    await retry;
    await expect(page.getByRole("row", { name: /20 m sprint P70 offline_queued/ })).toBeVisible();
    await expect(page.getByRole("row", { name: /Illinois agility shuttle — offline_queued/ })).toBeVisible();
  });

  await test.step("reopening restores a queued score while retry is still deferred", async () => {
    const requests: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/benchmarks")) requests.push(request.url());
    });
    await page.reload();
    await expect(page.getByText("Offline capture ready on this device.")).toBeVisible();
    const agility = page.getByRole("row", { name: /Illinois agility shuttle — offline_queued/ });
    await expect(agility).toBeVisible();
    await page.getByRole("button", { name: "Sync now" }).click();
    await expect(page.getByText("No attempts are due to sync.")).toBeVisible();
    await expect(agility).toBeVisible();
    expect(requests).toEqual([]);
  });
});

test("offline reload preserves confidence on reconnect and pauses later sync after consent withdrawal", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await startCapture(page);
  const passport = await page.getByRole("link", { name: "Open sample passport" }).getAttribute("href");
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

  await page.goto("/offline/index.html");
  const courseRetests = await page.evaluate(async () => {
    const storeUrl = "/offline/store.js";
    const fixturesUrl = "/offline/fixtures.js";
    const { queueCapture, readContext, syncOutbox } = await import(storeUrl) as typeof import("../../public/offline/store.js");
    const { fixtureQuality } = await import(fixturesUrl) as typeof import("../../public/offline/fixtures.js");
    const active = await readContext();
    if (!active) throw new Error("Missing capture context.");
    const queue = (courseErrorBp: number) => queueCapture(active, {
      drill: "illinois", rawValue: 17_000, protocolVersion: "contest-v1", captureMode: "offline", consentVersion: active.consentVersion,
      qualitySummary: { ...fixtureQuality, courseErrorBp },
    });
    await queue(501);
    await queue(10_000);
    const rejected = await queue(10_001).then(() => false, () => true);
    return { rejected, ...(await syncOutbox()) };
  });
  expect(courseRetests).toEqual({ rejected: true, synced: 2, status: "synced" });
  await page.goto(passport!);
  await expect(page.getByRole("row", { name: /Illinois agility shuttle.*flagged_retest/ })).toBeVisible();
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
