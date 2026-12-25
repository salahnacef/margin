import { identity, server } from "../../../lib/server";
import {
  readCloud,
  writeCloud,
  InvalidChange,
  stage,
  finishUpload,
  clearUpload,
} from "../../../lib/cloud";
import { z } from "zod";
const response = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(req: Request) {
  const id = await identity(req.headers);
  if (!id) return response({ error: "Sign in again." }, 401);
  const snapshot = await readCloud(server().db, id);
  if (new URL(req.url).searchParams.get("since") === String(snapshot.revision))
    return new Response(null, { status: 204 });
  const data = new TextEncoder().encode(JSON.stringify(snapshot));
  let offset = 0;
  return new Response(
    new ReadableStream({
      pull(controller) {
        if (offset >= data.length) return controller.close();
        controller.enqueue(data.subarray(offset, offset + 65536));
        offset += 65536;
      },
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "private, no-store",
      },
    },
  );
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
  const db = server().db;
  try {
    let d = JSON.parse(body);
    const batch = d?.batch === undefined ? undefined : z.uuid().parse(d.batch);
    if (batch) {
      if (typeof d.body === "string") {
        await stage(db, id, batch, z.int().nonnegative().parse(d.part), d.body);
        return response({ stored: true });
      }
      d = JSON.parse(
        await finishUpload(db, id, batch, z.int().positive().parse(d.parts)),
      );
    }
    if (
      !Number.isSafeInteger(d?.revision) ||
      !Number.isSafeInteger(d.from) ||
      !Array.isArray(d.append)
    )
      throw new InvalidChange();
    const next = await writeCloud(db, id, d);
    if (batch) await clearUpload(db, id, batch).catch(() => {});
    return next
      ? response({ revision: next })
      : response({ error: "Reload the latest version." }, 409);
  } catch (e) {
    if (
      e instanceof InvalidChange ||
      e instanceof SyntaxError ||
      e instanceof z.ZodError
    )
      return response({ error: "Invalid study data." }, 400);
    return response({ error: "Could not save your notebook." }, 503);
  }
}
