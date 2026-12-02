import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

export function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (process.env.VERCEL === "1" && !url?.startsWith("libsql://")) {
    throw new Error("Set a remote LibSQL URL for the hosted demo.");
  }
  return url || "file:./scoutbharat.db";
}

export function openDatabase() {
  const url = databaseUrl();
  const authToken = process.env.DATABASE_AUTH_TOKEN;
  if (url.startsWith("libsql://") && !authToken) {
    throw new Error("Set the remote database auth token.");
  }
  const client = createClient({ url, authToken });
  return { client, db: drizzle(client, { schema }) };
}
