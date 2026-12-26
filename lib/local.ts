import { fresh, inspect, type Study } from "./study";
import { type Snapshot } from "./snapshot";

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
  // Recovery is read-only. Keep both versions available for a private backup.
  const legacy = localStorage.getItem("margin-local-1");
  const empty = { revision: 0, study: fresh() };
  if (!legacy) return empty;
  const study = inspect(JSON.parse(legacy));

  return { revision: 1, study };
}

const claimed = "margin-transferred";
export async function previousNotebook(account: string) {
  if (localStorage.getItem(claimed)) return null;
  const { study } = await readLocal();
  return study.packs.length && account ? study : null;
}
export function markTransferred() {
  localStorage.setItem(claimed, "true");
}
