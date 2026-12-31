import { expect, test } from "vitest";
import {
  correct,
  inspect,
  lookup,
  fresh,
  practice,
  start,
  submit,
} from "../lib/study";
import { reviews, questionId } from "../lib/planner";
import { parsePack } from "../lib/pack";
import rag from "../samples/rag.json";
import { authorPrompt, certCsv, csv } from "../lib/files";
test("exports detail context, separates quiz evidence and protects formula-like values", () => {
  const s = fresh([parsePack({ ...rag, topic: "=SUM(1)" })]);
  const run = start("practice", practice(s, s.topics));
  const state = submit(
    { ...s, run: { ...run, phase: "choose", missed: ["a"] } },
    [0, 1],
    false,
  );
  const full = csv(state);
  expect(full).toContain("'=SUM");
  expect(full).toContain('"missed"');
  expect(full).toContain('"recalled"');
  expect(full).toContain('"card_context"');
  expect(full.match(/""version""/g)).toHaveLength(1);
  expect(csv(state, true).split("\r\n")).toHaveLength(2);
});
test("certification reports separate pending mistakes and recall from all submissions", () => {
  const p = parsePack({
    ...rag,
    certification: "ai",
    topic: '@use, "slides"\nhere',
  });
  let s = fresh([p]);
  const item = practice(s, s.topics)[0];
  const attempt = (guessed: boolean, missed: string[]) => {
    s = submit(
      { ...s, run: { ...start("practice", [item]), phase: "choose", missed } },
      [0, 1],
      guessed,
    );
  };
  attempt(true, ["a"]);
  expect(certCsv(s, "ai", true)).toContain('"guess"');
  expect(certCsv(s, "ai", true)).toContain('"missed recall"');
  expect(certCsv(s, "ai")).toContain('\'@use, ""slides""\nhere');
  attempt(false, []);
  expect(certCsv(s, "ai", true)).not.toContain("missed recall");
  expect(certCsv(s, "ai", true)).toContain('"guess"');
  attempt(false, []);
  expect(certCsv(s, "ai", true).split("\r\n")).toHaveLength(1);
  expect(certCsv(s, "another").split("\r\n")).toHaveLength(1);
  expect(certCsv(s, "ai").split("\r\n")).toHaveLength(4);
});
test("the first upload prompt explains the fields without embedding example lessons", () => {
  expect(authorPrompt).toContain("target");
  expect(authorPrompt).toContain("at most one conceptId");
  expect(authorPrompt).toContain("boolean");
  expect(authorPrompt).not.toContain("{");
  expect(authorPrompt).not.toContain("Cache-aside");
});
test("skip discards the draft, persists incorrect feedback and counts as a weakness", () => {
  const s = fresh([parsePack({ ...rag, certification: "ai" })]);
  const item = practice(s, s.topics)[0];
  const state = { ...s, run: { ...start("quiz", [item]), draft: [0, 1] } };
  expect(() => submit(state, [])).toThrow();
  const next = inspect(submit(state, "skip"));
  expect(next.run).toMatchObject({ phase: "feedback", draft: [] });
  expect(next.history).toHaveLength(1);
  const a = next.history[0];
  expect(a).toMatchObject({ skipped: true, selected: [], complete: true });
  expect(correct(lookup(s.packs, item).question, a.selected)).toBe(false);
  expect(reviews(next).records.get(questionId(item))).toMatchObject({
    weak: "wrong",
    streak: 0,
  });
  expect(csv(next, true)).toContain('"false","true"');
  expect(certCsv(next, "ai", true)).toContain('"wrong"');
  expect(() => submit(next, "skip")).toThrow();
  for (const invalid of [
    { skipped: undefined },
    { selected: [0] },
    { guessed: true },
  ])
    expect(() =>
      inspect({ ...next, run: null, history: [{ ...a, ...invalid }] }),
    ).toThrow();
});
