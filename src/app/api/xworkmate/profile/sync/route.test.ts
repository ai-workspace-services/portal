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

describe("GET /api/xworkmate/profile/sync", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    getAccountSession.mockReset();
  });

  it("rejects unauthenticated requests without calling Accounts", async () => {
    getAccountSession.mockResolvedValue({ token: undefined, user: null });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(
      new NextRequest("https://console.svc.plus/api/xworkmate/profile/sync"),
    );

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("exchanges the Accounts session for a per-user Bridge credential", async () => {
    getAccountSession.mockResolvedValue({
      token: "xc-session-token",
      user: { id: "user-1" },
    });
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(
        "https://accounts.svc.plus/api/auth/xworkmate/profile/sync",
      );
      expect(init?.headers).toMatchObject({
        Authorization: "Bearer xc-session-token",
      });
      return Response.json({
        BRIDGE_SERVER_URL: "https://xworkmate-bridge.svc.plus",
        BRIDGE_AUTH_TOKEN: "legacy-user-token",
        bridgeCredential: {
          credentialUuid: "cred-1",
          token: "user-bridge-token",
        },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(
      new NextRequest("https://console.svc.plus/api/xworkmate/profile/sync"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.BRIDGE_SERVER_URL).toBe("https://xworkmate-bridge.svc.plus");
    expect(body.bridgeCredential.token).toBe("user-bridge-token");
    expect(body.BRIDGE_AUTH_TOKEN).toBe("user-bridge-token");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
