import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

const { getDocCollections } = vi.hoisted(() => ({
  getDocCollections: vi.fn(async () => [
    { slug: "xworkmate", versions: [{ slug: "start" }] },
  ]),
}));

vi.mock("@/lib/docsServiceClient", () => ({
  getDocCollections,
}));

import sitemap from "./sitemap";

const RELEASE_LAST_MODIFIED = new Date("2026-12-01T00:00:00.000Z");

function mockRequestHeaders(values: Record<string, string>) {
  const normalized = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key.toLowerCase(), value]),
  );
  headersMock.mockResolvedValue({
    get: (name: string) => normalized[name.toLowerCase()] ?? null,
  });
}

describe("generated public sitemap", () => {
  beforeEach(() => {
    headersMock.mockReset();
    getDocCollections.mockClear();
    process.env.RELEASE_TIMESTAMP = RELEASE_LAST_MODIFIED.toISOString();
  });

  it("includes overview, canonical products, company resources and content details without accounts on xworktech.com", async () => {
    mockRequestHeaders({ "x-forwarded-host": "xworktech.com" });

    const entries = await sitemap();
    const urls = entries.map(({ url }) => url);
    for (const route of [
      "/products",
      "/products/xworkmate",
      "/products/cloud-hub",
      "/contact",
      "/prices",
      "/docs",
      "/ebooks",
      "/products/open-platform",
    ])
      expect(urls).toContain(`https://xworktech.com${route}`);
    expect(urls).not.toContain("https://xworktech.com/docs/xworkmate/start");
    expect(urls.some((url) => /\/blogs(\/|$)/.test(url))).toBe(false);
    expect(entries.every((entry) => entry.lastModified)).toBe(true);
    expect(entries[0]?.lastModified).toEqual(RELEASE_LAST_MODIFIED);
    expect(getDocCollections).not.toHaveBeenCalled();
    expect(new Set(urls).size).toBe(urls.length);
    expect(
      urls.some((url) => /\/(login|register|panel|api)(\/|$)/.test(url)),
    ).toBe(false);
  });

  it("returns public platform routes with www.svc.plus origin on www.svc.plus", async () => {
    mockRequestHeaders({ host: "www.svc.plus" });

    const entries = await sitemap();
    const urls = entries.map(({ url }) => url);

    expect(urls).toContain("https://www.svc.plus/");
    expect(urls).toContain("https://www.svc.plus/products");
    expect(urls).toContain("https://www.svc.plus/products/xworkmate");
    expect(urls).toContain("https://www.svc.plus/products/xconnect");
    expect(urls).toContain("https://www.svc.plus/prices");
    expect(urls).toContain("https://www.svc.plus/download");
    expect(urls).toContain("https://www.svc.plus/docs");
    expect(urls).toContain("https://www.svc.plus/about");
    expect(urls).toContain("https://www.svc.plus/company");
    expect(urls).toContain("https://www.svc.plus/contact");
    expect(urls).toContain("https://www.svc.plus/support");
    expect(urls).toContain("https://www.svc.plus/privacy");
    expect(urls).toContain("https://www.svc.plus/terms");
    expect(urls.every((url) => url.startsWith("https://www.svc.plus/"))).toBe(
      true,
    );
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("returns landing and referral routes on xconnect.svc.plus", async () => {
    mockRequestHeaders({ host: "xconnect.svc.plus" });

    const entries = await sitemap();

    expect(entries).toEqual([
      {
        url: "https://xconnect.svc.plus/",
        lastModified: RELEASE_LAST_MODIFIED,
      },
      {
        url: "https://xconnect.svc.plus/referral",
        lastModified: RELEASE_LAST_MODIFIED,
      },
    ]);
  });

  it("returns empty sitemap on console.svc.plus", async () => {
    mockRequestHeaders({ host: "console.svc.plus" });

    const entries = await sitemap();

    expect(entries).toEqual([]);
  });
});
