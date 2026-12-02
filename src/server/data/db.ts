import "server-only";
import { openDatabase } from "@/db/connection";

let connection: ReturnType<typeof openDatabase> | undefined;

export function getDb() {
  connection ??= openDatabase();
  return connection.db;
}

export function closeDatabase() {
  connection?.client.close();
  connection = undefined;
}
