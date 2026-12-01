import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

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

import { GET } from "./route";

describe("AI workspace proxy isolation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    getAccountSession.mockReset();
  });

  it("does not send SIT requests or credentials to the production Bridge", async () => {
    vi.stubEnv("NEXT_PUBLIC_RUNTIME_ENVIRONMENT", "sit");
    getAccountSession.mockResolvedValue({
      token: "session-token",
      user: { id: "u1" },
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const request = new NextRequest(
      "https://feature-sit.onwalk.net/api/ai-workspace/tasks",
      {
        headers: { authorization: "Bearer test-token", cookie: "xc_session=abc" },
      },
    );
    const response = await GET(request, {
      params: Promise.resolve({ path: ["tasks"] }),
    });
    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated proxy requests", async () => {
    getAccountSession.mockResolvedValue({ token: undefined, user: null });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const request = new NextRequest(
      "https://console.svc.plus/api/ai-workspace/tasks",
    );
    const response = await GET(request, {
      params: Promise.resolve({ path: ["tasks"] }),
    });
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards the per-user Bridge credential and never the session cookie", async () => {
    vi.stubEnv("BRIDGE_AUTH_TOKEN", "install-token");
    getAccountSession.mockResolvedValue({
      token: "xc-session-token",
      user: { id: "u1" },
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/xworkmate/profile/sync")) {
        return Response.json({
          BRIDGE_SERVER_URL: "https://bridge.test",
          bridgeCredential: { token: "user-bridge-token" },
        });
      }
      if (url === "https://bridge.test/tasks") {
        const headers = new Headers(init?.headers);
        expect(headers.get("authorization")).toBe("Bearer user-bridge-token");
        expect(headers.get("cookie")).toBeNull();
        return Response.json({ ok: true });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const request = new NextRequest(
      "https://console.svc.plus/api/ai-workspace/tasks",
      {
        headers: {
          authorization: "Bearer xc-session-token",
          cookie: "xc_session=xc-session-token",
        },
      },
    );
    const response = await GET(request, {
      params: Promise.resolve({ path: ["tasks"] }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });
});
