import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("@/lib/docsServiceClient", () => ({
  getDocCollections: vi.fn(async () => [
    { slug: "xworkmate", versions: [{ slug: "start" }] },
  ]),
}));

import sitemap from "./sitemap";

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
      "/docs/xworkmate/start",
      "/products/open-platform",
    ])
      expect(urls).toContain(`https://xworktech.com${route}`);
    expect(urls.some((url) => /\/blogs(\/|$)/.test(url))).toBe(false);
    expect(new Set(urls).size).toBe(urls.length);
    expect(
      urls.some((url) => /\/(login|register|panel|api)(\/|$)/.test(url)),
    ).toBe(false);
    for (const entry of entries) {
      if (!entry.url.includes("/docs/xworkmate/")) {
        expect(entry.lastModified).toBeInstanceOf(Date);
      }
    }
  });

  it("returns public platform routes with www.svc.plus origin and lastModified on www.svc.plus", async () => {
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
    expect(
      entries.every(
        (entry) =>
          entry.lastModified instanceof Date &&
          Number.isFinite(entry.lastModified.getTime()),
      ),
    ).toBe(true);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("returns aligned xconnect public routes with lastModified on xconnect.svc.plus", async () => {
    mockRequestHeaders({ host: "xconnect.svc.plus" });

    const entries = await sitemap();

    expect(entries.map(({ url }) => url)).toEqual([
      "https://xconnect.svc.plus/",
      "https://xconnect.svc.plus/referral",
      "https://xconnect.svc.plus/download",
      "https://xconnect.svc.plus/prices",
      "https://xconnect.svc.plus/support",
      "https://xconnect.svc.plus/privacy",
      "https://xconnect.svc.plus/terms",
    ]);
    expect(
      entries.every(
        (entry) =>
          entry.lastModified instanceof Date &&
          Number.isFinite(entry.lastModified.getTime()),
      ),
    ).toBe(true);
  });

  it("returns empty sitemap on console.svc.plus", async () => {
    mockRequestHeaders({ host: "console.svc.plus" });

    const entries = await sitemap();

    expect(entries).toEqual([]);
  });
});
