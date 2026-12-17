import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
async function fits(page: Page) {
  expect(
    await page.evaluate(() =>
      [...document.querySelectorAll("main,header,footer,button,select")]
        .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
        .map((el) => el.tagName),
    ),
  ).toEqual([]);
}
test.beforeEach(async ({ page }) => {
  await page.goto("/?sample=1");
  await expect(button(page, "Start session")).toBeEnabled();
  await page.evaluate(() => document.fonts.ready);
});
test("practice, pause, resume, multi-answer feedback, missed details and CSV", async ({
  page,
}, testInfo) => {
  await fits(page);
  await page.screenshot({
    path: ".tmp/" + testInfo.project.name + ".png",
    fullPage: true,
  });
  await button(page, "Move AI up").click();
  await button(page, "Start session").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "overlap",
  );
  await button(page, "Reveal answer").click();
  await button(page, /Increasing overlap/).click();
  await button(page, "Pause").click();
  await page.reload();
  await button(page, /Resume practice/).click();
  await button(page, "Try the scenario").click();
  await button(page, /More overlap/).click();
  await button(page, /Adding more documents/).click();
  await button(page, "I guessed").click();
  await button(page, "Check answer").click();
  await expect(page.getByText("Correct (guessed)")).toBeVisible();
  await fits(page);
  await button(page, /^Missed/).click();
  await expect(page.getByText(/Increasing overlap/)).toBeVisible();
  const download = page.waitForEvent("download");
  await button(page, "Export missed CSV").click();
  expect(await readFile(await (await download).path(), "utf8")).toContain(
    "chunks",
  );
  await button(page, "Open board").click();
  await expect(page.locator(".notes h2")).toHaveText("Chunking");
  await button(page, "Hide labels").click();
  await button(page, /Reveal step 2/).click();
  await expect(page.locator(".notes h2")).toHaveText("Embeddings");
  await fits(page);
  await page.screenshot({
    path: ".tmp/board-" + testInfo.project.name + ".png",
    fullPage: true,
  });
});
test("imports a follow-up, rejects duplicates, and restores a backup", async ({
  page,
}) => {
  await button(page, "Library").click();
  const file = page.locator("input[type=file]");
  await file.setInputFiles("samples/follow-up.json");
  await button(page, "Add to library").click();
  await button(page, "Library").click();
  await file.setInputFiles("samples/follow-up.json");
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "already",
  );
  const saved = page.waitForEvent("download");
  await button(page, "Download backup").click();
  const path = await (await saved).path();
  await file.setInputFiles({
    name: "backup.json",
    buffer: await readFile(path),
    mimeType: "application/json",
  });
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Restore backup").click();
  await expect(button(page, "Restore backup")).toHaveCount(0);
  await fits(page);
});
test("focused quiz finishes and reports results", async ({ page }) => {
  await button(page, "Focused quiz").click();
  await button(page, "Clear all").click();
  await expect(button(page, "Start quiz")).toBeDisabled();
  await button(page, /Classification metrics/).click();
  await button(page, "Start quiz").click();
  await button(page, /False positive/).click();
  await button(page, "Check answer").click();
  await button(page, "Next question").click();
  await button(page, /Higher recall for fraud/).click();
  await button(page, "Check answer").click();
  await button(page, "See results").click();
  await expect(page.getByText(/2 of 2 scenarios correct/)).toBeVisible();
  await fits(page);
});
