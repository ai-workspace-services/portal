import type { NextRequest } from "next/server";

import {
  isSitRuntime,
  resolveAuthenticatedUserBridge,
  sitBridgeUnavailableResponse,
  userBridgeCredentialErrorResponse,
  type ResolvedUserBridgeTarget,
} from "@/server/xworkmate/bridgeCredential";
import { fetchUserBridge } from "@/server/xworkmate/userBridgeFetch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status = 500): Response {
  return Response.json({ error: { message } }, { status });
}

function bridgeHeaders(token: string): HeadersInit {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function requireUserBridge(
  request: NextRequest,
): Promise<
  { ok: true; target: ResolvedUserBridgeTarget } | { ok: false; response: Response }
> {
  if (isSitRuntime()) {
    return { ok: false, response: sitBridgeUnavailableResponse() };
  }
  const result = await resolveAuthenticatedUserBridge(request);
  if (!result.ok) {
    return { ok: false, response: userBridgeCredentialErrorResponse(result) };
  }
  return { ok: true, target: result.target };
}

export async function GET(request: NextRequest): Promise<Response> {
  const resolved = await requireUserBridge(request);
  if (!resolved.ok) {
    return resolved.response;
  }
  const action = request.nextUrl.searchParams.get("action") ?? "ping";
  if (action !== "ping") {
    return jsonError("Unsupported xworkmate bridge action.", 400);
  }

  return fetchUserBridge(`${resolved.target.url}/api/ping`, {
    cache: "no-store",
    headers: bridgeHeaders(resolved.target.token),
  });
}

export async function POST(request: NextRequest): Promise<Response> {
  const resolved = await requireUserBridge(request);
  if (!resolved.ok) {
    return resolved.response;
  }
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400);
  }

  return fetchUserBridge(`${resolved.target.url}/acp/rpc`, {
    method: "POST",
    cache: "no-store",
    headers: bridgeHeaders(resolved.target.token),
    body: JSON.stringify(payload),
  });
}
