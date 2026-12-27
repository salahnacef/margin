import { googleEnabled, server } from "../../../../lib/server";
import { emailEnabled, managed, managedCookie } from "../../../../lib/managed";
import { privateJson } from "../../../../lib/access";

export const runtime = "nodejs";
type Context = { params: Promise<{ all: string[] }> };

// Keep the existing Google callback and cookies. Only the email endpoints
// are proxied to Neon, with the path parameter expected by the Next SDK.
async function handle(request: Request, { params }: Context) {
  const path = (await params).all;
  const key = path.join("/");
  const email = emailEnabled();
  const google = googleEnabled();
  const useManaged =
    key === "sign-up/email" ||
    key === "sign-in/email" ||
    (["get-session", "sign-out"].includes(key) &&
      (!google || managedCookie(request.headers)));
  if (useManaged && email) {
    if (path.some((segment) => !segment || segment.includes("/")))
      return privateJson({ error: "Invalid path." }, 400);
    if (
      request.method === "POST" &&
      request.headers.get("origin") !==
        new URL(process.env.BETTER_AUTH_URL!).origin
    )
      return privateJson({ error: "Invalid origin." }, 403);
    const handlers = (await managed()).handler();
    return handlers[request.method === "GET" ? "GET" : "POST"](request, {
      params: Promise.resolve({ path }),
    });
  }
  if (!useManaged && google) return server().auth!.handler(request);
  return privateJson({ error: "Sign-in is unavailable." }, 503);
}
export { handle as GET, handle as POST };
