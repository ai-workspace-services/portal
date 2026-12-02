import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/docsServiceClient", () => ({
  getDocCollections: vi.fn(async () => [
    { slug: "xworkmate", versions: [{ slug: "start" }] },
  ]),
}));

import sitemap from "./sitemap";

describe("generated public sitemap", () => {
  it("includes overview, canonical products, company resources and content details without accounts", async () => {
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
  });
});
