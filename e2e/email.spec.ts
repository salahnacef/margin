import { test, expect } from "@playwright/test";
import { btn } from "./browser";
test("email form supports both providers and never shows raw provider errors", async ({
  page,
}, info) => {
  await page.route("**/api/account", (route) =>
    route.fulfill({ json: { state: "guest", google: true, email: true } }),
  );
  await page.route("**/api/auth/sign-up/email", (route) =>
    route.fulfill({
      status: 422,
      json: { message: "Internal provider error" },
    }),
  );
  await page.goto("/");
  await expect(btn(page, "Continue with Google")).toBeVisible();
  await expect(btn(page, "Sign in")).toBeVisible();
  await page.screenshot({
    path: ".tmp/email-" + info.project.name + ".png",
    fullPage: true,
  });
  await btn(page, "Create an account").click();
  await expect(btn(page, "Continue with Google")).toHaveCount(0);
  await page.screenshot({
    path: ".tmp/signup-" + info.project.name + ".png",
    fullPage: true,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.getByLabel("Name", { exact: true }).fill("Reader");
  await page.getByLabel("Email", { exact: true }).fill("reader@example.org");
  await page.locator("#password").fill("too");
  await btn(page, "Create account").click();
  await expect(page.locator("#password:invalid")).toHaveCount(1);
  await page.locator("#password").fill("fake-for-mock-only");
  await btn(page, "Create account").click();
  await expect(page.locator(".email-entry [role=alert]")).toContainText(
    "Couldn’t create",
  );
  await expect(page.getByText("Internal provider error")).toHaveCount(0);
  await btn(page, "Already have an account? Sign in").click();
  await expect(page.locator("#password")).toHaveValue("");
});
test("sign-out in another tab keeps email login available", async ({
  page,
}) => {
  await page.route("**/api/account", (route) =>
    route.fulfill({ json: { state: "guest", google: false, email: true } }),
  );
  await page.goto("/");
  await expect(btn(page, "Sign in")).toBeVisible();
  await page.evaluate(() => {
    const channel = new BroadcastChannel("margin-account");
    channel.postMessage("logout");
    channel.close();
  });
  await expect(page.getByText(/Your account changed/)).toBeVisible();
  await expect(btn(page, "Create an account")).toBeVisible();
  await expect(btn(page, "Continue with Google")).toHaveCount(0);
});
