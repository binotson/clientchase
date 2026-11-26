#!/usr/bin/env node
// Safety check before the end-to-end build: the tests create users and records, so they must run
// against a SEPARATE PostgreSQL database (e.g. a Neon branch), never the one in .env.
// Provide it as E2E_DATABASE_URL; scripts/with-env.mjs maps it to DATABASE_URL.
// Connection strings are never printed.
import { readFileSync } from "node:fs";

const e2eUrl = process.env.DATABASE_URL ?? "";
if (!process.env.E2E_DATABASE_URL || !/^postgres(ql)?:\/\//.test(e2eUrl)) {
  console.error("E2E_DATABASE_URL is not set. Point it at a separate test database (e.g. a Neon branch).");
  process.exit(1);
}

let mainUrl = "";
try {
  const line = readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .find((l) => l.trim().startsWith("DATABASE_URL="));
  mainUrl = (line ?? "").slice(line?.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
} catch {
  // no .env file – nothing to compare against
}

if (mainUrl && mainUrl === e2eUrl) {
  console.error("Refusing to run: E2E_DATABASE_URL is the same database as DATABASE_URL in .env.");
  process.exit(1);
}
console.log("E2E database check passed (separate test database).");
