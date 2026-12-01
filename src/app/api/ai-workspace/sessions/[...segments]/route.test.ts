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

import { GET } from "./route";

describe("AI workspace session proxy", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    getAccountSession.mockReset();
  });

  it("does not send the portal session token to Bridge", async () => {
    vi.stubEnv("BRIDGE_AUTH_TOKEN", "install-token");
    vi.stubEnv("AI_WORKSPACE_AUTH_TOKEN", "install-token");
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
      if (url === "https://bridge.test/api/v1/sessions/s-1/events") {
        const headers = new Headers(init?.headers);
        expect(headers.get("authorization")).toBe("Bearer user-bridge-token");
        return Response.json({ events: [] });
      }
      throw new Error(`unexpected fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(
      new NextRequest("https://console.svc.plus/api/ai-workspace/sessions/s-1/events"),
      { params: Promise.resolve({ segments: ["s-1", "events"] }) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ events: [] });
  });

  it("rejects unauthenticated session reads", async () => {
    getAccountSession.mockResolvedValue({ token: undefined, user: null });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await GET(
      new NextRequest("https://console.svc.plus/api/ai-workspace/sessions/s-1/events"),
      { params: Promise.resolve({ segments: ["s-1", "events"] }) },
    );
    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
