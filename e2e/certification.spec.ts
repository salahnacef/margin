import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import aws from "../certifications/AWS-AI-Practitioner.json";
import rag from "../samples/rag.json";
import { mergeBank } from "../lib/certification";
import { plan } from "../lib/planner";
import { fresh, start, practice, submit } from "../lib/study";
import { parsePack } from "../lib/pack";
import { btn, connect, person, synced, upload } from "./browser";
async function confirm(page: Page) {
  await btn(page, "Add to library").click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Cancel" }),
  ).toBeFocused();
  await btn(page, "Import certification").click();
}
async function get(page: Page, label: string) {
  const file = page.waitForEvent("download");
  await btn(page, label).click();
  return readFile(await (await file).path(), "utf8");
}
async function local(page: Page) {
  const state = await connect(page);
  await page.goto("/");
  await expect(btn(page, "Library")).toBeVisible();
  return state;
}
test("AWS cycle with paused session, exact counts, additive reimport and separate reports", async ({
  page,
}, info) => {
  await local(page);
  await btn(page, "Library").click();
  await expect(page.getByText(/Upload a JSON file/)).toBeVisible();
  await upload(page, aws);
  const total = aws.lessons.flatMap((l) =>
    l.cards.flatMap((c) => c.questions),
  ).length;
  await expect(page.locator(".preview")).toContainText(
    total + " new questions",
  );
  await confirm(page);
  await btn(page, "Select AWS").click();
  await expect(page.locator(".pick")).not.toContainText("categories");
  await page.locator(".pick").click();
  await btn(page, /^Bedrock \d+ subjects/).click();
  const parent = page.getByLabel("Bedrock questions", { exact: true });
  await parent.fill("10");
  await parent.press("Enter");
  await expect(page.locator(".quiz-start strong")).toContainText(
    "10 questions",
  );
  expect(
    await page
      .locator(".leaf input")
      .evaluateAll((els) =>
        els.reduce((n, x) => n + Number((x as HTMLInputElement).value), 0),
      ),
  ).toBe(10);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: ".tmp/aws-" + info.project.name + ".png",
    fullPage: true,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await parent.fill("");
  await btn(page, "Agents and actions").click();
  const desired = String(
    Math.min(
      5,
      aws.lessons
        .find((l) => l.lesson === "Agents and actions")!
        .cards.flatMap((c) => c.questions).length,
    ),
  );
  const amount = page.getByLabel("Agents and actions questions");
  await expect(amount).toHaveValue(desired);
  await btn(page, "Start quiz").click();
  const question = await page.locator(".reader h1").innerText();
  const item = aws.lessons
    .flatMap((l) => l.cards.flatMap((c) => c.questions))
    .find((q) => q.prompt === question)!;
  const wrong = item.options.find((o) => !o.correct)!.text;
  await btn(page, wrong).click();
  await btn(page, "Check answer").click();
  await btn(page, "Pause").click();
  await synced(page);
  await page.reload();
  await expect(amount).toHaveValue(desired);
  await btn(page, /Resume quiz/).click();
  await expect(page.locator(".reader h1")).toHaveText(question);
  await expect(page.locator(".reader .references a").first()).toBeVisible();
  await btn(page, "Next question").click();
  const skipped = await page.locator(".reader h1").innerText();
  await expect(btn(page, "Check answer")).toBeDisabled();
  await btn(page, "Skip").click();
  await expect(page.locator(".reader h1")).toHaveText(skipped);
  await expect(page.getByText("Skipped · Incorrect")).toBeVisible();
  await expect(page.locator(".reviewed.good p").first()).toBeVisible();
  await expect(page.locator(".reader .actions + .references")).toBeVisible();
  await page.screenshot({
    path: ".tmp/skip-" + info.project.name + ".png",
    fullPage: true,
  });
  await synced(page);
  await page.reload();
  await expect(page.getByText("Skipped · Incorrect")).toBeVisible();
  await btn(page, "Open board").click();
  await expect(page.locator(".notes .references a").first()).toBeVisible();
  await expect(
    page.locator(".notes a:not([href^='https://docs.aws.amazon.com/'])"),
  ).toHaveCount(0);
  await btn(page, "Practice").click();
  await btn(page, /Resume quiz/).click();
  await btn(page, "Pause").click();
  await btn(page, "Library").click();
  await expect(page.locator("main .topic, main details")).toHaveCount(0);
  await expect(btn(page, "Download backup")).toBeVisible();
  await page.screenshot({ path: ".tmp/exports-" + info.project.name + ".png" });
  const full = JSON.parse(await get(page, "Complete certification JSON"));
  expect(full).toEqual(aws);
  const performance = await get(page, "Performance CSV");
  expect(performance.split("\r\n")).toHaveLength(3);
  expect(await get(page, "Weaknesses CSV")).toContain(skipped);
  expect(await get(page, "Weaknesses CSV")).toContain(question);
  await upload(page, full);
  await expect(page.locator(".preview")).toContainText("Nothing to add");
  await expect(btn(page, "Add to library")).toBeDisabled();
  full.edition = "3";
  const card = full.lessons.find(
    (l: { lesson: string }) => l.lesson === "Agents and actions",
  ).cards[0];
  card.questions.push({
    ...card.questions[0],
    id: "new-item",
    prompt: "Test addition",
    options: card.questions[0].options.map((o: object, i: number) => ({
      ...o,
      text: "New choice " + i,
      conceptId: "new-" + i,
    })),
  });
  card.questions[0].prompt = "Conflicting revision";
  await upload(page, full);
  await expect(page.locator(".preview")).toContainText("1 conflict");
  await expect(page.locator(".preview")).toContainText("1 new question");
  await confirm(page);
  await expect(amount).toHaveValue(desired);
  await expect(btn(page, /Resume quiz/)).toBeVisible();
  await btn(page, "Library").click();
  expect(await get(page, "Performance CSV")).toEqual(performance);
  const after = await get(page, "Complete certification JSON");
  expect(after).toContain("Test addition");
  expect(after).not.toContain("Conflicting revision");
});
test("local migration preserves the legacy draft and survives a second read", async ({
  page,
}) => {
  const u = person(fresh(), "two", false);
  u.name = "Alex";
  await connect(page, u);
  await page.goto("/");
  const s = fresh([parsePack(rag)]);
  const run = start("quiz", practice(s, s.topics));
  const legacy = JSON.stringify({
    ...s,
    run: { ...run, session: undefined, draft: [0] },
  });
  await page.evaluate(
    (data) => localStorage.setItem("margin-local-1", data),
    legacy,
  );
  await page.reload();
  await btn(page, /Use this browser/).click();
  await btn(page, "Copy notebook").click();
  await btn(page, /Resume quiz/).click();
  await expect(page.locator(".option[aria-pressed=true]")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".option[aria-pressed=true]")).toHaveCount(1);
  expect(
    await page.evaluate(() => localStorage.getItem("margin-local-1")),
  ).toBe(legacy);
});
test("chunked import beyond the former file limit survives reload", async ({
  page,
}) => {
  const state = await local(page);
  const lessons = Array.from(
    {
      length: Math.ceil(4100000 / JSON.stringify(aws.lessons, null, 2).length),
    },
    (_, i) =>
      aws.lessons.map((l) => ({
        ...l,
        subject: l.lesson + " " + i,
        id: l.id + "-" + i,
      })),
  ).flat();
  const large = { ...aws, lessons };
  expect(JSON.stringify(large, null, 2).length).toBeGreaterThan(4000000);
  await upload(page, {
    ...large,
    lessons: [
      ...lessons,
      ...lessons.map((l) => ({
        ...l,
        subject: l.subject + " copy",
        id: l.id + "-copy",
      })),
    ],
  });
  await confirm(page);
  await expect(btn(page, "Start quiz")).toBeEnabled();
  expect(state.parts).toBeGreaterThan(1);
  await page.reload();
  await btn(page, "Library").click();
  const restored = JSON.parse(await get(page, "Complete certification JSON"));
  expect(restored.lessons).toHaveLength(2 * lessons.length);
});
test("interrupted upload offers backup and retries", async ({ page }) => {
  const state = await local(page);
  state.fail = true;
  await upload(page, aws);
  await confirm(page);
  await expect(page.locator(".error[role=alert]")).toContainText("not synced");
  expect(state.user.study.packs).toHaveLength(0);
  await expect(btn(page, "Backup")).toBeVisible();
  state.fail = false;
  await btn(page, "Retry").click();
  await synced(page);
  expect(state.user.study.packs).toHaveLength(aws.lessons.length);
});
test("rejected imports and canceled AWS replacement keep the paused quiz intact", async ({
  page,
}, info) => {
  const old = mergeBank([], { ...aws, edition: "1" }).packs;
  for (const p of old)
    for (const c of p.cards)
      for (const q of c.questions)
        for (const o of q.options) delete o.conceptId;
  const s = fresh(old);
  const u = person(submit({ ...s, run: start("quiz", plan(s).items) }, "skip"));
  const before = structuredClone(u.study);
  await connect(page, u);
  await page.goto("/");
  await btn(page, "Library").click();
  const invalid = structuredClone(aws);
  const card = invalid.lessons[0].cards[0];
  card.questions.push({
    ...card.questions[0],
    id: "duplicate-options",
    prompt: "Different question",
  });
  await upload(page, invalid);
  await expect(page.getByLabel("Import issues")).toHaveValue(
    /duplicate-options/,
  );
  await expect(btn(page, "Replace AWS bank")).toHaveCount(0);
  await page.screenshot({
    path: ".tmp/issues-" + info.project.name + ".png",
    fullPage: true,
  });
  await upload(page, aws);
  const backup = JSON.parse(await get(page, "Save backup first"));
  expect(backup).toEqual(JSON.parse(JSON.stringify(before)));
  await btn(page, "Replace AWS bank").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Your paused quiz will end.");
  await page.screenshot({ path: ".tmp/replace-" + info.project.name + ".png" });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  expect(u.revision).toBe(0);
  expect(u.study).toEqual(before);
  await btn(page, "Replace AWS bank").click();
  await btn(page, "Replace and reset").click();
  await expect(btn(page, "Start quiz")).toBeVisible();
  await synced(page);
  await page.reload();
  await expect(btn(page, "Start quiz")).toBeVisible();
  await expect(btn(page, /Resume quiz/)).toHaveCount(0);
  expect(u.study.history).toHaveLength(0);
  expect(u.study.run).toBeNull();
  expect(u.study.packs).toEqual(mergeBank([], aws).packs);
  await btn(page, "Library").click();
  await upload(page, backup);
  await page
    .locator(".preview")
    .getByRole("button", { name: "Restore backup" })
    .click();
  await dialog.getByRole("button", { name: "Restore backup" }).click();
  await expect(btn(page, /Resume quiz/)).toBeVisible();
  await synced(page);
  expect(JSON.parse(JSON.stringify(u.study))).toEqual(backup);
});
test("stale AWS confirmation cannot overwrite a second device's progress", async ({
  page,
}) => {
  const old = mergeBank([], { ...aws, edition: "1" }).packs;
  delete old[0].cards[0].questions[0].options[0].conceptId;
  const u = person(fresh(old));
  await connect(page, u);
  await page.goto("/");
  await btn(page, "Library").click();
  await upload(page, aws);
  await btn(page, "Replace AWS bank").click();
  const saved = submit(
    { ...u.study, run: start("quiz", plan(u.study).items) },
    "skip",
  );
  u.study = saved;
  u.revision++;
  await btn(page, "Replace and reset").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Another device",
  );
  expect(u.study).toEqual(saved);
  await btn(page, "Cancel import").click();
  await page.reload();
  await btn(page, "Practice").click();
  await expect(btn(page, /Resume quiz/)).toBeVisible();
});
