import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import aws from "../certifications/AWS-AI-Practitioner.json";
import rag from "../samples/rag.json";
import { fresh, start, practice } from "../lib/study";
import { parsePack } from "../lib/pack";
const btn = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
async function upload(page: Page, data: unknown) {
  await page.locator("input[type=file]").setInputFiles({
    name: "bank.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
}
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
  await page.goto("/?local=1");
  await expect(btn(page, "Library")).toBeVisible();
  test.skip(
    !(await page.getByText("This browser", { exact: true }).count()),
    "Google sign-in configured",
  );
}
test("AWS cycle with paused session, exact counts, additive reimport and separate reports", async ({
  page,
}, info) => {
  await local(page);
  await btn(page, "Library").click();
  await expect(page.getByText("0 lessons")).toBeVisible();
  await upload(page, aws);
  const total = aws.lessons.flatMap((l) =>
    l.cards.flatMap((c) => c.questions),
  ).length;
  await expect(page.locator(".preview")).toContainText(
    total + " new questions",
  );
  await confirm(page);
  await btn(page, "Select AWS").click();
  await page.locator(".pick").click();
  await btn(page, /^Bedrock \d+ subjects/).click();
  const parent = page.getByLabel("Bedrock questions", { exact: true });
  await parent.fill("10");
  await parent.press("Enter");
  await expect(page.locator(".meta small")).toContainText("10 scenarios");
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
  const amount = page.getByLabel("Agents and actions questions");
  await expect(amount).toHaveValue("5");
  await btn(page, "Start session").click();
  await btn(page, "Reveal answer").click();
  await btn(page, "I recalled everything").click();
  const question = await page.locator(".reader h1").innerText();
  const item = aws.lessons
    .flatMap((l) => l.cards.flatMap((c) => c.questions))
    .find((q) => q.prompt === question)!;
  const wrong = item.options.find((o) => !o.correct)!.text;
  await btn(page, wrong).click();
  await btn(page, "Check answer").click();
  await btn(page, "Pause").click();
  await expect(page.getByText("This browser", { exact: true })).toBeVisible();
  await page.reload();
  await expect(amount).toHaveValue("5");
  await btn(page, /Resume practice/).click();
  await expect(page.locator(".reader h1")).toHaveText(question);
  await expect(page.locator(".reader a").first()).toBeVisible();
  await btn(page, "Pause").click();
  await btn(page, "Library").click();
  await page.screenshot({ path: ".tmp/exports-" + info.project.name + ".png" });
  const full = JSON.parse(await get(page, "Complete certification JSON"));
  expect(full).toEqual(aws);
  const performance = await get(page, "Performance CSV");
  expect(performance.split("\r\n")).toHaveLength(2);
  expect(await get(page, "Weaknesses CSV")).toContain(question);
  await upload(page, full);
  await expect(page.locator(".preview")).toContainText("Nothing to add");
  await expect(btn(page, "Add to library")).toBeDisabled();
  full.edition = "2";
  const card = full.lessons.find(
    (l: { lesson: string }) => l.lesson === "Agents and actions",
  ).cards[0];
  card.questions.push({
    ...card.questions[0],
    id: "new-item",
    prompt: "Test addition",
  });
  card.questions[0].prompt = "Conflicting revision";
  await upload(page, full);
  await expect(page.locator(".preview")).toContainText("1 conflict");
  await expect(page.locator(".preview")).toContainText("1 new question");
  await confirm(page);
  await expect(amount).toHaveValue("5");
  await expect(btn(page, /Resume practice/)).toBeVisible();
  await btn(page, "Library").click();
  expect(await get(page, "Performance CSV")).toEqual(performance);
  const after = await get(page, "Complete certification JSON");
  expect(after).toContain("Test addition");
  expect(after).not.toContain("Conflicting revision");
});
test("local migration preserves the legacy draft and survives a second read", async ({
  page,
}) => {
  await page.goto("/?sample=1");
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
  await local(page);
  await btn(page, /Resume quiz/).click();
  await expect(page.locator(".option[aria-pressed=true]")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".option[aria-pressed=true]")).toHaveCount(1);
  expect(
    await page.evaluate(() => localStorage.getItem("margin-local-1")),
  ).toBe(legacy);
});
test("local import beyond the former file limit survives reload", async ({
  page,
}) => {
  await local(page);
  await btn(page, "Library").click();
  await expect(page.getByText("0 lessons")).toBeVisible();
  const lessons = Array.from({ length: 15 }, (_, i) =>
    aws.lessons.map((l) => ({ ...l, id: l.id + "-" + i })),
  ).flat();
  const large = { ...aws, lessons };
  expect(JSON.stringify(large, null, 2).length).toBeGreaterThan(4000000);
  await upload(page, {
    ...large,
    lessons: [
      ...lessons,
      ...lessons.map((l) => ({ ...l, id: l.id + "-copy" })),
    ],
  });
  await confirm(page);
  await expect(btn(page, "Start session")).toBeEnabled();
  await page.reload();
  await btn(page, "Library").click();
  await expect(
    page.getByText(2 * lessons.length + " lessons", { exact: true }),
  ).toBeVisible();
});
test("aborted storage transaction leaves previous contents recoverable", async ({
  page,
}) => {
  await local(page);
  await btn(page, "Library").click();
  await expect(page.getByText("0 lessons")).toBeVisible();
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      if (this.name === "lessons")
        throw new DOMException("Storage full", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await upload(page, aws);
  await confirm(page);
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not save" }),
  ).toBeVisible();
  await expect(btn(page, "Backup")).toBeVisible();
  await page.reload();
  await btn(page, "Library").click();
  await expect(page.getByText("0 lessons")).toBeVisible();
});
