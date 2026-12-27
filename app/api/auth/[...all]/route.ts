import { managed, configured } from "../../../../lib/managed";
import { privateJson } from "../../../../lib/access";

export const runtime = "nodejs";
type Context = { params: Promise<{ all: string[] }> };

async function handle(request: Request, { params }: Context) {
  const path = (await params).all;
  const route = path.join("/");
  const social = route === "sign-in/social";
  const allowed =
    request.method === "GET"
      ? route === "get-session"
      : social || route === "sign-out";
  if (!allowed || path.some((part) => part.includes("/")))
    return privateJson({ error: "Not found." }, 404);
  if (!configured())
    return privateJson({ error: "Sign-in is unavailable." }, 503);
  if (request.method === "POST") {
    const origin = new URL(process.env.BETTER_AUTH_URL!).origin;
    if (request.headers.get("origin") !== origin)
      return privateJson({ error: "Invalid origin." }, 403);
    if (social) {
      const body = await request
        .clone()
        .json()
        .catch(() => null);
      if (
        body?.provider !== "google" ||
        body.callbackURL !== origin + "/" ||
        body.errorCallbackURL !== origin + "/?error=1" ||
        body.idToken ||
        body.newUserCallbackURL
      )
        return privateJson({ error: "Use Google sign-in." }, 400);
    }
  }
  const handlers = (await managed()).handler();
  return handlers[request.method === "GET" ? "GET" : "POST"](request, {
    params: Promise.resolve({ path }),
  });
}
export { handle as GET, handle as POST };
