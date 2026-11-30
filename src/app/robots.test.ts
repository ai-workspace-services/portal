import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

import robots from "./robots";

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

  it("allows search and AI bots with sitemap on xworktech.com", async () => {
    mockRequestHeaders({ "x-forwarded-host": "xworktech.com:443, proxy.local" });

    const result = await robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];

    for (const agent of [
      "Googlebot",
      "Bingbot",
      "OAI-SearchBot",
      "ChatGPT-User",
      "GPTBot",
      "PerplexityBot",
      "ClaudeBot",
      "Claude-SearchBot",
      "Claude-User",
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
        "/_next/data/",
      ]);
    }

    expect(result.sitemap).toBe("https://xworktech.com/sitemap.xml");
  });

  it("blocks indexing and omits sitemap on console.svc.plus", async () => {
    mockRequestHeaders({ host: "console.svc.plus" });

    const result = await robots();

    expect(result.rules).toEqual([{ userAgent: "*", disallow: "/" }]);
    expect(result.sitemap).toBeUndefined();
  });
});
