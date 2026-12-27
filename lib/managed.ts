import type { createNeonAuth } from "@neon/auth/next/server";

export function configured() {
  return !!(
    process.env.DATABASE_URL?.trim() &&
    process.env.BETTER_AUTH_URL?.trim() &&
    process.env.NEON_AUTH_BASE_URL?.trim() &&
    (process.env.NEON_AUTH_COOKIE_SECRET?.trim().length ?? 0) >= 32
  );
}
let auth: ReturnType<typeof createNeonAuth> | undefined;
export async function managed() {
  if (!configured()) throw Error("Sign-in is unavailable.");
  const { createNeonAuth } = await import("@neon/auth/next/server");
  return (auth ??= createNeonAuth(authOptions()));
}
export function authOptions() {
  return {
    baseUrl: process.env.NEON_AUTH_BASE_URL!,
    cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
  };
}

export function managedCookie(headers: Headers) {
  return /(?:^|;\s*)(?:__Secure-)?neon-auth\.session_token=/.test(
    headers.get("cookie") ?? "",
  );
}
