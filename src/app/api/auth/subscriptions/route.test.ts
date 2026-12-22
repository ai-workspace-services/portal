import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const cookieGet = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: cookieGet,
  })),
}));

vi.mock("@server/serviceConfig", () => ({
  getAccountServiceApiBaseUrl: () => "https://accounts.example.test/api/auth",
}));

import { GET } from "./route";

describe("GET /api/auth/subscriptions", () => {
  beforeEach(() => {
    cookieGet.mockReset();
    vi.restoreAllMocks();
  });

  it("returns 401 with Cache-Control: no-store when unauthenticated", async () => {
    cookieGet.mockReturnValue(undefined);
    const req = new NextRequest("https://console.example.test/api/auth/subscriptions");
    const res = await GET(req);
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("forwards upstream subscriptions with cache: no-store and Cache-Control: no-store", async () => {
    cookieGet.mockReturnValue({ value: "session-token" });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          subscriptions: [{ provider: "apple", planId: "PLUS", status: "active" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    const req = new NextRequest("https://console.example.test/api/auth/subscriptions");
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://accounts.example.test/api/auth/subscriptions",
      expect.objectContaining({
        method: "GET",
        cache: "no-store",
        headers: expect.objectContaining({
          Authorization: "Bearer session-token",
        }),
      }),
    );
    expect(await res.json()).toEqual({
      subscriptions: [{ provider: "apple", planId: "PLUS", status: "active" }],
    });
  });
});
