import { expect, test } from "vitest";
import { fresh, submit, start, practice } from "../lib/study";
import { applyChange, delta } from "../lib/snapshot";
import { parsePack } from "../lib/pack";
import rag from "../samples/rag.json";
test("an answer sends no library and cannot apply to another revision", () => {
  const study = fresh([parsePack(rag)]);
  const base = { study, revision: 7 };
  const next = submit(
    { ...study, run: start("quiz", practice(study, study.topics)) },
    [0],
    false,
  );
  const d = delta(base, next);
  expect(d.packs).toBeUndefined();
  expect(d.append.length).toBe(1);
  expect(applyChange(base, d)).toEqual(next);
  expect(() => applyChange({ ...base, revision: 8 }, d)).toThrow();
});
