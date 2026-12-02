import { randomBytes, randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { getSchema } from "better-auth/db";
import { and, count, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as authGet, POST as authPost } from "@/app/api/auth/[...all]/route";
import { POST as start } from "@/app/api/v1/demo/session/route";
import { POST as switchPersona } from "@/app/api/v1/demo/persona/route";
import { GET as passport } from "@/app/api/v1/players/[id]/route";
import { POST as consent } from "@/app/api/v1/players/[id]/consent/route";
import { POST as challenge } from "@/app/api/v1/players/[id]/challenges/route";
import { POST as benchmark } from "@/app/api/v1/players/[id]/benchmarks/route";
import { openDatabase } from "@/db/connection";
import { auditLogs, captureChallenges, drillBenchmarks, playerProfiles, users, workspaces } from "@/db/schema";
import { authModelOptions } from "@/server/auth/options";
import { closeDatabase, getDb } from "@/server/data/db";
import { consumeLimit } from "@/server/data/rate-limit";
import { provisionDemo } from "@/server/data/demo";
import { fixtureQuality } from "../../public/offline/fixtures.js";

const origin = "http://127.0.0.1:3219";
const file = `scoutbharat-integration-${randomUUID()}.db`;
let connection: ReturnType<typeof openDatabase>;

beforeAll(async () => {
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("DATABASE_URL", `file:./${file}`);
  vi.stubEnv("BETTER_AUTH_URL", origin);
  vi.stubEnv("BETTER_AUTH_SECRET", randomBytes(40).toString("hex"));
  connection = openDatabase();
  await migrate(connection.db, { migrationsFolder: "drizzle" });
});

async function captureFixture() {
  const { response, projection } = await provisionDemo(randomUUID());
  const [profile] = await getDb().select({ id: playerProfiles.id }).from(playerProfiles)
    .where(eq(playerProfiles.workspaceId, projection.workspaceId));
  const path = `/api/v1/players/${profile.id}`;
  const headers = { cookie: cookieOf(response), "x-csrf-token": projection.csrfToken };
  const route = { params: Promise.resolve({ id: profile.id }) };
  return { path, headers, route };
}

const offlineBody = {
  protocolVersion: "contest-v1", drill: "sprint20", consentVersion: 1, rawValue: 3500,
  qualitySummary: fixtureQuality, captureMode: "offline",
};

describe("capture API", () => {
  it("does not expose another workspace or accept media or client tiers", async () => {
    const a = await captureFixture();
    const b = await captureFixture();
    expect((await passport(authRequest(b.path, a.headers.cookie), b.route)).status).toBe(404);
    expect((await challenge(post(b.path + "/challenges", JSON.stringify({ drill: "sprint20", protocolVersion: "contest-v1" }),
      a.headers), b.route)).status).toBe(404);
    expect((await benchmark(post(a.path, "video", { ...a.headers, "content-type": "video/mp4" }), a.route)).status).toBe(415);
    expect((await benchmark(post(a.path, JSON.stringify({ ...offlineBody, tier: "review_ready" }), a.headers), a.route)).status).toBe(400);
    expect((await benchmark(post(a.path, JSON.stringify({ ...offlineBody, rawValue: 999 }), a.headers), a.route)).status).toBe(422);
    expect((await benchmark(post(a.path, JSON.stringify({ ...offlineBody, protocolVersion: "unknown" }), a.headers), a.route)).status).toBe(422);
    expect((await benchmark(post(a.path, JSON.stringify(offlineBody), { ...a.headers, "x-csrf-token": b.headers["x-csrf-token"] }),
      a.route)).status).toBe(403);
    const result = await passport(authRequest(a.path, a.headers.cookie), a.route);
    expect(result.headers.get("cache-control")).toContain("no-store");
    const data = (await result.json()).data;
    expect(data).toMatchObject({ initials: "A.K.", ageBand: "U-15", consent: { version: 1 } });
    expect(data).not.toHaveProperty("dob");
  });

  it("replays equal mutations, rejects conflicts, and immediately blocks sync after withdrawal", async () => {
    const { path, headers, route } = await captureFixture();
    const keyed = { ...headers, "idempotency-key": randomUUID() };
    const first = await benchmark(post(path, JSON.stringify(offlineBody), keyed), route);
    expect(first.status).toBe(201);
    expect((await first.json()).data).toMatchObject({ tier: "offline_queued", percentile: 70 });
    expect((await benchmark(post(path, JSON.stringify(offlineBody), keyed), route)).status).toBe(200);
    expect((await benchmark(post(path, JSON.stringify({ ...offlineBody, rawValue: 3600 }), keyed), route)).status).toBe(409);
    expect((await consent(post(path, '{"action":"withdraw","expectedVersion":2}', headers), route)).status).toBe(409);
    expect((await consent(post(path, '{"action":"withdraw","expectedVersion":1}', headers), route)).status).toBe(200);
    expect((await benchmark(post(path, JSON.stringify(offlineBody), keyed), route)).status).toBe(403);
    expect((await benchmark(post(path, JSON.stringify({ ...offlineBody, consentVersion: 2 }),
      { ...headers, "idempotency-key": randomUUID() }), route)).status).toBe(403);
  });

  it("consumes a bound challenge once, rejects expired nonces, and flags simulated anomalies", async () => {
    const { path, headers, route } = await captureFixture();
    const issue = async () => {
      const response = await challenge(post(path, JSON.stringify({ drill: "sprint20", protocolVersion: "contest-v1" }), headers), route);
      expect(response.status).toBe(201);
      const { data } = await response.json();
      expect(new Set(data.gestures).size).toBe(2);
      return data;
    };
    const submit = (data: { id: string; nonce: string }, flagged = false) => benchmark(post(path, JSON.stringify({
      ...offlineBody, captureMode: "online", challengeId: data.id, nonce: data.nonce,
      qualitySummary: { ...fixtureQuality, scaleErrorBp: flagged ? 1001 : 0 },
    }), { ...headers, "idempotency-key": randomUUID() }), route);
    const fresh = await issue();
    const result = await submit(fresh, true);
    expect(result.status).toBe(201);
    expect((await result.json()).data).toMatchObject({ tier: "flagged_retest", flags: ["ball_scale"] });
    expect((await submit(fresh)).status).toBe(410);
    const expired = await issue();
    await getDb().update(captureChallenges).set({ expiresAt: Date.now() - 1 }).where(eq(captureChallenges.id, expired.id));
    expect((await submit(expired)).status).toBe(410);
    const valid = await submit(await issue());
    expect(valid.status).toBe(201);
    expect((await valid.json()).data.tier).toBe("review_ready");
  });

  it("requires active scout sharing and limits the scout projection to benchmark evidence", async () => {
    const { path, headers, route } = await captureFixture();
    expect((await consent(post(path, '{"action":"share","expectedVersion":1}', headers), route)).status).toBe(200);
    const switched = await switchPersona(post("/api/v1/demo/persona", '{"persona":"scout"}', headers));
    expect(switched.status).toBe(200);
    const scoutCookie = cookieOf(switched);
    const scout = await passport(authRequest(path, scoutCookie), route);
    expect(scout.status).toBe(200);
    const { data } = await scout.json();
    expect(data).not.toHaveProperty("consent");
    expect(data).not.toHaveProperty("dob");
    const guardian = await switchPersona(post("/api/v1/demo/persona", '{"persona":"guardian"}', {
      cookie: scoutCookie, "x-csrf-token": (await switched.json()).data.csrfToken,
    }));
    expect(guardian.status).toBe(200);
    const guardianHeaders = { cookie: cookieOf(guardian), "x-csrf-token": (await guardian.json()).data.csrfToken };
    expect((await consent(post(path, '{"action":"unshare","expectedVersion":2}', guardianHeaders), route)).status).toBe(200);
    const scoutAgain = await switchPersona(post("/api/v1/demo/persona", '{"persona":"scout"}', guardianHeaders));
    expect((await passport(authRequest(path, cookieOf(scoutAgain)), route)).status).toBe(404);
  });

  it("links a connected retake to an offline attempt without changing the original evidence", async () => {
    const { path, headers, route } = await captureFixture();
    const submit = (body: object) => benchmark(post(path, JSON.stringify(body),
      { ...headers, "idempotency-key": randomUUID() }), route);
    const original = await submit(offlineBody);
    expect(original.status).toBe(201);
    const { id } = (await original.json()).data;
    expect((await submit({ ...offlineBody, supersedesId: id })).status).toBe(404);

    async function connectedRetake() {
      const response = await challenge(post(path, '{"drill":"sprint20","protocolVersion":"contest-v1"}', headers), route);
      expect(response.status).toBe(201);
      const { data: grant } = await response.json();
      return submit({ ...offlineBody, captureMode: "online", challengeId: grant.id, nonce: grant.nonce, supersedesId: id });
    }
    const retake = await connectedRetake();
    expect(retake.status).toBe(201);
    const { data } = await retake.json();
    expect(data.tier).toBe("review_ready");
    const [replaced] = await getDb().select({ tier: drillBenchmarks.tier }).from(drillBenchmarks)
      .where(eq(drillBenchmarks.id, id));
    const [replacement] = await getDb().select({ supersedesId: drillBenchmarks.supersedesId }).from(drillBenchmarks)
      .where(eq(drillBenchmarks.id, data.id));
    expect(replaced.tier).toBe("offline_queued");
    expect(replacement.supersedesId).toBe(id);
    expect((await connectedRetake()).status).toBe(409);
  });
});

afterAll(async () => {
  connection?.client.close();
  closeDatabase();
  await rm(file, { force: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "EBUSY") throw error;
  });
  vi.unstubAllEnvs();
});

function post(path: string, body = "{}", options: Record<string, string> = {}) {
  return new Request(origin + path, {
    method: "POST", headers: { origin, "content-type": "application/json", ...options }, body,
  });
}

function authRequest(path: string, cookie = "") {
  return new Request(origin + path, { headers: { cookie } });
}

function cookieOf(response: Response) {
  const token = response.headers.getSetCookie().find((cookie) => cookie.startsWith("better-auth.session_token="));
  expect(token).toBeDefined();
  expect(token).toMatch(/HttpOnly/i);
  return token!.split(";")[0];
}

describe("synthetic workspace foundation", () => {
  it("matches all generated Better Auth fields and requires foreign keys", async () => {
    const expected = getSchema(authModelOptions);
    expect(Object.keys(expected).sort()).toEqual(["accounts", "auth_rate_limits", "sessions", "users", "verifications"]);
    for (const [table, definition] of Object.entries(expected)) {
      const { rows } = await connection.client.execute(`PRAGMA table_info('${table}')`);
      const snakeCase = (key: string) => key.replace(/[A-Z]/g, (letter) => "_" + letter.toLowerCase());
      expect(rows.map((row) => row.name).sort()).toEqual(
        [...new Set(["id", ...Object.keys(definition.fields).map(snakeCase)])].sort(),
      );
      for (const [field, attributes] of Object.entries(definition.fields)) {
        const column = rows.find((row) => row.name === snakeCase(field));
        if (attributes.required !== false && field !== "id") expect(Number(column?.notnull)).toBe(1);
      }
    }
    const { rows } = await connection.client.execute("PRAGMA foreign_keys");
    expect(Number(rows[0].foreign_keys)).toBe(1);
  });

  it("isolates concurrent visitors and rotates sessions without exposing internal auth data", async () => {
    const startPath = "/api/v1/demo/session";
    const personaPath = "/api/v1/demo/persona";
    const visitorA = await start(post(startPath));
    const visitorB = await start(post(startPath));
    expect([visitorA.status, visitorB.status]).toEqual([201, 201]);
    const a = (await visitorA.json()).data;
    const b = (await visitorB.json()).data;
    expect(a.persona).toBe("guardian");
    expect(a.workspaceId).not.toBe(b.workspaceId);
    expect(Date.parse(a.expiresAt) - Date.now()).toBeGreaterThan(23 * 60 * 60 * 1000);
    const cookieA = cookieOf(visitorA);
    const cookieB = cookieOf(visitorB);
    const invalid = await switchPersona(post(personaPath, '{"persona":"scout"}', { cookie: cookieA, "x-csrf-token": b.csrfToken }));
    expect(invalid.status).toBe(403);
    const wrongScope = await switchPersona(post(personaPath, JSON.stringify({ persona: "scout", workspaceId: b.workspaceId }),
      { cookie: cookieA, "x-csrf-token": a.csrfToken }));
    expect(wrongScope.status).toBe(400);
    const [switched, duplicate] = await Promise.all([1, 2].map(() => switchPersona(post(personaPath, '{"persona":"scout"}',
      { cookie: cookieA, "x-csrf-token": a.csrfToken }))));
    expect([switched.status, duplicate.status].sort()).toEqual([200, 401]);
    const winner = switched.status === 200 ? switched : duplicate;
    const scout = (await winner.json()).data;
    expect(Object.keys(scout).sort()).toEqual(["csrfToken", "expiresAt", "persona", "workspaceId"]);
    expect(scout).toMatchObject({ workspaceId: a.workspaceId, persona: "scout", expiresAt: a.expiresAt });
    const newCookie = cookieOf(winner);
    expect((await (await authGet(authRequest("/api/auth/get-session", cookieA))).json()).data).toBeNull();
    expect((await (await authGet(authRequest("/api/auth/get-session", cookieB))).json()).data.workspaceId).toBe(b.workspaceId);
    const [members] = await getDb().select({ total: count() }).from(users).where(eq(users.workspaceId, a.workspaceId));
    expect(members.total).toBe(3);
    const [rotation] = await getDb().select({ total: count() }).from(auditLogs)
      .where(and(eq(auditLogs.eventCode, "demo.persona_switched"), eq(auditLogs.workspaceId, a.workspaceId)));
    expect(rotation.total).toBe(1);
    await getDb().update(workspaces).set({ expiresAt: Date.now() - 1 }).where(eq(workspaces.id, a.workspaceId));
    expect((await (await authGet(authRequest("/api/auth/get-session", newCookie))).json()).data).toBeNull();
  });

  it("enforces Origin, strict JSON, media rejection and both body limits", async () => {
    expect((await start(post("/api/v1/demo/session", '{"extra":true}'))).status).toBe(400);
    expect((await start(post("/api/v1/demo/session", "{}", { origin: "http://untrusted.invalid" }))).status).toBe(403);
    expect((await start(post("/api/v1/demo/session", "clip", { "content-type": "video/mp4" }))).status).toBe(415);
    expect((await start(post("/api/v1/demo/session", " ".repeat(32769)))).status).toBe(413);
    expect((await authPost(post("/api/auth/sign-out", " ".repeat(8193)))).status).toBe(413);
    expect((await authPost(post("/api/auth/sign-up/email"))).status).toBe(404);
  });

  it("allows only the atomic quota under concurrent requests and resets at the next window", async () => {
    const now = 240_000;
    const replies = await Promise.allSettled(Array.from({ length: 7 }, () => consumeLimit("test:race", 3, 60_000, now)));
    expect(replies.filter((reply) => reply.status === "fulfilled")).toHaveLength(3);
    for (const reply of replies) {
      if (reply.status === "rejected") expect(reply.reason).toMatchObject({ status: 429, retryAfter: 60 });
    }
    await expect(consumeLimit("test:race", 3, 60_000, now + 60_000)).resolves.toBeUndefined();
    await expect(consumeLimit("test:race", 3, 120_000, now)).resolves.toBeUndefined();
  });
});
