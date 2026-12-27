import { afterEach, expect, test, vi } from "vitest";
import { GET as session, POST } from "../app/api/auth/[...all]/route";
import { signedInUser, configured, googleEnabled } from "../lib/server";
import { managedCookie } from "../lib/managed";

const { getSession, handler } = vi.hoisted(() => ({
  getSession: vi.fn(),
  handler: vi.fn(),
}));
vi.mock("@neon/auth/next/server", () => ({
  createNeonAuth: () => ({
    getSession,
    handler: () => ({ GET: handler, POST: handler }),
  }),
}));
const origin = "https://margin.example.org";
function enabled() {
  vi.stubEnv("NEON_AUTH_BASE_URL", origin + "/auth");
  vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "x".repeat(32));
  vi.stubEnv("BETTER_AUTH_URL", origin);
  vi.stubEnv("GOOGLE_CLIENT_ID", "");
  vi.stubEnv("DATABASE_URL", "configured");
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
test("managed sessions use provider IDs even with unverified emails and no Google credentials", async () => {
  enabled();
  expect(configured()).toBe(true);
  expect(googleEnabled()).toBe(false);
  const headers = new Headers({
    cookie: "__Secure-neon-auth.session_token=example",
  });
  expect(managedCookie(headers)).toBe(true);
  expect(await signedInUser(new Headers())).toBeNull();
  getSession.mockResolvedValueOnce({
    data: {
      user: { id: "abc", emailVerified: false, email: "demo@example.org" },
    },
  });
  expect((await signedInUser(headers))?.id).toBe("neon:abc");
  getSession.mockResolvedValueOnce({ data: null });
  expect(await signedInUser(headers)).toBeNull();
});
test("email proxy checks origins and handles the SDK catch-all path", async () => {
  enabled();
  const target = { params: Promise.resolve({ all: ["sign-up", "email"] }) };
  const url = origin + "/api/auth/sign-up/email";
  expect(
    (await POST(new Request(url, { method: "POST" }), target)).status,
  ).toBe(403);
  expect(handler).not.toHaveBeenCalled();
  handler.mockResolvedValue(Response.json({}));
  const r = await POST(
    new Request(url, { method: "POST", headers: { origin } }),
    target,
  );
  expect(r.status).toBe(200);
  expect(await handler.mock.calls[0][1].params).toEqual({
    path: ["sign-up", "email"],
  });
  await session(new Request(origin + "/api/auth/get-session"), {
    params: Promise.resolve({ all: ["get-session"] }),
  });
  expect(handler).toHaveBeenCalledTimes(2);
});
