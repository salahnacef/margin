import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { readCloud, writeCloud, InvalidChange } from "./cloud";
import { displayName, hasMaterial, readBackup } from "./recovery";
import { delta } from "./snapshot";

export async function getProfile(db: NodePgDatabase, id: string) {
  const {
    rows: [row],
  } = await db.execute<{ name: string; ready: boolean }>(
    sql`SELECT display_name AS name,ready FROM margin_profiles WHERE owner=${id}`,
  );
  return row ?? null;
}
export async function chooseName(
  db: NodePgDatabase,
  id: string,
  input: unknown,
) {
  const name = displayName.parse(input);
  return db.transaction(async (tx) => {
    const ready = hasMaterial((await readCloud(tx, id)).study);
    await tx.execute(sql`INSERT INTO margin_profiles(owner,display_name,ready)
 VALUES (${id},${name},${ready}) ON CONFLICT (owner) DO NOTHING`);
    return getProfile(tx, id);
  });
}

// Lock the setup decision, including "start fresh", across devices. The notebook
// revision check also guards against an independent save during a transfer.
export async function finishSetup(
  db: NodePgDatabase,
  id: string,
  backup?: unknown,
) {
  let study: ReturnType<typeof readBackup> | undefined;
  if (backup !== undefined) {
    try {
      study = readBackup(backup);
    } catch {
      throw new InvalidChange();
    }
  }
  return db.transaction(async (tx) => {
    const {
      rows: [profile],
    } = await tx.execute(
      sql`SELECT ready FROM margin_profiles WHERE owner=${id} FOR UPDATE`,
    );
    if (!profile || profile.ready) return false;
    if (study) {
      const base = await readCloud(tx, id);
      if (
        hasMaterial(base.study) ||
        !(await writeCloud(tx, id, delta(base, study)))
      )
        return false;
    }
    await tx.execute(
      sql`UPDATE margin_profiles SET ready=true WHERE owner=${id}`,
    );
    return true;
  });
}
