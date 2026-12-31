import { expect, test } from "vitest";
import { parsePack } from "../lib/pack";
import { checkChoices, ImportIssues } from "../lib/variety";
import { exportBank, mergeBank } from "../lib/certification";
import rag from "../samples/rag.json";
function lesson(name: string, ids: string[]) {
  const p = parsePack({
    ...rag,
    id: name,
    subject: "Retrieval",
    cards: [rag.cards[0]],
  });
  const q = p.cards[0].questions[0];
  q.options.forEach((o, i) => {
    o.conceptId = ids[i];
    o.text = name + " " + i;
  });
  return p;
}
test("checks all options across cards and lessons, including multi-select and reordered paraphrases", () => {
  const a = lesson("first", ["one", "two", "three"]);
  const b = lesson("second", ["three", "four", "five"]);
  expect(() => checkChoices([a, b])).not.toThrow();
  const c = lesson("third", ["three", "two", "one"]);
  expect(() => checkChoices([a, { ...c, subject: "Another" }])).not.toThrow();
  try {
    checkChoices([a, b, c]);
    throw Error("Expected rejection");
  } catch (e) {
    expect(e).toBeInstanceOf(ImportIssues);
    expect((e as ImportIssues).issues).toHaveLength(1);
    expect((e as ImportIssues).issues[0]).toMatch(
      /first.*third.*one, three, two/,
    );
  }
  const d = lesson("fourth", ["two", "fresh", "three"]);
  expect(() => checkChoices([a, d])).toThrow(ImportIssues);
});
test("legacy data can load but missing, invalid or repeated IDs fail new import checks", () => {
  for (const ids of [[], ["one", "two", "!"], ["one", "one", "two"]]) {
    const p = lesson("bank", ids);
    expect(() => checkChoices([p])).toThrow(ImportIssues);
  }
});
test("concept IDs round trip through certification JSON", () => {
  const bank = {
    version: 2,
    id: "test",
    title: "Test",
    edition: "1",
    lessons: [lesson("bank", ["one", "two", "three"])],
  };
  expect(exportBank(mergeBank([], bank).packs, "test")).toEqual(bank);
});
