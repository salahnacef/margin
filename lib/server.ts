import { managedOwner } from "./owner";
import { emailEnabled, managed, managedCookie } from "./managed";
import { Pool } from "pg";
import { betterAuth } from "better-auth";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { and, eq } from "drizzle-orm";
import { fresh, inspect, type Study } from "./study";

const table = pgTable("margin_study", {
  owner: text("owner").primaryKey(),
  revision: integer("revision").notNull(),
  content: jsonb("content").$type<Study>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});
export function configured() {
  return googleEnabled() || emailEnabled();
}
export function googleEnabled() {
  return [
    "BETTER_AUTH_SECRET",
    "BETTER_AUTH_URL",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "DATABASE_URL",
  ].every((k) => !!process.env[k]?.trim());
}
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
  const auth = googleEnabled()
    ? betterAuth({
        database: pool,
        baseURL: process.env.BETTER_AUTH_URL!,
        secret: process.env.BETTER_AUTH_SECRET!,
        socialProviders: {
          google: {
            prompt: "select_account",
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          },
        },
        databaseHooks: {
          user: {
            create: {
              before: async (user) => (verified(user) ? { data: user } : false),
            },
          },
        },
        account: { accountLinking: { enabled: false } },
        disabledPaths: [
          "/update-user",
          "/change-email",
          "/delete-user",
          "/link-social",
          "/unlink-account",
        ],
        session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
      })
    : null;
  return { auth, db: drizzle(pool) };
}
let current: ReturnType<typeof services> | undefined;
export function server() {
  if (!configured()) throw Error("Missing server configuration");
  return (current ??= services());
}
export async function signedInUser(headers: Headers) {
  if (emailEnabled() && managedCookie(headers)) {
    const { data, error } = await (await managed()).getSession();
    if (error && error.status !== 401)
      throw Error("Could not check the email session.");
    const user = data?.user;
    return user ? { ...user, id: managedOwner(user.id) } : null;
  }
  if (!googleEnabled()) return null;
  const session = await server().auth!.api.getSession({ headers });
  return session &&
    verified(session.user) &&
    !session.user.id.startsWith("neon:")
    ? session.user
    : null;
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
