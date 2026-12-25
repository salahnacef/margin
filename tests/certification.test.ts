import { test, expect } from "vitest";
import { exportBank, mergeBank } from "../lib/certification";
import rag from "../samples/rag.json";
const bank = {
  version: 2,
  id: "aif",
  title: "AI Practitioner",
  edition: "1",
  lessons: [rag],
};
test("full certification round trips and conflicts never replace history", () => {
  const a = mergeBank([], bank);
  expect(mergeBank(a.packs, exportBank(a.packs, "aif")).changed).toBe(false);
  const updated = structuredClone(bank);
  const qs = updated.lessons[0].cards[0].questions;
  qs.push({ ...qs[0], id: "new", prompt: "A new question" });
  qs[0].prompt = "replacement";
  updated.lessons[0].cards.pop();
  const b = mergeBank(a.packs, updated);
  expect(b.added).toBe(1);
  expect(b.conflicts).toHaveLength(1);
  expect(b.packs[0].cards).toHaveLength(3);
  expect(b.packs[0].cards[0].questions[0]).toEqual(
    a.packs[0].cards[0].questions[0],
  );
  expect(() => mergeBank([], { ...bank, lessons: [rag, rag] })).toThrow();
});
