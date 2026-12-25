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
  // Keep the sample scenarios in fixture order for tests that assert specific answers.
  await page.addInitScript(() => {
    Math.random = () => 0.999999;
  });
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
  await expect(page.locator(".brand")).toHaveText("Margin");
  await expect(page.locator(".brand svg")).toHaveCount(0);
  const markerGap = await page
    .locator("nav [aria-current]")
    .evaluate(
      (el) =>
        el.closest(".mast")!.getBoundingClientRect().bottom -
        el.getBoundingClientRect().bottom,
    );
  expect(markerGap).toBeLessThanOrEqual(1);
  await expect(page.locator(".timing")).toHaveText(["00:00", "05:00", "10:00"]);
  await button(page, "Move AI up").click();
  await expect(page.locator(".subject").first()).toContainText("AI");
  await button(page, "Start session").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "overlap",
  );
  await fits(page);
  await page.screenshot({
    path: ".tmp/question-" + testInfo.project.name + ".png",
    fullPage: true,
  });
  await button(page, "Reveal answer").click();
  await page.screenshot({
    path: ".tmp/answer-" + testInfo.project.name + ".png",
    fullPage: true,
    animations: "disabled",
  });
  await button(page, /Increasing overlap/).click();
  await button(page, "Pause").click();
  await page.reload();
  await button(page, /Resume practice/).click();
  await button(page, "Try the scenario").click();
  await button(page, /More overlap/).click();
  await button(page, /Adding more documents/).click();
  await button(page, "I guessed").click();
  await page.reload();
  await expect(button(page, "I guessed")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(button(page, /Adding more documents/)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button(page, "Check answer").click();
  await expect(page.getByText("Correct (guessed)")).toBeVisible();
  await fits(page);
  await button(page, /^Missed/).click();
  await fits(page);
  await page.screenshot({
    path: ".tmp/missed-" + testInfo.project.name + ".png",
    fullPage: true,
  });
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
  const lesson = page.getByRole("combobox", { name: "Lesson" });
  await lesson.selectOption({ index: 2 });
  await expect(page.locator(".lesson-picker span")).toContainText(
    "Classification metrics",
  );
  await expect(page.locator(".lesson-picker small")).toHaveText(
    "AI Practitioner",
  );
  await fits(page);
});
test("imports a follow-up, rejects duplicates, and restores a backup", async ({
  page,
}, testInfo) => {
  await button(page, "Library").click();
  await fits(page);
  await page.screenshot({
    path: ".tmp/library-" + testInfo.project.name + ".png",
    fullPage: true,
  });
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
  await button(page, "Restore backup").click();
  const dialog = page.getByRole("dialog", { name: "Restore this backup?" });
  await dialog.getByText("Cancel").click();
  await button(page, "Restore backup").click();
  await dialog.getByText("Restore backup", { exact: true }).click();
  await expect(button(page, "Restore backup")).toHaveCount(0);
  await fits(page);
});
test("focused quiz finishes and reports results", async ({ page }) => {
  await button(page, "Focused quiz").click();
  await button(page, "Clear all").click();
  await expect(button(page, "Start quiz")).toBeDisabled();
  await button(page, "Select AWS").click();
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
test("browser notebook starts empty, keeps real imports isolated and validates map links", async ({
  page,
}) => {
  const notebook = page.getByRole("link", { name: "My notebook" });
  test.skip(!(await notebook.count()), "Google sign-in is configured");
  await notebook.click();
  test.skip(
    (await page.getByText("This browser", { exact: true }).count()) === 0,
    "Google sign-in is configured",
  );
  await expect(button(page, "Practice")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await button(page, "Library").click();
  await expect(page.getByText("0 lessons")).toBeVisible();
  for (const name of ["Missed", "Revise", "Practice"]) {
    await button(page, name).click();
    await expect(button(page, name)).toHaveAttribute("aria-current", "page");
  }
  await button(page, "Import a study pack").click();
  const file = page.locator("input[type=file]");
  const pack = JSON.parse(await readFile("samples/cache.json", "utf8"));
  pack.board = "map";
  const send = () =>
    file.setInputFiles({
      name: "map.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(pack)),
    });
  pack.links[0].to = "unknown";
  await send();
  await expect(page.locator("main [role=alert]")).toContainText(
    "Links must join",
  );
  pack.links[0].to = "cache";
  await send();
  await button(page, "Add to library").click();
  await expect(page.locator(".diagram.map")).toBeVisible();
  await page.locator(".edge").first().click();
  await expect(page.locator(".notes h2")).toHaveText("Cache");
  await page.reload();
  await expect(page.locator(".notes h2")).toHaveText("Cache");
  await page.goto("/?sample=1#Library");
  await expect(page.getByText("3 lessons")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
});
test("session timing updates immediately and motion follows the input method", async ({
  page,
}) => {
  const hand = page.locator(".dial g");
  const reduced = await page.evaluate(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  await expect(hand).toHaveCSS("transition-duration", "0s");
  await button(page, "Clear all").click();
  await expect(button(page, "Start session")).toBeDisabled();
  await expect(hand).toHaveCSS("transition-duration", reduced ? "0s" : "0.16s");
  await expect(page.locator(".meta strong")).toHaveText("0 min");
  await button(page, "Select AWS").press("Space");
  await expect(hand).toHaveCSS("transition-duration", "0s");
  await expect(page.locator(".meta strong")).toHaveText("4 min");
  await expect(page.locator(".selected .timing")).toHaveText(["00:00"]);
  await button(page, "Select all").click();
  await expect(page.locator(".meta strong")).toHaveText("14 min");
  // Sample at the click itself, before the 160ms swap can finish.
  const countSwaps = async (input: "pointer" | "keyboard") => {
    await page.evaluate(() => {
      window.addEventListener(
        "click",
        () => {
          document.body.dataset.swaps = String(
            document.getAnimations().filter((a) => a.id === "reorder").length,
          );
        },
        { once: true },
      );
    });
    if (input === "pointer") await button(page, "Move AI up").click();
    else await button(page, "Move AI down").press("Enter");
    return Number(await page.locator("body").getAttribute("data-swaps"));
  };
  expect(await countSwaps("pointer")).toBe(reduced ? 0 : 4);
  await expect(page.locator(".subject").first()).toContainText("AI");
  expect(await countSwaps("keyboard")).toBe(0);
  await expect(page.locator(".subject").first()).toContainText("System Design");
  await button(page, "Start session").press("Enter");
  await button(page, "Reveal answer").press("Enter");
  await expect(page.locator(".answer")).toHaveCSS("transition-duration", "0s");
});
test("tabs keep a clean address across history and reload", async ({
  page,
}) => {
  const address = page.url();
  await button(page, "Library").click();
  await button(page, "Revise").click();
  expect(page.url()).toBe(address);
  await page.goBack();
  await expect(button(page, "Library")).toHaveAttribute("aria-current", "page");
  await page.goForward();
  await expect(button(page, "Revise")).toHaveAttribute("aria-current", "page");
  await page.reload();
  await expect(button(page, "Revise")).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Margin home" }).click();
  await expect(button(page, "Start session")).toBeVisible();
  expect(page.url()).toBe(address);
});
test("typed counts cap at availability, keep focus and restore on reload", async ({
  page,
}) => {
  await button(page, "Focused quiz").click();
  await button(page, "Clear all").click();
  await page.locator(".pick").filter({ hasText: "AWS" }).click();
  await button(page, "AI Practitioner 1 subject").click();
  const input = page.getByLabel("Classification metrics questions");
  await input.fill("25");
  await expect(input).toHaveValue("2");
  await expect(input).toHaveCSS("outline-color", "rgb(210, 45, 24)");
  await expect(page.locator(".meta strong")).toHaveText("2 min");
  await input.fill("");
  await expect(button(page, "Start quiz")).toBeDisabled();
  await input.fill("1");
  await fits(page);
  const center = async (selector: string) =>
    page.locator(selector).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
  const dial = await center(".dial"),
    hub = await center(".dial circle:last-child");
  expect(hub[0]).toBeCloseTo(dial[0], 0);
  expect(hub[1]).toBeCloseTo(dial[1], 0);
  await page.reload();
  await expect(page.locator(".meta small")).toContainText("1 question");
  await expect(input).toHaveValue("1");
  await expect(button(page, "Focused quiz")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
test("confirmation dialogs protect paused sessions and sample progress", async ({
  page,
}, info) => {
  await button(page, "Start session").click();
  await button(page, "Pause").click();
  const start = button(page, "Start new session");
  await start.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Replace paused session?");
  await expect(dialog.getByText("Cancel")).toBeFocused();
  await fits(page);
  await page.screenshot({ path: ".tmp/confirm-" + info.project.name + ".png" });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(start).toBeFocused();
  await expect(button(page, /Resume practice/)).toBeVisible();
  await start.click();
  await dialog.getByText("Start new session").click();
  await expect(button(page, "Reveal answer")).toBeVisible();
  await button(page, "Pause").click();
  await button(page, "Reset sample").click();
  await expect(dialog).toHaveAccessibleName("Reset sample notebook?");
  await dialog.getByText("Cancel").click();
  await expect(button(page, /Resume practice/)).toBeVisible();
  await button(page, "Reset sample").click();
  await dialog.getByText("Reset sample", { exact: true }).click();
  await expect(button(page, "Start session")).toBeVisible();
});
