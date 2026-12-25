import { expect, test } from "vitest";
import {
  fresh,
  start,
  submit,
  needsRecall,
  inspect,
  type Study,
} from "../lib/study";
import { catalog, distribute, plan, reviews, subject } from "../lib/planner";
import { parsePack } from "../lib/pack";
import rag from "../samples/rag.json";
const c = rag.cards[0];
const p = parsePack({
  ...rag,
  links: [],
  cards: [
    {
      ...c,
      questions: Array.from({ length: 20 }, (_, i) => ({
        ...c.questions[0],
        id: "q" + i,
      })),
    },
  ],
});
const s = { ...fresh([p]), counts: { [subject(p)]: 10 } };
const [a, b] = catalog(s)[0].subjects[0].items;
const answer = (
  state: Study,
  item = a,
  guess = false,
  mode: "quiz" | "practice" = "quiz",
) =>
  submit(
    { ...state, run: { ...start(mode, [item]), phase: "choose" } },
    [0, 1],
    guess,
  );
test("balanced allocation exhausts small subjects, rotates ties", () => {
  expect(distribute([1, 20, 20], 10)).toEqual([1, 5, 4]);
  expect(distribute([1, 1, 1], 1, 1)).toEqual([0, 1, 0]);
  expect(distribute([0, 1], 12)).toEqual([0, 1]);
});
test("10 then 15 selects ten new, then mistakes, guesses and confident answers", () => {
  const { items, cards } = plan(s);
  expect(cards).toBe(1);
  let state: Study = { ...s, run: start("quiz", items) };
  for (let i = 0; i < 10; i++)
    state = submit(
      { ...state, run: { ...state.run!, phase: "choose" } },
      i < 3 ? [0] : [0, 1],
      i === 3,
    );
  state = inspect({ ...state, counts: { [subject(p)]: 15 } });
  const next = plan(state).items;
  expect(new Set(next.map((q) => q.q)).size).toBe(15);
  expect(next.map(reviews(state).rank)).toEqual([
    ...Array(10).fill(0),
    1,
    1,
    1,
    2,
    3,
  ]);
});
test("two successes and two absent category completions restore top priority", () => {
  let t = answer(s, a, true);
  expect(reviews(t).rank(a)).toBe(2);
  t = answer(t);
  expect(reviews(t).rank(a)).toBe(2);
  t = answer(t);
  expect(reviews(t).rank(a)).toBe(3);
  t = answer(t, b, true, "practice");
  expect(reviews(t).rank(a)).toBe(3);
  t = submit({ ...t, run: start("quiz", [b, a]) }, [0], false);
  expect(reviews(t).rank(a)).toBe(3);
  t = answer(t, b);
  expect(reviews(t).rank(a)).toBe(0);
  t = answer(t, a, true);
  expect(reviews(t).rank(a)).toBe(2);
});
test("mixed practice records one recall for several questions on the same card", () => {
  const run = start("practice", [a, b]);
  expect(needsRecall(run)).toBe(true);
  const t = submit({ ...s, run: { ...run, phase: "choose" } }, [0], false);
  expect(needsRecall(t.run!)).toBe(false);
  expect(
    submit({ ...t, run: { ...t.run!, phase: "choose" } }, [0], false).history[1]
      .missed,
  ).toBeNull();
});
test("a completed mixed-category session advances each participating category only once", () => {
  const other = parsePack({ ...p, id: "other", course: "Another category" });
  let state: Study = { ...s, packs: [p, other] };
  const [x, y] = catalog(state)[1].subjects[0].items;
  for (const i of [a, x]) state = answer(answer(state, i), i);
  state = answer(state, b);
  state = { ...state, run: start("quiz", [b, y]) };
  state = submit(state, [0, 1], false);
  expect(reviews(state).rank(a)).toBe(3);
  expect(reviews(state).rank(x)).toBe(3);
  state = submit(
    { ...state, run: { ...state.run!, phase: "choose" } },
    [0, 1],
    false,
  );
  expect(reviews(state).rank(a)).toBe(0);
  expect(reviews(state).rank(x)).toBe(3);
  state = answer(state, y, false, "practice");
  expect(reviews(state).rank(x)).toBe(0);
  const last = state.history.at(-1)!;
  expect(() =>
    inspect({ ...state, history: [...state.history, last] }),
  ).toThrow("Repeated submission");
});
test("a wrong answer resets the two distinct successes needed for mastery", () => {
  let state = answer(s, a);
  state = submit({ ...state, run: start("quiz", [a]) }, [0], true);
  expect(reviews(state).rank(a)).toBe(1);
  state = answer(state, a);
  expect(reviews(state).rank(a)).toBe(1);
  state = answer(state, a);
  expect(reviews(state).rank(a)).toBe(3);
});
