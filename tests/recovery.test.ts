import { expect, test } from "vitest";
import { fresh, start, submit, type Study } from "../lib/study";
import { parsePack } from "../lib/pack";
import { plan, reviews } from "../lib/planner";
import {
  displayName,
  hasMaterial,
  readBackup,
  recoverNotebook,
} from "../lib/recovery";
import aws from "../certifications/AWS-AI-Practitioner.json";
import { mergeBank } from "../lib/certification";
import rag from "../samples/rag.json";
test("upgrade removes a mixed draft exactly once, keeping scores without recording completion", () => {
  const s = fresh(mergeBank([], aws).packs);
  const items = plan(s).items.slice(0, 10);
  let state: Study = { ...s, quiz: false, run: start("practice", items) };
  for (let i = 0; i < 3; i++)
    state = submit(
      { ...state, run: { ...state.run!, phase: "choose" } },
      [0],
      false,
    );
  const restored = readBackup(JSON.parse(JSON.stringify(state)));
  expect(restored.run).toBeNull();
  expect(restored.history).toEqual(state.history);
  expect(restored.packs).toEqual(state.packs);
  expect(reviews(restored).turns.size).toBe(0);
  expect(recoverNotebook(restored)).toEqual(restored);
  expect(state.run!.answers).toHaveLength(3);
});
test("private backup preserves quiz position, choice order, draft and guess", () => {
  const s = fresh([parsePack(rag)]);
  const state = submit({ ...s, run: start("quiz", plan(s).items) }, [0], true);
  const current = {
    ...state,
    run: { ...state.run!, phase: "choose", draft: [1], guess: true },
  };
  expect(readBackup(JSON.parse(JSON.stringify(current)))).toEqual(current);
  expect(() => readBackup(aws)).toThrow(/Import JSON/);
  expect(() => readBackup({ ...current, history: [] })).toThrow();
  expect(hasMaterial(fresh())).toBe(false);
  expect(() => readBackup(fresh())).toThrow();
});
test("chosen names support international characters, with no silent defaults", () => {
  expect(displayName.parse("  صلاح  ")).toBe("صلاح");
  for (const bad of ["  ", "a\nb", "x".repeat(81)])
    expect(displayName.safeParse(bad).success).toBe(false);
});
