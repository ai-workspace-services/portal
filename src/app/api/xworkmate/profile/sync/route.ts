import type { NextRequest } from "next/server";

import { getAccountSession } from "@/server/account/session";
import { resolveForwardedHost } from "@/server/account/requestHost";
import {
  resolveUserBridgeCredential,
  userBridgeCredentialErrorResponse,
} from "@/server/xworkmate/bridgeCredential";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<Response> {
  const session = await getAccountSession(request).catch(() => ({
    token: undefined,
    user: null,
  }));
  if (!session.token) {
    return Response.json(
      { error: { code: "unauthorized", message: "Authentication required." } },
      { status: 401 },
    );
  }

  const result = await resolveUserBridgeCredential(
    session.token,
    resolveForwardedHost(request) ?? request.headers.get("host"),
  );
  if (!result.ok) {
    return userBridgeCredentialErrorResponse(result);
  }

  return Response.json(
    {
      BRIDGE_SERVER_URL: result.target.url,
      // Legacy key kept for App clients that still read BRIDGE_AUTH_TOKEN
      // from profile/sync. This is the per-user credential, not the
      // installation environment token.
      BRIDGE_AUTH_TOKEN: result.target.token,
      bridgeCredential: {
        credentialUuid: result.target.credentialUuid,
        token: result.target.token,
      },
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
