// @vitest-environment node

import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";

import { GET as agentMarkdownGet, HEAD as agentMarkdownHead } from "./app/agent-markdown/route";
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
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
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
      middleware(
        new NextRequest(`${CONSOLE_ORIGIN}/referral?code=AB12CD34`),
      ),
    ).toBeUndefined();
    const response = middleware(
      new NextRequest(`${CONSOLE_ORIGIN}/referrals`),
    );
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
    const response = middleware(new NextRequest(`${CONSOLE_ORIGIN}/`));

    expectPublicPassThroughWithDiscovery(response);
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
  const xworkmate = middleware(
    new NextRequest(`${CONSOLE_ORIGIN}/xworkmate`),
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

it("keeps XConnect login and its return path on the product host", () => {
  const response = middleware(
    new NextRequest(
      `${XCONNECT_ORIGIN}/panel/subscription?view=records`,
    ),
  );
  const target = new URL(response!.headers.get("location")!);
  expect(target.origin).toBe(XCONNECT_ORIGIN);
  expect(target.pathname).toBe("/login");
  expect(target.searchParams.get("redirect")).toBe(
    "/panel/subscription?view=records",
  );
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
    const request = new NextRequest(`${SVC_PLUS_ORIGIN}/`, {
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
    expect(link).toContain(
      '</llms.txt>; rel="describedby"; type="text/plain"',
    );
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
      "public, s-maxage=300, stale-while-revalidate=3600",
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
  });

  it("normalizes paths safely and renders profile-specific markdown and generic fallbacks", () => {
    expect(normalizeAgentMarkdownPath("/../../etc/passwd?x=1#y")).toBe(
      "/etc/passwd",
    );
    expect(normalizeAgentMarkdownPath("")).toBe("/");

    const brandHome = buildPublicMarkdownDocument(BRAND_ORIGIN, "brand", "/");
    expect(brandHome).toContain("XWork Technologies LLC");
    expect(brandHome).toContain(`${BRAND_ORIGIN}/products/xworkmate`);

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
