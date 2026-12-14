import { randomBytes, randomUUID } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.SCOUTBHARAT_E2E_PORT || 3217);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid Playwright port.");
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  // Leave CPU capacity for the software WebGL and SQLite authentication fixtures.
  workers: 3,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run db:migrate && npm run build && npm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      VERCEL: "",
      DATABASE_URL: `file:./scoutbharat-e2e-${randomUUID()}.db`,
      BETTER_AUTH_URL: baseURL,
      BETTER_AUTH_SECRET: randomBytes(40).toString("hex"),
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
