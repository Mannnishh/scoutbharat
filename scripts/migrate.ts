import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { migrate } from "drizzle-orm/libsql/migrator";
import { databaseUrl, openDatabase } from "../src/db/connection";

async function main() {
  for (const file of [".env.local", ".env"]) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
  if (databaseUrl().startsWith("file:") && !process.env.BETTER_AUTH_SECRET) {
    try {
      writeFileSync(".env.scoutbharat-local", randomBytes(48).toString("hex"), { flag: "wx", mode: 0o600 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
  const { client, db } = openDatabase();
  try {
    await migrate(db, { migrationsFolder: "drizzle" });
  } finally {
    client.close();
  }
}

main().catch(() => {
  console.error("Could not migrate the ScoutBharat database. Check its configuration and connectivity.");
  process.exitCode = 1;
});
