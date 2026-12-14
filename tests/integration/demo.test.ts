import { randomBytes, randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { getSchema } from "better-auth/db";
import { hashPassword } from "better-auth/crypto";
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
import { accounts, academies, auditLogs, captureChallenges, drillBenchmarks, endorsements, guardianConsents, playerProfiles,
  squadConfirmations, squadMembers, squads, trialInvites, users, workspaces } from "@/db/schema";
import { authModelOptions } from "@/server/auth/options";
import { closeDatabase, getDb } from "@/server/data/db";
import { consumeLimit } from "@/server/data/rate-limit";
import { provisionDemo } from "@/server/data/demo";
import { fixtureQuality } from "../../public/offline/fixtures.js";
import { getAuth } from "@/server/auth/auth";
import { resolveWorkspaceIdentity } from "@/server/auth/demo-session";
import { POST as createProspect } from "@/app/api/v1/demo/prospects/route";
import { changeConsent, playerActor } from "@/server/data/players";
import { createInvite } from "@/server/data/invites";
import { workflowActor } from "@/server/data/workflow-access";
import { POST as endorse } from "@/app/api/v1/players/[id]/endorsements/route";
import { POST as vote } from "@/app/api/v1/endorsements/[id]/confirmations/route";
import { GET as scoutList } from "@/app/api/v1/scout/players/route";
import { GET as inviteList, POST as invite } from "@/app/api/v1/trial-invites/route";
import { PATCH as invitePatch } from "@/app/api/v1/trial-invites/[id]/route";
import { GET as appealList, POST as appeal } from "@/app/api/v1/appeals/route";
import { PATCH as appealPatch } from "@/app/api/v1/appeals/[id]/route";
import { PATCH as adminBenchmark } from "@/app/api/v1/admin/benchmarks/[id]/route";
import { PATCH as adminEndorsement } from "@/app/api/v1/admin/endorsements/[id]/route";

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
    .where(and(eq(playerProfiles.workspaceId, projection.workspaceId), eq(playerProfiles.initials, "A.K.")));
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
    const [members] = await getDb().select({ total: count() }).from(users)
      .innerJoin(accounts, eq(accounts.userId, users.id)).where(eq(users.workspaceId, a.workspaceId));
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

const idParams = (id: string) => ({ params: Promise.resolve({ id }) });
const endpoint = (path: string, headers: Record<string, string>, method = "GET", body?: object) => new Request(origin + path, {
  method, headers: { origin, "content-type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body),
});
type TestHeaders = { cookie: string; "x-csrf-token": string };

async function switchTestPersona(headers: TestHeaders, persona: string): Promise<TestHeaders> {
  const response = await switchPersona(endpoint("/api/v1/demo/persona", headers, "POST", { persona }));
  expect(response.status).toBe(200);
  return { cookie: cookieOf(response), "x-csrf-token": (await response.json()).data.csrfToken };
}

async function workspaceFixture() {
  const { response, projection } = await provisionDemo(randomUUID());
  const headers = { cookie: cookieOf(response), "x-csrf-token": projection.csrfToken };
  return { workspaceId: projection.workspaceId, headers };
}

async function playerIn(workspaceId: string, state: string) {
  const [profile] = await getDb().select().from(playerProfiles)
    .where(and(eq(playerProfiles.workspaceId, workspaceId), eq(playerProfiles.stateCode, state)));
  const [benchmark] = await getDb().select().from(drillBenchmarks).where(eq(drillBenchmarks.profileId, profile.id));
  return { profile, benchmark };
}

async function fixtureLogin(userId: string, email: string, password: string, hash: string): Promise<TestHeaders> {
  const now = new Date();
  await getDb().insert(accounts).values({ id: randomUUID(), userId, accountId: userId, providerId: "credential",
    password: hash, createdAt: now, updatedAt: now });
  const response = await getAuth().api.signInEmail({ body: { email, password }, headers: new Headers({ origin }), asResponse: true });
  const cookie = cookieOf(response);
  const actor = await resolveWorkspaceIdentity(new Headers({ cookie }));
  if (!actor) throw new Error("Expected fixture session.");
  return { cookie, "x-csrf-token": actor.csrfToken };
}

async function privilegedFixture(workspaceId: string, role: "admin" | "verified_scout", academyId?: string) {
  const id = randomUUID();
  const email = `${id}@scoutbharat.invalid`;
  const createdAt = new Date();
  await getDb().insert(users).values({ id, email, role, workspaceId, academyId, name: "Synthetic reviewer",
    emailVerified: true, verificationState: "verified", createdAt, updatedAt: createdAt, verifiedAt: createdAt });
  const password = randomBytes(28).toString("hex");
  return { id, headers: await fixtureLogin(id, email, password, await hashPassword(password)) };
}

describe("contest release isolation", () => {
  it("creates only private synthetic guardian prospects and enforces role, origin, CSRF and quota", async () => {
    const local = await workspaceFixture();
    const foreign = await workspaceFixture();
    const path = "/api/v1/demo/prospects";
    const draft = { initials: "T.R.", bracket: "U-19", position: "GK", hub: "gumla" };
    const submit = (as: Record<string, string>, body: object = draft) => createProspect(endpoint(path, as, "POST", body));
    expect((await submit({})).status).toBe(401);
    expect((await submit({ ...local.headers, origin: "https://other.invalid" })).status).toBe(403);
    expect((await submit({ ...local.headers, "x-csrf-token": foreign.headers["x-csrf-token"] })).status).toBe(403);
    expect((await submit(local.headers, { ...draft, dob: "2008-01-01" })).status).toBe(400);
    expect((await createProspect(endpoint(path, { ...local.headers, "content-type": "video/webm" }, "POST", draft))).status).toBe(415);
    const created = await submit(local.headers);
    expect(created.status).toBe(201);
    const { data } = await created.json();
    expect(data).toEqual({ id: expect.any(String), ...draft });
    const passportPath = "/api/v1/players/" + data.id;
    const own = await passport(endpoint(passportPath, local.headers), idParams(data.id));
    expect((await own.json()).data).toMatchObject({ initials: "T.R.", ageBand: "U-19", districtCode: "Gumla",
      scores: [], consent: { scoutShareAllowed: false } });
    expect((await passport(endpoint(passportPath, foreign.headers), idParams(data.id))).status).toBe(404);
    const audit = await getDb().select().from(auditLogs).where(and(eq(auditLogs.workspaceId, local.workspaceId),
      eq(auditLogs.eventCode, "demo.prospect_created")));
    expect(audit).toHaveLength(1);
    expect(JSON.stringify(audit)).not.toContain("Gumla");
    expect((await submit(local.headers)).status).toBe(201);
    expect((await submit(local.headers)).status).toBe(201);
    expect((await submit(local.headers)).status).toBe(409);
    expect((await submit(local.headers)).status).toBe(409);
    expect((await submit(local.headers)).status).toBe(429);
    const teacher = await switchTestPersona(local.headers, "teacher");
    expect((await submit(teacher)).status).toBe(403);
    const scout = await switchTestPersona(teacher, "scout");
    expect((await submit(scout)).status).toBe(403);
    expect((await passport(endpoint(passportPath, scout), idParams(data.id))).status).toBe(404);
  });

  it("rejects pre-rotation authorizations at the write boundary", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const { profile } = await playerIn(workspaceId, "MN");
    const path = `/api/v1/players/${profile.id}`;
    const guardian = await playerActor(endpoint(path, headers));
    const scout = await switchTestPersona(headers, "scout");
    await expect(changeConsent(guardian, profile.id, { action: "withdraw", expectedVersion: 1 }, randomUUID()))
      .rejects.toMatchObject({ status: 401 });
    const trialPath = "/api/v1/trial-invites";
    const oldScout = await workflowActor(endpoint(trialPath, scout), ["verified_scout"]);
    await switchTestPersona(scout, "guardian");
    await expect(createInvite(oldScout, { profileId: profile.id, venueCode: "district_ground",
      slotAt: new Date(Date.now() + 3_600_000).toISOString() }, randomUUID())).rejects.toMatchObject({ status: 401 });
    const [current] = await getDb().select().from(guardianConsents).where(eq(guardianConsents.profileId, profile.id));
    expect(current).toMatchObject({ version: 1, scoutShareAllowed: true });
    expect(await getDb().select().from(trialInvites).where(eq(trialInvites.profileId, profile.id))).toEqual([]);
  });

  it("requires a fresh online challenge after a session or consent change", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const { profile } = await playerIn(workspaceId, "MN");
    const path = `/api/v1/players/${profile.id}`;
    const issue = async (as: TestHeaders) => {
      const response = await challenge(endpoint(`${path}/challenges`, as, "POST",
        { drill: "sprint20", protocolVersion: "contest-v1" }), idParams(profile.id));
      expect(response.status).toBe(201);
      return (await response.json()).data as { id: string; nonce: string };
    };
    const submit = (as: TestHeaders, grant: { id: string; nonce: string }, consentVersion: number) => benchmark(
      endpoint(`${path}/benchmarks`, { ...as, "idempotency-key": randomUUID() }, "POST", {
        ...offlineBody, consentVersion, captureMode: "online", challengeId: grant.id, nonce: grant.nonce,
      }), idParams(profile.id));
    const previous = await issue(headers);
    const guardian = await switchTestPersona(await switchTestPersona(headers, "teacher"), "guardian");
    expect((await submit(guardian, previous, 1)).status).toBe(404);
    const beforeConsent = await issue(guardian);
    expect((await consent(endpoint(`${path}/consent`, guardian, "POST", { action: "share", expectedVersion: 1 }),
      idParams(profile.id))).status).toBe(200);
    expect((await submit(guardian, beforeConsent, 2)).status).toBe(404);
    const result = await submit(guardian, await issue(guardian), 2);
    expect(result.status).toBe(201);
    expect((await result.json()).data.tier).toBe("review_ready");
  });

  it("omits a latest flagged result from scout views without resurfacing an older score", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const { profile } = await playerIn(workspaceId, "MN");
    const path = `/api/v1/players/${profile.id}`;
    const flagged = await benchmark(endpoint(`${path}/benchmarks`, { ...headers, "idempotency-key": randomUUID() }, "POST",
      { ...offlineBody, qualitySummary: { ...fixtureQuality, scaleErrorBp: 1600 } }), idParams(profile.id));
    expect(flagged.status).toBe(201);
    expect((await flagged.json()).data.tier).toBe("flagged_retest");
    const scout = await switchTestPersona(headers, "scout");
    const packet = await passport(endpoint(path, scout), idParams(profile.id));
    expect(packet.status).toBe(200);
    expect((await packet.json()).data.scores.map(({ drill }: { drill: string }) => drill)).toEqual(["illinois", "wall_pass"]);
    const radar = await scoutList(endpoint("/api/v1/scout/players?state=MN&drill=sprint20&lowerConfidence=yes", scout));
    expect(radar.status).toBe(200);
    expect((await radar.json()).data).toEqual([]);
  });

  it("rejects anonymous, wrong-role and cross-workspace access across protected routes", async () => {
    const local = await workspaceFixture();
    const foreign = await workspaceFixture();
    const { profile, benchmark: flagged } = await playerIn(foreign.workspaceId, "JH");
    const foreignProspect = await playerIn(foreign.workspaceId, "KL");
    const [foreignEndorsement] = await getDb().select().from(endorsements)
      .where(eq(endorsements.profileId, foreignProspect.profile.id));
    const appealPath = "/api/v1/appeals";
    const trialPath = "/api/v1/trial-invites";
    const command = { profileId: foreignProspect.profile.id, venueCode: "district_ground",
      slotAt: new Date(Date.now() + 3_600_000).toISOString() };
    const appealBody = { profileId: profile.id, benchmarkId: flagged.id, reason: "capture_quality" };
    const opened = await appeal(endpoint(appealPath, foreign.headers, "POST", appealBody));
    expect(opened.status).toBe(201);
    const appealId: string = (await opened.json()).data.id;
    const foreignScout = await switchTestPersona(foreign.headers, "scout");
    const sent = await invite(endpoint(trialPath, foreignScout, "POST", command));
    expect(sent.status).toBe(201);
    const inviteId: string = (await sent.json()).data.id;
    const path = `/api/v1/players/${profile.id}`;
    const playerWrites = [
      ["consent", consent, { action: "withdraw", expectedVersion: 1 }],
      ["challenges", challenge, { drill: "sprint20", protocolVersion: "contest-v1" }],
      ["benchmarks", benchmark, offlineBody],
    ] as const;
    const endorsementPath = `/api/v1/endorsements/${foreignEndorsement.id}/confirmations`;
    const scopedAppeal = (as: Record<string, string>) => appealPatch(
      endpoint(`${appealPath}/${appealId}`, as, "PATCH", { action: "withdraw" }), idParams(appealId));
    const scopedInvite = (as: Record<string, string>) => invitePatch(
      endpoint(`${trialPath}/${inviteId}`, as, "PATCH", { action: "accept" }), idParams(inviteId));
    const confirm = (as: Record<string, string>) => vote(endpoint(endorsementPath, as, "POST",
      { voterProfileId: profile.id, decision: "affirm" }), idParams(foreignEndorsement.id));
    const endorseForeign = (as: Record<string, string>) => endorse(endpoint(`${path}/endorsements`, as, "POST",
      { pathway: "solo", benchmarkId: flagged.id }), idParams(profile.id));
    const adminFlag = (as: Record<string, string>) => adminBenchmark(endpoint(`/api/v1/admin/benchmarks/${flagged.id}`, as, "PATCH",
      { action: "restore", reason: "appeal_decision", appealId }), idParams(flagged.id));
    const adminClaim = (as: Record<string, string>) => adminEndorsement(endpoint(`/api/v1/admin/endorsements/${foreignEndorsement.id}`, as,
      "PATCH", { action: "suspend", reason: "corroborated_discrepancy", inviteId }), idParams(foreignEndorsement.id));
    vi.stubEnv("SCOUTBHARAT_LOCAL_ADMIN", "1");
    try {
      const anonymousCalls = [
        switchPersona(endpoint("/api/v1/demo/persona", {}, "POST", { persona: "scout" })),
        passport(endpoint(path, {}), idParams(profile.id)),
        ...playerWrites.map(([suffix, handler, body]) => handler(endpoint(`${path}/${suffix}`, {}, "POST", body), idParams(profile.id))),
        endorseForeign({}), confirm({}), scoutList(endpoint("/api/v1/scout/players", {})), inviteList(endpoint(trialPath, {})),
        invite(endpoint(trialPath, {}, "POST", command)), scopedInvite({}), appealList(endpoint(appealPath, {})),
        appeal(endpoint(appealPath, {}, "POST", appealBody)), scopedAppeal({}), adminFlag({}), adminClaim({}),
      ];
      expect((await Promise.all(anonymousCalls)).map(({ status }) => status)).toEqual(Array(16).fill(401));

      const guardian = local.headers;
      expect((await switchPersona(endpoint("/api/v1/demo/persona", { ...guardian,
        "x-csrf-token": foreignScout["x-csrf-token"] }, "POST", { persona: "scout" }))).status).toBe(403);
      expect((await passport(endpoint(path, guardian), idParams(profile.id))).status).toBe(404);
      for (const [suffix, handler, body] of playerWrites) {
        const response = await handler(endpoint(`${path}/${suffix}`, { ...guardian, "idempotency-key": randomUUID() },
          "POST", body), idParams(profile.id));
        expect(response.status, suffix).toBe(404);
      }
      for (const response of [await endorseForeign(guardian), await confirm(guardian), await scopedInvite(guardian),
        await scopedAppeal(guardian), await appeal(endpoint(appealPath, guardian, "POST", appealBody))]) expect(response.status).toBe(404);
      expect((await (await appealList(endpoint(appealPath, guardian))).json()).data).toEqual([]);
      expect((await (await inviteList(endpoint(trialPath, guardian))).json()).data).toEqual([]);
      expect((await scoutList(endpoint("/api/v1/scout/players", guardian))).status).toBe(403);
      expect((await invite(endpoint(trialPath, guardian, "POST", command))).status).toBe(403);
      expect((await adminFlag(guardian)).status).toBe(403);
      expect((await adminClaim(guardian)).status).toBe(403);

      const teacher = await switchTestPersona(guardian, "teacher");
      expect((await passport(endpoint(path, teacher), idParams(profile.id))).status).toBe(403);
      for (const [suffix, handler, body] of playerWrites) {
        expect((await handler(endpoint(`${path}/${suffix}`, teacher, "POST", body), idParams(profile.id))).status).toBe(403);
      }
      expect((await confirm(teacher)).status).toBe(403);
      expect((await scopedInvite(teacher)).status).toBe(403);
      expect((await scopedAppeal(teacher)).status).toBe(403);

      const scout = await switchTestPersona(teacher, "scout");
      expect((await passport(endpoint(path, scout), idParams(profile.id))).status).toBe(404);
      expect((await endorseForeign(scout)).status).toBe(403);
      expect((await invite(endpoint(trialPath, scout, "POST", command))).status).toBe(404);
      const radar = await (await scoutList(endpoint("/api/v1/scout/players?state=KL", scout))).json();
      expect(radar.data).toHaveLength(1);
      expect(radar.data[0].id).not.toBe(foreignProspect.profile.id);
      const admin = await privilegedFixture(local.workspaceId, "admin");
      expect((await adminFlag(admin.headers)).status).toBe(404);
      expect((await adminClaim(admin.headers)).status).toBe(404);
      expect((await scoutList(endpoint("/api/v1/scout/players", admin.headers))).status).toBe(403);
      expect((await (await appealList(endpoint(appealPath, admin.headers))).json()).data).toEqual([]);
    } finally {
      vi.stubEnv("SCOUTBHARAT_LOCAL_ADMIN", "");
    }
  }, 20_000);

  it("revokes Radar, passport, invite and queued sync access together", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const { profile } = await playerIn(workspaceId, "MN");
    const path = `/api/v1/players/${profile.id}`;
    const scout = await switchTestPersona(headers, "scout");
    const radarPath = "/api/v1/scout/players?state=MN";
    expect((await (await scoutList(endpoint(radarPath, scout))).json()).data).toHaveLength(1);
    expect((await passport(endpoint(path, scout), idParams(profile.id))).status).toBe(200);
    const guardian = await switchTestPersona(scout, "guardian");
    const queued = { ...guardian, "idempotency-key": randomUUID() };
    const revoked = await consent(endpoint(`${path}/consent`, guardian, "POST", { action: "withdraw", expectedVersion: 1 }),
      idParams(profile.id));
    expect(revoked.status).toBe(200);
    expect((await benchmark(endpoint(`${path}/benchmarks`, queued, "POST", offlineBody), idParams(profile.id))).status).toBe(403);
    const scoutAgain = await switchTestPersona(guardian, "scout");
    expect((await (await scoutList(endpoint(radarPath, scoutAgain))).json()).data).toEqual([]);
    expect((await passport(endpoint(path, scoutAgain), idParams(profile.id))).status).toBe(404);
    expect((await invite(endpoint("/api/v1/trial-invites", scoutAgain, "POST", { profileId: profile.id,
      venueCode: "district_ground", slotAt: new Date(Date.now() + 3_600_000).toISOString() }))).status).toBe(404);
  });

  it("sorts on full precision, breaks equal scores by ID and enforces the Radar request ceiling", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const targets = await Promise.all(["MN", "KL", "WB"].map((state) => playerIn(workspaceId, state)));
    const orderedIds = targets.map(({ profile }) => profile.id).sort();
    for (const [index, id] of orderedIds.entries()) {
      await getDb().update(drillBenchmarks).set({ percentile: index === 0 ? 74.51 : 75.49 })
        .where(and(eq(drillBenchmarks.profileId, id), eq(drillBenchmarks.drill, "sprint20")));
    }
    const scout = await switchTestPersona(headers, "scout");
    const get = () => scoutList(endpoint("/api/v1/scout/players?drill=sprint20", scout));
    const now = vi.spyOn(Date, "now").mockReturnValue(Date.now());
    try {
      const first = await get();
      expect(first.status).toBe(200);
      const data = (await first.json()).data;
      expect(data.map((item: { id: string }) => item.id)).toEqual([orderedIds[1], orderedIds[2], orderedIds[0]]);
      expect(data.map((item: { scores: { percentile: number }[] }) => item.scores[0].percentile)).toEqual([75.49, 75.49, 74.51]);
      for (let i = 1; i < 60; i++) expect((await get()).status).toBe(200);
      const limited = await get();
      expect(limited.status).toBe(429);
      expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    } finally {
      now.mockRestore();
    }
  }, 20_000);

  it("rejects duplicate active consent and keeps synthetic PII and request contents out of audit rows", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const { profile } = await playerIn(workspaceId, "MN");
    const [current] = await getDb().select().from(guardianConsents).where(eq(guardianConsents.profileId, profile.id));
    await expect(getDb().insert(guardianConsents).values({ ...current, id: randomUUID(), version: 2 }))
      .rejects.toMatchObject({ cause: { message: expect.stringMatching(/UNIQUE constraint failed/i) } });
    await expect(getDb().insert(guardianConsents).values({ ...current, id: randomUUID(), version: 0, revokedAt: Date.now() }))
      .rejects.toMatchObject({ cause: { message: expect.stringMatching(/CHECK constraint failed/i) } });
    const path = `/api/v1/players/${profile.id}/benchmarks`;
    const contact = "regression-contact@example.invalid";
    const marker = "synthetic-private-request-marker";
    const [user] = await getDb().select().from(users).where(eq(users.id, profile.guardianUserId));
    const form = new FormData();
    form.set("video", new Blob([marker], { type: "video/webm" }), "synthetic.webm");
    const options = { method: "POST", headers: { ...headers, origin } };
    expect((await benchmark(new Request(origin + path, { ...options, body: form }), idParams(profile.id))).status).toBe(415);
    expect((await benchmark(endpoint(path, headers, "POST", { ...offlineBody, email: contact, dob: profile.dob, note: marker }),
      idParams(profile.id))).status).toBe(400);
    const keyed = { ...headers, "idempotency-key": randomUUID() };
    const save = (body: object) => benchmark(endpoint(path, keyed, "POST", body), idParams(profile.id));
    expect((await save(offlineBody)).status).toBe(201);
    expect((await save(offlineBody)).status).toBe(200);
    expect((await save({ ...offlineBody, rawValue: 3600 })).status).toBe(409);
    const rows = await getDb().select().from(auditLogs).where(eq(auditLogs.workspaceId, workspaceId));
    expect(rows.filter(({ eventCode }) => eventCode === "capture.benchmark_saved")).toHaveLength(1);
    const audit = JSON.stringify(rows);
    for (const value of [profile.dob, user.email, contact, marker, keyed["idempotency-key"], "qualitySummary", "rawValue"]) {
      expect(audit).not.toContain(value);
    }
  });
});

describe("scout and trust workflows", () => {
  it("scopes all three trust pathways and activates squad evidence at 12 votes with eight affirmatives", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const { profile, benchmark } = await playerIn(workspaceId, "MN");
    const path = `/api/v1/players/${profile.id}/endorsements`;
    const create = (as: TestHeaders, body: object) => endorse(endpoint(path, as, "POST", body), idParams(profile.id));
    expect((await create(headers, { pathway: "solo", benchmarkId: benchmark.id })).status).toBe(201);
    const teacher = await switchTestPersona(headers, "teacher");
    expect((await create(teacher, { pathway: "school", benchmarkId: benchmark.id, gradeConsistency: "match" })).status).toBe(201);
    const goa = await playerIn(workspaceId, "GA");
    expect((await endorse(endpoint(path, teacher, "POST", { pathway: "school", benchmarkId: goa.benchmark.id, gradeConsistency: "match" }),
      idParams(goa.profile.id))).status).toBe(404);
    const [squad] = await getDb().select().from(squads).where(eq(squads.workspaceId, workspaceId));
    const created = await create(teacher, { pathway: "squad", squadId: squad.id, benchmarkId: benchmark.id });
    expect(created.status).toBe(201);
    const { data } = await created.json();
    expect(data.state).toBe("pending");
    const guardian = await switchTestPersona(teacher, "guardian");
    const votePath = `/api/v1/endorsements/${data.id}/confirmations`;
    expect((await vote(endpoint(votePath, guardian, "POST", { voterProfileId: profile.id, decision: "affirm" }), idParams(data.id))).status).toBe(404);
    const voters = await getDb().select({ id: playerProfiles.id, userId: users.id, email: users.email })
      .from(playerProfiles).innerJoin(users, eq(users.id, playerProfiles.guardianUserId))
      .where(and(eq(playerProfiles.workspaceId, workspaceId), eq(users.name, "Synthetic roster guardian")));
    const password = randomBytes(28).toString("hex");
    const hash = await hashPassword(password);
    const conflict = await getDb().select({ id: playerProfiles.id }).from(playerProfiles).where(and(
      eq(playerProfiles.workspaceId, workspaceId), eq(playerProfiles.guardianUserId, profile.guardianUserId),
      eq(playerProfiles.stateCode, "KL")));
    expect((await vote(endpoint(votePath, guardian, "POST", { voterProfileId: conflict[0].id, decision: "affirm" }),
      idParams(data.id))).status).toBe(404);
    const rosterSession = await fixtureLogin(voters[0].userId, voters[0].email, password, hash);
    const cast = () => vote(endpoint(votePath, rosterSession, "POST", { voterProfileId: voters[0].id, decision: "affirm" }), idParams(data.id));
    const subjectMembership = and(eq(squadMembers.squadId, squad.id), eq(squadMembers.profileId, profile.id));
    await getDb().update(users).set({ verificationState: "revoked" }).where(eq(users.id, squad.coachUserId));
    expect((await cast()).status).toBe(404);
    await getDb().update(users).set({ verificationState: "verified" }).where(eq(users.id, squad.coachUserId));
    await getDb().update(squadMembers).set({ leftAt: Date.now() }).where(subjectMembership);
    expect((await cast()).status).toBe(404);
    await getDb().update(squadMembers).set({ leftAt: null }).where(subjectMembership);
    for (const [i, member] of voters.entries()) {
      const voter = i === 0 ? rosterSession : await fixtureLogin(member.userId, member.email, password, hash);
      const result = await vote(endpoint(votePath, voter, "POST", { voterProfileId: member.id, decision: i < 8 ? "affirm" : "decline" }), idParams(data.id));
      expect(result.status).toBe(201);
      expect((await result.json()).data).toEqual({ acknowledged: true });
      if (i === 10) {
        const [current] = await getDb().select().from(endorsements).where(eq(endorsements.id, data.id));
        expect(current.state).toBe("pending");
      }
    }
    const [current] = await getDb().select().from(endorsements).where(eq(endorsements.id, data.id));
    expect(current.state).toBe("active");
  }, 30_000);

  it("guards invite state and rejects a different academy in the same workspace", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const { profile } = await playerIn(workspaceId, "MN");
    const scout = await switchTestPersona(headers, "scout");
    const base = "/api/v1/trial-invites";
    const command = { profileId: profile.id, venueCode: "district_ground", slotAt: new Date(Date.now() + 3_600_000).toISOString() };
    expect((await invite(endpoint(base, scout, "POST", { ...command, slotAt: new Date(Date.now() + 31 * 86400000).toISOString() }))).status).toBe(422);
    const sent = await invite(endpoint(base, scout, "POST", command));
    expect(sent.status).toBe(201);
    const { data } = await sent.json();
    expect((await invite(endpoint(base, scout, "POST", command))).status).toBe(409);
    const academyId = randomUUID();
    await getDb().insert(academies).values({ id: academyId, workspaceId, displayName: "Other demo academy", verificationState: "verified" });
    const outsider = await privilegedFixture(workspaceId, "verified_scout", academyId);
    expect((await (await inviteList(endpoint(base, outsider.headers))).json()).data).toEqual([]);
    const patch = (as: TestHeaders, details: object) => invitePatch(endpoint(`${base}/${data.id}`, as, "PATCH", details), idParams(data.id));
    expect((await patch(outsider.headers, { action: "withdraw" })).status).toBe(404);
    const guardian = await switchTestPersona(scout, "guardian");
    expect((await patch(guardian, { action: "accept" })).status).toBe(200);
    expect((await patch(guardian, { action: "decline" })).status).toBe(409);
    const scoutAgain = await switchTestPersona(guardian, "scout");
    expect((await patch(scoutAgain, { action: "complete", outcome: "attended" })).status).toBe(409);
    await getDb().update(trialInvites).set({ slotAt: Date.now() - 1000 }).where(eq(trialInvites.id, data.id));
    expect((await patch(scoutAgain, { action: "complete", outcome: "attended", discrepancy: "evidence_mismatch" })).status).toBe(200);
  }, 20_000);

  it("binds scout pagination to the authorized query and excludes flags", async () => {
    const { headers } = await workspaceFixture();
    const scout = await switchTestPersona(headers, "scout");
    const path = "/api/v1/scout/players";
    const first = await scoutList(endpoint(`${path}?limit=1`, scout));
    expect(first.status).toBe(200);
    const page = await first.json();
    const cursor = encodeURIComponent(page.nextCursor);
    const next = await (await scoutList(endpoint(`${path}?limit=1&cursor=${cursor}`, scout))).json();
    expect(next.data[0].id).not.toBe(page.data[0].id);
    expect((await scoutList(endpoint(`${path}?state=KL&cursor=${cursor}`, scout))).status).toBe(400);
    const goa = await (await scoutList(endpoint(`${path}?state=GA&lowerConfidence=yes`, scout))).json();
    expect(goa.data.map((row: { initials: string }) => row.initials)).toEqual(["R.N."]);
    expect((await (await scoutList(endpoint(`${path}?state=JH&lowerConfidence=yes`, scout))).json()).data).toEqual([]);
  });

  it("gates admin routes and lets only an independent local reviewer resolve an appeal", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const { profile } = await playerIn(workspaceId, "JH");
    const path = `/api/v1/players/${profile.id}`;
    const issued = await challenge(endpoint(`${path}/challenges`, headers, "POST", {
      drill: "sprint20", protocolVersion: "contest-v1",
    }), idParams(profile.id));
    expect(issued.status).toBe(201);
    const { id: challengeId, nonce } = (await issued.json()).data;
    const measured = await benchmark(endpoint(`${path}/benchmarks`, { ...headers, "idempotency-key": randomUUID() }, "POST", {
      ...offlineBody, captureMode: "online", challengeId, nonce, qualitySummary: { ...fixtureQuality, scaleErrorBp: 1600 },
    }), idParams(profile.id));
    expect(measured.status).toBe(201);
    const { data: benchmarkResult } = await measured.json();
    expect(benchmarkResult.tier).toBe("flagged_retest");
    const benchmarkId: string = benchmarkResult.id;
    const open = await appeal(endpoint("/api/v1/appeals", headers, "POST",
      { profileId: profile.id, benchmarkId, reason: "capture_quality" }));
    expect(open.status).toBe(201);
    const { data } = await open.json();
    const reviewer = await privilegedFixture(workspaceId, "admin");
    const patch = (as: TestHeaders, body: object) =>
      appealPatch(endpoint(`/api/v1/appeals/${data.id}`, as, "PATCH", body), idParams(data.id));
    const restore = endpoint(`/api/v1/admin/benchmarks/${benchmarkId}`, reviewer.headers, "PATCH",
      { action: "restore", reason: "appeal_decision", appealId: data.id });
    expect((await adminBenchmark(restore.clone(), idParams(benchmarkId))).status).toBe(404);
    expect((await adminEndorsement(endpoint(`/api/v1/admin/endorsements/${randomUUID()}`, reviewer.headers, "PATCH", {}),
      idParams(randomUUID()))).status).toBe(404);
    vi.stubEnv("SCOUTBHARAT_LOCAL_ADMIN", "1");
    try {
      expect((await patch(headers, { action: "begin" })).status).toBe(403);
      expect((await patch(reviewer.headers, { action: "deny", resolution: "evidence_insufficient" })).status).toBe(409);
      expect((await patch(reviewer.headers, { action: "begin" })).status).toBe(200);
      expect((await patch(reviewer.headers, { action: "uphold", resolution: "restore_verdict" })).status).toBe(200);
      const restored = await adminBenchmark(restore.clone(), idParams(benchmarkId));
      expect(restored.status).toBe(200);
      expect((await restored.json()).data.tier).toBe("offline_queued");
      vi.stubEnv("VERCEL", "1");
      expect((await adminBenchmark(restore.clone(), idParams(benchmarkId))).status).toBe(404);
    } finally {
      vi.stubEnv("SCOUTBHARAT_LOCAL_ADMIN", "");
      vi.stubEnv("VERCEL", "");
    }
  }, 15_000);

  it.each([
    ["benchmark flag", "flag", "review_ready"],
    ["endorsement suspension", "suspend", "active"],
    ["active endorsement revocation", "revoke", "active"],
    ["pending endorsement revocation", "revoke", "pending"],
    ["suspended endorsement revocation", "revoke", "suspended"],
  ] as const)("binds a %s appeal to one decision and excludes its adjudicator", async (_, action, originalState) => {
    const { workspaceId, headers } = await workspaceFixture();
    const isBenchmark = action === "flag";
    const kind = isBenchmark ? "benchmark" : "endorsement";
    const { profile, benchmark } = await playerIn(workspaceId, isBenchmark ? "MN" : "KL");
    const [endorsement] = await getDb().select().from(endorsements)
      .where(and(eq(endorsements.profileId, profile.id), eq(endorsements.state, "active")));
    const targetId = isBenchmark ? benchmark.id : endorsement.id;
    if (originalState === "pending") {
      await getDb().update(endorsements).set({ state: "pending", decidedAt: null }).where(eq(endorsements.id, targetId));
      await getDb().delete(squadConfirmations).where(eq(squadConfirmations.endorsementId, targetId));
    }
    const [scout] = await getDb().select().from(users)
      .where(and(eq(users.workspaceId, workspaceId), eq(users.role, "verified_scout")));
    const { academyId } = scout;
    if (!academyId) throw new Error("Expected a seeded academy.");
    const adjudicator = await privilegedFixture(workspaceId, "admin");
    const reviewer = await privilegedFixture(workspaceId, "admin");
    const decide = (as: TestHeaders, body: object) => (isBenchmark ? adminBenchmark : adminEndorsement)(
      endpoint(`/api/v1/admin/${kind}s/${targetId}`, as, "PATCH", body), idParams(targetId));
    const appealTransition = (id: string, as: TestHeaders, body: object) =>
      appealPatch(endpoint(`/api/v1/appeals/${id}`, as, "PATCH", body), idParams(id));
    const dispute = async (decision: "flag" | "suspend" | "revoke" = action) => {
      const inviteId = randomUUID();
      const now = Date.now();
      await getDb().insert(trialInvites).values({ id: inviteId, profileId: profile.id, academyId,
        scoutUserId: scout.id, status: "completed", venueCode: "district_ground", slotAt: now - 86_400_000,
        expiresAt: now - 86_400_000, outcomeCode: "attended", discrepancyCode: "evidence_mismatch", createdAt: now, updatedAt: now });
      expect((await decide(adjudicator.headers, { action: decision,
        reason: "corroborated_discrepancy", inviteId })).status).toBe(200);
    };
    const open = async (): Promise<string> => {
      const result = await appeal(endpoint("/api/v1/appeals", headers, "POST", { profileId: profile.id,
        ...(isBenchmark ? { benchmarkId: targetId } : { endorsementId: targetId }), reason: "capture_quality" }));
      expect(result.status).toBe(201);
      return (await result.json()).data.id;
    };
    const restore = (appealId: string) => decide(reviewer.headers, { action: isBenchmark ? "restore" : "reinstate",
      reason: "appeal_decision", appealId });
    const review = async (id: string) => {
      expect((await appealTransition(id, adjudicator.headers, { action: "begin" })).status).toBe(403);
      expect((await appealTransition(id, reviewer.headers, { action: "begin" })).status).toBe(200);
      expect((await appealTransition(id, reviewer.headers, { action: "uphold", resolution: "restore_verdict" })).status).toBe(200);
    };

    vi.stubEnv("SCOUTBHARAT_LOCAL_ADMIN", "1");
    try {
      if (originalState === "suspended") await dispute("suspend");
      await dispute();
      const first = await open();
      await review(first);
      const restored = await restore(first);
      expect(restored.status).toBe(200);
      expect((await restored.json()).data).toMatchObject(isBenchmark ? { tier: originalState } : { state: originalState });

      await dispute();
      expect((await restore(first)).status).toBe(404);
      const second = await open();
      await review(second);
      const secondRestoration = await restore(second);
      expect(secondRestoration.status).toBe(200);
      expect((await secondRestoration.json()).data).toMatchObject(isBenchmark ? { tier: originalState } : { state: originalState });
    } finally {
      vi.stubEnv("SCOUTBHARAT_LOCAL_ADMIN", "");
    }
  }, 20_000);

  it("lets an independent appeal clear a school grade mismatch without asserting a match", async () => {
    const { workspaceId, headers } = await workspaceFixture();
    const { profile, benchmark } = await playerIn(workspaceId, "MN");
    const teacher = await switchTestPersona(headers, "teacher");
    const created = await endorse(endpoint(`/api/v1/players/${profile.id}/endorsements`, teacher, "POST", {
      pathway: "school", benchmarkId: benchmark.id, gradeConsistency: "mismatch",
    }), idParams(profile.id));
    expect(created.status).toBe(201);
    const endorsementId: string = (await created.json()).data.id;
    const guardian = await switchTestPersona(teacher, "guardian");
    const reviewer = await privilegedFixture(workspaceId, "admin");
    const open = () => appeal(endpoint("/api/v1/appeals", guardian, "POST", {
      profileId: profile.id, endorsementId, reason: "endorsement_error",
    }));
    const opened = await open();
    expect(opened.status).toBe(201);
    const appealId: string = (await opened.json()).data.id;
    const review = (body: object) => appealPatch(endpoint(`/api/v1/appeals/${appealId}`, reviewer.headers, "PATCH", body), idParams(appealId));
    const apply = () => adminEndorsement(endpoint(`/api/v1/admin/endorsements/${endorsementId}`, reviewer.headers, "PATCH", {
      action: "reinstate", reason: "appeal_decision", appealId,
    }), idParams(endorsementId));
    const consistency = () => getDb().select({ grade: endorsements.gradeConsistency }).from(endorsements)
      .where(eq(endorsements.id, endorsementId));

    vi.stubEnv("SCOUTBHARAT_LOCAL_ADMIN", "1");
    try {
      expect((await apply()).status).toBe(404);
      expect(await consistency()).toEqual([{ grade: "mismatch" }]);
      expect((await review({ action: "begin" })).status).toBe(200);
      expect((await review({ action: "uphold", resolution: "restore_verdict" })).status).toBe(200);
      const result = await apply();
      expect(result.status).toBe(200);
      expect((await result.json()).data.state).toBe("active");
      expect(await consistency()).toEqual([{ grade: "unavailable" }]);
      expect((await apply()).status).toBe(409);
      expect((await open()).status).toBe(409);
    } finally {
      vi.stubEnv("SCOUTBHARAT_LOCAL_ADMIN", "");
    }
  }, 15_000);
});
