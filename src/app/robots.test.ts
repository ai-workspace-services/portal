import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

import robots from "./robots";

const consoleContentPaths = [
  "/docs$",
  "/docs/",
  "/blog$",
  "/blog/",
  "/blogs$",
  "/blogs/",
];
const brandContentPaths = [
  ...consoleContentPaths,
  "/ebooks$",
  "/ebooks/",
  "/products/open-platform$",
  "/products/open-platform/",
];
const anthropicAgents = [
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Claude-Agent",
];
const restrictedContentAgents = [
  "Baiduspider",
  "Bytespider",
  "TikTokSpider",
  "Doubaobot",
  "Sogou",
  "TencentBot",
];

function mockRequestHeaders(values: Record<string, string>) {
  const normalized = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key.toLowerCase(), value]),
  );
  headersMock.mockResolvedValue({
    get: (name: string) => normalized[name.toLowerCase()] ?? null,
  });
}

describe("dynamic robots.txt route", () => {
  beforeEach(() => {
    headersMock.mockReset();
  });

  it("keeps the public brand available to search and permitted AI crawlers", async () => {
    mockRequestHeaders({
      "x-forwarded-host": "xworktech.com:443, proxy.local",
    });

    const result = await robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];

    for (const agent of [
      "Googlebot",
      "Bingbot",
      "OAI-SearchBot",
      "ChatGPT-User",
      "GPTBot",
      "PerplexityBot",
      "Perplexity-User",
      "Applebot",
      "DuckAssistBot",
      "GrokBot",
      "*",
    ]) {
      const rule = rules.find((entry) => entry.userAgent === agent);
      expect(rule, agent).toBeDefined();
      expect(rule?.allow).toEqual([
        "/",
        "/_next/static/",
        "/_next/image",
        ...brandContentPaths,
      ]);
      expect(rule?.disallow).toEqual([
        "/admin/",
        "/api/",
        "/internal/",
        "/panel/",
        "/_next/data/",
      ]);
    }

    expect(rules[0]).toEqual({
      userAgent: anthropicAgents,
      disallow: "/*",
    });
    expect(rules[1]).toEqual({
      userAgent: restrictedContentAgents,
      allow: ["/", "/_next/static/", "/_next/image"],
      disallow: [
        "/admin/",
        "/api/",
        "/internal/",
        "/panel/",
        "/_next/data/",
        ...brandContentPaths,
      ],
    });
    expect(result.sitemap).toEqual([
      "https://xworktech.com/sitemap.xml",
      "https://xworktech.com/docs/sitemap.xml",
    ]);
  });

  it.each(["www.svc.plus", "svc.plus"])(
    "exposes public platform routes on %s while blocking Anthropic and private paths",
    async (host) => {
      mockRequestHeaders({ host });

      const result = await robots();
      const rules = Array.isArray(result.rules) ? result.rules : [result.rules];

      expect(rules[0]).toEqual({
        userAgent: anthropicAgents,
        disallow: "/*",
      });

      for (const agent of [
        "Googlebot",
        "Bingbot",
        "OAI-SearchBot",
        "ChatGPT-User",
        "PerplexityBot",
        "Perplexity-User",
        "Applebot",
        "DuckAssistBot",
        "GrokBot",
        "*",
      ]) {
        const rule = rules.find((entry) => entry.userAgent === agent);
        expect(rule, agent).toBeDefined();
        expect(rule?.allow).toEqual(["/", "/_next/static/", "/_next/image"]);
        expect(rule?.disallow).toEqual([
          "/admin/",
          "/api/",
          "/internal/",
          "/panel/",
          "/login",
          "/register",
          "/_next/data/",
        ]);
      }

      expect(result.sitemap).toBe("https://www.svc.plus/sitemap.xml");
    },
  );

  it("exposes aligned xconnect public routes on xconnect.svc.plus", async () => {
    mockRequestHeaders({ host: "xconnect.svc.plus" });

    const result = await robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];

    expect(rules[0]).toEqual({
      userAgent: anthropicAgents,
      disallow: "/*",
    });

    for (const agent of [
      "Googlebot",
      "Bingbot",
      "OAI-SearchBot",
      "ChatGPT-User",
      "PerplexityBot",
      "Perplexity-User",
      "Applebot",
      "DuckAssistBot",
      "GrokBot",
      "*",
    ]) {
      const rule = rules.find((entry) => entry.userAgent === agent);
      expect(rule, agent).toBeDefined();
      expect(rule?.allow).toEqual([
        "/",
        "/referral",
        "/download",
        "/prices",
        "/support",
        "/privacy",
        "/terms",
        "/_next/static/",
        "/_next/image",
      ]);
      expect(rule?.disallow).toEqual([
        "/panel/",
        "/admin/",
        "/api/",
        "/internal/",
        "/login",
        "/register",
        "/_next/data/",
      ]);
    }

    expect(result.sitemap).toBe("https://xconnect.svc.plus/sitemap.xml");
  });

  it("opens docs and blogs on the console alias while brand-only routes stay canonical", async () => {
    mockRequestHeaders({
      "x-forwarded-host": " Console.SVC.plus:443, proxy.local",
      host: "proxy.local",
    });

    const result = await robots();

    expect(result.rules).toEqual([
      {
        userAgent: [...anthropicAgents, ...restrictedContentAgents],
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: consoleContentPaths,
        disallow: "/",
      },
    ]);
    expect(result.sitemap).toBe("https://console.svc.plus/blogs/sitemap.xml");
  });

  it.each(["account.svc.plus", "console-preview.svc.plus"])(
    "leaves internal host %s closed to crawlers",
    async (host) => {
      mockRequestHeaders({ host });

      const result = await robots();

      expect(result.rules).toEqual([{ userAgent: "*", disallow: "/" }]);
      expect(result.sitemap).toBeUndefined();
    },
  );
});
