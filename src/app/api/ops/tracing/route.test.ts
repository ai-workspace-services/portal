import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockGetAccountSession = vi.fn();
const mockUserHasRole = vi.fn();

vi.mock("@server/account/session", () => ({
  getAccountSession: (...args: unknown[]) => mockGetAccountSession(...args),
  userHasRole: (...args: unknown[]) => mockUserHasRole(...args),
}));

import { GET, POST } from "./route";

describe("/api/ops/tracing admin-only debug toggle route", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.INTERNAL_SERVICE_TOKEN = "internal-secret-token";
    process.env.RUNTIME_AUTH_URL = "http://accounts.internal";
    process.env.RUNTIME_BILLING_SERVICE_URL = "http://billing.internal";
    process.env.RUNTIME_DOCS_SERVICE_URL = "http://content.internal";
    process.env.DD_TRACE_ENABLED = "false";
    process.env.DD_AGENT_HOST = "datakit-service.observability-prod.svc";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it("rejects unauthenticated requests with 401", async () => {
    mockGetAccountSession.mockResolvedValue({ user: null, token: null });
    const req = new NextRequest("http://localhost:3000/api/ops/tracing");
    const res = await GET(req);
    expect(res.status).toBe(401);
  });

  it("rejects non-admin users (including operators) with 403", async () => {
    mockGetAccountSession.mockResolvedValue({
      user: { id: "u-op", role: "operator" },
      token: "session-tok",
    });
    mockUserHasRole.mockResolvedValue(false);
    const req = new NextRequest("http://localhost:3000/api/ops/tracing", {
      method: "POST",
      body: JSON.stringify({ target: "all", enabled: true, ttl: "15m" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mockUserHasRole).toHaveBeenCalledWith(
      { id: "u-op", role: "operator" },
      ["admin"],
    );
  });

  it("allows admin to enable tracing with TTL and fans out Bearer INTERNAL_SERVICE_TOKEN", async () => {
    mockGetAccountSession.mockResolvedValue({
      user: { id: "u-admin", role: "admin" },
      token: "admin-tok",
    });
    mockUserHasRole.mockResolvedValue(true);

    const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe("Bearer internal-secret-token");
      const name = url.includes("accounts")
        ? "web-saas-accounts"
        : url.includes("billing")
          ? "web-saas-billing"
          : "web-saas-content";
      return new Response(
        JSON.stringify({
          service: name,
          provider: "ddtrace",
          enabled: true,
          defaultEnabled: false,
          agentAddr: "datakit-service.observability-prod.svc:9529",
          expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          remainingSeconds: 900,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const req = new NextRequest("http://localhost:3000/api/ops/tracing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target: "all", enabled: true, ttl: "15m" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { services: Array<{ key: string; enabled: boolean }> };
    expect(json.services).toHaveLength(4);
    expect(json.services.every((s) => s.enabled)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
