import { expect, test } from "vitest";
import { fresh, practice, start, submit } from "../lib/study";
import { parsePack } from "../lib/pack";
import rag from "../samples/rag.json";
import { csv } from "../lib/files";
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
