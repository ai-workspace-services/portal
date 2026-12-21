// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  ROBOTS_CONTENT_SIGNAL,
  buildRobotsConfig,
  renderRobotsTxt,
} from "@/lib/robotsPolicy";
import * as robotsRoute from "./robots.txt/route";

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

describe("dynamic robots.txt policy and route", () => {
  it("exports only Next.js route config and GET/HEAD handlers", () => {
    expect(Object.keys(robotsRoute).sort()).toEqual([
      "GET",
      "HEAD",
      "dynamic",
    ]);
    expect(robotsRoute.dynamic).toBe("force-dynamic");
  });

  it("keeps the public brand available to search and permitted AI crawlers", () => {
    const result = buildRobotsConfig("xworktech.com:443, proxy.local");
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];

    for (const agent of [
      "Googlebot",
      "AdsBot-Google",
      "AdsBot-Google-Mobile",
      "Bingbot",
      "OAI-SearchBot",
      "OAI-AdsBot",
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
    (host) => {
      const result = buildRobotsConfig(host);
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

  it("exposes public landing and referral on xconnect.svc.plus", () => {
    const result = buildRobotsConfig("xconnect.svc.plus");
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

  it.each([
    {
      host: "xworkmate.svc.plus",
      sitemap: "https://xworkmate.svc.plus/sitemap.xml",
    },
    {
      host: "xconnect-zero.svc.plus",
      sitemap: "https://xconnect-zero.svc.plus/sitemap.xml",
    },
    {
      host: "openplatform.svc.plus",
      sitemap: "https://openplatform.svc.plus/sitemap.xml",
    },
  ])(
    "exposes public product landing on $host while blocking Anthropic and private paths",
    ({ host, sitemap }) => {
      const result = buildRobotsConfig(host);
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
          "/panel/",
          "/admin/",
          "/api/",
          "/internal/",
          "/login",
          "/register",
          "/_next/data/",
        ]);
      }

      expect(result.sitemap).toBe(sitemap);
    },
  );

  it("opens docs and blogs on the console alias while brand-only routes stay canonical", () => {
    const result = buildRobotsConfig(" Console.SVC.plus:443, proxy.local");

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
    (host) => {
      const result = buildRobotsConfig(host);

      expect(result.rules).toEqual([{ userAgent: "*", disallow: "/" }]);
      expect(result.sitemap).toBeUndefined();
    },
  );

  describe("GET / HEAD /robots.txt", () => {
    it.each([
      {
        host: "xworktech.com",
        expectedSitemaps: [
          "Sitemap: https://xworktech.com/sitemap.xml",
          "Sitemap: https://xworktech.com/docs/sitemap.xml",
        ],
      },
      {
        host: "www.svc.plus",
        expectedSitemaps: ["Sitemap: https://www.svc.plus/sitemap.xml"],
      },
      {
        host: "xconnect.svc.plus",
        expectedSitemaps: ["Sitemap: https://xconnect.svc.plus/sitemap.xml"],
      },
      {
        host: "xworkmate.svc.plus",
        expectedSitemaps: ["Sitemap: https://xworkmate.svc.plus/sitemap.xml"],
      },
      {
        host: "xconnect-zero.svc.plus",
        expectedSitemaps: [
          "Sitemap: https://xconnect-zero.svc.plus/sitemap.xml",
        ],
      },
      {
        host: "openplatform.svc.plus",
        expectedSitemaps: [
          "Sitemap: https://openplatform.svc.plus/sitemap.xml",
        ],
      },
      {
        host: "console.svc.plus",
        expectedSitemaps: [
          "Sitemap: https://console.svc.plus/blogs/sitemap.xml",
        ],
      },
    ])(
      "serves RFC 9309 robots.txt with Content-Signal on core domain $host",
      async ({ host, expectedSitemaps }) => {
        const getResponse = await robotsRoute.GET(
          new Request(`https://${host}/robots.txt`, {
            headers: { host },
          }),
        );

        expect(getResponse.status).toBe(200);
        expect(getResponse.headers.get("content-type")).toBe(
          "text/plain; charset=utf-8",
        );
        expect(getResponse.headers.get("cache-control")).toBe(
          "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
        );
        expect(getResponse.headers.get("vary")).toBe("Host");
        expect(getResponse.headers.get("x-robots-tag")).toBeNull();
        expect(getResponse.headers.get("content-signal")).toBe(
          ROBOTS_CONTENT_SIGNAL,
        );

        const text = await getResponse.text();
        expect(text).toBe(renderRobotsTxt(host));
        expect(text).toContain("User-agent: *");
        expect(text).toContain("Allow: ");
        expect(text).toContain("Disallow: /");
        expect(text).toContain(`Content-Signal: ${ROBOTS_CONTENT_SIGNAL}`);
        for (const sitemapLine of expectedSitemaps) {
          expect(text).toContain(sitemapLine);
        }

        const headResponse = await robotsRoute.HEAD(
          new Request(`https://${host}/robots.txt`, {
            method: "HEAD",
            headers: { host },
          }),
        );
        expect(headResponse.status).toBe(200);
        expect(headResponse.headers.get("content-type")).toBe(
          "text/plain; charset=utf-8",
        );
        expect(headResponse.headers.get("content-signal")).toBe(
          ROBOTS_CONTENT_SIGNAL,
        );
        expect(await headResponse.text()).toBe("");
      },
    );

    it("includes Content-Signal on console via x-forwarded-host and omits it on internal hosts", async () => {
      const consoleResponse = await robotsRoute.GET(
        new Request("https://console.svc.plus/robots.txt", {
          headers: { "x-forwarded-host": "console.svc.plus:443, proxy.local" },
        }),
      );
      expect(consoleResponse.status).toBe(200);
      expect(consoleResponse.headers.get("x-robots-tag")).toBeNull();
      expect(consoleResponse.headers.get("content-signal")).toBe(
        ROBOTS_CONTENT_SIGNAL,
      );
      const consoleText = await consoleResponse.text();
      expect(consoleText).toContain(`Content-Signal: ${ROBOTS_CONTENT_SIGNAL}`);
      expect(consoleText).toContain(
        "Sitemap: https://console.svc.plus/blogs/sitemap.xml",
      );

      const internalResponse = await robotsRoute.GET(
        new Request("https://account.svc.plus/robots.txt", {
          headers: { host: "account.svc.plus" },
        }),
      );
      expect(internalResponse.status).toBe(200);
      expect(internalResponse.headers.get("x-robots-tag")).toBe("noindex");
      expect(internalResponse.headers.get("content-signal")).toBeNull();
      expect(await internalResponse.text()).toBe(
        "User-agent: *\nDisallow: /\n",
      );
    });
  });
});
