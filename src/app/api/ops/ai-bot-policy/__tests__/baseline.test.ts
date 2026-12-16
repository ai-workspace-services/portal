import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { requireOpsWafAccessMock } = vi.hoisted(() => ({
  requireOpsWafAccessMock: vi.fn(),
}));

vi.mock("@server/waf/auth", () => ({
  requireOpsWafAccess: requireOpsWafAccessMock,
}));

import { BASELINE_MANAGED_SITES } from "@/lib/seoHostPolicy";
import {
  GET,
  evaluateSiteBaseline,
  parseHtmlBaseline,
  parseRobotsBaseline,
} from "@/app/api/ops/ai-bot-policy/baseline/route";

describe("ai-bot-policy baseline parsers", () => {
  it("detects Cloudflare Managed robots.txt and flags missing Anthropic UAs", () => {
    const robotsTxt = [
      "# BEGIN Cloudflare Managed",
      "User-agent: ClaudeBot",
      "Disallow: /",
      "",
      "User-agent: *",
      "Allow: /",
      "Sitemap: https://xworktech.com/sitemap.xml",
      "# END Cloudflare Managed",
    ].join("\n");

    const parsed = parseRobotsBaseline(robotsTxt);

    expect(parsed.cloudflareManagedRobots).toBe(true);
    expect(parsed.anthropicBlockedAll).toBe(false);
    expect(parsed.missingAnthropicUas).toEqual([
      "Claude-SearchBot",
      "Claude-User",
      "Claude-Agent",
    ]);
    expect(parsed.allowedVisibleAgents).toContain("Googlebot");
    expect(parsed.allowedVisibleAgents).toContain("OAI-SearchBot");
    expect(parsed.sitemaps).toEqual(["https://xworktech.com/sitemap.xml"]);
  });

  it("detects full 4-UA Anthropic block with explicit Disallow rules", () => {
    const robotsTxt = [
      "User-agent: ClaudeBot",
      "Disallow: /",
      "User-agent: Claude-SearchBot",
      "Disallow: /",
      "User-agent: Claude-User",
      "Disallow: /",
      "User-agent: Claude-Agent",
      "Disallow: /",
      "",
      "User-agent: *",
      "Allow: /",
    ].join("\n");

    const parsed = parseRobotsBaseline(robotsTxt);

    expect(parsed.cloudflareManagedRobots).toBe(false);
    expect(parsed.anthropicBlockedAll).toBe(true);
    expect(parsed.missingAnthropicUas).toEqual([]);
    expect(parsed.allowedVisibleAgents).toContain("Googlebot");
    expect(parsed.allowedVisibleAgents).toContain("PerplexityBot");
  });

  it("supports RFC 9309 wildcard Disallow: /* while respecting specific Allow: /", () => {
    const robotsTxt = [
      "User-agent: Googlebot",
      "Allow: /",
      "",
      "User-agent: *",
      "Disallow: /*",
    ].join("\n");

    const parsed = parseRobotsBaseline(robotsTxt);

    expect(parsed.anthropicBlockedAll).toBe(true);
    expect(parsed.missingAnthropicUas).toEqual([]);
    expect(parsed.allowedVisibleAgents).toEqual(["Googlebot"]);
  });

  it("verifies self canonical, JSON-LD types, and detects console.svc.plus leaks", () => {
    const cleanHtml = `
      <!doctype html>
      <html>
        <head>
          <meta name="robots" content="index, follow" />
          <link href="https://xworktech.com/" rel="canonical" />
          <meta property="og:url" content="https://xworktech.com/" />
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@graph": [
                { "@type": "Organization", "url": "https://xworktech.com" },
                { "@type": "WebSite", "url": "https://xworktech.com" }
              ]
            }
          </script>
        </head>
        <body></body>
      </html>
    `;

    const clean = parseHtmlBaseline(cleanHtml, "https://xworktech.com");
    expect(clean.canonical).toBe("https://xworktech.com/");
    expect(clean.canonicalMatchesSelf).toBe(true);
    expect(clean.leaksConsoleDomain).toBe(false);
    expect(clean.metaRobots).toBe("index, follow");
    expect(clean.jsonLdTypes).toEqual(["Organization", "WebSite"]);
    expect(clean.jsonLdOk).toBe(true);

    const leakedHtml = `
      <!doctype html>
      <html>
        <head>
          <link rel="canonical" href="https://console.svc.plus/" />
          <meta property="og:url" content="https://console.svc.plus/" />
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              "url": "https://console.svc.plus"
            }
          </script>
        </head>
      </html>
    `;

    const leaked = parseHtmlBaseline(leakedHtml, "https://xconnect.svc.plus");
    expect(leaked.canonical).toBe("https://console.svc.plus/");
    expect(leaked.canonicalMatchesSelf).toBe(false);
    expect(leaked.leaksConsoleDomain).toBe(true);
    expect(leaked.jsonLdTypes).toEqual(["SoftwareApplication"]);
    expect(leaked.jsonLdOk).toBe(true);

    const siteReport = evaluateSiteBaseline({
      site: {
        domain: "xconnect.svc.plus",
        origin: "https://xconnect.svc.plus",
        label: "xconnect.svc.plus",
        role: "XConnect 产品入口站（仅公开落地页）",
      },
      robotsStatus: 200,
      robotsTxt: "User-agent: *\nAllow: /",
      llmsTxtStatus: 200,
      llmsTxt: "# XConnect\n",
      homeStatus: 200,
      homeHtml: leakedHtml,
    });
    expect(siteReport.llmsTxtOk).toBe(true);
    expect(siteReport.leaksConsoleDomain).toBe(true);
  });
});

describe("GET /api/ops/ai-bot-policy/baseline", () => {
  beforeEach(() => {
    requireOpsWafAccessMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns 401/403 when caller is unauthorized or forbidden", async () => {
    requireOpsWafAccessMock.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: "unauthorized" }, { status: 401 }),
    });

    const req401 = new NextRequest("http://localhost/api/ops/ai-bot-policy/baseline");
    const res401 = await GET(req401);
    expect(res401.status).toBe(401);

    requireOpsWafAccessMock.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: "forbidden" }, { status: 403 }),
    });

    const req403 = new NextRequest("http://localhost/api/ops/ai-bot-policy/baseline");
    const res403 = await GET(req403);
    expect(res403.status).toBe(403);
  });

  it("ignores user-supplied URL params and only probes hardcoded managed origins", async () => {
    requireOpsWafAccessMock.mockResolvedValue({
      ok: true,
      user: { id: "u1", email: "ops@svc.plus", role: "operator", groups: [] },
      effectiveRole: "operator",
    });

    const requestedUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.endsWith("/robots.txt")) {
        return new Response(
          [
            "User-agent: ClaudeBot",
            "Disallow: /",
            "User-agent: Claude-SearchBot",
            "Disallow: /",
            "User-agent: Claude-User",
            "Disallow: /",
            "User-agent: Claude-Agent",
            "Disallow: /",
            "User-agent: *",
            "Allow: /",
          ].join("\n"),
          { status: 200 },
        );
      }
      if (url.endsWith("/llms.txt")) {
        return new Response("# llms.txt\n", { status: 200 });
      }
      const origin = new URL(url).origin;
      return new Response(
        `<html><head><link rel="canonical" href="${origin}/" /><script type="application/ld+json">{"@type":"WebSite"}</script></head></html>`,
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const request = new NextRequest(
      "http://localhost/api/ops/ai-bot-policy/baseline?url=http://169.254.169.254/latest/meta-data&origin=http://127.0.0.1:8080",
    );
    const response = await GET(request);
    expect(response.status).toBe(200);

    const payload = (await response.json()) as {
      checkedAt: string;
      sites: Array<{
        origin: string;
        anthropicBlockedAll: boolean;
        canonicalMatchesSelf: boolean;
        leaksConsoleDomain: boolean;
        llmsTxtOk: boolean;
        jsonLdOk: boolean;
      }>;
    };

    expect(typeof payload.checkedAt).toBe("string");
    expect(payload.sites.map((s) => s.origin)).toEqual(
      BASELINE_MANAGED_SITES.map((s) => s.origin),
    );
    expect(
      requestedUrls.some(
        (u) => u.includes("169.254.169.254") || u.includes("127.0.0.1"),
      ),
    ).toBe(false);
    expect(requestedUrls).toHaveLength(BASELINE_MANAGED_SITES.length * 3);
    expect(payload.sites.every((s) => s.anthropicBlockedAll)).toBe(true);
    expect(payload.sites.every((s) => s.canonicalMatchesSelf)).toBe(true);
    expect(payload.sites.every((s) => !s.leaksConsoleDomain)).toBe(true);
    expect(payload.sites.every((s) => s.llmsTxtOk && s.jsonLdOk)).toBe(true);
  });
});
