import type { NextRequest } from "next/server";

import {
  isSitRuntime,
  resolveAuthenticatedUserBridge,
  sitBridgeUnavailableResponse,
  userBridgeCredentialErrorResponse,
  type ResolvedUserBridgeTarget,
} from "@/server/xworkmate/bridgeCredential";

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

  const response = await fetch(`${resolved.target.url}/api/ping`, {
    cache: "no-store",
    headers: bridgeHeaders(resolved.target.token),
  });
  const body = await response.text();

  return new Response(body, {
    status: response.status,
    headers: {
      "Content-Type":
        response.headers.get("content-type") ?? "application/json",
    },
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

  const response = await fetch(`${resolved.target.url}/acp/rpc`, {
    method: "POST",
    cache: "no-store",
    headers: bridgeHeaders(resolved.target.token),
    body: JSON.stringify(payload),
  });
  const body = await response.text();

  return new Response(body, {
    status: response.status,
    headers: {
      "Content-Type":
        response.headers.get("content-type") ?? "application/json",
    },
  });
}
