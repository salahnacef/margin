export function privateJson(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export function checkWorkspace(req: Request, id: string | null) {
  if (!id) return privateJson({ error: "Sign in again." }, 401);
  // A marker can reject a stale tab. Only the server session can authorize it.
  if (req.headers.get("x-margin-account") !== id)
    return privateJson({ error: "Account changed." }, 403);
  if (
    req.method !== "GET" &&
    (req.headers.get("origin") !==
      new URL(process.env.BETTER_AUTH_URL!).origin ||
      req.headers.get("content-type")?.split(";")[0] !== "application/json")
  )
    return privateJson({ error: "Invalid request." }, 403);
}
