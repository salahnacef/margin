import { createNeonAuth } from "@neon/auth/next/server";
import { NextResponse } from "next/server";
import { authOptions, configured } from "./lib/managed";

// Neon exchanges the Google verifier on the public landing page. Private API
// handlers independently validate the session, Google identity and owner.
export default configured()
  ? createNeonAuth(authOptions()).middleware({ publicRoutes: ["/"] })
  : function proxy() {
      return NextResponse.next();
    };
export const config = { matcher: ["/"] };
