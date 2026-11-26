#!/usr/bin/env node
// Deletes ONLY the throwaway end-to-end test database (prisma/e2e.db) so each e2e run starts clean.
// Refuses to touch any other database file.
import { rmSync } from "node:fs";
import path from "node:path";

const url = process.env.DATABASE_URL ?? "";
if (url !== "file:./e2e.db") {
  console.error(`Refusing to reset: DATABASE_URL must be "file:./e2e.db" (got "${url}").`);
  process.exit(1);
}
for (const f of ["e2e.db", "e2e.db-journal"]) rmSync(path.resolve("prisma", f), { force: true });
console.log("Removed prisma/e2e.db");
