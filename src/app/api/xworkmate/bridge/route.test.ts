// @vitest-environment node

import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getAccountSession } = vi.hoisted(() => ({
  getAccountSession: vi.fn(),
}));

vi.mock("@/server/account/session", () => ({
  getAccountSession,
}));

import { GET, POST } from "./route";

describe("authenticated xworkmate bridge proxy", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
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
});
