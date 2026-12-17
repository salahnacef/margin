import { expect, test } from "vitest";
import {
  fresh,
  submit,
  start,
  practice,
  inspect,
  day,
  progress,
  choices,
} from "../lib/study";
import { parsePack } from "../lib/pack";
import rag from "../samples/rag.json";
import cache from "../samples/cache.json";
import aws from "../samples/aws.json";
const s = fresh([cache, rag, aws].map(parsePack));
const item = choices(s).find((c) => c.card.id === "chunks")!.questions[0].item;
function answer(state = s, time = 0, missed: string[] = [], guessed = false) {
  return submit(
    {
      ...state,
      run: { ...start("practice", [item]), phase: "choose", missed },
    },
    [0, 1],
    guessed,
    time,
  );
}
const stats = (state = s) => progress(state).get("rag/chunks/b")!;
test("rotates topics without repeating cards", () => {
  const items = practice(s, ["AI", "AWS", "System Design"]);
  expect(items.map((i) => i.pack)).toEqual([
    "rag",
    "rag",
    "aws",
    "aws",
    "cache",
    "cache",
  ]);
  expect(new Set(items.map((i) => i.card)).size).toBe(6);
});
test("a guess and a missed detail both need later recall", () => {
  const missed = answer(s, 0, ["b"]);
  expect(stats(missed).weak).toBe(true);
  expect(stats(answer(missed, 20)).weak).toBe(true);
  expect(stats(answer(s, 0, [], true)).due).toBe(day);
  expect(stats(answer(missed, day)).weak).toBe(false);
  expect(progress(missed).get("rag/chunks/a")!.due).toBe(3 * day);
});
test("advances on spaced recall only and checks session consistency", () => {
  let state = s,
    now = 0;
  for (const interval of [3, 7, 14, 30, 30]) {
    state = answer(state, now);
    now += interval * day;
    expect(stats(state).due).toBe(now);
  }
  expect(inspect(state)).toEqual(state);
  expect(() => inspect({ ...state, history: [] })).toThrow();
  expect(() => inspect({ ...state, packs: [] })).toThrow();
});
test("partial multi-choice fails and quiz success cannot promote recall", () => {
  const run = start("quiz", [item]);
  const first = submit({ ...s, run }, [0], false, 0);
  expect(stats(first).weak).toBe(true);
  expect(stats(submit({ ...first, run }, [0, 1], false, 2 * day)).weak).toBe(
    true,
  );
});
