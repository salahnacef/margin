import { test, expect } from "vitest";
import { owner } from "../lib/server";
import { GET, PUT } from "../app/api/study/route";
test("requires a verified owner and denies unauthenticated reads and writes", async () => {
  const user = { email: "person@example.com", emailVerified: true };
  expect(owner(user, "PERSON@example.com")).toBe(true);
  expect(owner({ ...user, emailVerified: false }, user.email)).toBe(false);
  expect(owner(user, "someone-else@example.com")).toBe(false);
  const request = new Request("http://localhost/api/study");
  expect((await GET(request)).status).toBe(401);
  expect((await PUT(request)).status).toBe(401);
});
