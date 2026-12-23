// @vitest-environment node

import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";

import {
  GET as agentMarkdownGet,
  HEAD as agentMarkdownHead,
} from "./app/agent-markdown/route";
import {
  buildAgentDiscoveryLinkHeader,
  buildPublicMarkdownDocument,
  estimateMarkdownTokens,
  isAgentMarkdownEligiblePath,
  normalizeAgentMarkdownPath,
  prefersMarkdown,
} from "./lib/agentReadiness";
import {
  BRAND_ORIGIN,
  CONSOLE_ORIGIN,
  OPEN_PLATFORM_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  XCONNECT_ZERO_ORIGIN,
  XWORKMATE_ORIGIN,
} from "./lib/seoHostPolicy";
import { middleware } from "./middleware";

function expectPublicPassThroughWithDiscovery(
  response: ReturnType<typeof middleware>,
) {
  expect(response).toBeDefined();
  expect(response?.status).toBe(200);
  expect(response?.headers.get("location")).toBeNull();
  expect(response?.headers.get("vary")).toContain("Accept");
  expect(response?.headers.get("link")).toContain('rel="api-catalog"');
}

describe("middleware public route policy", () => {
  it("keeps the campaign public but requires a session for referral records", () => {
    expect(
      middleware(new NextRequest(`${CONSOLE_ORIGIN}/referral?code=AB12CD34`)),
    ).toBeUndefined();
    const response = middleware(new NextRequest(`${CONSOLE_ORIGIN}/referrals`));
    expect(response?.headers.get("location")).toContain(
      "/login?redirect=%2Freferrals",
    );
    const authenticated = new NextRequest(`${CONSOLE_ORIGIN}/referrals`);
    authenticated.cookies.set("xc_session", "test-session");
    const authenticatedResponse = middleware(authenticated);
    expect(authenticatedResponse?.status).toBe(200);
    expect(authenticatedResponse?.headers.get("location")).toBeNull();
    expect(authenticatedResponse?.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow",
    );
  });

  it("keeps homepage public and attaches agent discovery headers", () => {
    const response = middleware(new NextRequest(`${BRAND_ORIGIN}/`));

    expectPublicPassThroughWithDiscovery(response);
    expect(response?.headers.get("x-middleware-request-x-locale")).toBe("zh-CN");
  });

  it("keeps /en public, attaches discovery headers, and sets x-locale=en", () => {
    const response = middleware(new NextRequest(`${BRAND_ORIGIN}/en`));

    expectPublicPassThroughWithDiscovery(response);
    expect(response?.headers.get("x-middleware-request-x-locale")).toBe("en");
  });

  it("keeps docs routes public", () => {
    const response = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/docs/getting-started`),
    );

    expectPublicPassThroughWithDiscovery(response);
  });

  it("keeps services and sub-services pages public", () => {
    const servicesResponse = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/services`),
    );
    const subServicesResponse = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/services/openclaw`),
    );

    expect(servicesResponse).toBeUndefined();
    expect(subServicesResponse).toBeUndefined();
  });

  it("keeps prices and about pages public", () => {
    const pricesResponse = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/prices`),
    );
    const aboutResponse = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/about`),
    );

    expectPublicPassThroughWithDiscovery(pricesResponse);
    expectPublicPassThroughWithDiscovery(aboutResponse);
  });

  it("keeps products paths public", () => {
    const productsResponse = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/products`),
    );
    const productXconnectResponse = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/products/xconnect`),
    );

    expectPublicPassThroughWithDiscovery(productsResponse);
    expectPublicPassThroughWithDiscovery(productXconnectResponse);
  });

  it("keeps blogs public", () => {
    const blogsResponse = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/blogs`),
    );

    expectPublicPassThroughWithDiscovery(blogsResponse);
  });

  it("redirects panel (User/Admin Console) pages to login when no session cookie exists", () => {
    const response = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/panel?tab=agent`),
    );
    const managementResponse = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/panel/management`),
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
    const request = new NextRequest(`${CONSOLE_ORIGIN}/panel`);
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
    const response = middleware(new NextRequest(`${BRAND_ORIGIN}${path}`));

    expect(response?.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});

it("redirects /ai-workspace and /xworkmate to login when no session cookie exists", () => {
  const workspace = middleware(
    new NextRequest(`${CONSOLE_ORIGIN}/ai-workspace?entry=trial`),
  );
  const conversation = middleware(
    new NextRequest(`${CONSOLE_ORIGIN}/ai-workspace/conversation/abc`),
  );
  const xworkmate = middleware(new NextRequest(`${CONSOLE_ORIGIN}/xworkmate`));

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
  const request = new NextRequest(`${CONSOLE_ORIGIN}/ai-workspace`);
  request.cookies.set("xc_session", "token");
  expect(middleware(request)).toBeUndefined();
});

it("keeps marketing workspace pages public", () => {
  expect(
    middleware(new NextRequest(`${CONSOLE_ORIGIN}/xworkmate-suite`)),
  ).toBeUndefined();
  expectPublicPassThroughWithDiscovery(
    middleware(new NextRequest(`${CONSOLE_ORIGIN}/products/ai-workspace`)),
  );
  expect(
    middleware(new NextRequest(`${CONSOLE_ORIGIN}/cloud_iac`)),
  ).toBeUndefined();
  expectPublicPassThroughWithDiscovery(
    middleware(new NextRequest(`${CONSOLE_ORIGIN}/support`)),
  );
});

it("serves the XConnect product landing at its host root with discovery headers", () => {
  const response = middleware(
    new NextRequest(`${XCONNECT_ORIGIN}/?ref=example`),
  );
  expect(response?.headers.get("x-middleware-rewrite")).toBe(
    `${XCONNECT_ORIGIN}/products/xconnect?ref=example`,
  );
  expect(response?.headers.get("vary")).toContain("Accept");
  expect(response?.headers.get("link")).toContain('rel="api-catalog"');
});

it.each([
  { origin: XWORKMATE_ORIGIN, path: "/products/xworkmate" },
  { origin: XCONNECT_ZERO_ORIGIN, path: "/products/xconnect-zero" },
  { origin: OPEN_PLATFORM_ORIGIN, path: "/products/open-platform" },
])("serves standalone product landing on $origin root", ({ origin, path }) => {
  const response = middleware(new NextRequest(`${origin}/`));
  expect(response?.headers.get("x-middleware-rewrite")).toBe(
    `${origin}${path}`,
  );
  expect(response?.headers.get("vary")).toContain("Accept");
  expect(response?.headers.get("link")).toContain('rel="api-catalog"');
});

describe("uppercase /products/* 301 canonical lowercase redirect", () => {
  it.each(["GET", "HEAD"])(
    "redirects uppercase /products paths with 301 on %s while preserving query strings",
    (method) => {
      const zeroResponse = middleware(
        new NextRequest(
          `${BRAND_ORIGIN}/products/XConnect-Zero?lang=en&Ref=AB12`,
          { method },
        ),
      );
      expect(zeroResponse?.status).toBe(301);
      expect(zeroResponse?.headers.get("location")).toBe(
        `${BRAND_ORIGIN}/products/xconnect-zero?lang=en&Ref=AB12`,
      );

      const openPlatformResponse = middleware(
        new NextRequest(
          `${BRAND_ORIGIN}/products/Open-Platform?utm_source=docs`,
          { method },
        ),
      );
      expect(openPlatformResponse?.status).toBe(301);
      expect(openPlatformResponse?.headers.get("location")).toBe(
        `${BRAND_ORIGIN}/products/open-platform?utm_source=docs`,
      );

      const forwardedResponse = middleware(
        new NextRequest("http://localhost:3000/Products/XWorkmate?tab=cli", {
          method,
          headers: {
            "x-forwarded-host": "xworktech.com",
            "x-forwarded-proto": "http",
          },
        }),
      );
      expect(forwardedResponse?.status).toBe(301);
      expect(forwardedResponse?.headers.get("location")).toBe(
        "https://xworktech.com/products/xworkmate?tab=cli",
      );
    },
  );

  it("does not redirect lowercase /products paths even with uppercase query params", () => {
    const response = middleware(
      new NextRequest(`${BRAND_ORIGIN}/products/xconnect-zero?Ref=AB12`),
    );
    expectPublicPassThroughWithDiscovery(response);
  });

  it("does not redirect non-GET/HEAD requests on uppercase /products paths", () => {
    const response = middleware(
      new NextRequest(`${BRAND_ORIGIN}/products/XConnect-Zero`, {
        method: "POST",
      }),
    );
    expect(response?.headers.get("location")).toBeNull();
  });
});

describe.each(["GET", "HEAD"])("%s public entry", (method) => {
  it.each([
    [SVC_PLUS_ORIGIN + "/", BRAND_ORIGIN + "/"],
    [CONSOLE_ORIGIN + "/", CONSOLE_ORIGIN + "/panel"],
    ...["/login", "/register", "/panel", "/panel/subscription"].map((path) => [
      BRAND_ORIGIN + path,
      CONSOLE_ORIGIN + path,
    ]),
  ])("redirects %s with campaign data only", (from, to) => {
    const response = middleware(
      new NextRequest(
        from +
          "?token=secret&utm_source=product&code=abc&next=//evil.test&redirect=https://evil.test",
        { method },
      ),
    );
    expect(response?.status).toBe(307);
    expect(response?.headers.get("cache-control")).toContain("no-store");
    expect(response?.headers.get("location")).toBe(to + "?utm_source=product");
  });
});

it.each(["POST", "PUT", "DELETE", "OPTIONS", "PATCH"])(
  "keeps %s off cross-host redirects",
  (method) => {
    for (const url of [
      SVC_PLUS_ORIGIN + "/",
      CONSOLE_ORIGIN + "/",
      BRAND_ORIGIN + "/login",
      XCONNECT_ORIGIN + "/register",
      BRAND_ORIGIN + "/panel",
    ]) {
      const location = middleware(
        new NextRequest(url, { method }),
      )?.headers.get("location");
      if (location) expect(new URL(location).origin).toBe(new URL(url).origin);
    }
  },
);

it.each([
  "/api/login",
  "/payment/callback",
  "/panel/payment/callback",
  "/login/callback",
  "/panelish",
  "/.well-known/api-catalog",
  "/robots.txt",
])("keeps %s on its own host", (path) => {
  for (const origin of [
    SVC_PLUS_ORIGIN,
    BRAND_ORIGIN,
    XCONNECT_ORIGIN,
    CONSOLE_ORIGIN,
  ]) {
    const location = middleware(new NextRequest(origin + path))?.headers.get(
      "location",
    );
    if (location) expect(new URL(location).origin).toBe(origin);
  }
});

it("respects the SIT forwarded host", () => {
  for (const path of ["/", "/login", "/register"]) {
    const response = middleware(
      new NextRequest(BRAND_ORIGIN + path, {
        headers: { "x-forwarded-host": "portal-sit.onwalk.net" },
      }),
    );
    expect(response?.headers.get("location")).toBeNull();
  }
});

describe("agent markdown negotiation and Link headers", () => {
  it("parses Accept headers accurately via prefersMarkdown", () => {
    expect(prefersMarkdown("text/markdown")).toBe(true);
    expect(prefersMarkdown("text/markdown, text/html;q=0.8")).toBe(true);
    expect(
      prefersMarkdown(
        "text/markdown; charset=utf-8; q=0.9, application/xhtml+xml;q=0.5",
      ),
    ).toBe(true);
    expect(prefersMarkdown("text/markdown, text/html")).toBe(true);
    expect(
      prefersMarkdown(
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      ),
    ).toBe(false);
    expect(prefersMarkdown("text/html, text/markdown;q=0.9")).toBe(false);
    expect(prefersMarkdown("text/markdown;q=0, text/html;q=0.5")).toBe(false);
    expect(prefersMarkdown("*/*")).toBe(false);
    expect(prefersMarkdown("")).toBe(false);
    expect(prefersMarkdown(null)).toBe(false);
  });

  it("identifies eligible public paths and excludes private or asset paths", () => {
    for (const eligiblePath of [
      "/",
      "/en",
      "/products",
      "/products/xworkmate",
      "/products/xconnect",
      "/products/xconnect-zero",
      "/products/open-platform",
      "/prices",
      "/download",
      "/docs",
      "/docs/getting-started",
      "/blogs",
      "/blogs/release-notes",
      "/about",
      "/company",
      "/contact",
      "/support",
      "/privacy",
      "/terms",
      "/ebooks",
      "/ebooks/handbook",
      "/account-deletion",
    ]) {
      expect(isAgentMarkdownEligiblePath(eligiblePath), eligiblePath).toBe(
        true,
      );
    }

    for (const excludedPath of [
      "/api/ping",
      "/api/",
      "/_next/static/chunk.js",
      "/.well-known/api-catalog",
      "/agent-markdown",
      "/auth.md",
      "/panel",
      "/panel/management",
      "/admin",
      "/login",
      "/register",
      "/referrals",
      "/internal",
      "/logo.png",
      "/data.json",
      "/sitemap.xml",
      "/robots.txt",
      "/guide.md",
      "/app.js",
      "/styles.css",
      "/icon.svg",
      "/favicon.ico",
      "/hero.webp",
    ]) {
      expect(isAgentMarkdownEligiblePath(excludedPath), excludedPath).toBe(
        false,
      );
    }
  });

  it("rewrites eligible public requests to /agent-markdown when Accept prefers text/markdown", () => {
    const request = new NextRequest(`${BRAND_ORIGIN}/products/xworkmate`, {
      headers: {
        accept: "text/markdown, text/html;q=0.8",
      },
    });
    const response = middleware(request);

    expect(response?.headers.get("x-middleware-rewrite")).toBe(
      `${BRAND_ORIGIN}/agent-markdown?path=%2Fproducts%2Fxworkmate`,
    );
    expect(response?.headers.get("vary")).toContain("Accept");
    expect(response?.headers.get("link")).toBe(
      buildAgentDiscoveryLinkHeader(BRAND_ORIGIN),
    );
  });

  it("rewrites XConnect root to /agent-markdown?path=/products/xconnect when Accept prefers text/markdown", () => {
    const request = new NextRequest(`${XCONNECT_ORIGIN}/`, {
      headers: {
        accept: "text/markdown",
      },
    });
    const response = middleware(request);

    expect(response?.headers.get("x-middleware-rewrite")).toBe(
      `${XCONNECT_ORIGIN}/agent-markdown?path=%2Fproducts%2Fxconnect`,
    );
    expect(response?.headers.get("vary")).toContain("Accept");
    expect(response?.headers.get("link")).toContain('rel="mcp-server"');
  });

  it("attaches RFC 8288 Link and Vary: Accept headers on browser HTML requests", () => {
    const request = new NextRequest(`${BRAND_ORIGIN}/docs`, {
      headers: {
        accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    const response = middleware(request);

    expect(response?.status).toBe(200);
    expect(response?.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response?.headers.get("vary")).toContain("Accept");
    const link = response?.headers.get("link") ?? "";
    expect(link).toContain('</.well-known/api-catalog>; rel="api-catalog"');
    expect(link).toContain('</llms.txt>; rel="describedby"; type="text/plain"');
    expect(link).toContain(
      '</auth.md>; rel="authenticate"; type="text/markdown"',
    );
    expect(link).toContain('</.well-known/agent.json>; rel="service-meta"');
    expect(link).toContain(
      '</.well-known/mcp/server-card.json>; rel="mcp-server"',
    );
  });

  it("does not negotiate markdown for private, auth, or API paths even with Accept: text/markdown", () => {
    const panelResponse = middleware(
      new NextRequest(`${BRAND_ORIGIN}/panel`, {
        headers: { accept: "text/markdown" },
      }),
    );
    expect(panelResponse?.status).toBe(307);

    const loginResponse = middleware(
      new NextRequest(`${BRAND_ORIGIN}/login`, {
        headers: { accept: "text/markdown" },
      }),
    );
    expect(loginResponse?.headers.get("x-middleware-rewrite")).toBeNull();
    expect(loginResponse?.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow",
    );

    const apiResponse = middleware(
      new NextRequest(`${BRAND_ORIGIN}/api/ping`, {
        headers: { accept: "text/markdown" },
      }),
    );
    expect(apiResponse).toBeUndefined();
  });
});

describe("/agent-markdown route handler", () => {
  it("returns structured markdown with required agent readiness headers for GET and HEAD", async () => {
    const request = new NextRequest(
      `${BRAND_ORIGIN}/agent-markdown?path=/products/xconnect-zero`,
      {
        headers: {
          "x-forwarded-host": new URL(SVC_PLUS_ORIGIN).host,
        },
      },
    );

    const getResponse = await agentMarkdownGet(request);
    const body = await getResponse.text();

    expect(getResponse.status).toBe(200);
    expect(getResponse.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(getResponse.headers.get("vary")).toBe("Accept, Host");
    expect(getResponse.headers.get("content-signal")).toBe(
      "search=yes, ai-train=no, ai-input=yes",
    );
    expect(getResponse.headers.get("cache-control")).toBe(
      "public, max-age=0, must-revalidate",
    );
    expect(getResponse.headers.get("link")).toBe(
      buildAgentDiscoveryLinkHeader(SVC_PLUS_ORIGIN),
    );
    expect(Number(getResponse.headers.get("x-markdown-tokens"))).toBe(
      estimateMarkdownTokens(body),
    );
    expect(body).toContain("# XConnect Zero");
    expect(body).toContain(`${SVC_PLUS_ORIGIN}/products/xconnect-zero`);
    expect(body).toContain(`${SVC_PLUS_ORIGIN}/llms.txt`);
    expect(body).toContain(`${SVC_PLUS_ORIGIN}/.well-known/api-catalog`);

    const headResponse = await agentMarkdownHead(request);
    expect(headResponse.status).toBe(200);
    expect(await headResponse.text()).toBe("");
    expect(headResponse.headers.get("content-type")).toBe(
      "text/markdown; charset=utf-8",
    );
    expect(headResponse.headers.get("x-markdown-tokens")).toBe(
      getResponse.headers.get("x-markdown-tokens"),
    );

    const headerFallbackRequest = new NextRequest(
      `${BRAND_ORIGIN}/agent-markdown`,
      {
        headers: {
          "x-agent-markdown-path": "/en",
          "x-forwarded-host": "xworktech.com",
        },
      },
    );
    const headerFallbackResponse = await agentMarkdownGet(headerFallbackRequest);
    const headerFallbackBody = await headerFallbackResponse.text();
    expect(headerFallbackResponse.status).toBe(200);
    expect(headerFallbackBody).toContain(`Canonical URL: ${BRAND_ORIGIN}/en`);
    expect(headerFallbackBody).toContain(`Alternate (zh-CN): ${BRAND_ORIGIN}/`);
  });

  it("normalizes paths safely and renders profile-specific markdown and generic fallbacks", () => {
    expect(normalizeAgentMarkdownPath("/../../etc/passwd?x=1#y")).toBe(
      "/etc/passwd",
    );
    expect(normalizeAgentMarkdownPath("")).toBe("/");

    const brandHome = buildPublicMarkdownDocument(BRAND_ORIGIN, "brand", "/");
    expect(brandHome).toContain("XWork Technologies LLC");
    expect(brandHome).toContain(`${BRAND_ORIGIN}/products/xworkmate`);
    expect(brandHome).toContain(`Alternate (en): ${BRAND_ORIGIN}/en`);
    expect(brandHome).toContain("Open Platform");
    expect(brandHome).not.toContain("Open-platform");

    const brandHomeEn = buildPublicMarkdownDocument(
      BRAND_ORIGIN,
      "brand",
      "/en",
    );
    expect(brandHomeEn).toContain(`Canonical URL: ${BRAND_ORIGIN}/en`);
    expect(brandHomeEn).toContain(`Alternate (zh-CN): ${BRAND_ORIGIN}/`);
    expect(brandHomeEn).toContain("Open Platform");
    expect(brandHomeEn).not.toContain("Open-platform");

    for (const p of [
      "/products",
      "/products/xconnect-zero",
      "/products/open-platform",
      "/download",
    ]) {
      const doc = buildPublicMarkdownDocument(BRAND_ORIGIN, "brand", p);
      expect(doc, p).not.toContain("Open-platform");
    }

    const xconnectHome = buildPublicMarkdownDocument(
      XCONNECT_ORIGIN,
      "xconnect",
      "/",
    );
    expect(xconnectHome).toContain("Open-Source Global AI Connectivity");

    const genericDoc = buildPublicMarkdownDocument(
      SVC_PLUS_ORIGIN,
      "svc-plus",
      "/docs/getting-started",
    );
    expect(genericDoc).toContain(`${SVC_PLUS_ORIGIN}/docs/getting-started`);
    expect(genericDoc).toContain(`${SVC_PLUS_ORIGIN}/auth.md`);
  });
});

describe("public account intent", () => {
  function destination(path: string) {
    const response = middleware(new NextRequest(BRAND_ORIGIN + path));
    return new URL(response!.headers.get("location")!);
  }

  it.each(["/login", "/register", "/register/complete"])(
    "keeps %s on xconnect.svc.plus without redirecting to console",
    (path) => {
      const response = middleware(new NextRequest(XCONNECT_ORIGIN + path));
      expect(response?.headers.get("location")).toBeNull();
      expect(response?.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    },
  );

  it.each(["/panel", "/panel/subscription"])(
    "keeps unauthenticated %s on xconnect.svc.plus via same-origin login",
    (path) => {
      const response = middleware(new NextRequest(XCONNECT_ORIGIN + path));
      expect(response?.status).toBe(307);
      expect(response?.headers.get("location")).toBe(
        `${XCONNECT_ORIGIN}/login?redirect=${encodeURIComponent(path)}`,
      );
      expect(response?.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    },
  );

  it("filters trailing slash auth entries", () => {
    expect(destination("/login/?token=secret&next=/panel").href).toBe(
      CONSOLE_ORIGIN + "/login?redirect=%2Fpanel",
    );
  });

  it("keeps local return intent without nested credentials", () => {
    const query = new URLSearchParams({
      redirect:
        "/panel/subscription?view=records&token=private&next=https://evil.test#secret",
      intent: "upgrade",
      ref: "ab12cd34",
    });
    const target = destination("/login?" + query);
    expect(Object.fromEntries(target.searchParams)).toEqual({
      redirect: "/panel/subscription?view=records",
      intent: "upgrade",
      ref: "AB12CD34",
    });
  });

  it.each(["ref", "code"])("normalizes registration %s", (key) => {
    const target = destination(
      "/register?returnTo=/register/complete&" + key + "=ab12cd34",
    );
    expect(Object.fromEntries(target.searchParams)).toEqual({
      returnTo: "/register/complete",
      ref: "AB12CD34",
    });
  });

  it.each([
    "//evil.test",
    "https://evil.test",
    "/\\evil.test",
    "/%2fevil.test",
    "/..//evil.test",
  ])("drops unsafe return %s", (value) => {
    expect(
      destination(
        "/login?redirect=" +
          encodeURIComponent(value) +
          "&ref=bad&code=ABCDEFGH",
      ).search,
    ).toBe("");
  });
});

describe.each(["GET", "HEAD"])("%s legacy www marketing pages", (method) => {
  it.each([
    "/about",
    "/products/xconnect",
    "/blogs/example",
    "/blog/example.en",
    "/download",
    "/pricing",
    "/prices",
    "/privacy",
    "/terms",
    "/docs",
    "/docs/guide.zh",
    "/xcloudflow",
    "/xscopehub",
    "/xconnect",
    "/global-mesh",
    "/referral",
    ...[
      "about",
      "company",
      "contact",
      "support",
      "products",
      "ebooks",
      "xworkmate-suite",
    ].flatMap((name) => [`/${name}`, `/${name}/example`]),
  ])("redirects %s to the brand home with safe campaign data", (path) => {
    const response = middleware(
      new NextRequest(
        `${SVC_PLUS_ORIGIN}${path}?utm_source=test&token=secret`,
        { method },
      ),
    );
    expect(response?.status).toBe(307);
    expect(response?.headers.get("location")).toBe(
      `${BRAND_ORIGIN}/?utm_source=test`,
    );
    expect(response?.headers.get("cache-control")).toContain("no-store");
  });
  it.each([
    "/login",
    "/register",
    "/api/ping",
    "/.well-known/security.txt",
    "/robots.txt",
    "/sitemap.xml",
    "/products/xconnect.md",
    "/products/example.EN",
    "/products/oauth/callback",
    "/products/.well-known/config",
    "/products/api/status",
    "/products/login",
    "/products/register",
    "/products/webhook",
    "/products/return",
    "/products/_edge/test",
    "/products/_next/test",
    "/products/assets/icon",
    "/products/static/icon",
    "/unknown",
    "/aboutness",
    "/cloud_iac",
    "/github",
    "/services",
    "/services/openclaw",
    "/services/insight",
    "/products/image.png",
    "/products/callback",
  ])("does not send %s to the brand home", (path) => {
    const location = middleware(
      new NextRequest(`${SVC_PLUS_ORIGIN}${path}`, { method }),
    )?.headers.get("location");
    if (location) expect(new URL(location).origin).toBe(SVC_PLUS_ORIGIN);
  });
});
