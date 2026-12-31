import { checkChoices } from "../lib/variety";
import { test, expect } from "vitest";
import bank from "../certifications/AWS-AI-Practitioner.json";
import { mergeBank, exportBank } from "../lib/certification";
import { catalog, plan } from "../lib/planner";
import { fresh, correct, lookup } from "../lib/study";

test("AWS edition has distinct sourced scenarios and all AIF-C01 objectives", () => {
  const { packs, added } = mergeBank([], bank);
  checkChoices(packs);
  expect(packs.length).toBeGreaterThanOrEqual(41);
  expect(exportBank(packs, bank.id)).toEqual(bank);
  expect(mergeBank(packs, bank).duplicates).toBe(added);
  const state = fresh(packs);
  const groups = catalog(state);
  const counts = Object.fromEntries(
    groups.flatMap((g) => g.subjects.map((x) => [x.id, x.items.length])),
  );
  const { items } = plan({ ...state, counts });
  expect(items.length).toBe(added);
  const tasks = new Set<string>(),
    prompts = new Set<string>(),
    widths = new Set<number>();
  for (const item of items) {
    const { question: q } = lookup(packs, item);
    const answers = item.order.filter((i) => q.options[i].correct);
    expect(correct(q, answers)).toBe(true);
    expect(correct(q, item.order)).toBe(false);
    expect(q.options.length).toBe(answers.length === 1 ? 4 : 5);
    widths.add(answers.length);
    q.tasks!.forEach((t) => tasks.add(t));
    expect(q.references!.length).toBeGreaterThan(1);
    for (const url of q.references!)
      expect(new URL(url).hostname).toBe("docs.aws.amazon.com");
    prompts.add(q.prompt.toLowerCase().replace(/\W+/g, " "));
  }
  expect(prompts.size).toBe(added);
  expect([...tasks].sort()).toEqual(
    "1.1 1.2 1.3 2.1 2.2 2.3 3.1 3.2 3.3 3.4 4.1 4.2 5.1 5.2".split(" "),
  );
  expect([...widths].sort()).toEqual([1, 2]);
});
