import { expect, test } from "vitest";
import { addPack, parsePack } from "../lib/pack";
import original from "../samples/rag.json";
import follow from "../samples/follow-up.json";
import cache from "../samples/cache.json";
import aws from "../samples/aws.json";
test("validates all boards and appends variants once", () => {
  const library = [cache, original, aws].map(parsePack);
  const result = addPack(library, parsePack(follow));
  expect(result[1].cards[0].questions).toHaveLength(2);
  expect(() => addPack(result, parsePack(follow))).toThrow("already");
  expect(library[1].cards[0].questions).toHaveLength(1);
});
test("follow-ups cannot give credit for details that did not exist at review time", () => {
  const edited = structuredClone(follow);
  edited.cards[0].details.push({ id: "new", text: "A new point" });
  expect(() => addPack([parsePack(original)], parsePack(edited))).toThrow(
    "changed",
  );
});
test("rejects ambiguous questions, unsafe links, dangling targets and rewritten IDs", () => {
  const broken = structuredClone(original);
  broken.cards[0].questions[0].target = "missing";
  expect(() => parsePack(broken)).toThrow();
  expect(() =>
    parsePack({ ...cache, source: "javascript:alert(1)" }),
  ).toThrow();
  expect(() => parsePack({ ...cache, links: [] })).toThrow();
  expect(() =>
    addPack(
      [parsePack(original)],
      parsePack({ ...original, lesson: "change" }),
    ),
  ).toThrow("changed");
});
