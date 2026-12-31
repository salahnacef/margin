import { test, expect } from "@playwright/test";
import { person, connect, upload, btn, synced } from "./browser";
import { fresh, start, submit } from "../lib/study";
import { parsePack } from "../lib/pack";
import { plan } from "../lib/planner";
import cache from "../samples/cache.json";
import rag from "../samples/rag.json";
import aws from "../certifications/AWS-AI-Practitioner.json";
import { mergeBank } from "../lib/certification";
const notebook = () => fresh([parsePack(cache), parsePack(rag)]);
test("old links require Google, then a blank name, optional setup, and upload", async ({
  page,
}, info) => {
  const u = person(fresh(), "first", false);
  await connect(page, u, true);
  await page.goto("/?sample=1&error=1");
  await expect(page.locator(".error[role=alert]")).toContainText(
    "sign-in didn’t finish",
  );
  await page.goto("/?local=1#Library");
  await expect(btn(page, "Continue with Google")).toBeEnabled();
  await expect(
    page.locator("nav,input[type=email],input[type=password]"),
  ).toHaveCount(0);
  await expect(page.getByRole("button")).toHaveCount(1);
  await expect(page.locator("header, main p")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const title = await page
    .getByRole("heading", { name: "Sign in to Margin" })
    .boundingBox();
  const button = await btn(page, "Continue with Google").boundingBox();
  const viewport = page.viewportSize()!;
  for (const box of [title!, button!]) {
    expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(
      1,
    );
  }
  expect(
    Math.abs((title!.y + button!.y + button!.height - viewport.height) / 2),
  ).toBeLessThan(1);
  await expect(page.locator("h1")).toHaveCSS("text-align", "center");
  await page.screenshot({ path: ".tmp/auth-" + info.project.name + ".png" });
  await btn(page, "Continue with Google").click();
  const name = page.getByLabel("Name", { exact: true });
  await expect(name).toHaveValue("");
  await expect(page.locator("header .brand")).toHaveText("Margin");
  await expect(btn(page, "Continue")).toBeDisabled();
  await name.fill("  Jamie  ");
  await btn(page, "Continue").click();
  await btn(page, "Start fresh").click();
  await expect(page.getByText("Upload your first study file")).toBeVisible();
  expect(u.name).toBe("Jamie");
  await expect(page.locator("nav button")).toHaveText([
    "Practice",
    "Revise",
    "Library",
  ]);
  await page.screenshot({ path: ".tmp/empty-" + info.project.name + ".png" });
  await page.getByText("View required format").click();
  await expect(page.locator("textarea")).toHaveValue(/JSON/);
  await btn(page, "Copy prompt").click();
  await expect(page.getByText(/Copied|Select and copy/)).toBeVisible();
  await expect(
    page.getByText(/template|sample session|my notebook/i),
  ).toHaveCount(0);
  await btn(page, "Sign out").click();
  await expect(btn(page, "Continue with Google")).toBeEnabled();
  await btn(page, "Continue with Google").click();
  await expect(page.getByText("Upload your first study file")).toBeVisible();
});
test("private backup across devices preserves attempts and removes only the abandoned mixed session", async ({
  page,
  browser,
}) => {
  const u = person(fresh(), "me", false);
  u.name = "Jamie";
  await connect(page, u);
  await page.goto("/");
  await upload(page, aws);
  await expect(page.locator(".error[role=alert]")).toContainText(
    "Choose a Margin backup",
  );
  const s = fresh(mergeBank([], aws).packs);
  let study = {
    ...s,
    run: start("practice", plan(s).items.slice(0, 10)),
  } as typeof s;
  for (let i = 0; i < 3; i++)
    study = submit(
      { ...study, run: { ...study.run!, phase: "choose" } },
      [0],
      false,
    );
  await upload(page, study);
  await expect(btn(page, "Cancel")).toBeFocused();
  await btn(page, "Restore backup").click();
  await expect(btn(page, "Start quiz")).toBeVisible();
  await expect(btn(page, /Resume/)).toHaveCount(0);
  expect(u.study.history).toHaveLength(3);
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  try {
    await connect(phone, u);
    await phone.goto("/");
    await btn(phone, "Start quiz").click();
    await phone.locator("button.option").first().click();
    await btn(phone, "Check answer").click();
    await btn(phone, "Pause").click();
    await synced(phone);
    await page.bringToFront();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await btn(page, /Resume quiz \(1 of/).click();
    await expect(page.locator(".option.reviewed").first()).toBeVisible();
    expect(u.study.history).toHaveLength(4);
  } finally {
    await phone.close();
  }
});
test("expanded topics stay aligned and quiz completion retains explanations", async ({
  page,
}, info) => {
  await connect(page, person(notebook()));
  await page.goto("/#Missed");
  const topics = page.locator(".pick");
  await expect(topics).toHaveCount(2);
  await topics.first().click();
  await page.locator(".branches button").first().click();
  await synced(page);
  for (const label of await page.locator(".available").all()) {
    expect(
      await label.evaluate(
        (el) =>
          el.clientHeight <=
          Math.ceil(parseFloat(getComputedStyle(el).lineHeight)),
      ),
    ).toBe(true);
  }
  await page.screenshot({
    path: ".tmp/topics-" + info.project.name + ".png",
    fullPage: true,
  });
  expect(
    await topics.evaluateAll(
      (els) => new Set(els.map((x) => x.getBoundingClientRect().left)).size,
    ),
  ).toBe(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(
    page.getByText(/Mixed practice|Focused quiz|Missed|minutes/),
  ).toHaveCount(0);
  await btn(page, "Revise").click();
  await expect(page.locator("main h1")).toBeVisible();
  await expect(btn(page, /Practice this card/)).toHaveCount(0);
  await btn(page, "Practice").click();
  await btn(page, "Clear all").click();
  await page.locator(".quantity input").first().fill("1");
  await btn(page, "Start quiz").click();
  await page.locator("button.option").first().click();
  await btn(page, "Check answer").click();
  await expect(page.locator(".option.reviewed p").first()).toBeVisible();
  await btn(page, "See results").click();
  await expect(page.getByText("Quiz complete")).toBeVisible();
  await btn(page, "Done").click();
  await synced(page);
  await expect(btn(page, "Start quiz")).toBeVisible();
});
test("a stale tab never saves under the next account", async ({ page }) => {
  const state = await connect(page, person(notebook()));
  await page.goto("/");
  await expect(btn(page, "Start quiz")).toBeVisible();
  state.user = person(fresh(), "other");
  await btn(page, "Start quiz").click();
  await expect(btn(page, "Continue with Google")).toBeVisible();
  expect(state.user.revision).toBe(0);
  await page.reload();
  await expect(page.getByText("Upload your first study file")).toBeVisible();
});
test("another device wins a stale write without discarding the local copy", async ({
  page,
}) => {
  const u = person(notebook());
  await connect(page, u);
  await page.goto("/");
  await expect(btn(page, "Start quiz")).toBeVisible();
  u.revision++;
  await btn(page, "Start quiz").click();
  await expect(page.locator(".error[role=alert]")).toContainText(
    "Another device",
  );
  await expect(btn(page, "Backup")).toBeVisible();
  await expect(btn(page, "Sign out")).toBeDisabled();
  expect(u.study.run).toBeNull();
});
test("compact account header shows only sign out and topics retain question counts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await connect(page, person(notebook()));
  await page.goto("/");
  await synced(page);
  await expect(page.locator(".account")).toHaveText("Sign out");
  await page.locator(".pick").first().click();
  await page.locator(".branch button").first().click();
  await synced(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  expect(
    await page
      .locator(".available")
      .first()
      .evaluate(
        (el) =>
          el.clientHeight <=
          Math.ceil(parseFloat(getComputedStyle(el).lineHeight)),
      ),
  ).toBe(true);
  await page.screenshot({ path: ".tmp/compact.png", fullPage: true });
});
test("real signed-out routes deny notebook access even on old links", async ({
  page,
  request,
}) => {
  for (const path of ["sign-in/email", "sign-up/email", "reset-password"])
    expect(
      (await request.post("/api/auth/" + path, { data: {} })).status(),
    ).toBe(404);
  const r = await request.get("/api/account");
  expect(["guest", "unavailable"]).toContain((await r.json()).state);
  expect((await request.get("/api/study")).status()).toBe(401);
  expect(
    (
      await request.put("/api/study?setup=1", { data: { backup: notebook() } })
    ).status(),
  ).toBe(401);
  await page.goto("/?local=1");
  await expect(
    page.getByRole("heading", { name: "Sign in to Margin" }),
  ).toBeVisible();
  await expect(page.locator("nav")).toHaveCount(0);
  await page.getByText("Privacy", { exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Privacy");
  await page.goBack();
  await expect(page.getByText("Terms", { exact: true })).toBeVisible();
});
test("previous IndexedDB notebook is copied only after approval and cannot be offered twice", async ({
  page,
}) => {
  const u = person(fresh(), "own", false);
  u.name = "My name";
  const state = await connect(page, u);
  await page.goto("/");
  await expect(btn(page, "Start fresh")).toBeVisible();
  await page.evaluate(async ({ packs, history, ...state }) => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("margin-notebook", 1);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(
          ["settings", "lessons", "answers"],
          "readwrite",
        );
        tx.objectStore("settings").put({ revision: 2, state }, "current");
        packs.forEach((v, i) => tx.objectStore("lessons").put(v, i));
        history.forEach((v, i) => tx.objectStore("answers").put(v, i));
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  }, notebook());
  await page.reload();
  await btn(page, /Use this browser/).click();
  await btn(page, "Cancel").click();
  expect(u.study.packs).toHaveLength(0);
  state.fail = true;
  await btn(page, /Use this browser/).click();
  await btn(page, "Copy notebook").click();
  await expect(page.locator(".error[role=alert]")).toContainText(
    "Could not confirm",
  );
  expect(u.ready).toBe(false);
  state.fail = false;
  await btn(page, /Use this browser/).click();
  await btn(page, "Copy notebook").click();
  await synced(page);
  expect(u.study.packs).toEqual(notebook().packs);
  state.user = person(fresh(), "second", false);
  state.user.name = "Other";
  await page.reload();
  await expect(btn(page, "Start fresh")).toBeVisible();
  await expect(btn(page, /Use this browser/)).toHaveCount(0);
  expect(state.user.study.packs).toHaveLength(0);
});
test("slow sign-in, notebook and import use silent accessible placeholders", async ({
  page,
}, info) => {
  await connect(page);
  async function hold(pattern: string, method: string) {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(pattern, async (route) => {
      if (route.request().method() === method) await gate;
      await route.fallback();
    });
    return release;
  }
  const account = await hold("**/api/account", "GET");
  const notebook = await hold("**/api/study**", "GET");
  const uploadDone = await hold("**/api/study**", "PUT");
  const placeholder = async (label: string) => {
    const status = page.getByRole("status", { name: label });
    await expect(status).toBeVisible();
    await expect(status).toHaveText("");
    if (info.project.name === "phone")
      await expect(status).toHaveCSS("animation-name", "none");
  };
  await page.goto("/");
  await placeholder("Loading Margin");
  account();
  await placeholder("Loading notebook");
  await expect(page.locator(".account")).toHaveText("Sign out");
  await page.screenshot({ path: ".tmp/loading-" + info.project.name + ".png" });
  notebook();
  await upload(page, rag);
  await btn(page, "Add to library").click();
  await placeholder("Saving import");
  await expect(btn(page, "Sign out")).toBeDisabled();
  uploadDone();
  await expect(btn(page, "Start quiz")).toBeVisible();
  await synced(page);
});
test("skipping the last question discards the chosen option and waits for See results", async ({
  page,
}) => {
  const study = notebook();
  const user = person({
    ...study,
    run: start("quiz", plan(study).items.slice(0, 1)),
  });
  await connect(page, user);
  await page.goto("/");
  await btn(page, /Resume quiz/).click();
  await page.locator("button.option").first().click();
  await btn(page, "Skip").click();
  await expect(
    page.getByRole("img", { name: "Correct answer", exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByText(/your choice/i)).toHaveCount(0);
  await expect(page.locator(".reader a")).toHaveCount(0);
  await btn(page, "See results").click();
  await expect(page.getByText("0 of 1 questions correct.")).toBeVisible();
  await expect(page.locator("summary")).toContainText("Incorrect (skipped)");
  await synced(page);
  expect(user.study.history).toHaveLength(1);
});
test("README sample imports three questions and opens the recall board", async ({
  page,
}) => {
  const { user } = await connect(page);
  await page.goto("/");
  await upload(page, cache);
  await btn(page, "Add to library").click();
  await expect(page.locator(".quiz-start strong")).toHaveText("3 questions");
  await btn(page, "Start quiz").click();
  await btn(page, "Skip").click();
  await btn(page, "Open board").click();
  await btn(page, "Hide labels").click();
  await expect(btn(page, "Show labels")).toBeVisible();
  await synced(page);
  expect(user.study.history[0].skipped).toBe(true);
});
