import { expect, type Page } from "@playwright/test";
import { fresh, type Study } from "../lib/study";
import { applyChange } from "../lib/snapshot";
import { readBackup } from "../lib/recovery";
export function person(study: Study = fresh(), id = "one", ready = true) {
  return {
    id,
    email: id + "@example.org",
    name: ready ? "Jamie" : "",
    ready,
    revision: 0,
    study,
  };
}
// Only the browser test runner substitutes HTTP responses. The deployment has no test login.
export async function connect(page: Page, user = person(), guest = false) {
  const state = { user, guest, fail: false, parts: 0 };
  const chunks = new Map<string, string[]>();
  await page.route("**/api/auth/sign-in/social", (route) => {
    const origin = new URL(page.url()).origin;
    expect(route.request().postDataJSON()).toMatchObject({
      provider: "google",
      callbackURL: origin + "/",
      errorCallbackURL: origin + "/?error=1",
    });
    state.guest = false;
    return route.fulfill({
      json: { redirect: true, url: new URL("/", page.url()).href },
    });
  });
  await page.route("**/api/auth/sign-out", (route) => {
    state.guest = true;
    return route.fulfill({ json: { success: true } });
  });
  await page.route("**/api/account", (route) => {
    const { id, email, name, ready } = state.user;
    const r = route.request();
    if (r.method() === "GET")
      return route.fulfill({
        json: state.guest
          ? { state: "guest" }
          : { state: "member", id, email, name: name || null, ready },
      });
    if (state.guest || r.headers()["x-margin-account"] !== id)
      return route.fulfill({ status: 403 });
    const d = r.postDataJSON();
    if (d.name) state.user.name = d.name;
    if (d.skip) state.user.ready = true;
    return route.fulfill({ json: { ok: true } });
  });
  await page.route("**/api/study**", (route) => {
    const r = route.request(),
      u = state.user;
    if (state.guest || r.headers()["x-margin-account"] !== u.id)
      return route.fulfill({ status: 403 });
    const params = new URL(r.url()).searchParams;
    if (r.method() === "GET")
      return route.fulfill(
        params.get("since") === String(u.revision)
          ? { status: 204 }
          : { json: { revision: u.revision, study: u.study } },
      );
    if (state.fail) return route.fulfill({ status: 503 });
    let d = r.postDataJSON();
    if (d.batch) {
      const key = u.id + d.batch;
      const parts = chunks.get(key) ?? [];
      if (d.body !== undefined) {
        parts[d.part] = d.body;
        chunks.set(key, parts);
        state.parts++;
        return route.fulfill({ json: { stored: true } });
      }
      expect(parts).toHaveLength(d.parts);
      chunks.delete(key);
      d = JSON.parse(parts.join(""));
    }
    if (params.has("setup")) {
      if (u.ready) return route.fulfill({ status: 409 });
      u.study = readBackup(d.backup);
      u.ready = true;
    } else {
      if (!u.ready || u.revision !== d.revision)
        return route.fulfill({ status: 409 });
      u.study = applyChange(u, d);
    }
    return route.fulfill({ json: { revision: ++u.revision } });
  });
  return state;
}
export const btn = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
export async function upload(page: Page, data: unknown) {
  await page.locator("input[type=file]").setInputFiles({
    name: "bank.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
}
export async function synced(page: Page) {
  await expect(page.locator(".account [role=status]")).toHaveText("Synced");
}
