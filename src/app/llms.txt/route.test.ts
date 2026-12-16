import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock, getDocCollectionsMock, getBlogListMock } = vi.hoisted(
  () => ({
    headersMock: vi.fn(),
    getDocCollectionsMock: vi.fn(),
    getBlogListMock: vi.fn(),
  }),
);

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("@/lib/docsServiceClient", () => ({
  getDocCollections: getDocCollectionsMock,
  getBlogList: getBlogListMock,
}));

import sitemap from "../sitemap";
import { GET as getLlmsTxt } from "./route";

function mockRequestHeaders(values: Record<string, string>) {
  const normalized = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key.toLowerCase(), value]),
  );
  headersMock.mockResolvedValue({
    get: (name: string) => normalized[name.toLowerCase()] ?? null,
  });
}

function makeRequest(host: string) {
  return new NextRequest(`https://${host}/llms.txt`, {
    headers: { host },
  });
}

describe("host-aware /llms.txt and sitemap parity", () => {
  beforeEach(() => {
    headersMock.mockReset();
    getDocCollectionsMock.mockReset();
    getBlogListMock.mockReset();

    getDocCollectionsMock.mockResolvedValue([
      {
        slug: "xworkmate",
        versions: [{ slug: "start", updatedAt: "2026-10-06" }],
      },
    ]);
    getBlogListMock.mockResolvedValue({
      posts: [{ slug: "v2-release", title: "Release v2", date: "2026-10-08", tags: [], excerpt: "", html: "", toc: [], sourcePath: "" }],
      categories: [],
      page: 1,
      pageSize: 100,
      total: 1,
      totalPages: 1,
    });
  });

  it("renders tailored brand llms.txt on xworktech.com matching sitemap URLs", async () => {
    mockRequestHeaders({ host: "xworktech.com" });
    const sitemapEntries = await sitemap();
    const response = await getLlmsTxt(makeRequest("xworktech.com"));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=300");
    expect(body).toContain("# XWork Technologies LLC");
    expect(body).toContain("Website: https://xworktech.com");
    expect(body).toContain("Sitemap: https://xworktech.com/sitemap.xml");
    expect(body).toContain("https://xworktech.com/products/xworkmate");
    expect(body).toContain("https://xworktech.com/products/xconnect");
    expect(body).toContain("https://xworktech.com/products/ai-workspace");
    expect(body).toContain("https://xworktech.com/products/open-platform");
    expect(body).toContain("https://xworktech.com/products/cloud-hub");
    expect(body).toContain("https://xworktech.com/blogs");

    for (const entry of sitemapEntries) {
      expect(body).toContain(entry.url);
    }
  });

  it.each(["www.svc.plus", "svc.plus"])(
    "renders SVC Plus llms.txt on %s matching sitemap URLs",
    async (host) => {
      mockRequestHeaders({ host });
      const sitemapEntries = await sitemap();
      const response = await getLlmsTxt(makeRequest(host));
      const body = await response.text();

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(
        "text/plain; charset=utf-8",
      );
      expect(response.headers.get("cache-control")).toBe(
        "public, s-maxage=300",
      );
      expect(body).toContain("# SVC Plus");
      expect(body).toContain("Website: https://www.svc.plus");
      expect(body).toContain("Operator: XWork Technologies LLC");
      expect(body).toContain("support@xworktech.com");
      expect(body).toContain("Sitemap: https://www.svc.plus/sitemap.xml");

      for (const entry of sitemapEntries) {
        expect(body).toContain(entry.url);
      }
    },
  );

  it("renders XConnect llms.txt on xconnect.svc.plus matching aligned sitemap URLs", async () => {
    mockRequestHeaders({ host: "xconnect.svc.plus" });
    const sitemapEntries = await sitemap();
    const response = await getLlmsTxt(makeRequest("xconnect.svc.plus"));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=300");
    expect(body).toContain("# XConnect");
    expect(body).toContain("Website: https://xconnect.svc.plus");
    expect(body).toContain("Sitemap: https://xconnect.svc.plus/sitemap.xml");
    expect(body).toContain("Client platforms");
    expect(body).toContain("Self-hosted option");

    for (const entry of sitemapEntries) {
      expect(body).toContain(entry.url);
    }
  });

  it("renders Console llms.txt on console.svc.plus with allowed docs/blogs and private warnings", async () => {
    mockRequestHeaders({ host: "console.svc.plus" });
    const sitemapEntries = await sitemap();
    expect(sitemapEntries).toEqual([]);

    const response = await getLlmsTxt(makeRequest("console.svc.plus"));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=300");
    expect(body).toContain("Website: https://console.svc.plus");
    expect(body).toContain("https://console.svc.plus/docs");
    expect(body).toContain("https://console.svc.plus/blogs");
    expect(body).toContain("https://console.svc.plus/docs/xworkmate/start");
    expect(body).toContain("https://console.svc.plus/blogs/v2-release");
    expect(body).toContain(
      "Sitemap: https://console.svc.plus/blogs/sitemap.xml",
    );
    expect(body).toContain("/panel/*");
    expect(body).toContain("/admin/*");
    expect(body).toContain("/api/*");
  });

  it("falls back gracefully when content-service is unreachable", async () => {
    getDocCollectionsMock.mockRejectedValue(new Error("unreachable"));
    getBlogListMock.mockRejectedValue(new Error("unreachable"));

    const consoleRes = await getLlmsTxt(makeRequest("console.svc.plus"));
    const consoleBody = await consoleRes.text();
    expect(consoleRes.status).toBe(200);
    expect(consoleBody).toContain("https://console.svc.plus/docs");
    expect(consoleBody).toContain("https://console.svc.plus/blogs");
    expect(consoleBody).toContain("https://console.svc.plus/blogs/sitemap.xml");

    const brandRes = await getLlmsTxt(makeRequest("xworktech.com"));
    expect(brandRes.status).toBe(200);
    expect(await brandRes.text()).toContain("https://xworktech.com/products");
  });

  it("marks internal hosts as private and non-indexable", async () => {
    const response = await getLlmsTxt(makeRequest("account.svc.plus"));
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(body).toContain("Public indexing is disabled");
  });
});
