import { getProfile, chooseName, finishSetup } from "../lib/profile";
import { readFile } from "node:fs/promises";
import {
  readCloud,
  writeCloud,
  stage,
  finishUpload,
  clearUpload,
} from "../lib/cloud";
import { delta } from "../lib/snapshot";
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
    await expect(
      drizzle(client).transaction(async (db) => {
        // The unqualified name used by Drizzle only resolves to a temporary copy.
        await client.query("SET LOCAL search_path TO pg_temp");
        await client.query(
          "CREATE TEMP TABLE margin_study (LIKE public.margin_study INCLUDING ALL) ON COMMIT DROP",
        );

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
        expect(await loadStudy("test", db)).toEqual({
          revision: 1,
          study: next,
        });
        expect((await loadStudy("other", db)).revision).toBe(0);
        expect(await saveStudy("test", 0, s, db)).toBeUndefined();
        expect(await saveStudy("test", 1, s, db)).toBe(2);
        expect(await saveStudy("test", 1, next, db)).toBeUndefined();
        expect((await loadStudy("test", db)).study).toEqual(s);
        const ddl = await readFile("scripts/notebook.sql", "utf8");
        await client.query(
          ddl
            .replaceAll("CREATE TABLE", "CREATE TEMP TABLE")
            .replaceAll('REFERENCES "user"(id) ON DELETE CASCADE', ""),
        );
        expect(await getProfile(db, "blank")).toBeNull();
        expect(await chooseName(db, "blank", "  صلاح ")).toEqual({
          name: "صلاح",
          ready: false,
        });
        expect(await chooseName(db, "blank", "Other")).toEqual({
          name: "صلاح",
          ready: false,
        });
        await expect(finishSetup(db, "blank", { bad: true })).rejects.toThrow();
        expect((await getProfile(db, "blank"))?.ready).toBe(false);
        expect(await finishSetup(db, "blank", next)).toBe(true);
        expect(await finishSetup(db, "blank", next)).toBe(false);
        expect((await getProfile(db, "blank"))?.ready).toBe(true);
        expect((await readCloud(db, "blank")).study).toEqual({
          ...next,
          run: null,
        });
        expect((await chooseName(db, "test", "Owner"))?.ready).toBe(true);
        expect(await finishSetup(db, "test", next)).toBe(false);
        await chooseName(db, "phone", "Two");
        expect(await saveStudy("phone", 0, s, db)).toBe(1);
        expect(await finishSetup(db, "phone", next)).toBe(false);
        expect((await readCloud(db, "phone")).study).toEqual(s);
        expect(await finishSetup(db, "phone")).toBe(true);
        const base = await readCloud(db, "test");
        expect(base.legacy).toBe(true);
        const edit = delta(base, { ...next, packs: base.study.packs });
        expect(await writeCloud(db, "test", edit)).toBe(3);
        expect(await writeCloud(db, "test", edit)).toBeUndefined();
        const migrated = await readCloud(db, "test");
        expect(migrated.study).toEqual(next);
        expect((await readCloud(db, "other")).revision).toBe(0);
        expect((await loadStudy("test", db)).study).toEqual(s);
        const large = {
          ...next,
          packs: Array.from({ length: 1700 }, (_, i) => ({
            ...s.packs[0],
            id: i ? "copy-" + i : "rag",
          })),
        };
        const payload = JSON.stringify(delta(migrated, large));
        expect(payload.length).toBeGreaterThan(4000000);
        const batch = crypto.randomUUID();
        await stage(db, "test", batch, 0, payload.slice(0, 2000000));
        await expect(finishUpload(db, "test", batch, 2)).rejects.toThrow();
        expect((await readCloud(db, "test")).revision).toBe(3);
        await stage(db, "test", batch, 1, payload.slice(2000000));
        const data = await finishUpload(db, "test", batch, 2);
        expect(await writeCloud(db, "test", JSON.parse(data))).toBe(4);
        await clearUpload(db, "test", batch);
        expect((await readCloud(db, "test")).study.packs).toHaveLength(1700);
        throw Error("rollback-test-only");
      }),
    ).rejects.toThrow("rollback-test-only");
  } finally {
    await client.end();
  }
}, 120000);
