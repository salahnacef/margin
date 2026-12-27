import { afterEach, expect, test, vi } from "vitest";
import { GET as session, POST } from "../app/api/auth/[...all]/route";
import { signedInUser, configured } from "../lib/server";
import { managedCookie } from "../lib/managed";

const { getSession, handler, execute } = vi.hoisted(() => ({
  getSession: vi.fn(),
  execute: vi.fn(),
  handler: vi.fn(),
}));
vi.mock("drizzle-orm/node-postgres", () => ({ drizzle: () => ({ execute }) }));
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
  vi.stubEnv("DATABASE_URL", "postgres://localhost/example");
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
test("Only a verified Neon user with a Google provider receives a notebook ID", async () => {
  enabled();
  expect(configured()).toBe(true);
  const headers = new Headers({
    cookie: "__Secure-neon-auth.session_token=example",
  });
  expect(managedCookie(headers)).toBe(true);
  expect(await signedInUser(new Headers())).toBeNull();
  const user = { id: "abc", emailVerified: false, email: "demo@example.org" };
  getSession.mockResolvedValue({ data: { user } });
  expect(await signedInUser(headers)).toBeNull();
  expect(execute).not.toHaveBeenCalled();
  user.emailVerified = true;
  execute
    .mockResolvedValueOnce({ rowCount: 0 })
    .mockResolvedValueOnce({ rowCount: 1 });
  expect(await signedInUser(headers)).toBeNull();
  expect((await signedInUser(headers))?.id).toBe("neon:abc");
  getSession.mockResolvedValueOnce({ data: null });
  expect(await signedInUser(headers)).toBeNull();
});
test("Only Google OAuth, session and sign-out reach Neon", async () => {
  enabled();
  const req = (route: string, body: unknown, source = origin) =>
    POST(
      new Request(origin + "/api/auth/" + route, {
        method: "POST",
        headers: { origin: source, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ all: route.split("/") }) },
    );
  const body = {
    provider: "google",
    callbackURL: origin + "/",
    errorCallbackURL: origin + "/?error=1",
  };
  for (const path of [
    "sign-up/email",
    "sign-in/email",
    "reset-password",
    "sign-in/email-otp",
    "link-social",
  ])
    expect((await req(path, body)).status).toBe(404);
  for (const change of [
    { provider: "github" },
    { callbackURL: "https://other.invalid/" },
    { idToken: { token: "example" } },
  ])
    expect((await req("sign-in/social", { ...body, ...change })).status).toBe(
      400,
    );
  expect(
    (await req("sign-in/social", body, "https://other.invalid")).status,
  ).toBe(403);
  expect(handler).not.toHaveBeenCalled();
  handler.mockResolvedValue(Response.json({}));
  expect((await req("sign-in/social", body)).status).toBe(200);
  expect(await handler.mock.calls[0][1].params).toEqual({
    path: ["sign-in", "social"],
  });
  await session(new Request(origin + "/api/auth/get-session"), {
    params: Promise.resolve({ all: ["get-session"] }),
  });
  await req("sign-out", {});
  expect(handler).toHaveBeenCalledTimes(3);
});
