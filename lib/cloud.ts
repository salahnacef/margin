import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { fresh, inspect, type Study } from "./study";
import { applyChange, type Write } from "./snapshot";
import { correct, lookup } from "./study";
type DB = NodePgDatabase;
export async function readCloud(db: DB, owner: string) {
  // One statement gives a consistent snapshot during concurrent saves.
  const {
    rows: [row],
  } = await db.execute(sql`
 SELECT n.revision,n.state,
 (SELECT jsonb_agg(value ORDER BY position) FROM margin_entries WHERE owner=n.owner AND kind='lesson') packs,
 (SELECT jsonb_agg(value - 'graded' ORDER BY position) FROM margin_entries WHERE owner=n.owner AND kind='attempt') history
 FROM margin_notebooks n WHERE n.owner=${owner}`);
  if (row)
    return {
      revision: Number(row.revision),
      study: inspect({
        ...(row.state as object),
        packs: row.packs ?? [],
        history: row.history ?? [],
      }),
      legacy: false,
    };
  const {
    rows: [old],
  } = await db.execute(
    sql`SELECT revision,content FROM margin_study WHERE owner=${owner}`,
  );
  return {
    revision: Number(old?.revision ?? 0),
    study: old ? inspect(old.content) : fresh(),
    legacy: true,
  };
}
export class InvalidChange extends Error {}
export async function writeCloud(db: DB, owner: string, d: Write) {
  return db.transaction(async (tx) => {
    const base = await readCloud(tx, owner);
    if (d.revision !== base.revision) return;
    let next: Study;
    try {
      next = applyChange(base, d);
    } catch {
      throw new InvalidChange();
    }
    const { packs, history, ...state } = next;
    const revision = base.revision + 1;
    const result = base.legacy
      ? await tx.execute(
          sql`INSERT INTO margin_notebooks(owner,revision,state) VALUES (${owner},${revision},${JSON.stringify(state)}::jsonb) ON CONFLICT DO NOTHING RETURNING revision`,
        )
      : await tx.execute(
          sql`UPDATE margin_notebooks SET revision=${revision},state=${JSON.stringify(state)}::jsonb WHERE owner=${owner} AND revision=${d.revision} RETURNING revision`,
        );
    if (!result.rowCount) return;
    async function save(kind: string, values: unknown[], from = 0) {
      if (!from && !base.legacy)
        await tx.execute(
          sql`DELETE FROM margin_entries WHERE owner=${owner} AND kind=${kind}`,
        );
      for (let i = from; i < values.length; i += 100) {
        await tx.execute(sql`INSERT INTO margin_entries(owner,kind,position,value)
    SELECT ${owner},${kind},${i}::int+ord-1,value FROM jsonb_array_elements(${JSON.stringify(values.slice(i, i + 100))}::jsonb) WITH ORDINALITY t(value,ord)`);
      }
    }
    if (base.legacy || "file" in d || d.packs) await save("lesson", packs);
    // Recompute grades from the stored keys. Clients never supply scores.
    const from = base.legacy || "file" in d ? 0 : d.from;
    const attempts: unknown[] = history.slice();
    for (let i = from; i < history.length; i++) {
      const a = history[i];
      attempts[i] = {
        ...a,
        graded: correct(lookup(packs, a.item).question, a.selected),
      };
    }
    await save("attempt", attempts, from);
    return revision;
  });
}
export async function stage(
  db: DB,
  owner: string,
  batch: string,
  part: number,
  body: string,
) {
  await db.execute(
    sql`DELETE FROM margin_uploads WHERE owner=${owner} AND created_at<now()-interval '1 day'`,
  );
  await db.execute(
    sql`INSERT INTO margin_uploads(owner,batch,part,body) VALUES(${owner},${batch},${part},${body}) ON CONFLICT DO NOTHING`,
  );
}
export async function finishUpload(
  db: DB,
  owner: string,
  batch: string,
  parts: number,
) {
  const { rows } = await db.execute(
    sql`SELECT part,body FROM margin_uploads WHERE owner=${owner} AND batch=${batch} ORDER BY part`,
  );
  if (rows.length !== parts || rows.some((r, i) => r.part !== i))
    throw new InvalidChange();
  return rows.map((r) => r.body).join("");
}
export async function clearUpload(db: DB, owner: string, batch: string) {
  await db.execute(
    sql`DELETE FROM margin_uploads WHERE owner=${owner} AND batch=${batch}`,
  );
}
