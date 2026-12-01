// @vitest-environment node

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getAccountSession } = vi.hoisted(() => ({
  getAccountSession: vi.fn(),
}));

vi.mock("@server/account/session", () => ({
  getAccountSession,
}));

import { GET, POST } from "./route";

describe("retired guest trial API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    getAccountSession.mockReset();
  });

  beforeEach(() => {
    getAccountSession.mockResolvedValue({ token: undefined, user: null });
  });

  it("rejects unauthenticated GET and expires leftover trial cookies", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/ai-workspace/trial", {
        headers: { cookie: "xworkmate_trial=stale-token" },
      }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie") ?? "").toMatch(
      /xworkmate_trial=;.*Max-Age=0/,
    );
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "unauthorized" },
    });
  });

  it("rejects unauthenticated POST even when a trial cookie is present", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new NextRequest("http://localhost/api/ai-workspace/trial", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          cookie: "xworkmate_trial=stale-token",
        },
        body: JSON.stringify({
          method: "session.start",
          params: { prompt: "hello" },
        }),
      }),
    );

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("allows authenticated GET status without issuing a trial cookie", async () => {
    getAccountSession.mockResolvedValue({
      token: "account-token",
      user: { id: "u1" },
    });

    const response = await GET(
      new NextRequest("http://localhost/api/ai-workspace/trial"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      mode: "account",
      canPersist: true,
    });
    expect(response.headers.get("set-cookie") ?? "").toMatch(
      /xworkmate_trial=;.*Max-Age=0/,
    );
  });
});
