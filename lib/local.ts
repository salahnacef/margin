import { fresh, inspect, type Study } from "./study";
import { delta, type Snapshot } from "./snapshot";

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("margin-notebook", 1);
    request.onupgradeneeded = () => {
      for (const key of ["settings", "lessons", "answers"])
        request.result.createObjectStore(key);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
const stores = ["settings", "lessons", "answers"];
export async function readLocal(): Promise<Snapshot> {
  const db = await open();
  const tx = db.transaction(stores, "readonly");
  const meta = tx.objectStore("settings").get("current");
  const lessons = tx.objectStore("lessons").getAll();
  const answers = tx.objectStore("answers").getAll();
  db.close();
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
  if (meta.result)
    return {
      revision: meta.result.revision,
      study: inspect({
        ...meta.result.state,
        packs: lessons.result,
        history: answers.result,
      }),
    };
  // Preserve the v1 source untouched until the copy commits, and for rollback.
  const legacy = localStorage.getItem("margin-local-1");
  const empty = { revision: 0, study: fresh() };
  if (!legacy) return empty;
  const study = inspect(JSON.parse(legacy));
  await writeLocal(empty, study);
  return { revision: 1, study };
}
export async function writeLocal(base: Snapshot, next: Study) {
  const d = delta(base, next);
  const db = await open();
  return new Promise<number>((resolve, reject) => {
    const tx = db.transaction(stores, "readwrite");
    db.close();
    const settings = tx.objectStore("settings"),
      answers = tx.objectStore("answers"),
      lessons = tx.objectStore("lessons");
    tx.oncomplete = () => resolve(base.revision + 1);
    tx.onabort = () => reject(tx.error ?? Error("Stale revision"));
    const current = settings.get("current");
    current.onsuccess = () => {
      if ((current.result?.revision ?? 0) !== base.revision) {
        tx.abort();
        return;
      }
      if (d.packs) {
        lessons.clear();
        d.packs.forEach((p, i) => lessons.put(p, i));
      }
      if (!d.from) answers.clear();
      d.append.forEach((a, i) => answers.add(a, d.from + i));
      settings.put({ revision: base.revision + 1, state: d.state }, "current");
    };
  });
}
