// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchUserBridge } from "./userBridgeFetch";

describe("fetchUserBridge", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("forwards a successful Bridge response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: "ok" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const response = await fetchUserBridge("https://bridge.example/api/ping", {
      cache: "no-store",
    });
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "ok" });
  });

  it("maps a DNS or TLS failure to 502 without exposing the full URL", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new TypeError("fetch failed")),
    );

    const response = await fetchUserBridge(
      "https://xworkmate-bridge.svc.plus/api/ping?token=should-not-leak",
      { cache: "no-store" },
    );
    expect(response.status).toBe(502);
    const body = await response.json();
    expect(body.error.code).toBe("bridge_unreachable");
    expect(body.error.message).toContain("xworkmate-bridge.svc.plus");
    expect(JSON.stringify(body)).not.toContain("should-not-leak");
    expect(JSON.stringify(body)).not.toContain("/api/ping");
  });
});
