/**
 * Logical backup of the PostgreSQL database with `pg_dump` (custom format, restorable with pg_restore).
 * Requires the PostgreSQL client tools (pg_dump) on PATH, ideally the same major version as the server.
 *
 *   npm run db:backup                    -> ./backups/clientchase-<timestamp>.dump
 *   BACKUP_DIR=D:\backups npm run db:backup
 *   BACKUP_KEEP=14 npm run db:backup     -> also deletes all but the newest 14 backups
 *
 * Restore:  pg_restore --clean --no-owner -d "<connection string>" backups/clientchase-<timestamp>.dump
 * Neon also keeps point-in-time history you can restore from in the Neon console.
 * The connection string is read from DATABASE_URL and never printed.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";

function databaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  // Minimal .env reader so the script works without extra dependencies.
  try {
    const line = readFileSync(".env", "utf8")
      .split(/\r?\n/)
      .find((l) => l.trim().startsWith("DATABASE_URL="));
    if (line) return line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
  } catch {
    // fall through
  }
  throw new Error("DATABASE_URL is not set.");
}

function main() {
  const url = databaseUrl();
  const dir = path.resolve(process.env.BACKUP_DIR ?? "backups");
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const target = path.join(dir, `clientchase-${stamp}.dump`);

  // The URL is passed through the environment (PGDATABASE accepts a connection string),
  // so it doesn't appear in the process list.
  const result = spawnSync("pg_dump", ["--format=custom", "--no-owner", "--file", target], {
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, PGDATABASE: url },
    shell: false,
  });
  if (result.error) throw new Error(`Could not run pg_dump (${result.error.message}). Install the PostgreSQL client tools.`);
  if (result.status !== 0) throw new Error(`pg_dump exited with code ${result.status}.`);
  console.log(`Backup written: ${target} (${(statSync(target).size / 1024).toFixed(1)} KB)`);

  const keep = Number(process.env.BACKUP_KEEP ?? 0);
  if (keep > 0) {
    const files = readdirSync(dir)
      .filter((f) => /^clientchase-.*\.dump$/.test(f))
      .sort()
      .reverse();
    for (const old of files.slice(keep)) {
      unlinkSync(path.join(dir, old));
      console.log(`Removed old backup ${old}`);
    }
  }
}

try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
