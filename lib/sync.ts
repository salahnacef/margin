import type { FileRequest } from "./imports";
import { delta, type Snapshot } from "./snapshot";
import type { Study } from "./study";

export function sync(base: Snapshot, next: Study, account: string) {
  return upload(account, delta(base, next));
}
export function syncFile(revision: number, file: FileRequest, account: string) {
  return upload(account, { revision, file });
}
export function restore(account: string, backup: Study) {
  return upload(account, { backup }, true);
}
async function upload(account: string, value: unknown, setup = false) {
  const body = JSON.stringify(value);
  const put = (data: string) =>
    fetch(setup ? "/api/study?setup=1" : "/api/study", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-margin-account": account,
      },
      body: data,
    });
  const size = 500000;
  if (body.length <= size) return put(body);
  const batch = crypto.randomUUID();
  let part = 0;
  for (let i = 0; i < body.length;) {
    let end = Math.min(i + size, body.length);
    if (/[\uD800-\uDBFF]/.test(body[end - 1])) end--;
    const response = await put(
      JSON.stringify({ batch, part: part++, body: body.slice(i, end) }),
    );
    if (!response.ok) return response;
    i = end;
  }
  return put(JSON.stringify({ batch, parts: part }));
}
