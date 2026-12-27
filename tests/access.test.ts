import { expect, test, vi } from "vitest";
import { checkWorkspace } from "../lib/access";
import { GET, POST } from "../app/api/account/route";
test("profile is unavailable without Google and cannot accept a name", async () => {
  vi.stubEnv("NEON_AUTH_BASE_URL", "");
  try {
    const req = new Request("http://localhost/api/account");
    expect(await (await GET(req)).json()).toEqual({ state: "unavailable" });
    expect((await POST(req)).status).toBe(401);
  } finally {
    vi.unstubAllEnvs();
  }
});
test("an account switch blocks reads, writes and upload chunks even at the same revision", () => {
  const origin = "http://localhost:3000";
  vi.stubEnv("BETTER_AUTH_URL", origin);
  try {
    for (const method of ["GET", "POST", "PUT"]) {
      const req = new Request(origin + "/api/study", {
        method,
        headers: {
          origin,
          "content-type": "application/json",
          "x-margin-account": "first",
        },
      });
      expect(checkWorkspace(req, "first")).toBeUndefined();
      expect(checkWorkspace(req, "second")?.status).toBe(403);
      expect(checkWorkspace(req, null)?.status).toBe(401);
      req.headers.delete("x-margin-account");
      expect(checkWorkspace(req, "first")?.status).toBe(403);
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
