import pg from "pg";
import { readFile } from "node:fs/promises";
const url = new URL(process.env.DATABASE_URL_UNPOOLED);
url.searchParams.set("sslmode", "verify-full");
const client = new pg.Client({ connectionString: url.href });
try {
  await client.connect();
  await client.query(
    await readFile(new URL("./notebook.sql", import.meta.url), "utf8"),
  );
  console.log(
    "Created or verified the Margin storage tables. Legacy notebooks unchanged.",
  );
} catch (e) {
  console.error("Migration failed", e.code ?? e.name);
  process.exitCode = 1;
} finally {
  await client.end();
}
