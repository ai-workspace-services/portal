import { beforeEach, describe, expect, it, vi } from "vitest";

const cookiesMock = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({
  cookies: cookiesMock,
}));
vi.mock("@server/serviceConfig", () => ({
  getAccountServiceApiBaseUrl: () => "https://accounts.example/api/auth",
}));

import { POST } from "./route";

describe("POST /api/auth/subscriptions/refresh", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 when session cookie is missing", async () => {
    cookiesMock.mockResolvedValue({ get: () => undefined });

    const response = await POST();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
  });

  it("forwards refresh request with bearer token and no-store header", async () => {
    cookiesMock.mockResolvedValue({
      get: (name: string) =>
        name === "xc_session" ? { value: "sess-token" } : undefined,
    });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true, syncVersion: 1700000500 }), {
        status: 200,
      }),
    );

    const response = await POST();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      ok: true,
      syncVersion: 1700000500,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://accounts.example/api/auth/subscriptions/refresh",
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        headers: expect.objectContaining({
          Authorization: "Bearer sess-token",
        }),
      }),
    );
  });
});
