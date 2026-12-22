import { expect, test as base, type BrowserContext } from "@playwright/test";

export const test = base.extend<{ watchNetwork: (context: BrowserContext) => void }>({
  watchNetwork: [async ({ baseURL, context }, use) => {
    const violations: string[] = [];
    const watch = (target: BrowserContext) => {
      target.on("console", (message) => {
        if (message.type() === "error" && /content security policy|trusted types policy/i.test(message.text())) {
          violations.push(message.text());
        }
      });
      target.on("request", (request) => {
        const url = new URL(request.url());
        const type = request.headers()["content-type"] ?? "";
        if (url.origin !== baseURL || request.resourceType() === "media"
          || /^(video|audio|image)\/|^multipart\/form-data|^application\/octet-stream/i.test(type)
          || (/\/models\//i.test(url.pathname) && !(url.pathname === "/models/stadium.glb" && request.method() === "GET"))
          || /mediapipe|\.(mp4|webm|wasm)$/i.test(url.pathname)) {
          violations.push(`${request.method()} ${url.origin}${url.pathname} (${type || request.resourceType()})`);
        }
      });
    };
    watch(context);
    await use(watch);
    expect(violations, "unexpected network traffic or CSP errors").toEqual([]);
  }, { auto: true }],
});

export { expect };
