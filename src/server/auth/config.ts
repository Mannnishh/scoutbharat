import "server-only";
import { readFileSync } from "node:fs";
import { databaseUrl } from "@/db/connection";

export function authOrigin() {
  const configured = process.env.BETTER_AUTH_URL;
  if (!configured && process.env.VERCEL === "1") {
    throw new Error("Set BETTER_AUTH_URL to the hosted demo's HTTPS origin.");
  }
  const origin = new URL(configured || "http://localhost:3000");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  if (origin.protocol !== "https:" && !(local && origin.protocol === "http:" && process.env.VERCEL !== "1")) {
    throw new Error("ScoutBharat requires an HTTPS origin outside local development.");
  }
  return origin.origin;
}

export function authSecret() {
  const remote = !databaseUrl().startsWith("file:") || process.env.VERCEL === "1";
  const secret = process.env.BETTER_AUTH_SECRET || (remote ? "" : readFileSync(".env.scoutbharat-local", "utf8").trim());
  if (secret.length < 32) throw new Error("Configure a unique Better Auth secret of at least 32 characters.");
  return secret;
}
