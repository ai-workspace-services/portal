import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock, getDocCollectionsMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
  getDocCollectionsMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("@/lib/docsServiceClient", () => ({
  getDocCollections: getDocCollectionsMock,
}));

import sitemap from "./sitemap";

const ORIGINAL_DOCS_SERVICE_URL = process.env.DOCS_SERVICE_URL;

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
    getDocCollectionsMock.mockReset();
    getDocCollectionsMock.mockResolvedValue([
      { slug: "xworkmate", versions: [{ slug: "start" }] },
    ]);
    delete process.env.DOCS_SERVICE_URL;
  });

  afterEach(() => {
    if (ORIGINAL_DOCS_SERVICE_URL === undefined) {
      delete process.env.DOCS_SERVICE_URL;
    } else {
      process.env.DOCS_SERVICE_URL = ORIGINAL_DOCS_SERVICE_URL;
    }
  });

  it("short-circuits docsServiceClient when DOCS_SERVICE_URL is unset", async () => {
    mockRequestHeaders({ "x-forwarded-host": "xworktech.com" });

    const entries = await sitemap();
    const urls = entries.map(({ url }) => url);

    expect(getDocCollectionsMock).not.toHaveBeenCalled();
    expect(urls).toContain("https://xworktech.com/");
    expect(urls).toContain("https://xworktech.com/products");
    expect(urls).toContain("https://xworktech.com/products/xconnect-zero");
    expect(urls).not.toContain("https://xworktech.com/docs/xworkmate/start");
  });

  it("includes overview, canonical products, company resources and content details without accounts on xworktech.com", async () => {
    process.env.DOCS_SERVICE_URL = "https://docs.internal.test";
    mockRequestHeaders({ "x-forwarded-host": "xworktech.com" });

    const entries = await sitemap();
    const urls = entries.map(({ url }) => url);
    for (const route of [
      "/",
      "/en",
      "/products",
      "/products/xworkmate",
      "/products/xconnect-zero",
      "/products/cloud-hub",
      "/contact",
      "/prices",
      "/docs",
      "/ebooks",
      "/docs/xworkmate/start",
      "/products/open-platform",
    ])
      expect(urls).toContain(`https://xworktech.com${route}`);
    const expectedAlternates = {
      languages: {
        "zh-CN": "https://xworktech.com/",
        en: "https://xworktech.com/en",
        "x-default": "https://xworktech.com/",
      },
    };
    expect(entries.find((entry) => entry.url === "https://xworktech.com/")?.alternates).toEqual(
      expectedAlternates,
    );
    expect(entries.find((entry) => entry.url === "https://xworktech.com/en")?.alternates).toEqual(
      expectedAlternates,
    );
    expect(urls.some((url) => /\/blogs(\/|$)/.test(url))).toBe(false);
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
      { url: "https://xconnect.svc.plus/" },
      { url: "https://xconnect.svc.plus/referral" },
    ]);
  });

  it.each([
    "xworkmate.svc.plus",
    "xconnect-zero.svc.plus",
    "openplatform.svc.plus",
  ])("returns self-referencing root sitemap on %s", async (host) => {
    mockRequestHeaders({ host });

    const entries = await sitemap();

    expect(entries).toEqual([{ url: `https://${host}/` }]);
  });

  it("returns empty sitemap on console.svc.plus", async () => {
    mockRequestHeaders({ host: "console.svc.plus" });

    const entries = await sitemap();

    expect(entries).toEqual([]);
  });
});
