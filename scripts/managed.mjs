import pg from "pg";
import { readFile } from "node:fs/promises";
const url = new URL(process.env.DATABASE_URL_UNPOOLED);
url.searchParams.set("sslmode", "verify-full");
const client = new pg.Client({ connectionString: url.href });
const check = process.argv.includes("--check");
try {
  await client.connect();
  const sql = await readFile(new URL("./managed.sql", import.meta.url), "utf8");
  await client.query("BEGIN");
  await client.query("SET LOCAL lock_timeout='5s'");
  await client.query(sql);
  if (check) await client.query(sql);
  const {
    rows: [result],
  } = await client.query(`SELECT count(*)::int AS linked FROM pg_constraint
  WHERE confrelid='public.margin_owners'::regclass AND contype='f'
  AND conrelid IN ('public.margin_profiles'::regclass,'public.margin_uploads'::regclass,'public.margin_notebooks'::regclass)`);
  if (result.linked !== 3) throw Error();
  await client.query(check ? "ROLLBACK" : "COMMIT");
  console.log(
    check
      ? "Ownership migration verified twice and rolled back."
      : "Account ownership mapping enabled.",
  );
} catch (e) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("Could not verify ownership mapping", e.code ?? e.name);
  process.exitCode = 1;
} finally {
  await client.end();
}
