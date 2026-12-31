import { previewFile, type FileRequest } from "./imports";
import { inspect, type Study } from "./study";
export type Snapshot = { revision: number; study: Study };
export type Change = {
  revision: number;
  state: Omit<Study, "packs" | "history">;
  packs?: Study["packs"];
  from: number;
  append: Study["history"];
};
export function delta(base: Snapshot, next: Study): Change {
  const { packs, history, ...state } = next;
  const old = base.study.history;
  const from =
    old.length <= history.length && old.every((a, i) => a === history[i])
      ? old.length
      : 0;
  return {
    revision: base.revision,
    state,
    from,
    append: history.slice(from),
    ...(packs !== base.study.packs ? { packs } : {}),
  };
}
export type Write = Change | { revision: number; file: FileRequest };
export function applyChange(base: Snapshot, d: Write) {
  if ("file" in d) {
    if (base.revision !== d.revision) throw Error("Stale import");
    const result = previewFile(base.study, d.file.data);
    if (result.action !== d.file.action)
      throw Error("Import confirmation changed");
    return inspect(result.next);
  }
  if (
    base.revision !== d.revision ||
    (d.from !== 0 && d.from !== base.study.history.length)
  )
    throw Error("Stale revision");
  return inspect({
    ...d.state,
    packs: d.packs ?? base.study.packs,
    history: [...base.study.history.slice(0, d.from), ...d.append],
  });
}
