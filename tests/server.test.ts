import { test, expect, vi } from "vitest";
import { verified, configured } from "../lib/server";
import { GET, PUT } from "../app/api/study/route";
test("different verified Google users can join and anonymous clients cannot open a notebook", async () => {
  for (const email of ["a@example.com", "b@example.com"])
    expect(verified({ email, emailVerified: true })).toBe(true);
  expect(verified({ email: "no@example.com", emailVerified: false })).toBe(
    false,
  );
  vi.stubEnv("NEON_AUTH_BASE_URL", "");
  try {
    const req = new Request("http://localhost/api/study");
    expect((await GET(req)).status).toBe(401);
    expect((await PUT(req)).status).toBe(401);
    for (const key of ["NEON_AUTH_BASE_URL", "BETTER_AUTH_URL", "DATABASE_URL"])
      vi.stubEnv(key, "configured");
    vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "x".repeat(32));
    expect(configured()).toBe(true);
  } finally {
    vi.unstubAllEnvs();
  }
});
