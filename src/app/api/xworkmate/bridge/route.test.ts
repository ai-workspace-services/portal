// @vitest-environment node

import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getAccountSession } = vi.hoisted(() => ({
  getAccountSession: vi.fn(),
}));

vi.mock("@/server/account/session", () => ({
  getAccountSession,
}));

vi.mock("@/server/account/requestHost", () => ({
  resolveForwardedHost: () => "console.svc.plus",
}));

vi.mock("@/server/serviceConfig", () => ({
  getAccountServiceApiBaseUrl: () => "https://accounts.svc.plus/api/auth/",
}));

import { GET, POST } from "./route";

function authHeaders(init?: RequestInit): Record<string, string> {
  const headers = new Headers(init?.headers);
  return Object.fromEntries(headers.entries());
}

describe("authenticated xworkmate bridge proxy", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    getAccountSession.mockReset();
  });

  it("rejects unauthenticated ping and RPC", async () => {
    getAccountSession.mockResolvedValue({ token: undefined, user: null });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const ping = await GET(
      new NextRequest("http://localhost/api/xworkmate/bridge?action=ping"),
    );
    const rpc = await POST(
      new NextRequest("http://localhost/api/xworkmate/bridge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method: "session.start", params: {} }),
      }),
    );

    expect(ping.status).toBe(401);
    expect(rpc.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("exchanges the session for a per-user credential and does not use the install token", async () => {
    vi.stubEnv("BRIDGE_AUTH_TOKEN", "install-token");
    vi.stubEnv("AI_WORKSPACE_AUTH_TOKEN", "install-token");
    getAccountSession.mockResolvedValue({
      token: "xc-session-token",
      user: { id: "user-1" },
    });

    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/xworkmate/profile/sync")) {
          expect(authHeaders(init).authorization).toBe(
            "Bearer xc-session-token",
          );
          return Response.json({
            BRIDGE_SERVER_URL: "https://bridge.test",
            bridgeCredential: {
              credentialUuid: "cred-1",
              token: "user-bridge-token",
            },
          });
        }
        if (url === "https://bridge.test/acp/rpc") {
          expect(authHeaders(init).authorization).toBe(
            "Bearer user-bridge-token",
          );
          return Response.json({ jsonrpc: "2.0", result: { success: true } });
        }
        if (url === "https://bridge.test/api/ping") {
          expect(authHeaders(init).authorization).toBe(
            "Bearer user-bridge-token",
          );
          return Response.json({ status: "ok" });
        }
        throw new Error(`unexpected fetch ${url}`);
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const ping = await GET(
      new NextRequest("http://localhost/api/xworkmate/bridge?action=ping"),
    );
    const rpc = await POST(
      new NextRequest("http://localhost/api/xworkmate/bridge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method: "session.start", params: {} }),
      }),
    );

    expect(ping.status).toBe(200);
    expect(rpc.status).toBe(200);
    expect(await rpc.json()).toEqual({
      jsonrpc: "2.0",
      result: { success: true },
    });
    const urls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(urls).toEqual([
      "https://accounts.svc.plus/api/auth/xworkmate/profile/sync",
      "https://bridge.test/api/ping",
      "https://accounts.svc.plus/api/auth/xworkmate/profile/sync",
      "https://bridge.test/acp/rpc",
    ]);
    const bearers = fetchMock.mock.calls.map(
      (call) => authHeaders(call[1] as RequestInit).authorization,
    );
    expect(bearers).not.toContain("Bearer install-token");
    expect(bearers.filter((value) => value === "Bearer user-bridge-token")).toHaveLength(
      2,
    );
  });

  it("maps a thrown Bridge fetch to a structured 502", async () => {
    getAccountSession.mockResolvedValue({
      token: "xc-session-token",
      user: { id: "user-1" },
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/xworkmate/profile/sync")) {
        return Response.json({
          BRIDGE_SERVER_URL: "https://xworkmate-bridge.svc.plus",
          bridgeCredential: { token: "user-bridge-token" },
        });
      }
      if (url === "https://xworkmate-bridge.svc.plus/api/ping") {
        throw new TypeError("fetch failed");
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const ping = await GET(
      new NextRequest("http://localhost/api/xworkmate/bridge?action=ping"),
    );
    expect(ping.status).toBe(502);
    const body = await ping.json();
    expect(body.error.code).toBe("bridge_unreachable");
    expect(body.error.message).toContain("xworkmate-bridge.svc.plus");
    expect(JSON.stringify(body)).not.toContain("user-bridge-token");
  });
});
