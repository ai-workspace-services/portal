export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

import { getAccountSession, userHasRole } from "@server/account/session";
import {
  getConsoleTracingDebugStatus,
  parseTracingTTLMs,
  setConsoleTracingDebugEnabled,
} from "@server/observability";

export type TracingServiceKey = "console" | "accounts" | "billing" | "content";

export interface ServiceTracingItem {
  key: TracingServiceKey;
  service: string;
  reachable: boolean;
  provider: string;
  enabled: boolean;
  defaultEnabled: boolean;
  agentAddr?: string;
  expiresAt?: string;
  remainingSeconds: number;
  error?: string;
}

const VALID_TARGETS = new Set(["all", "console", "accounts", "billing", "content"]);

function getUpstreamBaseUrls(): Record<Exclude<TracingServiceKey, "console">, string | undefined> {
  return {
    accounts: process.env.RUNTIME_AUTH_URL?.trim() || undefined,
    billing: process.env.RUNTIME_BILLING_SERVICE_URL?.trim() || undefined,
    content: process.env.RUNTIME_DOCS_SERVICE_URL?.trim() || undefined,
  };
}

async function requireAdmin(request: NextRequest) {
  const session = await getAccountSession(request);
  if (!session.user || !session.token) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "unauthenticated" }, { status: 401 }),
    };
  }
  const isAdmin = await userHasRole(session.user, ["admin"]);
  if (!isAdmin) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "forbidden_admin_only" }, { status: 403 }),
    };
  }
  return { ok: true as const, user: session.user };
}

async function callInternalServiceTracing(
  key: Exclude<TracingServiceKey, "console">,
  baseUrl: string | undefined,
  method: "GET" | "POST",
  enabled?: boolean,
  ttl?: string,
): Promise<ServiceTracingItem> {
  const defaultName = `web-saas-${key}`;
  if (!baseUrl) {
    return {
      key,
      service: defaultName,
      reachable: false,
      provider: "none",
      enabled: false,
      defaultEnabled: false,
      remainingSeconds: 0,
      error: "upstream_url_not_configured",
    };
  }

  const internalToken = process.env.INTERNAL_SERVICE_TOKEN?.trim() || "";
  const endpoint = new URL("/internal/debug/tracing", baseUrl.replace(/\/+$/, "") + "/");
  if (method === "POST" && typeof enabled === "boolean") {
    endpoint.searchParams.set("enabled", String(enabled));
    if (ttl) {
      endpoint.searchParams.set("ttl", ttl);
    }
  }

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (internalToken) {
      headers.Authorization = `Bearer ${internalToken}`;
    }
    if (method === "POST") {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(endpoint.toString(), {
      method,
      headers,
      body: method === "POST" ? JSON.stringify({ enabled, ttl }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !payload) {
      return {
        key,
        service: defaultName,
        reachable: false,
        provider: "none",
        enabled: false,
        defaultEnabled: false,
        remainingSeconds: 0,
        error:
          (typeof payload?.error === "string" && payload.error) ||
          `upstream_http_${res.status}`,
      };
    }

    return {
      key,
      service: typeof payload.service === "string" ? payload.service : defaultName,
      reachable: true,
      provider: typeof payload.provider === "string" ? payload.provider : "none",
      enabled: Boolean(payload.enabled),
      defaultEnabled: Boolean(payload.defaultEnabled),
      agentAddr: typeof payload.agentAddr === "string" ? payload.agentAddr : undefined,
      expiresAt: typeof payload.expiresAt === "string" ? payload.expiresAt : undefined,
      remainingSeconds:
        typeof payload.remainingSeconds === "number" ? payload.remainingSeconds : 0,
    };
  } catch (err) {
    return {
      key,
      service: defaultName,
      reachable: false,
      provider: "none",
      enabled: false,
      defaultEnabled: false,
      remainingSeconds: 0,
      error: err instanceof Error ? err.message : "upstream_unreachable",
    };
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const consoleStatus = getConsoleTracingDebugStatus();
  const upstreams = getUpstreamBaseUrls();
  const remoteStatuses = await Promise.all(
    (["accounts", "billing", "content"] as const).map((key) =>
      callInternalServiceTracing(key, upstreams[key], "GET"),
    ),
  );

  const services: ServiceTracingItem[] = [
    {
      key: "console",
      reachable: true,
      ...consoleStatus,
    },
    ...remoteStatuses,
  ];

  return NextResponse.json({
    services,
    checkedAt: new Date().toISOString(),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  let body: { target?: string; enabled?: unknown; ttl?: string } = {};
  try {
    body = (await request.json()) as { target?: string; enabled?: unknown; ttl?: string };
  } catch {
    return NextResponse.json({ error: "invalid_json_body" }, { status: 400 });
  }

  const target = (body.target ?? "all").trim().toLowerCase();
  if (!VALID_TARGETS.has(target)) {
    return NextResponse.json({ error: "invalid_target" }, { status: 400 });
  }
  if (typeof body.enabled !== "boolean") {
    return NextResponse.json({ error: "enabled_boolean_required" }, { status: 400 });
  }
  const enabled: boolean = body.enabled;

  const ttl = typeof body.ttl === "string" && body.ttl.trim() ? body.ttl.trim() : "15m";
  if (enabled) {
    try {
      parseTracingTTLMs(ttl);
    } catch {
      return NextResponse.json({ error: "invalid_ttl_format" }, { status: 400 });
    }
  }

  const upstreams = getUpstreamBaseUrls();
  const consoleStatus =
    target === "all" || target === "console"
      ? setConsoleTracingDebugEnabled(enabled, enabled ? ttl : undefined)
      : getConsoleTracingDebugStatus();

  const remoteStatuses = await Promise.all(
    (["accounts", "billing", "content"] as const).map((key) => {
      if (target === "all" || target === key) {
        return callInternalServiceTracing(key, upstreams[key], "POST", enabled, ttl);
      }
      return callInternalServiceTracing(key, upstreams[key], "GET");
    }),
  );

  return NextResponse.json({
    services: [
      {
        key: "console" as const,
        reachable: true,
        ...consoleStatus,
      },
      ...remoteStatuses,
    ],
    updatedAt: new Date().toISOString(),
  });
}
