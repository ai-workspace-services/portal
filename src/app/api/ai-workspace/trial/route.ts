import type { NextRequest } from "next/server";

import { getAccountSession } from "@server/account/session";
import { expiredTrialCookieHeader } from "@server/ai-workspace/trial";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_BRIDGE_SERVER_URL = "https://xworkmate-bridge.svc.plus";

function bridgeServerUrl(): string {
  return (
    process.env.BRIDGE_SERVER_URL?.trim().replace(/\/+$/, "") ||
    DEFAULT_BRIDGE_SERVER_URL
  );
}

function bridgeHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers({
    Accept: "application/json",
    "Content-Type": "application/json",
  });
  const token = process.env.BRIDGE_AUTH_TOKEN?.trim();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (extra) {
    new Headers(extra).forEach((value, key) => headers.set(key, value));
  }
  return headers;
}

function jsonError(
  message: string,
  status: number,
  code = "unauthorized",
): Response {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Set-Cookie": expiredTrialCookieHeader(),
  });
  return new Response(JSON.stringify({ error: { code, message } }), {
    status,
    headers,
  });
}

async function requireAccount(request: NextRequest): Promise<boolean> {
  const session = await getAccountSession(request);
  return Boolean(session.user || session.token);
}

async function pingBridge(): Promise<Response> {
  const response = await fetch(`${bridgeServerUrl()}/api/ping`, {
    cache: "no-store",
    headers: bridgeHeaders(),
  });
  const body = await response.text();
  const headers = new Headers({
    "Content-Type": response.headers.get("content-type") ?? "application/json",
    "Set-Cookie": expiredTrialCookieHeader(),
  });
  return new Response(body, {
    status: response.status,
    headers,
  });
}

export async function GET(request: NextRequest): Promise<Response> {
  if (process.env.NEXT_PUBLIC_RUNTIME_ENVIRONMENT === "sit") {
    return Response.json({ error: "bridge_unavailable" }, { status: 503 });
  }
  if (!(await requireAccount(request))) {
    return jsonError("Authentication required.", 401);
  }
  if (request.nextUrl.searchParams.get("action") === "ping") {
    return pingBridge();
  }

  const headers = new Headers({
    "Content-Type": "application/json",
    "Set-Cookie": expiredTrialCookieHeader(),
  });
  return new Response(
    JSON.stringify({
      mode: "account",
      canPersist: true,
      canDownload: true,
      message: "已登录，可保存会话并下载制品。",
    }),
    { headers },
  );
}

export async function POST(request: NextRequest): Promise<Response> {
  if (process.env.NEXT_PUBLIC_RUNTIME_ENVIRONMENT === "sit") {
    return Response.json({ error: "bridge_unavailable" }, { status: 503 });
  }
  if (!(await requireAccount(request))) {
    return jsonError(
      "Authentication required. Guest trial execution is retired.",
      401,
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return jsonError("Invalid JSON body.", 400, "invalid_request");
  }

  const response = await fetch(`${bridgeServerUrl()}/acp/rpc`, {
    method: "POST",
    cache: "no-store",
    headers: bridgeHeaders(),
    body: JSON.stringify(payload),
  });
  const responseBody = await response.text();
  const headers = new Headers({
    "Content-Type": response.headers.get("content-type") ?? "application/json",
    "Set-Cookie": expiredTrialCookieHeader(),
  });
  return new Response(responseBody, {
    status: response.status,
    headers,
  });
}
