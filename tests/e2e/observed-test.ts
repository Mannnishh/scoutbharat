import { expect, test as base, type BrowserContext } from "@playwright/test";

export const test = base.extend<{ watchNetwork: (context: BrowserContext) => void }>({
  watchNetwork: [async ({ baseURL, context }, use) => {
    const violations: string[] = [];
    const watch = (target: BrowserContext) => {
      target.on("request", (request) => {
        const url = new URL(request.url());
        const type = request.headers()["content-type"] ?? "";
        if (url.origin !== baseURL || request.resourceType() === "media"
          || /^(video|audio|image)\/|^multipart\/form-data|^application\/octet-stream/i.test(type)
          || /mediapipe|\/models\/|\.(mp4|webm|wasm)$/i.test(url.pathname)) {
          violations.push(`${request.method()} ${url.origin}${url.pathname} (${type || request.resourceType()})`);
        }
      });
    };
    watch(context);
    await use(watch);
    expect(violations, "unexpected origins, model requests or raw media traffic").toEqual([]);
  }, { auto: true }],
});

export { expect };
