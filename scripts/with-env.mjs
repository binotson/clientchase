#!/usr/bin/env node
// Usage: node scripts/with-env.mjs <env-file> <command> [...args]
// Loads KEY=VALUE pairs from <env-file> into the environment (without overriding
// variables that are already set) and runs the command. Used for the e2e build.
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";

const [, , envFile, ...cmd] = process.argv;
if (!envFile || cmd.length === 0) {
  console.error("Usage: node scripts/with-env.mjs <env-file> <command> [...args]");
  process.exit(1);
}

for (const raw of readFileSync(envFile, "utf8").split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) continue;
  const eq = line.indexOf("=");
  if (eq === -1) continue;
  const key = line.slice(0, eq).trim();
  let value = line.slice(eq + 1).trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
  if (process.env[key] === undefined) process.env[key] = value;
}

// The e2e test database is supplied separately so it can never default to the main database.
if (process.env.E2E_DATABASE_URL) process.env.DATABASE_URL = process.env.E2E_DATABASE_URL;

const child = spawn(cmd.join(" "), { stdio: "inherit", shell: true, env: process.env });
child.on("exit", (code) => process.exit(code ?? 1));
