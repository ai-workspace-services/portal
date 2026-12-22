// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";
import { startBrowserOAuth } from "@/server/account/browserOAuth";

vi.mock("@/server/serviceConfig", () => ({
  getAccountServiceApiBaseUrl: () => "http://accounts.internal/api/auth",
}));

const browserToken = "a".repeat(64);
const enrollmentToken = "b".repeat(64);
const origin = "https://xconnect.svc.plus";
const apiPath = "/api/auth/token/exchange";
const nextURL = "http://0.0.0.0:3000" + apiPath;

function post(
  body: Record<string, string>,
  cookie: string,
  requestOrigin = origin,
) {
  return new NextRequest(nextURL, {
    method: "POST",
    headers: {
      "X-Forwarded-Host": "xconnect.svc.plus",
      origin: requestOrigin,
      cookie,
    },
    body: JSON.stringify(body),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("OAuth on the Portal auth boundary", () => {
  it.each([
    ["google", "accounts.google.com"],
    ["github", "github.com"],
    ["apple", "appleid.apple.com"],
  ])(
    "starts %s with the public origin, invitation and return target",
    async (provider, host) => {
      const fetching = vi.fn().mockResolvedValue(
        new Response(null, {
          status: 307,
          headers: { location: `https://${host}/authorize?state=test` },
        }),
      );
      vi.stubGlobal("fetch", fetching);
      const response = await GET(
        new NextRequest(
          `${nextURL}?provider=${provider}&ref=refcode2026&return_to=%2Freferrals`,
          { headers: { "X-Forwarded-Host": "xconnect.svc.plus" } },
        ),
      );
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(
        `https://${host}/authorize?state=test`,
      );
      const [target, options] = fetching.mock.calls[0];
      expect(target.origin).toBe("http://accounts.internal");
      expect(target.searchParams.get("frontend_url")).toBe(origin);
      expect(target.searchParams.get("ref")).toBe("REFCODE2026");
      expect(target.searchParams.get("return_to")).toBe("/referrals");
      expect(options.redirect).toBe("manual");
      expect(response.cookies.get("xc_oauth_browser")).toMatchObject({
        httpOnly: true,
        secure: true,
        path: apiPath,
        value: options.headers["X-OAuth-Browser-Key"],
      });
    },
  );

  it("forwards mode=link with the session only for account linking", async () => {
    const fetching = vi.fn().mockImplementation(
      async () =>
        new Response(null, {
          status: 307,
          headers: { location: "https://github.com/login/oauth/authorize?x=1" },
        }),
    );
    vi.stubGlobal("fetch", fetching);
    const headers = {
      "X-Forwarded-Host": "xconnect.svc.plus",
      cookie: "xc_session=sess-token",
    };
    const linked = await GET(
      new NextRequest(
        `${nextURL}?provider=github&mode=link&return_to=%2Fpanel`,
        { headers },
      ),
    );
    expect(linked.status).toBe(307);
    const [target, options] = fetching.mock.calls[0];
    expect(target.searchParams.get("mode")).toBe("link");
    expect(options.headers.Authorization).toBe("Bearer sess-token");

    await GET(
      new NextRequest(`${nextURL}?provider=github`, { headers }),
    );
    const [plainTarget, plainOptions] = fetching.mock.calls[1];
    expect(plainTarget.searchParams.has("mode")).toBe(false);
    expect(plainOptions.headers.Authorization).toBeUndefined();
  });

  it("sends unauthenticated link requests to login without calling Accounts", async () => {
    const fetching = vi.fn();
    vi.stubGlobal("fetch", fetching);
    const response = await GET(
      new NextRequest(`${nextURL}?provider=google&mode=link&return_to=%2Fpanel`, {
        headers: { "X-Forwarded-Host": "xconnect.svc.plus" },
      }),
    );
    expect(fetching).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe(
      "https://xconnect.svc.plus/login?redirect=%2Fpanel",
    );
  });

  it("stores the enrollment proof in an HttpOnly cookie without making a session", async () => {
    const fetching = vi.fn().mockResolvedValue(
      Response.json({
        requiresEmailBinding: true,
        enrollmentToken,
        email: "friend@example.test",
      }),
    );
    vi.stubGlobal("fetch", fetching);
    const response = await POST(
      post(
        { exchangeCode: `bind_web_${"c".repeat(64)}` },
        `xc_oauth_browser=${browserToken}`,
      ),
    );
    expect(await response.json()).toEqual({
      requiresEmailBinding: true,
      email: "friend@example.test",
      emailSent: false,
    });
    expect(response.cookies.has("xc_session")).toBe(false);
    expect(response.cookies.get("xc_oauth_enrollment")).toMatchObject({
      value: enrollmentToken,
      httpOnly: true,
      secure: true,
    });
    expect(fetching.mock.calls[0][1].headers["X-OAuth-Browser-Key"]).toBe(
      browserToken,
    );
  });

  it("uses the cookie proof and creates the session only after confirmation", async () => {
    const fetching = vi.fn().mockResolvedValue(
      Response.json({
        token: "confirmed-session",
        expires_in: 300,
        redirectTo: "/referrals",
      }),
    );
    vi.stubGlobal("fetch", fetching);
    const response = await POST(
      post(
        {
          action: "confirm_email",
          code: "123456",
          enrollmentToken: "untrusted",
          referralCode: "untrusted",
        },
        `xc_oauth_enrollment=${enrollmentToken}`,
      ),
    );
    expect(JSON.parse(fetching.mock.calls[0][1].body)).toEqual({
      action: "confirm_email",
      code: "123456",
      enrollment_token: enrollmentToken,
    });
    expect(await response.json()).toEqual({
      success: true,
      redirectTo: "/referrals",
    });
    expect(response.cookies.get("xc_session")?.value).toBe("confirmed-session");
    expect(response.cookies.get("xc_oauth_enrollment")?.maxAge).toBe(0);
  });

  it("rejects cross-origin confirmation before fetching Accounts", async () => {
    const fetching = vi.fn();
    vi.stubGlobal("fetch", fetching);
    const response = await POST(
      post(
        { action: "confirm_email", code: "123456" },
        `xc_oauth_enrollment=${enrollmentToken}`,
        "https://other.example.test",
      ),
    );
    expect(response.status).toBe(403);
    expect(fetching).not.toHaveBeenCalled();
  });

  it.each([
    "https://appleid.apple.com.attacker.test/auth/authorize?state=test",
    "https://evil.example.test/auth/authorize?state=test",
    "http://appleid.apple.com/auth/authorize?state=test",
    "https://user:pass@appleid.apple.com/auth/authorize?state=test",
  ])("rejects spoofed Apple authorization host %s", async (location) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 307,
          headers: { location },
        }),
      ),
    );
    const response = await startBrowserOAuth(
      new NextRequest(`${nextURL}?provider=apple`, {
        headers: { "X-Forwarded-Host": "console.svc.plus" },
      }),
      "apple",
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "oauth_unavailable" });
    expect(response.cookies.has("xc_oauth_browser")).toBe(false);
  });

  it("rejects unknown OAuth providers", async () => {
    const fetching = vi.fn();
    vi.stubGlobal("fetch", fetching);
    const response = await startBrowserOAuth(
      new NextRequest(`${nextURL}?provider=unknown`, {
        headers: { "X-Forwarded-Host": "console.svc.plus" },
      }),
      "unknown",
    );
    expect(response.status).toBe(404);
    expect(fetching).not.toHaveBeenCalled();
  });
});
