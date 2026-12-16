// @vitest-environment node

import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";

import { middleware } from "./middleware";

describe("middleware public route policy", () => {
  it("keeps the campaign public but requires a session for referral records", () => {
    expect(
      middleware(
        new NextRequest("https://console.svc.plus/referral?code=AB12CD34"),
      ),
    ).toBeUndefined();
    const response = middleware(
      new NextRequest("https://console.svc.plus/referrals"),
    );
    expect(response?.headers.get("location")).toContain(
      "/login?redirect=%2Freferrals",
    );
    const authenticated = new NextRequest("https://console.svc.plus/referrals");
    authenticated.cookies.set("xc_session", "test-session");
    const authenticatedResponse = middleware(authenticated);
    expect(authenticatedResponse?.status).toBe(200);
    expect(authenticatedResponse?.headers.get("location")).toBeNull();
    expect(authenticatedResponse?.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow",
    );
  });
  it("keeps homepage public", () => {
    const response = middleware(new NextRequest("https://console.svc.plus/"));

    expect(response).toBeUndefined();
  });

  it("keeps docs routes public", () => {
    const response = middleware(
      new NextRequest("https://console.svc.plus/docs/getting-started"),
    );

    expect(response).toBeUndefined();
  });

  it("keeps services and sub-services pages public", () => {
    const servicesResponse = middleware(
      new NextRequest("https://console.svc.plus/services"),
    );
    const subServicesResponse = middleware(
      new NextRequest("https://console.svc.plus/services/openclaw"),
    );

    expect(servicesResponse).toBeUndefined();
    expect(subServicesResponse).toBeUndefined();
  });

  it("keeps prices and about pages public", () => {
    const pricesResponse = middleware(
      new NextRequest("https://console.svc.plus/prices"),
    );
    const aboutResponse = middleware(
      new NextRequest("https://console.svc.plus/about"),
    );

    expect(pricesResponse).toBeUndefined();
    expect(aboutResponse).toBeUndefined();
  });

  it("keeps products paths public", () => {
    const productsResponse = middleware(
      new NextRequest("https://console.svc.plus/products"),
    );
    const productXconnectResponse = middleware(
      new NextRequest("https://console.svc.plus/products/xconnect"),
    );

    expect(productsResponse).toBeUndefined();
    expect(productXconnectResponse).toBeUndefined();
  });

  it("keeps blogs public", () => {
    const blogsResponse = middleware(
      new NextRequest("https://console.svc.plus/blogs"),
    );

    expect(blogsResponse).toBeUndefined();
  });

  it("redirects panel (User/Admin Console) pages to login when no session cookie exists", () => {
    const response = middleware(
      new NextRequest("https://console.svc.plus/panel?tab=agent"),
    );
    const managementResponse = middleware(
      new NextRequest("https://console.svc.plus/panel/management"),
    );

    expect(response?.status).toBe(307);
    expect(response?.headers.get("location")).toContain(
      "/login?redirect=%2Fpanel%3Ftab%3Dagent",
    );

    expect(managementResponse?.status).toBe(307);
    expect(managementResponse?.headers.get("location")).toContain(
      "/login?redirect=%2Fpanel%2Fmanagement",
    );
  });

  it("allows panel pages when a session cookie exists and marks them noindex", () => {
    const request = new NextRequest("https://console.svc.plus/panel");
    request.cookies.set("xc_session", "token");

    const response = middleware(request);

    expect(response?.status).toBe(200);
    expect(response?.headers.get("location")).toBeNull();
    expect(response?.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it.each([
    "/panel",
    "/panel/management",
    "/admin",
    "/admin/users",
    "/login",
    "/register",
    "/referrals",
    "/internal",
    "/internal/status",
  ])("sets X-Robots-Tag noindex, nofollow on private/auth path %s", (path) => {
    const response = middleware(new NextRequest(`https://xworktech.com${path}`));

    expect(response?.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});

it("redirects /ai-workspace and /xworkmate to login when no session cookie exists", () => {
  const workspace = middleware(
    new NextRequest("https://console.svc.plus/ai-workspace?entry=trial"),
  );
  const conversation = middleware(
    new NextRequest("https://console.svc.plus/ai-workspace/conversation/abc"),
  );
  const xworkmate = middleware(
    new NextRequest("https://console.svc.plus/xworkmate"),
  );

  expect(workspace?.status).toBe(307);
  expect(workspace?.headers.get("location")).toContain(
    "/login?redirect=%2Fai-workspace%3Fentry%3Dtrial",
  );
  expect(conversation?.headers.get("location")).toContain(
    "/login?redirect=%2Fai-workspace%2Fconversation%2Fabc",
  );
  expect(xworkmate?.headers.get("location")).toContain(
    "/login?redirect=%2Fxworkmate",
  );
});

it("allows workspace pages when a session cookie exists", () => {
  const request = new NextRequest("https://console.svc.plus/ai-workspace");
  request.cookies.set("xc_session", "token");
  expect(middleware(request)).toBeUndefined();
});

it("keeps marketing workspace pages public", () => {
  expect(
    middleware(new NextRequest("https://console.svc.plus/xworkmate-suite")),
  ).toBeUndefined();
  expect(
    middleware(
      new NextRequest("https://console.svc.plus/products/ai-workspace"),
    ),
  ).toBeUndefined();
  expect(
    middleware(new NextRequest("https://console.svc.plus/cloud_iac")),
  ).toBeUndefined();
  expect(
    middleware(new NextRequest("https://console.svc.plus/support")),
  ).toBeUndefined();
});

it("serves the XConnect product landing at its host root", () => {
  const response = middleware(
    new NextRequest("https://xconnect.svc.plus/?ref=example"),
  );
  expect(response?.headers.get("x-middleware-rewrite")).toBe(
    "https://xconnect.svc.plus/products/xconnect?ref=example",
  );
});

it("keeps XConnect login and its return path on the product host", () => {
  const response = middleware(
    new NextRequest(
      "https://xconnect.svc.plus/panel/subscription?view=records",
    ),
  );
  const target = new URL(response!.headers.get("location")!);
  expect(target.origin).toBe("https://xconnect.svc.plus");
  expect(target.pathname).toBe("/login");
  expect(target.searchParams.get("redirect")).toBe(
    "/panel/subscription?view=records",
  );
});
