import { identity, loadStudy, saveStudy } from "../../../lib/server";
import { inspect } from "../../../lib/study";
const response = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(req: Request) {
  const id = await identity(req.headers);
  if (!id) return response({ error: "Sign in again." }, 401);
  return response(await loadStudy(id));
}
export async function PUT(req: Request) {
  const id = await identity(req.headers);
  if (!id) return response({ error: "Sign in again." }, 401);
  if (
    req.headers.get("origin") !==
      new URL(process.env.BETTER_AUTH_URL!).origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return response({ error: "Invalid origin or content type." }, 403);
  const body = await req.text();
  if (Buffer.byteLength(body) > 4000000)
    return response(
      { error: "Library exceeds the sync limit. Download a backup." },
      413,
    );
  let content, revision;
  try {
    const raw = JSON.parse(body);
    revision = raw.revision;
    if (!Number.isSafeInteger(revision) || revision < 0) throw Error();
    content = inspect(raw.study);
  } catch {
    return response({ error: "Invalid study data." }, 400);
  }
  const next = await saveStudy(id, revision, content);
  return next
    ? response({ revision: next })
    : response(
        { error: "Another device saved changes. Reload the latest version." },
        409,
      );
}
