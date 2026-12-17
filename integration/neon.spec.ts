import { test, expect } from "vitest";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { loadStudy, saveStudy } from "../lib/server";
import { fresh, practice, start, submit } from "../lib/study";
import { parsePack } from "../lib/pack";
import rag from "../samples/rag.json";

test("Neon saves a session, isolates users and rejects stale revisions", async () => {
  const url = new URL(process.env.DATABASE_URL_UNPOOLED!);
  url.searchParams.set("sslmode", "verify-full");
  const client = new Client({ connectionString: url.href });
  await client.connect();
  try {
    await client.query("BEGIN");
    // The unqualified name used by Drizzle only resolves to a temporary copy.
    await client.query("SET LOCAL search_path TO pg_temp");
    await client.query(
      "CREATE TEMP TABLE margin_study (LIKE public.margin_study INCLUDING ALL) ON COMMIT DROP",
    );
    const db = drizzle(client);
    const s = fresh([parsePack(rag)]);
    const next = submit(
      {
        ...s,
        run: {
          ...start("practice", practice(s, s.topics)),
          phase: "choose",
          missed: ["b"],
        },
      },
      [0],
      true,
    );
    expect(await saveStudy("test", 0, next, db)).toBe(1);
    expect(await loadStudy("test", db)).toEqual({ revision: 1, study: next });
    expect((await loadStudy("other", db)).revision).toBe(0);
    expect(await saveStudy("test", 0, s, db)).toBeUndefined();
    expect(await saveStudy("test", 1, s, db)).toBe(2);
    expect(await saveStudy("test", 1, next, db)).toBeUndefined();
    expect((await loadStudy("test", db)).study).toEqual(s);
  } finally {
    await client.query("ROLLBACK");
    await client.end();
  }
}, 30000);
