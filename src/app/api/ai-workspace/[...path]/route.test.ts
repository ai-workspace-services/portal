import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/server/account/session", () => ({
  getAccountSession: vi.fn(async (request: NextRequest) => {
    const token = request.headers
      .get("authorization")
      ?.replace(/^Bearer\s+/i, "")
      .trim();
    return token
      ? { token, user: { id: "u1" } }
      : { token: undefined, user: null };
  }),
}));

import { GET } from "./route";

describe("AI workspace proxy isolation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("does not send SIT requests or credentials to the production Bridge", async () => {
    vi.stubEnv("NEXT_PUBLIC_RUNTIME_ENVIRONMENT", "sit");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const request = new NextRequest(
      "https://feature-sit.onwalk.net/api/ai-workspace/tasks",
      {
        headers: { authorization: "Bearer test-token" },
      },
    );
    const response = await GET(request, {
      params: Promise.resolve({ path: ["tasks"] }),
    });
    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated proxy requests", async () => {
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
});
