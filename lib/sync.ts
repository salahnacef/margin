import { delta, type Snapshot } from "./snapshot";
import type { Study } from "./study";
export async function sync(base: Snapshot, next: Study) {
  const body = JSON.stringify(delta(base, next));
  const put = (data: string) =>
    fetch("/api/study", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: data,
    });
  const size = 500000;
  if (body.length <= size) return put(body);
  const batch = crypto.randomUUID();
  // Split at UTF-16 boundaries without separating surrogate pairs.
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
