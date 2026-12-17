import { configured, server } from "../../../../lib/server";
export const runtime = "nodejs";
function handle(request: Request) {
  if (!configured())
    return Response.json({ error: "Sign-in is unavailable." }, { status: 503 });
  return server().auth.handler(request);
}
export { handle as GET, handle as POST };
