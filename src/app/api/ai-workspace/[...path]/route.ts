import { NextRequest } from "next/server";

import {
  isSitRuntime,
  resolveAuthenticatedUserBridge,
  sitBridgeUnavailableResponse,
  userBridgeCredentialErrorResponse,
} from "@/server/xworkmate/bridgeCredential";

const FORWARD_HEADER_NAMES = [
  "accept",
  "accept-language",
  "content-type",
  "user-agent",
  "x-request-id",
  "x-trace-id",
];

type RouteParams = {
  params: Promise<{
    path: string[];
  }>;
};

export async function GET(request: NextRequest, { params }: RouteParams) {
  const resolvedParams = await params;
  return handleProxy(request, resolvedParams);
}
export async function POST(request: NextRequest, { params }: RouteParams) {
  const resolvedParams = await params;
  return handleProxy(request, resolvedParams);
}
export async function PUT(request: NextRequest, { params }: RouteParams) {
  const resolvedParams = await params;
  return handleProxy(request, resolvedParams);
}
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const resolvedParams = await params;
  return handleProxy(request, resolvedParams);
}
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const resolvedParams = await params;
  return handleProxy(request, resolvedParams);
}

async function handleProxy(request: NextRequest, params: { path: string[] }) {
  // No isolated Bridge target is declared for Feature SIT. Do not forward
  // cookies or authorization to the production Bridge.
  if (isSitRuntime()) {
    return sitBridgeUnavailableResponse();
  }
  const resolved = await resolveAuthenticatedUserBridge(request);
  if (!resolved.ok) {
    return userBridgeCredentialErrorResponse(resolved);
  }

  const path = params.path.join("/");
  const search = request.nextUrl.search;
  const targetUrl = `${resolved.target.url}/${path}${search}`;

  const forwardHeaders = new Headers();
  for (const name of FORWARD_HEADER_NAMES) {
    const value = request.headers.get(name);
    if (value) {
      forwardHeaders.set(name, value);
    }
  }
  // Ticket-exchange only: never forward xc_session, incoming Bearer session
  // tokens, or an empty Authorization header to Bridge.
  forwardHeaders.set("Authorization", `Bearer ${resolved.target.token}`);
  forwardHeaders.set("Accept", request.headers.get("accept") ?? "application/json");

  let body: ArrayBuffer | undefined;
  if (!["GET", "HEAD"].includes(request.method.toUpperCase())) {
    body = await request.arrayBuffer();
  }

  try {
    const upstreamResponse = await fetch(targetUrl, {
      method: request.method,
      headers: forwardHeaders,
      body: body ? Buffer.from(body) : undefined,
      cache: "no-store",
      redirect: "manual",
    });

    const responseHeaders = new Headers();
    upstreamResponse.headers.forEach((value, key) => {
      const normalizedKey = key.toLowerCase();
      if (
        [
          "connection",
          "content-encoding",
          "content-length",
          "keep-alive",
          "transfer-encoding",
        ].includes(normalizedKey)
      ) {
        return;
      }
      responseHeaders.set(key, value);
    });

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("AI Workspace Proxy request failed", error);
    return Response.json({ error: "upstream_unreachable" }, { status: 502 });
  }
}
