import { readFile } from "node:fs/promises";
import pg from "pg";
import { getMigrations } from "better-auth/db/migration";
const conn = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!conn) throw Error("Set DATABASE_URL before setup.");
const url = new URL(conn);
if (url.searchParams.get("sslmode") === "require")
  url.searchParams.set("sslmode", "verify-full");
const database = new pg.Pool({ connectionString: url.href });
try {
  const migrations = await getMigrations({ database });
  await migrations.runMigrations();
  await database.query(`CREATE TABLE IF NOT EXISTS margin_study (
 owner text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
 revision integer NOT NULL CHECK (revision > 0),
 content jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
 )`);
  await database.query(
    await readFile(new URL("./notebook.sql", import.meta.url), "utf8"),
  );
  console.log("Margin study and Better Auth tables ready.");
} catch (e) {
  console.error("Schema setup failed", e.code ?? e.name);
  process.exitCode = 1;
} finally {
  await database.end();
}
