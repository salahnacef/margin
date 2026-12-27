import { emailEnabled } from "../../../lib/managed";
import {
  configured,
  googleEnabled,
  server,
  signedInUser,
} from "../../../lib/server";
import { getProfile, chooseName, finishSetup } from "../../../lib/profile";
import { checkWorkspace, privateJson } from "../../../lib/access";
import { z } from "zod";
import { displayName } from "../../../lib/recovery";
export async function GET(req: Request) {
  if (!configured()) return privateJson({ state: "unavailable" });
  try {
    const user = await signedInUser(req.headers);
    if (!user)
      return privateJson({
        state: "guest",
        google: googleEnabled(),
        email: emailEnabled(),
      });
    const profile = await getProfile(server().db, user.id);
    return privateJson({
      state: "member",
      google: googleEnabled(),
      emailEnabled: emailEnabled(),
      id: user.id,
      email: user.email,
      name: profile?.name ?? null,
      ready: profile?.ready ?? false,
    });
  } catch {
    return privateJson({ error: "Could not load your account." }, 503);
  }
}
const action = z.union([
  z.strictObject({ name: displayName }),
  z.strictObject({ skip: z.literal(true) }),
]);
export async function POST(req: Request) {
  try {
    const user = await signedInUser(req.headers);
    const denied = checkWorkspace(req, user?.id ?? null);
    if (denied || !user) return denied!;
    const input = action.parse(await req.json());
    if ("name" in input) await chooseName(server().db, user.id, input.name);
    else if (!(await finishSetup(server().db, user.id)))
      return privateJson({ error: "Setup changed. Reload your account." }, 409);
    return privateJson({ ok: true });
  } catch (e) {
    if (e instanceof SyntaxError || e instanceof z.ZodError)
      return privateJson({ error: "Check the submitted details." }, 400);
    return privateJson({ error: "Could not save your profile." }, 503);
  }
}
