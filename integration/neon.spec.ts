import aws from "../certifications/AWS-AI-Practitioner.json";
import { mergeBank, exportBank } from "../lib/certification";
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
import { test, expect, vi } from "vitest";
import { Client } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as services from "../lib/server";
import * as account from "../app/api/account/route";
import * as workspace from "../app/api/study/route";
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
            .replaceAll("REFERENCES margin_owners(id) ON DELETE CASCADE", ""),
        );
        const lesson = parsePack(rag);
        for (const card of lesson.cards)
          for (const q of card.questions)
            q.options.forEach((o, i) => (o.conceptId = card.id + "-" + i));
        const file = { action: "lesson" as const, data: lesson };
        expect(await writeCloud(db, "import", { revision: 0, file })).toBe(1);
        const invalid = { ...file, data: { ...lesson, id: "repeat" } };
        await expect(
          writeCloud(db, "import", { revision: 1, file: invalid }),
        ).rejects.toThrow();
        expect(await readCloud(db, "import")).toMatchObject({
          revision: 1,
          study: { packs: [lesson] },
        });
        const initial = await readCloud(db, "skip");
        const skipped = submit(
          { ...s, run: start("quiz", practice(s, s.topics)) },
          "skip",
        );
        expect(await writeCloud(db, "skip", delta(initial, skipped))).toBe(1);
        expect((await readCloud(db, "skip")).study).toEqual(skipped);
        const stored = await client.query(
          "SELECT value FROM margin_entries WHERE owner='skip' AND kind='attempt'",
        );
        expect(stored.rows[0].value).toMatchObject({
          skipped: true,
          graded: false,
          selected: [],
        });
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
        // Exercise the HTTP handlers against isolated tables. Substitute only
        // session resolution and the pool, leaving profile and study SQL intact.
        const origin = "http://localhost:3000";
        vi.stubEnv("BETTER_AUTH_URL", origin);
        vi.spyOn(services, "server").mockReturnValue({
          db,
        } as unknown as ReturnType<typeof services.server>);
        let signedIn = "a";
        vi.spyOn(services, "signedInUser").mockImplementation(async () => ({
          id: signedIn,
          email: signedIn + "@example.org",
          emailVerified: true,
          name: "Test",
          image: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        }));
        vi.spyOn(services, "identity").mockImplementation(async () => signedIn);
        function request(
          path: string,
          method: string,
          body?: unknown,
          marker = signedIn,
        ) {
          return new Request(origin + path, {
            method,
            headers: {
              "x-margin-account": marker,
              origin,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(body),
          });
        }
        const setup = (body: unknown, marker = signedIn) =>
          workspace.PUT(request("/api/study?setup=1", "PUT", body, marker));
        const get = (marker = signedIn) =>
          workspace.GET(request("/api/study", "GET", undefined, marker));
        const profile = (body: unknown, marker = signedIn) =>
          account.POST(request("/api/account", "POST", body, marker));
        expect((await profile({ name: " " })).status).toBe(400);
        expect((await profile({ name: "A" })).status).toBe(200);
        expect((await get()).status).toBe(403);
        expect((await setup({ backup: { format: "invalid" } })).status).toBe(
          400,
        );
        const transfer = crypto.randomUUID();
        const body = JSON.stringify({ backup: large });
        expect(body.length).toBeGreaterThan(4000000);
        const part = (n: number) => ({
          batch: transfer,
          part: n,
          body: body.slice(n * 2000000, (n + 1) * 2000000),
        });
        const finish = {
          batch: transfer,
          parts: Math.ceil(body.length / 2000000),
        };
        expect((await setup(part(0))).status).toBe(200);
        expect((await setup(finish)).status).toBe(400);
        signedIn = "b";
        expect((await profile({ skip: true }, "a")).status).toBe(403);
        expect((await profile({ name: "B" })).status).toBe(200);
        expect((await setup(part(1), "a")).status).toBe(403);
        expect((await setup(finish)).status).toBe(400);
        expect((await profile({ skip: true })).status).toBe(200);
        expect((await get("a")).status).toBe(403);
        expect((await (await get()).json()).study.packs).toHaveLength(0);
        const put = async (value: unknown) =>
          (await workspace.PUT(request("/api/study", "PUT", value))).status;
        const legacyBank = mergeBank([], { ...aws, edition: "1" }).packs;
        for (const p of legacyBank)
          for (const c of p.cards)
            for (const q of c.questions)
              for (const o of q.options) delete o.conceptId;
        const prior = fresh([...legacyBank, parsePack(rag)]);
        const source = submit(
          { ...prior, run: start("quiz", practice(prior, ["AWS"])) },
          "skip",
        );
        expect(await put(delta({ revision: 0, study: fresh() }, source))).toBe(
          400,
        );
        expect(
          await put({ revision: 0, file: { action: "restore", data: source } }),
        ).toBe(200);
        const replacement = {
          revision: 1,
          file: { action: "replace-aws", data: aws },
        };
        expect(
          await put({
            ...replacement,
            file: { ...replacement.file, action: "add" },
          }),
        ).toBe(400);
        expect((await (await get()).json()).study.run).toEqual(source.run);
        expect(await put(replacement)).toBe(200);
        expect(await put(replacement)).toBe(409);
        const updated = await (await get()).json();
        expect(updated).toMatchObject({
          revision: 2,
          study: { history: [], run: null },
        });
        expect(updated.study.packs).toContainEqual(parsePack(rag));
        expect(exportBank(updated.study.packs, aws.id)).toEqual(aws);
        signedIn = "a";
        for (let i = 1; i < finish.parts; i++)
          expect((await setup(part(i))).status).toBe(200);
        expect((await setup(finish)).status).toBe(200);
        expect((await setup(finish)).status).toBe(409);
        const recovered = await (await get()).json();
        expect(recovered.study.packs).toHaveLength(1700);
        expect(recovered.study.history).toEqual(next.history);
        expect(recovered.study.run).toBeNull();
        expect((await getProfile(db, "a"))?.name).toBe("A");
        expect((await get("b")).status).toBe(403);
        throw Error("rollback-test-only");
      }),
    ).rejects.toThrow("rollback-test-only");
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await client.end();
  }
}, 120000);
