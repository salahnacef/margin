import { managedOwner } from "./owner";
import { configured, managed, managedCookie } from "./managed";
export { configured } from "./managed";
import { Pool } from "pg";

import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { and, eq, sql } from "drizzle-orm";
import { fresh, inspect, type Study } from "./study";

const table = pgTable("margin_study", {
  owner: text("owner").primaryKey(),
  revision: integer("revision").notNull(),
  content: jsonb("content").$type<Study>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});
export function verified(user: { email: string; emailVerified: boolean }) {
  return user.emailVerified && !!user.email.trim();
}
function services() {
  const url = new URL(process.env.DATABASE_URL!);
  if (url.searchParams.get("sslmode") === "require")
    url.searchParams.set("sslmode", "verify-full");
  const pool = new Pool({
    connectionString: url.href,
    max: 3,
    connectionTimeoutMillis: 10000,
  });
  return { db: drizzle(pool) };
}
let current: ReturnType<typeof services> | undefined;
export function server() {
  if (!configured()) throw Error("Missing server configuration");
  return (current ??= services());
}
export async function signedInUser(headers: Headers) {
  if (!configured() || !managedCookie(headers)) return null;
  const { data, error } = await (await managed()).getSession();
  if (error && error.status !== 401)
    throw Error("Could not check the Google session.");
  const user = data?.user;
  if (!user || user.banned || !verified(user)) return null;
  // A verified email alone cannot establish that this is a Google account.
  const google = await server().db.execute(sql`SELECT 1 FROM neon_auth.account
    WHERE "userId"=${user.id}::uuid AND "providerId"='google' LIMIT 1`);
  if (!google.rowCount) return null;
  return { email: user.email, id: managedOwner(user.id) };
}
export async function identity(headers: Headers) {
  return (await signedInUser(headers))?.id ?? null;
}
export async function loadStudy(
  owner: string,
  db: NodePgDatabase = server().db,
) {
  const [row] = await db.select().from(table).where(eq(table.owner, owner));
  return {
    revision: row?.revision ?? 0,
    study: row ? inspect(row.content) : fresh(),
  };
}
export async function saveStudy(
  owner: string,
  revision: number,
  content: Study,
  db: NodePgDatabase = server().db,
) {
  const next = revision + 1;
  const fields = { revision: next, content, updatedAt: new Date() };
  const rows =
    revision === 0
      ? await db
          .insert(table)
          .values({ ...fields, owner })
          .onConflictDoNothing()
          .returning({ revision: table.revision })
      : await db
          .update(table)
          .set(fields)
          .where(and(eq(table.owner, owner), eq(table.revision, revision)))
          .returning({ revision: table.revision });
  return rows[0]?.revision;
}
