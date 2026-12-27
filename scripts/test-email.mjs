// Explicit, opt-in live check. Creates a real user with an ephemeral password.
// Never output request/response bodies, session identifiers or credentials.
import { chromium } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import assert from "node:assert/strict";

if (!process.argv.includes("--create-user"))
  throw Error("Pass --create-user to create a real managed test account.");
const origin = "http://localhost:3000";
const email = "margin-" + randomUUID() + "@example.com";
const password = randomBytes(32).toString("base64url");
const browser = await chromium.launch({ channel: "chrome" });
let stage = "opening app";
try {
  const page = await browser.newPage({
    baseURL: origin,
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(20000);
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    if (
      [
        "/api/auth/sign-up/email",
        "/api/auth/get-session",
        "/api/auth/sign-out",
        "/api/auth/sign-in/email",
        "/api/account",
        "/api/study",
      ].includes(path)
    )
      console.log(response.request().method(), path, response.status());
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const credentials = async () => {
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.locator("#password").fill(password);
  };
  await page.goto("/");
  assert.equal((await page.request.get("/api/study")).status(), 401);
  await button("Create an account").click();
  stage = "signing up";
  await page.locator("#signup-name").fill("Margin Test");
  await credentials();
  const signup = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/auth/sign-up/email",
  );
  await button("Create account").click();
  const response = await signup;
  assert.ok(response.ok());
  const created = (await response.json()).user;
  assert.ok(created.id);
  assert.equal(created.email, email);
  console.log("Managed sign-up created the requested test identity.");
  stage = "reading the current user";
  async function verify() {
    const session = await page.request.get(
      "/api/auth/get-session?disableCookieCache=true",
    );
    assert.equal(session.status(), 200);
    const current = (await session.json()).user;
    assert.equal(current.id, created.id);
    assert.equal(current.email, email);
    const profile = await (await page.request.get("/api/account")).json();
    assert.equal(profile.id, "neon:" + created.id);
    assert.equal(profile.email, email);
    console.log(
      "Live session and Margin both returned the original user ID and email.",
    );
    return profile;
  }
  await verify();
  stage = "opening the private notebook";
  await button("Start fresh").click();
  await page.getByText("Upload your first study file").waitFor();
  const account = await verify();
  assert.equal(account.name, "Margin Test");
  assert.equal(account.ready, true);
  const study = await page.request.get("/api/study", {
    headers: { "x-margin-account": account.id },
  });
  assert.ok(study.ok());
  assert.equal((await study.json()).study.packs.length, 0);
  const logout = async () => {
    await button("Sign out").click();
    await button("Create an account").waitFor();
    assert.equal((await page.request.get("/api/study")).status(), 401);
    assert.equal(
      (await (await page.request.get("/api/account")).json()).state,
      "guest",
    );
  };
  stage = "signing out";
  await logout();
  stage = "returning via password";
  await credentials();
  await button("Sign in").click();
  await page.getByText("Upload your first study file").waitFor();
  await verify();
  stage = "final sign-out";
  await logout();
  console.log(
    "PASS: real signup, session read, private notebook, sign-out and password sign-in.",
  );
} catch {
  console.error("Live check stopped while " + stage + ".");
  process.exitCode = 1;
} finally {
  await browser.close();
}
