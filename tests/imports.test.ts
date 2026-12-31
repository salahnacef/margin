import { applyChange } from "../lib/snapshot";
import { test, expect } from "vitest";
import { previewFile } from "../lib/imports";
import { fresh, start, submit, inspect } from "../lib/study";
import { plan } from "../lib/planner";
import { parsePack } from "../lib/pack";
import { ImportIssues } from "../lib/variety";
import { mergeBank } from "../lib/certification";
import rag from "../samples/rag.json";
import aws from "../certifications/AWS-AI-Practitioner.json";
function labeled() {
  const p = parsePack(rag);
  p.cards.forEach((c) =>
    c.questions.forEach((q) =>
      q.options.forEach((o, i) => (o.conceptId = c.id + "-" + i)),
    ),
  );
  return p;
}
test("a conflicting addition rejects the entire file even when the conflict spans lessons", () => {
  const a = labeled();
  const s = fresh([a]);
  const additions = Array.from({ length: 100 }, (_, i) => ({
    ...a,
    id: "lesson-" + i,
    lesson: "Topic " + i,
  }));
  additions[99].lesson = a.lesson;
  const bank = {
    version: 2,
    id: "test",
    edition: "1",
    title: "Test",
    lessons: [a],
  };
  const stored = previewFile(fresh(), bank).next;
  expect(() => previewFile(stored, { ...bank, lessons: additions })).toThrow(
    ImportIssues,
  );
  expect(stored.packs).toHaveLength(1);
  expect(() => previewFile(s, additions[99])).toThrow(ImportIssues);
  expect(previewFile(s, additions[0]).next.packs).toHaveLength(2);
});
test("only labels may change on an unlabeled question and old notebooks remain readable", () => {
  const p = labeled();
  p.cards.forEach((c) =>
    c.questions.forEach((q) => q.options.forEach((o) => delete o.conceptId)),
  );
  const s = fresh([p]);
  expect(() => previewFile(fresh(), p)).toThrow(ImportIssues);
  expect(previewFile(fresh(), s).next).toEqual(s);
  expect(previewFile(s, labeled()).next.packs[0]).toEqual(labeled());
  const edited = labeled();
  edited.cards[0].questions[0].options.reverse();
  expect(() => previewFile(s, edited)).toThrow();
});
test("AWS replacement preserves other grades, drops affected runs and cannot run twice", () => {
  const bank = {
    ...aws,
    edition: "2",
    lessons: aws.lessons.map((l) => ({
      ...l,
      cards: l.cards.map((c) => ({
        ...c,
        questions: c.questions.slice(0, 1).map((q) => ({
          ...q,
          options: q.options.map((o, i) => ({
            ...o,
            text: c.id + i,
            conceptId: c.id + "-" + i,
          })),
        })),
      })),
    })),
  };
  const old = parsePack(aws.lessons[0]);
  old.cards[0].questions[0].options.forEach((o) => delete o.conceptId);
  const packs = mergeBank([], { ...bank, edition: "1", lessons: [old] }).packs;
  const s = fresh([...packs, labeled()]);
  const items = plan(s).items;
  const a = items.find((i) => i.pack === old.id)!,
    b = items.find((i) => i.pack === "rag")!;
  const paused = submit({ ...s, run: start("quiz", [b, a]) }, [0]);
  expect(() =>
    previewFile(paused, { ...bank, lessons: bank.lessons.slice(1) }),
  ).toThrow(/complete/);
  const result = previewFile(paused, bank);
  expect(result).toMatchObject({
    action: "replace-aws",
    discard: true,
    next: { run: null, history: paused.history },
  });
  expect(previewFile(result.next, bank)).toMatchObject({
    action: "add",
    edition: { changed: false },
  });
  const other = { ...s, run: start("quiz", [b]) };
  expect(previewFile(other, bank).next.run).toEqual(other.run);
  const completed = submit(
    { ...paused, run: { ...paused.run!, phase: "choose" } },
    [0],
  );
  const reset = inspect(previewFile(completed, bank).next);
  expect(reset.history).toHaveLength(1);
  expect(reset.history[0]).toMatchObject({ complete: true, item: b });
  expect(reset.run).toBeNull();
  expect(completed.history[0].complete).toBe(false);
});
test("rebuilds the preview at the saved revision and rejects a different operation", () => {
  const base = { study: fresh(), revision: 2 };
  const file = { action: "lesson" as const, data: labeled() };
  expect(applyChange(base, { revision: 2, file }).packs).toEqual([file.data]);
  expect(() => applyChange(base, { revision: 1, file })).toThrow("Stale");
  expect(() =>
    applyChange(base, {
      revision: 2,
      file: { ...file, action: "replace-aws" },
    }),
  ).toThrow("confirmation");
  const legacy = labeled();
  delete legacy.cards[0].questions[0].options[0].conceptId;
  expect(() =>
    applyChange(base, { revision: 2, file: { ...file, data: legacy } }),
  ).toThrow(ImportIssues);
});
test("malformed concept IDs identify the question and option in lesson and certification files", () => {
  for (const value of [false, null, 123, "a".repeat(81)]) {
    const lesson = labeled();
    const q = lesson.cards[0].questions[0];
    Object.assign(q.options[1], { conceptId: value });
    for (const file of [
      lesson,
      {
        version: 2,
        id: "cert",
        title: "Certification",
        edition: "1",
        lessons: [lesson],
      },
    ]) {
      try {
        previewFile(fresh(), file);
        throw Error("Expected an import issue");
      } catch (e) {
        expect(e).toBeInstanceOf(ImportIssues);
        expect((e as ImportIssues).issues[0]).toContain(q.id + " / option 2");
      }
    }
  }
});
