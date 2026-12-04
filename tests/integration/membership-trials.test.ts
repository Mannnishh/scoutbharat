import { randomBytes, randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { GET as authSession, POST as signOut } from "@/app/api/auth/[...all]/route";
import { POST as withdraw } from "@/app/api/v1/account/consent/route";
import { GET as issueForm } from "@/app/api/v1/account/form/route";
import { POST as signIn } from "@/app/api/v1/account/sign-in/route";
import { POST as signUp } from "@/app/api/v1/account/sign-up/route";
import { POST as switchPersona } from "@/app/api/v1/demo/persona/route";
import { POST as startGuest } from "@/app/api/v1/demo/session/route";
import { GET as readPassport } from "@/app/api/v1/players/[id]/route";
import { POST as apply } from "@/app/api/v1/trials/[id]/apply/route";
import { GET as list, POST as publish } from "@/app/api/v1/trials/route";
import { openDatabase } from "@/db/connection";
import { accounts, academies, auditLogs, guardianConsents, playerProfiles, trialApplications, users, workspaces } from "@/db/schema";
import { resolveMemberSession } from "@/server/auth/member-session";
import { closeDatabase, getDb } from "@/server/data/db";
import { provisionDemo } from "@/server/data/demo";

const origin = "http://127.0.0.1:3225";
const file = `scoutbharat-membership-${randomUUID()}.db`;
const password = "long synthetic test passphrase";
const trialCommand = {
  hub: "imphal", bracket: "U-15", position: "MID", format: "position_clinic",
  startsAt: new Date(Date.now() + 86_400_000).toISOString(),
};

beforeAll(async () => {
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("DATABASE_URL", `file:./${file}`);
  vi.stubEnv("BETTER_AUTH_URL", origin);
  vi.stubEnv("BETTER_AUTH_SECRET", randomBytes(40).toString("hex"));
  const { db, client } = openDatabase();
  try {
    await migrate(db, { migrationsFolder: "drizzle" });
  } finally {
    client.close();
  }
});

afterAll(async () => {
  closeDatabase();
  await rm(file, { force: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "EBUSY") throw error;
  });
  vi.unstubAllEnvs();
});

function request(path: string, headers: Record<string, string> = {}) {
  return new Request(origin + path, { headers });
}

function post(path: string, body: object = {}, headers: Record<string, string> = {}) {
  return new Request(origin + path, { method: "POST", body: JSON.stringify(body), headers: {
    origin, "content-type": "application/json", ...headers,
  } });
}

function sessionCookie(result: Response) {
  const cookie = result.headers.getSetCookie().find((value) => value.startsWith("better-auth.session_token="));
  expect(cookie).toMatch(/HttpOnly/i);
  return cookie!.split(";")[0];
}

async function formHeaders() {
  const response = await issueForm(request("/api/v1/account/form", { "sec-fetch-site": "same-origin" }));
  expect(response.headers.get("set-cookie")).toMatch(/HttpOnly; SameSite=Strict/);
  expect(response.headers.get("cache-control")).toContain("no-store");
  return { cookie: response.headers.getSetCookie()[0].split(";")[0], "x-csrf-token": (await response.json()).data.csrfToken };
}

function guardian(email = `guardian-${randomUUID()}@example.invalid`) {
  return { email, password, role: "player_guardian", displayName: "G.S.", hub: "imphal",
    bracket: "U-15", position: "MID", adult: true, guardianConsent: true };
}

async function register(input: object) {
  return signUp(post("/api/v1/account/sign-up", input, await formHeaders()));
}

async function member(result: Response) {
  const cookie = sessionCookie(result);
  const session = (await resolveMemberSession(new Headers({ cookie })))!;
  expect(session).toBeTruthy();
  return { session, headers: { cookie, "x-csrf-token": session.csrfToken } };
}

function applyRequest(id: string, headers: Record<string, string>, body: object = {}) {
  return apply(post(`/api/v1/trials/${id}/apply`, body, headers), { params: Promise.resolve({ id }) });
}

async function trials(query = "", headers: Record<string, string> = {}) {
  const response = await list(request(`/api/v1/trials${query}`, headers));
  expect(response.status).toBe(200);
  return (await response.json()).data;
}

it("creates a durable scoped credential, sample passport and consent, then signs out and in", async () => {
  const input = guardian("Member@example.invalid");
  const response = await register(input);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ data: { signedIn: true } });
  const { session, headers } = await member(response);
  const db = getDb();
  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, session.workspaceId));
  expect(workspace).toMatchObject({ mode: "restricted", expiresAt: null });
  const [credential] = await db.select().from(accounts).where(eq(accounts.userId, session.userId));
  expect(credential.password).not.toContain(password);
  const [profile] = await db.select().from(playerProfiles).where(eq(playerProfiles.guardianUserId, session.userId));
  expect(profile).toMatchObject({ position: "MID", stateCode: "MN", visibility: "private" });
  const [consent] = await db.select().from(guardianConsents).where(eq(guardianConsents.profileId, profile.id));
  expect(consent).toMatchObject({ revokedAt: null, captureAllowed: false, scoutShareAllowed: false });
  expect(await (await authSession(request("/api/auth/get-session", headers))).json()).toEqual({ data: null });
  expect((await startGuest(post("/api/v1/demo/session", { persona: "scout" }, headers))).status).toBe(409);
  expect((await signOut(post("/api/auth/sign-out", {}, headers))).status).toBe(200);
  expect(await resolveMemberSession(new Headers(headers))).toBeNull();
  const next = await signIn(post("/api/v1/account/sign-in", { email: input.email, password }, await formHeaders()));
  expect(next.status).toBe(200);
  expect((await member(next)).session.userId).toBe(session.userId);
  expect((await signIn(post("/api/v1/account/sign-in", { email: input.email, password: password + "wrong" }, await formHeaders()))).status).toBe(401);
  expect((await register(input)).status).toBe(409);
  expect(await db.select().from(users).where(eq(users.email, input.email.toLowerCase()))).toHaveLength(1);
});

it("rejects unsafe account writes and keeps the hosted surface guest-only", async () => {
  const input = guardian();
  const headers = await formHeaders();
  expect((await signUp(post("/api/v1/account/sign-up", input))).status).toBe(403);
  expect((await signUp(post("/api/v1/account/sign-up", input, { ...headers, origin: "https://not-local.invalid" }))).status).toBe(403);
  expect((await signUp(post("/api/v1/account/sign-up", input, { ...headers, "content-type": "video/mp4" }))).status).toBe(415);
  for (const extra of [{ guardianConsent: false }, { adult: false }, { role: "admin" }, { emailVerified: true }]) {
    expect((await signUp(post("/api/v1/account/sign-up", { ...input, ...extra }, headers))).status).toBe(400);
  }
  vi.stubEnv("VERCEL", "1");
  try {
    expect((await issueForm(request("/api/v1/account/form"))).status).toBe(404);
    expect((await signUp(post("/api/v1/account/sign-up", input, headers))).status).toBe(404);
  } finally {
    vi.stubEnv("VERCEL", "");
  }
});

it("enforces the account-specific sign-in ceiling with a retry time", async () => {
  const headers = await formHeaders();
  const input = { email: "unknown@example.invalid", password };
  for (let i = 0; i < 8; i++) {
    expect((await signIn(post("/api/v1/account/sign-in", input, headers))).status).toBe(401);
  }
  const limited = await signIn(post("/api/v1/account/sign-in", input, headers));
  expect(limited.status).toBe(429);
  expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
});

it("posts only after scope verification and filters public trial metadata without staff details", async () => {
  const signup = await register({ role: "academy_scout", email: "scout@example.invalid", password, adult: true,
    organization: "Sample Academy", displayName: "S.B.", hub: "imphal" });
  expect(signup.status).toBe(201);
  const { session, headers } = await member(signup);
  expect((await publish(post("/api/v1/trials", trialCommand, headers))).status).toBe(403);
  await getDb().update(users).set({ verificationState: "verified", emailVerified: true }).where(eq(users.id, session.userId));
  expect((await publish(post("/api/v1/trials", trialCommand, headers))).status).toBe(403);
  await getDb().update(academies).set({ verificationState: "verified" }).where(eq(academies.workspaceId, session.workspaceId));
  expect((await publish(post("/api/v1/trials", trialCommand, { ...headers, "x-csrf-token": "invalid" }))).status).toBe(403);
  expect((await publish(post("/api/v1/trials", { ...trialCommand, startsAt: "2020-01-01T00:00:00Z" }, headers))).status).toBe(422);
  const published = await publish(post("/api/v1/trials", trialCommand, headers));
  expect(published.status).toBe(201);
  const { id } = (await published.json()).data;
  const matching = await trials("?state=MN&bracket=U-15&position=MID");
  expect(matching.find((value: { id: string }) => value.id === id)).toEqual({
    id, hub: "imphal", bracket: "U-15", position: "MID", startsAt: Date.parse(trialCommand.startsAt), format: "position_clinic", sample: false,
  });
  expect(await trials("?state=GA&bracket=U-15&position=MID")).toHaveLength(0);
  expect((await list(request("/api/v1/trials?state=MN&state=GA"))).status).toBe(400);
  expect((await applyRequest(id, headers)).status).toBe(403);
});

it("applies with server-selected profile and active consent, records one audit event, and blocks replay after revocation", async () => {
  const { headers, session } = await member(await register(guardian()));
  const [trial] = await trials("?state=MN&bracket=U-15&position=MID");
  const [ineligible] = await trials("?state=GA");
  const [profile] = await getDb().select().from(playerProfiles).where(eq(playerProfiles.guardianUserId, session.userId));
  expect((await readPassport(request(`/api/v1/players/${profile.id}`, headers), { params: Promise.resolve({ id: profile.id }) })).status).toBe(401);
  expect((await applyRequest(trial.id, {})).status).toBe(401);
  expect((await applyRequest(trial.id, headers, { profileId: randomUUID() })).status).toBe(400);
  expect((await applyRequest(ineligible.id, headers)).status).toBe(422);
  expect((await publish(post("/api/v1/trials", trialCommand, headers))).status).toBe(403);
  expect((await applyRequest(trial.id, headers)).status).toBe(201);
  expect((await applyRequest(trial.id, headers)).status).toBe(200);
  expect(await getDb().select().from(trialApplications).where(eq(trialApplications.profileId, profile.id))).toHaveLength(1);
  const journal = await getDb().select().from(auditLogs).where(and(eq(auditLogs.actorUserId, session.userId),
    eq(auditLogs.eventCode, "open_trial.applied")));
  expect(journal).toHaveLength(1);
  expect(JSON.stringify(journal)).not.toMatch(/G\.S\.|example\.invalid|consentId|guardianConsent/);
  expect((await withdraw(post("/api/v1/account/consent", { action: "withdraw" }, headers))).status).toBe(200);
  expect((await applyRequest(trial.id, headers)).status).toBe(403);
  expect(await getDb().select().from(trialApplications).where(eq(trialApplications.profileId, profile.id))).toHaveLength(0);
});

it("launches a one-click guest coach and limits its postings and applications to the workspace", async () => {
  const launched = await startGuest(post("/api/v1/demo/session", { persona: "teacher" }));
  expect(launched.status).toBe(201);
  const data = (await launched.json()).data;
  expect(data.persona).toBe("teacher");
  const coach = { cookie: sessionCookie(launched), "x-csrf-token": data.csrfToken };
  const created = await publish(post("/api/v1/trials", trialCommand, coach));
  expect(created.status).toBe(201);
  const { id } = (await created.json()).data;
  expect(await trials("?state=MN", coach)).toEqual(expect.arrayContaining([expect.objectContaining({ id, sample: true })]));
  const other = await provisionDemo(randomUUID());
  const outsider = { cookie: sessionCookie(other.response), "x-csrf-token": other.projection.csrfToken };
  expect(await trials("?state=MN", outsider)).not.toEqual(expect.arrayContaining([expect.objectContaining({ id })]));
  expect(await trials("?state=MN")).not.toEqual(expect.arrayContaining([expect.objectContaining({ id })]));
  expect((await applyRequest(id, outsider)).status).toBe(404);
  const switched = await switchPersona(post("/api/v1/demo/persona", { persona: "guardian" }, coach));
  expect(switched.status).toBe(200);
  const guardianHeaders = { cookie: sessionCookie(switched), "x-csrf-token": (await switched.json()).data.csrfToken };
  expect((await applyRequest(id, guardianHeaders)).status).toBe(201);
});
