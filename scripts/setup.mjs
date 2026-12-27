import { readFile } from "node:fs/promises";
import pg from "pg";
const conn = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!conn) throw Error("Set DATABASE_URL before setup.");
const url = new URL(conn);
if (url.searchParams.get("sslmode") === "require")
  url.searchParams.set("sslmode", "verify-full");
const database = new pg.Client({ connectionString: url.href });
try {
  await database.connect();
  await database.query("BEGIN");
  // Neon owns the authentication schema. Margin stores only the immutable user reference.
  await database.query(`CREATE TABLE IF NOT EXISTS margin_owners (
    id text PRIMARY KEY,
    neon_id uuid UNIQUE NOT NULL REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
    CHECK (id = 'neon:' || neon_id::text)
  )`);
  await database.query(`CREATE TABLE IF NOT EXISTS margin_study (
 owner text PRIMARY KEY REFERENCES margin_owners(id) ON DELETE CASCADE,
 revision integer NOT NULL CHECK (revision > 0),
 content jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
 )`);
  await database.query(
    await readFile(new URL("./notebook.sql", import.meta.url), "utf8"),
  );
  await database.query(`
    CREATE OR REPLACE FUNCTION public.margin_register_owner() RETURNS trigger
    LANGUAGE plpgsql SET search_path = pg_catalog AS $register$
    BEGIN
      IF NEW.owner NOT LIKE 'neon:%' THEN RAISE EXCEPTION 'Invalid owner'; END IF;
      INSERT INTO public.margin_owners(id,neon_id) VALUES (NEW.owner, substr(NEW.owner,6)::uuid)
        ON CONFLICT (id) DO NOTHING;
      RETURN NEW;
    END $register$;
    CREATE OR REPLACE TRIGGER margin_register_owner BEFORE INSERT ON public.margin_profiles
      FOR EACH ROW EXECUTE FUNCTION public.margin_register_owner();
  `);
  const check = process.argv.includes("--check");
  await database.query(check ? "ROLLBACK" : "COMMIT");
  console.log(
    check ? "Schema verified and rolled back." : "Margin study tables ready.",
  );
} catch (e) {
  await database.query("ROLLBACK").catch(() => {});
  console.error("Schema setup failed", e.code ?? e.name);
  process.exitCode = 1;
} finally {
  await database.end();
}
