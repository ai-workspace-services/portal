// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

vi.mock("@server/serviceConfig", () => ({
  getAccountServiceApiBaseUrl: () => "http://accounts.internal/api/auth",
}));

const url = "http://localhost:3000/api/auth/oauth/identities";
afterEach(() => vi.unstubAllGlobals());

describe("GET /api/auth/oauth/identities", () => {
  it("requires a session", async () => {
    expect((await GET(new NextRequest(url))).status).toBe(401);
  });

  it("proxies the identities with the session token", async () => {
    const fetching = vi
      .fn()
      .mockResolvedValue(Response.json({ identities: [{ provider: "apple" }] }));
    vi.stubGlobal("fetch", fetching);
    const response = await GET(
      new NextRequest(url, { headers: { cookie: "xc_session=tok" } }),
    );
    expect(fetching.mock.calls[0][0]).toBe(
      "http://accounts.internal/api/auth/oauth/identities",
    );
    expect(fetching.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
    expect(await response.json()).toEqual({ identities: [{ provider: "apple" }] });
  });

  it("falls back to an empty list before backend rollout", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 404 })));
    const response = await GET(
      new NextRequest(url, { headers: { cookie: "xc_session=tok" } }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      identities: [],
      availableProviders: ["github", "google", "apple"],
    });
  });
});
